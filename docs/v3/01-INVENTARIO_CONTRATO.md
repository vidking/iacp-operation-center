# IACoC 3.0 — Inventario del contrato

Fuente: `IACP_OPENAPI_candidata_208d146.json` (SHA-256 `e224581824e6d5fb…`), candidata de IACP **todavía sin certificar**. Se regenera con `python3 -I scripts/v3/contract-inventory.py` al recibir el contrato certificado.

122 rutas, 150 operaciones. 120 no declaran el esquema de su respuesta (∅).

| Módulo | Operaciones | Sin esquema |
| --- | ---: | ---: |
| Fuera del portal (interno o certificación) | 30 | 21 |
| Docker Manager | 30 | 30 |
| Variables y credenciales | 14 | 14 |
| Terminal | 5 | 5 |
| Dominios | 10 | 0 |
| Seguridad y acceso | 8 | 3 |
| Snapshots | 5 | 5 |
| Monitorización y actividad | 7 | 7 |
| Sistema operativo y aplicación | 14 | 10 |
| Aprovisionamiento | 13 | 12 |
| Inventario y energía | 14 | 13 |

## Fuera del portal (interno o certificación)

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/health/live` | Live | ∅ |
| GET | `/health/ready` | Ready | ∅ |
| GET | `/v1/guest-delegations/{grant_id}` | Get Delegation Challenge | tipada |
| POST | `/v1/guest-delegations/{grant_id}/claim` | Claim Delegation | tipada |
| POST | `/v1/guest-delegations/{grant_id}/result` | Submit Delegation Result | tipada |
| POST | `/v1/guest-delegations/{grant_id}/start` | Start Delegation | tipada |
| POST | `/v1/instances/{instance_id}/dns/reconcile` | Reconcile Instance Dns | ∅ |
| POST | `/v1/instances/{instance_id}/docker/operations` | Instalar Docker, inventario y ciclo de vida | ∅ |
| POST | `/v1/instances/{instance_id}/provision` | Aplicar el plan de una instancia | ∅ |
| POST | `/v1/instances/{instance_id}/reconcile` | Reconciliar una operación incierta | ∅ |
| GET | `/v1/network/retained-addresses` | Direcciones retenidas pendientes de liberación | ∅ |
| GET | `/v1/observability` | Consultar el estado de observabilidad | ∅ |
| GET | `/v1/operations` | Consultar el historial de operaciones | ∅ |
| POST | `/v1/operations` | Encolar una orden de orquestación | ∅ |
| GET | `/v1/operations/{operation_id}` | Seguir una operación por su UUID | ∅ |
| GET | `/v1/router-reconciliation/pending` | Pending Router Revocations | ∅ |
| POST | `/v1/router-reconciliation/{service_id}/{router_reference}/confirm` | Confirm Router Revocation | ∅ |
| POST | `/v1/router-reconciliation/{service_id}/{router_reference}/verify` | Verify Router Binding | ∅ |
| GET | `/v1/service-instances/{service_id}/delegations` | Service Delegations | tipada |
| POST | `/v1/service-instances/{service_id}/delegations` | Delegate Owner Action | tipada |
| DELETE | `/v1/service-instances/{service_id}/delegations/{grant_id}` | Revoke Delegation | tipada |
| POST | `/v1/service-instances/{service_id}/delegations/{grant_id}/reconcile` | Reconcile Delegation | tipada |
| POST | `/v1/service-instances/{service_id}/docker/operations` | Inventario y operaciones sobre proyectos o contenedores | ∅ |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/delegations` | Delegate Domain | tipada |
| GET | `/v1/service-workers` | Service Workers | ∅ |
| POST | `/v1/test-campaigns` | Create Test Campaign | ∅ |
| GET | `/v1/test-campaigns/{run_id}` | Get Test Campaign | ∅ |
| POST | `/v1/test-campaigns/{run_id}/finish` | Finish Test Campaign | ∅ |
| POST | `/v1/test-campaigns/{run_id}/heartbeat` | Heartbeat Test Campaign | ∅ |
| GET | `/v1/workers` | Consultar workers y heartbeats | ∅ |

