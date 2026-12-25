# Matriz consolidada de certificación

Sustituye como referencia vigente a las matrices parciales de este directorio. Actualizada el 2026-12-24. Contrato auditado: IACP DEV `ca595e7` (122 rutas, 150 operaciones). Última LIVE: build `1b75c83` + `fb0bd2d` (compatibilidad de instalación) contra `ca595e7`. Última LIVE de Hermes: lab `8e7016e`; el cambio de `model_id` de ese commit se revirtió (`d130ad1`), que es la candidata sin publicar.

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
| Docker con aplicación | Detener, iniciar, reiniciar y recrear contenedores (estado observado; HTTP sin comprobar) | instancia `/docker` | Administrador de Docker | build `fb0bd2d`, IACP `ca595e7` | PASS |
| Docker | Edición del YAML de un proyecto | instancia `/docker` | Editor .yaml | — | NOT TESTED |
| Docker con aplicación | Validar, crear, actualizar, revisiones, restaurar | servicio `/docker/projects*` | Administrador de Docker | RC38–RC40 | PASS |
| Dominios Docker | Dominio automático: publicar, DNS, TLS, HTTPS, redirección y retirada | `.../projects/{name}/routes*` | Detalle del proyecto | RC43 | PASS |
| VPS | Terminal y recuperación VNC: revocación desde «Cerrar sesión» | instancia `console-sessions` | Consola | build `fb0bd2d`, IACP `ca595e7` | PASS |
| Terminal y VNC | Caducidad de una sesión abierta (15 min) | instancia `console-sessions` | Consola | — | NOT TESTED |
| Dominios Docker | Subdominio propio y conflicto con 80/443 | `.../projects/{name}/routes*` | Detalle del proyecto | — | NOT TESTED |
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
| Agentes | Conectar proveedor después de la entrega (API key y OAuth) | servicio `/reauthenticate` | Configuración de la aplicación | IACP `3393902` | FAIL: 409 `SERVICE_CONNECTION_NOT_EDITABLE`; desde `ca595e7` ya no se ofrece (la entrega retira el acceso al invitado) |
| OpenClaw | Proveedor con API key antes de la entrega, entrega y conversación real | servicio `/reauthenticate`, `/deliver`, `/access-link` | Configuración de la aplicación | build `fb0bd2d`, IACP `ca595e7` | PASS |
| Hermes | Proveedor con API key antes de la entrega, entrega, login, conversación real y persistencia tras reinicio | servicio `/reauthenticate`, `/deliver`, `/power/reboot` | Configuración de la aplicación | lab `8e7016e`, IACP `ca595e7` | PASS |
| Hermes | Suscripción (OAuth) conectada antes de la entrega | servicio `/reauthenticate` | Proveedor de IA | `fb0bd2d`, IACP `ca595e7` | BLOCKED: IACP usa un modelo que la suscripción rechaza (400) y no admite `model_id`; corrige la 2.ª candidata |
| Agentes | OAuth antes de la entrega desde el portal: código, autorización y conclusión | `/device-login`, `/subscription/restart` | Proveedor de IA | — (corregido en `bfa5c7f`; en `fb0bd2d` no mostraba el código) | NOT TESTED |
| OpenClaw | Rotación del Gateway Token | `PATCH .../environment` | Administrar credenciales | build `fb0bd2d`, IACP `ca595e7` | PASS |
| Sin contrato | Rescate, PTR, resolutores DNS, scripts, escáner de malware, anti-DDoS, licencias, registros privados | — | Aviso «todavía no está disponible» | — | NOT APPLICABLE |

Bloqueo: OAuth/suscripción depende de la 2.ª candidata de IACP. Brecha observada: con la suscripción en espera o tras un fallo de instalación, el portal no permite pasar a API key ni reintentar. Ningún producto está certificado comercialmente mientras sus filas sigan en FAIL, NOT TESTED o BLOCKED.

La campaña se ejecuta con `scripts/live/run.sh` (ver su README). Las filas NOT TESTED no tienen un impedimento conocido.
