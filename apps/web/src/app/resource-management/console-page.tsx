import { createPortal } from 'react-dom';
import { useParams, useSearch, Link } from '@tanstack/react-router';
import { ArrowLeft, Box, Server } from 'lucide-react';
import {
  useConnections,
  useInstance,
  useInstancePower,
  useOpenApiDocument,
  useSession,
} from '../query';
import { consoleUnavailableReason } from './console-eligibility';
import { ConsoleTerminal } from './instance-console';
import { RecoveryConsole } from './recovery-console';
import { isAuthorizedLiveControlPlaneConnection } from './live-connection';
import { serverName } from '../naming';

export function ConsolePage() {
  const { instanceId } = useParams({ from: '/app/console/$instanceId' });
  const {
    connection: connectionId,
    container,
    mode,
  } = useSearch({ from: '/app/console/$instanceId' });
  return (
    <ConsoleScreen
      key={`${connectionId}:${instanceId}:${container ?? ''}:${mode ?? ''}`}
      recovery={mode === 'recovery'}
      connectionId={connectionId}
      instanceId={instanceId}
      container={container}
    />
  );
}

function ConsoleScreen({
  connectionId,
  instanceId,
  container,
  recovery,
}: {
  connectionId: string;
  instanceId: string;
  container?: string;
  recovery?: boolean;
}) {
  const session = useSession();
  const connections = useConnections(Boolean(session.data?.authenticated));
  const connection = connections.data?.find((item) => item.id === connectionId);
  const connectionAllowed = isAuthorizedLiveControlPlaneConnection(connection);
  const instance = useInstance(connectionId, instanceId, connectionAllowed, true);
  const power = useInstancePower(connectionId, instanceId, connectionAllowed);
  const contract = useOpenApiDocument(connectionId, connectionAllowed);
  const csrf =
    session.data?.user?.role === 'Administrador'
      ? (session.data.csrfToken ?? undefined)
      : undefined;
  const item = instance.isError ? undefined : instance.data?.item;
  const name = serverName(item, instanceId);
  const blockedReason =
    session.isPending || connections.isPending
      ? 'Comprobando autorización…'
      : consoleUnavailableReason({
          connectionAllowed,
          csrf,
          contract,
          lifecycleStatus: item?.normalized_status ?? item?.status,
          power,
        });
  // En body: el contenedor animado del portal crea su propio contexto de apilamiento.
  return createPortal(
    <section className="console-page" aria-label="Consola web">
      <header className="console-header">
        <Link
          to="/app/resources/$kind/$resourceId"
          params={{ kind: 'instance', resourceId: instanceId }}
          search={{ connection: connectionId, section: 'Overview' }}
          className="console-back"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Volver al VPS
        </Link>
        <div className="console-target">
          {container ? (
            <Box size={18} aria-hidden="true" />
          ) : (
            <Server size={18} aria-hidden="true" />
          )}
          <h1>
            {recovery
              ? 'Consola de emergencia'
              : container
                ? 'Terminal del contenedor'
                : 'Terminal del VPS'}
          </h1>
          <span>
            {container ? (
              <>
                Dentro del contenedor <strong>{container}</strong> de {name}
              </>
            ) : (
              <>
                Host <strong>{name}</strong>
                {recovery ? ' · pantalla gráfica temporal' : ' · sesión temporal de root'}
              </>
            )}
          </span>
        </div>
      </header>
      {recovery ? (
        <RecoveryConsole
          connectionId={connectionId}
          instanceId={instanceId}
          csrf={csrf}
          blockedReason={blockedReason}
        />
      ) : (
        <ConsoleTerminal
          connectionId={connectionId}
          instanceId={instanceId}
          csrf={csrf}
          container={container}
          blockedReason={blockedReason}
        />
      )}
    </section>,
    document.body,
  );
}
