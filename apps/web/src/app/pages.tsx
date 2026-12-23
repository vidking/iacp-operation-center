import { providerAvailabilityLabel, providerDisplayName } from './provider-presentation';
import { AgentModelPicker } from './agent-model-picker';
import { useAgentModelDiscovery } from './agent-model-discovery';
import { useQueryClient } from '@tanstack/react-query';
import {
  Check,
  LockKeyhole,
  MonitorCog,
  PlugZap,
  Settings2,
  Trash2,
  UserRoundPlus,
} from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from '@tanstack/react-router';
import { GlassSurface } from '@iacoc/ui';
import { ApiError, apiClient } from '@iacoc/api-client';
import type {
  Connection,
  ConnectionGrant,
  ConnectionKind,
  Density,
  FontScale,
  AgentReauthentication,
  ResourceGrant,
  Role,
  Theme,
  User,
} from '@iacoc/contracts';
import {
  clearSessionScopedQueryState,
  useConnections,
  useEnvironments,
  useServiceProvisioning,
  useOverviewSourceSnapshots,
  usePlans,
  useSession,
  useSettings,
  useUsers,
} from './query';
import {
  DetailFact,
  EvidenceState,
  LoginRequired,
  PageFrame,
  UnavailableState,
} from './components';
import { stringOptions } from './provisioning/model';
import { formatRemoteDate, statusLabel } from './format';
export { ApiExplorerPage } from './api-explorer';

const UnifiedProvisioningWizard = lazy(() =>
  import('./provisioning/wizard').then((module) => ({ default: module.UnifiedProvisioningWizard })),
);

type LoginForm = { username: string; password: string };

export function HomeRedirect() {
  const navigate = useNavigate();
  useEffect(() => {
    void navigate({ to: '/app/overview', replace: true });
  }, [navigate]);
  return null;
}

export function LoginPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useStateMessage();
  const { register, handleSubmit, formState } = useForm<LoginForm>();

  async function submit(values: LoginForm) {
    setError(null);
    try {
      await apiClient.login(values.username, values.password);
      clearSessionScopedQueryState(queryClient);
      await queryClient.fetchQuery({
        queryKey: ['session'],
        queryFn: () => apiClient.session(),
        staleTime: 30_000,
      });
      await navigate({ to: '/app/overview' });
    } catch {
      setError('No fue posible iniciar sesión. Verifica la identidad local autorizada.');
    }
  }

  return (
    <div className="login-shell portal-login">
      <div className="login-brand">
        <img src="/branding/iacp-mark.svg" alt="" className="brand-mark large" />
        <h1>Cyberfuel Cloud</h1>
        <p>Servidor, aplicaciones y agentes en un solo lugar.</p>
      </div>
      <GlassSurface className="login-card">
        <div className="card-icon">
          <LockKeyhole size={20} />
        </div>
        <h2>Accede a tu portal</h2>
        <form onSubmit={handleSubmit(submit)} className="form-stack">
          <label>
            Usuario
            <input {...register('username', { required: true })} autoComplete="username" />
          </label>
          <label>
            Contraseña
            <input
              {...register('password', { required: true })}
              type="password"
              autoComplete="current-password"
            />
          </label>
          {error ? <p className="form-error">{error}</p> : null}
          <button className="button button-primary" disabled={formState.isSubmitting} type="submit">
            {formState.isSubmitting ? 'Validando...' : 'Continuar'}
          </button>
        </form>
      </GlassSurface>
    </div>
  );
}

function useStateMessage() {
  const [value, setValue] = useState<string | null>(null);
  return [value, setValue] as const;
}

function EvidenceRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="evidence-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

const ACTIVE_CONNECTION_STORAGE_KEY = 'iacoc-v2-active-connection';

function storedActiveConnectionId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(ACTIVE_CONNECTION_STORAGE_KEY);
  } catch {
    return null;
  }
}

function useActiveConnectionId(connections: Connection[] | undefined) {
  const [connectionId, setConnectionIdState] = useState<string | null>(storedActiveConnectionId);
  const setConnectionId = (value: string) => {
    setConnectionIdState(value);
    try {
      window.localStorage.setItem(ACTIVE_CONNECTION_STORAGE_KEY, value);
    } catch {
      // localStorage can be unavailable in hardened/private browsing modes.
    }
  };
  useEffect(() => {
    if (!connections) return;
    const active = connections.filter((connection) => connection.active);
    const selected = active.some((connection) => connection.id === connectionId)
      ? connectionId
      : (active.find((connection) => connection.id === storedActiveConnectionId())?.id ??
        active[0]?.id ??
        null);
    if (selected !== connectionId) setConnectionIdState(selected);
    if (selected) {
      try {
        window.localStorage.setItem(ACTIVE_CONNECTION_STORAGE_KEY, selected);
      } catch {
        // localStorage is a convenience; the server remains the source of truth.
      }
    }
  }, [connectionId, connections]);
  return [connectionId, setConnectionId] as const;
}

function firstRemoteValue(item: Record<string, unknown>, keys: string[]): unknown {
  for (const key of keys) {
    const value = item[key];
    if (value !== null && value !== undefined && value !== '') return value;
  }
  return null;
}

