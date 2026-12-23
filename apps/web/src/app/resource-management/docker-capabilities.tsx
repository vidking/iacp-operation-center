import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Search } from 'lucide-react';
import { useApplications } from '../query';
import { ProductLogo } from '../provisioning/catalog-components';
import { records } from './evidence-model';

const categories: Record<string, string> = {
  hermes: 'IA/ML',
  openclaw: 'IA/ML',
  n8n: 'Automatización',
  nextcloud: 'Almacenamiento y archivos',
};

export function DockerCatalogPanel({
  connectionId,
  instanceId,
}: {
  connectionId: string | null;
  /** Servidor donde instalar; sin él, el asistente crea uno nuevo. */
  instanceId?: string;
}) {
  const applications = useApplications(connectionId, true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const items = records(applications.data?.items).filter(
    (item) =>
      typeof item.application_id === 'string' &&
      item.application_id !== 'kvm' &&
      item.enabled !== false,
  );
  const matching = items.filter((item) =>
    String(item.display_name ?? item.name ?? item.application_id)
      .toLowerCase()
      .includes(query.trim().toLowerCase()),
  );
  const categoryOf = (item: Record<string, unknown>) =>
    categories[String(item.application_id)] ?? 'Otras';
  const shown = category ? matching.filter((item) => categoryOf(item) === category) : matching;
  return (
    <section className="hp-catalog" aria-label="Catálogo Docker">
      <label className="hp-catalog-search">
        <Search size={18} aria-hidden="true" />
        <input
          aria-label="Buscar aplicaciones"
          placeholder="Buscar"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <div className="hp-pills" role="group" aria-label="Categorías">
        <button type="button" aria-pressed={!category} onClick={() => setCategory('')}>
          Todo ({matching.length})
        </button>
        {[...new Set(matching.map(categoryOf))].map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={category === name}
            onClick={() => setCategory(name)}
          >
            {name} ({matching.filter((item) => categoryOf(item) === name).length})
          </button>
        ))}
      </div>
      {applications.isPending && <p role="status">Cargando catálogo…</p>}
      {applications.isError && (
        <p role="alert">
          No se pudo cargar el catálogo.{' '}
          <button
            type="button"
            className="button button-small"
            onClick={() => void applications.refetch()}
          >
            Reintentar
          </button>
        </p>
      )}
      {applications.isSuccess && shown.length === 0 && <p role="status">No hay resultados.</p>}
      <div className="hp-catalog-grid">
        {shown.map((item) => {
          const id = String(item.application_id);
          const name = String(item.display_name ?? item.name ?? id);
          return (
            <article key={id} className="hp-catalog-card">
              <header>
                <ProductLogo productId={id} label={name} />
                <h3>{name}</h3>
              </header>
              <p>{typeof item.description === 'string' ? item.description : ''}</p>
              <Link
                className="button button-small"
                to="/app/provisioning"
                search={{
                  product: id,
                  source: 'instances',
                  mode: 'customer',
                  ...(instanceId ? { instance: instanceId } : {}),
                }}
                aria-label={`Seleccionar ${name}`}
              >
                Seleccionar
              </Link>
            </article>
          );
        })}
      </div>
      {items.length > 0 && (
        <p className="hp-catalog-note">
          {instanceId
            ? 'La aplicación se instala en este servidor.'
            : 'La aplicación se instala en un servidor nuevo.'}
        </p>
      )}
    </section>
  );
}
