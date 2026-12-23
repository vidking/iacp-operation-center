import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

/** Enlace a la consola. La URL solo identifica el destino; la sesión se crea al abrirla. */
export function ConsoleLink({
  connectionId,
  instanceId,
  container,
  className,
  children,
}: {
  connectionId: string;
  instanceId: string;
  container?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link
      to="/app/console/$instanceId"
      params={{ instanceId }}
      search={{ connection: connectionId, ...(container ? { container } : {}) }}
      className={className}
    >
      {children}
    </Link>
  );
}
