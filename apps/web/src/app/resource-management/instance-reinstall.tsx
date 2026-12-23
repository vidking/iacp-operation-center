import { useQueryClient } from '@tanstack/react-query';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ApiError, apiClient, type InstanceReinstallRequest } from '@iacoc/api-client';
import { applicationProvisioningImages } from '@iacoc/contracts';
import { AgentModelPicker } from '../agent-model-picker';
import { useAgentModelDiscovery } from '../agent-model-discovery';
import { formatRemoteDate, statusLabel } from '../format';
import { useApplications, useInstanceMaintenance } from '../query';
import {
  catalogFieldError,
  catalogFieldIsVisible,
  catalogFields,
  setPayloadPath,
} from '../provisioning/model';

const PublishedFieldGroup = lazy(() =>
  import('../provisioning/wizard').then((module) => ({ default: module.PublishedFieldGroup })),
);

function records(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object'),
      )
    : [];
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function valueAtPath(values: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((value, part) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    return (value as Record<string, unknown>)[part];
  }, values);
}

function updateAtPath(values: Record<string, unknown>, path: string, value: unknown) {
  const next = structuredClone(values);
  setPayloadPath(next, path, value);
  return next;
}

function withoutSecrets(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(values)
      .filter(([key]) => !/(password|token|secret|api[_-]?key|credential)/i.test(key))
      .map(([key, value]) => [
        key,
        value && typeof value === 'object' && !Array.isArray(value)
          ? withoutSecrets(value as Record<string, unknown>)
          : value,
      ]),
  );
}

function catalogOptions(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> =>
        Boolean(item && typeof item === 'object'),
      )
    : [];
}