function remoteText(item: Record<string, unknown>, keys: string[], fallback = 'No publicado') {
  const value = firstRemoteValue(item, keys);
  if (Array.isArray(value)) return value.length > 0 ? value.join(', ') : fallback;
  if (value && typeof value === 'object') return JSON.stringify(value);
  return value === null ? fallback : String(value);
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function isAssignableInstance(item: Record<string, unknown>): boolean {
  const status = String(
    firstRemoteValue(item, ['normalized_status', 'status']) ?? '',
  ).toLowerCase();
  return !['deleted', 'deleting', 'failed', 'uncertain'].includes(status);
}

export function ProvisioningPage({
  initialProduct = '',
  source = 'provisioning',
  presentationMode = 'customer',
  existingInstanceId,
  replacementId,
  preferredConnectionId,
}: {
  initialProduct?: string;
  source?: 'provisioning' | 'marketplace' | 'instances' | 'applications' | 'agents';
  presentationMode?: 'customer' | 'technical';
  existingInstanceId?: string;
  replacementId?: string;
  preferredConnectionId?: string;
}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const sourceConnections = connections.data;
  const [activeConnectionId, setConnectionId] = useActiveConnectionId(sourceConnections);
  const connectionId =
    preferredConnectionId && sourceConnections?.some((item) => item.id === preferredConnectionId)
      ? preferredConnectionId
      : activeConnectionId;
  return (
    <Suspense
      fallback={
        <div className="wizard-catalog-loading" role="status">
          Opening Provisioning Studio…
        </div>
      }
    >
      <UnifiedProvisioningWizard
        connections={sourceConnections ?? []}
        connectionId={connectionId}
        onConnectionChange={setConnectionId}
        initialProduct={initialProduct}
        source={source}
        presentationMode={presentationMode}
        existingInstanceId={existingInstanceId}
        replacementId={replacementId}
        preferredConnectionId={preferredConnectionId}
      />
    </Suspense>
  );
}

export function CloudMarketplacePage() {
  return <ProvisioningPage source="marketplace" />;
}

export function AgentManagementPanel({
  service,
  application,
  connectionId,
  serviceId,
  canOperate,
}: {
  service: Record<string, unknown>;
  application?: Record<string, unknown>;
  connectionId: string | null;
  serviceId: string;
  canOperate: boolean;
}) {
  const queryClient = useQueryClient();
  const session = useSession();
  const appId = String(service.application_id ?? '');
  const isAgent = appId === 'hermes' || appId === 'openclaw';
  const provisioning = useServiceProvisioning(connectionId, serviceId, isAgent);
  const [mode, setMode] = useState<'subscription' | 'api_key'>('subscription');
  const [providerId, setProviderId] = useState('');
  const [modelId, setModelId] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const trace = provisioning.data?.item ?? {};
  const auth = record(trace.auth);
  const publishedProviders = useMemo(
    () =>
      Array.isArray(application?.providers)
        ? application.providers.filter(
            (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
          )
        : [],
    [application?.providers],
  );
  const selectedProvider = publishedProviders.find((item) => item.api_provider_id === providerId);
  const supportedProviders = publishedProviders.filter(
    (item) =>
      item.enabled === true &&
      Array.isArray(item.auth_modes) &&
      item.auth_modes.includes('api_key'),
  );
  const supportedAuthModes = useMemo(
    () =>
      Array.isArray(application?.auth_modes)
        ? application.auth_modes.filter(
            (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
          )
        : [],
    [application?.auth_modes],
  );
  const selectedModeId = mode === 'subscription' ? 'oauth' : 'api_key';
  const selectedProviderCompatible = Boolean(
    selectedProvider &&
    Array.isArray(selectedProvider.auth_modes) &&
    selectedProvider.auth_modes.includes(selectedModeId),
  );
  const catalogModelIds = selectedProviderCompatible
    ? [
        ...new Set([
          ...stringOptions(selectedProvider?.recommended_models),
          ...stringOptions(selectedProvider?.models),
        ]),
      ]
    : [];
  const availableRecoveryActions = Array.isArray(trace.available_actions)
    ? trace.available_actions.filter(
        (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
      )
    : [];
  const actionRequired = record(trace.action_required);
  const apiKeyRecoveryAvailable =
    actionRequired.id === 'reauthenticate_api_key' ||
    availableRecoveryActions.some((item) => item.id === 'reauthenticate_api_key');
  const subscriptionRecoveryAvailable =
    actionRequired.id === 'restart_subscription' ||
    availableRecoveryActions.some((item) => item.id === 'restart_subscription');
  const lookup = useAgentModelDiscovery({
    connectionId,
    applicationId: appId,
    provider: providerId,
    apiKey,
    baseUrl,
    csrf: session.data?.csrfToken ?? undefined,
    enabled:
      canOperate &&
      isAgent &&
      mode === 'api_key' &&
      apiKeyRecoveryAvailable &&
      Boolean(selectedProvider && supportedProviders.includes(selectedProvider)),
  });
  const canApplyModel =
    mode === 'api_key'
      ? Boolean(
          apiKeyRecoveryAvailable &&
          selectedProviderCompatible &&
          lookup.data?.verified &&
          lookup.data.models.includes(modelId),
        )
      : subscriptionRecoveryAvailable;
  const phase = firstRemoteValue(trace, ['phase', 'state']);
  const functionalStatus = firstRemoteValue(trace, ['functional_status', 'agent_health']);
  const initializedAgentSettings = useRef('');

  useEffect(() => {
    const hasPublishedAuth =
      typeof auth.provider === 'string' ||
      typeof auth.auth_mode === 'string' ||
      typeof auth.authentication_mode === 'string' ||
      typeof auth.mode === 'string';
    if (
      !provisioning.data?.item ||
      !hasPublishedAuth ||
      initializedAgentSettings.current === serviceId
    )
      return;
    const currentAuthMode = String(auth.auth_mode ?? auth.authentication_mode ?? auth.mode ?? '');
    const publishedProvider = String(auth.provider ?? '');
    const provider = publishedProviders.find(
      (item) =>
        item.api_provider_id === publishedProvider || item.provider_id === publishedProvider,
    );
    const providerModes = stringOptions(provider?.auth_modes);
    const matchingMode = supportedAuthModes.find((item) => {
      const id = String(item.id ?? '');
      return (
        (id === 'oauth' && /oauth|subscription/i.test(currentAuthMode)) || id === currentAuthMode
      );
    });
    const selectedAuthMode =
      matchingMode && matchingMode.id === 'oauth'
        ? 'oauth'
        : matchingMode
          ? String(matchingMode.id)
          : providerModes.length === 1
            ? providerModes[0]
            : '';
    if (selectedAuthMode) setMode(selectedAuthMode === 'oauth' ? 'subscription' : 'api_key');
    if (provider && selectedAuthMode && providerModes.includes(selectedAuthMode))
      setProviderId(String(provider.api_provider_id ?? provider.provider_id));
    setModelId('');
    setBaseUrl('');
    setApiKey('');
    initializedAgentSettings.current = serviceId;
  }, [auth, provisioning.data?.item, publishedProviders, serviceId, supportedAuthModes]);

  if (!isAgent) return null;

  async function reauthenticate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!connectionId || !canOperate || busy || !canApplyModel) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const request =
        mode === 'subscription'
          ? ({ mode: 'subscription' } as AgentReauthentication)
          : ({
              mode: 'api_key',
              provider: providerId,
              ...(modelId ? { model_id: modelId } : {}),
              ...(providerId === 'openai-compatible' && baseUrl ? { base_url: baseUrl } : {}),
              provider_api_key: apiKey,
            } as AgentReauthentication);
      await apiClient.reauthenticateAgent(
        connectionId,
        serviceId,
        request,
        session.data?.csrfToken ?? '',
      );
      setNotice('La solicitud de autenticación fue aceptada por IACP. Sigue la fase publicada.');
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['service-provisioning', connectionId, serviceId],
        }),
        queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId, serviceId] }),
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
      ]);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'IACP no aceptó la solicitud.');
    } finally {
      setApiKey('');
      setBusy(false);
    }
  }

  return (
    <section className="portal-server-card agent-management-panel" aria-label="Agente de IA">
      <div className="detail-section-heading">
        <span className="eyebrow">AGENTE DE IA · {appId.toUpperCase()}</span>
        <strong>Operación y autenticación</strong>
      </div>
      {provisioning.isError ? (
        <EvidenceState
          title="Estado de aprovisionamiento no disponible"
          tone="warning"
          reason="IACP no publicó la traza actual del servicio. No se completa con una suposición local."
        />
      ) : null}
      <div className="detail-fact-grid">
        <DetailFact
          label="Infraestructura"
          value={statusLabel(remoteText(service, ['infrastructure_status'], 'unknown'))}
        />
        <DetailFact
          label="Servicio"
          value={statusLabel(remoteText(service, ['status'], 'unknown'))}
        />
        <DetailFact label="Bootstrap" value={statusLabel(phase)} />
        <DetailFact
          label="Autenticación"
          value={statusLabel(remoteText(auth, ['status'], 'unknown'))}
        />
        <DetailFact label="Proveedor" value={remoteText(auth, ['provider'], 'No publicado')} />
        <DetailFact label="Modelo" value={remoteText(auth, ['model_id'], 'No publicado')} />
        <DetailFact
          label="Salud funcional del agente"
          value={
            typeof functionalStatus === 'string'
              ? statusLabel(functionalStatus)
              : 'No publicada por IACP'
          }
        />
        <DetailFact
          label="Progreso publicado"
          value={
            typeof record(trace.progress).percent === 'number'
              ? `${String(record(trace.progress).percent)}%`
              : 'No publicado'
          }
        />
      </div>
      <p className="muted-copy">
        Una KVM lista o un bootstrap completado no certifican que el agente haya respondido a una
        inferencia. Esa evidencia se mantiene como desconocida mientras IACP no publique una prueba
        funcional.
      </p>
      {canOperate ? (
        <form className="form-grid" onSubmit={reauthenticate}>
          <label>
            Método de autenticación
            <select
              value={mode}
              onChange={(event) => {
                const nextMode = event.target.value === 'api_key' ? 'api_key' : 'subscription';
                if (nextMode === mode) return;
                setMode(nextMode);
                const nextProviderMode = nextMode === 'subscription' ? 'oauth' : 'api_key';
                const compatibleProviders = publishedProviders.filter(
                  (item) =>
                    item.enabled === true &&
                    Array.isArray(item.auth_modes) &&
                    item.auth_modes.includes(nextProviderMode),
                );
                const currentProvider = compatibleProviders.find(
                  (item) => item.api_provider_id === providerId,
                );
                setProviderId(
                  String(
                    currentProvider?.api_provider_id ??
                      (compatibleProviders.length === 1
                        ? (compatibleProviders[0]?.api_provider_id ?? '')
                        : ''),
                  ),
                );
                setModelId('');
                setBaseUrl('');
                setApiKey('');
              }}
            >
              {supportedAuthModes.map((item) => (
                <option
                  key={String(item.id)}
                  value={item.id === 'oauth' ? 'subscription' : String(item.id)}
                  disabled={
                    item.enabled === false ||
                    (item.id === 'oauth' && !subscriptionRecoveryAvailable) ||
                    (item.id === 'api_key' && !apiKeyRecoveryAvailable)
                  }
                >
                  {typeof item.label === 'string'
                    ? item.label
                    : item.id === 'oauth'
                      ? 'Conectar mi cuenta'
                      : item.id === 'api_key'
                        ? 'Utilizar mi propia API key'
                        : item.id === 'managed_credits'
                          ? 'Acceso administrado'
                          : String(item.id)}
                  {providerAvailabilityLabel(item.status)
                    ? ` · ${providerAvailabilityLabel(item.status)}`
                    : ''}
                </option>
              ))}
            </select>
          </label>
          {!canApplyModel ? (
            <p className="muted-copy form-wide" role="status">
              {mode === 'subscription'
                ? 'La continuación de OAuth solo está disponible cuando IACP publica la acción de autorización pendiente.'
                : apiKeyRecoveryAvailable
                  ? 'Valida la clave y selecciona un modelo devuelto por IACP para continuar.'
                  : 'IACP no publicó una acción de cambio de proveedor para el estado actual del agente.'}
            </p>
          ) : null}
          {mode === 'api_key' && apiKeyRecoveryAvailable ? (
            <>
              <label>
                Proveedor de IA
                <select
                  value={providerId}
                  onChange={(event) => {
                    setProviderId(event.target.value);
                    setModelId('');
                    setBaseUrl('');
                    setApiKey('');
                  }}
                  required
                >
                  <option value="">Selecciona proveedor</option>
                  {publishedProviders.map((provider) => {
                    const enabled = supportedProviders.includes(provider);
                    return (
                      <option
                        key={String(provider.api_provider_id)}
                        value={String(provider.api_provider_id)}
                        disabled={!enabled}
                      >
                        {providerDisplayName(provider.provider_id ?? provider.api_provider_id)}
                        {providerAvailabilityLabel(provider.status)
                          ? ` · ${providerAvailabilityLabel(provider.status)}`
                          : ''}
                      </option>
                    );
                  })}
                </select>
              </label>
              {providerId === 'openai-compatible' ? (
                <label>
                  URL base HTTPS
                  <input
                    value={baseUrl}
                    onChange={(event) => {
                      setBaseUrl(event.target.value);
                      setModelId('');
                    }}
                    type="url"
                    required
                    pattern="https://.*"
                    placeholder="https://api.example.com/v1"
                  />
                </label>
              ) : null}
              <label>
                API key
                <input
                  type="password"
                  autoComplete="new-password"
                  value={apiKey}
                  onChange={(event) => {
                    setApiKey(event.target.value);
                    setModelId('');
                  }}
                  minLength={1}
                  maxLength={8192}
                  required
                />
              </label>
              <AgentModelPicker
                models={lookup.data?.verified ? lookup.data.models : catalogModelIds}
                recommended={
                  lookup.data?.verified
                    ? lookup.data.recommended
                    : stringOptions(selectedProvider?.recommended_models)
                }
                value={modelId}
                onChange={setModelId}
                lookup={lookup}
                byok
              />
            </>
          ) : null}
          {error ? (
            <p className="form-error form-wide" role="alert">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p className="form-success form-wide" role="status">
              {notice}
            </p>
          ) : null}
          <button
            className="button button-secondary form-wide"
            type="submit"
            disabled={busy || !canApplyModel}
          >
            {busy ? 'Enviando…' : 'Solicitar reautenticación a IACP'}
          </button>
        </form>
      ) : (
        <p className="muted-copy">Solo Administrator puede cambiar la autenticación del agente.</p>
      )}
    </section>
  );
}

