export type CatalogField = Record<string, unknown> & {
  path: string;
  label?: string;
  type?: string;
};

export type CatalogProduct = Record<string, unknown> & {
  application_id: string;
};

export function catalogFields(application: Record<string, unknown> | undefined, groupId: string) {
  const ui = application?.ui_schema;
  if (!ui || typeof ui !== 'object' || Array.isArray(ui)) return [] as CatalogField[];
  const groups = (ui as Record<string, unknown>).groups;
  if (!Array.isArray(groups)) return [] as CatalogField[];
  const group = groups.find(
    (item) => item && typeof item === 'object' && (item as Record<string, unknown>).id === groupId,
  ) as Record<string, unknown> | undefined;
  return Array.isArray(group?.fields)
    ? (group.fields.filter(
        (field): field is CatalogField =>
          Boolean(field) &&
          typeof field === 'object' &&
          typeof (field as Record<string, unknown>).path === 'string',
      ) as CatalogField[])
    : [];
}

export function stringOptions(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

export function setPayloadPath(target: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.');
  let current = target;
  for (const part of parts.slice(0, -1)) {
    const existing = current[part];
    if (!existing || typeof existing !== 'object' || Array.isArray(existing)) current[part] = {};
    current = current[part] as Record<string, unknown>;
  }
  current[parts.at(-1) as string] = value;
}

export function shellQuote(value: string) {
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

const SERVICE_CREATE_INTENT_KEY = 'iacoc-v2-service-create-intent';
const INSTANCE_CREATE_INTENT_KEY = 'iacoc-v2-instance-create-intent';

function publicIntentValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(publicIntentValue);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(
        ([key]) => !/(password|token|secret|api[_-]?key|credential|ssh_public_keys)/i.test(key),
      )
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, nested]) => [key, publicIntentValue(nested)]),
  );
}

function getCreateIdempotencyKey(storageKey: string, connectionId: string, payload: unknown) {
  const fingerprint = JSON.stringify({ connectionId, payload: publicIntentValue(payload) });
  if (typeof window !== 'undefined') {
    try {
      const stored = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null') as {
        connectionId?: string;
        fingerprint?: string;
        key?: string;
      } | null;
      if (
        stored?.connectionId === connectionId &&
        stored.fingerprint === fingerprint &&
        typeof stored.key === 'string' &&
        /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(stored.key)
      )
        return stored.key;
      const key = globalThis.crypto.randomUUID();
      window.sessionStorage.setItem(storageKey, JSON.stringify({ connectionId, fingerprint, key }));
      return key;
    } catch {
      return globalThis.crypto.randomUUID();
    }
  }
  return globalThis.crypto.randomUUID();
}

export function getServiceCreateIdempotencyKey(connectionId: string, payload: unknown) {
  return getCreateIdempotencyKey(SERVICE_CREATE_INTENT_KEY, connectionId, payload);
}

export function getInstanceCreateIdempotencyKey(connectionId: string, payload: unknown) {
  return getCreateIdempotencyKey(INSTANCE_CREATE_INTENT_KEY, connectionId, payload);
}

function clearCreateIdempotencyKey(storageKey: string, key: string) {
  if (typeof window === 'undefined') return;
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null') as {
      key?: string;
    } | null;
    if (stored?.key === key) window.sessionStorage.removeItem(storageKey);
  } catch {
    window.sessionStorage.removeItem(storageKey);
  }
}

export function clearServiceCreateIdempotencyKey(key: string) {
  clearCreateIdempotencyKey(SERVICE_CREATE_INTENT_KEY, key);
}

export function clearInstanceCreateIdempotencyKey(key: string) {
  clearCreateIdempotencyKey(INSTANCE_CREATE_INTENT_KEY, key);
}

export function catalogFieldIsVisible(field: CatalogField, values: Record<string, unknown>) {
  const conditions = field.visible_if;
  if (!conditions || typeof conditions !== 'object' || Array.isArray(conditions)) return true;
  const readPath = (path: string) =>
    path.split('.').reduce<unknown>((current, key) => {
      if (!current || typeof current !== 'object' || Array.isArray(current)) return undefined;
      return (current as Record<string, unknown>)[key];
    }, values);
  return Object.entries(conditions as Record<string, unknown>).every(([path, expected]) => {
    const channelCondition = path.match(/^(.*)\[\]\.id$/);
    if (channelCondition) {
      const channels = readPath(channelCondition[1] ?? '');
      return (
        Array.isArray(channels) &&
        channels.some(
          (channel) =>
            channel &&
            typeof channel === 'object' &&
            (channel as Record<string, unknown>).id === expected,
        )
      );
    }
    return readPath(path) === expected;
  });
}

