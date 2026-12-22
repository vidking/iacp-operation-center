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

Los estados y criterios específicos por producto se mantienen en la [matriz comercial](PRODUCT_CERTIFICATION_MATRIX.md). Las ampliaciones para el Control Plane se registran en [brechas contractuales](../integration/IACP_CONTRACT_GAPS.md).
