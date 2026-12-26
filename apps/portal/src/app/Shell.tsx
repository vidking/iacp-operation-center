import { useQueryClient } from '@tanstack/react-query';
import { Link, Outlet } from '@tanstack/react-router';
import { useState } from 'react';
import { api } from '../api/client';
import { useConnections, useSession } from '../api/queries';
import { LoginPage } from '../features/auth/LoginPage';
import { Loading } from '../ui/components';
import { ConnectionContext } from './connection';

export function Shell() {
  const queryClient = useQueryClient();
  const session = useSession();
  const authenticated = session.data?.authenticated === true;
  const connections = useConnections(authenticated);
  const [selected, setSelected] = useState<string>();

  if (session.isPending) return <Loading label="Cargando…" />;
  if (!authenticated) return <LoginPage />;

  const usable = (connections.data ?? []).filter((connection) => connection.active);
  const connectionId = usable.some((connection) => connection.id === selected)
    ? selected
    : usable[0]?.id;

  async function logout() {
    await api.logout(session.data?.csrfToken ?? '');
    queryClient.clear();
  }

  return (
    <ConnectionContext.Provider value={connectionId}>
      <div className="shell">
        <header className="topbar">
          <span className="brand">Cyberfuel Cloud</span>
          <div className="topbar-actions">
            {usable.length > 1 && (
              <select
                aria-label="Conexión"
                value={connectionId}
                onChange={(event) => setSelected(event.target.value)}
              >
                {usable.map((connection) => (
                  <option key={connection.id} value={connection.id}>
                    {connection.name}
                  </option>
                ))}
              </select>
            )}
            <button type="button" className="button" onClick={() => void logout()}>
              Salir
            </button>
          </div>
        </header>
        <nav className="nav" aria-label="Principal">
          <Link to="/vps">VPS</Link>
          <Link to="/aplicaciones">Aplicaciones</Link>
          <Link to="/agentes">Agentes IA</Link>
        </nav>
        <main>
          {connections.isSuccess && !connectionId ? (
            <p className="page notice">No hay una conexión activa.</p>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </ConnectionContext.Provider>
  );
}
