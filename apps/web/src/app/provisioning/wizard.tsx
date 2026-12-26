import { Link } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleAlert,
  Cloud,
  ExternalLink,
  Globe2,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { AgentModelPicker } from '../agent-model-picker';
import {
  channelLogoAsset,
  providerDisplayName,
  providerLogoAsset,
  providerMonogram,
} from '../provider-presentation';
import { formatRemoteDate, serviceProvisioningState } from '../format';
import { assignedInstanceAddress } from '../resource-management/replacement-state';
import { useAgentModelDiscovery } from '../agent-model-discovery';
import {
  ApiError,
  apiClient,
  type ApplicationInstallInput,
  type ServiceCreateInput,
} from '@iacoc/api-client';
import {
  applicationProvisioningImages,
  publishedServiceManagement,
  isProvisionableApplicationId,
  type Connection,
  type InstanceProvisionRequest,
} from '@iacoc/contracts';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  useApplications,
  useEnvironments,
  useImages,
  useNetworkProfiles,
  useOperation,
  useOpenApiDocument,
  usePlans,
  useProvisioning,
  useServiceInstancesForInstance,
  useServiceProvisioning,
  useSession,
  useInstance,
  useInstanceNetwork,
  useServiceDetail,
  useLiveIacpEventSignals,
} from '../query';
import { EvidenceState, LoginRequired, PageFrame } from '../components';
import {
  catalogFieldIsVisible,
  catalogFieldError,
  catalogFields,
  clearInstanceCreateIdempotencyKey,
  clearServiceCreateIdempotencyKey,
  findRemoteIdentifier,
  getInstanceCreateIdempotencyKey,
  getServiceCreateIdempotencyKey,
  objectValue,
  publishedRecords,
  remoteText,
  setPayloadPath,
  stringOptions,
  type CatalogField,
  productAllowed,
} from './model';
import {
  ImageSelector,
  PlanSelector,
  ProductCard,
  ProductCategoryFilter,
  ProductLogo,
} from './catalog-components';
import { catalogCategories, type CatalogCategory } from './catalog-types';

type PresentationMode = 'customer' | 'technical';
type WizardSource = 'provisioning' | 'marketplace' | 'instances' | 'applications' | 'agents';
type StepId =
  'product' | 'plan' | 'image' | 'infrastructure' | 'application' | 'agent' | 'domain' | 'review';
type WizardStep = { id: StepId; title: string; subtitle: string };
type TrackingRecord = {
  connectionId: string;
  productId: string;
  productName: string;
  name: string;
  kind: 'instance' | 'service';
  operationId: string | null;
  resourceId: string | null;
  idempotencyKey: string | null;
  acceptedAt: string;
  active?: boolean;
  targetInstanceId?: string;
  replacementId?: string;
  originalAddress?: string;
};

const kvmNetworkProfiles = ['lab_dhcp', 'prod_static'];

const managementScopeLabels: Record<string, { label: string; description: string }> = {
  'update-application': {
    label: 'Actualizaciones de aplicaciones',
    description: 'Actualiza a las versiones disponibles.',
  },
  rollback: {
    label: 'Reversión',
    description: 'Vuelve a una revisión anterior.',
  },
  restart: { label: 'Ciclo de vida', description: 'Iniciar, detener y reiniciar el servicio.' },
  recreate: {
    label: 'Recreación',
    description: 'Recrear el servicio con su configuración aplicada.',
  },
  'credential-rotation': {
    label: 'Rotación de credenciales',
    description: 'Rota credenciales de forma segura.',
  },
  'application-configuration': {
    label: 'Configuración de la aplicación',
    description: 'Consulta o cambia los ajustes del producto.',
  },
  'environment-management': {
    label: 'Variables y secretos',
    description: 'Administrar variables autorizadas y secretos write-only.',
  },
  'docker-management': {
    label: 'Docker y Compose',
    description: 'Administra proyectos y contenedores.',
  },
  'domain-management': {
    label: 'Dominios y TLS',
    description: 'Administrar la publicación y validación de dominios soportados.',
  },
  logs: { label: 'Registros', description: 'Consultar los registros autorizados del servicio.' },
  monitoring: {
    label: 'Estado y monitorización',
    description: 'Consulta estado, salud y métricas.',
  },
};

const stepLabels: Record<StepId, WizardStep> = {
  product: { id: 'product', title: 'Producto', subtitle: 'Elige un servicio' },
  plan: { id: 'plan', title: 'Plan', subtitle: 'Compara los recursos disponibles' },
  image: { id: 'image', title: 'Sistema operativo', subtitle: 'Elige una imagen compatible' },
  infrastructure: {
    id: 'infrastructure',
    title: 'Servidor y acceso',
    subtitle: 'Nombre, red y acceso inicial',
  },
  application: { id: 'application', title: 'Aplicación', subtitle: 'Ajustes para este producto' },
  agent: {
    id: 'agent',
    title: 'Configuración de IA',
    subtitle: 'Proveedor, acceso e integraciones',
  },
  domain: { id: 'domain', title: 'Dominio', subtitle: 'Opciones de dominio' },
  review: {
    id: 'review',
    title: 'Revisar y desplegar',
    subtitle: 'Confirma la solicitud',
  },
};

const trackStoragePrefix = 'iacoc-v2-provisioning-track:';

function loadTrackingHistory(connectionId: string | null): TrackingRecord[] {
  if (!connectionId || typeof window === 'undefined') return [];
  try {
    const value = JSON.parse(
      window.localStorage.getItem(`${trackStoragePrefix}${connectionId}`) ?? 'null',
    ) as TrackingRecord | TrackingRecord[] | null;
    const records = Array.isArray(value) ? value : value ? [{ ...value, active: true }] : [];
    return records
      .filter((record) => record.connectionId === connectionId)
      .sort((left, right) => right.acceptedAt.localeCompare(left.acceptedAt))
      .slice(0, 20);
  } catch {
    return [];
  }
}

function loadTracking(
  connectionId: string | null,
  targetInstanceId?: string,
  replacementId?: string,
): TrackingRecord | null {
  const records = loadTrackingHistory(connectionId).filter(
    (record) =>
      record.targetInstanceId === targetInstanceId && record.replacementId === replacementId,
  );
  return (
    records.find((record) => record.active === true) ??
    (records.length && records.every((record) => record.active === undefined)
      ? (records[0] ?? null)
      : null)
  );
}

/** El seguimiento activo solo se muestra en una sección que admita su producto. */
function sectionTracking(
  source: string,
  connectionId: string | null,
  targetInstanceId?: string,
  replacementId?: string,
): TrackingRecord | null {
  const record = loadTracking(connectionId, targetInstanceId, replacementId);
  return record && productAllowed(source, record.productId) ? record : null;
}

function saveTrackingHistory(records: TrackingRecord[], connectionId: string | null) {
  if (!connectionId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      `${trackStoragePrefix}${connectionId}`,
      JSON.stringify(records.slice(0, 20)),
    );
  } catch {
    // Tracking IDs contain no credentials. If browser storage is unavailable, the current view remains usable.
  }
}

function upsertTrackingHistory(
  records: TrackingRecord[],
  record: TrackingRecord,
): TrackingRecord[] {
  const identity = record.operationId ?? record.resourceId ?? record.acceptedAt;
  return [
    { ...record, active: true },
    ...records
      .filter((item) => (item.operationId ?? item.resourceId ?? item.acceptedAt) !== identity)
      .map((item) => ({ ...item, active: false })),
  ].slice(0, 20);
}

function clearActiveTracking(connectionId: string | null): TrackingRecord[] {
  if (!connectionId) return [];
  const records = loadTrackingHistory(connectionId).map((record) => ({ ...record, active: false }));
  saveTrackingHistory(records, connectionId);
  return records;
}

function TrackedDeployments({
  records,
  current,
  onOpen,
}: {
  records: TrackingRecord[];
  current: TrackingRecord | null;
  onOpen: (record: TrackingRecord) => void;
}) {
  if (!records.length) return null;
  return (
    <details className="tracked-deployments" open={Boolean(current)}>
      <summary>
        <Activity size={14} /> Seguimientos ({records.length})
      </summary>
      <div className="tracked-deployments-list">
        {records.map((record) => {
          const identifier = record.operationId ?? record.resourceId ?? 'Sin identificador';
          const isCurrent = current?.acceptedAt === record.acceptedAt;
          return (
            <div
              className="tracked-deployment-row"
              key={`${record.connectionId}-${identifier}-${record.acceptedAt}`}
            >
              <span>
                <strong>{record.name}</strong>
                <small>
                  {record.productName} · {identifier}
                </small>
              </span>
              <button
                className="button button-secondary button-small"
                type="button"
                onClick={() => onOpen(record)}
                disabled={isCurrent}
              >
                {isCurrent ? 'Abrir' : 'Reanudar'}
              </button>
            </div>
          );
        })}
      </div>
    </details>
  );
}

function safeExternalUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) ? url.toString() : null;
  } catch {
    return null;
  }
}

function humanize(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function translatedAgentFieldLabel(path: string, label: unknown) {
  const byPath: Record<string, string> = {
    'configuration.agent_bootstrap.model.auth_mode': 'Cómo conectar tu cuenta',
    'configuration.agent_bootstrap.model.provider': 'Proveedor de IA',
    'configuration.agent_bootstrap.model.model_id': 'Modelo de IA',
    'configuration.agent_bootstrap.channels': 'Canales de comunicación',
    'configuration.agent_bootstrap.agent.display_name': 'Nombre del agente',
    'configuration.agent_bootstrap.agent.timezone': 'Zona horaria',
  };
  if (byPath[path]) return byPath[path];
  const value = typeof label === 'string' ? label : '';
  const byLabel: Record<string, string> = {
    'Authentication mode': 'Cómo conectar tu cuenta',
    'AI provider': 'Proveedor de IA',
    Model: 'Modelo de IA',
    'Optional channels': 'Canales de comunicación',
    'Agent display name': 'Nombre del agente',
    Timezone: 'Zona horaria',
  };
  return byLabel[value] ?? value;
}

function valueForPath(values: Record<string, unknown>, path: string) {
  return path.split('.').reduce<unknown>((current, key) => {
    if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
    return (current as Record<string, unknown>)[key];
  }, values);
}

function writePath(values: Record<string, unknown>, path: string, value: unknown) {
  const clone = structuredClone(values);
  setPayloadPath(clone, path, value);
  return clone;
}

function withoutSecretInputs(values: Record<string, unknown>) {
  const clone = structuredClone(values);
  delete clone.secrets;
  return clone;
}

function appStatusCategory(product: Record<string, unknown>) {
  const category = String(product.category ?? '').toLowerCase();
  return category === 'agent' || ['hermes', 'openclaw'].includes(String(product.application_id))
    ? 'AI Agents'
    : 'Applications';
}

function productCategory(product: Record<string, unknown>) {
  return product.application_id === 'kvm' ? 'Virtual Machines' : appStatusCategory(product);
}

function productCategoryLabel(value: string) {
  const labels: Record<string, string> = {
    'AI Agents': 'Agentes de IA',
    Applications: 'Aplicaciones',
    'Virtual Machines': 'Máquinas virtuales',
  };
  return labels[value] ?? humanize(value);
}

function authModeLabel(value: string) {
  const labels: Record<string, string> = {
    api_key: 'Clave de API propia',
    oauth: 'Conectar mi cuenta',
    later: 'Lo haré después',
    managed_credits: 'Acceso administrado',
  };
  return labels[value.toLowerCase()] ?? humanize(value);
}

function statusTone(value: unknown) {
  const status = String(value ?? '').toLowerCase();
  if (['succeeded', 'success', 'completed', 'ready', 'healthy', 'running'].includes(status))
    return 'good';
  if (['failed', 'error', 'uncertain', 'stale'].includes(status)) return 'bad';
  if (['queued', 'pending', 'provisioning', 'running', 'in_progress'].includes(status))
    return 'active';
  return 'unknown';
}

function statusText(value: unknown) {
  if (typeof value !== 'string' || !value) return 'Unknown';
  return humanize(value);
}

function createSteps({
  productId,
  application,
  imageCount,
  accessMode,
  publicationFields,
  existingInstance,
}: {
  productId: string;
  application?: Record<string, unknown>;
  imageCount: number;
  accessMode: string;
  publicationFields: CatalogField[];
  existingInstance?: boolean;
}): WizardStep[] {
  if (!productId) return [stepLabels.product];
  const agent = Boolean(application && appStatusCategory(application) === 'AI Agents');
  const hasDomain = Boolean(
    application && (publicationFields.length > 0 || accessMode === 'domain'),
  );
  if (existingInstance) {
    return [
      stepLabels.product,
      ...(application && !agent && catalogFields(application, 'application').length
        ? [stepLabels.application]
        : []),
      ...(agent ? [stepLabels.agent] : []),
      ...(hasDomain ? [stepLabels.domain] : []),
      stepLabels.review,
    ];
  }
  return [
    stepLabels.product,
    stepLabels.plan,
    ...(imageCount !== 1 ? [stepLabels.image] : []),
    stepLabels.infrastructure,
    ...(application && !agent && catalogFields(application, 'application').length
      ? [stepLabels.application]
      : []),
    ...(agent ? [stepLabels.agent] : []),
    ...(hasDomain ? [stepLabels.domain] : []),
    stepLabels.review,
  ];
}

function optionRecords(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
  );
}

function optionId(option: Record<string, unknown>, source: string) {
  if (source === 'providers')
    return String(option.api_provider_id ?? option.provider_id ?? option.id ?? option.value ?? '');
  if (source === 'auth_modes')
    return String(option.auth_mode_id ?? option.mode_id ?? option.id ?? option.value ?? '');
  return String(option.model_id ?? option.id ?? option.value ?? '');
}

function optionLabel(option: Record<string, unknown>, source: string) {
  if (source === 'providers') {
    return String(
      option.label ??
        option.display_name ??
        providerDisplayName(option.provider_id ?? option.api_provider_id ?? option.id),
    );
  }
  if (source === 'auth_modes') {
    const id = optionId(option, source);
    const labels: Record<string, string> = {
      oauth: 'Conectar mi cuenta',
      api_key: 'Utilizar mi propia API key',
      later: 'Lo haré después',
      managed_credits: 'Usar acceso administrado',
    };
    if (labels[id]) return labels[id];
  }
  return String(
    option.label ??
      option.display_name ??
      option.name ??
      option.provider_id ??
      option.auth_mode_id ??
      option.mode_id ??
      option.model_id ??
      option.id ??
      option.value ??
      (source === 'models' ? 'Modelo' : 'Opción'),
  );
}

function schemaFieldOptions(
  field: CatalogField,
  application: Record<string, unknown>,
  catalogValues: Record<string, unknown>,
  applicationModelOptions: string[],
) {
  const source = String(field.enum_source ?? '');
  const dynamic: Record<string, unknown>[] =
    source === 'auth_modes'
      ? optionRecords(application.auth_modes)
      : source === 'providers'
        ? optionRecords(application.providers)
        : source === 'models'
          ? applicationModelOptions.map((id) => ({ id, label: id }))
          : [];
  const inline = optionRecords(field.enum);
  const records = inline.length ? inline : dynamic;
  const authMode = valueForPath(catalogValues, 'configuration.agent_bootstrap.model.auth_mode');
  return records
    .map((option) => {
      const id = optionId(option, source);
      const authModes = stringOptions(option.auth_modes);
      return {
        id,
        label: optionLabel(option, source),
        status: typeof option.status === 'string' ? option.status : '',
        authModes,
        disabled: option.enabled === false,
        detail: typeof option.description === 'string' ? option.description : '',
      };
    })
    .filter(
      (option) =>
        option.id &&
        (source !== 'providers' ||
          !authMode ||
          option.authModes.length === 0 ||
          option.authModes.includes(String(authMode))),
    );
}

