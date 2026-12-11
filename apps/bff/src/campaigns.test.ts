import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { openDatabase } from './db';
import {
  getTestCampaignTrack,
  hasAcceptedTestCampaign,
  listTestCampaignTracks,
  recordTestCampaignIntent,
  TestCampaignAlreadyTrackedError,
  updateTestCampaignTrack,
} from './campaigns';

function insertScope(database: ReturnType<typeof openDatabase>) {
  const connectionId = randomUUID();
  const actorId = randomUUID();
  const now = new Date().toISOString();
  database
    .prepare(
      'INSERT INTO users (id, username, password_hash, role, tenant, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    )
    .run(actorId, `campaign-${actorId}`, 'test-hash', 'Administrador', 'tenant-test', now);
  database
    .prepare(
      'INSERT INTO connections (id, name, endpoint, kind, status, endpoint_fingerprint, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    )
    .run(
      connectionId,
      'Campaign fixture',
      'https://fixture.invalid',
      'controlplane-v2',
      'active',
      'fixture',
      now,
    );
  return { connectionId, actorId };
}

describe('seguimiento local de test campaigns', () => {
  it('persiste solo el run_id y recupera el seguimiento después de reabrir la lectura', () => {
    const database = openDatabase(':memory:');
    const { connectionId, actorId } = insertScope(database);
    const tracked = recordTestCampaignIntent(database, {
      connectionId,
      actorId,
      runId: '123456789',
    });

    expect(tracked).toMatchObject({
      connectionId,
      runId: '123456789',
      submissionStatus: 'unknown',
      lastAction: 'create',
      evidence: 'local-intent',
    });
    expect(listTestCampaignTracks(database, connectionId)).toEqual([tracked]);
    expect(database.prepare('PRAGMA table_info(test_campaign_tracks)').all()).toHaveLength(7);

    const accepted = updateTestCampaignTrack(database, {
      connectionId,
      runId: '123456789',
      submissionStatus: 'accepted',
    });
    expect(accepted?.submissionStatus).toBe('accepted');
    expect(hasAcceptedTestCampaign(database, connectionId, '123456789')).toBe(true);

    const heartbeat = updateTestCampaignTrack(database, {
      connectionId,
      runId: '123456789',
      lastAction: 'heartbeat',
    });
    expect(heartbeat?.lastAction).toBe('heartbeat');
    expect(getTestCampaignTrack(database, randomUUID(), '123456789')).toBeNull();
    database.close();
  });

  it('impide volver a enviar el mismo run_id desde la misma conexión', () => {
    const database = openDatabase(':memory:');
    const { connectionId, actorId } = insertScope(database);
    recordTestCampaignIntent(database, { connectionId, actorId, runId: '987654321' });
    expect(() =>
      recordTestCampaignIntent(database, { connectionId, actorId, runId: '987654321' }),
    ).toThrow(TestCampaignAlreadyTrackedError);
    database.close();
  });
});
