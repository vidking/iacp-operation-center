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
      <legend>Modelo de IA</legend>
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
              ? 'Clave aceptada. Modelos devueltos para esta cuenta.'
              : 'La cuenta no devolvió modelos.'
            : lookup.data
              ? 'El descubrimiento no quedó verificado. Las opciones del catálogo no acreditan acceso a la cuenta.'
              : 'Las recomendaciones del catálogo no acreditan acceso a la cuenta.'
          : 'Modelos publicados para la autorización elegida.'}
      </p>
      {models.length > 0 && (
        <>
          <label className="schema-field">
            Buscar modelo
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
                <optgroup label="Recomendados">
                  {preferred.map((id) => (
                    <option key={id}>{id}</option>
                  ))}
                </optgroup>
              )}
              {remaining.length > 0 && (
                <optgroup
                  label={lookup.data?.verified ? 'Disponibles en la cuenta' : 'Catálogo de IACP'}
                >
                  {remaining.map((id) => (
                    <option key={id}>{id}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          {matches.length === 0 && <p>Sin modelos para esta búsqueda.</p>}
        </>
      )}
    </fieldset>
  );
}
