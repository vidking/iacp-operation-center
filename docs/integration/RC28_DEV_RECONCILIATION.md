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

El preflight Chromium autenticado más reciente devolvió HTTP 200 en observabilidad e inventario: 10 servicios, 10 instancias, 0 operaciones activas, 8 jobs activos y 0 campañas locales. Cero campañas locales no confirma que no haya coordinación externa; los ocho jobs activos impiden tratar la ventana como libre. No se aprovisionó ni se mutó ningún recurso.

En las rutas contextuales de instancia y servicio, el catálogo DEV presentó Nextcloud, n8n, Hermes y OpenClaw como publicados pero “No disponible”. La captura general del wizard sí muestra los productos del catálogo, pero no constituye una solicitud de alta. La inspección del render confirma que la ruta `kind=service` no habilita `Configurar`/`Sustituir`; muestra el acceso “Abrir catálogo del VPS” a la instancia oficial asociada. En la ruta VPS, la instalación exige estado listo, imagen compatible, inventario relacionado consultado correctamente y vacío, además del contrato publicado. La sustitución exige, adicionalmente, capability `removeApplication`, permiso de ciclo de vida, policy administrada concedida e impacto disponible. Esta navegación deliberada reduce la ambigüedad entre `service_id` e `instance_id`, pero hace que la administración no se complete dentro de la misma ruta de aplicación.

La evidencia LIVE de “No disponible” no incluye los valores redactados de policy ni los motivos de impacto que alimentaron esas condiciones. Por ello aún no se puede atribuir esa respuesta a permisos, estado, asociación o integración. No se atribuye la indisponibilidad a falta de contrato sin una respuesta que lo confirme. Siguiente paso: conservar únicamente `available`, `reason`, scopes/acciones y status de la respuesta de policy para cada ruta, sin identificadores ni secretos, y comparar esos valores con las condiciones anteriores.

## Validación QA

- Lint y tipos aprobados; 160 pruebas de workspace (59 BFF, 74 web, 13 cliente, 14 contratos), build y matriz de 129 operaciones aprobados.
- La primera ejecución paralela agotó plazos de pruebas de workspace debido a la carga de la estación. La segunda, con dos workers Vitest, aprobó las 160 pruebas. Chromium ejecutó 131 escenarios: 124 aprobados y siete timeouts globales en dos recorridos extensos. Los siete se ejecutaron nuevamente con dos workers y plazo individual de 90 segundos, conservando todas sus aserciones. Resultado acumulado: 131/131. Después del ajuste de distribución visual, los seis escenarios específicos de retirada e instalación aprobaron de nuevo; lint y tipos web pasaron sobre la versión final.
- Persistencia: 59/59 mediante validate-persistence.sh con dos workers.
- Drift efectivo DEV: OPENAPI_DRIFT_CLEAR. Compose empresarial validado con placeholders, revisión de diff y secretos sin coincidencias en cambios añadidos.
- [Evidencias Chromium QA](../evidence/rc28/README.md).

## Clasificación y límite actual

| Hallazgo | Clasificación | Evidencia | Acción siguiente |
| --- | --- | --- | --- |
| Acciones no aparecen en la ruta de servicio | `FRONTEND_UX_GAP` (la pantalla desvía a la KVM; no es una ausencia de API demostrada) | El código de la ruta comprueba `!isService` para instalar/sustituir y ofrece enlace al catálogo del VPS asociado | Mantener relación oficial y evaluar abrir el catálogo del VPS en el mismo workspace contextual, sin asociar por nombre/IP |
| Productos no disponibles en el catálogo contextual LIVE | **Causa del valor de policy no demostrada**; no clasificar como falta de contrato ni como permiso hasta ver la respuesta redactada | Capturas LIVE muestran “No disponible”; no se preservó policy/impact redactado correlacionado con el render | Registrar `available`, `reason`, scopes/acciones y status normalizado, sin nombres/UUID/token, y compararlo con las compuertas frontend |
| Sin campaña de consumidor | `BLOCKED` por preflight operativo, fuera de mutaciones del portal | 8 jobs activos; 0 operaciones; 0 campañas locales | Repetir preflight y aplicar runbook cuando los jobs terminen y se confirme ventana compatible |
| Comportamiento de sustitución y seguimiento | Preparado e integrado, pero no probado físicamente desde GUI | Tests Chromium aislados 131/131; no hay mutación LIVE | Certificar con un VPS desechable creado desde IACoC |