## Docker Manager

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/instances/{instance_id}/docker/projects` | Proyectos Docker de una KVM sin aplicación | ∅ |
| POST | `/v1/instances/{instance_id}/docker/projects` | Crear un proyecto | ∅ |
| POST | `/v1/instances/{instance_id}/docker/projects/validate` | Validar un Compose | ∅ |
| DELETE | `/v1/instances/{instance_id}/docker/projects/{name}` | Eliminar un proyecto | ∅ |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}` | Leer un proyecto | ∅ |
| PUT | `/v1/instances/{instance_id}/docker/projects/{name}` | Editar un proyecto | ∅ |
| PATCH | `/v1/instances/{instance_id}/docker/projects/{name}/environment` | Cambiar variables | ∅ |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/environment/{variable}/reveal` | Revelar una variable del proyecto | ∅ |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/revisions` | Revisiones aplicadas de un proyecto | ∅ |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/revisions/{revision}` | Leer una revisión aplicada | ∅ |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/routes` | Dominios publicados de un proyecto de la KVM | ∅ |
| POST | `/v1/instances/{instance_id}/docker/projects/{name}/routes` | Publicar un servicio con dominio y TLS | ∅ |
| DELETE | `/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}` | Retirar un dominio publicado | ∅ |
| GET | `/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}` | Estado del dominio y de su certificado | ∅ |
| POST | `/v1/instances/{instance_id}/docker/projects/{name}/routes/{route_id}/publish` | Verificar el dominio propio y publicar, o repetir una publicación fallida | ∅ |
| GET | `/v1/service-instances/{service_id}/docker/projects` | Proyectos Docker personalizados registrados | ∅ |
| POST | `/v1/service-instances/{service_id}/docker/projects` | Crear y desplegar un proyecto | ∅ |
| POST | `/v1/service-instances/{service_id}/docker/projects/validate` | Validar un Compose sin aplicarlo | ∅ |
| DELETE | `/v1/service-instances/{service_id}/docker/projects/{name}` | Eliminar un proyecto personalizado | ∅ |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}` | Definición Compose y variables de un proyecto personalizado | ∅ |
| PUT | `/v1/service-instances/{service_id}/docker/projects/{name}` | Aplicar un Compose nuevo con reversión | ∅ |
| PATCH | `/v1/service-instances/{service_id}/docker/projects/{name}/environment` | Cambiar variables del proyecto | ∅ |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/environment/{variable}/reveal` | Revelar una variable de un proyecto personalizado | ∅ |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/revisions` | Revisiones aplicadas de un proyecto personalizado | ∅ |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/revisions/{revision}` | Definición aplicada en una revisión, para compararla o revertir | ∅ |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/routes` | Dominios publicados de un proyecto propio | ∅ |
| POST | `/v1/service-instances/{service_id}/docker/projects/{name}/routes` | Publicar un servicio con dominio y TLS | ∅ |
| DELETE | `/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}` | Retirar un dominio publicado | ∅ |
| GET | `/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}` | Estado del dominio y de su certificado | ∅ |
| POST | `/v1/service-instances/{service_id}/docker/projects/{name}/routes/{route_id}/publish` | Verificar el dominio propio y publicar, o repetir una publicación fallida | ∅ |

## Variables y credenciales

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/environments` | Consultar el entorno lógico habilitado | ∅ |
| GET | `/v1/instances/{instance_id}/root-password` | Consultar la contraseña de root | ∅ |
| PUT | `/v1/instances/{instance_id}/root-password` | Cambiar manualmente la contraseña de root | ∅ |
| POST | `/v1/service-instances/{service_id}/access-link` | Solicitar el enlace de un solo uso de la interfaz web de OpenClaw (requiere environment-secret-reveal) | ∅ |
| GET | `/v1/service-instances/{service_id}/access-link/{guest_operation_id}` | Recoger UNA vez el enlace emitido; caduca a los diez minutos | ∅ |
| POST | `/v1/service-instances/{service_id}/connections` | Configure Service Connections | ∅ |
| POST | `/v1/service-instances/{service_id}/credentials` | Retrieve Service Credentials | ∅ |
| GET | `/v1/service-instances/{service_id}/environment` | Variables administradas por IACP; las sensibles salen enmascaradas | ∅ |
| PATCH | `/v1/service-instances/{service_id}/environment` | Agregar, modificar, rotar o eliminar variables y recrear la aplicación | ∅ |
| POST | `/v1/service-instances/{service_id}/environment/validate` | Validar un cambio de variables sin aplicarlo | ∅ |
| GET | `/v1/service-instances/{service_id}/environment/{name}/reveal` | Revelar el valor de UNA variable sensible recuperable (requiere ámbito environment-secret-reveal) | ∅ |
| POST | `/v1/service-instances/{service_id}/reauthenticate` | Reautenticar un agente | ∅ |
| GET | `/v1/service-jobs/{job_id}/device-login` | Get Service Device Login | ∅ |
| POST | `/v1/service-jobs/{job_id}/subscription/restart` | Reiniciar el enlace de suscripción OpenAI | ∅ |

