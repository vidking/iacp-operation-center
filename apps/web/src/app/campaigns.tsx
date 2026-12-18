import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, FlaskConical, Plus, RefreshCw, Send, X } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import type { CreateTestCampaignRequest, Connection, TestCampaignCase } from '@iacoc/contracts';
import { EvidenceState, LoginRequired, PageFrame } from './components';
import { useConnections, useSession, useTestCampaign, useTestCampaignTracks } from './query';

type CampaignApplication = TestCampaignCase['application'];
type AcmeStagingIssuer = NonNullable<TestCampaignCase['acme_issuer']>;
type CampaignDraftCase = {
  name: string;
  application: CampaignApplication;
  externalDomain: string;
  isolatedBootstrap: boolean;
  agentRecipe: string;
  acmeIssuer: AcmeStagingIssuer | '';
  acmeOutageIssuers: AcmeStagingIssuer[];
  acmeOutageSeconds: string;
};

const applications: CampaignApplication[] = ['kvm', 'n8n', 'nextcloud', 'hermes', 'openclaw'];
const acmeStagingIssuers: AcmeStagingIssuer[] = ['google-staging', 'letsencrypt-staging'];

function emptyCampaignCase(): CampaignDraftCase {
  return {
    name: '',
    application: 'kvm',
    externalDomain: '',
    isolatedBootstrap: false,
    agentRecipe: '',
    acmeIssuer: '',
    acmeOutageIssuers: [],
    acmeOutageSeconds: '',
  };
}

function storedRunId(connectionId: string): string | null {
  try {
    return window.localStorage.getItem('iacoc-v2-test-campaign:' + connectionId);
  } catch {
    return null;
  }
}

function rememberRunId(connectionId: string, runId: string) {
  try {
    window.localStorage.setItem('iacoc-v2-test-campaign:' + connectionId, runId);
  } catch {
    // Tracking is also persisted by the BFF; localStorage only remembers the selected run.
  }
}

function campaignRequest(
  runId: string,
  durationSeconds: string,
  tlsMode: 'staging' | 'public',
  cases: CampaignDraftCase[],
): CreateTestCampaignRequest {
  return {
    run_id: runId.trim(),
    duration_seconds: Number(durationSeconds),
    tls_mode: tlsMode,
    cases: cases.map((item) => ({
      name: item.name.trim(),
      application: item.application,
      ...(item.externalDomain.trim() ? { external_domain: item.externalDomain.trim() } : {}),
      isolated_bootstrap: item.isolatedBootstrap,
      ...(item.agentRecipe.trim() ? { agent_recipe: item.agentRecipe.trim() } : {}),
      ...(item.acmeIssuer ? { acme_issuer: item.acmeIssuer } : {}),
      ...(item.acmeOutageIssuers.length ? { acme_outage_issuers: item.acmeOutageIssuers } : {}),
      ...(item.acmeOutageSeconds.trim()
        ? { acme_outage_seconds: Number(item.acmeOutageSeconds) }
        : {}),
    })),
  };
}

function campaignAcmeIssues(tlsMode: 'staging' | 'public', cases: CampaignDraftCase[]) {
  return cases.flatMap((item, index) => {
    const hasAcmeSettings =
      Boolean(item.acmeIssuer) ||
      item.acmeOutageIssuers.length > 0 ||
      Boolean(item.acmeOutageSeconds.trim());
    if (!hasAcmeSettings) return [];
    if (tlsMode !== 'staging')
      return [`Caso ${index + 1}: el ensayo Multi-CA solo acepta campañas staging.`];
    if (item.application === 'kvm')
      return [`Caso ${index + 1}: el ensayo Multi-CA requiere una aplicación administrada.`];
    if (Boolean(item.acmeOutageIssuers.length) !== Boolean(item.acmeOutageSeconds.trim()))
      return [
        `Caso ${index + 1}: selecciona emisores y duración para configurar una interrupción.`,
      ];
    if (item.acmeOutageSeconds.trim()) {
      const seconds = Number(item.acmeOutageSeconds);
      if (!Number.isInteger(seconds) || seconds < 30 || seconds > 1800)
        return [`Caso ${index + 1}: la interrupción debe durar entre 30 y 1800 segundos.`];
    }
    return [];
  });
}