function CatalogFieldInput({
  field,
  application,
  value,
  catalogValues,
  modelOptions,
  onChange,
  onSecretChange,
}: {
  field: CatalogField;
  application: Record<string, unknown>;
  value: unknown;
  catalogValues: Record<string, unknown>;
  modelOptions: string[];
  onChange: (value: unknown) => void;
  onSecretChange: (name: string, value: string) => void;
}) {
  const path = field.path;
  const title =
    path === 'secrets.provider_api_key'
      ? 'Clave API del proveedor'
      : translatedAgentFieldLabel(path, field.label ?? humanize(path.split('.').at(-1) ?? path));
  const help =
    typeof field.help === 'string'
      ? field.help
      : typeof field.description === 'string'
        ? field.description
        : '';
  const type = String(field.type ?? 'text');
  const source = String(field.enum_source ?? '');
  const options = schemaFieldOptions(field, application, catalogValues, modelOptions);
  const [modelSearch, setModelSearch] = useState('');
  const showModelSearch = source === 'models' && options.length > 5;
  const visibleOptions = showModelSearch
    ? options.filter((option) =>
        (option.label + ' ' + option.id).toLowerCase().includes(modelSearch.trim().toLowerCase()),
      )
    : options;
  const isVisualChoice =
    ['auth_modes', 'providers', 'models'].includes(source) ||
    path.endsWith('.auth_mode') ||
    path === 'publication.mode';

  // A model field must remain catalog controlled even when the catalog currently has no
  // compatible choices. Falling through to the generic text input would treat an arbitrary
  // identifier as supported. IACP does not currently publish an explicit custom-model option.
  if (source === 'models' && options.length === 0)
    return (
      <fieldset className="schema-field-block" data-choice-source="models" key={path}>
        <legend>{title}</legend>
        {help ? <p>{help}</p> : null}
        <label className="schema-field">
          {title}
          <select aria-label={title} disabled value="">
            <option value="">Sin modelos disponibles</option>
          </select>
        </label>
        <p role="status">No hay modelos compatibles para esta selección.</p>
      </fieldset>
    );

  if (type === 'channel-list') {
    const channels = optionRecords(application.channels);
    const selected = Array.isArray(value) ? optionRecords(value) : [];
    return (
      <fieldset className="schema-field-block schema-channel-list">
        <legend>{title}</legend>
        {help ? <p>{help}</p> : null}
        <div className="schema-channel-grid">
          {channels.map((channel) => {
            const id = String(channel.id ?? '');
            const active = selected.some((item) => item.id === id);
            const fields = optionRecords(channel.ui_fields);
            const secrets = stringOptions(channel.required_secrets);
            const supported = channel.enabled === true && channel.configuration_supported === true;
            const logo = channelLogoAsset(id);
            return (
              <div className="schema-channel-card" key={id}>
                <label className="setting-toggle schema-channel-toggle">
                  <input
                    type="checkbox"
                    checked={active}
                    disabled={!supported}
                    onChange={(event) => {
                      const next = event.target.checked
                        ? [...selected, { id }]
                        : selected.filter((item) => item.id !== id);
                      if (!event.target.checked)
                        for (const secret of secrets) onSecretChange(secret, '');
                      onChange(next);
                    }}
                  />
                  {logo ? (
                    <span className="channel-option-mark" aria-hidden="true">
                      <img src={`/branding/integrations/${logo}.svg`} alt="" />
                    </span>
                  ) : null}
                  <span>
                    <strong>{remoteText(channel, ['label', 'id'])}</strong>
                    <small>
                      {optionStatusLabel(channel.status) ||
                        (supported ? 'Disponible para configurar' : 'No disponible')}
                    </small>
                  </span>
                </label>
                {active ? (
                  <>
                    {typeof channel.certification === 'string' &&
                    channel.certification !== 'certified' ? (
                      <p className="muted-copy">
                        Este canal aún no está certificado para producción.
                      </p>
                    ) : null}
                    {stringOptions(channel.required_actions).length ? (
                      <p className="muted-copy">
                        Requiere configuración posterior:{' '}
                        {stringOptions(channel.required_actions).map(humanize).join(', ')}.
                      </p>
                    ) : null}
                    {fields.map((item) => {
                      const key = String(item.name ?? '');
                      const current = selected.find((entry) => entry.id === id)?.[key];
                      const listField = item.type === 'list';
                      const listValue = Array.isArray(current)
                        ? current.filter((value): value is string => typeof value === 'string')
                        : typeof current === 'string'
                          ? current
                              .split('\n')
                              .map((value) => value.trim())
                              .filter(Boolean)
                          : [];
                      const label = String(item.label ?? humanize(key));
                      return (
                        <label key={key}>
                          {label}
                          {listField ? (
                            <textarea
                              rows={3}
                              value={listValue.join('\n')}
                              required={item.required === true}
                              placeholder={typeof item.items === 'string' ? item.items : ''}
                              onChange={(event) =>
                                onChange(
                                  selected.map((entry) =>
                                    entry.id === id
                                      ? {
                                          ...entry,
                                          [key]: event.target.value
                                            .split('\n')
                                            .map((value) => value.trim())
                                            .filter(Boolean),
                                        }
                                      : entry,
                                  ),
                                )
                              }
                            />
                          ) : (
                            <input
                              type={
                                item.sensitive === true ||
                                ['secret', 'password'].includes(String(item.type))
                                  ? 'password'
                                  : 'text'
                              }
                              value={typeof current === 'string' ? current : ''}
                              required={item.required === true}
                              onChange={(event) =>
                                onChange(
                                  selected.map((entry) =>
                                    entry.id === id
                                      ? { ...entry, [key]: event.target.value }
                                      : entry,
                                  ),
                                )
                              }
                            />
                          )}
                          {typeof item.items === 'string' ? <small>{item.items}</small> : null}
                        </label>
                      );
                    })}
                    {secrets.map((secret) => (
                      <label key={secret}>
                        {typeof objectValue(channel.secret_labels)?.[secret] === 'string'
                          ? String(objectValue(channel.secret_labels)?.[secret])
                          : humanize(secret)}
                        <input
                          type="password"
                          autoComplete="new-password"
                          spellCheck={false}
                          value={String(valueForPath(catalogValues, `secrets.${secret}`) ?? '')}
                          required
                          onChange={(event) => onSecretChange(secret, event.target.value)}
                        />
                        <small>
                          Se envía por el flujo protegido y no se conserva en el navegador.
                        </small>
                      </label>
                    ))}
                  </>
                ) : null}
              </div>
            );
          })}
        </div>
      </fieldset>
    );
  }

  if (type === 'toggle' || type === 'boolean' || type === 'checkbox')
    return (
      <label className="setting-toggle schema-toggle" key={path}>
        <input
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>
          <strong>{title}</strong>
          {help ? <small>{help}</small> : null}
        </span>
      </label>
    );

  if ((type === 'select' || source === 'models') && isVisualChoice && options.length > 0)
    return (
      <fieldset className="schema-field-block" data-choice-source={source || undefined} key={path}>
        <legend>{title}</legend>
        {help ? <p>{help}</p> : null}
        {showModelSearch && (
          <label className="schema-field">
            Buscar un modelo
            <input
              type="search"
              value={modelSearch}
              onChange={(event) => setModelSearch(event.target.value)}
            />
          </label>
        )}
        {showModelSearch && visibleOptions.length === 0 && <p>Sin modelos para esta búsqueda.</p>}
        <div className="schema-choice-grid">
          {visibleOptions.map((option) => (
            <button
              type="button"
              key={option.id}
              className={[
                'schema-choice-card',
                value === option.id ? 'schema-choice-selected' : '',
                option.disabled ? 'schema-choice-disabled' : '',
              ].join(' ')}
              disabled={option.disabled}
              aria-pressed={value === option.id}
              onClick={() => onChange(option.id)}
            >
              <span className="schema-choice-check">
                {value === option.id ? <Check size={15} /> : null}
              </span>
              {source === 'providers' ? (
                <span
                  className={[
                    'provider-option-mark',
                    providerLogoAsset(option.id) ? 'provider-option-mark-logo' : '',
                    `provider-mark-${option.id.replace(/[^a-z0-9-]/giu, '-')}`,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-hidden="true"
                >
                  {providerLogoAsset(option.id) ? (
                    <img
                      src={`/branding/integrations/${providerLogoAsset(option.id)}.svg`}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    providerMonogram(option.id)
                  )}
                </span>
              ) : null}
              <strong>{option.label}</strong>
              <small>
                {option.detail ||
                  optionStatusLabel(option.status) ||
                  (source === 'auth_modes'
                    ? authModeDescription(option.id)
                    : source === 'providers'
                      ? 'Opción del catálogo'
                      : 'Incluido')}
              </small>
            </button>
          ))}
        </div>
      </fieldset>
    );

  if (type === 'select')
    return (
      <label className="schema-field" key={path}>
        {title}
        <select
          value={typeof value === 'string' ? value : ''}
          required={field.required === true}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">Selecciona una opción</option>
          {options.map((option) => (
            <option key={option.id} value={option.id} disabled={option.disabled}>
              {option.label}
              {option.status ? ` · ${optionStatusLabel(option.status)}` : ''}
            </option>
          ))}
        </select>
        {help ? <small>{help}</small> : null}
      </label>
    );

  const isSecret = type === 'secret' || type === 'password';
  const isList = type === 'multi-select' || type === 'list';
  if (isList)
    return (
      <label className="schema-field" key={path}>
        {title}
        <textarea
          rows={3}
          value={Array.isArray(value) ? value.join('\n') : ''}
          required={field.required === true}
          onChange={(event) =>
            onChange(
              event.target.value
                .split(/\r?\n/)
                .map((entry) => entry.trim())
                .filter(Boolean),
            )
          }
        />
        {help ? <small>{help}</small> : null}
      </label>
    );
  return (
    <label className="schema-field" key={path}>
      {title}
      <input
        type={isSecret ? 'password' : type === 'number' ? 'number' : 'text'}
        autoComplete={isSecret ? 'new-password' : 'off'}
        value={typeof value === 'string' || typeof value === 'number' ? String(value) : ''}
        required={field.required === true && !(isSecret && field.generate_if_empty === true)}
        min={typeof field.min === 'number' ? field.min : undefined}
        max={typeof field.max === 'number' ? field.max : undefined}
        minLength={
          typeof objectValue(field.validation)?.minLength === 'number'
            ? Number(objectValue(field.validation)?.minLength)
            : undefined
        }
        maxLength={
          typeof (field.validation as Record<string, unknown> | undefined)?.maxLength === 'number'
            ? Number((field.validation as Record<string, unknown>).maxLength)
            : undefined
        }
        pattern={
          typeof (field.validation as Record<string, unknown> | undefined)?.pattern === 'string'
            ? String((field.validation as Record<string, unknown>).pattern)
            : undefined
        }
        onChange={(event) =>
          onChange(
            type === 'number' && event.target.value !== ''
              ? Number(event.target.value)
              : event.target.value,
          )
        }
      />
      {help ? <small>{help}</small> : null}
      {value !== undefined && value !== '' && catalogFieldError(field, catalogValues) && (
        <small className="form-warning" role="status">
          {catalogFieldError(field, catalogValues)}
        </small>
      )}
      {isSecret ? (
        <small className="schema-secret-note">
          <LockKeyhole size={12} /> El valor se conserva solo en memoria durante esta configuración,
          se excluye de la vista previa y se borra al enviar la solicitud.
          {field.generate_if_empty === true
            ? ' Si lo dejas vacío, se generará uno y lo recibirás con las credenciales.'
            : ''}
        </small>
      ) : null}
    </label>
  );
}

function optionStatusLabel(status: unknown) {
  const labels: Record<string, string> = {
    available: 'Disponible',
    enabled: 'Disponible',
    disabled: 'Deshabilitada',
    implemented_pending_customer_credentials: 'Requiere credenciales de tu cuenta',
    experimental_phase_2: 'En evaluación',
  };
  if (status === 'implemented_pending_device_pairing')
    return 'Requiere vinculación después del despliegue';
  if (status === 'implemented_after_handoff_pairing_required')
    return 'Requiere traspaso y vinculación';
  if (status === 'not_supported_for_active_recipe') return 'No compatible con esta versión';
  return typeof status === 'string' && status
    ? (labels[status] ?? 'Disponibilidad por confirmar')
    : '';
}

function authModeDescription(value: string) {
  if (value === 'later') return 'Instala el agente ahora y conecta tu proveedor cuando quieras.';
  if (/oauth|subscription/i.test(value)) return 'La autorización continúa después del despliegue.';
  if (/api[_-]?key|byok/i.test(value))
    return 'Envía la credencial del proveedor mediante este formulario protegido.';
  return 'Forma de autenticación.';
}

function WizardStepper({
  steps,
  current,
  validity,
  onSelect,
}: {
  steps: WizardStep[];
  current: StepId;
  validity: Partial<Record<StepId, boolean>>;
  onSelect: (id: StepId) => void;
}) {
  const currentIndex = steps.findIndex((step) => step.id === current);
  const progress = steps.length > 1 ? Math.round(((currentIndex + 1) / steps.length) * 100) : 0;
  return (
    <aside className="wizard-stepper" aria-label="Pasos de creación">
      <div className="wizard-stepper-heading">
        <span className="eyebrow">CONFIGURACIÓN</span>
        <strong>{steps.length} steps</strong>
      </div>
      <div className="wizard-progress-track">
        <span style={{ width: `${progress}%` }} />
      </div>
      <nav>
        {steps.map((step, index) => {
          const complete = validity[step.id] === true && index < currentIndex;
          const active = current === step.id;
          const unlocked =
            index <= currentIndex || steps.slice(0, index).every((item) => validity[item.id]);
          return (
            <button
              key={step.id}
              type="button"
              className={[
                'wizard-step',
                active ? 'wizard-step-active' : '',
                complete ? 'wizard-step-complete' : '',
              ].join(' ')}
              disabled={!unlocked}
              aria-current={active ? 'step' : undefined}
              onClick={() => onSelect(step.id)}
            >
              <span className="wizard-step-number">
                {complete ? <Check size={14} /> : index + 1}
              </span>
              <span>
                <strong>{step.title}</strong>
                <small>{step.subtitle}</small>
              </span>
            </button>
          );
        })}
      </nav>
      <div className="wizard-stepper-footnote">
        <ShieldCheck size={14} /> La disponibilidad y los permisos se confirman al crear.
      </div>
    </aside>
  );
}

function SummaryRow({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="deployment-summary-row">
      <span>{label}</span>
      <strong className={tone ? `summary-value-${tone}` : ''}>{value}</strong>
    </div>
  );
}

function DeploymentSummary({
  product,
  plan,
  image,
  network,
  name,
  domain,
  auth,
  connection,
  valid,
}: {
  product?: Record<string, unknown>;
  plan?: Record<string, unknown>;
  image?: Record<string, unknown>;
  network?: Record<string, unknown>;
  name: string;
  domain: string;
  auth: string;
  connection?: Connection;
  valid: boolean;
}) {
  const productId = String(product?.application_id ?? '');
  const productName = remoteText(
    product,
    ['display_name', 'label', 'application_id'],
    'Selecciona un producto',
  );
  return (
    <aside className="deployment-summary" aria-label="Resumen del despliegue">
      <div className="deployment-summary-heading">
        <div>
          <span className="eyebrow">RESUMEN</span>
          <h3>Despliegue</h3>
        </div>
        <Cloud size={17} />
      </div>
      <div className="deployment-summary-product">
        <ProductLogo productId={productId} label={productName} />
        <span>
          <strong>{productName}</strong>
          {product && <small>{productCategoryLabel(productCategory(product))}</small>}
        </span>
      </div>
      <div className="deployment-summary-facts">
        <SummaryRow label="Servidor" value={name || 'Sin nombre'} />
        <SummaryRow
          label="Plan"
          value={remoteText(plan, ['display_name', 'label', 'name', 'plan_id'], 'Sin seleccionar')}
        />
        <SummaryRow
          label="Sistema operativo"
          value={remoteText(image, ['display_name', 'label', 'tag', 'image_id'], 'Sin seleccionar')}
        />
        {network ? (
          <SummaryRow label="Red" value={remoteText(network, ['label', 'profile_id'])} />
        ) : null}
        {productId !== 'kvm' && domain ? <SummaryRow label="Dominio" value={domain} /> : null}
        {auth ? <SummaryRow label="Acceso" value={authModeLabel(auth)} /> : null}
      </div>
      <div className="deployment-summary-environment">
        <span className="summary-env-dot" />
        <span>
          <strong>Laboratorio</strong>
          <small>{connection?.name ?? 'Sin conexión activa'}</small>
        </span>
      </div>
      <div className={['deployment-summary-validity', valid ? 'summary-ready' : ''].join(' ')}>
        {valid ? <CheckCircle2 size={15} /> : <CircleAlert size={15} />}
        <span>
          {valid ? 'Configuración lista para revisar' : 'Completa las opciones obligatorias'}
        </span>
      </div>
    </aside>
  );
}

export function PublishedFieldGroup({
  title,
  fields,
  application,
  values,
  modelOptions,
  onValue,
}: {
  title: string;
  fields: CatalogField[];
  application: Record<string, unknown>;
  values: Record<string, unknown>;
  modelOptions: string[];
  onValue: (path: string, value: unknown) => void;
}) {
  const visible = fields.filter((field) => catalogFieldIsVisible(field, values));
  if (!visible.length)
    return <p className="catalog-no-fields">No hay más campos para esta configuración.</p>;
  return (
    <div className="published-field-group">
      <div className="published-field-heading">
        <span className="eyebrow">CATÁLOGO</span>
        <h3>{title}</h3>
      </div>
      <div className="schema-field-grid">
        {visible.map((field) => (
          <CatalogFieldInput
            key={field.path}
            field={field}
            application={application}
            value={valueForPath(values, field.path)}
            catalogValues={values}
            modelOptions={modelOptions}
            onChange={(value) => onValue(field.path, value)}
            onSecretChange={(name, value) => onValue(`secrets.${name}`, value)}
          />
        ))}
      </div>
    </div>
  );
}

function credentialFieldLabel(name: string, fields: CatalogField[]) {
  const field = fields.find((candidate) => candidate.path.split('.').at(-1) === name);
  if (typeof field?.label === 'string' && field.label.trim()) return field.label;
  const labels: Record<string, string> = {
    access: 'Método de acceso',
    access_url: 'Dirección de acceso',
    web_username: 'Usuario de la aplicación',
    web_password: 'Contraseña de la aplicación',
    gateway_token: 'Token del agente',
    owner_email: 'Correo del propietario',
    owner_password: 'Contraseña del propietario',
    admin_user: 'Usuario administrador',
    admin_password: 'Contraseña administradora',
  };
  return labels[name] ?? humanize(name);
}

function CredentialPlanSummary({
  application,
  fields,
  values,
  existingInstance,
  isApplication,
  rootPasswordProvided,
  sshKeyProvided,
}: {
  application?: Record<string, unknown>;
  fields: CatalogField[];
  values: Record<string, unknown>;
  existingInstance: boolean;
  isApplication: boolean;
  rootPasswordProvided: boolean;
  sshKeyProvided: boolean;
}) {
  const delivery = objectValue(application?.delivery_schema);
  const webFields = stringOptions(delivery?.web_fields);
  const hasCredentialReceipt =
    delivery?.method === 'POST' &&
    typeof delivery.path === 'string' &&
    delivery.path.includes('/credentials') &&
    delivery.idempotency_key_required === true &&
    typeof delivery.receipt_field === 'string';
  const authMode = String(
    valueForPath(values, 'configuration.agent_bootstrap.model.auth_mode') ?? '',
  );
  const providerFields = fields.filter((field) => {
    if (
      !field.path.startsWith('secrets.') ||
      webFields.includes(field.path.split('.').at(-1) ?? '')
    )
      return false;
    return catalogFieldIsVisible(field, values);
  });

  return (
    <section className="credential-plan-summary" aria-label="Credenciales del producto y del VPS">
      <div className="credential-plan-heading">
        <LockKeyhole size={18} />
        <div>
          <strong>Cómo accederás a tu VPS y a la aplicación</strong>
          <small>El resumen no muestra contraseñas ni claves.</small>
        </div>
      </div>
      <div className="credential-plan-grid">
        {!existingInstance ? (
          <article>
            <span className="eyebrow">ACCESO AL VPS · SSH</span>
            <strong>
              {sshKeyProvided
                ? 'Clave pública configurada'
                : rootPasswordProvided
                  ? 'Contraseña SSH configurada'
                  : 'No se ingresaron credenciales SSH'}
            </strong>
            <p>
              {sshKeyProvided || rootPasswordProvided
                ? 'Se enviará como acceso del sistema operativo; no es el usuario ni la contraseña de la aplicación.'
                : 'La conexión al VPS se administra por separado del acceso a la aplicación.'}
            </p>
          </article>
        ) : (
          <article>
            <span className="eyebrow">ACCESO AL VPS · SSH</span>
            <strong>Se conserva la configuración actual del VPS</strong>
            <p>
              La instalación de la aplicación no reemplaza las credenciales existentes del servidor.
            </p>
          </article>
        )}
        {isApplication && webFields.length ? (
          <article>
            <span className="eyebrow">ACCESO A LA APLICACIÓN</span>
            <strong>
              {hasCredentialReceipt
                ? 'Entrega de credenciales incluida'
                : 'Entrega de credenciales no confirmada'}
            </strong>
            <ul>
              {webFields.map((name) => {
                const field = fields.find((candidate) => candidate.path.split('.').at(-1) === name);
                const configured = field ? valueForPath(values, field.path) : undefined;
                const state =
                  name === 'access_url'
                    ? 'Se mostrará cuando la instalación esté lista.'
                    : typeof configured === 'string' && configured.length > 0
                      ? 'Ingresado por ti; el valor no aparece en el resumen.'
                      : field?.generate_if_empty === true
                        ? 'Si lo dejas vacío se genera automáticamente y se entrega una sola vez.'
                        : 'El valor y su entrega dependen del producto.';
                return (
                  <li key={name}>
                    <span>{credentialFieldLabel(name, fields)}</span>
                    <small>{state}</small>
                  </li>
                );
              })}
            </ul>
            {hasCredentialReceipt ? (
              <p>
                Al terminar la instalación podrás consultar o recuperar el recibo desde la ficha de
                esta aplicación. La entrega al propietario requerirá ese recibo.
              </p>
            ) : (
              <p>Este producto no permite recuperar la credencial desde el portal.</p>
            )}
          </article>
        ) : null}
        {isApplication && (authMode || providerFields.length) ? (
          <article>
            <span className="eyebrow">PROVEEDOR E INTEGRACIONES</span>
            <strong>{authMode ? authModeLabel(authMode) : 'Credenciales de integraciones'}</strong>
            <p>
              {providerFields.length
                ? `${providerFields.length} credencial(es) declaradas por el catálogo. Los valores se envían como secretos y nunca se repiten aquí.`
                : 'No se han declarado claves de proveedor para esta configuración.'}
            </p>
          </article>
        ) : null}
        {isApplication && webFields.length === 0 ? (
          <article>
            <span className="eyebrow">ACCESO A LA APLICACIÓN</span>
            <strong>Sin entrega automática</strong>
            <p>Este producto no entrega credenciales desde el portal.</p>
          </article>
        ) : null}
      </div>
    </section>
  );
}

function actualTimeline(value: unknown): Record<string, unknown>[] {
  const record = objectValue(value);
  if (!record) return [];
  const keys = ['timeline', 'events', 'steps', 'history', 'status_history'];
  for (const key of keys) {
    const records = publishedRecords(record[key]);
    if (records.length) return records;
  }
  for (const nested of Object.values(record)) {
    const found = actualTimeline(nested);
    if (found.length) return found;
  }
  return [];
}

function statusRecords(value: unknown) {
  const record = objectValue(value);
  if (!record) return [] as { label: string; value: string; status: string }[];
  const candidates: [string, string[]][] = [
    ['Infrastructure', ['infrastructure_status', 'instance_status', 'vm_status']],
    ['Aplicación', ['application_status', 'service_status', 'bootstrap_status']],
    ['Authentication', ['authentication_status', 'auth_status']],
    ['Dominio', ['domain_status', 'dns_status', 'publication_status']],
    ['TLS', ['tls_status', 'certificate_status']],
    ['Agente', ['agent_status', 'functional_status']],
  ];
  return candidates.flatMap(([label, keys]) => {
    const value = keys.map((key) => record[key]).find((item) => typeof item === 'string');
    return typeof value === 'string'
      ? [{ label, value: humanize(value), status: statusTone(value) }]
      : [];
  });
}

function ProvisioningExperience({
  tracking,
  operation,
  serviceProgress,
  isServiceProgressPending,
  identityConfirmed,
  addressMatch,
  onResume,
  onRefresh,
  onNew,
}: {
  tracking: TrackingRecord;
  operation?: Record<string, unknown>;
  serviceProgress?: Record<string, unknown>;
  isServiceProgressPending: boolean;
  identityConfirmed?: boolean;
  addressMatch?: boolean;
  onResume: (operationId: string) => void;
  onRefresh: () => void;
  onNew: () => void;
}) {
  const record = tracking.kind === 'service' ? serviceProgress : operation;
  const root = objectValue(record?.item) ?? objectValue(record) ?? {};
  const status =
    tracking.kind === 'service'
      ? serviceProvisioningState(root)
      : remoteText(root, ['status', 'state', 'phase'], 'Awaiting published status');
  const normalized = String(status).toLowerCase();
  const stages: Record<string, string> = {
    queued: 'Solicitud en cola',
    pending: 'Esperando el inicio de la instalación',
    waiting_vm: 'Preparando tu servidor',
    running: 'Instalación en curso',
    installing: 'Instalando la aplicación',
    waiting_auth: 'Esperando autorización de tu cuenta',
    ready: 'Lista',
    awaiting_customer: 'Aplicación lista para entrega',
    delivered: 'Entregada',
    recovering: 'Recuperación automática en curso',
    recovery: 'Recuperación en curso',
    blocked: 'Instalación bloqueada; se puede reparar',
    waiting_tls: 'Esperando certificado TLS',
    staging_tls_verified: 'TLS de staging verificado; esperando certificado público',
    waiting_dns: 'Esperando validación DNS',
    waiting_acme_capacity: 'Esperando capacidad de emisión ACME',
    waiting_acme_shared_ledger: 'Esperando registro ACME',
    waiting_external_dependency: 'Esperando dependencia externa',
    external_dependency_review: 'Revisión de dependencia externa requerida',
    recovery_required: 'Recuperación requiere atención',
    waiting_subscription: 'Esperando autorización OAuth',
    waiting_api_key: 'Esperando credencial del proveedor',
  };
  const recovery = objectValue(root.recovery);
  const publishedProgress = objectValue(root.progress);
  const percent =
    typeof publishedProgress?.percent === 'number' &&
    publishedProgress.percent >= 0 &&
    publishedProgress.percent <= 100
      ? publishedProgress.percent
      : undefined;
  const displayStatus = stages[normalized.replaceAll(' ', '_')] ?? statusText(status);
  const terminal = [
    'completed',
    'succeeded',
    'success',
    'ready',
    'failed',
    'uncertain',
    'cancelled',
    'awaiting_customer',
    'delivered',
  ].includes(normalized);
  const success = [
    'completed',
    'succeeded',
    'success',
    'ready',
    'awaiting_customer',
    'delivered',
  ].includes(normalized);
  const failed = ['failed', 'uncertain', 'cancelled'].includes(normalized);
  const timeline = actualTimeline(record);
  const facts = statusRecords(root);
  const externalUrl = safeExternalUrl(
    root.access_url ?? root.url ?? root.service_url ?? root.fqdn_url,
  );
  const name = remoteText(root, ['name', 'instance_name'], tracking.name);
  const resourceId = remoteText(
    root,
    ['instance_id', 'service_id', 'vmid'],
    tracking.resourceId ?? 'Sin datos',
  );
  const statusTimestamp = remoteText(
    root,
    ['updated_at', 'observed_at', 'completed_at', 'created_at'],
    'Sin fecha',
  );
  const [resumeId, setResumeId] = useState(tracking.operationId ?? '');
  return (
    <section className="provisioning-experience" data-testid="provisioning-experience">
      <div className="provisioning-experience-head">
        <span
          className={[
            'provisioning-result-icon',
            success ? 'result-success' : failed ? 'result-failed' : 'result-active',
          ].join(' ')}
        >
          {success ? (
            <CheckCircle2 size={25} />
          ) : failed ? (
            <XCircle size={25} />
          ) : (
            <Activity size={25} />
          )}
        </span>
        <div>
          <span className="eyebrow">{terminal ? 'Resultado' : 'En curso'}</span>
          <h2>
            {terminal
              ? success
                ? 'Tu recurso está listo'
                : 'La instalación necesita tu atención'
              : 'Estamos preparando tu recurso'}
          </h2>
          <p>
            {terminal
              ? 'Aquí verás el estado más reciente.'
              : 'El progreso se actualiza automáticamente.'}
          </p>
        </div>
        <button type="button" className="button button-secondary button-small" onClick={onNew}>
          Crear otro
        </button>
      </div>
      <div className="provisioning-track-grid">
        <div className="provisioning-timeline-panel">
          <div className="provisioning-timeline-heading">
            <h3>Progreso</h3>
            <span className={`operation-state-pill state-${statusTone(status)}`}>
              {displayStatus}
            </span>
          </div>
          {percent !== undefined && (
            <div className="provisioning-health-facts">
              <label>
                Progreso <progress max={100} value={percent} /> {percent}%
              </label>
            </div>
          )}
          {recovery?.automatic_retry_scheduled === true && (
            <p role="status">
              Se programó una recuperación automática.{' '}
              {typeof recovery.next_attempt_at === 'string'
                ? 'Próximo intento: ' + formatRemoteDate(recovery.next_attempt_at)
                : ''}{' '}
              {typeof recovery.retry_count === 'number'
                ? 'Intentos: ' +
                  recovery.retry_count +
                  (typeof recovery.retry_limit === 'number' ? ' / ' + recovery.retry_limit : '')
                : ''}
            </p>
          )}
          <ol className="provisioning-timeline">
            {timeline.length ? (
              timeline.map((event, index) => {
                const state = remoteText(
                  event,
                  ['status', 'state', 'kind', 'event_type'],
                  'Published event',
                );
                return (
                  <li
                    className="timeline-event-published"
                    key={String(event.event_id ?? event.id ?? index)}
                  >
                    <span className="timeline-event-marker">
                      <Check size={12} />
                    </span>
                    <span>
                      <strong>
                        {remoteText(
                          event,
                          ['label', 'title', 'name', 'kind', 'event_type'],
                          humanize(state),
                        )}
                      </strong>
                      <small>
                        {remoteText(event, ['message', 'detail', 'description'], statusText(state))}
                      </small>
                    </span>
                    <time>
                      {remoteText(event, ['occurred_at', 'created_at', 'updated_at'], 'Sin hora')}
                    </time>
                  </li>
                );
              })
            ) : (
              <li className="timeline-event-current">
                <span className="timeline-event-marker">
                  <Activity size={12} />
                </span>
                <span>
                  <strong>{displayStatus}</strong>
                  <small>
                    {remoteText(
                      root,
                      ['message', 'detail', 'description'],
                      isServiceProgressPending
                        ? 'Esperando el estado del servicio.'
                        : 'No additional timeline events have been published.',
                    )}
                  </small>
                </span>
                <time>{statusTimestamp}</time>
              </li>
            )}
          </ol>
          {facts.length ? (
            <div className="provisioning-health-facts">
              {facts.map((fact) => (
                <SummaryRow
                  key={fact.label}
                  label={fact.label}
                  value={fact.value}
                  tone={fact.status}
                />
              ))}
            </div>
          ) : (
            <p className="muted-copy">
              Aquí verás el estado del servidor, la aplicación, la autenticación, el dominio y el
              certificado.
            </p>
          )}
        </div>
        <div className="provisioning-resource-card">
          <span className="eyebrow">RECURSO</span>
          <div className="provisioning-resource-logo">
            <ProductLogo productId={tracking.productId} label={tracking.productName} />
          </div>
          <h3>{name}</h3>
          <p>{tracking.productName}</p>
          <details className="portal-deployment-details">
            <summary>Detalles técnicos</summary>
            <SummaryRow label="ID del recurso" value={resourceId} />
            <SummaryRow label="ID de la operación" value={tracking.operationId ?? 'Sin datos'} />
            <SummaryRow
              label="HTTP idempotency key"
              value={tracking.idempotencyKey ?? 'Automático'}
            />
          </details>
          {tracking.targetInstanceId && (
            <div role="status">
              <SummaryRow
                label="VPS original"
                value={identityConfirmed ? 'Identidad confirmada' : 'Esperando verificación'}
              />
              <SummaryRow
                label="IP asignada"
                value={
                  addressMatch === true
                    ? 'Conservada'
                    : addressMatch === false
                      ? 'Cambió respecto a la inicial'
                      : 'Sin comparación disponible'
                }
              />
            </div>
          )}
          {(success ||
            [
              'waiting_subscription',
              'waiting_api_key',
              'recovery_required',
              'external_dependency_review',
            ].includes(normalized)) &&
            tracking.resourceId &&
            (!tracking.targetInstanceId || (identityConfirmed && addressMatch !== false)) && (
              <Link
                className="button button-primary"
                to="/app/resources/$kind/$resourceId"
                params={{ kind: tracking.kind, resourceId: tracking.resourceId }}
                search={{ connection: tracking.connectionId, section: 'Overview' }}
              >
                {tracking.kind === 'instance' ? 'Administrar servidor' : 'Administrar aplicación'}
              </Link>
            )}
          {externalUrl &&
          (!tracking.targetInstanceId || (identityConfirmed && addressMatch !== false)) ? (
            <a
              className="button button-secondary"
              href={externalUrl}
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={14} /> Abrir aplicación
            </a>
          ) : null}
          <button
            type="button"
            className="button button-secondary"
            onClick={onRefresh}
            disabled={!tracking.resourceId && !tracking.operationId}
          >
            <RefreshCw size={14} /> Actualizar estado
          </button>
        </div>
      </div>
      <details className="resume-operation">
        <summary>Seguir otra operación</summary>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            onResume(resumeId);
          }}
        >
          <label>
            ID de la operación
            <input
              value={resumeId}
              onChange={(event) => setResumeId(event.target.value)}
              placeholder="Pega el identificador de la operación"
            />
          </label>
          <button className="button button-secondary" type="submit" disabled={!resumeId.trim()}>
            Ver seguimiento
          </button>
        </form>
      </details>
      <div className="provisioning-result-actions">
        <Link
          className="button button-secondary"
          to={
            tracking.kind === 'instance'
              ? '/app/instances'
              : tracking.productId === 'hermes' || tracking.productId === 'openclaw'
                ? '/app/agents'
                : '/app/applications'
          }
        >
          Volver al inventario
        </Link>
      </div>
    </section>
  );
}

