import { type ReactNode } from 'react';
import { SquareTerminal } from 'lucide-react';
import { Link } from '@tanstack/react-router';

/** Ajustes del VPS que el orquestador permite cambiar. */
export function VpsSettingsList({ hostnameRow }: { hostnameRow?: ReactNode }) {
  if (!hostnameRow) return null;
  return (
    <section className="hp-card hp-settings" aria-labelledby="hp-vps-settings">
      <header className="hp-card-header">
        <h3 id="hp-vps-settings">Ajustes de VPS</h3>
      </header>
      <ul className="hp-rows">
        <li>{hostnameRow}</li>
      </ul>
    </section>
  );
}

export function EmergencyMode({
  instanceId,
  connectionId,
}: {
  instanceId?: string;
  connectionId: string;
}) {
  return (
    <section className="hp-card" aria-label="Modo de emergencia">
      <ul className="hp-rows">
        {instanceId && (
          <li>
            <span className="hp-row-icon">
              <SquareTerminal size={18} aria-hidden="true" />
            </span>
            <span className="hp-row-text">
              <strong>Consola de emergencia</strong>
              <small>Accede a la pantalla de tu VPS aunque SSH no responda.</small>
            </span>
            <Link
              className="hp-outline"
              to="/app/console/$instanceId"
              params={{ instanceId }}
              search={{ connection: connectionId, mode: 'recovery' }}
            >
              Abrir
            </Link>
          </li>
        )}
      </ul>
    </section>
  );
}
