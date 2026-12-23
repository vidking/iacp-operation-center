import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Globe } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import type {
  DomainAvailability,
  DomainDelegationOffer,
  DomainGrantOffered,
  DomainVerificationAction,
  ServiceDomains,
} from '@iacoc/contracts';
import { DetailFact, EvidenceState } from './components';
import { formatRemoteDate, statusLabel } from './format';
import { useServiceDomains, useSession } from './query';

type ExternalDomain = ServiceDomains['domains'][number];

const verificationLabels: Record<DomainVerificationAction, string> = {
  verify: 'Verificar DNS',
  'verify-redirect': 'Verificar redirección',
  'verify-alias': 'Verificar alias',
  'verify-primary': 'Verificar principal',
  challenge: 'Renovar reto',
};

const confirmations: Partial<Record<DomainVerificationAction, (fqdn: string) => string>> = {
  'verify-primary': (fqdn) => `¿Verificar ${fqdn} y registrarlo como dominio principal?`,
  challenge: (fqdn) =>
    `¿Renovar el reto de ${fqdn}? El valor TXT actual dejará de ser válido y deberá reemplazarse.`,
};

// El código publicado por IACP se muestra literal; solo se añade el mensaje si aporta algo.
function describeError(cause: unknown): string {
  if (!(cause instanceof ApiError)) return 'La solicitud de dominio no pudo completarse.';
  return cause.message === cause.code ? cause.code : `${cause.code}: ${cause.message}`;
}

export function DomainAvailabilityCheck({ connectionId }: { connectionId: string }) {
  const [subdomain, setSubdomain] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<DomainAvailability | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    setError(null);
    try {
      const response = await apiClient.domainAvailability(
        connectionId,
        subdomain.trim().toLowerCase(),
      );
      setResult(response.item);
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="application-provision-form" aria-label="Disponibilidad de subdominio">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">DOMINIOS</span>
          <h3>Disponibilidad de subdominio</h3>
        </div>
        <Globe size={18} />
      </div>
      <form className="form-grid" onSubmit={submit}>
        <label>
          Subdominio
          <input
            value={subdomain}
            onChange={(event) => setSubdomain(event.target.value)}
            maxLength={63}
            required
          />
        </label>
        <button className="button button-secondary form-wide" disabled={busy} type="submit">
          {busy ? 'Consultando…' : 'Consultar disponibilidad'}
        </button>
      </form>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {result ? (
        <p className="muted-copy" role="status">
          {result.fqdn}: {result.available ? 'disponible' : 'no disponible'}.
          {result.provisional ? ' Resultado provisional; la consulta no reserva el nombre.' : ''}
        </p>
      ) : null}
    </section>
  );
}