export function UsersPage() {
  const session = useSession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const users = useUsers(Boolean(session.data?.authenticated));
  const connections = useConnections(Boolean(session.data?.authenticated));
  const [sourceRefreshKey, setSourceRefreshKey] = useState('');
  const sourceSnapshots = useOverviewSourceSnapshots(
    connections.data ?? [],
    Boolean(session.data?.authenticated && session.data.user?.role === 'Administrador'),
    sourceRefreshKey,
  );
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [drafts, setDrafts] = useState<
    Record<string, { role: Role; grants: ConnectionGrant[]; resourceGrants: ResourceGrant[] }>
  >({});
  const [passwordDrafts, setPasswordDrafts] = useState<Record<string, string>>({});
  const [newGrants, setNewGrants] = useState<ConnectionGrant[]>([]);
  const [newResourceGrants, setNewResourceGrants] = useState<ResourceGrant[]>([]);
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';
  const { register, handleSubmit, reset } = useForm<{
    username: string;
    password: string;
    role: Role;
    tenant: string;
  }>({ defaultValues: { role: 'Lector', tenant: session.data?.user?.tenant ?? '' } });

  useEffect(() => {
    if (!users.data) return;
    setDrafts((current) => {
      const next = { ...current };
      for (const user of users.data) {
        if (!next[user.id]) {
          next[user.id] = {
            role: user.role,
            grants: user.grants,
            resourceGrants: user.resourceGrants ?? [],
          };
        }
      }
      return next;
    });
  }, [users.data]);

  const resourceOptions = sourceSnapshots.flatMap((snapshot) => {
    const payload = snapshot.instances.data as { items?: Record<string, unknown>[] } | undefined;
    return (payload?.items ?? []).flatMap((item) => {
      const instanceId = item.instance_id ?? item.id;
      if (typeof instanceId !== 'string' || !isAssignableInstance(item)) return [];
      return [
        {
          connectionId: snapshot.connection.id,
          instanceId,
          label: remoteText(item, ['name', 'instance_name'], instanceId),
          source: snapshot.connection.name,
        },
      ];
    });
  });
  const resourceOptionKeys = new Set(
    resourceOptions.map((option) => `${option.connectionId}:${option.instanceId}`),
  );
  const resourceOptionsReady =
    connections.data !== undefined &&
    sourceSnapshots.length === connections.data.filter((connection) => connection.active).length &&
    sourceSnapshots.every(
      (snapshot) =>
        !snapshot.instances.isPending &&
        !snapshot.instances.isFetching &&
        !snapshot.instances.isError,
    );

  async function create(values: {
    username: string;
    password: string;
    role: Role;
    tenant: string;
  }) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.createUser(
        { ...values, grants: newGrants, resourceGrants: newResourceGrants },
        csrfToken,
      );
      reset({ username: '', password: '', role: 'Lector', tenant: values.tenant });
      setNewGrants([]);
      setNewResourceGrants([]);
      await users.refetch();
      setMessage('Identidad creada. Sus conectores asignados quedan limitados por el BFF.');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No fue posible crear la identidad.');
    } finally {
      setBusy(false);
    }
  }

  async function save(user: User) {
    if (!csrfToken) return;
    const draft = drafts[user.id] ?? {
      role: user.role,
      grants: user.grants,
      resourceGrants: user.resourceGrants ?? [],
    };
    setBusy(true);
    setError(null);
    setMessage(null);
    const newPassword = passwordDrafts[user.id]?.trim() ?? '';
    if (newPassword && !window.confirm(`¿Cambiar la contraseña local de ${user.username}?`)) {
      setBusy(false);
      return;
    }
    try {
      const resourceGrants = resourceOptionsReady
        ? draft.resourceGrants.filter((grant) =>
            resourceOptionKeys.has(`${grant.connectionId}:${grant.instanceId}`),
          )
        : draft.resourceGrants;
      await apiClient.updateUser(
        user.id,
        { ...draft, resourceGrants, ...(newPassword ? { password: newPassword } : {}) },
        csrfToken,
      );
      setPasswordDrafts((current) => ({ ...current, [user.id]: '' }));
      await queryClient.invalidateQueries({ queryKey: ['users'] });
      if (newPassword && user.id === session.data?.user?.id) {
        clearSessionScopedQueryState(queryClient);
        await navigate({ to: '/login' });
        return;
      }
      setMessage(
        newPassword
          ? `Contraseña actualizada para ${user.username}.`
          : `Permisos actualizados para ${user.username}.`,
      );
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No fue posible guardar los permisos.');
    } finally {
      setBusy(false);
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="ADMINISTRATION"
        title="Users & Access"
        description="Roles y conectores asignados."
      >
        <LoginRequired />
      </PageFrame>
    );
  if (!isAdmin && !session.isPending)
    return (
      <PageFrame
        eyebrow="ADMINISTRATION"
        title="Users & Access"
        description="Roles y conectores asignados."
      >
        <EvidenceState
          title="Permiso de administrador requerido"
          reason="La administración de identidades requiere Administrador del tenant."
        />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="ADMINISTRATION"
      title="Users & Access"
      description="Lector y Operador observan los recursos asignados. Solo Administrador solicita acciones y administra el tenant."
      onRefresh={() => {
        setSourceRefreshKey(String(Date.now()));
        return queryClient.invalidateQueries({
          type: 'active',
          predicate: (query) => query.queryKey[0] !== 'overview-snapshot',
        });
      }}
    >
      <div className="admin-grid">
        <GlassSurface className="module-surface new-user-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">NUEVA IDENTIDAD</span>
              <h3>Crear usuario local</h3>
            </div>
            <UserRoundPlus size={20} />
          </div>
          <form className="form-stack" onSubmit={handleSubmit(create)}>
            <label>
              Usuario
              <input {...register('username', { required: true })} autoComplete="off" />
            </label>
            <label>
              Contraseña inicial
              <input
                {...register('password', { required: true, minLength: 12 })}
                type="password"
                autoComplete="new-password"
              />
            </label>
            <label>
              Tenant local
              <input {...register('tenant', { required: true })} />
            </label>
            <label>
              Rol
              <select {...register('role')}>
                <option value="Lector">Lector · lectura asignada</option>
                <option value="Operador">Operador · observación asignada</option>
                <option value="Administrador">Administrador · todo</option>
              </select>
            </label>
            <GrantEditor
              grants={newGrants}
              connections={connections.data ?? []}
              onChange={setNewGrants}
            />
            <ResourceGrantEditor
              grants={newResourceGrants}
              options={resourceOptions}
              onChange={setNewResourceGrants}
            />
            <button className="button button-primary" type="submit" disabled={busy}>
              {busy ? 'Guardando...' : 'Crear identidad'}
            </button>
          </form>
        </GlassSurface>
        <GlassSurface className="module-surface admin-users-panel">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CONTROL DE ACCESO</span>
              <h3>{users.data?.length ?? 0} identidades locales</h3>
            </div>
            <MonitorCog size={20} />
          </div>
          {users.isPending ? <p className="muted-copy">Cargando identidades...</p> : null}
          {!users.isPending && (users.data?.length ?? 0) === 0 ? (
            <div className="empty-inline">
              <MonitorCog size={18} />
              <span>No hay identidades adicionales. Crea la primera desde este panel.</span>
            </div>
          ) : null}
          <div className="user-list">
            {users.data?.map((user) => {
              const draft = drafts[user.id] ?? {
                role: user.role,
                grants: user.grants,
                resourceGrants: user.resourceGrants ?? [],
              };
              return (
                <div className="user-row" key={user.id}>
                  <div className="user-row-heading">
                    <div className="primary-cell">
                      <strong>{user.username}</strong>
                      <span>{user.tenant}</span>
                      <small>Creado {formatRemoteDate(user.createdAt)}</small>
                    </div>
                    <select
                      value={draft.role}
                      onChange={(event) =>
                        setDrafts((current) => ({
                          ...current,
                          [user.id]: { ...draft, role: event.target.value as Role },
                        }))
                      }
                    >
                      <option value="Lector">Lector</option>
                      <option value="Operador">Operador</option>
                      <option value="Administrador">Administrador</option>
                    </select>
                    <button
                      className="button button-secondary button-small"
                      type="button"
                      disabled={busy}
                      onClick={() => void save(user)}
                    >
                      <Check size={13} /> Guardar
                    </button>
                  </div>
                  {draft.role === 'Administrador' ? (
                    <p className="muted-copy">
                      Acceso de administrador a los conectores del workspace.
                    </p>
                  ) : (
                    <>
                      <GrantEditor
                        grants={draft.grants}
                        connections={connections.data ?? []}
                        onChange={(grants) =>
                          setDrafts((current) => ({ ...current, [user.id]: { ...draft, grants } }))
                        }
                      />
                      <ResourceGrantEditor
                        grants={draft.resourceGrants}
                        options={resourceOptions}
                        onChange={(resourceGrants) =>
                          setDrafts((current) => ({
                            ...current,
                            [user.id]: { ...draft, resourceGrants },
                          }))
                        }
                      />
                    </>
                  )}
                  <label className="setting-control">
                    Cambiar contraseña local (opcional)
                    <input
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      value={passwordDrafts[user.id] ?? ''}
                      onChange={(event) =>
                        setPasswordDrafts((current) => ({
                          ...current,
                          [user.id]: event.target.value,
                        }))
                      }
                    />
                    <small>Al cambiarla, se cerrarán todas las sesiones de esta identidad.</small>
                  </label>
                </div>
              );
            })}
          </div>
          {message ? <p className="form-success">{message}</p> : null}
          {error ? <p className="form-error">{error}</p> : null}
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

function GrantEditor({
  grants,
  connections,
  onChange,
}: {
  grants: ConnectionGrant[];
  connections: Connection[];
  onChange: (grants: ConnectionGrant[]) => void;
}) {
  return (
    <div className="grant-editor">
      <span className="eyebrow">CONECTORES ASIGNADOS</span>
      {connections.length === 0 ? (
        <span className="muted-copy">No hay conectores registrados.</span>
      ) : null}
      {connections.map((connection) => {
        const grant = grants.find((item) => item.connectionId === connection.id) ?? {
          connectionId: connection.id,
          canRead: false,
          canOperate: false,
        };
        return (
          <div className="grant-row" key={connection.id}>
            <strong>{connection.name}</strong>
            <label>
              <input
                type="checkbox"
                checked={grant.canRead}
                onChange={() => onChange(toggleReadGrant(grants, connection.id))}
              />{' '}
              Leer
            </label>
          </div>
        );
      })}
    </div>
  );
}

function toggleReadGrant(grants: ConnectionGrant[], connectionId: string) {
  const current = grants.find((grant) => grant.connectionId === connectionId);
  const others = grants.filter((grant) => grant.connectionId !== connectionId);
  return current?.canRead
    ? others
    : [...others, { connectionId, canRead: true, canOperate: false }];
}

type ResourceOption = {
  connectionId: string;
  instanceId: string;
  label: string;
  source: string;
};

function ResourceGrantEditor({
  grants,
  options,
  onChange,
}: {
  grants: ResourceGrant[];
  options: ResourceOption[];
  onChange: (grants: ResourceGrant[]) => void;
}) {
  return (
    <div className="grant-editor resource-grant-editor">
      <span className="eyebrow">INSTANCIAS ASIGNADAS</span>
      <span className="muted-copy">
        Lector y Operador observan únicamente las instancias marcadas.
      </span>
      {options.length === 0 ? (
        <span className="muted-copy">
          No hay inventario publicado para asignar todavía. Activa un conector y actualiza la vista.
        </span>
      ) : null}
      {options.map((option) => {
        const grant = grants.find(
          (item) =>
            item.connectionId === option.connectionId && item.instanceId === option.instanceId,
        ) ?? {
          connectionId: option.connectionId,
          instanceId: option.instanceId,
          canRead: false,
          canOperate: false,
        };
        return (
          <div
            className="grant-row resource-grant-row"
            key={`${option.connectionId}:${option.instanceId}`}
          >
            <div className="primary-cell">
              <strong>{option.label}</strong>
              <span>
                {option.source} · {option.instanceId}
              </span>
            </div>
            <label>
              <input
                type="checkbox"
                checked={grant.canRead}
                onChange={() => onChange(toggleResourceGrantValue(grants, grant, 'canRead'))}
              />{' '}
              Leer
            </label>
          </div>
        );
      })}
    </div>
  );
}

function toggleResourceGrantValue(
  grants: ResourceGrant[],
  current: ResourceGrant,
  field: 'canRead',
) {
  const next = { ...current, [field]: !current[field] };
  next.canOperate = false;
  return !next.canRead && !next.canOperate
    ? grants.filter(
        (grant) =>
          !(grant.connectionId === current.connectionId && grant.instanceId === current.instanceId),
      )
    : [
        ...grants.filter(
          (grant) =>
            !(
              grant.connectionId === current.connectionId && grant.instanceId === current.instanceId
            ),
        ),
        next,
      ];
}

export function SettingsPage() {
  const session = useSession();
  const settings = useSettings(Boolean(session.data?.authenticated));
  const [theme, setTheme] = useState<Theme>('graphite');
  const [fontScale, setFontScale] = useState<FontScale>('normal');
  const [density, setDensity] = useState<Density>('comfortable');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [refreshIntervalSeconds, setRefreshIntervalSeconds] = useState<'off' | '5' | '10' | '30'>(
    '5',
  );
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const csrfToken = session.data?.csrfToken;

  useEffect(() => {
    if (!settings.data) return;
    setTheme(settings.data.theme);
    setFontScale(settings.data.fontScale);
    setDensity(settings.data.density ?? 'comfortable');
    setReducedMotion(settings.data.reducedMotion ?? false);
    setRefreshIntervalSeconds(settings.data.refreshIntervalSeconds ?? '5');
  }, [settings.data]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.fontScale = fontScale;
    document.documentElement.dataset.density = density;
    document.documentElement.dataset.reducedMotion = reducedMotion ? 'true' : 'false';
    window.localStorage.setItem('iacoc-v2-theme', theme);
    window.localStorage.setItem('iacoc-v2-font-scale', fontScale);
    window.localStorage.setItem('iacoc-v2-density', density);
    window.localStorage.setItem('iacoc-v2-reduced-motion', reducedMotion ? 'true' : 'false');
    window.localStorage.setItem('iacoc-v2-refresh-interval', refreshIntervalSeconds);
  }, [theme, fontScale, density, reducedMotion, refreshIntervalSeconds]);

  async function save() {
    if (!csrfToken) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiClient.updateSettings(
        { theme, fontScale, density, reducedMotion, refreshIntervalSeconds },
        csrfToken,
      );
      setMessage('Preferencias guardadas para esta identidad.');
    } catch {
      setMessage('No se pudieron guardar las preferencias. Se mantiene el ajuste local.');
    } finally {
      setBusy(false);
    }
  }

  if (!session.data?.authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow="PREFERENCES"
        title="Settings"
        description="Preferencias de usuario y controles funcionales."
      >
        <LoginRequired />
      </PageFrame>
    );
  return (
    <PageFrame
      eyebrow="PREFERENCES"
      title="Settings"
      description="Ajustes de lectura, apariencia y comportamiento operativo seguro."
    >
      <div className="settings-grid">
        <GlassSurface className="module-surface">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">APARIENCIA</span>
              <h3>Workspace</h3>
            </div>
            <Settings2 size={20} />
          </div>
          <label className="setting-control">
            Tema visual
            <select value={theme} onChange={(event) => setTheme(event.target.value as Theme)}>
              <option value="graphite">Graphite Glass · oscuro</option>
              <option value="light">Glass Light · claro</option>
            </select>
          </label>
          <label className="setting-control">
            Tamaño de letra
            <select
              value={fontScale}
              onChange={(event) => setFontScale(event.target.value as FontScale)}
            >
              <option value="compact">Compacto</option>
              <option value="normal">Normal</option>
              <option value="large">Grande</option>
              <option value="xlarge">Muy grande</option>
            </select>
          </label>
          <label className="setting-control">
            Densidad operativa
            <select value={density} onChange={(event) => setDensity(event.target.value as Density)}>
              <option value="comfortable">Cómoda</option>
              <option value="compact">Compacta</option>
            </select>
          </label>
          <label className="setting-toggle">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(event) => setReducedMotion(event.target.checked)}
            />
            <span>
              <strong>Reducir movimiento</strong>
              <small>Desactiva transiciones y animaciones no esenciales.</small>
            </span>
          </label>
          <label className="setting-control">
            Refresco de evidencia
            <select
              value={refreshIntervalSeconds}
              onChange={(event) =>
                setRefreshIntervalSeconds(event.target.value as 'off' | '5' | '10' | '30')
              }
            >
              <option value="off">Manual</option>
              <option value="5">Cada 5 segundos</option>
              <option value="10">Cada 10 segundos</option>
              <option value="30">Cada 30 segundos</option>
            </select>
          </label>
          <p className="muted-copy">
            El tamaño se aplica inmediatamente y se guarda en la sesión local. Respeta el modo
            reducido del sistema.
          </p>
          <button
            className="button button-primary"
            type="button"
            disabled={busy}
            onClick={() => void save()}
          >
            {busy ? 'Guardando...' : 'Guardar preferencias'}
          </button>
          {message ? <p className="form-success">{message}</p> : null}
        </GlassSurface>
        <GlassSurface className="module-surface">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">CONTROLES OPERATIVOS</span>
              <h3>Estado de la consola</h3>
            </div>
            <MonitorCog size={20} />
          </div>
          <div className="settings-facts">
            <EvidenceRow label="Identidad" value={session.data?.user?.username ?? 'Desconocida'} />
            <EvidenceRow label="Rol efectivo" value={session.data?.user?.role ?? 'Desconocido'} />
            <EvidenceRow label="Tenant local" value={session.data?.user?.tenant ?? 'Desconocido'} />
            <EvidenceRow
              label="Actualización Workers"
              value={
                refreshIntervalSeconds === 'off'
                  ? 'Manual'
                  : `${refreshIntervalSeconds} s mientras la vista está abierta`
              }
            />
            <EvidenceRow label="Datos de producción" value="Solo API real · sin fixtures" />
            <EvidenceRow label="Acciones" value="Requieren sesión, CSRF y permiso del conector" />
          </div>
        </GlassSurface>
      </div>
    </PageFrame>
  );
}

