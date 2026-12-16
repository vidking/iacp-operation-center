import { useState } from 'react';
import { isMap, isScalar, isSeq, parseDocument, type YAMLMap } from 'yaml';

const namePattern = /^[a-z0-9][a-z0-9_-]{0,40}$/;
const imagePattern = /^[A-Za-z0-9][A-Za-z0-9._/:@-]{0,254}$/;
const protectedName = /token|secret|password|passwd|credential|private.?key|api.?key/i;
const restartOptions = ['no', 'always', 'unless-stopped', 'on-failure'];

type Field = {
  key: string;
  label: string;
  hint?: string;
  options?: string[];
  read: (value: unknown) => string | undefined;
  parse: (value: string) => unknown;
};

const lines = (value: string) =>
  value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
const listRead = (value: unknown) =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')
    ? value.join('\n')
    : undefined;
const single = (value: unknown) =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
const wordRead = (value: unknown) => (Array.isArray(value) ? JSON.stringify(value) : single(value));
function words(value: string) {
  if (!value.startsWith('[')) return value;
  const args: unknown = JSON.parse(value);
  if (!Array.isArray(args) || !args.every((arg) => typeof arg === 'string'))
    throw new Error('Los argumentos deben ser una lista de cadenas.');
  return args;
}
function pairs(value: unknown, environment: boolean) {
  if (
    value &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).some((item) => !['string', 'number', 'boolean'].includes(typeof item))
  )
    return undefined;
  const entries = Array.isArray(value)
    ? value
    : value && typeof value === 'object'
      ? Object.entries(value).map(([key, item]) => (item === null ? key : key + '=' + String(item)))
      : [];
  if (
    !entries.every(
      (line) =>
        typeof line === 'string' &&
        line.includes('=') &&
        (!environment || !protectedName.test(line.split('=')[0] ?? '')),
    )
  )
    return undefined;
  return entries.join('\n');
}
function parsePairs(value: string, environment: boolean) {
  const entries = lines(value);
  const keys = new Set<string>();
  for (const entry of entries) {
    const split = entry.indexOf('=');
    const key = entry.slice(0, split);
    if (
      split < 1 ||
      keys.has(key) ||
      !(environment ? /^[A-Za-z_][A-Za-z0-9_]*$/ : /^[A-Za-z0-9_.-]+$/).test(key) ||
      (environment && protectedName.test(key))
    )
      throw new Error(
        'Usa claves únicas con formato NOMBRE=valor. Los secretos se gestionan en Entorno.',
      );
    keys.add(key);
  }
  return entries;
}

const fields: Field[] = [
  {
    key: 'ports',
    label: 'Puertos',
    hint: 'Un puerto por línea, por ejemplo 127.0.0.1:8080:80/tcp',
    read: listRead,
    parse: lines,
  },
  {
    key: 'volumes',
    label: 'Volúmenes',
    hint: 'Volúmenes declarados, por ejemplo datos:/app/data:ro',
    read: listRead,
    parse: lines,
  },
  {
    key: 'networks',
    label: 'Redes',
    hint: 'Una red declarada por línea. Puedes usar default.',
    read: listRead,
    parse: lines,
  },
  {
    key: 'depends_on',
    label: 'Dependencias',
    hint: 'Un servicio por línea',
    read: listRead,
    parse: lines,
  },
  {
    key: 'environment',
    label: 'Variables del servicio',
    hint: 'Variables no sensibles, una por línea. Usa Entorno para secretos.',
    read: (v) => pairs(v, true),
    parse: (v) => parsePairs(v, true),
  },
  {
    key: 'labels',
    label: 'Etiquetas',
    hint: 'Una etiqueta clave=valor por línea',
    read: (v) => pairs(v, false),
    parse: (v) => parsePairs(v, false),
  },
  {
    key: 'restart',
    label: 'Política de reinicio',
    options: restartOptions,
    read: (v) => (v === false ? 'no' : single(v)),
    parse: String,
  },
  {
    key: 'command',
    label: 'Comando',
    hint: 'Texto o lista JSON de argumentos',
    read: wordRead,
    parse: words,
  },
  {
    key: 'entrypoint',
    label: 'Entrypoint',
    hint: 'Texto o lista JSON de argumentos',
    read: wordRead,
    parse: words,
  },
  {
    key: 'cpus',
    label: 'Límite de CPU',
    read: single,
    parse: (v) => {
      const cpus = Number(v);
      if (!Number.isFinite(cpus) || cpus <= 0 || cpus > 16)
        throw new Error('CPU debe estar entre 0 y 16, sin incluir 0.');
      return cpus;
    },
  },
  {
    key: 'mem_limit',
    label: 'Límite de memoria',
    hint: 'Por ejemplo 512m',
    read: single,
    parse: (v) => {
      if (!/^\d{1,12}[bkmg]?$/i.test(v))
        throw new Error('Usa una cantidad válida de memoria, por ejemplo 512m.');
      return v;
    },
  },
];