export function ServiceDomainsPanel({
  connectionId,
  serviceId,
  canOperate,
  managed = false,
  canManageDelegations = false,
  onApply,
  operationPending = false,
}: {
  connectionId: string;
  serviceId: string;
  canOperate: boolean;
  managed?: boolean;
  canManageDelegations?: boolean;
  onApply?: (domainId: string, change: DomainDelegationOffer['action']) => void;
  operationPending?: boolean;
}) {
  const session = useSession();
  const csrfToken = session.data?.csrfToken;
  const queryClient = useQueryClient();
  const domains = useServiceDomains(connectionId, serviceId);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const allowed = Boolean(canOperate && csrfToken);
  // Ante un error de lectura no se conserva el último listado.
  const data = domains.isError ? undefined : domains.data?.item;

  async function mutate(request: (csrf: string) => Promise<string>) {
    if (!allowed || !csrfToken || busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setNotice(await request(csrfToken));
    } catch (cause) {
      setError(describeError(cause));
    } finally {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['service-domains', connectionId, serviceId] }),
        queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId, serviceId] }),
      ]);
      setBusy(false);
    }
  }

  function attach(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const domain = name.trim().toLowerCase().replace(/\.$/, '');
    void mutate(async (csrf) => {
      const { result } = await apiClient.attachServiceDomain(connectionId, serviceId, domain, csrf);
      setName('');
      return `${result.domain}: vinculado. Crea los registros DNS indicados, espera uno o dos minutos y verifica.`;
    });
  }

  function verify(domain: ExternalDomain, action: DomainVerificationAction) {
    const prompt = confirmations[action]?.(domain.fqdn);
    if (prompt && !window.confirm(prompt)) return;
    void mutate(async (csrf) => {
      const { result } = await apiClient.verifyServiceDomain(
        connectionId,
        serviceId,
        domain.domain_id,
        action,
        csrf,
      );
      const tls = result.tls_status ? ` · TLS ${result.tls_status}` : '';
      return `${domain.fqdn}: ${result.status}${tls}`;
    });
  }

  function detach(domain: ExternalDomain) {
    if (!window.confirm(`¿Desvincular ${domain.fqdn} de este servicio?`)) return;
    void mutate(async (csrf) => {
      const { result } = await apiClient.detachServiceDomain(
        connectionId,
        serviceId,
        domain.domain_id,
        true,
        csrf,
      );
      const records = result.remove_external_records ? ' · Retira los registros DNS externos.' : '';
      return `${domain.fqdn}: ${result.status}${records}`;
    });
  }

  return (
    <section className="detail-section" aria-label="Dominios del servicio">
      <div className="detail-section-heading">
        <span className="eyebrow">DOMINIOS</span>
        <strong>Dominios del servicio</strong>
      </div>
      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="muted-copy" role="status">
          {notice}
        </p>
      ) : null}
      {domains.isPending ? <p className="muted-copy">Consultando dominios…</p> : null}
      {domains.isError ? (
        <EvidenceState
          title="Dominios no disponibles"
          tone="warning"
          reason={describeError(domains.error)}
        />
      ) : null}
      {data ? (
        <>
          {data.primary ? (
            <div className="detail-callout">
              <span className="eyebrow">DOMINIO ADMINISTRADO</span>
              <strong>{data.primary.fqdn}</strong>
              <p>
                Estado {statusLabel(data.primary.status)} · Dirección{' '}
                {data.primary.address ?? 'No disponible'} · TLS verificado{' '}
                {formatRemoteDate(data.primary.tls_verified_at)}
              </p>
            </div>
          ) : (
            <p className="muted-copy">Todavía no hay un dominio administrado.</p>
          )}
          <p className="muted-copy">
            Principal activo: {data.active_primary?.fqdn ?? 'No disponible'}
          </p>
          {data.domains.length === 0 ? (
            <EvidenceState
              title="Sin dominios externos"
              reason="Este servicio no admite dominios externos."
            />
          ) : null}
          {data.domains.map((domain) => (
            <ExternalDomainCard
              key={domain.domain_id}
              domain={domain}
              allowed={allowed}
              busy={busy || operationPending}
              managed={managed}
              onApply={onApply}
              onVerify={verify}
              onDetach={detach}
            >
              <DomainDelegations
                connectionId={connectionId}
                serviceId={serviceId}
                domain={domain}
                csrfToken={canManageDelegations ? (csrfToken ?? undefined) : undefined}
              />
            </ExternalDomainCard>
          ))}
        </>
      ) : null}
      {!canOperate ? (
        <p className="muted-copy">
          Las acciones de dominio requieren rol Administrador y un servicio operable.
        </p>
      ) : null}
      {allowed && data ? (
        <form className="form-grid" onSubmit={attach}>
          <label className="form-wide">
            Dominio externo
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="servicio.ejemplo.com"
              maxLength={235}
              required
            />
          </label>
          <button className="button button-primary form-wide" disabled={busy} type="submit">
            {busy ? 'Enviando solicitud…' : 'Vincular dominio externo'}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function DomainDelegations({
  connectionId,
  serviceId,
  domain,
  csrfToken,
}: {
  connectionId: string;
  serviceId: string;
  domain: ExternalDomain;
  csrfToken?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [offer, setOffer] = useState<DomainGrantOffered | null>(null);
  const [showPairingCode, setShowPairingCode] = useState(false);
  const queryClient = useQueryClient();
  const domainId = domain.domain_id;
  const grants = useQuery({
    queryKey: ['domain-grants', connectionId, serviceId, domainId],
    queryFn: () => apiClient.domainGrants(connectionId, serviceId, domainId),
    enabled: open,
    retry: false,
  });
  const activeGrant = grants.data?.items.find((grant) =>
    ['offered', 'claimed', 'running', 'applied', 'unknown'].includes(grant.state),
  );

  async function createOffer(action: DomainDelegationOffer['action'], label: string) {
    if (!csrfToken || busy || activeGrant) return;
    if (
      !window.confirm(
        `¿Autorizar “${label}” para ${domain.fqdn}? Se generará un código temporal para que tu agente solicite la acción. El portal no ejecuta cambios dentro del servidor.`,
      )
    )
      return;
    setBusy(true);
    setNotice('');
    setOffer(null);
    setShowPairingCode(false);
    try {
      const response = await apiClient.offerDomainGrant(
        connectionId,
        serviceId,
        domainId,
        { action, ttl_seconds: 900 },
        csrfToken,
      );
      setOffer(response.result);
      setNotice('Autorización creada. El código solo está disponible en esta vista.');
      await grants.refetch();
    } catch (cause) {
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500;
      setNotice(
        uncertain
          ? 'No se confirmó la respuesta. La autorización puede haberse creado; actualiza antes de solicitar otra.'
          : describeError(cause),
      );
      await grants.refetch();
    } finally {
      setBusy(false);
    }
  }

  async function update(grantId: string, action: 'reconcile' | 'revoke') {
    if (!csrfToken || busy) return;
    const message =
      action === 'reconcile'
        ? '¿Verificar el resultado de esta delegación?'
        : '¿Revocar la concesión de este dominio?';
    if (!window.confirm(message)) return;
    setNotice('');
    setBusy(true);
    try {
      const response =
        action === 'reconcile'
          ? await apiClient.reconcileDomainGrant(
              connectionId,
              serviceId,
              domainId,
              grantId,
              csrfToken,
            )
          : await apiClient.revokeDomainGrant(
              connectionId,
              serviceId,
              domainId,
              grantId,
              true,
              csrfToken,
            );
      setNotice('Estado actual: ' + statusLabel(response.result.state));
    } catch (cause) {
      setNotice(describeError(cause));
    } finally {
      await Promise.all([
        grants.refetch(),
        queryClient.invalidateQueries({ queryKey: ['service-domains', connectionId, serviceId] }),
        queryClient.invalidateQueries({ queryKey: ['service-detail', connectionId, serviceId] }),
      ]);
      setBusy(false);
    }
  }

  return (
    <details onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>Delegaciones DNS</summary>
      {open &&
        (grants.isError ? (
          <p role="alert">{describeError(grants.error)}</p>
        ) : grants.isPending ? (
          <p role="status">Consultando autorizaciones…</p>
        ) : grants.data?.items.length ? (
          <ul>
            {grants.data.items.map((grant) => (
              <li key={grant.grant_id}>
                <strong>{grant.action.replaceAll('-', ' ')}</strong> · {statusLabel(grant.state)} ·
                vence {formatRemoteDate(grant.expires_at)}
                {csrfToken && ['applied', 'unknown'].includes(grant.state) && (
                  <button
                    type="button"
                    className="button button-small"
                    disabled={busy}
                    onClick={() => void update(grant.grant_id, 'reconcile')}
                  >
                    Verificar resultado
                  </button>
                )}
                {csrfToken && ['offered', 'claimed'].includes(grant.state) && (
                  <button
                    type="button"
                    className="button button-small"
                    disabled={busy}
                    onClick={() => void update(grant.grant_id, 'revoke')}
                  >
                    Revocar concesión
                  </button>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p>No hay autorizaciones para este dominio.</p>
        ))}
      {csrfToken && domain.guest_action?.operations.length ? (
        <section className="domain-owner-actions" aria-label="Autorización del propietario">
          <h4>Solicitar acción al agente propietario</h4>
          <p className="muted-copy">
            Se crea un código de un solo uso. Tu agente ejecuta la acción después de reclamarlo; el
            portal no entra al servidor.
          </p>
          <div className="service-row-actions">
            {domain.guest_action.operations.map((operation) => (
              <button
                key={operation.action}
                type="button"
                className="button button-small"
                disabled={busy || Boolean(offer) || Boolean(activeGrant)}
                onClick={() => void createOffer(operation.action, operation.label)}
              >
                {operation.label}
              </button>
            ))}
          </div>
          {activeGrant && !offer ? (
            <p role="status">
              Ya existe una concesión {statusLabel(activeGrant.state)} hasta{' '}
              {formatRemoteDate(activeGrant.expires_at)}. No se emite otra oferta hasta que esta
              termine o se revoque.
            </p>
          ) : null}
          {offer ? (
            <article className="detail-callout" aria-label="Código temporal de delegación DNS">
              <strong>{offer.action.replaceAll('-', ' ')}</strong>
              <p>
                Expira {formatRemoteDate(offer.expires_at)}. No cierres esta vista hasta entregar el
                código al propietario del agente.
              </p>
              <label>
                Código de un solo uso
                <input
                  readOnly
                  type={showPairingCode ? 'text' : 'password'}
                  value={offer.pairing_code}
                  autoComplete="off"
                />
              </label>
              <div className="service-row-actions">
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => setShowPairingCode((visible) => !visible)}
                >
                  {showPairingCode ? 'Ocultar código' : 'Mostrar código'}
                </button>
                <button
                  type="button"
                  className="button button-small"
                  onClick={() =>
                    void navigator.clipboard
                      .writeText(offer.pairing_code)
                      .then(() => setNotice('Código copiado; compártelo solo con el propietario.'))
                      .catch(() => setNotice('El navegador no permitió copiar el código.'))
                  }
                >
                  Copiar código
                </button>
                <button
                  type="button"
                  className="button button-small"
                  onClick={() => {
                    setOffer(null);
                    setShowPairingCode(false);
                  }}
                >
                  Cerrar y ocultar
                </button>
              </div>
            </article>
          ) : null}
        </section>
      ) : null}
      {notice && <p role="status">{notice}</p>}
    </details>
  );
}

function ExternalDomainCard({
  domain,
  allowed,
  busy,
  onVerify,
  onDetach,
  children,
  managed,
  onApply,
}: {
  domain: ExternalDomain;
  allowed: boolean;
  busy: boolean;
  onVerify: (domain: ExternalDomain, action: DomainVerificationAction) => void;
  onDetach: (domain: ExternalDomain) => void;
  children?: ReactNode;
  managed: boolean;
  onApply?: (domainId: string, change: DomainDelegationOffer['action']) => void;
}) {
  const retired = domain.status === 'retired';
  const links = [
    { label: 'acceso', url: domain.access_url },
    { label: 'redirige a', url: domain.redirect_target },
  ].filter((link): link is { label: string; url: string } =>
    Boolean(link.url?.startsWith('https://')),
  );
  return (
    <article className="detail-callout" aria-label={domain.fqdn}>
      <strong>{domain.fqdn}</strong>
      <div className="detail-fact-grid">
        <DetailFact label="Estado" value={statusLabel(domain.status)} />
        <DetailFact label="TLS" value={statusLabel(domain.tls_status)} />
        <DetailFact label="Principal" value={domain.primary ? 'Sí' : 'No'} />
        <DetailFact label="Vence el reto" value={formatRemoteDate(domain.expires_at)} />
        <DetailFact label="DNS verificado" value={formatRemoteDate(domain.verified_at)} />
        <DetailFact
          label="Publicación verificada"
          value={formatRemoteDate(domain.redirect_verified_at)}
        />
      </div>
      {links.length ? (
        <div className="published-link-list">
          {links.map((link) => (
            <a key={link.label} href={link.url} target="_blank" rel="noreferrer noopener">
              <span>{link.label}</span>
              <strong>{link.url}</strong>
              <ArrowUpRight size={15} />
            </a>
          ))}
        </div>
      ) : null}
      {domain.records.length ? (
        <>
          <p>Registros DNS que el cliente debe crear:</p>
          {domain.records.map((record) => (
            <pre className="result-block" key={record.type + record.name}>
              {`Tipo:   ${record.type}\nNombre: ${record.name}\nValor:  ${record.value}\nTTL:    ${record.ttl}`}
            </pre>
          ))}
        </>
      ) : null}
      {domain.guest_action
        ? !managed && (
            <p>
              Operaciones en el invitado (requieren la firma de su propietario):{' '}
              {domain.guest_action.operations.map((operation) => operation.label).join(' · ')}. Las
              verificaciones de redirección, alias y principal solo comprueban lo ya configurado.
            </p>
          )
        : null}
      {allowed && !retired && !domain.verified_at ? (
        <p>
          El DNS tarda en propagarse. Si verificas demasiado pronto, el resultado puede seguir
          fallando hasta 30 minutos.
        </p>
      ) : null}
      {allowed && !retired ? (
        <div className="service-row-actions">
          {onApply &&
            domain.guest_action?.operations.map(({ action, label }) => (
              <button
                key={action}
                type="button"
                className="button button-small button-primary"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      `¿${label} para ${domain.fqdn}? Se comprobará el resultado de la publicación.`,
                    )
                  )
                    onApply(domain.domain_id, action);
                }}
              >
                {label}
              </button>
            ))}
          {(Object.keys(verificationLabels) as DomainVerificationAction[])
            .filter(
              (action) =>
                !managed ||
                action === 'verify' ||
                action === 'challenge' ||
                action === domain.publication_verification,
            )
            .map((action) => (
              <button
                key={action}
                type="button"
                className="button button-small"
                disabled={busy}
                onClick={() => onVerify(domain, action)}
              >
                {verificationLabels[action]}
              </button>
            ))}
          {(!managed || !domain.access_url) && (
            <button
              type="button"
              className="button button-small button-danger"
              disabled={busy}
              onClick={() => onDetach(domain)}
            >
              Desvincular
            </button>
          )}
        </div>
      ) : null}
      {children}
    </article>
  );
}