/** Validate the constraints actually published by the catalog, including optional values. */
export function catalogFieldError(
  field: CatalogField,
  values: Record<string, unknown>,
): string | undefined {
  if (!catalogFieldIsVisible(field, values)) return;
  const value = field.path
    .split('.')
    .reduce<unknown>((current, key) => objectValue(current)?.[key], values);
  const empty =
    value === undefined ||
    value === null ||
    value === '' ||
    (Array.isArray(value) && value.length === 0);
  if (empty) {
    if (
      field.required === true &&
      !(field.generate_if_empty === true && ['secret', 'password'].includes(String(field.type)))
    )
      return 'Completa este campo obligatorio.';
    return;
  }
  const validation = objectValue(field.validation) ?? {};
  if (typeof value === 'string') {
    if (field.required === true && !value.trim()) return 'Completa este campo obligatorio.';
    if (typeof validation.minLength === 'number' && value.length < validation.minLength)
      return `Introduce al menos ${validation.minLength} caracteres.`;
    if (typeof validation.maxLength === 'number' && value.length > validation.maxLength)
      return `Introduce como máximo ${validation.maxLength} caracteres.`;
    if (typeof validation.pattern === 'string') {
      try {
        if (!new RegExp(validation.pattern).test(value)) return 'El formato no es válido.';
      } catch {
        return 'No se pudo validar el valor.';
      }
    }
  }
  if (
    typeof value === 'number' &&
    (!Number.isFinite(value) ||
      (typeof field.min === 'number' && value < field.min) ||
      (typeof field.max === 'number' && value > field.max))
  )
    return 'El número está fuera del intervalo permitido.';
  if (
    Array.isArray(value) &&
    ((typeof field.minItems === 'number' && value.length < field.minItems) ||
      (typeof field.maxItems === 'number' && value.length > field.maxItems))
  )
    return 'La cantidad de elementos está fuera del intervalo permitido.';
  return;
}

export function redactRequestPayload(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactRequestPayload);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, nested]) => [
      key,
      /(password|token|secret|api[_-]?key|credential|ssh_public_keys)/i.test(key) && nested
        ? '[REDACTADO]'
        : redactRequestPayload(nested),
    ]),
  );
}

export function remoteText(
  item: Record<string, unknown> | undefined,
  keys: string[],
  fallback = 'No disponible',
): string {
  for (const key of keys) {
    const value = item?.[key];
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof value === 'number') return String(value);
  }
  return fallback;
}

export function objectValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

export function findRemoteIdentifier(value: unknown, keys: string[]): string | null {
  const record = objectValue(value);
  if (!record) return null;
  for (const key of keys) {
    if (typeof record[key] === 'string' && record[key]) return String(record[key]);
  }
  for (const nested of Object.values(record)) {
    const found = findRemoteIdentifier(nested, keys);
    if (found) return found;
  }
  return null;
}

export function publishedRecords(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
  );
}

/** Cómo se puede conectar el proveedor de IA de un agente, según su aprovisionamiento. */
export function providerConnectionModes(trace: Record<string, unknown>) {
  const action = (trace.action_required ?? {}) as Record<string, unknown>;
  const offered = (Array.isArray(trace.available_actions) ? trace.available_actions : []).filter(
    (item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object',
  );
  const has = (id: string) => action.id === id || offered.some((item) => item.id === id);
  // Instalado sin proveedor: `connect_provider` publica los modos admitidos.
  const connect = stringOptions(offered.find((item) => item.id === 'connect_provider')?.modes);
  return {
    apiKey: connect.includes('api_key') || has('reauthenticate_api_key'),
    subscription: connect.includes('subscription') || has('restart_subscription'),
  };
}

/** Productos que cada sección de origen puede aprovisionar; el resto de orígenes admite todos. */
const sectionProducts: Partial<Record<string, readonly string[]>> = {
  applications: ['nextcloud', 'n8n', 'hermes', 'openclaw'],
  agents: ['hermes', 'openclaw'],
};

export function productAllowed(source: string, productId: string): boolean {
  return sectionProducts[source]?.includes(productId) ?? true;
}
