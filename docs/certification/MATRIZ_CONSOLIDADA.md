# Matriz consolidada de certificación

Sustituye como referencia vigente a las matrices parciales de este directorio. Actualizada el 2026-12-23. Contrato auditado: IACP DEV `cb37e07` (122 rutas, 150 operaciones); LIVE contra `cb37e07` a `53242f4`, DEV actual `e1698f3`. Candidata IACoC sin publicar en `feat/iacoc-hpanel-visual-rebuild`; la imagen y su digest se anotan al publicar RC43. Evidencia anterior por versión: RC40–RC42 en `docs/engineering/SESSION_HANDOFF.md`.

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
| Docker sin aplicación | Editar el YAML, detener, iniciar y reiniciar contenedores | instancia `/docker/*` | Administrador de Docker | — | NOT TESTED |
| Docker con aplicación | Validar, crear, actualizar, revisiones, restaurar | servicio `/docker/projects*` | Administrador de Docker | RC38–RC40 | PASS |
| Dominios Docker | Dominio automático: publicar, DNS, TLS, HTTPS, redirección y retirada | `.../projects/{name}/routes*` | Detalle del proyecto | RC43 | PASS |
| VPS | Recuperación VNC: caducidad y revocación | instancia `recovery` | noVNC; el BFF revalida sesión y permisos cada 2 s | — (QA: ticket ajeno o vencido rechazado) | NOT TESTED |
| Terminal | Revocación de una sesión abierta | instancia `console-sessions` | Consola | — | NOT TESTED |
| Dominios Docker | Subdominio propio y conflicto con 80/443 | `.../projects/{name}/routes*` | Detalle del proyecto | — | NOT TESTED |
| Docker con aplicación | Crear y eliminar un proyecto tras quitar la aplicación | instancia `/docker`, `/applications/removal` | Administrador de Docker | RC43 | PASS |
| n8n | Instalar (VPS nuevo y existente), credenciales, entrega, HTTPS, login, persistencia tras reinicio y eliminación | `/applications`, `/credentials`, `/deliver`, `/power/reboot` | Asistente, Resumen y n8n | RC40, RC43 | PASS |
| Nextcloud | Instalar en VPS existente, reintento, credenciales, entrega, HTTPS, login, archivo y persistencia | `/applications`, `/service-jobs/{id}/retry`, `/credentials`, `/deliver` | Asistente, Resumen y Nextcloud | RC43 | PASS |
| Hermes | Instalar sin proveedor, credenciales, entrega, login web y persistencia | `/applications`, `/credentials`, `/deliver` | Asistente, Resumen y Hermes | RC43, IACP `e4fa7fc` | PASS |
| OpenClaw | Instalar sin proveedor, credenciales, entrega, Gateway Token (ver y ocultar), enlace temporal con sesión conectada y persistencia | `/applications`, `/access-link`, `/environment` | Resumen y OpenClaw | RC43, IACP `53242f4` | PASS |
| Aislamiento | Lecturas y escrituras de otro cliente u otro tenant rechazadas por el BFF | Guardas del BFF | `tenant-isolation.test.ts` | RC43 (QA) | PASS |
| Dominios | Registro, zonas DNS y dominios externos | — | Retirado de la GUI por decisión de alcance | — | OUT OF SCOPE |
| OpenClaw | Gateway Token: mostrar, copiar (igual al mostrado) y retirar de pantalla | `/environment/reveal` | Resumen | build `eb38878`, IACP `3393902` | PASS |
| OpenClaw | Enlace de un solo uso: sin contraseña, sesión Connected, reuso rechazado, caducidad (10 min) rechazada, persiste tras reinicio | `/access-link` | Resumen | build `eb38878`, IACP `3393902` | PASS |
| Docker | Crear proyecto Compose, terminal del contenedor y editar variables (efectivas en el contenedor) | instancia `/docker`, `/console-sessions` | Administrador de Docker | build `eb38878`, IACP `3393902` | PASS |
| Agentes | Conectar proveedor después de la entrega (API key y OAuth) | servicio `/reauthenticate` | Configuración de la aplicación | IACP `3393902` | FAIL: 409 `SERVICE_CONNECTION_NOT_EDITABLE`; desde `ca595e7` ya no se ofrece (la entrega retira el acceso al invitado) |
| Agentes | Conectar proveedor antes de la entrega, inferencia y conversación real (Hermes y OpenClaw) | servicio `/reauthenticate` | Configuración de la aplicación | — | NOT TESTED (credencial OpenAI autorizada) |
| OpenClaw | Rotación del Gateway Token | — | La GUI no ofrece rotación | — | NOT TESTED |
| Sin contrato | Rescate, PTR, resolutores DNS, scripts, escáner de malware, anti-DDoS, licencias, registros privados | — | Aviso «todavía no está disponible» | — | NOT APPLICABLE |

No hay defectos FAIL conocidos abiertos. Ningún producto está certificado comercialmente mientras sus filas sigan en NOT TESTED o BLOCKED.

La campaña se ejecuta con `scripts/live/run.sh` (ver su README). Las filas NOT TESTED no tienen un impedimento conocido.