## Terminal

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/instances/{instance_id}/console-sessions` | Sesiones de consola de la KVM (auditoría) | ∅ |
| POST | `/v1/instances/{instance_id}/console-sessions` | Abrir una sesión de consola temporal (VPS o contenedor) | ∅ |
| DELETE | `/v1/instances/{instance_id}/console-sessions/{session_id}` | Revocar una sesión de consola | ∅ |
| GET | `/v1/instances/{instance_id}/console-sessions/{session_id}` | Estado de una sesión de consola | ∅ |
| GET | `/v1/service-instances/{service_id}/tls-ca` | Service Tls Ca | ∅ |

## Dominios

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/domains/availability` | Domain Availability | tipada |
| GET | `/v1/service-instances/{service_id}/domains` | Service Domains | tipada |
| POST | `/v1/service-instances/{service_id}/domains` | Attach External Domain | tipada |
| DELETE | `/v1/service-instances/{service_id}/domains/{domain_id}` | Detach External Domain | tipada |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/apply` | Aplicar un cambio de dominio en una aplicación administrada | tipada |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/challenge` | Renew External Challenge | tipada |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify` | Verify External Domain | tipada |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify-alias` | Verify External Alias | tipada |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify-primary` | Verify External Primary | tipada |
| POST | `/v1/service-instances/{service_id}/domains/{domain_id}/verify-redirect` | Verify External Redirect | tipada |

## Seguridad y acceso

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/instances/{instance_id}/firewall` | Reglas del firewall del sistema operativo | tipada |
| PUT | `/v1/instances/{instance_id}/firewall` | Activar, desactivar o cambiar la política de entrada | tipada |
| POST | `/v1/instances/{instance_id}/firewall/rules` | Añadir una regla | tipada |
| DELETE | `/v1/instances/{instance_id}/firewall/rules/{rule_id}` | Eliminar una regla | tipada |
| PUT | `/v1/instances/{instance_id}/firewall/rules/{rule_id}` | Modificar una regla | tipada |
| GET | `/v1/instances/{instance_id}/ssh-keys` | Claves SSH autorizadas para root | ∅ |
| POST | `/v1/instances/{instance_id}/ssh-keys` | Añadir una clave SSH | ∅ |
| DELETE | `/v1/instances/{instance_id}/ssh-keys/{key_id}` | Quitar una clave SSH | ∅ |

## Snapshots

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/instances/{instance_id}/snapshot-operations/{operation_id}` | Seguir una operación de snapshot | ∅ |
| GET | `/v1/instances/{instance_id}/snapshots` | Snapshot disponible y última operación | ∅ |
| POST | `/v1/instances/{instance_id}/snapshots` | Crear el snapshot (reemplaza al anterior) | ∅ |
| DELETE | `/v1/instances/{instance_id}/snapshots/{name}` | Eliminar el snapshot | ∅ |
| POST | `/v1/instances/{instance_id}/snapshots/{name}/restore` | Restaurar la KVM al snapshot | ∅ |

## Monitorización y actividad

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/audit/requests` | Quién solicitó cada operación de cambio o de acceso a credenciales | ∅ |
| GET | `/v1/events` | Consultar eventos técnicos | ∅ |
| GET | `/v1/events/feed` | Eventos de operaciones y servicios desde un cursor | ∅ |
| GET | `/v1/events/head` | Cursor del último evento | ∅ |
| GET | `/v1/events/stream` | Eventos en vivo (Server-Sent Events) | ∅ |
| GET | `/v1/guest-operations/{guest_operation_id}` | Consultar el resultado de una operación de administración | ∅ |
| GET | `/v1/instances/{instance_id}/metrics` | Métricas actuales e históricas de una KVM | ∅ |

