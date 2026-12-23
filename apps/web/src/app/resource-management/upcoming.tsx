import { useState, type ReactNode } from 'react';
import {
  Cloud,
  FileKey2,
  Globe,
  KeyRound,
  Network,
  ScrollText,
  ShieldCheck,
  ShieldQuestion,
  Siren,
  SquareTerminal,
  Trash2,
} from 'lucide-react';
import { Link } from '@tanstack/react-router';

const upcomingText = 'Esta función todavía no está disponible. No se hizo ningún cambio.';

/** Acción visible cuya operación aún no publica el contrato: nunca simula un resultado. */
export function UpcomingAction({
  children,
  className = 'hp-outline',
  label,
}: {
  children: ReactNode;
  className?: string;
  label?: string;
}) {
  const [asked, setAsked] = useState(false);
  return (
    <span className="hp-upcoming">
      <button type="button" className={className} aria-label={label} onClick={() => setAsked(true)}>
        {children}
      </button>
      {asked && <small role="status">{upcomingText}</small>}
    </span>
  );
}

function EmptyCard({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <section className="hp-card hp-empty hp-empty-card" aria-label={title}>
      {icon}
      <h3>{title}</h3>
      <p>{text}</p>
      {action}
    </section>
  );
}

const icon = { size: 56, strokeWidth: 1, 'aria-hidden': true } as const;

const settings = [
  {
    icon: ShieldCheck,
    title: 'Restablecer los ajustes del firewall',
    text: 'Restablece el firewall de tu servidor si tu IP queda bloqueada.',
    action: 'Restablecer',
  },
  {
    icon: KeyRound,
    title: 'Restablecer ajustes SSH',
    text: 'Devuelve SSH y el shell de root a sus valores predeterminados.',
    action: 'Restablecer',
  },
  {
    icon: Cloud,
    title: 'Nombre de host',
    text: 'Cambia el nombre de host de tu VPS.',
    action: 'Cambiar',
  },
  {
    icon: Trash2,
    title: 'Eliminar registros innecesarios',
    text: 'Libera espacio de /var/log sin afectar tus aplicaciones.',
    action: 'Borrar',
  },
  {
    icon: Network,
    title: 'Solucionadores DNS',
    text: 'Usa los solucionadores predeterminados o añade los tuyos.',
    action: 'Cambiar',
  },
];

export function VpsSettingsList({
  hostname,
  hostnameRow,
}: {
  hostname?: string;
  hostnameRow?: ReactNode;
}) {
  return (
    <section className="hp-card hp-settings" aria-labelledby="hp-vps-settings">
      <header className="hp-card-header">
        <h3 id="hp-vps-settings">Ajustes de VPS</h3>
      </header>
      <ul className="hp-rows">
        {settings.map(({ icon: Icon, title, text, action }) => (
          <li key={title}>
            <span className="hp-row-icon">
              <Icon size={18} aria-hidden="true" />
            </span>
            {title === 'Nombre de host' && hostnameRow ? (
              hostnameRow
            ) : (
              <>
                <span className="hp-row-text">
                  <strong>{title}</strong>
                  <small>
                    {title === 'Nombre de host' && hostname
                      ? `Tu nombre de host actual es ${hostname}.`
                      : text}
                  </small>
                </span>
                <UpcomingAction label={`${action}: ${title}`}>{action}</UpcomingAction>
              </>
            )}
          </li>
        ))}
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
        <li>
          <span className="hp-row-icon">
            <Siren size={18} aria-hidden="true" />
          </span>
          <span className="hp-row-text">
            <strong>
              Sistema de rescate <span className="hp-pill">Próximamente</span>
            </strong>
            <small>Arranca un sistema temporal para reparar el inicio o recuperar tus datos.</small>
          </span>
          <UpcomingAction>Activar</UpcomingAction>
        </li>
      </ul>
    </section>
  );
}

export function PostInstallScripts() {
  return (
    <EmptyCard
      icon={<SquareTerminal {...icon} />}
      title="Crea un script para configurar tu VPS automáticamente."
      text="Al reinstalar o cambiar el sistema operativo, elige un script guardado y se ejecutará justo después de la instalación."
      action={<UpcomingAction className="hp-compose-button">Crear script</UpcomingAction>}
    />
  );
}

export function DockerCredentials() {
  return (
    <EmptyCard
      icon={<FileKey2 {...icon} />}
      title="Añade credenciales para acceder al registro privado"
      text="Usa tus credenciales para extraer imágenes de Docker desde un registro privado."
      action={<UpcomingAction className="hp-deploy-button">+ Credenciales</UpcomingAction>}
    />
  );
}

export function Licenses() {
  return (
    <EmptyCard
      icon={<ScrollText {...icon} />}
      title="Todavía no hay licencias disponibles"
      text="Cuando se publiquen licencias para tu VPS, podrás obtenerlas aquí."
    />
  );
}

export function MalwareScanner() {
  return (
    <EmptyCard
      icon={<ShieldCheck {...icon} />}
      title="Mantén tu VPS protegido contra malware"
      text="Instala el escáner para detectar y eliminar archivos dañinos antes de que afecten la seguridad de tu servidor."
      action={<UpcomingAction className="hp-deploy-button">Instalar</UpcomingAction>}
    />
  );
}

export function DdosEvents() {
  return (
    <EmptyCard
      icon={<ShieldQuestion {...icon} />}
      title="El registro de eventos DDoS todavía no está disponible"
      text="Cuando lo esté, los eventos de filtrado y enrutamiento nulo aparecerán aquí."
    />
  );
}

export function DnsManager({
  domains,
  connectionId,
}: {
  domains: { serviceId: string; domain: string; application: string }[];
  connectionId: string;
}) {
  return (
    <>
      <section className="hp-card" aria-labelledby="hp-add-domain">
        <header className="hp-card-header">
          <h3 id="hp-add-domain">Añadir dominio</h3>
        </header>
        <p>Añade un dominio para administrar sus registros DNS.</p>
        <div className="hp-add-domain">
          <input aria-label="Dominio" placeholder="midominio.com" />
          <UpcomingAction className="hp-deploy-button">Añadir</UpcomingAction>
        </div>
        <Link to="/app/domains">Ver los dominios de mis aplicaciones</Link>
      </section>
      <section className="hp-card hp-table-card" aria-label="Dominios de este VPS">
        <div className="hp-table-wrap">
          <table className="hp-table">
            <thead>
              <tr>
                <th scope="col">Nombre de dominio</th>
                <th scope="col">Aplicación</th>
                <th scope="col" aria-label="Acciones" />
              </tr>
            </thead>
            <tbody>
              {domains.map(({ serviceId, domain, application }) => (
                <tr key={serviceId}>
                  <td>{domain}</td>
                  <td>{application}</td>
                  <td>
                    <Link
                      className="hp-outline"
                      to="/app/resources/$kind/$resourceId"
                      params={{ kind: 'service', resourceId: serviceId }}
                      search={{ connection: connectionId, section: 'Domains & TLS' }}
                    >
                      Editar DNS
                    </Link>
                  </td>
                </tr>
              ))}
              {!domains.length && (
                <tr>
                  <td colSpan={3}>
                    <Globe size={16} aria-hidden="true" /> Este VPS no tiene dominios.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
