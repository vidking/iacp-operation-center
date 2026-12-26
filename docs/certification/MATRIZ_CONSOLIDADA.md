# Matriz consolidada de certificación

Sustituye como referencia vigente a las matrices parciales de este directorio. Actualizada el 2026-12-25 (fase RC44; la LIVE sigue siendo la de RC43). Las 150 operaciones están clasificadas en `CLASIFICACION_CONTRATO.md`. Contrato auditado: IACP DEV `9b57827` (idéntico en rutas y esquemas a `ca595e7`) (122 rutas, 150 operaciones). Última LIVE: build `b3e915a` contra `9b57827`. La candidata final añade a `b3e915a` solo dos cambios de presentación (nombre del proyecto del agente y mensaje de VNC caducada), cubiertos por QA y no repetidos en LIVE.

Clasificación: **PASS** comprobado en servidor real desde la GUI · **FAIL** defecto abierto · **NOT TESTED** probado solo con datos de prueba; la comprobación real no se ha ejecutado · **BLOCKED** hay un impedimento concreto, indicado en la fila · **OUT OF SCOPE** excluido por decisión de producto · **NOT APPLICABLE** sin contrato. Rutas IACP relativas a `/v1`; «instancia» es `/instances/{id}`, «servicio» `/service-instances/{id}`.

QA común: unitarias y BFF, persistencia, Chromium, auditoría visual, cobertura de huellas (`contract-coverage.test.ts`).

