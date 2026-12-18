import type { IacpOpenApiComponents } from '@iacoc/api-client';
import { ApiError, apiClient } from '@iacoc/api-client';
import { useState } from 'react';
import { formatRemoteDate, statusLabel } from '../format';

export function ServicePilotCa({
  connectionId,
  serviceId,
}: {
  connectionId: string;
  serviceId: string;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function download() {
    setBusy(true);
    setNotice('');
    try {
      const { item } = await apiClient.servicePilotCa(connectionId, serviceId);
      const url = URL.createObjectURL(new Blob([item.pem], { type: 'application/x-pem-file' }));
      try {
        const link = document.createElement('a');
        link.href = url;
        link.download = 'iacp-pilot-ca.crt';
        link.click();
        setNotice('Huella SHA-256 de la CA: ' + item.fingerprint);
      } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (cause) {
      setNotice(
        cause instanceof ApiError && cause.code === 'SERVICE_NOT_USING_PILOT_CA'
          ? 'IACP indica que este servicio ya no usa la CA del piloto.'
          : 'No se pudo descargar la CA del piloto desde IACP.',
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="domain-publication-panel" aria-label="CA del piloto">
      <header className="domain-publication-heading">
        <div>
          <h3>Certificado de la CA del piloto</h3>
          <p>Certificado público para clientes autorizados que acceden al servicio por IP.</p>
        </div>
        <button
          className="button button-small"
          type="button"
          disabled={busy}
          onClick={() => void download()}
        >
          {busy ? 'Consultando CA…' : 'Descargar certificado CA'}
        </button>
      </header>
      {notice && (
        <p role="status" style={{ overflowWrap: 'anywhere' }}>
          {notice}
        </p>
      )}
    </section>
  );
}

type PublicationStatus = IacpOpenApiComponents['schemas']['PublicationStatus'];
type TlsObservation = NonNullable<PublicationStatus['tls_observation']>;
type AcmeSchedule = NonNullable<PublicationStatus['acme_schedule']>;

export interface DomainPublicationView {
  fqdn?: string;
  dnsStatus?: string;
  tlsStatus?: string;
  webAccessStatus?: string;
  authenticationStatus?: string;
  publicUrl?: string;
  stagingVerifiedAt?: string;
  tlsObservation?: TlsObservation;
  acmeSchedule?: AcmeSchedule;
}

function objectValue(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function textValue(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined;
}

export function issuerLabel(value: unknown): string {
  const issuer = textValue(value);
  if (!issuer) return 'No publicado';
  const normalized = issuer.toLowerCase().replace(/[_\s]+/gu, '-');
  const labels: Record<string, string> = {
    letsencrypt: "Let's Encrypt",
    'lets-encrypt': "Let's Encrypt",
    'letsencrypt-staging': "Let's Encrypt (staging)",
    'google-trust-services': 'Google Trust Services',
    google: 'Google Trust Services',
    'google-staging': 'Google Trust Services (staging)',
    zerossl: 'ZeroSSL',
    'zero-ssl': 'ZeroSSL',
  };
  return labels[normalized] ?? issuer;
}

function publicationRecord(value: unknown): Partial<PublicationStatus> {
  const source = objectValue(value);
  if (!source) return {};
  const tlsObservation = objectValue(source.tls_observation);
  const acmeSchedule = objectValue(source.acme_schedule);
  return {
    fqdn: textValue(source.fqdn),
    dns_status: textValue(source.dns_status),
    tls_status: textValue(source.tls_status),
    web_access_status: textValue(source.web_access_status),
    authentication_status: textValue(source.authentication_status),
    public_url: textValue(source.public_url),
    staging_verified_at: textValue(source.staging_verified_at),
    tls_observation: tlsObservation as TlsObservation | null | undefined,
    acme_schedule: acmeSchedule as AcmeSchedule | null | undefined,
  };
}

export function presentDomainPublication(value: unknown): DomainPublicationView {
  const publication = publicationRecord(value);
  return {
    fqdn: textValue(publication.fqdn),
    dnsStatus: textValue(publication.dns_status),
    tlsStatus: textValue(publication.tls_status),
    webAccessStatus: textValue(publication.web_access_status),
    authenticationStatus: textValue(publication.authentication_status),
    publicUrl: textValue(publication.public_url),
    stagingVerifiedAt: textValue(publication.staging_verified_at),
    tlsObservation: publication.tls_observation ?? undefined,
    acmeSchedule: publication.acme_schedule ?? undefined,
  };
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="domain-publication-fact">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export function DomainPublicationOverview({
  publication,
  appUrl,
}: {
  publication?: unknown;
  appUrl?: string;
}) {
  const view = presentDomainPublication(publication);
  const observation = view.tlsObservation;
  const schedule = view.acmeSchedule;

  return (
    <section className="domain-publication-panel" aria-labelledby="domain-publication-title">
      <header className="domain-publication-heading">
        <div>
          <span className="eyebrow">DOMINIOS Y MULTI-CA</span>
          <h3 id="domain-publication-title">Publicación de la aplicación</h3>
          <p>Estado DNS y TLS observado por IACP para este servicio.</p>
        </div>
        <span className="state-chip state-neutral">Evidencia IACP</span>
      </header>

      <div className="domain-publication-grid" aria-label="Estado de la publicación">
        <Fact label="Dominio" value={view.fqdn ?? 'No publicado'} />
        <Fact label="DNS" value={view.dnsStatus ? statusLabel(view.dnsStatus) : 'Sin evidencia'} />
        <Fact label="TLS" value={view.tlsStatus ? statusLabel(view.tlsStatus) : 'Sin evidencia'} />
        <Fact
          label="Acceso HTTPS"
          value={
            appUrl ?? (view.publicUrl ? 'Publicado, no validado como acceso listo' : 'No publicado')
          }
        />
        <Fact
          label="Acceso web"
          value={view.webAccessStatus ? statusLabel(view.webAccessStatus) : 'Sin evidencia'}
        />
        <Fact
          label="Autenticación"
          value={
            view.authenticationStatus ? statusLabel(view.authenticationStatus) : 'Sin evidencia'
          }
        />
      </div>

      <div className="domain-publication-details">
        <section aria-label="Observación del certificado">
          <h4>Certificado TLS observado</h4>
          <dl>
            <div>
              <dt>Última comprobación</dt>
              <dd>{formatRemoteDate(observation?.observed_at)}</dd>
            </div>
            <div>
              <dt>Resultado de la comprobación</dt>
              <dd>
                {typeof observation?.last_probe_ok === 'boolean'
                  ? observation.last_probe_ok
                    ? 'Correcta'
                    : 'Fallida'
                  : 'Sin evidencia'}
              </dd>
            </div>
            <div>
              <dt>Válido hasta</dt>
              <dd>{formatRemoteDate(observation?.valid_until)}</dd>
            </div>
            <div>
              <dt>Renovación observada</dt>
              <dd>{formatRemoteDate(observation?.renewed_at)}</dd>
            </div>
            <div>
              <dt>Huella del certificado</dt>
              <dd>{textValue(observation?.fingerprint) ?? 'No publicada'}</dd>
            </div>
            <div>
              <dt>Comprobaciones fallidas</dt>
              <dd>
                {typeof observation?.failures === 'number' ? observation.failures : 'Sin evidencia'}
              </dd>
            </div>
            <div>
              <dt>Próxima comprobación TLS</dt>
              <dd>{formatRemoteDate(observation?.next_probe_at)}</dd>
            </div>
            <div>
              <dt>Verificación de staging</dt>
              <dd>{formatRemoteDate(view.stagingVerifiedAt)}</dd>
            </div>
          </dl>
        </section>

        <section className="domain-ca-policy" aria-label="Autoridad certificadora y failover">
          <h4>Autoridad certificadora efectiva</h4>
          <strong>No publicada por IACP</strong>
          <p>
            IACoC no puede confirmar qué autoridad emitió el certificado instalado. La selección de
            CA y el failover se aplican según la política de IACP.
          </p>
        </section>
      </div>

      <section className="domain-acme-schedule" aria-label="Programación ACME">
        <div>
          <h4>Programación ACME</h4>
          <p>
            Esta programación describe el próximo intento. No identifica necesariamente la CA del
            certificado vigente.
          </p>
        </div>
        {schedule ? (
          <dl>
            <div>
              <dt>Emisor programado</dt>
              <dd>{issuerLabel(schedule.issuer)}</dd>
            </div>
            <div>
              <dt>Próximo intento</dt>
              <dd>{formatRemoteDate(schedule.next_attempt_at)}</dd>
            </div>
            <div>
              <dt>Acción</dt>
              <dd>{statusLabel(schedule.action)}</dd>
            </div>
            <div>
              <dt>Intentos diferidos</dt>
              <dd>{schedule.deferred_count}</dd>
            </div>
            <div>
              <dt>Motivo publicado</dt>
              <dd>{statusLabel(schedule.reason)}</dd>
            </div>
          </dl>
        ) : (
          <p className="domain-acme-empty">IACP no publica una programación ACME.</p>
        )}
      </section>
    </section>
  );
}
