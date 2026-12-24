import { Link } from '@tanstack/react-router';

/** Dirección inexistente: aviso en español con vuelta al inicio. */
export function PageNotFound() {
  return (
    <div className="hp-not-found">
      <h1>Página no encontrada</h1>
      <p>La dirección no existe o cambió.</p>
      <Link className="button button-primary" to="/app/overview">
        Ir a Inicio
      </Link>
    </div>
  );
}
