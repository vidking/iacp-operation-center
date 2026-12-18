import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { ProductLogo } from '../provisioning/catalog-components';
import { statusLabel } from '../format';
import { Facts, records, type ManagementRun } from './evidence';
import type { ResourceSection } from './sections';

const products: Record<
  string,
  {
    name: string;
    area: string;
    access: string;
    settings: string;
    domain: string;
    center: string;
    summary: string;
  }
> = {
  hermes: {
    name: 'Hermes Agent',
    area: 'Inferencia y proveedores',
    access: 'Abrir Hermes',
    settings: 'Entorno del agente',
    domain: 'Publicación de Hermes',
    center: 'Centro de Hermes Agent',
    summary: 'Proveedor, modelo, autenticación e inferencia publicados para este agente.',
  },
  openclaw: {
    name: 'OpenClaw',
    area: 'Gateway y autenticación',
    access: 'Abrir gateway',
    settings: 'Entorno del gateway',
    domain: 'Publicación del gateway',
    center: 'Centro de OpenClaw',
    summary: 'Estado del gateway y configuración publicada por IACP para este servicio.',
  },
  n8n: {
    name: 'n8n',
    area: 'Automatización y acceso web',
    access: 'Abrir n8n',
    settings: 'Entorno de automatización',
    domain: 'Dominios y TLS de n8n',
    center: 'Centro de n8n',
    summary: 'Disponibilidad del servicio, acceso web y publicación TLS observados por IACP.',
  },
  nextcloud: {
    name: 'Nextcloud',
    area: 'Espacio de archivos y acceso web',
    access: 'Abrir Nextcloud',
    settings: 'Entorno de Nextcloud',
    domain: 'Dominios y TLS de Nextcloud',
    center: 'Centro de Nextcloud',
    summary: 'Disponibilidad del servicio, acceso web, versión y publicación observados por IACP.',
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
  links: {
    environment: boolean;
    docker: boolean;
    logs: boolean;
    domains: boolean;
    releases: boolean;
  };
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
    center: 'Centro de administración',
    summary: 'Estado de la aplicación y capacidades publicadas por IACP.',
  };
  const agent = productId === 'hermes' || productId === 'openclaw';
  const activeChannels = records(catalog?.channels).filter((item) => item.enabled === true);
  const productFacts: [string, unknown][] =
    productId === 'hermes'
      ? [
          ['Proveedor', publication?.provider_summary],
          ['Modelo', publication?.model_summary],
          ['Autenticación', statusLabel(publication?.authentication_status)],
          ['Inferencia', statusLabel(publication?.inference_status)],
          ['Salud funcional', trace?.functional_status ?? trace?.agent_health],
          [
            'Canales activos publicados',
            Array.isArray(catalog?.channels) ? activeChannels.length : undefined,
          ],
        ]
      : productId === 'openclaw'
        ? [
            ['Gateway', statusLabel(publication?.application_status ?? service.status)],
            ['Autenticación', statusLabel(publication?.authentication_status)],
            ['Emparejamiento', statusLabel(publication?.pairing_status)],
            ['Inicio de sesión único', statusLabel(publication?.sso_status)],
            [
              'Canales activos publicados',
              Array.isArray(catalog?.channels) ? activeChannels.length : undefined,
            ],
            ['Salud funcional', trace?.functional_status ?? trace?.agent_health],
          ]
        : productId === 'n8n'
          ? [
              ['Servicio', statusLabel(service.normalized_status ?? service.status)],
              ['Aplicación', statusLabel(publication?.application_status)],
              ['Editor web', statusLabel(publication?.web_access_status)],
              ['Dominio publicado', publication?.fqdn],
              ['TLS', statusLabel(publication?.tls_status)],
              ['Versión o receta', service.recipe_version],
            ]
          : productId === 'nextcloud'
            ? [
                ['Servicio', statusLabel(service.normalized_status ?? service.status)],
                ['Aplicación', statusLabel(publication?.application_status)],
                ['Acceso web', statusLabel(publication?.web_access_status)],
                ['Dominio publicado', publication?.fqdn],
                ['TLS', statusLabel(publication?.tls_status)],
                ['Versión o receta', service.recipe_version],
                ['Almacenamiento', publication?.storage_summary],
              ]
            : [
                ['Servicio', statusLabel(service.normalized_status ?? service.status)],
                ['Aplicación', statusLabel(publication?.application_status)],
                ['Acceso web', statusLabel(publication?.web_access_status)],
                ['TLS', statusLabel(publication?.tls_status)],
                ['Versión o receta', service.recipe_version],
              ];
  const quickLinks: [ResourceSection, string, boolean][] = [
    ['Environment Variables', product.settings, links.environment],
    ['Domains & TLS', product.domain, links.domains],
    ['Docker Manager', 'Contenedores', links.docker],
    ['Logs', 'Registros de la aplicación', links.logs],
  ];
  return (
    <section className="portal-server-card application-workspace" aria-label={product.center}>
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
      <div className="application-admin-center">
        <div className="application-admin-heading">
          <div>
            <span className="eyebrow">Administración del producto</span>
            <h4>{product.center}</h4>
            <p>{product.summary}</p>
          </div>
          <span className="state-chip state-neutral">Evidencia IACP</span>
        </div>
        <Facts
          values={[
            ['Infraestructura', statusLabel(service.infrastructure_status)],
            ...productFacts,
          ]}
        />
        <div className="application-admin-capabilities" aria-label="Capacidades del producto">
          {[
            {
              name: product.settings,
              available: links.environment,
              detail: links.environment
                ? 'El contrato permite consultar esta configuración.'
                : 'La capacidad de entorno no está publicada para este recurso.',
            },
            {
              name: 'Compose y contenedores',
              available: links.docker,
              detail: links.docker
                ? 'El workspace Docker está disponible con autorización IACP.'
                : 'IACP no habilita administración Docker para este recurso.',
            },
            {
              name: 'Registros',
              available: links.logs,
              detail: links.logs
                ? 'Consulta de registros disponible mediante IACP.'
                : 'IACP no publica lectura de registros para este recurso.',
            },
            {
              name: product.domain,
              available: links.domains,
              detail: links.domains
                ? 'El estado de dominio y TLS proviene de IACP.'
                : 'La publicación de dominio no está disponible para este servicio.',
            },
            {
              name: 'Versiones y releases',
              available: links.releases,
              detail: links.releases
                ? 'IACP publica transiciones autorizadas de versión.'
                : 'El contrato de releases para este producto aún no está integrado en DEV.',
            },
          ].map((capability) => (
            <div
              key={capability.name}
              className={
                capability.available ? 'application-capability is-ready' : 'application-capability'
              }
            >
              <span aria-hidden="true">{capability.available ? '✓' : '—'}</span>
              <div>
                <strong>{capability.name}</strong>
                <small>{capability.detail}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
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
      {agent && catalog && activeChannels.length > 0 && (
        <details>
          <summary>Canales publicados en el catálogo</summary>
          <ul>
            {activeChannels
              .filter((item) => typeof item.label === 'string')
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
  productName = 'la aplicación',
  checking,
  failed,
  enabled,
  operation,
  run,
}: {
  evidence?: Record<string, unknown>;
  productName?: string;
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
                            `¿${label.toLowerCase()} ${productName} a ${version}? IACP reemplazará la versión del servicio y verificará su arranque.`,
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
