import { ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ApiError,
  apiClient,
  type FirewallRuleDraft,
  type InstanceFirewallChange,
} from '@iacoc/api-client';
import { useInstanceMaintenance } from '../query';

type FirewallRule = FirewallRuleDraft & { rule_id: string };
type FirewallState = {
  instance_id: string;
  scope: 'guest';
  enabled: boolean;
  default_inbound: 'accept' | 'drop';
  rules: FirewallRule[];
  active: boolean;
  changed?: boolean;
  protected_ports: number[];
  capabilities?: Record<string, boolean>;
};

export function InstanceFirewall({
  connectionId,
  instanceId,
  enabled,
  csrf,
}: {
  connectionId: string;
  instanceId: string;
  enabled: boolean;
  csrf?: string;
}) {
  const queryClient = useQueryClient();
  const listing = useInstanceMaintenance(connectionId, instanceId, 'firewall', enabled);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [started, setStarted] = useState(false);
  const [enabledDraft, setEnabledDraft] = useState<boolean>();
  const [defaultDraft, setDefaultDraft] = useState<'accept' | 'drop'>();
  const state = listing.isError ? undefined : (listing.data?.item as FirewallState | undefined);
  const capabilities = state?.capabilities ?? {};

  async function change(input: InstanceFirewallChange, confirmText: string) {
    if (!csrf || !enabled || !state || busy || submitting.current || listing.isFetching)
      return false;
    if (!window.confirm(confirmText)) return false;
    submitting.current = true;
    setBusy(true);
    setError('');
    setNotice('Aplicando el cambio al firewall…');
    try {
      const response = await apiClient.changeFirewall(connectionId, instanceId, input, csrf);
      queryClient.setQueryData(
        ['instance-maintenance', connectionId, instanceId, 'firewall', undefined],
        response,
      );
      setEnabledDraft(undefined);
      setDefaultDraft(undefined);
      setNotice(
        response.item.changed === true
          ? 'Firewall actualizado.'
          : response.item.changed === false
            ? 'La configuración ya estaba aplicada.'
            : 'Revisa la configuración del firewall.',
      );
      return true;
    } catch (cause) {
      const code = cause instanceof ApiError ? cause.code : 'FIREWALL_RESPONSE_UNCERTAIN';
      setError(firewallMessage(code));
      setNotice('');
      await listing.refetch();
      return false;
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const canChangeSettings = Boolean(csrf && capabilities.setFirewall);
  const canAdd = Boolean(csrf && capabilities.addFirewallRule);
  const canUpdate = Boolean(csrf && capabilities.updateFirewallRule);
  const canRemove = Boolean(csrf && capabilities.removeFirewallRule);

  return (
    <section className="instance-firewall" aria-label="Firewall del sistema operativo">
      <header className="instance-firewall-heading">
        <div>
          <h3>Firewall del sistema operativo</h3>
          <p>Elige qué tráfico puede llegar a tu servidor.</p>
        </div>
        <span
          className={'instance-firewall-state' + (state?.enabled && state.active ? ' is-on' : '')}
        >
          {state
            ? state.enabled && state.active
              ? 'Activo'
              : state.enabled
                ? 'No activo'
                : 'Desactivado'
            : 'Consultando'}
        </span>
      </header>

      {listing.isPending && <p role="status">Consultando reglas…</p>}
      {listing.isError && (
        <div className="ssh-keys-denied" role="alert">
          <strong>
            {listing.error instanceof ApiError &&
            listing.error.code === 'SERVICE_MANAGEMENT_NOT_GRANTED'
              ? 'El propietario administra el sistema operativo de este servicio.'
              : listing.error instanceof ApiError &&
                  listing.error.code === 'GUEST_FIREWALL_UNSUPPORTED'
                ? 'El sistema operativo de este VPS no admite firewall.'
                : listing.error instanceof ApiError && listing.error.status === 403
                  ? 'Tu sesión no tiene permiso para consultar el firewall de este recurso.'
                  : 'No se pudo consultar el firewall.'}
          </strong>
          {listing.error instanceof ApiError && <code>{listing.error.code}</code>}
        </div>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}

      {state && !started && !state.enabled && state.rules.length === 0 && canChangeSettings && (
        <div className="hp-empty">
          <ShieldCheck size={40} aria-hidden="true" />
          <strong>Crea un cortafuegos para proteger tu VPS</strong>
          <p>Añade reglas para elegir qué tráfico puede llegar a tu servidor y después actívalo.</p>
          <button type="button" className="hp-primary" onClick={() => setStarted(true)}>
            + Crear cortafuegos
          </button>
        </div>
      )}
      {state && (started || state.enabled || state.rules.length > 0 || !canChangeSettings) && (
        <>
          <dl className="resource-facts instance-firewall-facts">
            <div>
              <dt>Política de entrada</dt>
              <dd>
                {state.default_inbound === 'drop' ? 'Bloquear por defecto' : 'Permitir por defecto'}
              </dd>
            </div>
            <div>
              <dt>Reglas</dt>
              <dd>{state.rules.length}</dd>
            </div>
            <div>
              <dt>Puertos protegidos</dt>
              <dd>
                {state.protected_ports.length ? state.protected_ports.join(', ') : 'Sin datos'}
              </dd>
            </div>
          </dl>

          <form
            className="instance-firewall-settings"
            onSubmit={(event) => {
              event.preventDefault();
              const nextEnabled = enabledDraft ?? state.enabled;
              const nextDefault = defaultDraft ?? state.default_inbound;
              void change(
                {
                  action: 'settings',
                  enabled: nextEnabled,
                  defaultInbound: nextDefault,
                  confirm: true,
                },
                '¿Aplicar la política de firewall? SSH y los puertos web se conservan.',
              );
            }}
          >
            <label>
              Estado del firewall
              <select
                value={String(enabledDraft ?? state.enabled)}
                disabled={!canChangeSettings || busy || listing.isFetching}
                onChange={(event) => setEnabledDraft(event.target.value === 'true')}
              >
                <option value="true">Activado</option>
                <option value="false">Desactivado</option>
              </select>
            </label>
            <label>
              Conexiones entrantes no coincidentes
              <select
                value={defaultDraft ?? state.default_inbound}
                disabled={!canChangeSettings || busy || listing.isFetching}
                onChange={(event) => setDefaultDraft(event.target.value as 'accept' | 'drop')}
              >
                <option value="drop">Bloquear</option>
                <option value="accept">Permitir</option>
              </select>
            </label>
            <button
              type="submit"
              className="button button-small button-primary"
              disabled={
                !canChangeSettings ||
                busy ||
                listing.isFetching ||
                ((enabledDraft ?? state.enabled) === state.enabled &&
                  (defaultDraft ?? state.default_inbound) === state.default_inbound)
              }
            >
              Aplicar política
            </button>
          </form>

          {state.enabled && state.default_inbound === 'drop' && (
            <p className="instance-firewall-note">
              SSH y HTTP/HTTPS están siempre protegidos. Los puertos de Docker también siguen la
              política entrante.
            </p>
          )}

          <div className="instance-firewall-rules-heading">
            <div>
              <h4>Reglas de entrada</h4>
              <p>Las reglas se evalúan en el orden mostrado.</p>
            </div>
            <button
              type="button"
              className="button button-small"
              disabled={busy || listing.isFetching}
              onClick={() => void listing.refetch()}
            >
              Actualizar reglas
            </button>
          </div>

          {state.rules.length === 0 ? (
            <p className="instance-firewall-empty">No hay reglas personalizadas.</p>
          ) : (
            <div
              className="resource-table-scroll"
              role="region"
              aria-label="Reglas del firewall"
              tabIndex={0}
            >
              <table className="resource-table instance-firewall-table">
                <thead>
                  <tr>
                    <th>Acción</th>
                    <th>Protocolo</th>
                    <th>Puerto</th>
                    <th>Origen</th>
                    <th>Comentario</th>
                    <th>Administrar</th>
                  </tr>
                </thead>
                <tbody>
                  {state.rules.map((rule, index) => (
                    <tr key={rule.rule_id}>
                      <td>
                        <span className={'firewall-rule-action ' + rule.action}>
                          {rule.action === 'accept' ? 'Permitir' : 'Bloquear'}
                        </span>
                      </td>
                      <td>{rule.protocol.toUpperCase()}</td>
                      <td>
                        {rule.port}
                        {rule.port_end && rule.port_end !== rule.port ? '–' + rule.port_end : ''}
                      </td>
                      <td>{rule.source || 'Cualquiera'}</td>
                      <td>{rule.comment || '—'}</td>
                      <td>
                        <div className="resource-actions">
                          {canUpdate && (
                            <details className="firewall-inline-edit">
                              <summary>Editar</summary>
                              <FirewallRuleForm
                                key={JSON.stringify(rule)}
                                initial={rule}
                                protectedPorts={state.protected_ports}
                                disabled={busy || listing.isFetching}
                                onSave={(draft) =>
                                  change(
                                    {
                                      action: 'updateRule',
                                      ruleId: rule.rule_id,
                                      rule: draft,
                                      confirm: true,
                                    },
                                    `¿Actualizar la regla ${index + 1}? Puede tardar mientras se aplica y verifica.`,
                                  )
                                }
                              />
                            </details>
                          )}
                          {canRemove && (
                            <button
                              type="button"
                              className="button button-small button-danger"
                              disabled={busy || listing.isFetching}
                              onClick={() =>
                                void change(
                                  { action: 'removeRule', ruleId: rule.rule_id, confirm: true },
                                  `¿Eliminar la regla ${index + 1} ?`,
                                )
                              }
                            >
                              Eliminar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {canAdd && (
            <details className="resource-editor instance-firewall-add">
              <summary>Añadir regla</summary>
              <FirewallRuleForm
                protectedPorts={state.protected_ports}
                disabled={busy || listing.isFetching}
                onSave={(rule) =>
                  change(
                    { action: 'addRule', rule, confirm: true },
                    '¿Añadir esta regla al firewall del sistema operativo?',
                  )
                }
              />
            </details>
          )}

          {!csrf && (
            <p>Tu rol permite consultar el firewall; las modificaciones requieren Administrator.</p>
          )}
          <small className="instance-firewall-observed">
            Consulta actualizada:{' '}
            {listing.dataUpdatedAt ? new Date(listing.dataUpdatedAt).toLocaleString() : 'Sin datos'}
          </small>
        </>
      )}
    </section>
  );
}

function FirewallRuleForm({
  initial,
  protectedPorts,
  disabled,
  onSave,
}: {
  initial?: FirewallRule;
  protectedPorts: number[];
  disabled: boolean;
  onSave: (rule: FirewallRuleDraft) => Promise<boolean>;
}) {
  const [action, setAction] = useState<'accept' | 'drop'>(initial?.action ?? 'accept');
  const [protocol, setProtocol] = useState<'tcp' | 'udp'>(initial?.protocol ?? 'tcp');
  const [port, setPort] = useState(String(initial?.port ?? ''));
  const [portEnd, setPortEnd] = useState(String(initial?.port_end ?? ''));
  const [source, setSource] = useState(initial?.source ?? '');
  const [comment, setComment] = useState(initial?.comment ?? '');
  const [busy, setBusy] = useState(false);
  const start = Number(port);
  const end = portEnd ? Number(portEnd) : start;
  const touchesProtected =
    action === 'drop' &&
    protocol === 'tcp' &&
    protectedPorts.some((protectedPort) => protectedPort >= start && protectedPort <= end);

  return (
    <form
      className="instance-firewall-rule-form"
      onSubmit={async (event) => {
        event.preventDefault();
        const rule: FirewallRuleDraft = {
          action,
          protocol,
          port: start,
          port_end: portEnd ? end : null,
          source: source.trim() || null,
          comment: comment.trim(),
        };
        setBusy(true);
        const accepted = await onSave(rule);
        setBusy(false);
        if (accepted && !initial) {
          setPort('');
          setPortEnd('');
          setSource('');
          setComment('');
        }
      }}
    >
      <label>
        Acción
        <select
          value={action}
          disabled={disabled || busy}
          onChange={(event) => setAction(event.target.value as 'accept' | 'drop')}
        >
          <option value="accept">Permitir</option>
          <option value="drop">Bloquear</option>
        </select>
      </label>
      <label>
        Protocolo
        <select
          value={protocol}
          disabled={disabled || busy}
          onChange={(event) => setProtocol(event.target.value as 'tcp' | 'udp')}
        >
          <option value="tcp">TCP</option>
          <option value="udp">UDP</option>
        </select>
      </label>
      <label>
        Puerto inicial
        <input
          type="number"
          min={1}
          max={65535}
          required
          value={port}
          disabled={disabled || busy}
          onChange={(event) => setPort(event.target.value)}
        />
      </label>
      <label>
        Puerto final (opcional)
        <input
          type="number"
          min={start || 1}
          max={65535}
          value={portEnd}
          disabled={disabled || busy}
          onChange={(event) => setPortEnd(event.target.value)}
        />
      </label>
      <label>
        IP o red de origen
        <input
          value={source}
          maxLength={49}
          placeholder="Cualquiera"
          disabled={disabled || busy}
          onChange={(event) => setSource(event.target.value)}
        />
      </label>
      <label>
        Comentario
        <input
          value={comment}
          maxLength={100}
          disabled={disabled || busy}
          onChange={(event) => setComment(event.target.value)}
        />
      </label>
      {touchesProtected && (
        <p className="form-error" role="alert">
          Esta regla bloquearía un puerto protegido ({protectedPorts.join(', ')}). Cambia el rango o
          permite el tráfico.
        </p>
      )}
      <button
        type="submit"
        className="button button-small button-primary"
        disabled={
          disabled ||
          busy ||
          !Number.isInteger(start) ||
          start < 1 ||
          start > 65535 ||
          !Number.isInteger(end) ||
          end < start ||
          end > 65535 ||
          touchesProtected
        }
      >
        {busy ? 'Aplicando…' : initial ? 'Aplicar cambios' : 'Crear regla'}
      </button>
    </form>
  );
}

function firewallMessage(code: string): string {
  const messages: Record<string, string> = {
    FIREWALL_PROTECTED_PORT: 'No se aceptó la regla porque afecta un puerto protegido.',
    FIREWALL_ROLLED_BACK: 'Se revirtió el cambio porque SSH dejó de responder.',
    FIREWALL_APPLY_FAILED: 'El sistema rechazó la regla; se conservó la configuración anterior.',
    GUEST_FIREWALL_UNSUPPORTED: 'El sistema operativo de esta instancia no admite este firewall.',
    GUEST_FIREWALL_RULE_INVALID: 'El rango, origen o protocolo no es válido.',
    GUEST_FIREWALL_RULE_NOT_FOUND: 'La regla ya no existe. Actualiza.',
    INSTANCE_SNAPSHOT_IN_PROGRESS:
      'Hay una operación de snapshot activa; vuelve a intentar después de su cierre.',
    INSTANCE_PROTECTED: 'Este VPS está protegido frente a cambios de firewall.',
    FIREWALL_RESPONSE_UNCERTAIN:
      'La respuesta no confirmó el resultado. Actualiza el estado antes de volver a intentar.',
  };
  return (
    messages[code] ?? `No se confirmó el cambio (${code}). Actualiza el estado antes de reintentar.`
  );
}
