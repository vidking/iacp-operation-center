import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ProductLogo } from '../provisioning/catalog-components';
import { statusLabel } from '../format';
import { Facts, records, type ManagementRun } from './evidence';
import type { ResourceSection } from './sections';

const products: Record<
  string,
  { name: string; area: string; access: string; settings: string; domain: string }
> = {
  hermes: {
    name: 'Hermes Agent',
    area: 'Inferencia y proveedores',
    access: 'Abrir Hermes',
    settings: 'Entorno del agente',
    domain: 'Publicación de Hermes',
  },
  openclaw: {
    name: 'OpenClaw',
    area: 'Gateway y autenticación',
    access: 'Abrir gateway',
    settings: 'Entorno del gateway',
    domain: 'Publicación del gateway',
  },
  n8n: {
    name: 'n8n',
    area: 'Automatización y acceso web',
    access: 'Abrir n8n',
    settings: 'Entorno de automatización',
    domain: 'Dominios y TLS de n8n',
  },
  nextcloud: {
    name: 'Nextcloud',
    area: 'Espacio de archivos y acceso web',
    access: 'Abrir Nextcloud',
    settings: 'Entorno de Nextcloud',
    domain: 'Dominios y TLS de Nextcloud',
  },
};

export function ApplicationWorkspace({
  service,
  publication,
  trace,
  catalog,
  url,
  links,
  kind,
  resourceId,
  connection,
  serviceId,
}: {
  service: Record<string, unknown>;
  publication?: Record<string, unknown>;
  trace?: Record<string, unknown>;
  catalog?: Record<string, unknown>;
  url?: string;
  links: { environment: boolean; docker: boolean; logs: boolean };
  kind: string;
  resourceId: string;
  connection: string;
  serviceId: string;
}) {
  const productId = String(service.application_id ?? '');
  const product = products[productId] ?? {
    name: 'Aplicación',
    area: 'Acceso web',
    access: 'Abrir aplicación',
    settings: 'Configuración y secretos',
    domain: 'Dominios y TLS',
  };
  const agent = productId === 'hermes' || productId === 'openclaw';
  const quickLinks: [ResourceSection, string, boolean][] = [
    ['Environment Variables', product.settings, links.environment],
    ['Domains & TLS', product.domain, Boolean(publication)],
    ['Docker Manager', 'Contenedores', links.docker],
    ['Logs', 'Registros de la aplicación', links.logs],
  ];
  const productFacts: [string, unknown][] = agent
    ? [
        ['Autenticación', statusLabel(publication?.authentication_status)],
        ['Proveedor', publication?.provider_summary],
        ['Modelo', publication?.model_summary],
        ['Inferencia', statusLabel(publication?.inference_status)],
        ['Salud funcional', trace?.functional_status ?? trace?.agent_health],
      ]
    : [
        ['Receta de instalación', service.recipe_version],
        ...(productId === 'nextcloud'
          ? [
              ['Almacenamiento de la aplicación', 'Sin métrica publicada por IACP'] as [
                string,
                unknown,
              ],
            ]
          : []),
      ];

  return (
    <section
      className="portal-server-card application-workspace"
      aria-label="Estado de la aplicación"
    >
      <header>
        <div>
          <ProductLogo productId={productId} label={product.name} />
          <div>
            <h3>{product.name}</h3>
            <small>{product.area}</small>
          </div>
        </div>
        {url && (
          <a className="button button-small" href={url} target="_blank" rel="noreferrer">
            {product.access}
          </a>
        )}
      </header>
      <Facts
        values={[
          ['Infraestructura', statusLabel(service.infrastructure_status)],
          ['Servicio', statusLabel(service.normalized_status ?? service.status)],
          [
            productId === 'openclaw' ? 'Estado del gateway' : 'Estado de aplicación',
            statusLabel(publication?.application_status),
          ],
          ['Acceso web', statusLabel(publication?.web_access_status)],
          ['TLS', statusLabel(publication?.tls_status)],
          ...productFacts,
        ]}
      />
      <div className="portal-server-actions">
        {quickLinks
          .filter(([, , available]) => available)
          .map(([section, label]) => (
            <Link
              key={section}
              className="button button-small"
              to="/app/resources/$kind/$resourceId"
              params={{ kind, resourceId }}
              search={{ connection, section, service: serviceId }}
            >
              {label}
            </Link>
          ))}
      </div>
      {agent && catalog && records(catalog.channels).some((item) => item.enabled === true) && (
        <details>
          <summary>Canales publicados en el catálogo</summary>
          <ul>
            {records(catalog.channels)
              .filter((item) => item.enabled === true && typeof item.label === 'string')
              .map((item) => (
                <li key={String(item.id)}>{String(item.label)}</li>
              ))}
          </ul>
          <small>Los canales activos requieren evidencia del agente.</small>
        </details>
      )}
    </section>
  );
}