const healthFields: Field[] = [
  {
    key: 'test',
    label: 'Comprobación',
    hint: 'Texto o lista JSON de argumentos',
    read: wordRead,
    parse: words,
  },
  ...['interval', 'timeout', 'start_period'].map((key, index) => ({
    key,
    label: ['Intervalo', 'Tiempo máximo', 'Período de arranque'][index] ?? key,
    hint: 'Por ejemplo 30s',
    read: single,
    parse: (value: string) => {
      if (!/^(\d+(ms|s|m|h))+$/.test(value))
        throw new Error('Introduce una duración válida para Healthcheck.');
      return value;
    },
  })),
  {
    key: 'retries',
    label: 'Reintentos',
    read: single,
    parse: (value) => {
      const count = Number(value);
      if (!Number.isInteger(count) || count < 0 || count > 100)
        throw new Error('Reintentos debe ser un entero entre 0 y 100.');
      return count;
    },
  },
];

function readField(node: YAMLMap | undefined, field: Field) {
  const value = node?.get(field.key, true);
  if (value === undefined) return '';
  return field.read(value?.toJSON?.() ?? value);
}

export function ComposeServiceEditor({
  source,
  name,
  onSave,
  onCancel,
}: {
  source: string;
  name: string;
  onSave: (source: string) => void;
  onCancel: () => void;
}) {
  const doc = parseDocument(source, { uniqueKeys: true, strict: true });
  const services = doc.get('services', true);
  const service = isMap(services) ? services.get(name, true) : undefined;
  const image = isMap(service) ? String(service.get('image') ?? '') : '';
  const tagAt =
    image.includes('@') || image.lastIndexOf(':') < image.lastIndexOf('/')
      ? -1
      : image.lastIndexOf(':');
  const [nextName, setName] = useState(name);
  const [repository, setRepository] = useState(tagAt < 0 ? image : image.slice(0, tagAt));
  const [tag, setTag] = useState(tagAt < 0 ? '' : image.slice(tagAt + 1));
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  if (!isMap(services) || !isMap(service) || doc.errors.length) return null;
  const healthcheck = service.get('healthcheck', true);
  const health = isMap(healthcheck) ? healthcheck : undefined;
  const render = (field: Field, node: YAMLMap | undefined, prefix = '') => {
    const current = readField(node, field);
    const key = prefix + field.key;
    if (current === undefined)
      return (
        <label key={key}>
          {field.label}
          <input readOnly value="Configuración avanzada conservada" />
        </label>
      );
    const props = {
      value: overrides[key] ?? current,
      onChange: (
        event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
      ) => setOverrides((existing) => ({ ...existing, [key]: event.target.value })),
    };
    return (
      <label key={key}>
        {field.label}
        {field.options ? (
          <select {...props}>
            <option value="">Valor predeterminado</option>
            {[...new Set([...field.options, ...(current ? [current] : [])])].map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : ['ports', 'volumes', 'networks', 'depends_on', 'environment', 'labels'].includes(
            field.key,
          ) ? (
          <textarea {...props} rows={3} spellCheck={false} />
        ) : (
          <input {...props} spellCheck={false} />
        )}
        {field.hint && <small>{field.hint}</small>}
      </label>
    );
  };
  const renderFields = (keys: string[], node: YAMLMap | undefined = service, prefix = '') =>
    keys.map((key) => {
      const field = [...fields, ...healthFields].find((candidate) => candidate.key === key);
      return field ? render(field, node, prefix) : null;
    });

  function save() {
    if (!isMap(services) || !isMap(service)) return;
    try {
      const newImage = repository.trim() + (tag.trim() ? ':' + tag.trim() : '');
      if (!namePattern.test(nextName) || !imagePattern.test(newImage))
        throw new Error('Revisa el nombre del servicio y la referencia de la imagen.');
      if (nextName !== name && services.has(nextName))
        throw new Error('Ya existe un servicio con ese nombre.');
      for (const [prefix, group] of [
        ['', fields],
        ['healthcheck.', healthFields],
      ] as const) {
        for (const field of group) {
          const value = overrides[prefix + field.key];
          if (value === undefined) continue;
          const path = prefix ? ['healthcheck', field.key] : [field.key];
          if (value.trim()) service.setIn(path, field.parse(value.trim()));
          else service.deleteIn(path);
        }
      }
      if (newImage !== image) service.set('image', newImage);
      if (nextName !== name) {
        const pair = services.items.find(
          (entry) => isScalar(entry.key) && entry.key.value === name,
        );
        if (pair && isScalar(pair.key)) pair.key.value = nextName;
        for (const entry of services.items) {
          if (!isMap(entry.value)) continue;
          const dependencies = entry.value.get('depends_on', true);
          if (isSeq(dependencies)) {
            for (const item of dependencies.items) {
              if (isScalar(item) && item.value === name) item.value = nextName;
            }
          } else if (isMap(dependencies)) {
            for (const dependency of dependencies.items) {
              if (isScalar(dependency.key) && dependency.key.value === name)
                dependency.key.value = nextName;
            }
          }
        }
      }
      onSave(doc.toString({ lineWidth: 0 }));
    } catch (cause) {
      setError(
        cause instanceof SyntaxError
          ? 'La lista JSON de argumentos no es válida.'
          : cause instanceof Error
            ? cause.message
            : 'No se pudo guardar el servicio.',
      );
    }
  }

  return (
    <form
      className="compose-service-form"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      <section className="compose-service-section" aria-labelledby="compose-service-basics">
        <header>
          <h4 id="compose-service-basics">Servicio e imagen</h4>
          <p>Identidad del servicio y versión de la imagen que implementará Docker.</p>
        </header>
        <div className="compose-field-grid">
          <label>
            Nombre del servicio
            <input value={nextName} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Repositorio de imagen
            <input value={repository} onChange={(e) => setRepository(e.target.value)} required />
          </label>
          <label>
            Tag
            <input
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              disabled={repository.includes('@')}
            />
          </label>
          <label>
            Nombre del contenedor
            <input readOnly value="Asignado por Docker" />
            <small>IACP administra el nombre del contenedor para proteger el proyecto.</small>
          </label>
        </div>
      </section>
      <section className="compose-service-section" aria-labelledby="compose-service-network">
        <header>
          <h4 id="compose-service-network">Conectividad y persistencia</h4>
          <p>Publicación de puertos, volúmenes nombrados, redes y dependencias.</p>
        </header>
        <div className="compose-field-grid">
          {renderFields(['ports', 'volumes', 'networks', 'depends_on'])}
        </div>
      </section>
      <section className="compose-service-section" aria-labelledby="compose-service-runtime">
        <header>
          <h4 id="compose-service-runtime">Entorno y ejecución</h4>
          <p>Valores no sensibles, etiquetas y límites publicados por la política de IACP.</p>
        </header>
        <div className="compose-field-grid">
          {renderFields(['environment', 'labels', 'restart', 'cpus', 'mem_limit'])}
        </div>
      </section>
      <details className="compose-service-advanced">
        <summary>Comando y comprobación de salud</summary>
        <div className="compose-service-section">
          <header>
            <h4>Opciones avanzadas</h4>
            <p>Docker conserva estas opciones en el mismo borrador compartido con YAML.</p>
          </header>
          <div className="compose-field-grid">{renderFields(['command', 'entrypoint'])}</div>
          <fieldset>
            <legend>Healthcheck</legend>
            <div className="compose-field-grid">
              {renderFields(
                healthFields.map((field) => field.key),
                health,
                'healthcheck.',
              )}
            </div>
          </fieldset>
        </div>
      </details>
      <p>
        Los secretos se administran en Entorno. La política de IACP no permite definirlos inline ni
        asignar un nombre de contenedor personalizado.
      </p>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <div className="resource-actions">
        <button type="button" className="button button-small" onClick={onCancel}>
          Cancelar edición
        </button>
        <button type="submit" className="button button-small button-primary">
          Guardar en borrador
        </button>
      </div>
    </form>
  );
}
