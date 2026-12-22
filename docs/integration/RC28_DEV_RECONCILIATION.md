# RC28 · sustitución contextual, identidad y recuperación

## Contrato y certificación del Control Plane

Inspección de solo lectura del 22-12-2026: API y doce workers DEV ejecutan `959b1499001de36889831104f2ced14cda500827`. La rama `feat/plataforma-integral-dev` de Forgejo alcanza `7e2b45667e41afda792dec1c7f543946d53f02e1` (véase referencia exacta del remoto en handoff). El diff de API y worker desde la revisión desplegada es vacío. OpenAPI LIVE: 107 rutas, 129 operaciones, SHA-256 `90b3a86b65a4ecf4c2eda35561b32e1e992ca40c94189cfbb77296f200ceced3`.

El informe `docs/release/INFORME_CERTIFICACION_RC.md` de IACP registra 8/8 gates, 1977 pruebas sin skips y recuperación de tres fallos inyectados, incluyendo los controles de DNS/IP. Su decisión es release MNG, con `integral_go:false`. La certificación de identidad por aplicación anterior acredita 33/33 comprobaciones. Ambos resultados corresponden al backend.

| Capacidad | Consumidor RC28 | Evidencia y restricciones |
| --- | --- | --- |
| Sustitución de aplicación | Catálogo contextual comprueba imagen compatible, VPS listo, capacidad y permisos. Consulta impacto oficial, confirma datos a conservar, ejecuta retirada y sigue guest operation. | El contrato exige una aplicación de catálogo por KVM. No se usa DELETE de instancia ni se crea una KVM para sustituir software. |
| Instalación sobre VPS | Sigue la identidad devuelta por POST /v1/instances/{instance_id}/applications y la nueva proyección, aun si operation_id es nulo. Confirma VPS original e IP asignada con lecturas posteriores. | Una aceptación HTTP no acredita instalación. La falta de IP publicada se muestra explícitamente. |
| DNS y TLS | Identidad de servicio oficial, invalidación del inventario asociado y eliminación de la selección antigua de la URL cuando el inventario confirma la retirada. | Se conserva el alcance de dominios por servicio e ID de dominio; las nuevas publicaciones se consultan en el contexto de la nueva aplicación. |
| Recuperación | Estado de la proyección de aprovisionamiento precede al estado del intento. Seguimiento de retry programado y próximo intento; cuarentena y liberación se reflejan como estados publicados. | IACP ejecuta y reconcilia los cambios. El portal no fuerza DNS, IPAM ni replay. |
| Frecuencia | Retry-After 429 validado en BFF; pausa por conexión en cliente, un reintento de lectura acotado y agrupación de invalidaciones SSE. | Las mutaciones no se reenvían automáticamente. |
| Docker, variables, secretos, Compose y logs | Se conservan los workspaces y controles de RC27/RC26, con contexto nuevo cuando cambia el servicio. | La certificación de las 102 comprobaciones del backend no acredita administración física desde IACoC. |
| Protección y acceso | Snapshots, firewall de invitado y consola usan los contratos ya integrados. | Backups externos, firewall del hipervisor y coexistencia de aplicaciones de catálogo fuera de alcance. |
| Recibo de credenciales | Integración parcial existente. | Falta contrato público de respuesta seguro del recibo. |

## Admisión

Primer preflight Chromium autenticado: HTTP 200 para observabilidad, inventario y campañas; una operación activa, dos jobs activos, dos servicios y dos instancias. Segunda lectura: una operación activa, un job activo, tres servicios, cuatro instancias y cero campañas locales. No se ha establecido una ventana mutativa compatible; se mantienen las lecturas autorizadas y no se interfiere con esos recursos.

## Validación QA

- Lint y tipos aprobados; 160 pruebas de workspace (59 BFF, 74 web, 13 cliente, 14 contratos), build y matriz de 129 operaciones aprobados.
- La primera ejecución paralela agotó plazos de pruebas de workspace debido a la carga de la estación. La segunda, con dos workers Vitest, aprobó las 160 pruebas. Chromium ejecutó 131 escenarios: 124 aprobados y siete timeouts globales en dos recorridos extensos. Los siete se ejecutaron nuevamente con dos workers y plazo individual de 90 segundos, conservando todas sus aserciones. Resultado acumulado: 131/131. Después del ajuste de distribución visual, los seis escenarios específicos de retirada e instalación aprobaron de nuevo; lint y tipos web pasaron sobre la versión final.
- Persistencia: 59/59 mediante validate-persistence.sh con dos workers.
- Drift efectivo DEV: OPENAPI_DRIFT_CLEAR. Compose empresarial validado con placeholders, revisión de diff y secretos sin coincidencias en cambios añadidos.
- [Evidencias Chromium QA](../evidence/rc28/README.md).