export function ApplicationReleases({
  evidence,
  checking,
  failed,
  enabled,
  operation,
  run,
}: {
  evidence?: Record<string, unknown>;
  checking: boolean;
  failed: boolean;
  enabled: boolean;
  operation?: Record<string, unknown>;
  run: ManagementRun;
}) {
  const [submitted, setSubmitted] = useState<{ id: string; recipe: string }>();
  const transitions = records(evidence?.transitions);
  const tracked =
    submitted && operation?.guest_operation_id === submitted.id ? operation : undefined;
  const confirmed =
    tracked?.status === 'succeeded' && evidence?.current_recipe === submitted?.recipe;
  return (
    <section
      className="portal-server-card application-workspace"
      aria-label="Versiones administradas"
    >
      <h3>Versiones administradas</h3>
      {checking ? (
        <p role="status">Consultando versiones en IACP…</p>
      ) : failed ? (
        <p role="alert">No se pudieron consultar las versiones autorizadas.</p>
      ) : (
        <>
          <Facts
            values={[
              ['Receta instalada', evidence?.current_recipe],
              ['Versión instalada', transitions[0]?.source_version],
            ]}
          />
          {transitions.length === 0 && (
            <p>IACP no publica transiciones desde la receta instalada.</p>
          )}
          {transitions.length > 0 && (
            <ul className="application-release-list">
              {transitions.map((transition) => {
                const action = transition.action === 'rollback' ? 'rollback' : 'update';
                const label = action === 'rollback' ? 'Revertir' : 'Actualizar';
                const recipe = String(transition.target_recipe);
                const version = String(transition.target_version);
                return (
                  <li key={action + ':' + recipe}>
                    <div>
                      <strong>{version}</strong>
                      <small>
                        Receta {recipe} · {label}
                      </small>
                      {transition.available !== true && (
                        <small>Precondición pendiente en IACP.</small>
                      )}
                      {transition.permitted !== true && (
                        <small>El alcance de administración no autoriza este cambio.</small>
                      )}
                    </div>
                    <button
                      type="button"
                      className="button button-small"
                      disabled={
                        !enabled || transition.available !== true || transition.permitted !== true
                      }
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿${label.toLowerCase()} Hermes a ${version}? IACP reemplazará la versión del servicio y verificará su arranque.`,
                          )
                        )
                          void run('releaseChange', { action, target_recipe: recipe }, (id) =>
                            setSubmitted({ id, recipe }),
                          );
                      }}
                    >
                      {label} a {version}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
      {submitted && (
        <p role="status">
          {confirmed
            ? 'IACP confirmó la receta instalada.'
            : tracked?.status === 'succeeded'
              ? 'Operación completada. Esperando evidencia de la receta instalada.'
              : tracked
                ? 'Operación de versión · ' + statusLabel(tracked.status)
                : 'Solicitud de versión registrada. Consulta la actividad del recurso.'}
        </p>
      )}
    </section>
  );
}
