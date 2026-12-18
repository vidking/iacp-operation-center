import { ApiError, apiClient } from '@iacoc/api-client';
import type {
  OwnerAction,
  OwnerActionOffer,
  OwnerDelegation,
  OwnerDelegationOfferResult,
  ServiceDelegations,
} from '@iacoc/contracts';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { statusLabel } from '../format';
import { useSession } from '../query';

const actionLabels: Record<OwnerAction, string> = {
  'set-model': 'Cambiar modelo del agente',
  'configure-telegram': 'Configurar Telegram',
  'remove-telegram': 'Retirar Telegram',
  'reauthenticate-openai-codex': 'Reautenticar OpenAI Codex',
  'rotate-provider-credential': 'Rotar credencial del proveedor',
  'configure-channel': 'Configurar canal',
  'remove-channel': 'Retirar canal',
  'create-backup': 'Crear respaldo de la aplicación',
  'restore-backup': 'Restaurar un respaldo',
  'update-application': 'Actualizar aplicación',
  'rollback-application': 'Revertir versión de aplicación',
};

const actionCapability: Partial<Record<OwnerAction, string>> = {
  'set-model': 'agent_model',
  'configure-telegram': 'channels',
  'remove-telegram': 'channels',
  'reauthenticate-openai-codex': 'authentication',
  'rotate-provider-credential': 'credentials',
  'configure-channel': 'channels',
  'remove-channel': 'channels',
  'create-backup': 'backup',
  'restore-backup': 'restore',
  'update-application': 'application_release',
  'rollback-application': 'application_release',
};

