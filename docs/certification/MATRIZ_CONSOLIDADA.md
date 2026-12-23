# Matriz consolidada de certificación

Sustituye como referencia vigente a las matrices parciales de este directorio. Actualizada el 2026-12-23. Contrato: IACP `607bc22` (121 rutas, 148 operaciones), comparado ese día con `/openapi.json` de DEV sin diferencias de operaciones ni de esquemas; DEV ejecuta `849f408`.

Clasificación: **PASS** comprobado en servidor real desde la GUI · **FAIL** defecto abierto · **BLOCKED** probado solo con datos de prueba; falta la comprobación real · **NOT APPLICABLE** sin contrato. Rutas IACP relativas a `/v1`; «instancia» es `/instances/{id}`, «servicio» `/service-instances/{id}`.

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
| VPS | Claves SSH | instancia `/ssh-keys` | Ajustes | — | BLOCKED |
| VPS | Consola de recuperación VNC | instancia `recovery` | noVNC | — | BLOCKED |
| Docker sin aplicación | Aparecer disponible y explicar el motivo cuando no lo está | instancia `/docker/projects` | RC42 y RC43 | — (RC41 fallaba) | BLOCKED |
| Docker sin aplicación | Instalar, crear, editar, ciclo de vida, entorno, registros, terminal, revisiones, eliminar | instancia `/docker/*` | Administrador de Docker | — | BLOCKED |
| Docker con aplicación | Validar, crear, actualizar, revisiones, restaurar | servicio `/docker/projects*` | Administrador de Docker | RC38–RC40 | PASS |
| Dominios Docker | Publicar, DNS y TLS, eliminar ruta | `.../projects/{name}/routes*` | Detalle del proyecto | Conflicto 80/443 explicado; publicación correcta sin probar | BLOCKED |
| n8n | Instalar, credenciales, entrega, eliminar aplicación | instancia `/applications`, servicio `/credentials`, `/application/removal` | Asistente y detalle | RC40 | PASS |
| n8n | Iniciar sesión en la aplicación; dominio y TLS; persistencia | — | Enlace de acceso | — | BLOCKED |
| Nextcloud | Ciclo completo | `POST /service-instances` | Asistente y detalle | — | BLOCKED |
| Hermes | Ciclo completo, proveedor, modelo, inferencia | servicio `/guest-operations`, `/environment` | Ajustes de la aplicación | — | BLOCKED |
| OpenClaw | Token, enlace temporal, emparejamiento, rotación, conversación | servicio `/environment`, `access-link` | Credenciales | — | BLOCKED |
| Aislamiento | Otro tenant u otro cliente no accede a instancia, métricas, snapshots, claves, proyectos, dominios ni terminal | Guardas del BFF | `tenant-isolation.test.ts` | Sin prueba con dos clientes reales | BLOCKED |
| Sin contrato | Rescate, PTR, resolutores DNS, scripts, escáner de malware, anti-DDoS, licencias, registros privados, cambio de hostname | — | Aviso «todavía no está disponible» | — | NOT APPLICABLE |

No hay defectos FAIL conocidos abiertos. Ningún producto está certificado comercialmente mientras sus filas sigan en BLOCKED.
