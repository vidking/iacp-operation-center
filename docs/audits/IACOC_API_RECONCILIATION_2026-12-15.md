# Reconciliación de API DEV — 2026-12-15

## Revisión observada

- Imagen activa por SSH de solo lectura al inicio: `scm.cyberfuel.com/cyberfuel/iacp-controlplane:258bda2a9728ce86d19ca2cd99e5a1793a598115`; verificada al cierre en `scm.cyberfuel.com/cyberfuel/iacp-controlplane:f173d7567325027671b26015994641bc28c5b88b`.
- OpenAPI 1.0.0, 93 rutas, SHA-256 `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94`.
- Snapshot completo: [OpenAPI DEV](IACP_DEV_OPENAPI_2026-12-15_CURRENT.json).
- Respecto del snapshot RC8 `IACP_DEV_OPENAPI_2026-12-14_BARE_DOCKER.json`, se añadieron cinco operaciones de firewall y dos de reinstalación destructiva; los tres schemas añadidos incluyen requests de firewall y `ReinstallRequest`.

## Firewall

Operaciones publicadas con Bearer:

| Operación | Método y ruta | Request publicado |
| --- | --- | --- |
| `getInstanceFirewall` | `GET /v1/instances/{instance_id}/firewall` | Sin body |
| `setInstanceFirewall` | `PUT /v1/instances/{instance_id}/firewall` | `FirewallSettingsRequest` |
| `addInstanceFirewallRule` | `POST /v1/instances/{instance_id}/firewall/rules` | `FirewallRuleRequest` |
| `updateInstanceFirewallRule` | `PUT /v1/instances/{instance_id}/firewall/rules/{rule_id}` | `FirewallRuleRequest` |
| `removeInstanceFirewallRule` | `DELETE /v1/instances/{instance_id}/firewall/rules/{rule_id}` | Sin body |

`FirewallRuleRequest` restringe acción a `accept/drop`, protocolo a `tcp/udp`, puerto a 1–65535, puerto final opcional, origen IP/CIDR opcional y comentario de hasta 100 caracteres. `FirewallSettingsRequest` expone `enabled` y `default_inbound` (`accept/drop`), ambos opcionales y anulables.


## Reinstalación de KVM

`POST /v1/instances/{instance_id}/reinstall` requiere `Idempotency-Key` y `ReinstallRequest` (`confirm_name`, credenciales nuevas `access`, imagen opcional) y responde 202 con schema vacío. Su descripción advierte que borra todos los datos. `GET /v1/instances/{instance_id}/reinstall/{operation_id}` también responde sin schema.

Se clasifica `BACKEND_AVAILABLE`, `CONTRACT_INCOMPLETE`, `UI_PENDING`. Faltan estado/resultados tipados, transición de IP/credenciales, guards de estado/ownership, auditoría, política de concurrencia/reintento y condiciones para verificar persistencia o rollback. No se expone una acción de reinstalación hasta que esos aspectos sean contractuales y probables de forma segura en recurso desechable.

## Regeneración y deriva

Se regeneró `packages/api-client/src/generated-openapi.ts` dentro del runner Docker desde el snapshot citado. El chequeo de deriva compara contra este último snapshot auditado; los snapshots del 14 de diciembre y la primera captura del 15 de diciembre permanecen como registros históricos.

No se inspeccionó ni modificó el Control Plane. El checkout hermano estaba fuera de sincronía con la imagen desplegada; se usaron únicamente el OpenAPI HTTPS y la etiqueta activa observada por SSH.

## Reconciliación de continuidad — despliegue DEV `3481fc9`

- El runtime DEV observado el 15-12-2026 está en `controlplane-3481fc9464a6b28ab1724b202e5d06af8b2622bf`; conserva el mismo OpenAPI (93 rutas / 112 operaciones, SHA-256 `0c5540…`). El snapshot y `contract:drift` siguen coincidiendo.
- El cambio de comportamiento posterior al snapshot es la publicación/configuración del emisor Google Trust Services con External Account Binding y la disponibilidad de evidencia de CA pública/runtime. La política de selección, fallback, presupuesto ACME y failover pertenece al Control Plane. IACoC no selecciona CA ni asume que el emisor esté disponible por aparecer en documentación.
- El `GET /v1/service-instances/{service_id}/tls-ca` observado en el contrato local tiene un response schema genérico; el portal conserva TLS/CA como evidencia publicada. No se habilitan operaciones de issuer, Multi-CA o ACME desde IACoC sin contrato tipado y evidencia LIVE de la respuesta.
- El checkout de Claude `ade32e0` contiene cambios posteriores para OAuth de dispositivo y red estática, pero no se confirmó en el runtime DEV inspeccionado. No integrar esos cambios como capacidades LIVE hasta observarlos en DEV y verificar sus schemas/semántica. No se modificó el repositorio IACP.

### Pantalla → acción → API: alcance actual

| Pantalla | Acción | Endpoint DEV | Estado de contrato/BFF/UI | Permiso y resultado |
| --- | --- | --- | --- | --- |
| Marketplace / wizard | Consultar ambiente, planes, imágenes y perfiles de red | `GET /v1/environments`, `/v1/plans`, `/v1/images`, `/v1/network-profiles` | Contrato disponible; integración existente | Bearer en conexión LIVE; catálogo visible sólo tras validación. Sin evidencia de mutación de aprovisionamiento en esta sesión. |
| VPS / Infrastructure | Consultar instancia y red observada | `GET /v1/instances/{instance_id}`, `/network` | Integrado en RC9 | IACP decide el alcance del Bearer para el recurso; DNS no sustituye IP observada. |
| Applications / Docker | Leer policy y capacidades del servicio | `GET /v1/service-instances/{service_id}/manage/management` y rutas Docker publicadas | Integración existente, condicionada a ownership/mode/capabilities | En Self-managed no se habilita gestión del invitado; cada endpoint decide autorización. |
| Domains & TLS | Consultar dominios/publicación y evidencia TLS | `GET /v1/service-instances/{service_id}/domains`, detalle de servicio y `/tls-ca` donde esté publicado | UI presenta evidencia; sin selección CA | Estado DNS/HTTP/HTTPS separado; CA desconocida se mantiene desconocida. |
| Campaign Manager | Consultar/registrar una campaña autorizada | Rutas de campañas de `docs/audits/IACP_DEV_OPENAPI_2026-12-15_CURRENT.json` | Contrato disponible; esta sesión no confirmó ventana ni admisión | No se aprovisionó. La admisión no garantiza lock global ni disponibilidad física. |
