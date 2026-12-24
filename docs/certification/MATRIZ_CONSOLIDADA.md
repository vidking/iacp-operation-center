# Matriz consolidada de certificación

Sustituye como referencia vigente a las matrices parciales de este directorio. Actualizada el 2026-12-23. Contrato: IACP `f9083f2` (122 rutas, 150 operaciones); frente a `607bc22` solo añade `/instances/{id}/hostname`.

Clasificación: **PASS** comprobado en servidor real desde la GUI · **FAIL** defecto abierto · **NOT TESTED** probado solo con datos de prueba; la comprobación real no se ha ejecutado · **BLOCKED** hay un impedimento concreto, indicado en la fila · **NOT APPLICABLE** sin contrato. Rutas IACP relativas a `/v1`; «instancia» es `/instances/{id}`, «servicio» `/service-instances/{id}`.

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
| VPS | Recuperación VNC: caducidad y revocación | instancia `recovery` | noVNC | — | NOT TESTED |
| VPS | Nombre de host: leer y cambiar | instancia `/hostname` | Ajustes y Resumen | RC43 | PASS |
| Docker sin aplicación | Aparecer disponible en un VPS sin aplicaciones | instancia `/docker/projects` | Administrador de Docker | RC43 | PASS |
| Docker sin aplicación | Instalar, crear, variables, registros, terminal, revisiones, restaurar, eliminar | instancia `/docker/*` | Administrador de Docker | RC43 | PASS |
| Docker sin aplicación | Editar el YAML, detener, iniciar y reiniciar contenedores | instancia `/docker/*` | Administrador de Docker | — | NOT TESTED |
| Docker con aplicación | Validar, crear, actualizar, revisiones, restaurar | servicio `/docker/projects*` | Administrador de Docker | RC38–RC40 | PASS |
| Dominios Docker | Dominio automático: publicar, DNS, TLS, HTTPS, redirección y retirada | `.../projects/{name}/routes*` | Detalle del proyecto | RC43 | PASS |
| Dominios Docker | Subdominio y dominio propios; conflicto con 80/443 | `.../projects/{name}/routes*` | Detalle del proyecto | — | NOT TESTED |
| n8n | Instalar, credenciales, entrega, eliminar aplicación | instancia `/applications`, servicio `/credentials`, `/application/removal` | Asistente y detalle | RC40 | PASS |
| n8n | Instalar sobre un VPS existente (proxy compartido), credenciales, entrega y HTTPS | instancia `/applications`, servicio `/credentials`, `/deliver` | Asistente y detalle | RC43 | PASS |
| n8n | Login real desde navegador y persistencia tras reiniciar el VPS (flujo de prueba) | instancia `/power/reboot` | n8n y Resumen | RC43 | PASS |
| Docker | Crear y eliminar un proyecto tras quitar una aplicación administrada | instancia `/docker`, `/applications/removal` | Administrador de Docker | RC43 | PASS |
| Nextcloud | Instalar en un VPS existente, reintentar desde el Resumen tras un bloqueo, credenciales, entrega y HTTPS | `/applications`, `/service-jobs/{id}/retry`, `/credentials`, `/deliver` | Asistente y Resumen | RC43 | PASS |
| Nextcloud | Login real, archivo subido por WebDAV y persistencia tras reiniciar el VPS | instancia `/power/reboot` | Nextcloud y Resumen | RC43 | PASS |
| Hermes | Instalar sin proveedor en VPS existente, credenciales, entrega, login web y persistencia tras reinicio (conversación real: NOT TESTED) | `/applications`, `/credentials`, `/deliver`, `/power/reboot` | Asistente, Resumen y Hermes | RC43 | PASS |
| OpenClaw | Instalar sin proveedor, credenciales, entrega, Gateway Token (ver/ocultar), enlace temporal con sesión conectada y persistencia tras reinicio (rotación y conversación real: NOT TESTED) | `/applications`, `/access-link`, `/environment` | Resumen y OpenClaw | RC43 | PASS |
| n8n | Iniciar sesión en la aplicación; dominio y TLS; persistencia | — | Enlace de acceso | — | NOT TESTED |
| Nextcloud | Ciclo completo | `POST /service-instances` | Asistente y detalle | — | NOT TESTED |
| Hermes | Ciclo completo, proveedor, modelo, inferencia | servicio `/guest-operations`, `/environment` | Ajustes de la aplicación | — | NOT TESTED |
| OpenClaw | Token, enlace temporal, emparejamiento, rotación, conversación | servicio `/environment`, `access-link` | Credenciales | — | NOT TESTED |
| Aislamiento | Cliente sin asignación y administrador de otro tenant: 14 rutas rechazadas | Guardas del BFF | `tenant-isolation.test.ts` | RC43 | PASS |
| Sin contrato | Rescate, PTR, resolutores DNS, scripts, escáner de malware, anti-DDoS, licencias, registros privados | — | Aviso «todavía no está disponible» | — | NOT APPLICABLE |

No hay defectos FAIL conocidos abiertos. Ningún producto está certificado comercialmente mientras sus filas sigan en NOT TESTED o BLOCKED.

La campaña se ejecuta con `scripts/live/run.sh` (ver su README). Las filas NOT TESTED no tienen un impedimento conocido.
