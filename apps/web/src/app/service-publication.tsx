import { Activity, Globe2, ShieldCheck } from 'lucide-react';
import { EvidenceState } from './components';

type RemoteRecord = Record<string, unknown>;

function asRecord(value: unknown): RemoteRecord | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as RemoteRecord)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function statusText(value: unknown): string {
  const status = text(value);
  if (!status) return 'No publicado';
  const labels: Record<string, string> = {
    action_required: 'Requiere acción',
    awaiting_authentication: 'Autorización pendiente',
    awaiting_customer: 'Pendiente del cliente',
    blocked: 'Bloqueado',
    degraded: 'Degradado',
    failed: 'Fallido',
    pending: 'Pendiente',
    published: 'Publicado',
    ready: 'Disponible',
    removed: 'Retirado',
    verified: 'Verificado',
  };
  return labels[status.toLowerCase()] ?? status;
}

function httpsUrl(value: unknown): string | null {
  const candidate = text(value);
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function DetailValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-fact">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function ServicePublicationPanel({
  publication: rawPublication,
  domains: rawDomains,
}: {
  publication: unknown;
  domains: unknown;
}) {
  const publication = asRecord(rawPublication);
  if (!publication) return null;
  const fields: Array<[string, string]> = [
    ['Infraestructura', 'infrastructure_status'],
    ['Aplicación', 'application_status'],
    ['DNS', 'dns_status'],
    ['TLS', 'tls_status'],
    ['Autenticación', 'authentication_status'],
    ['Inferencia', 'inference_status'],
    ['Acceso web', 'web_access_status'],
    ['Entrega', 'delivery_status'],
    ['IP pública', 'public_ip'],
    ['Dominio principal', 'fqdn'],
    ['Proveedor', 'provider_summary'],
    ['Modelo', 'model_summary'],
  ];
  const values = fields.flatMap(([label, key]) => {
    const value = text(publication[key]);
    return value ? [{ label, value: key.endsWith('_status') ? statusText(value) : value }] : [];
  });
  const primaryUrl = httpsUrl(publication.public_url);
  const domains = Array.isArray(rawDomains)
    ? rawDomains.map(asRecord).filter((item): item is RemoteRecord => item !== null)
    : [];
  return (
    <section className="detail-section" aria-label="Publicación y estado del servicio">
      <div className="detail-section-heading">
        <span className="eyebrow">PUBLICACIÓN</span>
        <strong>DNS, acceso y proveedor</strong>
      </div>
      {values.length ? (
        <div className="detail-fact-grid">
          {values.map(({ label, value }) => (
            <DetailValue key={label} label={label} value={value} />
          ))}
        </div>
      ) : (
        <EvidenceState
          title="Estado de publicación no disponible"
          reason="IACP no publicó dimensiones verificables para este servicio."
        />
      )}
      {primaryUrl ? (
        <div className="published-link-list">
          <a href={primaryUrl} target="_blank" rel="noreferrer noopener">
            <span>Dominio principal</span>
            <strong>{primaryUrl}</strong>
            <Globe2 size={15} />
          </a>
        </div>
      ) : null}
      {domains.length ? (
        <div className="service-domain-list" aria-label="Dominios asociados">
          {domains.map((domain, index) => {
            const accessUrl = httpsUrl(domain.access_url);
            const fqdn = text(domain.fqdn) ?? `Dominio ${index + 1}`;
            return (
              <article className="service-domain-row" key={text(domain.domain_id) ?? fqdn}>
                <Globe2 size={15} aria-hidden="true" />
                <div>
                  <strong>{fqdn}</strong>
                  <span>
                    DNS: {statusText(domain.status)} · TLS: {statusText(domain.tls_status)}
                    {text(domain.web_mode) ? ` · ${text(domain.web_mode)}` : ''}
                  </span>
                </div>
                {accessUrl ? (
                  <a href={accessUrl} target="_blank" rel="noreferrer noopener">
                    Abrir HTTPS
                  </a>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function countSummary(value: unknown): string {
  const counts = asRecord(value);
  if (!counts) return 'No publicado';
  const entries = Object.entries(counts).filter(
    ([key, count]) => key && typeof count === 'number' && Number.isFinite(count),
  );
  return entries.length
    ? entries.map(([key, count]) => `${key}: ${count}`).join(' · ')
    : 'Sin datos';
}

export function ServiceProvisioningPanel({
  observability,
  state = 'ready',
}: {
  observability: unknown;
  state?: 'disabled' | 'pending' | 'error' | 'ready';
}) {
  const root = asRecord(observability);
  const provisioning = asRecord(root?.service_provisioning);
  if (!provisioning) {
    return (
      <section className="detail-section" aria-label="Observabilidad de aplicaciones">
        <EvidenceState
          title={
            state === 'error'
              ? 'No se pudo consultar la observabilidad'
              : state === 'disabled'
                ? 'Conecta una fuente IACP'
                : 'Observabilidad de aplicaciones no publicada'
          }
          reason={
            state === 'error'
              ? 'La lectura LIVE falló; no se reemplaza con datos de muestra.'
              : state === 'disabled'
                ? 'Selecciona una conexión validada para consultar métricas reales.'
                : state === 'pending'
                  ? 'Consultando los datos publicados por IACP.'
                  : 'La fuente no publicó métricas de servicios; no se estiman valores.'
          }
          tone={state === 'error' ? 'warning' : 'neutral'}
        />
      </section>
    );
  }
  return (
    <section className="detail-section" aria-label="Observabilidad de aplicaciones">
      <div className="detail-section-heading">
        <span className="eyebrow">OBSERVABILIDAD</span>
        <strong>Servicios y reconciliación</strong>
        <Activity size={16} aria-hidden="true" />
      </div>
      <div className="detail-fact-grid">
        <DetailValue
          label="Servicios publicados"
          value={
            typeof provisioning.services_total === 'number'
              ? String(provisioning.services_total)
              : 'No publicado'
          }
        />
        <DetailValue
          label="Trabajos activos"
          value={
            typeof provisioning.active_jobs === 'number'
              ? String(provisioning.active_jobs)
              : 'No publicado'
          }
        />
        <DetailValue label="Estados de servicio" value={countSummary(provisioning.status_counts)} />
        <DetailValue
          label="Estados de trabajos"
          value={countSummary(provisioning.job_status_counts)}
        />
        <DetailValue
          label="Publicaciones DNS"
          value={countSummary(provisioning.dns_status_counts)}
        />
        <DetailValue
          label="Certificados TLS"
          value={countSummary(provisioning.tls_status_counts)}
        />
        <DetailValue
          label="Autenticación pendiente"
          value={countSummary(provisioning.waiting_for_counts)}
        />
      </div>
      <p className="muted-copy">
        <ShieldCheck size={14} aria-hidden="true" /> Consumo de AI Router: no publicado por IACP.
      </p>
    </section>
  );
}
