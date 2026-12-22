import { issuerLabel, presentDomainPublication, textValue } from './domain-publication-model';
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