## Sistema operativo y aplicación

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/applications` | Applications Catalog | tipada |
| POST | `/v1/instances/{instance_id}/applications` | Instalar una aplicación del catálogo en una KVM existente | ∅ |
| GET | `/v1/instances/{instance_id}/capabilities` | Consultar restricciones y evidencias de una instancia | tipada |
| POST | `/v1/instances/{instance_id}/reinstall` | Reinstalar la VPS (destruye sus datos) | tipada |
| GET | `/v1/instances/{instance_id}/reinstall-impact` | Vista previa del impacto de reconstruir la VPS | ∅ |
| GET | `/v1/instances/{instance_id}/reinstall/{operation_id}` | Estado de una reinstalación | tipada |
| GET | `/v1/service-instances/{service_id}/application/removal` | Vista previa del impacto de eliminar la aplicación sin destruir la KVM | ∅ |
| POST | `/v1/service-instances/{service_id}/application/removal` | Eliminar la aplicación y conservar la KVM (requiere confirmación explícita) | ∅ |
| POST | `/v1/service-instances/{service_id}/deliver` | Deliver Service | ∅ |
| POST | `/v1/service-instances/{service_id}/guest-operations` | Solicitar una operación fija sobre la aplicación administrada | ∅ |
| DELETE | `/v1/service-instances/{service_id}/management` | Revocar definitivamente la administración de la aplicación | ∅ |
| GET | `/v1/service-instances/{service_id}/management` | Consultar el modo de gestión y las operaciones disponibles | ∅ |
| POST | `/v1/service-instances/{service_id}/release-operations` | Actualizar o revertir el release de una aplicación administrada | ∅ |
| GET | `/v1/service-instances/{service_id}/releases` | Consultar el release instalado y las transiciones aprobadas | ∅ |

## Aprovisionamiento

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| POST | `/v1/agent-providers/models` | Modelos que la clave del proveedor puede usar | ∅ |
| GET | `/v1/application-schemas` | Campos, validaciones y capacidades configurables por aplicación | ∅ |
| GET | `/v1/application-schemas/{application_id}` | Esquema declarativo de una aplicación | ∅ |
| GET | `/v1/images` | Consultar Golden Images y su autorización | ∅ |
| GET | `/v1/instances/{instance_id}/network` | Observar las IP de una instancia | ∅ |
| GET | `/v1/network-profiles` | Consultar perfiles de red disponibles | ∅ |
| GET | `/v1/plans` | Consultar los planes certificados | ∅ |
| GET | `/v1/provisioning-catalog` | Provisioning Catalog | tipada |
| GET | `/v1/service-instances/{service_id}/provisioning` | Consultar el estado de aprovisionamiento | ∅ |
| GET | `/v1/service-jobs/{job_id}` | Get Service Job | ∅ |
| POST | `/v1/service-jobs/{job_id}/cancel` | Cancel Service Job | ∅ |
| POST | `/v1/service-jobs/{job_id}/retry` | Retry Service Job | ∅ |
| GET | `/v1/service-jobs/{job_id}/trace` | Consultar trazabilidad del bootstrap | ∅ |

## Inventario y energía

| Método | Ruta | Resumen | Respuesta |
| --- | --- | --- | --- |
| GET | `/v1/instances` | Consultar las instancias del tenant | ∅ |
| POST | `/v1/instances` | Crear una instancia técnica | ∅ |
| DELETE | `/v1/instances/{instance_id}` | Destruir una instancia | ∅ |
| GET | `/v1/instances/{instance_id}` | Consultar una instancia | ∅ |
| GET | `/v1/instances/{instance_id}/hostname` | Consultar el hostname del servidor | ∅ |
| PUT | `/v1/instances/{instance_id}/hostname` | Cambiar el hostname del servidor | ∅ |
| GET | `/v1/instances/{instance_id}/power` | Consultar el estado de energía | ∅ |
| POST | `/v1/instances/{instance_id}/power/reboot` | Reiniciar una instancia | ∅ |
| POST | `/v1/instances/{instance_id}/power/shutdown` | Apagar una instancia | ∅ |
| POST | `/v1/instances/{instance_id}/power/start` | Encender una instancia | ∅ |
| GET | `/v1/service-instances` | List Service Instances | ∅ |
| POST | `/v1/service-instances` | Create Service Instance | ∅ |
| DELETE | `/v1/service-instances/{service_id}` | Delete Service Instance | ∅ |
| GET | `/v1/service-instances/{service_id}` | Get Service Instance | tipada |
