import type { ReactNode } from 'react';
import type { Tone } from '../domain/labels';

export function Page({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="page">
      <header className="page-head">
        <h1>{title}</h1>
        {action}
      </header>
      {children}
    </section>
  );
}

export function State({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className="state" data-tone={tone}>
      {label}
    </span>
  );
}

export function Loading({ label }: { label: string }) {
  return (
    <p className="notice" role="status">
      {label}
    </p>
  );
}

/** Si ya había datos, un refresco fallido los conserva y dice de cuándo son. */
export function Failure({
  message,
  staleSince,
  onRetry,
}: {
  message: string;
  staleSince?: number;
  onRetry: () => void;
}) {
  return (
    <p className="notice notice-bad" role="alert">
      {staleSince
        ? `No se pudo actualizar. Se muestran los datos de las ${new Date(
            staleSince,
          ).toLocaleTimeString('es-CR', { hour: '2-digit', minute: '2-digit' })}.`
        : message}
      <button type="button" className="button" onClick={onRetry}>
        Reintentar
      </button>
    </p>
  );
}
