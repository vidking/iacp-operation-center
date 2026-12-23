import { useState, type ReactNode } from 'react';

type Image = Record<string, unknown>;

function label(image: Image) {
  return String(image.display_name ?? image.name ?? image.image_id ?? image.id ?? '');
}

/** Color de cada distribución con su inicial; no se incluyen logotipos de terceros. */
export function SystemLogo({ name }: { name: string }) {
  const system = /ubuntu|debian|alma|rocky|fedora|centos|windows/i.exec(name)?.[0].toLowerCase();
  return (
    <span className="hp-system-logo" data-system={system} aria-hidden="true">
      {(name.trim()[0] ?? '?').toUpperCase()}
    </span>
  );
}

/** hPanel composition: one card with a tab per kind of change. Both panels stay mounted so a
 * half-written confirmation survives switching tabs. */
export function SystemTabs({
  system,
  applications,
}: {
  system: ReactNode;
  applications: ReactNode;
}) {
  const [tab, setTab] = useState<'system' | 'applications'>('system');
  return (
    <>
      <div className="hp-tabs" role="tablist" aria-label="Tipo de cambio">
        {(
          [
            ['system', 'Sistema operativo'],
            ['applications', 'Aplicaciones'],
          ] as const
        ).map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={'hp-tab-' + id}
            aria-controls={'hp-panel-' + id}
            aria-selected={tab === id}
            onClick={() => setTab(id)}
          >
            {name}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id="hp-panel-system"
        aria-labelledby="hp-tab-system"
        hidden={tab !== 'system'}
      >
        {system}
      </div>
      <div
        role="tabpanel"
        id="hp-panel-applications"
        aria-labelledby="hp-tab-applications"
        hidden={tab !== 'applications'}
      >
        {applications}
      </div>
    </>
  );
}

export function ImageGrid({
  images,
  current,
  selected,
  selectable,
  failed,
  onSelect,
}: {
  images: Image[];
  current: string;
  selected: string;
  selectable: boolean;
  failed: boolean;
  onSelect: (imageId: string) => void;
}) {
  const [search, setSearch] = useState('');
  if (failed) return <p role="status">No se pudo consultar el catálogo de sistemas.</p>;
  const allowed = images.filter((image) => image.enabled !== false && image.authorized !== false);
  if (!allowed.length) return <p role="status">No hay imágenes disponibles.</p>;
  const wanted = search.trim().toLowerCase();
  const shown = allowed.filter((image) =>
    [image.display_name, image.name, image.distribution, image.version, image.image_id].some(
      (value) =>
        String(value ?? '')
          .toLowerCase()
          .includes(wanted),
    ),
  );
  return (
    <div className="hp-image-picker">
      <label className="schema-field">
        Buscar imagen
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Distribución o versión"
        />
      </label>
      <ul className="hp-image-grid" aria-label="Sistemas operativos disponibles">
        {shown.map((image) => {
          const id = String(image.image_id ?? image.id);
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={selected === id}
                disabled={!selectable}
                onClick={() => onSelect(selected === id ? '' : id)}
              >
                <SystemLogo name={label(image)} />
                <strong>{label(image)}</strong>
                {typeof image.version === 'string' && !label(image).includes(image.version) && (
                  <span>{image.version}</span>
                )}
                {current === id && <em>Actual</em>}
              </button>
            </li>
          );
        })}
      </ul>
      {!shown.length && <p role="status">Ninguna imagen coincide con la búsqueda.</p>}
      <small>La compatibilidad se valida antes de reinstalar.</small>
    </div>
  );
}
