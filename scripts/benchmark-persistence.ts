import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { monitorEventLoopDelay, performance } from 'node:perf_hooks';
import { readServerConfig } from '@iacoc/config';
import {
  authenticateUser,
  createSession,
  createUser,
  findSession,
  getSettings,
  updateSettings,
  verifyCsrf,
} from '../apps/bff/src/auth';
import { openDatabase } from '../apps/bff/src/db';
import { decryptBearer, encryptBearer } from '../apps/bff/src/keyring';
import { createApp } from '../apps/bff/src/server';

const levels = [1, 10, 25, 50, 100, 250];
const duration = Number(process.env.IACOC_BENCH_MS ?? 2_000);
const sustained = Number(process.env.IACOC_BENCH_SUSTAINED_MS ?? 20_000);
const origin = 'http://localhost:5174';
const stamp = new Date().toISOString();
const digest = (value: string) => createHash('sha256').update(value).digest('hex');
const directory = mkdtempSync(join(tmpdir(), 'iacoc-benchmark-'));
const filename = join(directory, 'synthetic.sqlite');
const database = openDatabase(filename);
const app = await createApp({
  database,
  config: readServerConfig({ NODE_ENV: 'test', LIVE_ENABLED: 'false', PUBLIC_ORIGIN: origin }),
});

type Workload = (user: number, write: boolean, step: number) => Promise<unknown>;
type PgPool = {
  query: (sql: string, parameters?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
  end: () => Promise<void>;
};
const size = (path: string) => statSync(path, { throwIfNoEntry: false })?.size ?? 0;
const disk = () => ({ databaseBytes: size(filename), walBytes: size(filename + '-wal') });
const insertUser = database.prepare(
  'INSERT INTO users (id, username, password_hash, role, tenant, created_at) VALUES (?, ?, ?, ?, ?, ?)',
);
database.exec('BEGIN');
const sessions = Array.from({ length: 250 }, (_, index) => {
  const user = {
    id: 'synthetic-' + index,
    username: 'synthetic-' + index,
    role: 'operator' as const,
    tenant: 'fixture',
  };
  insertUser.run(user.id, user.username, 'unused-synthetic-hash', user.role, user.tenant, stamp);
  return { ...user, ...createSession(database, user) };
});
database.exec('COMMIT');
database.exec('PRAGMA wal_checkpoint(TRUNCATE)');

const sqlWork: Workload = async (index, write, step) => {
  const user = sessions[index]!;
  if (!findSession(database, user.token)) throw new Error('session');
  if (!write) return getSettings(database, user.id);
  if (!verifyCsrf(database, user.token, user.csrfToken)) throw new Error('csrf');
  return updateSettings(database, user.id, { theme: step % 2 ? 'light' : 'graphite' });
};

const bffWork: Workload = async (index, write, step) => {
  const user = sessions[index]!;
  const response = await app.inject({
    url: '/api/v2/settings',
    method: write ? 'PATCH' : 'GET',
    headers: {
      cookie: 'iacoc_v2_session=' + user.token,
      origin,
      ...(write ? { 'x-csrf-token': user.csrfToken } : {}),
    },
    ...(write ? { payload: { theme: step % 2 ? 'light' : 'graphite' } } : {}),
  });
  if (response.statusCode !== 200) throw new Error('HTTP_' + response.statusCode);
};

async function measure(name: string, work: Workload, users: number, milliseconds: number) {
  const latency: number[] = [];
  const writes: number[] = [];
  const errors: Record<string, number> = {};
  const delay = monitorEventLoopDelay({ resolution: 10 });
  let peakRss = process.memoryUsage.rss();
  const sample = setInterval(() => {
    peakRss = Math.max(peakRss, process.memoryUsage.rss());
  }, 100);
  const usage = process.cpuUsage();
  delay.enable();
  const started = performance.now();
  await Promise.all(
    Array.from({ length: users }, async (_, user) => {
      let step = user;
      while (performance.now() - started < milliseconds) {
        const tick = performance.now();
        const write = step % 5 === 0;
        try {
          await work(user, write, step);
          const elapsed = performance.now() - tick;
          latency.push(elapsed);
          if (write) writes.push(elapsed);
        } catch (error) {
          const code = (error as { code?: string }).code ?? (error as Error).message;
          errors[code] = (errors[code] ?? 0) + 1;
        }
        step += 1;
        await new Promise<void>((resolve) => setImmediate(resolve));
      }
    }),
  );
  clearInterval(sample);
  delay.disable();
  const seconds = (performance.now() - started) / 1000;
  const cpu = process.cpuUsage(usage);
  const stats = (values: number[]) => {
    values.sort((left, right) => left - right);
    const percentile = (fraction: number) =>
      Number((values[Math.max(0, Math.ceil(values.length * fraction) - 1)] ?? 0).toFixed(3));
    return { p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99) };
  };
  console.log(
    JSON.stringify({
      name,
      users,
      seconds: Number(seconds.toFixed(2)),
      count: latency.length,
      rps: Math.round(latency.length / seconds),
      latencyMs: stats(latency),
      writeCount: writes.length,
      writeMs: stats(writes),
      errors,
      cpuPercentOfCore: Math.round((cpu.user + cpu.system) / 10_000 / seconds),
      peakRssMiB: Math.round(peakRss / 1048576),
      loopP99Ms: Number((delay.percentile(99) / 1e6).toFixed(2)),
      ...(name.startsWith('sqlite') ? disk() : {}),
    }),
  );
}