| Módulo | Funcionalidad | Operación IACP | IACoC | LIVE (versión) | Clasificación |
| --- | --- | --- | --- | --- | --- |
| VPS | Crear kvm-4 | `POST /instances` | Asistente | RC35–RC41 | PASS |
| VPS | Métricas | instancia `/metrics` | Resumen; filtra datos de un VMID anterior | RC35–RC40 | PASS |
| VPS | Consola web, contraseña root, reinicio | instancia `console-sessions`, `root-password`, `power` | Resumen y consola | RC35 | PASS |
| VPS | Snapshots: crear, restaurar, eliminar | instancia `/snapshots` | Respaldos | RC36–RC40 | PASS |
| VPS | Cortafuegos | instancia `/firewall` | Seguridad | RC36–RC40 | PASS |
| VPS | Reinstalar | instancia `/reinstall` | Tarjeta «Reinstalar SO» | RC36–RC40 (la tarjeta nueva de RC43 no) | PASS |
| VPS | Actividad por VPS | `GET /audit/requests` | Resumen | RC40 | PASS |
| VPS | Eliminar | `DELETE` instancia | Ajustes | RC41 | PASS |
| VPS | Claves SSH: añadir, entrar por SSH, retirar | instancia `/ssh-keys` | Ajustes | RC43 | PASS |
| VPS | Consola de recuperación VNC: conexión y teclado | instancia `recovery` | noVNC | RC43 | PASS |
| VPS | Nombre de host: leer y cambiar | instancia `/hostname` | Ajustes y Resumen | RC43 | PASS |
| Docker sin aplicación | Aparecer disponible en un VPS sin aplicaciones | instancia `/docker/projects` | Administrador de Docker | RC43 | PASS |
| Docker sin aplicación | Instalar, crear, variables, registros, terminal, revisiones, restaurar, eliminar | instancia `/docker/*` | Administrador de Docker | RC43 | PASS |
| Docker con aplicación | Detener, iniciar, reiniciar y recrear contenedores; puerto publicado responde HTTP 200 desde fuera | instancia `/docker` | Administrador de Docker | build `b3e915a`, IACP `9b57827` | PASS |
| Docker | Edición del YAML de un proyecto (borrador completo, validar, implementar; imagen nueva verificada en el contenedor) | instancia `/docker` | Editor .yaml | build `b3e915a`, IACP `9b57827` | PASS |
| Docker con aplicación | Validar, crear, actualizar, revisiones, restaurar | servicio `/docker/projects*` | Administrador de Docker | RC38–RC40 | PASS |
| Dominios Docker | Dominio automático: publicar, DNS, TLS, HTTPS, redirección y retirada | `.../projects/{name}/routes*` | Detalle del proyecto | RC43 | PASS |
| VPS | Terminal y recuperación VNC: revocación desde «Cerrar sesión» | instancia `console-sessions` | Consola | build `fb0bd2d`, IACP `ca595e7` | PASS |
| Terminal y VNC | Caducidad de una sesión abierta (15 min) y reconexión tras reiniciar el VPS | instancia `console-sessions` | Consola | build `b3e915a`, IACP `9b57827` | PASS |
| Dominios Docker | Subdominio propio: publicar, HTTPS válido y retirada | `.../projects/{name}/routes*` | Detalle del proyecto | build `b3e915a`, IACP `9b57827` | PASS |
| Docker con aplicación | Crear y eliminar un proyecto tras quitar la aplicación | instancia `/docker`, `/applications/removal` | Administrador de Docker | RC43 | PASS |
| n8n | Instalar (VPS nuevo y existente), credenciales, entrega, HTTPS, login, persistencia tras reinicio y eliminación | `/applications`, `/credentials`, `/deliver`, `/power/reboot` | Asistente, Resumen y n8n | RC40, RC43 | PASS |
| Nextcloud | Instalar en VPS existente, reintento, credenciales, entrega, HTTPS, login, archivo y persistencia | `/applications`, `/service-jobs/{id}/retry`, `/credentials`, `/deliver` | Asistente, Resumen y Nextcloud | RC43 | PASS |
| Hermes | Instalar sin proveedor, credenciales, entrega, login web y persistencia | `/applications`, `/credentials`, `/deliver` | Asistente, Resumen y Hermes | RC43, IACP `e4fa7fc` | PASS |
| OpenClaw | Instalar sin proveedor, credenciales, entrega, Gateway Token (ver y ocultar), enlace temporal con sesión conectada y persistencia | `/applications`, `/access-link`, `/environment` | Resumen y OpenClaw | RC43, IACP `53242f4` | PASS |
| Aislamiento | Lecturas y escrituras de otro cliente u otro tenant rechazadas por el BFF | Guardas del BFF | `tenant-isolation.test.ts` | RC43 (QA) | PASS |
| Dominios | Registro, zonas DNS y dominios externos | — | Retirado de la GUI por decisión de alcance | — | OUT OF SCOPE |
| OpenClaw | Gateway Token: mostrar, copiar (igual al mostrado) y retirar de pantalla | `/environment/reveal` | Resumen | build `eb38878`, IACP `3393902` | PASS |
| OpenClaw | Enlace de un solo uso: sin contraseña, sesión Connected, reuso rechazado y caducidad (10 min) rechazada | `/access-link` | Resumen | build `fb0bd2d`, IACP `ca595e7` | PASS |
| Docker | Crear proyecto Compose, terminal del contenedor y editar variables (efectivas en el contenedor) | instancia `/docker`, `/console-sessions` | Administrador de Docker | build `eb38878`, IACP `3393902` | PASS |
| Agentes | Conectar proveedor después de la entrega (API key y OAuth) | servicio `/reauthenticate` | Configuración de la aplicación | IACP `3393902`, `ca595e7` | NOT APPLICABLE: la entrega retira el acceso al invitado y el portal no lo ofrece |
| OpenClaw | Proveedor con API key antes de la entrega, entrega y conversación real | servicio `/reauthenticate`, `/deliver`, `/access-link` | Configuración de la aplicación | build `fb0bd2d`, IACP `ca595e7` | PASS |
| Hermes | Proveedor con API key antes de la entrega, entrega, login, conversación real y persistencia tras reinicio | servicio `/reauthenticate`, `/deliver`, `/power/reboot` | Configuración de la aplicación | lab `8e7016e`, IACP `ca595e7` | PASS |
| Hermes | Suscripción (OAuth) antes de la entrega: inferencia real y persistencia tras reinicio | servicio `/reauthenticate` | Proveedor de IA | build `b3e915a`, IACP `9b57827` | PASS |
| Agentes | OAuth antes de la entrega desde el portal: código, autorización y conclusión | `/device-login`, `/subscription/restart` | Proveedor de IA | build `b3e915a`, IACP `9b57827` | PASS |
| OpenClaw | Rotación del Gateway Token y persistencia tras reinicio | `PATCH .../environment` | Administrar credenciales | build `b3e915a`, IACP `9b57827` | PASS |
| OpenClaw | Suscripción (OAuth) desde el portal, entrega, inferencia real y persistencia tras reinicio | `/subscription/restart`, `/deliver`, `/power/reboot` | Proveedor de IA | build `b3e915a`, IACP `9b57827` | PASS |
| Agentes | Retirar la aplicación: avisa y nombra los proyectos Docker del servicio que se borran | `/application/removal` | Configuración de la aplicación | build `b3e915a`, IACP `9b57827` | PASS |
| Dominios Docker | Conflicto de subdominio con 80/443 ocupados por una aplicación | `.../projects/{name}/routes*` | Detalle del proyecto | — | NOT TESTED |
| Aislamiento | Segundo tenant en servidor real | — | BFF | — | BLOCKED: DEV tiene un solo token y no hay autorización para crear o separar tenants (decisión del propietario) |
| Aislamiento | Cliente local sin asignación pide el recurso de otro, en servidor real | Guardas del BFF | Toda la interfaz | — | NOT TESTED |
| Agentes | Instalación detenida (`failed` o `blocked`): reintento desde Resumen y Configuración | `/service-jobs/{id}/retry` | Configuración de la aplicación | — | NOT TESTED |
| Agentes | OAuth pendiente o fallido: cambiar a API key | `/reauthenticate` | Proveedor de IA | — | BLOCKED: hoy 422 si el agente nació con suscripción; lo admite la próxima candidata IACP |
| Agentes | Retirar la aplicación conservando los proyectos Docker propios | `/application/removal` | Configuración de la aplicación | — | BLOCKED: requiere la próxima candidata IACP (`preserved_projects`); la GUI ya lo muestra |
| Credenciales | Variables y credenciales de n8n y Nextcloud después de la entrega | `/environment`, `/credentials` | Variables y secretos | — | NOT TESTED |
| VPS | Inventario de VPS | `GET /instances` | VPS | RC43 y RC44 (posdespliegue) | FAIL intermitente: visto dos veces justo tras desplegar y con VM creándose o borrándose. Sin respuesta HTTP ≥400 ni `upstream_failure`; no reproducido en 62 + 25 cargas |
| Aprovisionamiento | P0 · cada sección aprovisiona el producto elegido (16 combinaciones: VPS, Aplicaciones, Agentes IA, Marketplace) | `POST /instances`, `POST /service-instances` | Asistente único | `03e793c` (E2E y LIVE) | QA PASS (16/16) · LIVE PASS en 5 altas: n8n y Nextcloud y KVM desde VPS, Hermes desde Agentes, OpenClaw desde Marketplace. Las otras 11 combinaciones LIVE NOT TESTED |
| Agentes | «Lo haré después»: instalar Hermes y OpenClaw sin proveedor ni clave | `POST /service-instances` (`auth_mode: later`) | Asistente | `03e793c`, IACP `9b57827` | LIVE PASS: ambos aceptados (202) y en `awaiting_customer`. En RC43 fallaba siempre |
| Sin contrato | Rescate, PTR, resolutores DNS, scripts, escáner de malware, anti-DDoS, licencias, registros privados | — | Aviso «todavía no está disponible» | — | NOT APPLICABLE |

Brechas no bloqueantes: con la suscripción en espera o tras un fallo de instalación el portal no permite pasar a API key; los proyectos creados en Docker Manager con una aplicación instalada se eliminan al retirarla (lo avisa antes; comportamiento del orquestador).

La campaña se ejecuta con `scripts/live/run.sh` (ver su README). Las filas NOT TESTED no tienen un impedimento conocido.