function objectAt(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function strings(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function catalogOptionId(value: Record<string, unknown>, source: string) {
  if (source === 'providers')
    return String(value.provider_id ?? value.api_provider_id ?? value.id ?? value.value ?? '');
  return String(value.model_id ?? value.id ?? value.value ?? '');
}

const reinstallRestrictionLabels: Record<string, string> = {
  INSTANCE_NOT_READY: 'El VPS todavía no está listo para reinstalarse.',
  INSTANCE_NOT_RUNNING: 'IACP requiere que el VPS esté encendido para iniciar la reinstalación.',
  INSTANCE_SNAPSHOT_IN_PROGRESS: 'Hay un snapshot en curso; espera a que termine.',
  SERVICE_MANAGEMENT_NOT_GRANTED: 'La aplicación no está bajo administración autorizada de IACP.',
  INSTANCE_HAS_APPLICATION:
    'IACP requiere retirar explícitamente la aplicación asociada antes de reconstruir el VPS.',
  INSTANCE_PROTECTED: 'IACP protege este VPS y no permite reinstalarlo.',
  GUEST_OPERATION_OUT_OF_SCOPE:
    'La aplicación asociada no concede el permiso de ciclo de vida requerido para reconstruir el VPS.',
};

function remoteError(cause: unknown): string {
  if (cause instanceof ApiError) return cause.code;
  return 'No se pudo confirmar la respuesta de IACP. La operación podría seguir en curso.';
}

export function InstanceReinstall({
  connectionId,
  instanceId,
  instanceName,
  displayName,
  currentImageId,
  planId,
  images,
  capabilityAvailable,
  accessGranted,
  targetReady,
  isService,
  csrf,
  selectedImageId,
}: {
  selectedImageId?: string;
  connectionId: string;
  instanceId: string;
  instanceName?: string;
  displayName?: string;
  currentImageId?: string;
  planId?: string;
  images?: Record<string, unknown>[];
  capabilityAvailable: boolean;
  accessGranted: boolean;
  targetReady: boolean;
  isService: boolean;
  csrf?: string;
}) {
  const queryClient = useQueryClient();
  const [confirmName, setConfirmName] = useState('');
  const [sshPublicKey, setSshPublicKey] = useState('');
  const [rootPassword, setRootPassword] = useState('');
  const [imageId, setImageId] = useState('');
  useEffect(() => {
    if (selectedImageId !== undefined) setImageId(selectedImageId);
  }, [selectedImageId]);
  const [retireApplication, setRetireApplication] = useState(false);
  const [applicationId, setApplicationId] = useState('');
  const [applicationValues, setApplicationValues] = useState<Record<string, unknown>>({});
  const initializedApplication = useRef('');
  const [accepted, setAccepted] = useState<Record<string, unknown>>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const intent = useRef<{ signature: string; key: string } | null>(null);
  const applicationsQuery = useApplications(connectionId, accessGranted);
  const impactQuery = useInstanceMaintenance(
    connectionId,
    instanceId,
    'reinstallImpact',
    Boolean(
      connectionId &&
      instanceId &&
      capabilityAvailable &&
      accessGranted &&
      targetReady &&
      !isService,
    ),
  );
  const impact = impactQuery.isError ? undefined : impactQuery.data?.item;
  const operationId = text(accepted?.snapshot_operation_id);
  const operation = useInstanceMaintenance(
    connectionId,
    instanceId,
    'reinstallOperation',
    Boolean(operationId),
    operationId,
  );
  const result = operation.isError ? undefined : (operation.data?.item ?? accepted);
  const status = String(result?.status ?? 'unknown');
  const pending =
    status === 'queued' || status === 'running' || Boolean(operationId && operation.isError);
  const applicationCatalog = (applicationsQuery.data?.items ?? []).filter(
    (item) =>
      item.enabled === true &&
      ['nextcloud', 'n8n', 'hermes', 'openclaw'].includes(String(item.application_id ?? '')),
  );
  const selectedApplication = applicationCatalog.find(
    (item) => String(item.application_id ?? '') === applicationId,
  );
  const applicationFields = catalogFields(selectedApplication, 'application');
  const publicationFields = catalogFields(selectedApplication, 'publication');
  const availableModes = Array.isArray(selectedApplication?.access_modes)
    ? selectedApplication.access_modes.filter((value): value is string => typeof value === 'string')
    : [];
  const configuredAccessMode = valueAtPath(applicationValues, 'configuration.access_mode');
  const accessMode =
    typeof configuredAccessMode === 'string' && availableModes.includes(configuredAccessMode)
      ? configuredAccessMode
      : (availableModes[0] ?? '');
  const supportedApplicationImages = applicationProvisioningImages(selectedApplication);
  const impactImage = objectAt(impact?.image);
  const impactConfirmation = objectAt(impact?.confirmation);
  const impactDetails = objectAt(impact?.impact);
  const impactDomain = objectAt(impactDetails?.domain);
  const impactImageChoices = strings(impactImage?.choices);
  const availableImages = (images ?? []).filter((image) => {
    if (image.enabled === false || image.authorized === false) return false;
    const id = String(image.image_id ?? image.id ?? '');
    if (!impactImageChoices.includes(id)) return false;
    if (applicationId && !supportedApplicationImages.includes(id)) return false;
    const compatiblePlans = image.compatible_plans;
    return !(
      typeof planId === 'string' &&
      Array.isArray(compatiblePlans) &&
      compatiblePlans.length > 0 &&
      !compatiblePlans.includes(planId)
    );
  });
  const providerPath = 'configuration.agent_bootstrap.model.provider';
  const modePath = 'configuration.agent_bootstrap.model.auth_mode';
  const modelPath = 'configuration.agent_bootstrap.model.model_id';
  const apiKeyPath = 'secrets.provider_api_key';
  const baseUrlPath = 'configuration.agent_bootstrap.model.base_url';
  const providerRecords = catalogOptions(selectedApplication?.providers);
  const selectedProvider = providerRecords.find(
    (provider) =>
      catalogOptionId(provider, 'providers') ===
      String(valueAtPath(applicationValues, providerPath) ?? ''),
  );
  const authMode = String(valueAtPath(applicationValues, modePath) ?? '');
  const providerId = selectedProvider ? catalogOptionId(selectedProvider, 'providers') : '';
  const compatibleProvider = Boolean(
    selectedProvider?.enabled === true &&
    Array.isArray(selectedProvider.auth_modes) &&
    selectedProvider.auth_modes.includes(authMode),
  );
  const byok = authMode === 'api_key';
  const modelDiscovery = useAgentModelDiscovery({
    connectionId,
    applicationId,
    provider: providerId,
    apiKey: String(valueAtPath(applicationValues, apiKeyPath) ?? ''),
    baseUrl: String(valueAtPath(applicationValues, baseUrlPath) ?? ''),
    csrf,
    enabled: Boolean(accessGranted && csrf && selectedApplication && compatibleProvider && byok),
  });
  const providerModels =
    selectedProvider && Array.isArray(selectedProvider.models)
      ? selectedProvider.models.filter((item): item is string => typeof item === 'string')
      : [];
  const recommendedModels = [
    ...new Set([
      ...(selectedProvider && Array.isArray(selectedProvider.recommended_models)
        ? selectedProvider.recommended_models.filter(
            (item): item is string => typeof item === 'string',
          )
        : []),
      ...catalogOptions(objectAt(selectedApplication?.agent_bootstrap)?.options)
        .filter((item) => item.auth_mode === authMode && item.provider === providerId)
        .map((item) => String(item.model_id ?? item.model ?? ''))
        .filter(Boolean),
    ]),
  ];
  const availableModels = modelDiscovery.data?.verified
    ? modelDiscovery.data.models
    : [...new Set([...recommendedModels, ...providerModels])];
  const requiredConfigurationValid = [...applicationFields, ...publicationFields].every(
    (field) => !catalogFieldError(field, applicationValues),
  );
  const selectedChannelValues = catalogOptions(
    valueAtPath(applicationValues, 'configuration.agent_bootstrap.channels'),
  );
  const requiredChannelSecrets = catalogOptions(selectedApplication?.channels)
    .filter((channel) => selectedChannelValues.some((entry) => entry.id === channel.id))
    .flatMap((channel) => strings(channel.required_secrets));
  const requiredChannelSecretsValid = requiredChannelSecrets.every(
    (secret) => String(valueAtPath(applicationValues, `secrets.${secret}`) ?? '').trim().length > 0,
  );
  const agentModelField = applicationFields.find((field) => field.path === modelPath);
  const agentConfigurationValid =
    !agentModelField ||
    Boolean(
      compatibleProvider &&
      availableModels.includes(String(valueAtPath(applicationValues, modelPath) ?? '')) &&
      (!byok || modelDiscovery.data?.verified === true),
    );
  const targetImageId = imageId || text(impactImage?.current) || currentImageId || '';
  const applicationImageCompatible =
    !applicationId || supportedApplicationImages.includes(targetImageId);
  const impactApplications = records(impact?.applications);
  const retireRequired =
    impactApplications.length > 0 &&
    strings(impactConfirmation?.fields).includes('retire_application');
  const restrictions = strings(impact?.restrictions);
  const impactReady = Boolean(impact);
  const canRequest = Boolean(
    csrf &&
    accessGranted &&
    capabilityAvailable &&
    targetReady &&
    !isService &&
    impactReady &&
    impact?.available === true &&
    restrictions.length === 0 &&
    text(impactConfirmation?.confirm_name),
  );
  const confirmedName = text(impactConfirmation?.confirm_name) ?? instanceName;
  // Se escribe el nombre visible; a IACP se envía el que exige su contrato.
  const typedName = confirmedName ? (displayName ?? confirmedName) : undefined;
  const canSubmit = Boolean(
    canRequest &&
    !busy &&
    !pending &&
    confirmName === typedName &&
    (sshPublicKey.trim().length >= 40 || rootPassword.length >= 12) &&
    (!retireRequired || retireApplication) &&
    requiredConfigurationValid &&
    requiredChannelSecretsValid &&
    agentConfigurationValid &&
    applicationImageCompatible,
  );
  const unavailableReason = !capabilityAvailable
    ? 'IACP no publica una operación compatible de reinstalación para esta conexión.'
    : !accessGranted || !csrf
      ? 'Tu usuario no tiene permiso para solicitar una reinstalación.'
      : isService
        ? 'La reinstalación se solicita desde el VPS, no desde la página de una aplicación.'
        : !targetReady
          ? 'El estado actual del VPS no permite solicitar una reinstalación.'
          : impactQuery.isPending
            ? 'Consultando con IACP el impacto y la elegibilidad de la reconstrucción…'
            : impactQuery.isError || !impactReady
              ? 'No se pudo verificar el impacto con IACP; el formulario destructivo permanece cerrado.'
              : impact?.available !== true || restrictions.length > 0
                ? (reinstallRestrictionLabels[String(restrictions[0])] ??
                  'IACP publicó una restricción que impide reconstruir este VPS.')
                : !confirmedName
                  ? 'IACP no publicó el nombre exacto necesario para confirmar la operación.'
                  : undefined;

  useEffect(() => {
    if (!applicationId || !selectedApplication || initializedApplication.current === applicationId)
      return;
    const defaults: Record<string, unknown> = {};
    for (const field of [...applicationFields, ...publicationFields]) {
      if (
        typeof field.default === 'string' ||
        typeof field.default === 'boolean' ||
        typeof field.default === 'number'
      )
        setPayloadPath(defaults, field.path, field.default);
    }
    setApplicationValues(defaults);
    initializedApplication.current = applicationId;
    setImageId('');
  }, [applicationFields, applicationId, publicationFields, selectedApplication]);

  useEffect(() => {
    if (status !== 'succeeded' && status !== 'failed') return;
    void queryClient.invalidateQueries({ queryKey: ['instances', connectionId] });
    void queryClient.invalidateQueries({ queryKey: ['instance', connectionId, instanceId] });
    void queryClient.invalidateQueries({
      queryKey: ['instance-maintenance', connectionId, instanceId],
    });
    void queryClient.invalidateQueries({ queryKey: ['instance-power', connectionId, instanceId] });
    void queryClient.invalidateQueries({ queryKey: ['service-instances', connectionId] });
    void queryClient.invalidateQueries({
      queryKey: ['service-instances-by-instance', connectionId, instanceId],
    });
  }, [connectionId, instanceId, queryClient, status]);

  if (!canRequest) {
    return (
      <section
        className="instance-reinstall-panel instance-reinstall-unavailable"
        aria-labelledby="instance-reinstall-title"
      >
        <header>
          <div>
            <span className="eyebrow">SISTEMA OPERATIVO</span>
            <h3 id="instance-reinstall-title">Reinstalar sistema operativo</h3>
          </div>
          <span className="state-chip state-warn">No disponible</span>
        </header>
        <p role={impactQuery.isError ? 'alert' : 'status'}>{unavailableReason}</p>
        {restrictions.length > 0 && (
          <details>
            <summary>Detalles de diagnóstico</summary>
            <ul>
              {restrictions.map((restriction) => (
                <li key={restriction}>
                  <span>{reinstallRestrictionLabels[restriction] ?? statusLabel(restriction)}</span>{' '}
                  <code>{restriction}</code>
                </li>
              ))}
            </ul>
          </details>
        )}
        {impact && (
          <details>
            <summary>Impacto publicado por IACP</summary>
            <p>
              {strings(objectAt(impactDetails)?.destroyed).length
                ? `Se eliminará: ${strings(objectAt(impactDetails)?.destroyed).join(', ')}.`
                : 'IACP no publicó el detalle de datos afectados.'}
            </p>
            <p>
              {strings(objectAt(impactDetails)?.preserved).length
                ? `Se conservará: ${strings(objectAt(impactDetails)?.preserved).join(', ')}.`
                : 'IACP no publicó la lista de datos preservados.'}
            </p>
          </details>
        )}
      </section>
    );
  }

  async function submit() {
    if (!csrf || !canSubmit || busy || !confirmedName) return;
    let application: InstanceReinstallRequest['application'];
    if (selectedApplication && applicationId) {
      const configuration: Record<string, unknown> = {};
      const publication: Record<string, unknown> = {};
      const secrets: Record<string, string> = {};
      for (const field of [...applicationFields, ...publicationFields]) {
        if (!catalogFieldIsVisible(field, applicationValues)) continue;
        const value = valueAtPath(applicationValues, field.path);
        if (value === undefined || value === '') continue;
        if (field.path.startsWith('configuration.'))
          setPayloadPath(configuration, field.path.slice('configuration.'.length), value);
        else if (field.path.startsWith('publication.'))
          setPayloadPath(publication, field.path.slice('publication.'.length), value);
        else if (field.path.startsWith('secrets.') && typeof value === 'string')
          secrets[field.path.slice('secrets.'.length)] = value;
      }
      if (accessMode) configuration.access_mode = accessMode;
      const selectedChannels = catalogOptions(
        valueAtPath(applicationValues, 'configuration.agent_bootstrap.channels'),
      );
      const requiredChannelSecrets = catalogOptions(selectedApplication.channels)
        .filter((channel) => selectedChannels.some((entry) => entry.id === channel.id))
        .flatMap((channel) => strings(channel.required_secrets));
      for (const secretName of requiredChannelSecrets) {
        const value = valueAtPath(applicationValues, `secrets.${secretName}`);
        if (typeof value === 'string' && value.length > 0) secrets[secretName] = value;
      }
      if (byok && providerId && String(valueAtPath(applicationValues, apiKeyPath) ?? '').length > 0)
        setPayloadPath(
          configuration,
          'agent_bootstrap.model.credentials_ref',
          'secret:provider_api_key',
        );
      application = {
        application_id: applicationId as NonNullable<
          InstanceReinstallRequest['application']
        >['application_id'],
        configuration,
        ...(Object.keys(secrets).length ? { secrets } : {}),
        ...(Object.keys(publication).length ? { publication } : {}),
      };
    }
    const input = {
      confirmName: confirmedName,
      ...(imageId ? { imageId } : {}),
      ...(sshPublicKey.trim() ? { sshPublicKey: sshPublicKey.trim() } : {}),
      ...(rootPassword ? { rootPassword } : {}),
      ...(retireRequired && retireApplication ? { retireApplication: true as const } : {}),
      ...(application ? { application } : {}),
      confirm: true as const,
    };
    const signature = JSON.stringify(input);
    const key = intent.current?.signature === signature ? intent.current.key : crypto.randomUUID();
    intent.current = { signature, key };
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await apiClient.reinstallInstance(
        connectionId,
        instanceId,
        input,
        csrf,
        key,
      );
      setAccepted(response.item);
      setSshPublicKey('');
      setRootPassword('');
      setApplicationValues((current) => withoutSecrets(current));
      setNotice('Solicitud aceptada por IACP; consultando la operación y la evidencia del VPS.');
      intent.current = null;
    } catch (cause) {
      setError(remoteError(cause));
      if (cause instanceof ApiError && cause.status < 500) intent.current = null;
    } finally {
      setRootPassword('');
      setApplicationValues((current) => withoutSecrets(current));
      setBusy(false);
    }
  }

  return (
    <section className="instance-reinstall-panel" aria-labelledby="instance-reinstall-title">
      <header>
        <div>
          <span className="eyebrow">SISTEMA OPERATIVO</span>
          <h3 id="instance-reinstall-title">Reinstalar sistema operativo</h3>
          <p>La operación reemplaza el disco de arranque y retira los snapshots de IACP.</p>
        </div>
        <span className="state-chip state-warn">Acción destructiva</span>
      </header>

      <div className="instance-reinstall-warning" role="note">
        <strong>La reconstrucción reemplaza el disco y puede retirar la aplicación actual.</strong>
        <span>El VPS conserva su identidad e IP según el impacto publicado por IACP.</span>
      </div>

      {impactQuery.isPending && (
        <p role="status">Consultando el alcance real de la reconstrucción…</p>
      )}
      {impactQuery.isError && (
        <p className="form-error" role="alert">
          No se pudo consultar el impacto de IACP.
        </p>
      )}
      {impact && (
        <div
          className="instance-reinstall-impact"
          aria-label="Impacto de la reconstrucción publicado por IACP"
        >
          <div>
            <strong>Se eliminará</strong>
            <ul>
              {strings(objectAt(impactDetails)?.destroyed).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <strong>Se conservará</strong>
            <ul>
              {strings(objectAt(impactDetails)?.preserved).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <p>
            <strong>Dominio:</strong> {text(impactDomain?.fqdn) ?? 'Sin dominio publicado'} ·{' '}
            {text(impactDomain?.effect) ?? 'Sin efecto publicado'}
          </p>
          <p>
            <strong>Rollback:</strong>{' '}
            {text(impactDetails?.rollback) ?? 'IACP no publicó el mecanismo de rollback.'}
          </p>
          <small>VPS eliminado: no · aplicación viva: {impactApplications.length}</small>
        </div>
      )}
      {impactApplications.length > 0 && (
        <p className="muted-copy">
          Aplicación asociada:{' '}
          {impactApplications
            .map((item) => text(item.display_name ?? item.application_id) ?? 'Aplicación')
            .join(', ')}
          . IACP requiere retirarla para continuar con esta reconstrucción.
        </p>
      )}
      {impactApplications.length > 0 && retireRequired && (
        <label className="setting-toggle instance-reinstall-retire-confirm">
          <input
            type="checkbox"
            checked={retireApplication}
            onChange={(event) => setRetireApplication(event.target.checked)}
            disabled={pending || busy}
          />
          <span>
            <strong>Confirmo retirar la aplicación actual y sus volúmenes</strong>
            <small>Este consentimiento se enviará como `retire_application: true` a IACP.</small>
          </span>
        </label>
      )}

      <div className="instance-reinstall-form">
        <label>
          Nombre exacto para confirmar
          <input
            autoComplete="off"
            value={confirmName}
            onChange={(event) => setConfirmName(event.target.value)}
            placeholder={typedName ?? 'Nombre no publicado'}
            disabled={!canRequest || pending || busy}
          />
        </label>
        <label>
          Sistema operativo publicado por IACP
          <select
            value={imageId}
            onChange={(event) => setImageId(event.target.value)}
            disabled={!canRequest || pending || busy}
          >
            <option value="">
              Conservar la imagen actual ·{' '}
              {text(impactImage?.current) ?? currentImageId ?? 'sin identificar'}
            </option>
            {availableImages.map((image) => {
              const id = text(image.image_id ?? image.id);
              if (!id) return null;
              return (
                <option key={id} value={id}>
                  {text(image.display_name ?? image.name) ?? id}
                  {text(image.version) ? ` · ${text(image.version)}` : ''}
                </option>
              );
            })}
          </select>
          <small>IACP valida la compatibilidad final antes de encolar la operación.</small>
          <small>
            Imagen actual: {text(impactImage?.current) ?? currentImageId ?? 'No publicada'}.
          </small>
        </label>
      </div>

      <fieldset className="instance-reinstall-access">
        <legend>Nuevo acceso al VPS</legend>
        <p>Elige al menos un método de acceso. Estos datos no se conservan en el navegador.</p>
        <label className="instance-reinstall-key">
          Llave pública SSH
          <textarea
            autoComplete="off"
            spellCheck={false}
            value={sshPublicKey}
            onChange={(event) => setSshPublicKey(event.target.value)}
            placeholder="ssh-ed25519 AAAA…"
            disabled={!canRequest || pending || busy}
            rows={3}
          />
          <small>Solo se envía la llave pública; nunca se solicita una llave privada.</small>
        </label>
        <label>
          Contraseña nueva de root (opcional)
          <input
            type="password"
            autoComplete="new-password"
            value={rootPassword}
            onChange={(event) => setRootPassword(event.target.value)}
            minLength={12}
            maxLength={256}
            disabled={!canRequest || pending || busy}
          />
          <small>
            Se transmite solo a IACP por HTTPS y se borra de la memoria del formulario al enviar.
          </small>
        </label>
      </fieldset>

      <section
        className="instance-reinstall-application"
        aria-label="Aplicación posterior a la reconstrucción"
      >
        <div>
          <span className="eyebrow">CATÁLOGO IACP</span>
          <h4>Aplicación después de reinstalar (opcional)</h4>
          <p>La aplicación se instalará en la misma KVM después de validar el nuevo acceso.</p>
        </div>
        <label>
          Aplicación
          <select
            value={applicationId}
            onChange={(event) => {
              setApplicationId(event.target.value);
              setApplicationValues({});
              initializedApplication.current = '';
              setImageId('');
            }}
            disabled={!canRequest || pending || busy || applicationsQuery.isPending}
          >
            <option value="">No instalar una aplicación</option>
            {applicationCatalog.map((item) => {
              const id = String(item.application_id ?? '');
              return (
                <option key={id} value={id}>
                  {text(item.display_name ?? item.name) ?? id}
                </option>
              );
            })}
          </select>
        </label>
        {applicationsQuery.isError && (
          <p role="alert">No se pudo consultar el catálogo de aplicaciones de IACP.</p>
        )}
        {applicationId && !selectedApplication && !applicationsQuery.isPending && (
          <p role="status">El catálogo no publica esta aplicación para la conexión activa.</p>
        )}
        {selectedApplication && (
          <>
            {availableModes.length > 0 && (
              <label>
                Acceso a la aplicación
                <select
                  value={accessMode}
                  onChange={(event) =>
                    setApplicationValues((current) =>
                      updateAtPath(current, 'configuration.access_mode', event.target.value),
                    )
                  }
                  disabled={pending || busy}
                >
                  {availableModes.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode === 'domain' ? 'Dominio' : mode}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Suspense fallback={<p role="status">Cargando el formulario publicado…</p>}>
              <PublishedFieldGroup
                title={`Configuración de ${text(selectedApplication.display_name ?? selectedApplication.application_id) ?? 'la aplicación'}`}
                fields={applicationFields.filter((field) => field.path !== modelPath)}
                application={selectedApplication}
                values={applicationValues}
                modelOptions={availableModels}
                onValue={(path, value) =>
                  setApplicationValues((current) => updateAtPath(current, path, value))
                }
              />
              {publicationFields.length > 0 && (
                <PublishedFieldGroup
                  title="Publicación y dominio"
                  fields={publicationFields}
                  application={selectedApplication}
                  values={applicationValues}
                  modelOptions={availableModels}
                  onValue={(path, value) =>
                    setApplicationValues((current) => updateAtPath(current, path, value))
                  }
                />
              )}
            </Suspense>
            {agentModelField && (
              <AgentModelPicker
                models={availableModels}
                recommended={recommendedModels}
                value={String(valueAtPath(applicationValues, modelPath) ?? '')}
                onChange={(value) =>
                  setApplicationValues((current) => updateAtPath(current, modelPath, value))
                }
                lookup={modelDiscovery}
                byok={byok}
              />
            )}
            {applicationId && !applicationImageCompatible && (
              <p className="form-warning" role="status">
                La imagen actual no admite esta aplicación. Selecciona una imagen compatible de la
                lista antes de continuar.
              </p>
            )}
            {applicationId && !requiredChannelSecretsValid && (
              <p className="form-warning" role="status">
                Completa las credenciales requeridas para los canales seleccionados.
              </p>
            )}
          </>
        )}
      </section>

      <div className="instance-reinstall-actions">
        <button
          type="button"
          className="button button-danger"
          disabled={!canSubmit}
          onClick={() => {
            if (
              window.confirm(
                `¿Reconstruir ${typedName}? Se eliminarán ${strings(objectAt(impactDetails)?.destroyed).join(', ')}. Se conservarán ${strings(objectAt(impactDetails)?.preserved).join(', ')}.`,
              )
            )
              void submit();
          }}
        >
          {busy
            ? 'Solicitando a IACP…'
            : pending
              ? 'Reinstalación en curso'
              : 'Reinstalar y borrar datos'}
        </button>
        {operationId && (
          <button
            type="button"
            className="button button-small"
            onClick={() => void operation.refetch()}
          >
            Consultar estado
          </button>
        )}
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="muted-copy" role="status">
          {notice}
        </p>
      )}
      {operation.isError && (
        <p className="form-error" role="alert">
          No se pudo verificar el estado. La solicitud puede seguir ejecutándose; consulta la
          operación antes de volver a solicitarla.
        </p>
      )}
      {result && (
        <div className="instance-reinstall-result" aria-label="Resultado de reinstalación">
          <strong>
            {status === 'succeeded'
              ? 'IACP confirmó la operación'
              : status === 'failed'
                ? 'IACP reportó un fallo'
                : 'Estado de la operación'}
          </strong>
          <span>{statusLabel(status)}</span>
          <small>Creada {formatRemoteDate(result.created_at)}</small>
          {text(result.finished_at) && (
            <small>Finalizada {formatRemoteDate(text(result.finished_at))}</small>
          )}
          {text(result.error) && <small>Código publicado: {String(result.error)}</small>}
          {status === 'succeeded' && (
            <p>
              La operación terminó en IACP. El estado del nuevo sistema se actualizará cuando su
              inventario vuelva a publicarse.
            </p>
          )}
          {text(result.application_service_id) && (
            <p>
              Aplicación encadenada: IACP creó el servicio {String(result.application_service_id)}.
            </p>
          )}
          {text(result.application_error) && (
            <p role="alert">
              La reconstrucción terminó, pero la instalación posterior de la aplicación informó:{' '}
              {String(result.application_error)}.
            </p>
          )}
          {Array.isArray(result.retired_service_ids) && result.retired_service_ids.length > 0 && (
            <p>Servicios retirados: {result.retired_service_ids.map(String).join(', ')}</p>
          )}
        </div>
      )}
    </section>
  );
}
