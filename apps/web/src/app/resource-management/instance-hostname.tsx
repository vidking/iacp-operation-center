import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { apiClient } from '@iacoc/api-client';

const pattern = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/;

/** Hostname real del sistema operativo; la misma consulta alimenta Resumen y Ajustes. */
export function useInstanceHostname(connectionId: string, instanceId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['instance-hostname', connectionId, instanceId],
    queryFn: ({ signal }) => apiClient.getInstanceHostname(connectionId, instanceId, signal),
    enabled,
    retry: false,
  });
}

/** Fila «Nombre de host» de Ajustes: cambia el hostname del sistema operativo. */
export function InstanceHostname({
  connectionId,
  instanceId,
  csrf,
}: {
  connectionId: string;
  instanceId: string;
  csrf?: string;
}) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const key = ['instance-hostname', connectionId, instanceId];
  const current = useInstanceHostname(connectionId, instanceId, true);
  const change = useMutation({
    mutationFn: (hostname: string) =>
      apiClient.setInstanceHostname(connectionId, instanceId, hostname, csrf!),
    onSuccess: (result) => {
      client.setQueryData(key, result);
      setEditing(false);
    },
  });
  const name = current.data?.item.hostname;
  const value = draft.trim().toLowerCase();
  const valid = value.length <= 64 && pattern.test(value);
  return (
    <>
      <span className="hp-row-text">
        <strong>Nombre de host</strong>
        <small>
          {name
            ? `Tu nombre de host actual es ${name}.`
            : current.isError
              ? 'No se pudo consultar. El servidor debe estar encendido.'
              : 'Consultando…'}
        </small>
        {editing && (
          <form
            className="hp-inline-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (valid && csrf) change.mutate(value);
            }}
          >
            <label>
              Nuevo nombre de host
              <input
                value={draft}
                maxLength={64}
                autoComplete="off"
                spellCheck={false}
                placeholder="web.ejemplo.com"
                onChange={(event) => setDraft(event.target.value)}
              />
            </label>
            <button className="hp-outline" disabled={!valid || !csrf || change.isPending}>
              {change.isPending ? 'Guardando…' : 'Guardar'}
            </button>
            {draft && !valid && <small role="alert">Usa letras, números, guiones y puntos.</small>}
            {change.isError && (
              <small role="alert">
                No se pudo cambiar. Comprueba que el servidor esté encendido.
              </small>
            )}
          </form>
        )}
      </span>
      <button
        type="button"
        className="hp-outline"
        aria-label="Cambiar: Nombre de host"
        disabled={!csrf || !name}
        onClick={() => {
          setDraft(name ?? '');
          change.reset();
          setEditing((open) => !open);
        }}
      >
        {editing ? 'Cancelar' : 'Cambiar'}
      </button>
    </>
  );
}
