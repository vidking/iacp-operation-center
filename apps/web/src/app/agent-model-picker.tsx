import { useState } from 'react';
import type { useAgentModelDiscovery } from './agent-model-discovery';

export function AgentModelPicker({
  models,
  recommended,
  value,
  onChange,
  lookup,
  byok,
}: {
  models: string[];
  recommended: string[];
  value: string;
  onChange(value: string): void;
  lookup: ReturnType<typeof useAgentModelDiscovery>;
  byok: boolean;
}) {
  const [search, setSearch] = useState('');
  const matches = models.filter((id) => id.toLowerCase().includes(search.trim().toLowerCase()));
  const preferred = matches.filter((id) => recommended.includes(id));
  const remaining = matches.filter((id) => !recommended.includes(id));
  return (
    <fieldset className="schema-field-block agent-model-picker">
      <legend>Elige un modelo</legend>
      {byok && (
        <button
          className="button button-secondary"
          type="button"
          disabled={!lookup.available || lookup.pending}
          onClick={() => {
            onChange('');
            void lookup.load();
          }}
        >
          {lookup.pending ? 'Consultando modelos…' : 'Validar clave y consultar modelos'}
        </button>
      )}
      {lookup.error && <p role="alert">{lookup.error}</p>}
      <p role="status">
        {byok
          ? lookup.data?.verified
            ? lookup.data.models.length
              ? 'Clave aceptada. Modelos disponibles para esta cuenta.'
              : 'La cuenta no devolvió modelos disponibles.'
            : lookup.data
              ? 'IACP no pudo verificar la lista. Las recomendaciones no acreditan acceso a tu cuenta.'
              : 'Las recomendaciones de IACP no acreditan acceso a tu cuenta.'
          : 'Modelos publicados por IACP para esta modalidad de acceso.'}
      </p>
      {models.length > 0 && (
        <>
          <label className="schema-field">
            Buscar un modelo
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="schema-field">
            Modelo
            <select
              value={matches.includes(value) ? value : ''}
              onChange={(event) => onChange(event.target.value)}
            >
              <option value="">Selecciona un modelo</option>
              {preferred.length > 0 && (
                <optgroup label="Modelos recomendados">
                  {preferred.map((id) => (
                    <option key={id}>{id}</option>
                  ))}
                </optgroup>
              )}
              {remaining.length > 0 && (
                <optgroup
                  label={lookup.data?.verified ? 'Disponibles en tu cuenta' : 'Catálogo de IACP'}
                >
                  {remaining.map((id) => (
                    <option key={id}>{id}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          {matches.length === 0 && <p>No hay modelos para esta búsqueda.</p>}
        </>
      )}
    </fieldset>
  );
}
