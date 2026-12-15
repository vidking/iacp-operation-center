# Evolución de IaCoC para administración cloud

La [fase II](validation/HPANEL_PHASE_II.md) registra la reconciliación con DEV, los cambios de administración y los requisitos de certificación física.

La rama `feat/iacoc-hpanel-evolution` parte de `8ddbe0f`, que ya reúne Marketplace, Provisioning Studio, el simulador CRM y la corrección de scopes DEV parciales. Las ramas `origin/develop`, `feat/observabilidad-plataforma-agentes` y `feat/bff-dominios-iacp` se inspeccionaron por separado. Se mantuvo la base del wizard publicado para evitar sustituir el flujo de aprovisionamiento o los conectores existentes.

La consola conserva React, TypeScript, TanStack Query, Fastify y SQLite. Cloud Platform agrupa el catálogo y el inventario. Operations Center reúne operaciones, eventos, workers y recuperación. Integration & Certification agrupa CRM Simulator, API Explorer y Test Campaigns. Resource Management tiene rutas profundas, breadcrumbs y navegación contextual accesible desde el detalle de servicios e instancias. Administración conserva usuarios, conexiones y preferencias.

El workspace obtiene la modalidad y acciones de IACP. El BFF verifica el contrato en la conexión activa antes de enviar una solicitud de administración y valida las respuestas que el OpenAPI tipa como objetos vacíos. La decisión de operación se toma en servidor con sesión, Administrator, CSRF, alcance del conector, restricción DEV e idempotencia. El orquestador conserva la decisión final por recurso. Las solicitudes al invitado quedan limitadas a rutas y payloads publicados por IACP.

## Equivalencia funcional y visual

Se revisaron las guías públicas y las capturas que presentan. La comparación cubre patrones documentados de navegación y administración. Quedó pendiente contrastar una sesión autenticada de hPanel.

| Experiencia de referencia | IACP | IaCoC |
| --- | --- | --- |
| Contabo, elección de producto y configuración técnica | Catálogo, imágenes, planes y redes | Marketplace y wizard compartido con resumen y revisión |
| hPanel VPS Overview y accesos rápidos | Instancia, red, energía y servicio | Workspace por recurso con estado, infraestructura, modalidad y accesos contextuales. Controles de energía existentes en el detalle de inventario |
| OS & Panel y SSH Access | Evidencia técnica de instancia y handoff | Secciones de ficha técnica. Reinstalación y terminal requieren contratos propios |
| Docker Manager y Compose Projects | Inventario, proyectos y operaciones asíncronas | Inventario, acciones de proyecto, inspección y logs de contenedor, validación y creación/edición de proyectos personalizados |
| Application Management | Estado y lifecycle mediante operaciones de invitado | Application Settings y seguimiento de operación |
| Environment Variables | Lectura enmascarada, validación, revisión y cambio asíncrono | Editor de variables con confirmación de recreación |
| Domain Management y TLS | Publicación, dominios y verificación | Panel de dominios existente en ruta contextual. Acciones posteriores específicas registradas en el handoff |
| Monitoring, Resource Usage y Activity | Estado puntual, observabilidad y operaciones | Ficha de evidencia y actividad por servicio. Sin series históricas en el contrato observado |
| Firewall, Terminal y Backups & Snapshots | Contratos de administración por recurso pendientes | Secciones contextuales sin solicitudes salientes |

Referencias de [VPS Overview, Settings, OS, backups, seguridad y DNS en Hostinger](https://www.hostinger.com/support/5726606-how-to-use-the-vps-dashboard-in-hostinger/), [Docker Projects](https://www.hostinger.com/support/hostinger-vps-how-to-manage-your-docker-projects/), [Environment y Compose para aplicaciones administradas](https://www.hostinger.com/support/hostinger-managed-apps-how-to-manage-environment-variables-and-docker-compose-yaml/), [Web Console](https://www.hostinger.com/support/how-to-use-the-web-console-in-hostinger/), [orden técnica en Contabo](https://help.contabo.com/en/support/solutions/articles/103000394299-how-to-order-a-contabo-product) y [Control Panel de Contabo](https://contabo.com/blog/ccp/).

Consulta la [matriz de integración](integration/IACP_CAPABILITY_MATRIX.md), el [handoff](integration/CONTROLPLANE_HANDOFF.md), las [brechas](integration/API_CONTRACT_GAPS.md) y la [certificación](validation/HPANEL_CERTIFICATION.md).
