# Clasificación de las operaciones del contrato

Contrato: IACP DEV `9b57827` (122 rutas, 150 operaciones; instantánea `docs/audits/IACP_DEV_OPENAPI_2026-12-24_ca595e7.json`, idéntica en rutas y esquemas). Clasificada el 2026-12-25.

«Consumida» significa que el BFF llama la operación; **no** implica certificación. El estado QA y LIVE de cada funcionalidad está en `MATRIZ_CONSOLIDADA.md`. «Bloqueada por el contrato»: ninguna operación completa; los límites parciales constan al final.

| Clasificación | Operaciones |
| --- | --- |
| Consumida | 115 |
| Pendiente de integración | 2 |
| Administración interna | 10 |
| No aplicable | 23 |
| Bloqueada por el contrato | 0 |
| Total | 150 |

## Límites del contrato vigente

- Un agente nacido con suscripción OAuth pendiente o fallida no puede pasar a API key (422). La próxima candidata de IACP lo admite con `connect_provider`.
- Tras la entrega no se puede cambiar de proveedor por `reauthenticate` (409). Las variables y credenciales sí se administran en modalidad administrada.
- Retirar una aplicación borra los proyectos Docker propios del servicio. La próxima candidata los conserva y los publica en `impact.preserved_projects`.
- DEV tiene un único token y ningún segundo tenant: el aislamiento entre tenants no se puede probar en servidor real.

## Operaciones