function object(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function detailError(cause: unknown) {
  return cause instanceof ApiError
    ? 'IACP rechazó la solicitud (' + cause.code + ').'
    : 'No se pudo completar la solicitud de autorización.';
}

function backupId(grant: OwnerDelegation): string | undefined {
  const evidence = object(grant.evidence);
  return grant.action === 'create-backup' &&
    grant.state === 'verified' &&
    typeof evidence?.backup_id === 'string' &&
    /^[0-9a-f-]{36}$/i.test(evidence.backup_id)
    ? evidence.backup_id
    : undefined;
}

export function ServiceOwnerOperations({
  connectionId,
  serviceId,
  applicationId,
  serviceStatus,
  service,
  administrator,
}: {
  connectionId: string;
  serviceId: string;
  applicationId: string;
  serviceStatus: string;
  service: Record<string, unknown>;
  administrator: boolean;
}) {
  const session = useSession();
  const csrfToken = session.data?.csrfToken;
  const queryClient = useQueryClient();
  const [action, setAction] = useState<OwnerAction | ''>('');
  const [provider, setProvider] = useState('');
  const [modelId, setModelId] = useState('');
  const [channel, setChannel] = useState('');
  const [selectedBackup, setSelectedBackup] = useState('');
  const [targetRecipe, setTargetRecipe] = useState('');
  const [offer, setOffer] = useState<OwnerDelegationOfferResult | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState('');
  const delegations = useQuery({
    queryKey: ['service-delegations', connectionId, serviceId],
    queryFn: () => apiClient.serviceDelegations(connectionId, serviceId),
    retry: false,
  });
  const item: ServiceDelegations | undefined = delegations.isError
    ? undefined
    : delegations.data?.item;
  const capabilityEntries = Object.entries(item?.capabilities ?? {});
  const unavailable = Array.isArray(item?.capabilities.unavailable)
    ? item.capabilities.unavailable
    : [];
  const backups = useMemo(
    () =>
      (item?.delegations ?? []).map(backupId).filter((value): value is string => Boolean(value)),
    [item?.delegations],
  );
  const transitions = useMemo(() => {
    const releaseCapability = object(item?.capabilities.application_release);
    const transitionsByApplication = object(releaseCapability?.transitions);
    return (
      Array.isArray(transitionsByApplication?.[applicationId])
        ? transitionsByApplication[applicationId]
        : []
    ) as Array<Record<string, unknown>>;
  }, [applicationId, item]);
  const model = object(object(service.configuration)?.agent_bootstrap);
  const configuredModel = object(model?.model);
  const currentProvider =
    typeof configuredModel?.provider === 'string' ? configuredModel.provider : '';
  const currentModelId =
    typeof configuredModel?.model_id === 'string' ? configuredModel.model_id : '';
  const active = item?.delegations.find(
    (grant) =>
      grant.domain_id === null &&
      ['offered', 'claimed', 'running', 'applied', 'unknown'].includes(grant.state),
  );

  const supportedActions = useMemo(() => {
    if (!item) return [] as OwnerAction[];
    const result = new Set<OwnerAction>();
    for (const actionName of Object.keys(actionCapability) as OwnerAction[]) {
      const capName = actionCapability[actionName];
      const capability = capName ? object(item.capabilities[capName]) : undefined;
      if (
        !capability ||
        !strings(capability.actions).includes(actionName) ||
        (Array.isArray(capability.applications) &&
          !strings(capability.applications).includes(applicationId))
      )
        continue;
      if (actionName === 'restore-backup' && backups.length === 0) continue;
      if (actionName === 'update-application' || actionName === 'rollback-application') {
        if (!transitions.some((entry) => entry.action === actionName)) continue;
      }
      result.add(actionName);
    }
    return [...result];
  }, [applicationId, backups.length, item, transitions]);

  const selectedCapability = action
    ? object(item?.capabilities[actionCapability[action] ?? ''])
    : undefined;
  const channelOptions = strings(
    object(selectedCapability?.channels_by_application)?.[applicationId] ??
      selectedCapability?.channels,
  );
  const releaseOptions = transitions.filter((entry) => entry.action === action);

  function makeOffer(): OwnerActionOffer | undefined {
    if (!action) return undefined;
    const common = { action, ttl_seconds: 900 };
    if (action === 'set-model') {
      const selectedProvider = provider.trim() || currentProvider;
      const selectedModel = modelId.trim() || currentModelId;
      return selectedProvider && selectedModel
        ? { ...common, provider: selectedProvider, model_id: selectedModel }
        : undefined;
    }
    if (action === 'rotate-provider-credential') {
      const selectedProvider = provider.trim() || currentProvider;
      return selectedProvider ? { ...common, provider: selectedProvider } : undefined;
    }
    if (action === 'configure-channel' || action === 'remove-channel')
      return channel ? { ...common, channel } : undefined;
    if (action === 'restore-backup')
      return selectedBackup ? { ...common, backup_id: selectedBackup } : undefined;
    if (action === 'update-application' || action === 'rollback-application')
      return targetRecipe ? { ...common, target_recipe: targetRecipe } : undefined;
    return common;
  }

  async function createOffer() {
    const request = makeOffer();
    if (!request || !csrfToken || !administrator || busy) return;
    if (
      !window.confirm(
        'IACP emitirá un código de un solo uso para que el agente local solicite esta acción. El código solo se mostrará ahora; IACoC no ejecutará la acción en el VPS.',
      )
    )
      return;
    setBusy(true);
    setFailure('');
    setNotice('');
    setOffer(null);
    try {
      const response = await apiClient.createOwnerDelegation(
        connectionId,
        serviceId,
        request,
        csrfToken,
      );
      setOffer(response.result);
      setNotice(
        'Autorización creada. Comparte el código únicamente con el propietario del agente.',
      );
      await queryClient.invalidateQueries({
        queryKey: ['service-delegations', connectionId, serviceId],
      });
    } catch (cause) {
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500;
      setFailure(
        uncertain
          ? 'La respuesta quedó incierta. IACoC consultará el inventario; si IACP creó una autorización, su código no se puede recuperar desde la lectura.'
          : detailError(cause),
      );
      if (uncertain)
        await queryClient.invalidateQueries({
          queryKey: ['service-delegations', connectionId, serviceId],
        });
    } finally {
      setBusy(false);
    }
  }

  async function revoke(grant: OwnerDelegation) {
    if (!csrfToken || !administrator || busy) return;
    if (
      !window.confirm(
        '¿Revocar esta autorización pendiente? El código de emparejamiento dejará de ser válido.',
      )
    )
      return;
    setBusy(true);
    setFailure('');
    try {
      await apiClient.revokeOwnerDelegation(connectionId, serviceId, grant.grant_id, csrfToken);
      setNotice('IACP revocó la autorización pendiente.');
      await queryClient.invalidateQueries({
        queryKey: ['service-delegations', connectionId, serviceId],
      });
    } catch (cause) {
      setFailure(detailError(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="detail-section service-owner-operations"
      aria-label="Acciones del propietario"
    >
      <div className="detail-section-heading">
        <span className="eyebrow">CONSENTIMIENTO DEL PROPIETARIO</span>
        <strong>Acciones del agente propietario</strong>
      </div>
      <p className="muted-copy">
        IACP publica las acciones permitidas. Esta pantalla crea una autorización temporal; el
        agente local del propietario valida y ejecuta cada acción.
      </p>
      {delegations.isPending && <p role="status">Consultando acciones disponibles en IACP…</p>}
      {delegations.isError && (
        <p role="alert">IACP no devolvió el catálogo de acciones para este servicio.</p>
      )}
      {serviceStatus !== 'delivered' && (
        <p className="form-warning" role="status">
          Las autorizaciones del propietario requieren que IACP confirme la entrega de la
          aplicación. Estado actual: {statusLabel(serviceStatus)}.
        </p>
      )}
      {active && (
        <article className="detail-callout" aria-label="Autorización activa">
          <strong>{actionLabels[active.action as OwnerAction] ?? active.action}</strong>
          <p>
            Estado {statusLabel(active.state)} · vence{' '}
            {new Date(active.expires_at).toLocaleString()}.
            {active.state === 'unknown' || active.state === 'running'
              ? ' No solicites otra acción hasta que el propietario reporte el resultado.'
              : ''}
          </p>
          {administrator && ['offered', 'claimed'].includes(active.state) && (
            <button
              className="button button-small button-danger"
              type="button"
              disabled={busy}
              onClick={() => void revoke(active)}
            >
              Revocar autorización
            </button>
          )}
        </article>
      )}
      {item && serviceStatus === 'delivered' && !delegations.isError && (
        <div className="form-grid">
          <label className="form-wide">
            Acción disponible en IACP
            <select
              value={action}
              disabled={!administrator || Boolean(active) || busy || supportedActions.length === 0}
              onChange={(event) => {
                setAction(event.target.value as OwnerAction | '');
                setTargetRecipe('');
                setChannel('');
                setSelectedBackup('');
              }}
            >
              <option value="">Selecciona una acción</option>
              {supportedActions.map((itemAction) => (
                <option key={itemAction} value={itemAction}>
                  {actionLabels[itemAction]}
                </option>
              ))}
            </select>
          </label>
          {action === 'set-model' && (
            <>
              <label>
                Proveedor
                <input
                  value={provider || currentProvider}
                  maxLength={64}
                  onChange={(event) => setProvider(event.target.value)}
                />
              </label>
              <label>
                Identificador del modelo
                <input
                  value={modelId || currentModelId}
                  maxLength={128}
                  onChange={(event) => setModelId(event.target.value)}
                />
              </label>
            </>
          )}
          {action === 'rotate-provider-credential' && (
            <label>
              Proveedor
              <input
                value={provider || currentProvider}
                maxLength={64}
                onChange={(event) => setProvider(event.target.value)}
              />
            </label>
          )}
          {(action === 'configure-channel' || action === 'remove-channel') && (
            <label>
              Canal
              <select value={channel} onChange={(event) => setChannel(event.target.value)}>
                <option value="">Selecciona un canal publicado</option>
                {channelOptions.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          )}
          {action === 'restore-backup' && (
            <label>
              Respaldo verificado
              <select
                value={selectedBackup}
                onChange={(event) => setSelectedBackup(event.target.value)}
              >
                <option value="">Selecciona un respaldo verificado</option>
                {backups.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(action === 'update-application' || action === 'rollback-application') && (
            <label>
              Versión de destino
              <select
                value={targetRecipe}
                onChange={(event) => setTargetRecipe(event.target.value)}
              >
                <option value="">Selecciona una transición aprobada</option>
                {releaseOptions.map((transition) => (
                  <option
                    key={String(transition.target_recipe)}
                    value={String(transition.target_recipe)}
                  >
                    {String(transition.source_version)} → {String(transition.target_version)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button
            className="button button-primary form-wide"
            type="button"
            disabled={!administrator || Boolean(active) || busy || !makeOffer()}
            onClick={() => void createOffer()}
          >
            {busy ? 'Solicitando a IACP…' : 'Crear autorización temporal'}
          </button>
          {!administrator && (
            <p className="muted-copy">
              Se requiere el rol Administrador para solicitar una autorización.
            </p>
          )}
          {supportedActions.length === 0 && (
            <p className="muted-copy">
              IACP no publica acciones disponibles para esta aplicación en el estado actual.
            </p>
          )}
        </div>
      )}
      {offer && (
        <article className="detail-callout" aria-label="Código de emparejamiento temporal">
          <strong>{actionLabels[offer.action]}</strong>
          <p>
            Expira {new Date(offer.expires_at).toLocaleString()}. IACoC no almacenará ni podrá
            volver a mostrar este código después de cerrar esta vista.
          </p>
          <label className="form-wide">
            Código de un solo uso
            <input
              readOnly
              type={showCode ? 'text' : 'password'}
              value={offer.pairing_code}
              autoComplete="off"
            />
          </label>
          <div className="service-row-actions">
            <button
              className="button button-small"
              type="button"
              onClick={() => setShowCode((value) => !value)}
            >
              {showCode ? 'Ocultar código' : 'Mostrar código'}
            </button>
            <button
              className="button button-small"
              type="button"
              onClick={() =>
                void navigator.clipboard
                  .writeText(offer.pairing_code)
                  .then(() =>
                    setNotice('Código copiado; compártelo solo con el propietario del agente.'),
                  )
                  .catch(() => setFailure('El navegador no permitió copiar el código.'))
              }
            >
              Copiar código
            </button>
            <button
              className="button button-small"
              type="button"
              onClick={() => {
                setOffer(null);
                setShowCode(false);
              }}
            >
              Cerrar y ocultar
            </button>
          </div>
        </article>
      )}
      {notice && <p role="status">{notice}</p>}
      {failure && <p role="alert">{failure}</p>}
      {unavailable.length > 0 && (
        <details>
          <summary>Capacidades no disponibles</summary>
          <ul>
            {unavailable.map((raw, index) => {
              const entry = object(raw);
              return (
                <li key={String(entry?.scope ?? index)}>
                  {String(entry?.reason ?? 'IACP no publica una razón adicional.')}
                </li>
              );
            })}
          </ul>
        </details>
      )}
      {capabilityEntries.length > 0 && !delegations.isError && (
        <details>
          <summary>Detalle de capacidades publicado</summary>
          <ul>
            {capabilityEntries.map(([name, raw]) => {
              const capability = object(raw);
              return (
                <li key={name}>
                  {name.replaceAll('_', ' ')} · {statusLabel(capability?.status)}
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
