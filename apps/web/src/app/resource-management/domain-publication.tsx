import { presentDomainPublication } from './domain-publication-model';
import { ApiError, apiClient } from '@iacoc/api-client';
import { useState } from 'react';
import { formatRemoteDate } from '../format';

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
          ? 'Este servicio ya no usa el certificado de pruebas.'
          : 'No se pudo descargar el certificado.',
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

export function DomainPublicationOverview({
  publication,
  appUrl,
}: {
  publication?: unknown;
  appUrl?: string;
}) {
  const view = presentDomainPublication(publication);
  const validUntil = view.tlsObservation?.valid_until;
  const secure = view.tlsStatus === 'valid';
  const ready = Boolean(appUrl) && secure;

  return (
    <section className="hp-card domain-publication-panel" aria-labelledby="domain-title">
      <header className="domain-publication-heading">
        <div>
          <h3 id="domain-title">{view.fqdn ?? 'Sin dominio'}</h3>
          <p role="status">
            {ready ? 'Listo para acceder.' : 'Todavía se está preparando el acceso.'}
          </p>
        </div>
        {ready && (
          <a className="hp-outline" href={appUrl} target="_blank" rel="noreferrer">
            Abrir
          </a>
        )}
      </header>
      <dl className="domain-publication-summary">
        <div>
          <dt>HTTPS</dt>
          <dd>{secure ? 'Activo' : 'Pendiente'}</dd>
        </div>
        <div>
          <dt>Certificado válido hasta</dt>
          <dd>{secure && validUntil ? formatRemoteDate(validUntil) : 'Pendiente'}</dd>
        </div>
      </dl>
    </section>
  );
}