| Método | Ruta | Clasificación | Justificación |
| --- | --- | --- | --- |
| GET | `/health/live` | No aplicable | Sonda de salud del orquestador; el portal publica la suya. |
| GET | `/health/ready` | No aplicable | Sonda de salud del orquestador; el portal publica la suya. |
| GET | `/v1/environments` | Consumida |  |
| GET | `/v1/images` | Consumida |  |
| GET | `/v1/plans` | Consumida |  |
| GET | `/v1/network-profiles` | Consumida |  |
| POST | `/v1/operations` | Administración interna | Creación genérica de operaciones; el portal usa las rutas específicas. |
| GET | `/v1/operations` | Consumida |  |
| POST | `/v1/instances` | Consumida |  |
| GET | `/v1/instances` | Consumida |  |
| POST | `/v1/instances/{instance_id}/provision` | No aplicable | Alta en dos pasos; el portal usa el alta directa `POST /v1/instances`. |
| DELETE | `/v1/instances/{instance_id}` | Consumida |  |
| GET | `/v1/instances/{instance_id}` | Consumida |  |
| POST | `/v1/instances/{instance_id}/reconcile` | Administración interna | El BFF la admite; no hay botón porque el portal no concilia por su cuenta. |
| GET | `/v1/instances/{instance_id}/metrics` | Consumida |  |
| GET | `/v1/instances/{instance_id}/snapshots` | Consumida |  |
| POST | `/v1/instances/{instance_id}/snapshots` | Consumida |  |
| POST | `/v1/instances/{instance_id}/snapshots/{name}/restore` | Consumida |  |
| DELETE | `/v1/instances/{instance_id}/snapshots/{name}` | Consumida |  |
| GET | `/v1/instances/{instance_id}/snapshot-operations/{operation_id}` | Consumida |  |
| GET | `/v1/instances/{instance_id}/ssh-keys` | Consumida |  |
| POST | `/v1/instances/{instance_id}/ssh-keys` | Consumida |  |
| GET | `/v1/instances/{instance_id}/root-password` | Consumida |  |
| PUT | `/v1/instances/{instance_id}/root-password` | Consumida |  |
| GET | `/v1/instances/{instance_id}/hostname` | Consumida |  |
| PUT | `/v1/instances/{instance_id}/hostname` | Consumida |  |
| GET | `/v1/events/feed` | Consumida |  |
| GET | `/v1/audit/requests` | Consumida |  |
| GET | `/v1/events/head` | Consumida |  |
| GET | `/v1/events/stream` | Consumida |  |
| GET | `/v1/instances/{instance_id}/capabilities` | Consumida |  |
| POST | `/v1/instances/{instance_id}/reinstall` | Consumida |  |
| POST | `/v1/instances/{instance_id}/console-sessions` | Consumida |  |
| GET | `/v1/instances/{instance_id}/console-sessions` | Consumida |  |
| GET | `/v1/instances/{instance_id}/console-sessions/{session_id}` | Consumida |  |
| DELETE | `/v1/instances/{instance_id}/console-sessions/{session_id}` | Consumida |  |
| GET | `/v1/instances/{instance_id}/reinstall-impact` | Consumida |  |
| GET | `/v1/instances/{instance_id}/reinstall/{operation_id}` | Consumida |  |
| GET | `/v1/instances/{instance_id}/firewall` | Consumida |  |
| PUT | `/v1/instances/{instance_id}/firewall` | Consumida |  |
| POST | `/v1/instances/{instance_id}/firewall/rules` | Consumida |  |
| PUT | `/v1/instances/{instance_id}/firewall/rules/{rule_id}` | Consumida |  |
| DELETE | `/v1/instances/{instance_id}/firewall/rules/{rule_id}` | Consumida |  |
| DELETE | `/v1/instances/{instance_id}/ssh-keys/{key_id}` | Consumida |  |
| GET | `/v1/instances/{instance_id}/power` | Consumida |  |
| GET | `/v1/instances/{instance_id}/network` | Consumida |  |
| POST | `/v1/instances/{instance_id}/power/start` | Consumida |  |
| POST | `/v1/instances/{instance_id}/power/shutdown` | Consumida |  |
| POST | `/v1/instances/{instance_id}/power/reboot` | Consumida |  |
| GET | `/v1/operations/{operation_id}` | Consumida |  |
| POST | `/v1/instances/{instance_id}/dns/reconcile` | Administración interna | El BFF la admite; no hay botón porque el portal no concilia por su cuenta. |
| GET | `/v1/events` | Consumida |  |
| GET | `/v1/workers` | Consumida |  |
| GET | `/v1/observability` | Consumida |  |
| GET | `/v1/applications` | Consumida |  |
| POST | `/v1/agent-providers/models` | Consumida |  |
| GET | `/v1/provisioning-catalog` | Consumida |  |
| GET | `/v1/domains/availability` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| GET | `/v1/service-instances/{service_id}/domains` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify-redirect` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify-alias` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify-primary` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/apply` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/challenge` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| DELETE | `/v1/service-instances/{service_id}/domains/{domain_id}` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/delegations` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| GET | `/v1/service-instances/{service_id}/delegations` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/delegations` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| DELETE | `/v1/service-instances/{service_id}/delegations/{grant_id}` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| POST | `/v1/service-instances/{service_id}/delegations/{grant_id}/reconcile` | No aplicable | Dominios propios y delegaciones retirados de la GUI por decisión de alcance (sin registrador). El BFF conserva el soporte. |
| GET | `/v1/guest-delegations/{grant_id}` | No aplicable | Protocolo que ejecuta el invitado delegado, no un portal. |
| POST | `/v1/guest-delegations/{grant_id}/claim` | No aplicable | Protocolo que ejecuta el invitado delegado, no un portal. |
| POST | `/v1/guest-delegations/{grant_id}/result` | No aplicable | Protocolo que ejecuta el invitado delegado, no un portal. |
| POST | `/v1/guest-delegations/{grant_id}/start` | No aplicable | Protocolo que ejecuta el invitado delegado, no un portal. |
| POST | `/v1/service-instances` | Consumida |  |
| GET | `/v1/service-instances` | Consumida |  |
| POST | `/v1/instances/{instance_id}/applications` | Consumida |  |
| GET | `/v1/service-instances/{service_id}` | Consumida |  |
| DELETE | `/v1/service-instances/{service_id}` | No aplicable | Destruye servicio y KVM; el portal ofrece retirar la aplicación o eliminar el VPS por separado. |
| GET | `/v1/service-jobs/{job_id}/trace` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/provisioning` | Consumida |  |
| GET | `/v1/service-jobs/{job_id}` | Consumida |  |
| GET | `/v1/service-jobs/{job_id}/device-login` | Consumida |  |
| POST | `/v1/service-jobs/{job_id}/retry` | Consumida |  |
| POST | `/v1/service-jobs/{job_id}/subscription/restart` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/deliver` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/credentials` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/management` | Consumida |  |
| DELETE | `/v1/service-instances/{service_id}/management` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/releases` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/release-operations` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/application/removal` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/application/removal` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/guest-operations` | Consumida |  |
| GET | `/v1/network/retained-addresses` | Consumida |  |
| GET | `/v1/application-schemas` | Consumida |  |
| GET | `/v1/application-schemas/{application_id}` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/environment` | Consumida |  |
| PATCH | `/v1/service-instances/{service_id}/environment` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/access-link` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/access-link/{guest_operation_id}` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/environment/{name}/reveal` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/environment/validate` | Consumida |  |
| GET | `/v1/instances/{instance_id}/docker/projects` | Consumida |  |
| POST | `/v1/instances/{instance_id}/docker/projects` | Consumida |  |
| POST | `/v1/instances/{instance_id}/docker/projects/validate` | Consumida |  |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}` | Consumida |  |
| PUT | `/v1/instances/{instance_id}/docker/projects/{name}` | Consumida |  |
| DELETE | `/v1/instances/{instance_id}/docker/projects/{name}` | Consumida |  |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/revisions` | Consumida |  |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/revisions/{revision}` | Consumida |  |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/environment/{variable}/reveal` | Consumida |  |
| PATCH | `/v1/instances/{instance_id}/docker/projects/{name}/environment` | Consumida |  |
| POST | `/v1/instances/{instance_id}/docker/operations` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/docker/projects` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/docker/projects` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/docker/projects/validate` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}` | Consumida |  |
| PUT | `/v1/service-instances/{service_id}/docker/projects/{name}` | Consumida |  |
| DELETE | `/v1/service-instances/{service_id}/docker/projects/{name}` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/revisions` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/revisions/{revision}` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/environment/{variable}/reveal` | Consumida |  |
| PATCH | `/v1/service-instances/{service_id}/docker/projects/{name}/environment` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/docker/operations` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/routes` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/docker/projects/{name}/routes` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}` | Consumida |  |
| DELETE | `/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}` | Consumida |  |
| POST | `/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}/publish` | Consumida |  |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/routes` | Consumida |  |
| POST | `/v1/instances/{instance_id}/docker/projects/{name}/routes` | Consumida |  |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}` | Consumida |  |
| DELETE | `/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}` | Consumida |  |
| POST | `/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}/publish` | Consumida |  |
| GET | `/v1/guest-operations/{guest_operation_id}` | Consumida |  |
| GET | `/v1/service-workers` | Consumida |  |
| POST | `/v1/service-jobs/{job_id}/cancel` | Pendiente de integración | BFF y cliente listos; falta el control para cancelar una instalación en curso. |
| POST | `/v1/service-instances/{service_id}/connections` | Pendiente de integración | BFF y cliente listos; falta la pantalla de canales del agente (Telegram). |
| POST | `/v1/service-instances/{service_id}/reauthenticate` | Consumida |  |
| GET | `/v1/service-instances/{service_id}/tls-ca` | Consumida |  |
| POST | `/v1/test-campaigns` | Administración interna | Solo la usa la campaña de certificación desde el BFF; sin pantalla. |
| GET | `/v1/test-campaigns/{run_id}` | Administración interna | Solo la usa la campaña de certificación desde el BFF; sin pantalla. |
| POST | `/v1/test-campaigns/{run_id}/heartbeat` | Administración interna | Solo la usa la campaña de certificación desde el BFF; sin pantalla. |
| POST | `/v1/test-campaigns/{run_id}/finish` | Administración interna | Solo la usa la campaña de certificación desde el BFF; sin pantalla. |
| GET | `/v1/router-reconciliation/pending` | Administración interna | Conciliación del router administrado por operaciones de plataforma. |
| POST | `/v1/router-reconciliation/{service_id}/{router_reference}/confirm` | Administración interna | Conciliación del router administrado por operaciones de plataforma. |
| POST | `/v1/router-reconciliation/{service_id}/{router_reference}/verify` | Administración interna | Conciliación del router administrado por operaciones de plataforma. |
