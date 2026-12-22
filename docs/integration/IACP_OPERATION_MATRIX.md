# Integración de operaciones IACP

Generada por `node scripts/integration-matrix.mjs`. Cada fila de operación proviene del OpenAPI DEV. Una operación nueva o con ruta distinta entra en tareas pendientes hasta reconciliar su actor y contrato.

La columna física separa evidencia del Control Plane de la certificación desde IACoC.

## Tareas pendientes de integración

- `POST /v1/service-instances/{service_id}/credentials` · Recibo seguro de credenciales desde el catálogo de entrega: BFF deriva los campos permitidos de web_fields, exige recibo y no almacena valores; la respuesta del endpoint sigue sin schema OpenAPI

## Operaciones publicadas

| Endpoint | Disponible en DEV | Estado IACoC | Superficie | GUI LIVE | Físico |
| --- | --- | --- | --- | --- | --- |
| `GET /health/live` | Sí | integrada | Comprobaciones de conexión | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /health/ready` | Sí | integrada | Comprobaciones de conexión | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/environments` | Sí | integrada | Marketplace y wizard | Wizard DEV, lectura de catálogo confirmada | Pendiente en GUI |
| `GET /v1/images` | Sí | integrada | Marketplace y wizard | Wizard DEV, lectura de catálogo confirmada | Pendiente en GUI |
| `GET /v1/plans` | Sí | integrada | Marketplace y wizard | Wizard DEV, lectura de catálogo confirmada | Pendiente en GUI |
| `GET /v1/network-profiles` | Sí | integrada | Marketplace y wizard | Wizard DEV, lectura de catálogo confirmada | Pendiente en GUI |
| `POST /v1/operations` | Sí | actor específico | Cola de operador. El portal usa acciones específicas. | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/operations` | Sí | integrada | Seguimiento de operaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/provision` | Sí | flujo alternativo | Apply de un plan existente. El wizard usa un alta que crea y encola. Falta validar la continuación segura de planes. | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/instances/{instance_id}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Lectura histórica RC23 | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/reconcile` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/metrics` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/snapshots` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/snapshots` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/snapshots/{name}/restore` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/instances/{instance_id}/snapshots/{name}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/snapshot-operations/{operation_id}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/ssh-keys` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/ssh-keys` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `PUT /v1/instances/{instance_id}/root-password` | Sí | integrada | Acceso SSH del VPS: cambio de contraseña root con solicitud autenticada; el valor no se persiste ni se devuelve | BFF/API client/panel implementados; componente verificado localmente, sin recurso DEV disponible para prueba LIVE del consumidor | IACP campaña 20261218160720: nueva contraseña validada por SSH desde fuera y anterior rechazada; es evidencia del backend |
| `GET /v1/events/feed` | Sí | integrada | Recuperación REST del feed al reconectar el canal SSE del portal | BFF, API client y hook de sincronización integrados; regresión de ruta local, sin sesión LIVE de IACoC verificada en este corte | IACP eventos SSE 10/10; feed REST descrito como fuente de recuperación, no acredita al consumidor |
| `GET /v1/audit/requests` | Sí | integrada | API Explorer de solo lectura para diagnóstico de auditoría del consumidor; no forma parte de la navegación cloud principal | Whitelisted para lectura en API Explorer; sin pantalla de auditoría dedicada | Contrato DEV publicado; la campaña física 102 no certifica una vista de auditoría IACoC |
| `GET /v1/events/head` | Sí | integrada | Obtiene el cursor inicial para escuchar cambios nuevos sin replay histórico | Usado por el hook SSE para iniciar el canal desde el cursor actual; validación local BFF/API client | IACP eventos SSE 10/10; GUI LIVE consumidor pendiente |
| `GET /v1/events/stream` | Sí | integrada | Avisos SSE de operación/servicio; invalidan consultas REST y el feed REST permite recuperar cambios al reconectar | BFF SSE protegido con sesión Administrador; el hook se limita a conexiones autenticadas y conserva REST como fuente de verdad | IACP eventos SSE 10/10; el canal no transporta detalles libres ni secretos |
| `GET /v1/instances/{instance_id}/capabilities` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/reinstall` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/console-sessions` | Sí | integrada | Terminal temporal del VPS/contenedor dentro del workspace contextual | xterm y puente WebSocket BFF implementados; el ticket queda únicamente en memoria BFF, sin LIVE GUI tras limpieza | IACP campaña de consola `20261218160718`: sesión root y ticket de un solo uso PASS; GUI IACoC no certificada |
| `GET /v1/instances/{instance_id}/console-sessions` | Sí | integrada | Inventario/auditoría de sesiones activas desde el adaptador de mantenimiento | Adaptador BFF; la interfaz opera sobre la sesión iniciada y no publica tickets | IACP campaña de consola `20261218160718` reporta sesión cerrada y auditada |
| `GET /v1/instances/{instance_id}/console-sessions/{session_id}` | Sí | integrada | Lectura del estado de sesión sin ticket | Adaptador BFF; no se certificó desde GUI IACoC en este corte | IACP campaña de consola `20261218160718` verificó estado/auditoría de sesión |
| `DELETE /v1/instances/{instance_id}/console-sessions/{session_id}` | Sí | integrada | Revocación/cierre de sesión temporal desde la GUI del VPS | Botón de cierre revoca por el BFF; ticket eliminado al abrir y no se envía al navegador | IACP campaña de consola `20261218160718` verificó cierre, auditoría y retiro de la llave efímera |
| `GET /v1/instances/{instance_id}/reinstall-impact` | Sí | integrada | Vista previa de reinstalación reutilizada por el formulario dinámico de aplicación; confirma destrucción, preservación, dominio y rollback publicados por IACP | Consulta y bloqueo de impacto cubiertos por pruebas locales; ejecución LIVE destructiva no realizada | IACP campaign de reconstrucción en feat/plataforma-integral-dev; no se atribuye certificación GUI IACoC |
| `GET /v1/instances/{instance_id}/reinstall/{operation_id}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/firewall` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `PUT /v1/instances/{instance_id}/firewall` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/firewall/rules` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `PUT /v1/instances/{instance_id}/firewall/rules/{rule_id}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/instances/{instance_id}/firewall/rules/{rule_id}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/instances/{instance_id}/ssh-keys/{key_id}` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/power` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/network` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/power/start` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/power/shutdown` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/power/reboot` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/operations/{operation_id}` | Sí | integrada | Seguimiento de operaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/dns/reconcile` | Sí | integrada | VPS, acceso, ciclo de vida y protección | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/events` | Sí | integrada | Administración avanzada y diagnóstico | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/workers` | Sí | integrada | Administración avanzada y diagnóstico | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/observability` | Sí | integrada | Administración avanzada y diagnóstico | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/applications` | Sí | integrada | Marketplace, catálogo contextual de software, wizard y reinstalación; Hermes, OpenClaw, n8n, Nextcloud. | Wizard DEV, lectura de catálogo confirmada | Pendiente en GUI |
| `POST /v1/agent-providers/models` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/provisioning-catalog` | Sí | integrada | Marketplace y wizard | Wizard DEV, lectura de catálogo confirmada | Pendiente en GUI |
| `GET /v1/domains/availability` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/domains` | Sí | integrada | Dominios y TLS contextual por service_id y domain_id. DEV 959b149 identifica publicaciones por aplicación y observaciones TLS por FQDN. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains/{domain_id}/verify` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains/{domain_id}/verify-redirect` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains/{domain_id}/verify-alias` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains/{domain_id}/verify-primary` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains/{domain_id}/apply` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains/{domain_id}/challenge` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/service-instances/{service_id}/domains/{domain_id}` | Sí | integrada | Dominios y TLS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/domains/{domain_id}/delegations` | Sí | integrada | Delegaciones DNS: confirmación, código temporal en memoria y revocación desde la GUI | Prueba de componente aislada para confirmación/código; Chromium LIVE pendiente | La API DEV ofrece la acción; recorrido GUI físico pendiente |
| `GET /v1/service-instances/{service_id}/delegations` | Sí | integrada | Delegaciones DNS y catálogo de acciones del propietario | Consulta implementada en el workspace; Chromium LIVE pendiente | Contrato DEV publicado; certificación IACoC pendiente |
| `POST /v1/service-instances/{service_id}/delegations` | Sí | integrada | Configuración de aplicación: acciones filtradas por capabilities, confirmación y código temporal en memoria | Prueba de componente de consentimiento y ocultamiento; Chromium LIVE pendiente | IACP publica el contrato en DEV; recorrido desde la GUI pendiente |
| `DELETE /v1/service-instances/{service_id}/delegations/{grant_id}` | Sí | integrada | Delegaciones DNS | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/delegations/{grant_id}/reconcile` | Sí | integrada | Delegaciones DNS de un dominio, confirmación y estado reconciliado | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/guest-delegations/{grant_id}` | Sí | actor específico | Protocolo del agente invitado autenticado por concesión. El portal administra la oferta. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/guest-delegations/{grant_id}/claim` | Sí | actor específico | Protocolo del agente invitado autenticado por concesión. El portal administra la oferta. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/guest-delegations/{grant_id}/result` | Sí | actor específico | Protocolo del agente invitado autenticado por concesión. El portal administra la oferta. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/guest-delegations/{grant_id}/start` | Sí | actor específico | Protocolo del agente invitado autenticado por concesión. El portal administra la oferta. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | IACP n8n en 1e853de; GUI física pendiente |
| `GET /v1/service-instances` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/applications` | Sí | integrada | Catálogo contextual y wizard de instalación sobre VPS existente; verifica nueva identidad del servicio, VPS e IP asignada. Una aplicación de catálogo viva por KVM. | Ruta de instalación contextual y campos dinámicos cubiertos por Playwright aislado; Chromium LIVE mutativo pendiente de KVM vacía elegible | IACP identidad por aplicación DEV 959b149: 33/33 instalación, baja y sustitución conservando KVM/IP. Certificación del consumidor pendiente. |
| `GET /v1/service-instances/{service_id}` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/service-instances/{service_id}` | Sí | integrada por equivalente | Destruye el VPS. El portal usa la baja contextual de KVM con confirmación. | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-jobs/{job_id}/trace` | Sí | integrada | Seguimiento del trabajo y recuperación | Lectura histórica RC23 | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/provisioning` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-jobs/{job_id}` | Sí | integrada | Seguimiento del trabajo y recuperación | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-jobs/{job_id}/device-login` | Sí | integrada | Seguimiento del trabajo y recuperación | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-jobs/{job_id}/retry` | Sí | integrada | Seguimiento del trabajo y recuperación | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-jobs/{job_id}/subscription/restart` | Sí | integrada por equivalente | reauthenticateAgent en modo subscription utiliza esta recuperación en IACP. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/deliver` | Sí | integrada | Configuración de aplicación: entrega explícita solo cuando el servicio espera al cliente y no hay credenciales pendientes | Control condicionado por estado y credentials_available; prueba de componente, Chromium LIVE pendiente | Campaña IACP 20261218043654: entrega PASS para n8n, Nextcloud, Hermes y OpenClaw; GUI IACoC pendiente |
| `POST /v1/service-instances/{service_id}/credentials` | Sí | integración parcial | Recibo seguro de credenciales desde el catálogo de entrega: BFF deriva los campos permitidos de web_fields, exige recibo y no almacena valores; la respuesta del endpoint sigue sin schema OpenAPI | ServiceDeliveryAction aparece en el workspace de aplicaciones y tiene pruebas del consumidor; no se repite LIVE tras cleanup | IACP 20261218125640 certifica gestión/variables, no la GUI del recibo. La campaña 20261218153337 de credenciales web reporta 71/72 comprobaciones del backend; el único FAIL fue un nombre de variable incorrecto en el escenario. IACoC no se certificó físicamente. |
| `GET /v1/service-instances/{service_id}/management` | Sí | integrada | Configuración contextual de aplicaciones | Chromium autenticado por IACoC: policy Managed available=true y navegación Docker, entorno y registros visible en un servicio por producto (Hermes, OpenClaw, n8n, Nextcloud). Relectura posterior: inventario DEV vacío después de cleanup. | IACP 20261218125640: administración Managed PASS para n8n, Nextcloud, Hermes y OpenClaw. Evidencia del backend; no certifica mutaciones GUI IACoC. |
| `DELETE /v1/service-instances/{service_id}/management` | Sí | integración de compatibilidad | El flujo por defecto conserva permisos y evita el traspaso clásico. | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/releases` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/release-operations` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/application/removal` | Sí | integrada | Administración del recurso y configuración de aplicación | Impacto consumido antes de habilitar eliminación; sin recurso DEV para GUI LIVE en RC26 | IACP identidad por aplicación DEV 959b149: 33/33 instalación, baja y sustitución conservando KVM/IP. Certificación del consumidor pendiente. |
| `POST /v1/service-instances/{service_id}/application/removal` | Sí | integrada | Sustitución desde Sistema operativo y software: impacto, elección de datos, confirmación, seguimiento persistente de la retirada y verificación del VPS e inventario antes de instalar | Componente real cubierto por pruebas locales; no hay recurso desechable disponible para mutación GUI LIVE en RC26 | IACP identidad por aplicación DEV 959b149: 33/33 instalación, baja y sustitución conservando KVM/IP. Certificación del consumidor pendiente. |
| `POST /v1/service-instances/{service_id}/guest-operations` | Sí | integrada | Seguimiento de operaciones | Sin verificación individual en este corte | Campaña IACP 20261218043654: lectura de entorno PASS en n8n, Nextcloud, Hermes y OpenClaw; GUI IACoC pendiente |
| `GET /v1/network/retained-addresses` | Sí | integrada | Administración avanzada y diagnóstico | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/application-schemas` | Sí | integrada | API Explorer, catálogo de esquemas | RC24, Chromium autenticado, HTTP 200 y cuatro esquemas DEV | Pendiente en GUI |
| `GET /v1/application-schemas/{application_id}` | Sí | integrada | Esquemas de configuración | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/environment` | Sí | integrada | Entorno, validación y secretos enmascarados | Chromium IACoC DEV: HTTP 200 en los cuatro productos; 1 variable (1 sensible) en Hermes/n8n/Nextcloud y 2 (1 sensible) en OpenClaw. Valores omitidos de la evidencia. Relectura posterior no posible tras cleanup. | IACP 20261218125640: lectura, cambio batch, revelación autorizada de secreto y verificación reportados PASS en n8n, Nextcloud, Hermes y OpenClaw; la evidencia es del Control Plane. |
| `PATCH /v1/service-instances/{service_id}/environment` | Sí | integrada | Entorno, validación y secretos enmascarados | Sin verificación individual en este corte | IACP n8n en 1e853de; GUI física pendiente |
| `GET /v1/service-instances/{service_id}/environment/{name}/reveal` | Sí | integrada | Entorno y secretos: revelación individual, bajo scope explícito, solo con acción del Administrador | Adaptador BFF/GUI y pruebas locales; botón LIVE no pulsado (secreto solo se revela con solicitud explícita del operador). | IACP 20261218125640 reporta revelación individual autorizada PASS en los cuatro productos; no equivale a prueba de IACoC. |
| `POST /v1/service-instances/{service_id}/environment/validate` | Sí | integrada | Entorno, validación y secretos enmascarados | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/docker/projects` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/docker/projects` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/docker/projects/validate` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/instances/{instance_id}/docker/projects/{name}` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `PUT /v1/instances/{instance_id}/docker/projects/{name}` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/instances/{instance_id}/docker/projects/{name}` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `PATCH /v1/instances/{instance_id}/docker/projects/{name}/environment` | Sí | integrada | Entorno, validación y secretos enmascarados | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/instances/{instance_id}/docker/operations` | Sí | integrada | Seguimiento de operaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/docker/projects` | Sí | integrada | Docker Manager y workspace Compose | Chromium IACoC DEV: HTTP 200, available=true, 0 proyectos personalizados por producto; respuesta coherente con cleanup. Inventario Docker de contenedores/logs no se alcanzó después de que el inventario de servicios quedara vacío. | IACP 20261218125640: dos proyectos Compose personalizados creados, editados y eliminados por producto; evidencia backend, sin aplicación desde la GUI IACoC. |
| `POST /v1/service-instances/{service_id}/docker/projects` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/docker/projects/validate` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/docker/projects/{name}` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `PUT /v1/service-instances/{service_id}/docker/projects/{name}` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `DELETE /v1/service-instances/{service_id}/docker/projects/{name}` | Sí | integrada | Docker Manager y workspace Compose | Sin verificación individual en este corte | Pendiente en GUI |
| `PATCH /v1/service-instances/{service_id}/docker/projects/{name}/environment` | Sí | integrada | Entorno, validación y secretos enmascarados | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/docker/operations` | Sí | integrada | Seguimiento de operaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/guest-operations/{guest_operation_id}` | Sí | integrada | Seguimiento de operaciones | Sin verificación individual en este corte | Campaña IACP 20261218043654: seguimiento de operación de entorno PASS en n8n, Nextcloud y Hermes; OpenClaw tuvo timeout intermitente y reintento exitoso; GUI IACoC pendiente |
| `GET /v1/service-workers` | Sí | integrada | Administración avanzada y diagnóstico | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-jobs/{job_id}/cancel` | Sí | integrada | Seguimiento del trabajo y recuperación | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/connections` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/service-instances/{service_id}/reauthenticate` | Sí | integrada | Configuración contextual de aplicaciones | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/service-instances/{service_id}/tls-ca` | Sí | integrada | Dominios y TLS, CA del piloto para acceso por IP | Formato y autorización probados en BFF; falta un servicio IP autorizado para descarga LIVE | Pendiente en GUI |
| `POST /v1/test-campaigns` | Sí | integrada | Test Campaigns y admisión | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/test-campaigns/{run_id}` | Sí | integrada | Test Campaigns y admisión | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/test-campaigns/{run_id}/heartbeat` | Sí | integrada | Test Campaigns y admisión | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/test-campaigns/{run_id}/finish` | Sí | integrada | Test Campaigns y admisión | Sin verificación individual en este corte | Pendiente en GUI |
| `GET /v1/router-reconciliation/pending` | Sí | actor específico | Protocolo del AI Router. Pendiente contrato de administración para tenant. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/router-reconciliation/{service_id}/{router_reference}/confirm` | Sí | actor específico | Protocolo del AI Router. Pendiente contrato de administración para tenant. | Sin verificación individual en este corte | Pendiente en GUI |
| `POST /v1/router-reconciliation/{service_id}/{router_reference}/verify` | Sí | actor específico | Protocolo del AI Router. Pendiente contrato de administración para tenant. | Sin verificación individual en este corte | Pendiente en GUI |

## Alcance complementario y dependencias

| Funcionalidad | Disponible en DEV | Estado IACoC |
| --- | --- | --- |
| Sustitución de aplicación sobre VPS | Publicada mediante baja e instalación separadas | Catálogo contextual, impacto y seguimiento; una aplicación de catálogo viva por KVM |
| Terminal y consola web | Publicada en DEV | Sesiones de VPS, recuperación y contenedor integradas; evidencia LIVE de consumidor pendiente |
| Entorno efectivo, historial de revisiones y rotación especializada | Pendiente en IACP | Edición, generación permitida y revisiones declaradas integradas |
| Backups externos PBS/Veeam | Diferidos por alcance | Snapshots del VPS integrados; sin dependencias externas |
| Webhooks, registries y catálogo Docker externo | Diferidos o pendientes de contrato | SSE y recuperación por cursor integrados; webhooks diferidos |
