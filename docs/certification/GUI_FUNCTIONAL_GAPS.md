# Backlog del consumidor IACoC

| Prioridad | Área | Estado y siguiente criterio verificable | Responsable |
| --- | --- | --- | --- |
| P0 | Entrega OpenClaw | Resumen y configuración ofrecen el recibo inicial. Demostrar acceso y conversación en un recurso nuevo; recuperación posterior depende de IACP-GW-01 | IACoC / IACP |
| P0 | Terminal VPS | La GUI comprueba scope antes de solicitar sesión. Falta replay rechazado, revocación, aislamiento y ejecución efectiva sobre el host correcto | IACoC / IACP |
| P0 | Variables y secretos | Edición directa y acciones de credencial, separación de lotes nativos y revisión rastreada. Falta verificar rotación, login y persistencia en los productos | IACoC |
| P0 | Admisión | Tres operaciones activas durante preflight. Repetir tras la ventana confirmada, sin intervenir recursos ajenos | IACoC / operador DEV |
| P1 | Catálogo contextual | La interfaz explica los requisitos concretos. La causa única del caso RC28 sigue sin demostrarse. Repetir en el propio VPS elegible | IACoC |
| P1 | Docker | Evidencia de test para Compose visual/YAML, borrador y lifecycle. Validar inventario observado, Compose, secretos, recreación y logs de un proyecto propio | IACoC |
| P1 | Dominios, SSH y protección | Certificar DNS/HTTPS, login SSH, cambio de root, firewall, snapshots y recuperación por producto | IACoC |
| P1 | Hermes, n8n y Nextcloud | Verificar entrega nativa y resultado funcional, luego rotación y persistencia | IACoC |
| P1 | Lifecycle y limpieza | Seguir desde GUI una creación, sustitución, reinicio y eliminación, incluido el caso de respuesta incierta | IACoC |
| P2 | Backups y entorno efectivo | Preservar estados de disponibilidad y esperar capacidades publicadas compatibles | IACP / IACoC |

## Actualización RC30

- `BLOCKED`: login GUI local. `/api/v2/session` da `authenticated=false`; la consulta anónima del API devuelve el 401 esperado. SQLite conserva un administrador local, un tenant y la conexión DEV activa. Una entrada sensible sin nombre en `.secrets.txt` quedó expuesta accidentalmente en una salida de diagnóstico; no se vuelve a usar ni copiar. El propietario debe sustituirla localmente por credenciales frescas del usuario local existente. No se modificó la cuenta ni se pidió el secreto por chat.
- `BLOCKED`: preflight/campaña LIVE del consumidor, porque sin sesión no se pueden leer campaigns/jobs/capabilities mediante la GUI. No hay mutaciones de campaña reclamadas.
- `LIVE_NOT_VERIFIED`: consola VPS, credenciales iniciales, variables, Docker/Compose/logs, operación de producto, lifecycle, snapshots y firewall desde IACoC. API/runtime y certificaciones de Claude son evidencia backend separada.
- `CONTRACT_GAP`: recuperación/rotación duradera del Gateway Token y pairing administrativo OpenClaw. Ver [requerimiento IACP-GW-01](../integration/IACP_CONTRACT_GAPS.md).
- `DOC_CONTRADICTION`: informe IACP §5 y §9 declara reconciliación resuelta/12-12, mientras §7 aún enumera el caso como no cubierto. Se registra para Claude; no se editó el repositorio de IACP.
- Detalle: [RC30_LIVE_AUDIT.md](RC30_LIVE_AUDIT.md).

Los estados y criterios específicos por producto se mantienen en la [matriz comercial](PRODUCT_CERTIFICATION_MATRIX.md). Las ampliaciones para el Control Plane se registran en [brechas contractuales](../integration/IACP_CONTRACT_GAPS.md).
