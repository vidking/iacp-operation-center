import { LockKeyhole, PackageSearch, Plus, Search } from 'lucide-react';

function PendingStatus({ children }: { children: string }) {
  return (
    <span className="docker-capability-status" role="status">
      <LockKeyhole size={14} aria-hidden="true" />
      {children}
    </span>
  );
}

export function DockerRegistryPanel() {
  return (
    <section
      className="portal-server-card docker-capability-panel"
      aria-label="Credenciales de registro Docker"
    >
      <header>
        <div>
          <span className="eyebrow">ADMINISTRADOR DE DOCKER</span>
          <h3>Credenciales de registro</h3>
          <p>Registros privados y acceso de imágenes de esta instancia.</p>
        </div>
        <button className="button button-primary button-small" type="button" disabled>
          <Plus size={15} aria-hidden="true" /> Agregar registro
        </button>
      </header>
      <PendingStatus>Contrato de IACP pendiente · acciones deshabilitadas</PendingStatus>
      <div className="docker-capability-grid">
        <section aria-label="Registros vinculados">
          <h4>Registros vinculados</h4>
          <div className="resource-table-scroll">
            <table className="resource-table">
              <thead>
                <tr>
                  <th>Registro</th>
                  <th>Usuario</th>
                  <th>Autenticación</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td colSpan={5}>
                    IACP todavía no publica un inventario de credenciales de registro para esta
                    instancia.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
        <section className="docker-capability-editor" aria-label="Formulario de registro preparado">
          <h4>Agregar registro</h4>
          <fieldset disabled>
            <label>
              Dirección del registro
              <input autoComplete="off" placeholder="registry.example.org" />
            </label>
            <label>
              Usuario
              <input autoComplete="off" />
            </label>
            <label>
              Secreto de autenticación
              <input autoComplete="new-password" type="password" />
            </label>
          </fieldset>
          <button className="button button-small" type="button" disabled>
            Guardar credencial
          </button>
          <p>Los secretos solo se enviarán cuando IACP publique un contrato seguro de escritura.</p>
        </section>
      </div>
    </section>
  );
}

export function DockerCatalogPanel() {
  return (
    <section className="portal-server-card docker-capability-panel" aria-label="Catálogo Docker">
      <header>
        <div>
          <span className="eyebrow">ADMINISTRADOR DE DOCKER</span>
          <h3>Catálogo de aplicaciones</h3>
          <p>Instalación de aplicaciones dentro de esta instancia VPS.</p>
        </div>
        <PendingStatus>Catálogo de instancia no publicado</PendingStatus>
      </header>
      <div className="docker-catalog-toolbar" aria-label="Filtros del catálogo preparados">
        <label>
          <Search size={16} aria-hidden="true" />
          <input disabled placeholder="Buscar aplicaciones" />
        </label>
        <select aria-label="Categoría" disabled defaultValue="">
          <option value="">Todas las categorías</option>
        </select>
      </div>
      <div className="docker-catalog-empty" role="status">
        <PackageSearch size={28} aria-hidden="true" />
        <h4>IACP todavía no publica aplicaciones para instalar en esta KVM</h4>
        <p>
          El Marketplace aprovisiona recursos nuevos. Esta sección se habilitará únicamente para
          instalaciones dentro de la instancia actual cuando exista un contrato compatible.
        </p>
      </div>
    </section>
  );
}