function connectionEnvironmentLabel(kind: ConnectionKind): string {
  return kind === 'controlplane' ? 'ControlPlane · producción' : 'ControlPlane dev · desarrollo';
}

function connectionStatusLabel(status: Connection['status']): string {
  const labels: Record<Connection['status'], string> = {
    disconnected: 'Desconectada',
    'pending-confirmation': 'Confirmación pendiente',
    validating: 'Validando',
    active: 'Activa',
    'active-partial': 'Activa parcial',
    error: 'Error',
  };
  return labels[status];
}

export function ConnectorsPage() {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingConnectionId, setEditingConnectionId] = useState<string | null>(null);
  const [selectedEnvironment, setSelectedEnvironment] = useState<ConnectionKind>('controlplane-v2');
  const [confirmSingleTenant, setConfirmSingleTenant] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const confirmationRef = useRef<HTMLDivElement>(null);
  const { register, handleSubmit, reset } = useForm<{
    name: string;
    endpoint: string;
    bearer: string;
    kind: ConnectionKind;
  }>({ defaultValues: { kind: 'controlplane-v2' } });

  // Derivado: un conector recién creado conserva la selección mientras llega el refetch.
  const selected =
    connections.data?.find((connection) => connection.id === selectedId) ??
    connections.data?.[0] ??
    null;
  const editingConnection =
    connections.data?.find((connection) => connection.id === editingConnectionId) ?? null;
  const csrfToken = session.data?.csrfToken;
  const isAdmin = session.data?.user?.role === 'Administrador';
  const activeDev =
    selected?.kind === 'controlplane-v2' && selected.active && selected.mode === 'LIVE';
  const devSourceId = activeDev ? selected.id : null;
  const discoveredEnvironments = useEnvironments(devSourceId, Boolean(isAdmin && activeDev));
  const discoveredPlans = usePlans(devSourceId, Boolean(isAdmin && activeDev));

  useEffect(() => {
    if (selected) setSelectedEnvironment(selected.kind);
  }, [selected]);

  function showError(cause: unknown) {
    setError(
      cause instanceof ApiError ? cause.message : 'La operación del conector no pudo completarse.',
    );
    setMessage(null);
  }

  function focusConfirmation(connection: Connection) {
    setSelectedId(connection.id);
    setMessage(null);
    requestAnimationFrame(() => {
      confirmationRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('single-tenant-confirmation-checkbox')?.focus();
    });
  }

  function editConnection(connection: Connection) {
    setSelectedId(connection.id);
    setEditingConnectionId(connection.id);
    setSelectedEnvironment(connection.kind);
    setConfirmSingleTenant(false);
    setMessage(null);
    setError(null);
    reset({
      name: connection.name,
      endpoint: connection.endpoint,
      bearer: '',
      kind: connection.kind,
    });
  }

  function startNewConnection() {
    setEditingConnectionId(null);
    setSelectedEnvironment('controlplane-v2');
    setConfirmSingleTenant(false);
    setMessage(null);
    setError(null);
    reset({ name: '', endpoint: '', bearer: '', kind: 'controlplane-v2' });
  }

  function startDevRegistration() {
    startNewConnection();
    reset({
      name: 'IACP DEV · MNG',
      endpoint: 'https://dev-iac.cyberfuel.com',
      bearer: '',
      kind: 'controlplane-v2',
    });
  }

  async function submitConnection(values: {
    name: string;
    endpoint: string;
    bearer: string;
    kind: ConnectionKind;
  }) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const bearer = values.bearer.trim();
      if (editingConnectionId) {
        await apiClient.updateConnection(
          editingConnectionId,
          {
            name: values.name.trim(),
            endpoint: values.endpoint.trim(),
            kind: values.kind,
            ...(bearer ? { bearer } : {}),
          },
          csrfToken,
        );
        setSelectedId(editingConnectionId);
        setSelectedEnvironment(values.kind);
        reset({ ...values, bearer: '' });
        await connections.refetch();
        setMessage(
          'Conector actualizado. Un Bearer vacío conserva la credencial; cambiar el endpoint o Bearer requiere validar el nuevo alcance.',
        );
      } else {
        if (!bearer) {
          setError('El Bearer es obligatorio al registrar una fuente nueva.');
          return;
        }
        const connection = await apiClient.createConnection(
          { ...values, name: values.name.trim(), endpoint: values.endpoint.trim(), bearer },
          csrfToken,
        );
        reset({ name: '', endpoint: '', bearer: '', kind: values.kind });
        setSelectedId(connection.id);
        setEditingConnectionId(null);
        setSelectedEnvironment(values.kind);
        await connections.refetch();
        setMessage(
          'Validación correcta. Confirma el alcance single-tenant para activar la conexión.',
        );
      }
      setConfirmSingleTenant(false);
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function validateSelected(connection: Connection) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.validateConnection(connection.id, csrfToken);
      await connections.refetch();
      setSelectedId(connection.id);
      setConfirmSingleTenant(false);
      setMessage(
        'Validación correcta. Confirma el alcance single-tenant para activar la conexión.',
      );
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function activateSelected() {
    if (!selected || !csrfToken || !confirmSingleTenant) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await apiClient.activateConnection(selected.id, csrfToken, {
        action: 'activate',
        confirmSingleTenant: true,
      });
      setConfirmSingleTenant(false);
      await Promise.all([
        connections.refetch(),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      setMessage('Alcance single-tenant confirmado. La conexión quedó activa');
      void result;
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(connection: Connection) {
    if (!csrfToken) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (connection.active) {
        await apiClient.deactivateConnection(connection.id, csrfToken);
      } else {
        await apiClient.activateConnection(connection.id, csrfToken, {
          action: 'activate',
          confirmSingleTenant: true,
        });
      }
      await Promise.all([
        connections.refetch(),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      setMessage(connection.active ? 'La fuente quedó desconectada.' : 'La fuente quedó activa.');
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function removeConnection(connection: Connection) {
    if (!csrfToken) return;
    const confirmed = window.confirm(
      `¿Eliminar la conexión “${connection.name}” (${connection.endpoint})? Se borrará su credencial cifrada y los permisos asignados en Operation Center. No se modifican recursos en IACP.`,
    );
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.deleteConnection(connection.id, csrfToken);
      if (editingConnectionId === connection.id) startNewConnection();
      if (selectedId === connection.id) {
        setSelectedId(null);
        setConfirmSingleTenant(false);
      }
      await Promise.all([
        connections.refetch(),
        queryClient.invalidateQueries({ queryKey: ['overview'] }),
      ]);
      setMessage(`Se eliminó la conexión “${connection.name}”.`);
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function saveSelectedEnvironment() {
    if (!selected || !csrfToken || selectedEnvironment === selected.kind) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiClient.updateConnection(selected.id, { kind: selectedEnvironment }, csrfToken);
      await connections.refetch();
      setMessage(
        'Etiqueta de entorno actualizada; endpoint, credencial y alcance validado se mantienen.',
      );
    } catch (cause) {
      showError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageFrame
      eyebrow="ADMINISTRATION"
      title="Connectors"
      description="Fuentes IACP seleccionables, validadas y protegidas por el BFF."
    >
      {!session.data?.authenticated && !session.isPending ? (
        <LoginRequired />
      ) : connections.isPending ? (
        <UnavailableState reason="Cargando conexiones autorizadas..." />
      ) : (
        <div className="connector-layout">
          {isAdmin ? (
            <GlassSurface className="connector-intro">
              <div className="panel-heading">
                <div className="card-icon">
                  <PlugZap size={20} />
                </div>
                {editingConnection ? (
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={busy}
                    onClick={startNewConnection}
                  >
                    Nueva fuente
                  </button>
                ) : null}
              </div>
              <h2>{editingConnection ? 'Editar fuente IACP' : 'Registrar fuente IACP'}</h2>
              <p>
                Cada conexión apunta a una API independiente y conserva su endpoint, Bearer y
                estado. Cada API mantiene su contrato independiente, con la misma forma de consumo.
                IaCoC usa el mismo flujo para ambas; el Bearer se cifra en backend y nunca vuelve al
                navegador.
              </p>
              {!editingConnection && (
                <div className="detail-callout" aria-label="Registro DEV para certificación">
                  <strong>Certificación GUI en DEV</strong>
                  <p>
                    Usa una credencial Bearer de integración aprobada para el alcance de laboratorio
                    MNG. El flujo valida TLS, autenticación y catálogo, y muestra el alcance antes
                    de que confirmes la activación LIVE.
                  </p>
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    disabled={busy}
                    onClick={startDevRegistration}
                  >
                    Preparar conexión DEV
                  </button>
                </div>
              )}
              <form className="form-stack connector-form" onSubmit={handleSubmit(submitConnection)}>
                <label>
                  Nombre
                  <input {...register('name', { required: true })} placeholder="ControlPlane dev" />
                </label>
                <label>
                  Entorno de despliegue
                  <select {...register('kind')}>
                    <option value="controlplane">
                      {connectionEnvironmentLabel('controlplane')}
                    </option>
                    <option value="controlplane-v2">
                      {connectionEnvironmentLabel('controlplane-v2')}
                    </option>
                  </select>
                </label>
                <label>
                  Endpoint HTTPS permitido
                  <input
                    {...register('endpoint', { required: true })}
                    placeholder="https://dev-iac.cyberfuel.com"
                    inputMode="url"
                  />
                </label>
                <label>
                  {editingConnection ? 'Bearer nuevo (opcional al editar)' : 'Bearer temporal'}
                  <input {...register('bearer')} type="password" autoComplete="new-password" />
                </label>
                <button className="button button-primary" disabled={busy} type="submit">
                  {busy
                    ? 'Guardando...'
                    : editingConnection
                      ? 'Guardar cambios'
                      : 'Agregar y validar'}
                </button>
              </form>
            </GlassSurface>
          ) : (
            <GlassSurface className="connector-intro">
              <div className="card-icon">
                <PlugZap size={20} />
              </div>
              <h2>Conectores asignados</h2>
              <p>
                Tu rol puede consultar únicamente las fuentes que el Administrador te asignó. Las
                credenciales y cambios de alcance están reservados al Administrador.
              </p>
            </GlassSurface>
          )}
          <GlassSurface className="connector-list">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">FUENTES REGISTRADAS</span>
                <h3>{connections.data?.length ?? 0} conexiones</h3>
              </div>
            </div>
            {(connections.data?.length ?? 0) === 0 ? (
              <div className="empty-inline">
                <PlugZap size={18} />
                <span>No hay una conexión IACP configurada.</span>
              </div>
            ) : (
              connections.data?.map((connection) => (
                <div
                  className={[
                    'connector-row',
                    selected?.id === connection.id ? 'connector-row-selected' : '',
                  ].join(' ')}
                  key={connection.id}
                  onClick={() => setSelectedId(connection.id)}
                >
                  <span className="connection-avatar">I</span>
                  <div>
                    <strong>{connection.name}</strong>
                    <span>{connection.endpoint}</span>
                  </div>
                  <span
                    className={[
                      'status-chip',
                      `connection-status-${connection.status.replace(/[^a-z]+/gu, '-')}`,
                    ].join(' ')}
                  >
                    {connectionStatusLabel(connection.status)}
                  </span>
                  {isAdmin ? (
                    <div className="connector-row-actions connector-actions">
                      <button
                        className="button button-secondary button-small"
                        disabled={busy}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          editConnection(connection);
                        }}
                      >
                        Editar
                      </button>
                      <button
                        className="button button-secondary button-small"
                        disabled={busy}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          if (
                            connection.status === 'pending-confirmation' &&
                            connection.lastValidationAt
                          ) {
                            focusConfirmation(connection);
                          } else if (connection.active || connection.scopeConfirmed) {
                            void toggleActive(connection);
                          } else {
                            void validateSelected(connection);
                          }
                        }}
                      >
                        {connection.status === 'pending-confirmation'
                          ? 'Conectar'
                          : connection.active
                            ? 'Desconectar'
                            : connection.scopeConfirmed
                              ? 'Activar'
                              : 'Probar conexión'}
                      </button>
                      <button
                        aria-label={`Eliminar ${connection.name}`}
                        className="button button-danger button-small"
                        disabled={busy}
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          void removeConnection(connection);
                        }}
                      >
                        <Trash2 aria-hidden="true" size={14} />
                        Eliminar
                      </button>
                    </div>
                  ) : null}
                </div>
              ))
            )}
            {isAdmin && activeDev && (
              <section className="detail-callout" aria-label="Descubrimiento DEV">
                <strong>Descubrimiento tras activar DEV</strong>
                <p>
                  Ambientes:{' '}
                  {discoveredEnvironments.isError
                    ? 'Consulta rechazada por la fuente'
                    : discoveredEnvironments.data?.environments
                        .map((item) => remoteText(item, ['environment', 'id', 'name']))
                        .join(', ') || 'Pendiente de evidencia'}
                </p>
                <p>
                  Planes publicados:{' '}
                  {discoveredPlans.isError
                    ? 'Consulta rechazada por la fuente'
                    : (discoveredPlans.data?.items.length ?? 'Pendiente de evidencia')}
                </p>
                <p className="muted-copy">
                  IACP decide los permisos de ejecución y la disponibilidad al solicitar cada
                  operación.
                </p>
              </section>
            )}
            {selected && isAdmin ? (
              <div className="connection-environment-editor">
                <label>
                  Entorno de despliegue de la fuente seleccionada
                  <select
                    value={selectedEnvironment}
                    onChange={(event) =>
                      setSelectedEnvironment(event.target.value as ConnectionKind)
                    }
                  >
                    <option value="controlplane">
                      {connectionEnvironmentLabel('controlplane')}
                    </option>
                    <option value="controlplane-v2">
                      {connectionEnvironmentLabel('controlplane-v2')}
                    </option>
                  </select>
                </label>
                <button
                  className="button button-secondary button-small"
                  type="button"
                  disabled={busy || selectedEnvironment === selected.kind}
                  onClick={() => void saveSelectedEnvironment()}
                >
                  Guardar entorno
                </button>
                <p className="muted-copy">
                  Cada API mantiene su propio contrato y conexión, con la misma forma de consumo.
                  Esta etiqueta solo identifica el entorno; cambiar endpoint o Bearer exige validar
                  de nuevo.
                </p>
              </div>
            ) : null}
            {selected?.status === 'pending-confirmation' && selected.lastValidationAt ? (
              <div className="single-tenant-confirmation" ref={confirmationRef}>
                <div>
                  <span className="eyebrow">VALIDACIÓN COMPLETA</span>
                  <strong>Confirma el único alcance remoto autorizado</strong>
                  <p>La API no publica tenant_id; esta confirmación explícita es necesaria.</p>
                </div>
                <label className="confirmation-check">
                  <input
                    id="single-tenant-confirmation-checkbox"
                    checked={confirmSingleTenant}
                    onChange={(event) => setConfirmSingleTenant(event.target.checked)}
                    type="checkbox"
                  />
                  Confirmo que este endpoint representa el único alcance remoto autorizado
                </label>
                <button
                  className="button button-primary"
                  disabled={!confirmSingleTenant || busy}
                  onClick={() => void activateSelected()}
                  type="button"
                >
                  Confirmar y conectar
                </button>
              </div>
            ) : null}
            {message ? <p className="form-success">{message}</p> : null}
            {error ? <p className="form-error">{error}</p> : null}
          </GlassSurface>
        </div>
      )}
    </PageFrame>
  );
}
