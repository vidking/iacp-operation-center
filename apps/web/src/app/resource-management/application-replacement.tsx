import { Link } from '@tanstack/react-router';
import { ApiError } from '@iacoc/api-client';
import type { useApplicationReplacement } from './replacement-state';

export function ApplicationReplacementProgress({
  tracking,
  canInstall,
  productLabel,
}: {
  tracking: ReturnType<typeof useApplicationReplacement>;
  canInstall: boolean;
  productLabel?: string;
}) {
  const { record, operation, verification, success, checking, verify, clear } = tracking;
  if (!record) return null;
  const item = operation.isError ? undefined : operation.data?.item;
  const failed = item?.status === 'failed';
  const ready =
    success &&
    verification?.instancePreserved &&
    verification.empty &&
    verification.addressMatches !== false &&
    canInstall;
  return (
    <section
      className="portal-server-card application-removal-panel application-replacement-progress"
      aria-label="Traspaso a una nueva aplicación"
    >
      <h3>Sustituir por {productLabel ?? record.product}</h3>
      <p>
        Primero finaliza la retirada de la aplicación anterior. Después configura e instala el nuevo
        producto sobre el mismo VPS.
      </p>
      {operation.isError ? (
        <p role="alert">
          {operation.error instanceof ApiError && operation.error.status === 429
            ? 'IACP limitó las consultas. Espera y actualiza el seguimiento.'
            : 'No se pudo confirmar la eliminación. Consulta el estado antes de intentar otra acción.'}
        </p>
      ) : (
        <p role="status">
          {failed
            ? 'IACP informó que la retirada falló.'
            : success
              ? 'IACP confirmó la retirada conservando el VPS.'
              : 'Esperando el resultado publicado de la retirada.'}
        </p>
      )}
      {failed && (
        <p>
          {item?.error === 'SERVICE_DNS_WITHDRAW_PENDING'
            ? 'La retirada DNS continúa en cuarentena. Espera la reconciliación de IACP antes de repetir.'
            : 'Revisa el resultado de la retirada antes de repetir.'}
        </p>
      )}
      {success && (
        <div className="resource-facts">
          <div>
            <strong>VPS</strong>
            <p>
              {verification?.instancePreserved
                ? 'Identidad y estado listo confirmados'
                : 'Pendiente de verificación'}
            </p>
          </div>
          <div>
            <strong>IP asignada</strong>
            <p>
              {verification?.addressMatches === true
                ? 'Conservada: ' + verification.address
                : verification?.addressMatches === false
                  ? 'Cambió respecto a la inicial'
                  : 'Sin comparación publicada'}
            </p>
          </div>
          <div>
            <strong>Aplicación anterior</strong>
            <p>
              {verification?.empty ? 'Inventario de aplicaciones vacío' : 'Pendiente de confirmar'}
            </p>
          </div>
        </div>
      )}
      {ready ? (
        <Link
          className="button button-primary"
          to="/app/provisioning"
          search={{
            connection: record.connectionId,
            product: record.product,
            instance: record.instanceId,
            source: 'instances',
            mode: 'customer',
            replacement: record.operationId,
          }}
        >
          Configurar nueva aplicación
        </Link>
      ) : (
        <button
          className="button button-small"
          disabled={checking || operation.isFetching}
          onClick={() => void (success ? verify() : operation.refetch())}
        >
          Actualizar seguimiento
        </button>
      )}
      {(failed || (success && verification?.instancePreserved)) && (
        <button className="button button-small" onClick={clear}>
          {failed ? 'Volver a elegir aplicación' : 'Cerrar seguimiento'}
        </button>
      )}
    </section>
  );
}
