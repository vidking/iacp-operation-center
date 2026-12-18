import { useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Globe } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '@iacoc/api-client';
import type {
  DomainAvailability,
  DomainDelegationOffer,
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
  'verify-primary': (fqdn) => `¿Verificar ${fqdn} y registrarlo en IACP como dominio principal?`,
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
          {busy ? 'Consultando IACP…' : 'Consultar disponibilidad'}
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
  onApply,
  operationPending = false,
}: {
  connectionId: string;
  serviceId: string;
  canOperate: boolean;
  managed?: boolean;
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
      return `${result.domain}: vinculado. Crea los registros DNS indicados y verifica.`;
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
      const records = result.remove_external_records
        ? ' · IACP indica retirar los registros DNS externos.'
        : '';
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
                {data.primary.address ?? 'No publicada'} · TLS verificado{' '}
                {formatRemoteDate(data.primary.tls_verified_at)}
              </p>
            </div>
          ) : (
            <p className="muted-copy">IACP no publica un dominio administrado.</p>
          )}
          <p className="muted-copy">
            Principal activo: {data.active_primary?.fqdn ?? 'No publicado'}
          </p>
          {data.domains.length === 0 ? (
            <EvidenceState
              title="Sin dominios externos"
              reason="IACP no publica dominios externos para este servicio."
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
            />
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
            {busy ? 'Solicitando a IACP…' : 'Vincular dominio externo'}
          </button>
        </form>
      ) : null}
    </section>
  );
}

function ExternalDomainCard({
  domain,
  allowed,
  busy,
  onVerify,
  onDetach,
  managed,
  onApply,
}: {
  domain: ExternalDomain;
  allowed: boolean;
  busy: boolean;
  onVerify: (domain: ExternalDomain, action: DomainVerificationAction) => void;
  onDetach: (domain: ExternalDomain) => void;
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
              verificaciones de redirección, alias y principal solo comprueban lo ya publicado.
            </p>
          )
        : null}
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
                      `¿${label} para ${domain.fqdn}? IACP comprobará el resultado de la publicación.`,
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
    </article>
  );
}
