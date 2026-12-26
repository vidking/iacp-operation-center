const sensitiveKey =
  /password|passwd|secret|token|credential|authorization|api[-_]?key|private[-_]?key|cookie/i;
const iso = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)(?=\s|$)/;

/** `iacp-agent-<uuid>-caddy-1` se presenta como `caddy-1`. */
export function shortContainerName(name: string): string {
  return name
    .replace(/^(?:iacp-[a-z]+-)?[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-/i, '')
    .replace(/^iacp-custom-/, '');
}

/** Los proyectos administrados se llaman como su UUID; se muestran como `n8n-4b6f`. */
export function projectLabel(name: string, containers: Record<string, unknown>[]): string {
  if (!/^(?:iacp-[a-z]+-)?[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(name)) return name;
  const found = containers.find(
    (item) =>
      typeof item.service === 'string' &&
      item.service &&
      !/^(caddy|traefik|proxy|db|postgres|redis|mariadb|relay|gate|cron|worker|scheduler)/i.test(
        item.service,
      ),
  );
  const service = typeof found?.service === 'string' ? found.service : 'aplicacion';
  // Un servicio llamado `app` no dice nada: manda el nombre de su imagen.
  const image =
    typeof found?.image === 'string'
      ? found.image.split('@')[0]!.split('/').pop()!.split(':')[0]
      : '';
  const main = /^(app|web|server|agent)$/i.test(service) && image ? image : service;
  return main + '-' + name.replace(/^iacp-[a-z]+-/i, '').slice(0, 4);
}

export function redactLogText(text: string): string {
  return text
    .replace(
      /-----BEGIN [^\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\r\n]*PRIVATE KEY-----|$)/g,
      '[clave privada redactada]',
    )
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 [redactado]')
    .replace(
      /\b(?:sk-(?:proj-)?[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{12,}|eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)\b/g,
      '[redactado]',
    )
    .replace(/(https?:\/\/)[^\s/@:]+:[^\s/@]+@/gi, '$1[redactado]@')
    .replace(
      /((?:[A-Za-z0-9_.-]*(?:password|passwd|secret|token|credential|authorization|api[-_]?key|private[-_]?key|cookie)[A-Za-z0-9_.-]*)["']?\s*[:=]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s,;}]+)/gi,
      '$1"[redactado]"',
    );
}

function redactJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactJson);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, entry]) => [
        key,
        sensitiveKey.test(key) ? '[redactado]' : redactJson(entry),
      ]),
    );
  return typeof value === 'string' ? redactLogText(value) : value;
}

type LogEvent = {
  raw: string;
  message: string;
  source?: string;
  timestamp?: string;
  level?: string;
  logger?: string;
  json?: unknown;
};

export function parseLogEvents(source: string, fallbackSource?: string): LogEvent[] {
  if (source.length === 0) return [];
  const output: LogEvent[] = [];
  const safe = source.replace(
    /-----BEGIN [^\r\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\r\n]*PRIVATE KEY-----|$)/g,
    '[clave privada redactada]',
  );
  for (const original of safe.split(/\r?\n/)) {
    const compose = /^([\w.-]+)\s+\| ?(.*)$/.exec(original);
    const container = compose?.[1] ?? fallbackSource;
    let body = compose?.[2] ?? original;
    const timestamp = iso.exec(body)?.[0];
    if (timestamp) body = body.slice(timestamp.length).replace(/^ /, '');
    const previous = output.at(-1);
    if (
      !timestamp &&
      previous &&
      previous.source === container &&
      (/^\s/.test(body) || /^(?:Caused by:|Traceback |During handling)/.test(body))
    ) {
      previous.raw += '\n' + redactLogText(original);
      previous.message += '\n' + redactLogText(body);
      continue;
    }
    let json: Record<string, unknown> | undefined;
    let raw = redactLogText(original);
    if (body.trimStart().startsWith('{')) {
      try {
        const originalJson: unknown = JSON.parse(body);
        const value = redactJson(originalJson);
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          json = value as Record<string, unknown>;
          raw =
            JSON.stringify(originalJson) === JSON.stringify(json)
              ? original
              : original.slice(0, original.length - body.length) + JSON.stringify(json);
        }
      } catch {
        // Preserve plain text and malformed JSON as published.
      }
    }
    const jsonTime = json?.timestamp ?? json?.time ?? json?.ts;
    const message = json?.msg ?? json?.message;
    const level = json?.level ?? json?.severity;
    output.push({
      raw,
      message:
        typeof message === 'string' ? message : json ? JSON.stringify(json) : redactLogText(body),
      source: container,
      timestamp:
        timestamp ??
        (typeof jsonTime === 'string' || typeof jsonTime === 'number'
          ? String(jsonTime)
          : undefined),
      level: typeof level === 'string' ? level : undefined,
      logger: typeof json?.logger === 'string' ? json.logger : undefined,
      json,
    });
  }
  return output;
}
