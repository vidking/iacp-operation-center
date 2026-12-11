import type { Database } from './db';

export type TestCampaignSubmissionStatus = 'unknown' | 'accepted';
export type TestCampaignAction = 'create' | 'heartbeat' | 'finish';

export type TestCampaignTrack = {
  connectionId: string;
  runId: string;
  submissionStatus: TestCampaignSubmissionStatus;
  lastAction: TestCampaignAction;
  createdAt: string;
  updatedAt: string;
  evidence: 'local-intent';
};

type TestCampaignRow = {
  connection_id: string;
  run_id: string;
  submission_status: TestCampaignSubmissionStatus;
  last_action: TestCampaignAction;
  created_at: string;
  updated_at: string;
};

export class TestCampaignAlreadyTrackedError extends Error {
  constructor() {
    super('El identificador de campaña ya está registrado para este conector.');
    this.name = 'TestCampaignAlreadyTrackedError';
  }
}

function mapTrack(row: TestCampaignRow): TestCampaignTrack {
  return {
    connectionId: row.connection_id,
    runId: row.run_id,
    submissionStatus: row.submission_status,
    lastAction: row.last_action,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    evidence: 'local-intent',
  };
}

export function listTestCampaignTracks(database: Database, connectionId: string) {
  const rows = database
    .prepare(
      'SELECT connection_id, run_id, submission_status, last_action, created_at, updated_at FROM test_campaign_tracks WHERE connection_id = ? ORDER BY created_at DESC',
    )
    .all(connectionId) as TestCampaignRow[];
  return rows.map(mapTrack);
}

export function getTestCampaignTrack(
  database: Database,
  connectionId: string,
  runId: string,
): TestCampaignTrack | null {
  const row = database
    .prepare(
      'SELECT connection_id, run_id, submission_status, last_action, created_at, updated_at FROM test_campaign_tracks WHERE connection_id = ? AND run_id = ?',
    )
    .get(connectionId, runId) as TestCampaignRow | undefined;
  return row ? mapTrack(row) : null;
}

export function hasAcceptedTestCampaign(
  database: Database,
  connectionId: string,
  runId: string,
): boolean {
  return Boolean(
    database
      .prepare(
        "SELECT 1 FROM test_campaign_tracks WHERE connection_id = ? AND run_id = ? AND submission_status = 'accepted'",
      )
      .get(connectionId, runId),
  );
}

export function recordTestCampaignIntent(
  database: Database,
  input: { connectionId: string; runId: string; actorId: string },
): TestCampaignTrack {
  if (getTestCampaignTrack(database, input.connectionId, input.runId)) {
    throw new TestCampaignAlreadyTrackedError();
  }
  const now = new Date().toISOString();
  database
    .prepare(
      "INSERT INTO test_campaign_tracks (connection_id, run_id, actor_id, submission_status, last_action, created_at, updated_at) VALUES (?, ?, ?, 'unknown', 'create', ?, ?)",
    )
    .run(input.connectionId, input.runId, input.actorId, now, now);
  const tracked = getTestCampaignTrack(database, input.connectionId, input.runId);
  if (!tracked) throw new Error('No se pudo persistir el seguimiento de campaña.');
  return tracked;
}

export function updateTestCampaignTrack(
  database: Database,
  input: {
    connectionId: string;
    runId: string;
    submissionStatus?: TestCampaignSubmissionStatus;
    lastAction?: TestCampaignAction;
  },
): TestCampaignTrack | null {
  const current = getTestCampaignTrack(database, input.connectionId, input.runId);
  if (!current) return null;
  database
    .prepare(
      'UPDATE test_campaign_tracks SET submission_status = ?, last_action = ?, updated_at = ? WHERE connection_id = ? AND run_id = ?',
    )
    .run(
      input.submissionStatus ?? current.submissionStatus,
      input.lastAction ?? current.lastAction,
      new Date().toISOString(),
      input.connectionId,
      input.runId,
    );
  return getTestCampaignTrack(database, input.connectionId, input.runId);
}