let pool: PgPool | undefined;
try {
  const mode = process.argv[2] ?? 'sqlite';
  if (mode === 'sqlite') {
    console.log(
      JSON.stringify({
        engine: database.prepare('SELECT sqlite_version() AS version').get(),
        node: process.version,
        initial: disk(),
      }),
    );
    for (const [name, workload] of [
      ['sqlite-local', sqlWork],
      ['sqlite-bff', bffWork],
    ] as const) {
      await measure(name + '-warmup', workload, 10, 500);
      for (const users of levels) await measure(name, workload, users, duration);
      await measure(name + '-sustained', workload, 250, sustained);
    }
    database.exec('PRAGMA wal_checkpoint(TRUNCATE)');
    console.log(
      JSON.stringify({
        final: disk(),
        integrity: database.prepare('PRAGMA integrity_check').get(),
      }),
    );
  } else if (mode === 'recovery') {
    const password = randomBytes(24).toString('hex');
    const id = await createUser(database, 'backup-fixture', password, 'administrator', 'fixture');
    const user = await authenticateUser(database, 'backup-fixture', password);
    assert.ok(user);
    const session = createSession(database, user);
    updateSettings(database, id, { theme: 'light' });
    const keyring = join(directory, 'synthetic-keyring.json');
    writeFileSync(
      keyring,
      JSON.stringify({
        version: 1,
        activeKeyId: 'fixture',
        keys: { fixture: randomBytes(32).toString('base64') },
      }),
      { mode: 0o600 },
    );
    const bearer = randomBytes(24).toString('hex');
    const credential = encryptBearer(keyring, 'fixture-connection', 1, bearer);
    database
      .prepare(
        `INSERT INTO connections
      (id,name,endpoint,kind,status,endpoint_fingerprint,updated_at,credential_version,credential_ciphertext,credential_nonce,credential_tag,credential_key_id)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      )
      .run(
        'fixture-connection',
        'Fixture',
        'https://fixture.invalid',
        'controlplane-v2',
        'pending-confirmation',
        'fixture',
        stamp,
        1,
        credential.ciphertext,
        credential.nonce,
        credential.tag,
        credential.keyId,
      );
    database
      .prepare('INSERT INTO connection_grants VALUES (?,?,?,?,?)')
      .run('fixture-connection', id, 1, 1, stamp);
    const copy = join(directory, 'backup.sqlite');
    database.prepare('VACUUM INTO ?').run(copy);
    updateSettings(database, id, { theme: 'graphite' });
    const restored = openDatabase(copy);
    const writer = openDatabase(filename);
    try {
      assert.equal(restored.prepare('PRAGMA integrity_check').get()?.integrity_check, 'ok');
      assert.deepEqual(restored.prepare('PRAGMA foreign_key_check').all(), []);
      assert.equal(
        (await authenticateUser(restored, 'backup-fixture', password))?.role,
        'administrator',
      );
      assert.equal(findSession(restored, session.token)?.id, id);
      assert.equal(verifyCsrf(restored, session.token, session.csrfToken), true);
      assert.equal(getSettings(restored, id).theme, 'light');
      assert.equal(getSettings(database, id).theme, 'graphite');
      assert.equal(
        restored.prepare('SELECT COUNT(*) AS count FROM connection_grants').get()?.count,
        1,
      );
      const encrypted = restored
        .prepare(
          `SELECT credential_ciphertext AS ciphertext, credential_nonce AS nonce,
        credential_tag AS tag, credential_key_id AS keyId FROM connections WHERE id=?`,
        )
        .get('fixture-connection') as typeof credential;
      assert.equal(decryptBearer(keyring, 'fixture-connection', 1, encrypted), bearer);
      database.exec('BEGIN IMMEDIATE');
      try {
        assert.throws(() => updateSettings(writer, id, { theme: 'light' }), /locked/);
        assert.equal(getSettings(writer, id).theme, 'graphite');
      } finally {
        database.exec('ROLLBACK');
      }
      updateSettings(writer, id, { theme: 'light' });
      assert.equal(getSettings(database, id).theme, 'light');
      console.log(
        JSON.stringify({
          backup: 'VACUUM INTO',
          integrity: 'ok',
          foreignKeys: 'ok',
          authentication: 'ok',
          session: 'ok',
          csrf: 'ok',
          preferences: 'ok',
          grants: 'ok',
          credential: 'ok',
          secondWriter: 'locked while transaction held, available after rollback',
          bytes: size(copy),
        }),
      );
    } finally {
      writer.close();
      restored.close();
    }
  } else if (mode === 'postgres') {
    if (
      process.env.PGHOST !== 'iacoc-benchmark-postgres' ||
      process.env.PGDATABASE !== 'iacoc_benchmark'
    ) {
      throw new Error('El comparador requiere el PostgreSQL sintético y aislado del benchmark.');
    }
    const require = createRequire(import.meta.url);
    const { Pool } = require('/opt/benchmark/node_modules/pg') as {
      Pool: new (options: { max: number }) => PgPool;
    };
    pool = new Pool({ max: 24 });
    const pg = pool;
    await pg.query(`
      CREATE TABLE users (id text primary key, username text not null unique, password_hash text not null, role text not null, tenant text not null);
      CREATE TABLE sessions (token_hash text primary key, user_id text not null references users(id), csrf_hash text not null, expires_at text not null);
      CREATE INDEX idx_sessions_expiry ON sessions(expires_at);
      CREATE TABLE user_settings (user_id text primary key references users(id), theme text not null, font_scale text not null default 'normal', density text not null default 'comfortable', reduced_motion integer not null default 0, refresh_interval_seconds text not null default '5', updated_at text not null);
    `);
    for (const user of sessions) {
      await pg.query('INSERT INTO users VALUES ($1,$1,$2,$3,$4)', [
        user.id,
        'unused-synthetic-hash',
        user.role,
        user.tenant,
      ]);
      await pg.query('INSERT INTO sessions VALUES ($1,$2,$3,$4)', [
        digest(user.token),
        user.id,
        digest(user.csrfToken),
        user.expiresAt,
      ]);
    }
    const pgWork: Workload = async (index, write, step) => {
      const user = sessions[index]!;
      const token = digest(user.token);
      const session = await pg.query(
        'SELECT u.id, u.username, u.password_hash, u.role, u.tenant, s.csrf_hash, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1',
        [token],
      );
      if (!session.rows.length) throw new Error('session');
      if (write) {
        const csrf = await pg.query(
          'SELECT csrf_hash, expires_at FROM sessions WHERE token_hash = $1',
          [token],
        );
        if (csrf.rows[0]?.csrf_hash !== digest(user.csrfToken)) throw new Error('csrf');
      }
      await pg.query(
        'SELECT theme, font_scale, density, reduced_motion, refresh_interval_seconds FROM user_settings WHERE user_id = $1',
        [user.id],
      );
      if (write)
        await pg.query(
          `INSERT INTO user_settings (user_id, theme, updated_at) VALUES ($1,$2,$3)
        ON CONFLICT (user_id) DO UPDATE SET theme = excluded.theme, updated_at = excluded.updated_at`,
          [user.id, step % 2 ? 'light' : 'graphite', new Date().toISOString()],
        );
    };
    const pgFacts = async () =>
      (
        await pg.query(
          "SELECT version(), pg_database_size(current_database()) AS database_bytes, current_setting('synchronous_commit') AS synchronous_commit",
        )
      ).rows[0];
    console.log(JSON.stringify({ initial: await pgFacts(), pool: 24 }));
    await measure('postgres-local-warmup', pgWork, 10, 500);
    for (const users of levels) await measure('postgres-local', pgWork, users, duration);
    await measure('postgres-local-sustained', pgWork, 250, sustained);
    console.log(JSON.stringify({ final: await pgFacts() }));
  } else {
    throw new Error('Modo esperado: sqlite, recovery o postgres.');
  }
} finally {
  await pool?.end();
  await app.close();
  database.close();
  rmSync(directory, { recursive: true, force: true });
}