function productDocumentation(product?: Record<string, unknown>) {
  if (!product) return null;
  return safeExternalUrl(product.documentation_url ?? product.docs_url ?? product.documentation);
}

export function UnifiedProvisioningWizard({
  connections,
  connectionId,
  onConnectionChange,
  initialProduct = '',
  source = 'provisioning',
  presentationMode = 'customer',
  existingInstanceId,
  replacementId,
  preferredConnectionId,
}: {
  connections: Connection[];
  connectionId: string | null;
  onConnectionChange: (value: string) => void;
  initialProduct?: string;
  source?: WizardSource;
  presentationMode?: PresentationMode;
  existingInstanceId?: string;
  replacementId?: string;
  preferredConnectionId?: string;
}) {
  const session = useSession();
  const authenticated = Boolean(session.data?.authenticated);
  useLiveIacpEventSignals(
    connectionId,
    authenticated && session.data?.user?.role === 'Administrador',
  );
  const applications = useApplications(connectionId, authenticated);
  const existingInstance = useInstance(
    connectionId,
    existingInstanceId ?? '',
    authenticated && Boolean(existingInstanceId),
  );
  const existingNetwork = useInstanceNetwork(
    connectionId,
    existingInstanceId ?? '',
    authenticated && Boolean(existingInstanceId),
  );
  const plans = usePlans(connectionId, authenticated);
  const images = useImages(connectionId, authenticated);
  const profiles = useNetworkProfiles(connectionId, authenticated);
  const environments = useEnvironments(connectionId, authenticated);
  const provisioningHistory = useProvisioning(connectionId, authenticated);
  const queryClient = useQueryClient();
  const contract = useOpenApiDocument(connectionId, authenticated);
  const {
    modes: managementModes,
    scopes: managementScopes,
    ownerAdministrationDefault,
  } = publishedServiceManagement(contract.isError ? undefined : contract.data?.document);
  const [managementMode, setManagementMode] = useState('');
  const [selectedManagementScopes, setSelectedManagementScopes] = useState<string[]>([]);
  const initialSelection = productAllowed(source, initialProduct) ? initialProduct : '';
  const [productId, setProductId] = useState(initialSelection);
  const [category, setCategory] = useState<CatalogCategory>('All products');
  const [search, setSearch] = useState('');
  const [step, setStep] = useState<StepId>('product');
  const [name, setName] = useState('');
  const [planId, setPlanId] = useState('');
  const [imageId, setImageId] = useState('');
  const [networkProfile, setNetworkProfile] = useState('');
  const [rootPassword, setRootPassword] = useState('');
  const [sshKey, setSshKey] = useState('');
  const [startOnCreate, setStartOnCreate] = useState(true);
  const [accessMode, setAccessMode] = useState('domain');
  const [catalogValues, setCatalogValues] = useState<Record<string, unknown>>({});
  const presentation = presentationMode;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, setIdempotencyKey] = useState('');
  const [tracking, setTracking] = useState<TrackingRecord | null>(() =>
    sectionTracking(source, connectionId, existingInstanceId, replacementId),
  );
  const [trackingHistory, setTrackingHistory] = useState<TrackingRecord[]>(() =>
    loadTrackingHistory(connectionId),
  );
  const [domainCheck, setDomainCheck] = useState<Record<string, unknown> | null>(null);
  const [domainCheckBusy, setDomainCheckBusy] = useState(false);
  const [domainCheckError, setDomainCheckError] = useState<string | null>(null);
  const [imageOverride, setImageOverride] = useState('');
  const initializedCatalogFor = useRef('');
  const csrfToken = session.data?.csrfToken ?? '';
  const isAdmin = session.data?.user?.role === 'Administrador';
  const connection = connections.find((item) => item.id === connectionId);
  const isDevConnection = connection?.kind === 'controlplane-v2';
  const connectionReady = Boolean(
    connection?.active &&
    (connection.status === 'active' || connection.status === 'active-partial') &&
    connection.mode === 'LIVE' &&
    connection.scopeConfirmed,
  );
  const labEnvironment = environments.data?.environments.find((item) => item.environment === 'lab');
  const applicationItems = applications.data?.items;
  const products = useMemo<Record<string, unknown>[]>(() => {
    const kvm = {
      application_id: 'kvm',
      display_name: 'VPS KVM',
      category: 'infrastructure',
      description: 'Servidor virtual con los planes y sistemas operativos disponibles.',
      enabled: true,
    };
    return [kvm, ...(applicationItems ?? [])].filter((item) =>
      productAllowed(source, String(item.application_id ?? '')),
    );
  }, [applicationItems, source]);
  const selectedProduct = products.find((item) => String(item.application_id) === productId);
  const isKvm = productId === 'kvm';
  const installingOnExistingInstance = Boolean(existingInstanceId);
  const existingInstanceItem = existingInstance.isError ? undefined : existingInstance.data?.item;
  const existingInstanceName = remoteText(existingInstanceItem, ['name', 'display_name'], 'VPS');
  const existingInstanceConfirmed = Boolean(
    existingInstanceItem &&
    String(existingInstanceItem.instance_id ?? existingInstanceItem.id ?? '') ===
      existingInstanceId,
  );
  const selectedApplication = !isKvm ? selectedProduct : undefined;
  const supportedAppImages = useMemo(
    () => applicationProvisioningImages(selectedApplication),
    [selectedApplication],
  );
  const allowedAppPlans = useMemo(
    () => stringOptions(selectedApplication?.plans),
    [selectedApplication],
  );
  const availablePlans = useMemo(
    () =>
      (plans.data?.items ?? []).filter((plan) => {
        const id = String(plan.plan_id ?? '');
        return (
          plan.enabled !== false &&
          plan.authorized !== false &&
          (!allowedAppPlans.length || !selectedApplication || allowedAppPlans.includes(id))
        );
      }),
    [plans.data?.items, allowedAppPlans, selectedApplication],
  );
  const selectedPlan = availablePlans.find((plan) => String(plan.plan_id ?? '') === planId);
  const availableImages = useMemo(
    () =>
      (images.data?.items ?? []).filter((image) => {
        if (image.enabled === false || image.authorized === false) return false;
        const id = String(image.image_id ?? '');
        if (!isKvm && !supportedAppImages.includes(id)) return false;
        const compatiblePlans = stringOptions(image.compatible_plans);
        return !compatiblePlans.length || !planId || compatiblePlans.includes(planId);
      }),
    [images.data?.items, isKvm, supportedAppImages, planId],
  );
  const selectedImage = availableImages.find((image) => String(image.image_id ?? '') === imageId);
  const allowedProfiles = useMemo(
    () => stringOptions(selectedApplication?.network_profiles),
    [selectedApplication],
  );
  const availableProfiles = useMemo(
    () =>
      (profiles.data?.items ?? []).filter((item) => {
        if (item.enabled === false) return false;
        const id = String(item.profile_id ?? '');
        return isKvm
          ? kvmNetworkProfiles.includes(id)
          : !allowedProfiles.length || allowedProfiles.includes(id);
      }),
    [profiles.data?.items, isKvm, allowedProfiles],
  );
  const selectedProfile = availableProfiles.find(
    (item) => String(item.profile_id ?? '') === networkProfile,
  );
  const availableModes = useMemo(
    () =>
      Array.isArray(selectedApplication?.access_modes)
        ? selectedApplication.access_modes.filter(
            (value): value is string => typeof value === 'string',
          )
        : [],
    [selectedApplication],
  );
  const selectedAccessMode = availableModes.includes(accessMode)
    ? accessMode
    : (availableModes[0] ?? '');
  const applicationFields = catalogFields(selectedApplication, 'application');
  const publicationFields = catalogFields(selectedApplication, 'publication');
  const domainModeField = publicationFields.find((field) => field.path === 'publication.mode');
  const domainModeOptions =
    selectedApplication && domainModeField
      ? schemaFieldOptions(domainModeField, selectedApplication, catalogValues, [])
      : [];
  const supportsInstanceNameMode = publicationFields.some(
    (field) => field.path === 'publication.use_instance_name',
  );
  const needsDomainInput =
    !isKvm && selectedAccessMode === 'domain' && publicationFields.length === 0;
  // «Lo haré después»: sin proveedor, modelo ni clave.
  const connectLater =
    valueForPath(catalogValues, 'configuration.agent_bootstrap.model.auth_mode') === 'later';
  const canConnectLater = optionRecords(selectedApplication?.auth_modes).some(
    (mode) => mode.id === 'later' && mode.enabled === true,
  );
  const visibleApplicationFields = applicationFields.filter(
    (field) =>
      catalogFieldIsVisible(field, catalogValues) &&
      !(
        connectLater &&
        /^(configuration\.agent_bootstrap\.model\.(provider|model_id|base_url)|secrets\.provider_api_key)$/.test(
          field.path,
        )
      ),
  );
  const selectedPublicationMode = String(valueForPath(catalogValues, 'publication.mode') ?? '');
  const visiblePublicationFields = publicationFields.filter((field) => {
    if (selectedAccessMode !== 'domain' || !catalogFieldIsVisible(field, catalogValues))
      return false;
    if (field.path === 'publication.use_instance_name')
      return selectedPublicationMode === 'managed_custom';
    if (field.path === 'publication.subdomain')
      return (
        selectedPublicationMode === 'managed_custom' &&
        valueForPath(catalogValues, 'publication.use_instance_name') !== true
      );
    if (field.path === 'publication.domain') return selectedPublicationMode === 'external';
    return true;
  });
  const selectedProvider = optionRecords(selectedApplication?.providers).find(
    (item) =>
      optionId(item, 'providers') ===
      String(valueForPath(catalogValues, 'configuration.agent_bootstrap.model.provider') ?? ''),
  );
  const modelPath = 'configuration.agent_bootstrap.model.model_id';
  const providerPath = 'configuration.agent_bootstrap.model.provider';
  const modePath = 'configuration.agent_bootstrap.model.auth_mode';
  const basePath = 'configuration.agent_bootstrap.model.base_url';
  const keyPath = 'secrets.provider_api_key';
  const agentMode = String(valueForPath(catalogValues, modePath) ?? '');
  const providerId = selectedProvider ? optionId(selectedProvider, 'providers') : '';
  const compatibleProvider =
    selectedProvider?.enabled === true &&
    stringOptions(selectedProvider.auth_modes).includes(agentMode);
  const byok = agentMode === 'api_key';
  const modelLookup = useAgentModelDiscovery({
    connectionId,
    applicationId: productId,
    provider: providerId,
    csrf: csrfToken ?? undefined,
    apiKey: String(valueForPath(catalogValues, keyPath) ?? ''),
    baseUrl: String(valueForPath(catalogValues, basePath) ?? ''),
    enabled: Boolean(isAdmin && isDevConnection && connectionReady && compatibleProvider && byok),
  });
  const agentOptions = optionRecords(objectValue(selectedApplication?.agent_bootstrap)?.options);
  const recipeModels = agentOptions
    .filter((option) => option.auth_mode === agentMode && option.provider === providerId)
    .flatMap((option) =>
      [option.model_id ?? option.model].filter(
        (value): value is string => typeof value === 'string',
      ),
    );
  const recommendations = [
    ...new Set([...recipeModels, ...stringOptions(selectedProvider?.recommended_models)]),
  ];
  const catalogModels = compatibleProvider
    ? [...new Set([...recommendations, ...stringOptions(selectedProvider?.models)])]
    : [];
  const modelOptions = modelLookup.data?.verified ? modelLookup.data.models : catalogModels;
  const selectedModel = String(valueForPath(catalogValues, modelPath) ?? '');
  const requiresAgentModel = productId === 'hermes' || productId === 'openclaw';
  const agentModelValid =
    !requiresAgentModel ||
    agentMode === 'later' ||
    (compatibleProvider &&
      modelOptions.includes(selectedModel) &&
      (!byok || modelLookup.data?.verified === true));

  function updateAgentField(path: string, value: unknown) {
    setCatalogValues((current) => {
      let next = writePath(current, path, value);
      if ([modePath, providerPath, basePath, keyPath].includes(path)) {
        next = writePath(next, modelPath, '');
      }
      if (path === modePath || path === providerPath) {
        next = writePath(writePath(next, keyPath, ''), basePath, '');
      }
      if (path === modePath) {
        const choices = optionRecords(selectedApplication?.providers).filter(
          (item) => item.enabled === true && stringOptions(item.auth_modes).includes(String(value)),
        );
        next = writePath(
          next,
          providerPath,
          choices.length === 1 && choices[0] ? optionId(choices[0], 'providers') : '',
        );
      }
      return next;
    });
  }

  const preferredModel = byok
    ? modelLookup.data?.verified
      ? modelLookup.data.recommended.find((id) => modelOptions.includes(id))
      : undefined
    : (recipeModels[0] ?? recommendations[0]);
  const applyPreferredModel =
    requiresAgentModel &&
    Boolean(
      preferredModel &&
      modelOptions.includes(preferredModel) &&
      !modelOptions.includes(selectedModel),
    );
  useEffect(() => {
    if (applyPreferredModel && preferredModel)
      setCatalogValues((current) => writePath(current, modelPath, preferredModel));
  }, [applyPreferredModel, modelPath, preferredModel]);

  const steps = createSteps({
    productId,
    application: selectedApplication,
    imageCount: availableImages.length,
    accessMode: selectedAccessMode,
    publicationFields,
    existingInstance: installingOnExistingInstance,
  });

  useEffect(() => {
    if (preferredConnectionId && connections.some((item) => item.id === preferredConnectionId)) {
      onConnectionChange(preferredConnectionId);
    }
  }, [preferredConnectionId, connections, onConnectionChange]);

  useEffect(() => {
    if (!connectionId) return;
    setTracking(sectionTracking(source, connectionId, existingInstanceId, replacementId));
    setTrackingHistory(loadTrackingHistory(connectionId));
    setStep('product');
    // Cambiar de fuente limpia lo que dependía de ella, no el producto elegido.
    setProductId((current) => current || initialSelection);
    setManagementMode('');
    setSelectedManagementScopes([]);
    setPlanId('');
    setImageId('');
    setCatalogValues({});
    setRootPassword('');
    setSshKey('');
    initializedCatalogFor.current = '';
  }, [connectionId, initialSelection, existingInstanceId, replacementId]);

  useEffect(() => {
    if (!selectedApplication || initializedCatalogFor.current === productId) return;
    const defaults: Record<string, unknown> = {};
    for (const field of [...applicationFields, ...publicationFields]) {
      if (
        typeof field.default === 'string' ||
        typeof field.default === 'boolean' ||
        typeof field.default === 'number'
      )
        setPayloadPath(defaults, field.path, field.default);
    }
    setCatalogValues(defaults);
    initializedCatalogFor.current = productId;
  }, [selectedApplication, productId, applicationFields, publicationFields]);

  useEffect(() => {
    if (!selectedApplication) return;
    const firstMode = availableModes.includes('domain')
      ? 'domain'
      : (availableModes[0] ?? 'domain');
    setAccessMode(firstMode);
    const preferredProfile = allowedProfiles.includes('prod_static')
      ? 'prod_static'
      : (allowedProfiles[0] ?? '');
    if (preferredProfile) setNetworkProfile(preferredProfile);
  }, [
    productId,
    selectedApplication,
    selectedApplication?.application_id,
    allowedProfiles,
    availableModes,
  ]);

  useEffect(() => {
    if (!availableProfiles.length) return;
    if (availableProfiles.some((item) => String(item.profile_id ?? '') === networkProfile)) return;
    setNetworkProfile(String(availableProfiles[0]?.profile_id ?? ''));
  }, [availableProfiles, networkProfile]);

  useEffect(() => {
    if (imageOverride) {
      if (availableImages.some((item) => String(item.image_id ?? '') === imageOverride)) {
        setImageId(imageOverride);
        setImageOverride('');
      }
      return;
    }
    if (availableImages.some((item) => String(item.image_id ?? '') === imageId)) return;
    setImageId(availableImages.length === 1 ? String(availableImages[0]?.image_id ?? '') : '');
  }, [availableImages, imageId, imageOverride]);

  useEffect(() => {
    if (selectedApplication && !availableModes.includes(selectedAccessMode))
      setAccessMode(availableModes[0] ?? 'domain');
  }, [selectedApplication, selectedAccessMode, availableModes]);

  useEffect(() => {
    if (!tracking || !connectionId) return;
    const updated = upsertTrackingHistory(loadTrackingHistory(connectionId), tracking);
    setTrackingHistory(updated);
    saveTrackingHistory(updated, connectionId);
  }, [tracking, connectionId]);

  const operationId = tracking?.connectionId === connectionId ? tracking.operationId : null;
  const serviceId =
    tracking?.connectionId === connectionId && tracking.kind === 'service'
      ? tracking.resourceId
      : null;
  const targetService = useServiceDetail(
    tracking?.targetInstanceId ? connectionId : null,
    serviceId ?? '',
  );
  const targetInstance = useInstance(
    connectionId,
    tracking?.targetInstanceId ?? '',
    Boolean(tracking?.targetInstanceId),
    true,
  );
  const targetNetwork = useInstanceNetwork(
    connectionId,
    tracking?.targetInstanceId ?? '',
    Boolean(tracking?.targetInstanceId),
  );
  const observedAddress = assignedInstanceAddress(
    targetInstance.isError ? undefined : targetInstance.data?.item,
    targetNetwork.isError ? undefined : targetNetwork.data?.item,
  );
  const identityConfirmed = Boolean(
    tracking?.targetInstanceId &&
    !targetService.isError &&
    targetService.data?.item.instance_id === tracking.targetInstanceId &&
    !targetInstance.isError &&
    String(targetInstance.data?.item.instance_id ?? targetInstance.data?.item.id ?? '') ===
      tracking.targetInstanceId,
  );
  const addressMatch =
    tracking?.originalAddress && observedAddress
      ? tracking.originalAddress === observedAddress
      : undefined;
  const operationQuery = useOperation(
    connectionId,
    operationId,
    authenticated && Boolean(operationId),
  );
  const serviceProgressQuery = useServiceProvisioning(
    connectionId,
    serviceId ?? '',
    authenticated && Boolean(serviceId),
  );
  const existingServices = useServiceInstancesForInstance(
    connectionId,
    existingInstanceId ?? '',
    authenticated && Boolean(existingInstanceId) && !tracking,
  );
  const existingInstallEligible =
    existingInstanceConfirmed &&
    existingInstanceItem?.status === 'ready' &&
    existingServices.isSuccess &&
    !existingServices.data?.some(
      (item) => item.status !== 'deleted' && item.normalized_status !== 'deleted',
    );
  useEffect(() => {
    if (!tracking || tracking.kind !== 'service' || tracking.resourceId) return;
    const identity = findRemoteIdentifier(operationQuery.data?.item, ['service_id', 'serviceId']);
    if (identity)
      setTracking((current) => (current ? { ...current, resourceId: identity } : current));
  }, [operationQuery.data, tracking]);

  const supportedProduct = Boolean(
    selectedProduct &&
    selectedProduct.enabled !== false &&
    (isKvm ||
      (isProvisionableApplicationId(productId) &&
        (installingOnExistingInstance
          ? supportedAppImages.includes(String(existingInstanceItem?.image_id ?? ''))
          : supportedAppImages.length > 0))),
  );
  const contractRecord = objectValue(contract.data?.document);
  const contractPaths = objectValue(contractRecord?.paths);
  const applicationInstallPublished = Boolean(
    objectValue(objectValue(contractPaths?.['/v1/instances/{instance_id}/applications'])?.post),
  );
  const requiredFieldsValid = (fields: CatalogField[]) =>
    fields.every((field) => !catalogFieldError(field, catalogValues));
  const nameValid = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(name) && name.length <= 63;
  const accessValid = Boolean(rootPassword || sshKey.trim());
  const infrastructureValid = Boolean(
    nameValid && selectedProfile && accessValid && labEnvironment,
  );
  const selectedChannelValues = optionRecords(
    valueForPath(catalogValues, 'configuration.agent_bootstrap.channels'),
  );
  const selectedChannelDefinitions = optionRecords(selectedApplication?.channels).filter(
    (channel) => selectedChannelValues.some((selected) => selected.id === channel.id),
  );
  const channelConfigurationValid = selectedChannelDefinitions.every((channel) => {
    if (channel.enabled !== true || channel.configuration_supported !== true) return false;
    const secrets = objectValue(valueForPath(catalogValues, 'secrets')) ?? {};
    const requiredSecretsValid = stringOptions(channel.required_secrets).every(
      (key) => typeof secrets[key] === 'string' && String(secrets[key]).trim().length > 0,
    );
    const fieldsValid = optionRecords(channel.ui_fields)
      .filter((field) => field.required === true)
      .every((field) => {
        const value = selectedChannelValues.find((selected) => selected.id === channel.id)?.[
          String(field.name ?? '')
        ];
        if (field.type === 'list') {
          const values = Array.isArray(value)
            ? value.filter((item) => typeof item === 'string' && item.trim())
            : [];
          const minimum = typeof field.minItems === 'number' ? field.minItems : 1;
          const maximum =
            typeof field.maxItems === 'number' ? field.maxItems : Number.MAX_SAFE_INTEGER;
          return values.length >= minimum && values.length <= maximum;
        }
        return typeof value === 'string' && value.trim().length > 0;
      });
    return requiredSecretsValid && fieldsValid;
  });
  const productFieldsValid =
    requiredFieldsValid(visibleApplicationFields) && agentModelValid && channelConfigurationValid;
  const domainFieldsValid =
    requiredFieldsValid(visiblePublicationFields) &&
    (!needsDomainInput ||
      Boolean(String(valueForPath(catalogValues, 'configuration.domain') ?? '').trim()));
  const validity: Partial<Record<StepId, boolean>> = {
    product:
      supportedProduct &&
      (!installingOnExistingInstance || (applicationInstallPublished && existingInstallEligible)),
    plan: Boolean(selectedPlan),
    image: availableImages.length <= 1 || Boolean(selectedImage),
    infrastructure: infrastructureValid,
    application: productFieldsValid,
    agent: productFieldsValid,
    domain: domainFieldsValid,
    review: installingOnExistingInstance
      ? Boolean(
          supportedProduct &&
          applicationInstallPublished &&
          existingInstallEligible &&
          productFieldsValid &&
          domainFieldsValid,
        )
      : Boolean(
          supportedProduct &&
          selectedPlan &&
          selectedImage &&
          infrastructureValid &&
          productFieldsValid &&
          domainFieldsValid,
        ),
  };
  const activeStepIndex = steps.findIndex((item) => item.id === step);
  const effectiveStep = activeStepIndex < 0 ? (steps[0]?.id ?? 'product') : step;
  const currentStep = steps.find((item) => item.id === effectiveStep) ?? stepLabels.product;
  const canDeploy = Boolean(
    isAdmin &&
    csrfToken &&
    connectionReady &&
    isDevConnection &&
    supportedProduct &&
    (installingOnExistingInstance
      ? applicationInstallPublished && existingInstallEligible
      : selectedPlan && selectedImage && infrastructureValid) &&
    productFieldsValid &&
    domainFieldsValid &&
    (isKvm ||
      ownerAdministrationDefault ||
      managementModes.length === 0 ||
      (managementModes.some((mode) => mode === managementMode) &&
        (managementMode !== 'managed' ||
          selectedManagementScopes.some((scope) => managementScopes.includes(scope))))) &&
    !busy,
  );

  const filteredProducts = products.filter((item) => {
    if (category === 'Operating Systems') return false;
    if (installingOnExistingInstance && item.application_id === 'kvm') return false;
    if (category !== 'All products' && productCategory(item) !== category) return false;
    const needle = search.trim().toLowerCase();
    if (!needle) return true;
    return [item.display_name, item.name, item.description, item.application_id, item.version].some(
      (value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(needle),
    );
  });
  const osProducts = (images.data?.items ?? []).filter(
    (item) => item.enabled !== false && item.authorized !== false,
  );

  function chooseProduct(id: string, selectedImageId = '', firstStep: StepId = 'plan') {
    setError(null);
    setNotice(null);
    setStep(installingOnExistingInstance ? 'product' : firstStep);
    setImageOverride(selectedImageId);
    if (id === productId && !selectedImageId) return;
    const next = products.find((item) => String(item.application_id) === id);
    const plansForNext = id === 'kvm' ? [] : stringOptions(next?.plans);
    const imagesForNext = applicationProvisioningImages(next);
    // Nombre y acceso valen para cualquier producto; plan e imagen, solo si son compatibles.
    setPlanId((current) => (!plansForNext.length || plansForNext.includes(current) ? current : ''));
    setImageId((current) => (id === 'kvm' || imagesForNext.includes(current) ? current : ''));
    if (id === productId) return;
    setProductId(id);
    setManagementMode('');
    setSelectedManagementScopes([]);
    setNetworkProfile('');
    setCatalogValues({});
    setAccessMode('domain');
    initializedCatalogFor.current = '';
  }

  function currentPayload() {
    if (!selectedProduct || !connectionId) return null;
    if (!installingOnExistingInstance && (!selectedPlan || !selectedImage || !selectedProfile))
      return null;
    if (installingOnExistingInstance && !existingInstallEligible) return null;
    if (isKvm) {
      return {
        name,
        planId,
        imageId: String(selectedImage?.image_id ?? ''),
        connectionId,
        networkProfile: networkProfile as InstanceProvisionRequest['networkProfile'],
        ...(rootPassword ? { rootPassword } : {}),
        startOnCreate,
        accessMode: 'managed-ssh',
        access: { sshPublicKeys: sshKey.trim() ? [sshKey.trim()] : [] },
      };
    }
    const payload: Record<string, unknown> = installingOnExistingInstance
      ? {
          application_id: productId,
          configuration: { access_mode: selectedAccessMode || 'domain' },
        }
      : {
          connectionId,
          application_id: productId,
          instance: {
            name,
            plan_id: planId,
            image_id: String(selectedImage?.image_id ?? ''),
            environment: 'lab',
            access: {
              ...(rootPassword ? { root_password: rootPassword } : {}),
              ssh_public_keys: sshKey.trim() ? [sshKey.trim()] : [],
            },
            network_profile: networkProfile,
            tags: [],
            start_on_create: true,
          },
          configuration: {
            access_mode: selectedAccessMode,
            ...(needsDomainInput
              ? { domain: String(valueForPath(catalogValues, 'configuration.domain') ?? '').trim() }
              : {}),
          },
        };
    if (!ownerAdministrationDefault && managementModes.find((mode) => mode === managementMode)) {
      payload.management = {
        mode: managementMode,
        ...(managementMode === 'managed'
          ? {
              scope: selectedManagementScopes.filter((scope) => managementScopes.includes(scope)),
            }
          : {}),
      };
    }
    const visibleFields = [...visibleApplicationFields, ...visiblePublicationFields];
    for (const field of visibleFields) {
      const value = valueForPath(catalogValues, field.path);
      if (
        value === undefined ||
        value === '' ||
        (field.type === 'channel-list' && !Array.isArray(value))
      )
        continue;
      setPayloadPath(payload, field.path, value);
    }
    const selectedChannels = optionRecords(
      valueForPath(catalogValues, 'configuration.agent_bootstrap.channels'),
    );
    const allowedChannelSecrets = new Set(
      optionRecords(selectedApplication?.channels)
        .filter((channel) => selectedChannels.some((item) => item.id === channel.id))
        .flatMap((channel) => stringOptions(channel.required_secrets)),
    );
    const publishedSecretFields = visibleApplicationFields
      .filter((field) => field.path.startsWith('secrets.'))
      .map((field) => field.path.slice('secrets.'.length));
    const secretValues = objectValue(valueForPath(catalogValues, 'secrets')) ?? {};
    for (const key of new Set([...allowedChannelSecrets, ...publishedSecretFields])) {
      const secret = secretValues[key];
      if (typeof secret === 'string' && secret.length > 0)
        setPayloadPath(payload, `secrets.${key}`, secret);
    }
    if (valueForPath(catalogValues, 'configuration.agent_bootstrap.model.auth_mode') === 'api_key')
      setPayloadPath(
        payload,
        'configuration.agent_bootstrap.model.credentials_ref',
        'secret:provider_api_key',
      );
    return payload;
  }

  function idempotencyPayload(payload: Record<string, unknown>) {
    return installingOnExistingInstance
      ? { target_instance_id: existingInstanceId, request: payload }
      : payload;
  }

  function nextStep() {
    const current = steps.findIndex((item) => item.id === effectiveStep);
    if (!validity[effectiveStep]) return;
    const next = steps[current + 1];
    if (!next) return;
    if (next.id === 'review') {
      const payload = currentPayload();
      if (payload && connectionId)
        setIdempotencyKey(
          isKvm
            ? getInstanceCreateIdempotencyKey(connectionId, payload)
            : getServiceCreateIdempotencyKey(connectionId, idempotencyPayload(payload)),
        );
    }
    setStep(next.id);
  }

  function navigateToStep(id: StepId) {
    if (id === 'review') {
      const payload = currentPayload();
      if (payload && connectionId)
        setIdempotencyKey(
          isKvm
            ? getInstanceCreateIdempotencyKey(connectionId, payload)
            : getServiceCreateIdempotencyKey(connectionId, idempotencyPayload(payload)),
        );
    }
    setStep(id);
  }

  async function checkDomainAvailability() {
    if (!connectionId || !csrfToken) return;
    const currentSubdomain = String(
      valueForPath(catalogValues, 'publication.subdomain') ??
        (installingOnExistingInstance ? existingInstanceName : name),
    )
      .trim()
      .toLowerCase();
    if (!currentSubdomain) {
      setDomainCheckError('Escribe un subdominio antes de comprobar la disponibilidad.');
      return;
    }
    setDomainCheckBusy(true);
    setDomainCheckError(null);
    setDomainCheck(null);
    try {
      const result = await apiClient.domainAvailability(connectionId, currentSubdomain);
      setDomainCheck(result.item as unknown as Record<string, unknown>);
    } catch (cause) {
      setDomainCheckError(
        cause instanceof ApiError ? cause.message : 'No se pudo comprobar la disponibilidad.',
      );
    } finally {
      setDomainCheckBusy(false);
    }
  }

  async function submit() {
    if (
      effectiveStep !== 'review' ||
      !canDeploy ||
      !connectionId ||
      !csrfToken ||
      (!installingOnExistingInstance && (!selectedImage || !selectedPlan || !selectedProfile))
    )
      return;
    const payload = currentPayload();
    if (!payload) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    let generatedKey = '';
    try {
      let responseStatus: number;
      let remote: Record<string, unknown>;
      let trackingObject: Record<string, unknown> = {};
      let kind: TrackingRecord['kind'];
      generatedKey = isKvm
        ? getInstanceCreateIdempotencyKey(connectionId, payload)
        : getServiceCreateIdempotencyKey(connectionId, idempotencyPayload(payload));
      setIdempotencyKey(generatedKey);
      if (isKvm) {
        const response = await apiClient.provisionInstance(
          payload as InstanceProvisionRequest,
          csrfToken,
          generatedKey,
        );
        responseStatus = response.status;
        remote = objectValue(response.result) ?? {};
        trackingObject = objectValue(response.tracking) ?? {};
        kind = 'instance';
      } else if (installingOnExistingInstance && existingInstanceId) {
        const response = await apiClient.installApplicationOnInstance(
          connectionId,
          existingInstanceId,
          payload as ApplicationInstallInput,
          csrfToken,
          generatedKey,
        );
        responseStatus = response.status;
        remote = response.item;
        kind = 'service';
      } else {
        const response = await apiClient.createServiceInstance(
          connectionId,
          payload as ServiceCreateInput,
          csrfToken,
          generatedKey,
        );
        responseStatus = response.status;
        remote = objectValue(response.result) ?? {};
        trackingObject = objectValue(response.tracking) ?? {};
        kind = 'service';
      }
      const operationId =
        findRemoteIdentifier(trackingObject, ['operationId', 'operation_id']) ??
        findRemoteIdentifier(remote, ['operationId', 'operation_id']);
      const resourceId =
        kind === 'service'
          ? findRemoteIdentifier(remote, ['service_id', 'serviceId'])
          : (findRemoteIdentifier(trackingObject, ['instanceId', 'instance_id']) ??
            findRemoteIdentifier(remote, ['instance_id', 'instanceId']));
      const nextTracking: TrackingRecord = {
        connectionId,
        productId,
        productName: remoteText(selectedProduct, ['display_name', 'label', 'application_id']),
        name: installingOnExistingInstance ? existingInstanceName : name,
        kind,
        operationId,
        resourceId,
        idempotencyKey: generatedKey || null,
        acceptedAt: new Date().toISOString(),
        ...(existingInstanceId
          ? {
              targetInstanceId: existingInstanceId,
              replacementId,
              originalAddress: assignedInstanceAddress(
                existingInstanceItem,
                existingNetwork.isError ? undefined : existingNetwork.data?.item,
              ),
            }
          : {}),
      };
      setTracking(nextTracking);
      setStep('review');
      if (generatedKey) {
        if (isKvm) clearInstanceCreateIdempotencyKey(generatedKey);
        else clearServiceCreateIdempotencyKey(generatedKey);
      }
      setNotice(`Solicitud aceptada (HTTP ${responseStatus}). Abajo verás su avance.`);
      setRootPassword('');
      setSshKey('');
      setCatalogValues({});
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['instances', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['operations', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['events', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['provisioning', connectionId] }),
        queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] }),
        queryClient.invalidateQueries({
          queryKey: ['service-instances-by-instance', connectionId],
        }),
        queryClient.invalidateQueries({ queryKey: ['service-workers', connectionId] }),
      ]);
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? `${cause.code}: ${cause.message}`
          : 'No se pudo enviar la solicitud.',
      );
      // A service intent key is retained only for an uncertain response and never includes secrets.
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
        if (generatedKey) {
          if (isKvm) clearInstanceCreateIdempotencyKey(generatedKey);
          else clearServiceCreateIdempotencyKey(generatedKey);
        }
        setIdempotencyKey('');
      }
    } finally {
      // La contraseña y los secretos se descartan; la clave pública SSH permite reintentar.
      setRootPassword('');
      setCatalogValues((current) => withoutSecretInputs(current));
      setBusy(false);
    }
  }

  function resumeOperation(value: string) {
    const id = value.trim();
    if (!id || !tracking || !connectionId) return;
    const next = { ...tracking, connectionId, operationId: id };
    setTracking(next);
    void queryClient.invalidateQueries({ queryKey: ['operation', connectionId, id] });
  }

  function newDeployment() {
    if (tracking) {
      setTrackingHistory(clearActiveTracking(tracking.connectionId));
      setTracking(null);
    }
    setProductId(initialSelection);
    setManagementMode('');
    setSelectedManagementScopes([]);
    setName('');
    setPlanId('');
    setImageId('');
    setNetworkProfile('');
    setCatalogValues({});
    setRootPassword('');
    setSshKey('');
    setIdempotencyKey('');
    setStep('product');
    initializedCatalogFor.current = '';
  }

  const selectedDomain = useMemo(() => {
    const mode = valueForPath(catalogValues, 'publication.mode');
    if (mode === 'external') return String(valueForPath(catalogValues, 'publication.domain') ?? '');
    if (mode === 'managed_custom') {
      const useName = valueForPath(catalogValues, 'publication.use_instance_name') === true;
      const subdomain = useName
        ? installingOnExistingInstance
          ? existingInstanceName
          : name
        : String(valueForPath(catalogValues, 'publication.subdomain') ?? '');
      return subdomain ? `${subdomain}.cyberfuel.org` : '';
    }
    if (needsDomainInput) return String(valueForPath(catalogValues, 'configuration.domain') ?? '');
    return '';
  }, [catalogValues, name, needsDomainInput, installingOnExistingInstance, existingInstanceName]);
  const selectedAuth = String(
    valueForPath(catalogValues, 'configuration.agent_bootstrap.model.auth_mode') ?? '',
  );
  const summaryValid = Boolean(validity.review);
  const filteredProfileLabel = remoteText(selectedProfile, ['label', 'profile_id'], 'Not selected');
  const selectedImageName = remoteText(selectedImage, ['tag', 'image_id'], 'Not selected');
  const selectedPlanName = remoteText(selectedPlan, ['plan_id'], 'Not selected');
  const appProvisioningStatus = serviceProgressQuery.isError
    ? undefined
    : serviceProgressQuery.data?.item;
  const visibleTracking = tracking?.connectionId === connectionId ? tracking : null;

  if (!authenticated && !session.isPending)
    return (
      <PageFrame
        eyebrow=""
        title="Provisioning Studio"
        description="Configure resources through the active Conexión."
      >
        <LoginRequired />
      </PageFrame>
    );

  if (visibleTracking)
    return (
      <PageFrame
        eyebrow=""
        title="Deployment"
        description="Sigue el estado de la operación o de la aplicación."
      >
        {notice ? (
          <p className="form-success" role="status">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <ProvisioningExperience
          tracking={visibleTracking}
          operation={operationQuery.data}
          serviceProgress={appProvisioningStatus}
          isServiceProgressPending={serviceProgressQuery.isPending}
          identityConfirmed={identityConfirmed}
          addressMatch={addressMatch}
          onResume={resumeOperation}
          onRefresh={() => {
            if (visibleTracking.kind === 'service' && visibleTracking.resourceId)
              void serviceProgressQuery.refetch();
            else if (visibleTracking.operationId) void operationQuery.refetch();
          }}
          onNew={newDeployment}
        />
        <TrackedDeployments
          records={trackingHistory}
          current={visibleTracking}
          onOpen={setTracking}
        />
      </PageFrame>
    );

  const selectedProductDocumentation = productDocumentation(selectedProduct);
  const imageCategoryMatches = category === 'Operating Systems';
  const eligibleOsImages = osProducts.filter((image) => {
    if (!search.trim()) return true;
    return [
      image.image_id,
      image.tag,
      image.distribution,
      image.operating_system,
      image.version,
    ].some((value) =>
      String(value ?? '')
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  });
  const catalogLoading = Boolean(
    connectionId &&
    (applications.isPending ||
      (!installingOnExistingInstance && (plans.isPending || images.isPending))),
  );
  const catalogError =
    applications.isError ||
    (!installingOnExistingInstance && (plans.isError || images.isError || profiles.isError));
  const progressHistory = provisioningHistory.data?.items ?? [];

  return (
    <PageFrame
      eyebrow=""
      title={
        installingOnExistingInstance
          ? 'Instalar aplicación en VPS existente'
          : source === 'marketplace'
            ? 'Marketplace'
            : 'Crear VPS'
      }
      description={
        installingOnExistingInstance
          ? `Selecciona una aplicación para ${existingInstanceName}. La compatibilidad y los permisos se confirman al instalar.`
          : 'Elige un producto y configúralo.'
      }
    >
      <details
        className="portal-wizard-source"
        hidden={connectionReady && connections.filter((item) => item.active).length === 1}
        open={connections.filter((item) => item.active).length > 1}
      >
        <summary>{connection ? 'Conexión · ' + connection.name : 'Seleccionar conexión'}</summary>
        <div className="wizard-connection-strip">
          <label>
            Conexión
            <select
              value={connectionId ?? ''}
              onChange={(event) => onConnectionChange(event.target.value)}
            >
              <option value="">Selecciona una conexión</option>
              {connections
                .filter((item) => item.active)
                .map((item) => (
                  <option value={item.id} key={item.id}>
                    {item.name}
                  </option>
                ))}
            </select>
          </label>
          {connection ? (
            <span
              className={[
                'wizard-connection-status',
                connectionReady && isDevConnection ? 'connection-dev-ready' : '',
              ].join(' ')}
            >
              <span />
              {connectionReady ? 'Conectada' : 'Sin conexión activa'}
            </span>
          ) : null}
        </div>
      </details>
      {connection && (!isDevConnection || !connectionReady) ? (
        <EvidenceState
          title={
            !isDevConnection
              ? 'Esta conexión no admite cambios'
              : 'La conexión todavía no está lista'
          }
          reason={
            !isDevConnection
              ? 'Los cambios no están habilitados para esta conexión.'
              : !connection?.active || connection.mode !== 'LIVE'
                ? 'Activa la conexión en Conexiones después de validarla.'
                : !connection.scopeConfirmed
                  ? 'Un administrador debe confirmar el alcance en Conexiones.'
                  : 'Vuelve a validar la conexión en Conexiones.'
          }
          tone="warning"
        />
      ) : null}
      {!isAdmin ? (
        <EvidenceState
          title="Necesitas permiso de administrador"
          reason="Tu cuenta puede consultar el catálogo, pero no crear recursos."
        />
      ) : null}
      {catalogError ? (
        <EvidenceState
          title="El catálogo está incompleto"
          reason="No se pudo cargar el catálogo."
          tone="error"
        />
      ) : null}
      {catalogLoading ? (
        <div className="wizard-catalog-loading" role="status">
          Cargando el catálogo…
        </div>
      ) : null}
      <div
        className={[
          'provisioning-wizard-layout',
          source !== 'instances' && source !== 'provisioning' && effectiveStep === 'product'
            ? 'portal-catalog'
            : '',
          presentation === 'technical' ? 'wizard-technical-mode' : '',
        ].join(' ')}
      >
        <WizardStepper
          steps={steps}
          current={effectiveStep}
          validity={validity}
          onSelect={navigateToStep}
        />
        <form className="provisioning-wizard-main" onSubmit={(event) => event.preventDefault()}>
          <div className="wizard-stage-heading">
            <span className="eyebrow">
              Paso {Math.max(1, activeStepIndex + 1)} / {steps.length}
            </span>
            <h2>{currentStep.title}</h2>
            <p>{currentStep.subtitle}</p>
          </div>
          {effectiveStep === 'product' ? (
            <section className="wizard-stage-content" data-testid="wizard-product-stage">
              {installingOnExistingInstance ? (
                <div className="stage-context-card">
                  <Server size={20} aria-hidden="true" />
                  <span>
                    <strong>{existingInstanceName}</strong>
                    <small>VPS existente · La aplicación se instala sin crear otro servidor.</small>
                  </span>
                </div>
              ) : null}
              {installingOnExistingInstance && !applicationInstallPublished ? (
                <EvidenceState
                  title="Instalación en VPS existente no disponible"
                  reason="Esta conexión no permite instalar aplicaciones en un VPS existente."
                  tone="warning"
                />
              ) : null}
              {installingOnExistingInstance && !existingInstallEligible ? (
                <EvidenceState
                  title="No se pudo comprobar el VPS seleccionado"
                  reason="El VPS debe estar listo y sin aplicaciones asociadas."
                  tone="error"
                />
              ) : null}
              <div className="market-search-row">
                <label className="market-search">
                  <span className="sr-only">Buscar en el catálogo</span>
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Buscar productos, agentes o imágenes…"
                  />
                </label>
              </div>
              <ProductCategoryFilter
                value={category}
                onChange={setCategory}
                // Solo las categorías con algo que aprovisionar desde esta sección.
                categories={catalogCategories.filter((option) =>
                  option === 'All products'
                    ? true
                    : option === 'Operating Systems'
                      ? productAllowed(source, 'kvm')
                      : products.some((item) => productCategory(item) === option),
                )}
              />
              {imageCategoryMatches ? (
                <div className="market-operating-system-grid">
                  {eligibleOsImages.map((image, index) => {
                    const imageId = String(image.image_id ?? '');
                    const label = remoteText(image, ['tag', 'image_id']);
                    const distribution = remoteText(
                      image,
                      ['distribution', 'operating_system'],
                      'Operating system',
                    );
                    const logoKey = distribution.toLowerCase().replace(/[^a-z0-9]+/g, '');
                    const logo = ['ubuntu', 'debian', 'almalinux', 'rockylinux'].find((key) =>
                      logoKey.startsWith(key),
                    );
                    return (
                      <button
                        className="market-os-card"
                        type="button"
                        key={imageId || index}
                        onClick={() => chooseProduct('kvm', imageId)}
                      >
                        <span className="market-os-logo">
                          {logo ? (
                            <img src={`/branding/products/${logo}.svg`} alt="" />
                          ) : (
                            <span>{distribution.slice(0, 2).toUpperCase()}</span>
                          )}
                        </span>
                        <span>
                          <strong>{label}</strong>
                          <small>
                            {distribution} · {remoteText(image, ['version'], 'Versión sin indicar')}
                          </small>
                        </span>
                        <span className="market-card-action">
                          Configurar imagen <ArrowRight size={13} />
                        </span>
                      </button>
                    );
                  })}
                  {!eligibleOsImages.length ? (
                    <p className="market-empty-state">
                      No hay imágenes que coincidan con la búsqueda.
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="market-product-grid" data-testid="product-catalog">
                  {filteredProducts.map((item) => {
                    const id = String(item.application_id ?? '');
                    const isKvmItem = id === 'kvm';
                    const itemImageIds = isKvmItem
                      ? (images.data?.items ?? []).map((image) => String(image.image_id ?? ''))
                      : applicationProvisioningImages(item);
                    const itemImages = (images.data?.items ?? []).filter(
                      (image) =>
                        itemImageIds.includes(String(image.image_id ?? '')) &&
                        image.enabled !== false &&
                        image.authorized !== false,
                    );
                    const supported = isKvmItem
                      ? !installingOnExistingInstance &&
                        Boolean(plans.data && images.data && itemImages.length > 0)
                      : isProvisionableApplicationId(id) &&
                        item.enabled === true &&
                        (installingOnExistingInstance
                          ? itemImageIds.includes(String(existingInstanceItem?.image_id ?? '')) &&
                            existingInstallEligible
                          : itemImages.length > 0);
                    const reason =
                      item.enabled === false ? 'No disponible' : 'No disponible todavía';
                    return (
                      <ProductCard
                        key={id}
                        product={item}
                        selected={productId === id}
                        supported={supported}
                        reason={reason}
                        onSelect={() => {
                          if (supported) chooseProduct(id);
                          else chooseProduct(id, '', 'product');
                        }}
                      />
                    );
                  })}
                  {!filteredProducts.length ? (
                    <p className="market-empty-state">Ningún producto coincide con la búsqueda.</p>
                  ) : null}
                </div>
              )}
              {selectedProduct ? (
                <div className="selected-product-note">
                  <ProductLogo
                    productId={productId}
                    label={remoteText(selectedProduct, ['display_name', 'application_id'])}
                  />
                  <span>
                    <strong>
                      {remoteText(selectedProduct, ['display_name', 'application_id'])}
                    </strong>
                    <small>
                      {supportedProduct
                        ? 'Disponible para crear.'
                        : 'Este producto todavía no se puede crear desde el portal.'}
                    </small>
                  </span>
                  {selectedProductDocumentation ? (
                    <a
                      href={selectedProductDocumentation}
                      target="_blank"
                      rel="noreferrer"
                      aria-label="Product documentation"
                    >
                      <ExternalLink size={15} />
                    </a>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
          {effectiveStep === 'plan' ? (
            <section className="wizard-stage-content" data-testid="wizard-plan-stage">
              <div className="stage-context-card">
                <ProductLogo
                  productId={productId}
                  label={remoteText(selectedProduct, ['display_name', 'application_id'])}
                />
                <span>
                  <strong>{remoteText(selectedProduct, ['display_name', 'application_id'])}</strong>
                  <small>Plans shown here are published by the active Conexión.</small>
                </span>
              </div>
              <PlanSelector
                plans={availablePlans}
                value={planId}
                onChange={(id) => {
                  setPlanId(id);
                  if (!availableImages.some((image) => String(image.image_id) === imageId))
                    setImageId('');
                }}
              />
            </section>
          ) : null}
          {effectiveStep === 'image' ? (
            <section className="wizard-stage-content" data-testid="wizard-image-stage">
              <div className="stage-context-card">
                <span className="context-initials">OS</span>
                <span>
                  <strong>{selectedPlanName}</strong>
                  <small>Solo se muestran las imágenes compatibles con este producto y plan.</small>
                </span>
              </div>
              <ImageSelector images={availableImages} value={imageId} onChange={setImageId} />
            </section>
          ) : null}
          {effectiveStep === 'infrastructure' ? (
            <section className="wizard-stage-content" data-testid="wizard-infrastructure-stage">
              <div className="infrastructure-fields-grid">
                <label className="wizard-field field-span-two">
                  Nombre del servidor
                  <input
                    value={name}
                    onChange={(event) => setName(event.target.value.toLowerCase())}
                    placeholder="my-service"
                    maxLength={63}
                    pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
                    required
                  />
                  <small>Minúsculas, números y guiones.</small>
                </label>
                <div className="wizard-readonly-field">
                  <span>Ambiente</span>
                  <strong>Laboratorio</strong>
                  <small>Según la conexión seleccionada.</small>
                </div>
                <label className="wizard-field">
                  Perfil de red
                  <select
                    value={networkProfile}
                    onChange={(event) => setNetworkProfile(event.target.value)}
                    required
                  >
                    <option value="">Elige un perfil</option>
                    {availableProfiles.map((profile) => (
                      <option key={String(profile.profile_id)} value={String(profile.profile_id)}>
                        {remoteText(profile, ['label', 'profile_id'])}
                      </option>
                    ))}
                  </select>
                  <small>Solo se muestran los perfiles disponibles para este producto.</small>
                </label>
                <fieldset className="wizard-access-field field-span-two">
                  <legend>Acceso inicial</legend>
                  <p>
                    Escribe una contraseña root o una clave pública SSH. Se borran del formulario al
                    enviar.
                  </p>
                  <div className="infrastructure-fields-grid">
                    <label className="wizard-field">
                      Contraseña root
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={rootPassword}
                        onChange={(event) => setRootPassword(event.target.value)}
                      />
                      <small>No se guarda en el navegador ni en el historial.</small>
                    </label>
                    <label className="wizard-field">
                      Clave pública SSH
                      <textarea
                        rows={3}
                        value={sshKey}
                        onChange={(event) => setSshKey(event.target.value)}
                        placeholder="ssh-ed25519 AAAA…"
                      />
                      <small>Clave pública en formato OpenSSH.</small>
                    </label>
                  </div>
                  {!accessValid ? (
                    <span className="wizard-inline-warning">
                      <KeyRound size={13} /> Indica al menos una forma de acceso.
                    </span>
                  ) : null}
                </fieldset>
                {isKvm ? (
                  <details className="wizard-advanced-settings field-span-two">
                    <summary>Opciones avanzadas</summary>
                    <label className="setting-toggle">
                      <input
                        type="checkbox"
                        checked={startOnCreate}
                        onChange={(event) => setStartOnCreate(event.target.checked)}
                      />
                      <span>
                        <strong>Encender al terminar</strong>
                        <small>Se aplica al crear el servidor.</small>
                      </span>
                    </label>
                  </details>
                ) : null}
              </div>
            </section>
          ) : null}
          {effectiveStep === 'application' && selectedApplication ? (
            <section className="wizard-stage-content" data-testid="wizard-application-stage">
              <div className="stage-context-card">
                <ProductLogo
                  productId={productId}
                  label={remoteText(selectedApplication, ['display_name', 'application_id'])}
                />
                <span>
                  <strong>
                    {remoteText(selectedApplication, ['display_name', 'application_id'])}
                  </strong>
                  <small>Completa la configuración del producto.</small>
                </span>
              </div>
              <PublishedFieldGroup
                title="Configuración de la aplicación"
                fields={visibleApplicationFields}
                application={selectedApplication}
                values={catalogValues}
                modelOptions={modelOptions}
                onValue={(path, value) =>
                  setCatalogValues((current) => writePath(current, path, value))
                }
              />
              {selectedApplication.documentation_url || selectedApplication.docs_url ? (
                <a
                  href={productDocumentation(selectedApplication) ?? undefined}
                  target="_blank"
                  rel="noreferrer"
                  className="documentation-link"
                >
                  <ExternalLink size={14} /> Product documentation
                </a>
              ) : null}
            </section>
          ) : null}
          {effectiveStep === 'agent' && selectedApplication ? (
            <section className="wizard-stage-content" data-testid="wizard-agent-stage">
              <div className="agent-configuration-intro">
                <span className="agent-intro-icon">
                  <Sparkles size={20} />
                </span>
                <span>
                  <strong>Conecta el agente con tu proveedor de IA</strong>
                  <small>Proveedores, modelos y canales disponibles para este agente.</small>
                </span>
              </div>
              {applicationFields.length ? (
                <PublishedFieldGroup
                  title="Configuración del agente"
                  fields={applicationFields.filter((field) => {
                    if (field.path === modelPath) return false;
                    const conditions = objectValue(field.visible_if);
                    return !(
                      field.path.startsWith('secrets.') &&
                      Object.keys(conditions ?? {}).some((path) => path.endsWith('channels[].id'))
                    );
                  })}
                  application={selectedApplication}
                  values={catalogValues}
                  modelOptions={modelOptions}
                  onValue={updateAgentField}
                />
              ) : (
                <EvidenceState
                  title="Este agente no requiere configuración"
                  reason="Este producto todavía no está disponible."
                  tone="warning"
                />
              )}
              {requiresAgentModel && !connectLater && canConnectLater && (
                <p className="agent-connect-later">
                  ¿No quieres indicar un proveedor ni una clave ahora?{' '}
                  <button
                    type="button"
                    className="button button-secondary"
                    onClick={() => updateAgentField(modePath, 'later')}
                  >
                    Lo haré después
                  </button>
                </p>
              )}
              {requiresAgentModel && !connectLater && (
                <AgentModelPicker
                  key={productId + ':' + providerId + ':' + agentMode}
                  models={modelOptions}
                  recommended={
                    modelLookup.data?.verified ? modelLookup.data.recommended : recommendations
                  }
                  value={selectedModel}
                  onChange={(value) => updateAgentField(modelPath, value)}
                  lookup={modelLookup}
                  byok={byok}
                />
              )}
              {selectedAuth ? (
                <div className="agent-auth-guidance">
                  <LockKeyhole size={16} />
                  <span>
                    <strong>
                      {selectedAuth === 'later'
                        ? 'Podrás conectar tu proveedor de IA cuando quieras'
                        : /oauth|subscription/i.test(selectedAuth)
                          ? 'Conectarás tu cuenta después del despliegue'
                          : /api[_-]?key|byok/i.test(selectedAuth)
                            ? 'La clave se valida antes de desplegar'
                            : 'Modalidad de acceso seleccionada'}
                    </strong>
                    <small>
                      Las recomendaciones y los modelos verificados de tu cuenta se identifican por
                      separado.
                    </small>
                  </span>
                </div>
              ) : null}
            </section>
          ) : null}
          {effectiveStep === 'domain' && selectedApplication ? (
            <section className="wizard-stage-content" data-testid="wizard-domain-stage">
              <div className="domain-stage-intro">
                <Globe2 size={19} />
                <span>
                  <strong>Dominio y publicación</strong>
                  <small>Elige cómo se accederá a la aplicación.</small>
                </span>
              </div>
              {availableModes.length ? (
                <fieldset className="domain-access-modes">
                  <legend>Modo de acceso</legend>
                  <div className="schema-choice-grid">
                    {availableModes.map((mode) => (
                      <button
                        type="button"
                        key={mode}
                        className={[
                          'schema-choice-card',
                          selectedAccessMode === mode ? 'schema-choice-selected' : '',
                        ].join(' ')}
                        aria-pressed={selectedAccessMode === mode}
                        onClick={() => setAccessMode(mode)}
                      >
                        <span className="schema-choice-check">
                          {selectedAccessMode === mode ? <Check size={15} /> : null}
                        </span>
                        <strong>{mode === 'ip' ? 'Dirección IP' : 'Dominio'}</strong>
                        <small>
                          {mode === 'ip'
                            ? 'Usa la dirección IP del servidor.'
                            : 'Usa enrutamiento por dominio cuando esté disponible.'}
                        </small>
                      </button>
                    ))}
                  </div>
                </fieldset>
              ) : null}
              {domainModeOptions.length ? (
                <fieldset className="domain-mode-selector">
                  <legend>Publication method</legend>
                  <div className="domain-mode-grid">
                    {domainModeOptions
                      .filter((option) => option.id === 'managed_auto')
                      .map((option) => (
                        <button
                          type="button"
                          key="managed-auto"
                          className={[
                            'domain-mode-card',
                            valueForPath(catalogValues, 'publication.mode') === option.id
                              ? 'domain-mode-selected'
                              : '',
                          ].join(' ')}
                          aria-pressed={
                            valueForPath(catalogValues, 'publication.mode') === option.id
                          }
                          onClick={() =>
                            setCatalogValues((current) =>
                              writePath(
                                writePath(current, 'publication.mode', option.id),
                                'publication.use_instance_name',
                                false,
                              ),
                            )
                          }
                        >
                          <Globe2 size={18} />
                          <strong>Automatic subdomain</strong>
                          <small>
                            {option.detail || 'Se asigna un dominio después del despliegue.'}
                          </small>
                        </button>
                      ))}
                    {domainModeOptions
                      .filter((option) => option.id === 'managed_custom')
                      .map((option) => (
                        <div className="domain-mode-option-group" key="managed-custom-options">
                          <button
                            type="button"
                            className={[
                              'domain-mode-card',
                              valueForPath(catalogValues, 'publication.mode') === option.id &&
                              valueForPath(catalogValues, 'publication.use_instance_name') !== true
                                ? 'domain-mode-selected'
                                : '',
                            ].join(' ')}
                            aria-pressed={
                              valueForPath(catalogValues, 'publication.mode') === option.id &&
                              valueForPath(catalogValues, 'publication.use_instance_name') !== true
                            }
                            onClick={() =>
                              setCatalogValues((current) =>
                                writePath(
                                  writePath(current, 'publication.mode', option.id),
                                  'publication.use_instance_name',
                                  false,
                                ),
                              )
                            }
                          >
                            <Globe2 size={18} />
                            <strong>Custom Cyberfuel subdomain</strong>
                            <small>Elige un subdominio de cyberfuel.org.</small>
                          </button>
                          {supportsInstanceNameMode ? (
                            <button
                              type="button"
                              className={[
                                'domain-mode-card',
                                valueForPath(catalogValues, 'publication.mode') === option.id &&
                                valueForPath(catalogValues, 'publication.use_instance_name') ===
                                  true
                                  ? 'domain-mode-selected'
                                  : '',
                              ].join(' ')}
                              aria-pressed={
                                valueForPath(catalogValues, 'publication.mode') === option.id &&
                                valueForPath(catalogValues, 'publication.use_instance_name') ===
                                  true
                              }
                              onClick={() =>
                                setCatalogValues((current) =>
                                  writePath(
                                    writePath(current, 'publication.mode', option.id),
                                    'publication.use_instance_name',
                                    true,
                                  ),
                                )
                              }
                            >
                              <Cloud size={18} />
                              <strong>Use instance name</strong>
                              <small>Publica el nombre como subdominio.</small>
                            </button>
                          ) : null}
                        </div>
                      ))}
                    {domainModeOptions
                      .filter((option) => option.id === 'external')
                      .map((option) => (
                        <button
                          type="button"
                          key="external-domain"
                          className={[
                            'domain-mode-card',
                            valueForPath(catalogValues, 'publication.mode') === option.id
                              ? 'domain-mode-selected'
                              : '',
                          ].join(' ')}
                          aria-pressed={
                            valueForPath(catalogValues, 'publication.mode') === option.id
                          }
                          onClick={() =>
                            setCatalogValues((current) =>
                              writePath(
                                writePath(current, 'publication.mode', option.id),
                                'publication.use_instance_name',
                                false,
                              ),
                            )
                          }
                        >
                          <ExternalLink size={18} />
                          <strong>Usar mi propio dominio</strong>
                          <small>
                            {option.detail ||
                              'Conecta un dominio externo con las instrucciones DNS que recibirás.'}
                          </small>
                        </button>
                      ))}
                  </div>
                </fieldset>
              ) : null}
              {visiblePublicationFields.length ? (
                <PublishedFieldGroup
                  title="Opciones de dominio"
                  fields={visiblePublicationFields.filter(
                    (field) =>
                      !['publication.mode', 'publication.use_instance_name'].includes(field.path),
                  )}
                  application={selectedApplication}
                  values={catalogValues}
                  modelOptions={modelOptions}
                  onValue={(path, value) =>
                    setCatalogValues((current) => writePath(current, path, value))
                  }
                />
              ) : null}
              {needsDomainInput ? (
                <label className="wizard-field field-span-two">
                  Dominio completo
                  <input
                    value={String(valueForPath(catalogValues, 'configuration.domain') ?? '')}
                    onChange={(event) =>
                      setCatalogValues((current) =>
                        writePath(
                          current,
                          'configuration.domain',
                          event.target.value.toLowerCase(),
                        ),
                      )
                    }
                    placeholder="service.example.org"
                    required
                  />
                </label>
              ) : null}
              {selectedDomain ? (
                <div className="domain-preview">
                  <span className="eyebrow">DOMINIO</span>
                  <strong>{selectedDomain}</strong>
                  <small>
                    {String(valueForPath(catalogValues, 'publication.mode') ?? '') ===
                    'managed_auto'
                      ? 'Recibirás el dominio asignado después del despliegue.'
                      : 'El DNS y el certificado quedan pendientes hasta que se confirmen.'}
                  </small>
                </div>
              ) : null}
              {String(valueForPath(catalogValues, 'publication.mode') ?? '') === 'managed_custom' ||
              needsDomainInput ? (
                <div className="domain-availability-check">
                  <button
                    className="button button-secondary button-small"
                    type="button"
                    onClick={checkDomainAvailability}
                    disabled={domainCheckBusy}
                  >
                    <RefreshCw size={13} />
                    {domainCheckBusy ? 'Comprobando…' : 'Check subdomain availability'}
                  </button>
                  {domainCheck ? (
                    <span className="domain-check-result" role="status">
                      {remoteText(domainCheck, ['fqdn', 'domain'])}:{' '}
                      {domainCheck.available === true
                        ? 'available'
                        : domainCheck.available === false
                          ? 'unavailable'
                          : 'unknown'}
                      {domainCheck.provisional === true ? ' · provisional, sin reservar' : ''}
                    </span>
                  ) : null}
                  {domainCheckError ? (
                    <span className="form-error" role="alert">
                      {domainCheckError}
                    </span>
                  ) : null}
                </div>
              ) : null}
            </section>
          ) : null}
          {effectiveStep === 'review' ? (
            <section className="wizard-stage-content" data-testid="wizard-review-stage">
              <div className="review-confirmation-card">
                <span className="review-confirmation-icon">
                  <ShieldCheck size={22} />
                </span>
                <span>
                  <strong>
                    {installingOnExistingInstance
                      ? 'Confirmar instalación en VPS existente'
                      : 'Revisa el aprovisionamiento'}
                  </strong>
                  <small>
                    {installingOnExistingInstance
                      ? 'Se instala solo la aplicación en el VPS seleccionado; no se crea otro.'
                      : 'La disponibilidad y el resultado se confirman al enviar la solicitud.'}
                  </small>
                </span>
              </div>
              <div className="review-facts-grid">
                <SummaryRow
                  label="Producto"
                  value={remoteText(selectedProduct, ['display_name', 'application_id'])}
                />
                <SummaryRow
                  label={installingOnExistingInstance ? 'VPS existente' : 'Nombre del VPS'}
                  value={installingOnExistingInstance ? existingInstanceName : name || 'Not set'}
                />
                {!installingOnExistingInstance ? (
                  <>
                    <SummaryRow label="Plan" value={selectedPlanName} />
                    <SummaryRow label="Sistema operativo" value={selectedImageName} />
                    <SummaryRow label="Red" value={filteredProfileLabel} />
                  </>
                ) : null}
                <SummaryRow label="Dominio" value={selectedDomain || 'No solicitado'} />
                {selectedAuth ? (
                  <SummaryRow
                    label="Autenticación del agente"
                    value={authModeLabel(selectedAuth)}
                  />
                ) : null}
                <SummaryRow
                  label="Ambiente"
                  value={installingOnExistingInstance ? 'Publicado con el VPS' : 'Laboratorio'}
                />
              </div>
              <CredentialPlanSummary
                application={selectedApplication}
                fields={selectedApplication ? visibleApplicationFields : []}
                values={catalogValues}
                existingInstance={installingOnExistingInstance}
                isApplication={!isKvm}
                rootPasswordProvided={Boolean(rootPassword)}
                sshKeyProvided={Boolean(sshKey.trim())}
              />
              {!isKvm && ownerAdministrationDefault && (
                <EvidenceState
                  title="Administración desde el portal"
                  reason="La administración del producto queda activada. Verás las acciones disponibles al abrirlo."
                />
              )}
              {!isKvm && !ownerAdministrationDefault && managementModes.length === 0 && (
                <EvidenceState
                  title="Modalidad de administración sin confirmar"
                  reason="La administración posterior de Docker, variables y registros depende del producto."
                  tone="warning"
                />
              )}
              {!isKvm && !ownerAdministrationDefault && managementModes.length > 0 && (
                <label className="resource-selector">
                  Modalidad de administración
                  <select
                    value={managementModes.find((mode) => mode === managementMode) ?? ''}
                    onChange={(event) => {
                      const mode = event.target.value;
                      setManagementMode(mode);
                      setSelectedManagementScopes(mode === 'managed' ? managementScopes : []);
                      setIdempotencyKey('');
                    }}
                  >
                    <option value="">Selecciona la modalidad de administración</option>
                    {managementModes.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode === 'managed'
                          ? 'Administrada por Cyberfuel'
                          : 'Administrada por el propietario'}
                      </option>
                    ))}
                  </select>
                  <small>
                    {managementMode === 'managed'
                      ? 'Cyberfuel solo podrá hacer lo que confirmes aquí.'
                      : managementMode === 'self_managed'
                        ? 'Tú administras la aplicación. No podremos gestionar Docker, variables, secretos ni registros dentro del servidor. No se puede volver a la administración por Cyberfuel.'
                        : 'Elige quién administrará la aplicación antes de desplegarla.'}
                  </small>
                </label>
              )}
              {!isKvm &&
                !ownerAdministrationDefault &&
                managementMode === 'managed' &&
                managementScopes.length > 0 && (
                  <fieldset
                    className="management-scope-picker"
                    data-testid="management-scope-picker"
                  >
                    <legend>Permisos para Cyberfuel</legend>
                    <p>Selecciona lo que autorizas para esta aplicación.</p>
                    <div className="management-scope-grid">
                      {managementScopes.map((scope) => {
                        const presentation = managementScopeLabels[scope];
                        const checked = selectedManagementScopes.includes(scope);
                        return (
                          <label key={scope} className="management-scope-option">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(event) => {
                                setSelectedManagementScopes((current) =>
                                  event.target.checked
                                    ? [...new Set([...current, scope])]
                                    : current.filter((value) => value !== scope),
                                );
                                setIdempotencyKey('');
                              }}
                            />
                            <span>
                              <strong>{presentation?.label ?? scope.replaceAll('-', ' ')}</strong>
                              <small>{presentation?.description ?? 'Permiso disponible.'}</small>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                    {selectedManagementScopes.filter((scope) => managementScopes.includes(scope))
                      .length === 0 && (
                      <p className="form-error" role="alert">
                        Selecciona al menos un permiso.
                      </p>
                    )}
                  </fieldset>
                )}
              {!isKvm &&
                !ownerAdministrationDefault &&
                managementMode === 'managed' &&
                managementScopes.length === 0 && (
                  <p className="form-warning" role="status">
                    No hay permisos de administración disponibles. Puedes administrarla tú.
                  </p>
                )}
              {error ? (
                <p className="form-error" role="alert">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p className="form-success" role="status">
                  {notice}
                </p>
              ) : null}
              {!isAdmin ? (
                <EvidenceState
                  title="Read-only role"
                  reason="Necesitas ser Administrador para esta operación."
                />
              ) : null}
              {connection && !isDevConnection ? (
                <EvidenceState
                  title="Production deployment blocked"
                  reason="La creación no está habilitada para esta conexión."
                  tone="warning"
                />
              ) : null}
            </section>
          ) : null}
          {error && effectiveStep !== 'review' ? (
            <p className="form-error wizard-form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="wizard-navigation-actions">
            <button
              className="button button-secondary"
              type="button"
              onClick={() => {
                const index = steps.findIndex((item) => item.id === effectiveStep);
                if (index > 0) setStep(steps[index - 1]?.id ?? 'product');
              }}
              disabled={activeStepIndex <= 0 || busy}
            >
              <ArrowLeft size={14} /> Atrás
            </button>
            <span>
              {selectedProduct
                ? `${remoteText(selectedProduct, ['display_name', 'application_id'])} · ${steps.length - activeStepIndex - 1} pasos restantes`
                : 'Empieza eligiendo un producto del catálogo'}
            </span>
            {effectiveStep === 'review' ? (
              <button
                className="button button-primary wizard-deploy-button"
                type="button"
                disabled={!canDeploy || busy}
                data-testid="deploy-button"
                onClick={() => void submit()}
              >
                {busy ? 'Enviando…' : isKvm ? 'Crear servidor' : 'Crear servicio'}{' '}
                <ArrowRight size={15} />
              </button>
            ) : (
              <button
                className="button button-primary"
                type="button"
                disabled={!validity[effectiveStep] || busy}
                onClick={nextStep}
              >
                Continuar <ArrowRight size={15} />
              </button>
            )}
          </div>
        </form>
        <DeploymentSummary
          product={selectedProduct}
          plan={selectedPlan}
          image={selectedImage}
          network={selectedProfile}
          name={name}
          domain={selectedDomain}
          auth={selectedAuth}
          connection={connection}
          valid={summaryValid}
        />
      </div>
      <details className="provisioning-history">
        <summary>
          <Activity size={14} /> Solicitudes recientes ({progressHistory.length})
        </summary>
        <div className="provisioning-history-list">
          {progressHistory.slice(0, 5).map((item) => (
            <div className="provisioning-history-item" key={item.id}>
              <span>
                <strong>{item.requestedName ?? 'Solicitud de servidor'}</strong>
                <small>
                  {item.instanceId ?? 'Recurso pendiente'} ·{' '}
                  {item.operationId ?? 'ID de operación pendiente'}
                </small>
              </span>
              <span className={`operation-state-pill state-${statusTone(item.status)}`}>
                {statusText(item.remoteStatus ?? item.status)}
              </span>
            </div>
          ))}
          {!progressHistory.length ? (
            <p className="muted-copy">Todavía no hay solicitudes para esta conexión.</p>
          ) : null}
        </div>
      </details>
      <TrackedDeployments records={trackingHistory} current={null} onOpen={setTracking} />
    </PageFrame>
  );
}