function shellQuote(value: string) {
  return "'" + value.replaceAll("'", "'\\''") + "'";
}

function connectionDescription(connection: Connection) {
  return `${connection.name} · ${connection.kind === 'controlplane' ? 'PROD' : 'DEV'}`;
}

export function TestCampaignsPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const activeConnections = useMemo(
    () => (connections.data ?? []).filter((connection) => connection.active),
    [connections.data],
  );
  const [connectionId, setConnectionId] = useState<string | null>(null);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [runId, setRunId] = useState('');
  const [durationSeconds, setDurationSeconds] = useState('14400');
  const [tlsMode, setTlsMode] = useState<'staging' | 'public'>('staging');
  const [cases, setCases] = useState<CampaignDraftCase[]>([emptyCampaignCase()]);
  const [finishResult, setFinishResult] = useState<'PASS' | 'FAIL' | 'BLOCKED' | 'CANCELLED'>(
    'PASS',
  );
  const [evidenceSha256, setEvidenceSha256] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';

  useEffect(() => {
    if (!connections.data) return;
    setConnectionId((current) =>
      activeConnections.some((connection) => connection.id === current)
        ? current
        : (activeConnections[0]?.id ?? null),
    );
  }, [activeConnections, connections.data]);

  const tracks = useTestCampaignTracks(connectionId, Boolean(session.data?.authenticated));
  const trackedItems = useMemo(() => tracks.data?.items ?? [], [tracks.data?.items]);

  useEffect(() => {
    if (!connectionId || tracks.isPending) return;
    const available = trackedItems;
    const remembered = storedRunId(connectionId);
    const selected = available.some((item) => item.runId === selectedRunId)
      ? selectedRunId
      : (available.find((item) => item.runId === remembered)?.runId ?? available[0]?.runId ?? null);
    if (selected !== selectedRunId) setSelectedRunId(selected);
  }, [connectionId, selectedRunId, trackedItems, tracks.isPending]);

  const remoteCampaign = useTestCampaign(
    connectionId,
    selectedRunId,
    Boolean(session.data?.authenticated),
  );
  const selectedTrack = trackedItems.find((item) => item.runId === selectedRunId) ?? null;
  const selectedConnection = activeConnections.find((item) => item.id === connectionId);
  const canMutate = Boolean(isAdmin && csrfToken && selectedConnection?.kind === 'controlplane-v2');
  const requestPreview = useMemo(() => {
    if (!runId.trim() || !cases[0]?.name.trim()) return null;
    return campaignRequest(runId, durationSeconds, tlsMode, cases);
  }, [cases, durationSeconds, runId, tlsMode]);
  const acmeIssues = useMemo(() => campaignAcmeIssues(tlsMode, cases), [cases, tlsMode]);

  function selectRunId(value: string) {
    setSelectedRunId(value || null);
    if (connectionId && value) rememberRunId(connectionId, value);
  }

  async function submitCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connectionId || !csrfToken || !canMutate || !requestPreview || acmeIssues.length) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    selectRunId(requestPreview.run_id);
    try {
      const result = await apiClient.createTestCampaign(connectionId, requestPreview, csrfToken);
      setMessage(`IACP aceptó la solicitud de campaña ${requestPreview.run_id}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['test-campaign-tracks', connectionId] }),
        queryClient.invalidateQueries({
          queryKey: ['test-campaign', connectionId, requestPreview.run_id],
        }),
      ]);
      if (result.status !== 201)
        setMessage(`IACP respondió HTTP ${result.status} a la solicitud de campaña.`);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No se pudo enviar la campaña.');
      await queryClient.invalidateQueries({ queryKey: ['test-campaign-tracks', connectionId] });
    } finally {
      setBusy(false);
    }
  }

  async function refreshCampaign() {
    if (!connectionId || !selectedRunId) return;
    setError(null);
    try {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['test-campaign', connectionId, selectedRunId],
          exact: true,
        }),
        queryClient.invalidateQueries({ queryKey: ['test-campaign-tracks', connectionId] }),
      ]);
      setMessage('Se solicitó una nueva lectura de la campaña publicada.');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No se pudo actualizar la campaña.');
    }
  }

  async function sendHeartbeat() {
    if (!connectionId || !selectedRunId || !csrfToken || !canMutate || busy) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiClient.heartbeatTestCampaign(connectionId, selectedRunId, csrfToken);
      setMessage(`Heartbeat enviado para ${selectedRunId}; respuesta HTTP ${result.status}.`);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['test-campaign', connectionId, selectedRunId],
          exact: true,
        }),
        queryClient.invalidateQueries({ queryKey: ['test-campaign-tracks', connectionId] }),
      ]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No se pudo enviar el heartbeat.');
    } finally {
      setBusy(false);
    }
  }

  async function finishCampaign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connectionId || !selectedRunId || !csrfToken || !canMutate || busy) return;
    const sha = evidenceSha256.trim();
    if (sha && !/^[0-9a-f]{64}$/.test(sha)) {
      setError('El SHA-256 debe tener 64 caracteres hexadecimales en minúscula.');
      return;
    }
    if (!window.confirm(`¿Cerrar la campaña ${selectedRunId} con resultado ${finishResult}?`))
      return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiClient.finishTestCampaign(
        connectionId,
        selectedRunId,
        { result: finishResult, ...(sha ? { evidence_sha256: sha } : {}) },
        csrfToken,
      );
      setMessage(`Resultado enviado para ${selectedRunId}; respuesta HTTP ${result.status}.`);
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['test-campaign', connectionId, selectedRunId],
          exact: true,
        }),
        queryClient.invalidateQueries({ queryKey: ['test-campaign-tracks', connectionId] }),
      ]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No se pudo finalizar la campaña.');
    } finally {
      setBusy(false);
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="CAMPAIGN CONTROL"
        title="Test Campaigns"
        description="Seguimiento operativo de campañas registradas en IACP."
      >
        <LoginRequired />
      </PageFrame>
    );

  return (
    <PageFrame
      eyebrow="CAMPAIGN CONTROL"
      title="Test Campaigns"
      description="Crea campañas trazables, consulta su estado remoto y envía acciones explícitas."
      onRefresh={refreshCampaign}
    >
      <div className="module-grid">
        <section className="module-surface">
          <div className="module-toolbar">
            <label>
              Conexión IACP
              <select
                aria-label="Conexión IACP"
                value={connectionId ?? ''}
                onChange={(event) => {
                  setConnectionId(event.target.value || null);
                  setSelectedRunId(null);
                }}
              >
                <option value="">Selecciona una conexión activa</option>
                {activeConnections.map((connection) => (
                  <option key={connection.id} value={connection.id}>
                    {connectionDescription(connection)}
                  </option>
                ))}
              </select>
            </label>
            <span className="state-chip state-neutral">
              {selectedConnection?.kind === 'controlplane' ? 'PROD · solo lectura' : 'DEV'}
            </span>
          </div>

          {!activeConnections.length ? (
            <EvidenceState
              title="Sin conexión IACP activa"
              reason="Activa una conexión validada desde Connectors para consultar campañas."
            />
          ) : null}

          <h2>
            <FlaskConical size={17} /> Nueva campaña
          </h2>
          <p className="muted-copy">
            Registrar una campaña no crea instancias. Cada recurso debe solicitarse por separado y
            asociarse con el run_id que IACP acepte.
          </p>
          <form className="form-stack" onSubmit={submitCreate}>
            <div className="form-grid-two">
              <label>
                run_id numérico
                <input
                  value={runId}
                  onChange={(event) => setRunId(event.target.value.replace(/\D/g, '').slice(0, 14))}
                  inputMode="numeric"
                  pattern="[0-9]{1,14}"
                  maxLength={14}
                  required
                />
              </label>
              <label>
                Duración (segundos)
                <input
                  type="number"
                  min={300}
                  max={21600}
                  step={1}
                  value={durationSeconds}
                  onChange={(event) => setDurationSeconds(event.target.value)}
                  required
                />
              </label>
              <label>
                Autoridad TLS de campaña
                <select
                  value={tlsMode}
                  onChange={(event) => setTlsMode(event.target.value as 'staging' | 'public')}
                >
                  <option value="staging">Staging · sin certificado público confiable</option>
                  <option value="public">Pública · solicitar emisión pública</option>
                </select>
                <small>
                  IACP valida la autoridad para cada caso. Staging es el valor predeterminado y el
                  modo no cambia la configuración global de DEV.
                </small>
              </label>
            </div>
            {cases.map((item, index) => (
              <fieldset className="access-fieldset" key={index}>
                <legend>
                  Caso {index + 1}
                  {cases.length > 1 ? (
                    <button
                      className="icon-button"
                      aria-label={`Eliminar caso ${index + 1}`}
                      type="button"
                      onClick={() => setCases((current) => current.filter((_, at) => at !== index))}
                    >
                      <X size={14} />
                    </button>
                  ) : null}
                </legend>
                <div className="form-grid-two">
                  <label>
                    Nombre de instancia
                    <input
                      value={item.name}
                      onChange={(event) =>
                        setCases((current) =>
                          current.map((entry, at) =>
                            at === index ? { ...entry, name: event.target.value } : entry,
                          ),
                        )
                      }
                      pattern="(kvm-prueba-[0-9]{3,}|kvm-service-(n8n|nextcloud)-[0-9]{3,}|kvm-agent-(hermes|openclaw)-[0-9]{3,})"
                      maxLength={63}
                      placeholder="kvm-prueba-123"
                      required
                    />
                  </label>
                  <label>
                    Aplicación
                    <select
                      value={item.application}
                      onChange={(event) =>
                        setCases((current) =>
                          current.map((entry, at) =>
                            at === index
                              ? { ...entry, application: event.target.value as CampaignApplication }
                              : entry,
                          ),
                        )
                      }
                    >
                      {applications.map((application) => (
                        <option value={application} key={application}>
                          {application}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {(item.application === 'hermes' || item.application === 'openclaw') && (
                  <label>
                    Receta del agente (opcional)
                    <input
                      inputMode="numeric"
                      pattern="[1-9][0-9]{0,2}"
                      maxLength={3}
                      value={item.agentRecipe}
                      onChange={(event) =>
                        setCases((current) =>
                          current.map((entry, at) =>
                            at === index
                              ? { ...entry, agentRecipe: event.target.value.replace(/\D/gu, '') }
                              : entry,
                          ),
                        )
                      }
                      placeholder="10"
                    />
                    <small>
                      Fija una receta para este caso. IACP confirma si la receta está publicada y
                      autorizada.
                    </small>
                  </label>
                )}
                <label>
                  Dominio externo (opcional)
                  <input
                    value={item.externalDomain}
                    maxLength={253}
                    onChange={(event) =>
                      setCases((current) =>
                        current.map((entry, at) =>
                          at === index ? { ...entry, externalDomain: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                </label>
                <fieldset className="access-fieldset campaign-acme-drill">
                  <legend>Ensayo Multi-CA · staging</legend>
                  <p className="muted-copy">
                    El ensayo es opcional y se limita a esta aplicación de la campaña. IACP no
                    cambia el comportamiento TLS global de DEV.
                  </p>
                  <div className="form-grid-two">
                    <label>
                      Emisor staging preferido
                      <select
                        value={item.acmeIssuer}
                        onChange={(event) =>
                          setCases((current) =>
                            current.map((entry, at) =>
                              at === index
                                ? {
                                    ...entry,
                                    acmeIssuer: event.target.value as AcmeStagingIssuer | '',
                                  }
                                : entry,
                            ),
                          )
                        }
                      >
                        <option value="">Usar preferencia publicada por IACP</option>
                        {acmeStagingIssuers.map((issuer) => (
                          <option value={issuer} key={issuer}>
                            {issuer}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Duración de la interrupción (segundos)
                      <input
                        type="number"
                        min={30}
                        max={1800}
                        step={1}
                        value={item.acmeOutageSeconds}
                        onChange={(event) =>
                          setCases((current) =>
                            current.map((entry, at) =>
                              at === index
                                ? { ...entry, acmeOutageSeconds: event.target.value }
                                : entry,
                            ),
                          )
                        }
                        aria-label={`Duración de interrupción del caso ${index + 1}`}
                      />
                      <small>Entre 30 y 1800 segundos. Requiere al menos un emisor marcado.</small>
                    </label>
                  </div>
                  <div className="form-grid-two">
                    {acmeStagingIssuers.map((issuer) => (
                      <label className="setting-toggle" key={issuer}>
                        <input
                          type="checkbox"
                          checked={item.acmeOutageIssuers.includes(issuer)}
                          onChange={(event) =>
                            setCases((current) =>
                              current.map((entry, at) => {
                                if (at !== index) return entry;
                                const issuers = new Set(entry.acmeOutageIssuers);
                                if (event.target.checked) issuers.add(issuer);
                                else issuers.delete(issuer);
                                return { ...entry, acmeOutageIssuers: [...issuers] };
                              }),
                            )
                          }
                        />
                        <span>
                          <strong>Simular indisponibilidad de {issuer}</strong>
                          <small>Solo durante la ventana de este caso de campaña.</small>
                        </span>
                      </label>
                    ))}
                  </div>
                  <small>
                    Disponible para servicios administrados en una campaña con TLS de staging; no
                    aplica a KVM independiente ni a campañas públicas.
                  </small>
                </fieldset>
                <label className="setting-toggle">
                  <input
                    type="checkbox"
                    checked={item.isolatedBootstrap}
                    onChange={(event) =>
                      setCases((current) =>
                        current.map((entry, at) =>
                          at === index
                            ? { ...entry, isolatedBootstrap: event.target.checked }
                            : entry,
                        ),
                      )
                    }
                  />
                  <span>
                    <strong>Bootstrap aislado</strong>
                    <small>Reserva este bootstrap para un ejecutor de campaña DEV.</small>
                  </span>
                </label>
              </fieldset>
            ))}
            <button
              className="button button-secondary button-small"
              type="button"
              disabled={cases.length >= 48}
              onClick={() =>
                setCases((current) => [
                  ...current,
                  {
                    ...emptyCampaignCase(),
                  },
                ])
              }
            >
              <Plus size={14} /> Agregar caso
            </button>
            {error ? (
              <p className="form-error" role="alert">
                {error}
              </p>
            ) : null}
            {message ? (
              <p className="form-success" role="status">
                {message}
              </p>
            ) : null}
            {acmeIssues.length ? (
              <div className="form-error" role="alert">
                {acmeIssues.map((issue) => (
                  <p key={issue}>{issue}</p>
                ))}
              </div>
            ) : null}
            <button
              className="button button-primary"
              type="submit"
              disabled={!canMutate || busy || !requestPreview || acmeIssues.length > 0}
            >
              <Send size={15} /> {busy ? 'Enviando...' : 'Registrar campaña en IACP'}
            </button>
            {!isAdmin ? (
              <p className="muted-copy">Solo Administrador puede crear o cerrar campañas.</p>
            ) : null}
            {selectedConnection?.kind !== 'controlplane-v2' ? (
              <p className="muted-copy">Las campañas mutativas solo están habilitadas en DEV.</p>
            ) : null}
          </form>

          <details className="advanced-form-section">
            <summary>Vista previa del request</summary>
            {requestPreview ? (
              <>
                <pre className="result-block">{JSON.stringify(requestPreview, null, 2)}</pre>
                <pre className="result-block">
                  {`curl -X POST "$IACOC_URL/api/v2/test-campaigns?connectionId=${connectionId ?? '[connectionId]'}" -H "Content-Type: application/json" -H "X-CSRF-Token: [sesión autenticada]" --data ${shellQuote(JSON.stringify(requestPreview))}`}
                </pre>
              </>
            ) : (
              <p className="muted-copy">Completa el run_id y al menos un caso válido.</p>
            )}
          </details>
        </section>

        <section className="module-surface">
          <div className="module-toolbar">
            <label>
              Campaña registrada en este conector
              <select
                value={selectedRunId ?? ''}
                onChange={(event) => selectRunId(event.target.value)}
                disabled={!trackedItems.length}
              >
                <option value="">Selecciona run_id</option>
                {trackedItems.map((campaign) => (
                  <option key={campaign.runId} value={campaign.runId}>
                    {campaign.runId} · {campaign.submissionStatus} · {campaign.lastAction}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="icon-button"
              type="button"
              aria-label="Actualizar campaña"
              disabled={!selectedRunId || remoteCampaign.isFetching}
              onClick={() => void refreshCampaign()}
            >
              <RefreshCw size={15} />
            </button>
          </div>
          <p className="muted-copy">
            La lista es el registro local persistente de campañas enviadas desde IACoC; el OpenAPI
            solo expone consulta individual.
          </p>
          {tracks.isError ? (
            <EvidenceState
              title="No se pudo leer el registro local"
              reason="Verifica sesión y permisos de lectura del conector. No se muestran datos de caché tras una revocación."
              tone="warning"
            />
          ) : null}
          {selectedRunId ? (
            <>
              <div className="result-block">
                <strong>Estado de seguimiento local</strong>
                <div className="detail-fact-grid">
                  <span>Solicitud BFF</span>
                  <strong>{selectedTrack?.submissionStatus ?? 'Sin registro local'}</strong>
                  <span>Última acción</span>
                  <strong>{selectedTrack?.lastAction ?? '—'}</strong>
                  <span>Registro local actualizado</span>
                  <strong>{selectedTrack?.updatedAt ?? '—'}</strong>
                </div>
              </div>
              <div className="module-toolbar">
                <button
                  className="button button-secondary button-small"
                  type="button"
                  onClick={() => void sendHeartbeat()}
                  disabled={
                    !canMutate ||
                    busy ||
                    !selectedTrack ||
                    selectedTrack.submissionStatus !== 'accepted'
                  }
                >
                  Enviar heartbeat
                </button>
              </div>
              <form className="form-stack" onSubmit={finishCampaign}>
                <label>
                  Resultado de cierre
                  <select
                    value={finishResult}
                    onChange={(event) =>
                      setFinishResult(
                        event.target.value as 'PASS' | 'FAIL' | 'BLOCKED' | 'CANCELLED',
                      )
                    }
                  >
                    <option value="PASS">PASS</option>
                    <option value="FAIL">FAIL</option>
                    <option value="BLOCKED">BLOCKED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </label>
                <label>
                  SHA-256 de evidencia (opcional)
                  <input
                    value={evidenceSha256}
                    onChange={(event) => setEvidenceSha256(event.target.value)}
                    maxLength={64}
                    pattern="[0-9a-f]{64}"
                    placeholder="64 caracteres hexadecimales en minúscula"
                  />
                </label>
                <button
                  className="button button-secondary"
                  type="submit"
                  disabled={
                    !canMutate ||
                    busy ||
                    !selectedTrack ||
                    selectedTrack.submissionStatus !== 'accepted'
                  }
                >
                  <CheckCircle2 size={15} /> Finalizar campaña
                </button>
              </form>
              <div className="result-block">
                <strong>Estado publicado por IACP</strong>
                {remoteCampaign.isPending ? (
                  <p className="muted-copy">Consultando run_id…</p>
                ) : null}
                {remoteCampaign.isError ? (
                  <p className="form-error" role="alert">
                    {remoteCampaign.error instanceof ApiError
                      ? remoteCampaign.error.message
                      : 'No se pudo consultar la campaña.'}
                  </p>
                ) : null}
                {remoteCampaign.data ? (
                  <pre>{JSON.stringify(remoteCampaign.data.result, null, 2)}</pre>
                ) : null}
                {!remoteCampaign.isPending && !remoteCampaign.isError && !remoteCampaign.data ? (
                  <p className="muted-copy">Sin respuesta publicada para esta lectura.</p>
                ) : null}
              </div>
            </>
          ) : (
            <EvidenceState
              title="Sin campañas registradas"
              reason="Crea una campaña en IACP para persistir su run_id y consultar su estado remoto."
            />
          )}
        </section>
      </div>
    </PageFrame>
  );
}
