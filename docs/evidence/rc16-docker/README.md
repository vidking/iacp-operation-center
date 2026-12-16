# RC16 QA. Editor Compose y resumen VPS

Evidencia de Chromium con fixtures y zoom inicial del navegador. La comparación de esta entrega muestra el cambio desde RC15. La certificación con recursos DEV y la comparación lado a lado con las capturas reales de hPanel quedan pendientes.

| Recorrido | RC15 | RC16 |
| --- | --- | --- |
| Edición visual | [Editor de Compose](../rc15-docker/1440x900/compose-visual.png) | [Servicio e imagen, conectividad, entorno y ejecución](desktop-compose-service-grouped.png) |
| Proyectos | [Docker en claro](../rc15-docker/1440x900/docker-manager-light.png) | [Docker en claro](desktop-docker-light.png) |
| Resumen VPS | [Resumen anterior](../rc15-docker/1440x900/resource-overview.png) | [Aplicaciones, servidor, indicadores e información](desktop-vps-summary-grouped.png) |
| Vista móvil | [Editor anterior](../rc15-docker/390x844/compose-visual.png) | [Formulario del servicio por secciones](mobile-compose-service-grouped.png) |

El escenario de Docker prueba que la edición visual de tag, puerto y memoria se refleja en YAML y conserva una extensión existente. El escenario VPS comprueba cuatro indicadores en escritorio, información dentro de la tarjeta principal y consola deshabilitada mientras falta el contrato. En algunas capturas completas Chromium sitúa los elementos fijos donde estaban al accionar el formulario.

La revisión individual de las capturas RC16 confirma la jerarquía de edición en escritorio y el apilado de secciones en móvil. La captura móvil es una imagen `fullPage`: Chromium conserva el encabezado fijo en la posición del viewport donde se tomó, por lo que no representa el encabezado en la parte superior de una captura de viewport. Todas son `LOCAL FIXTURE`, no datos DEV. La aceptación visual contra las capturas originales de Hostinger y `VISUAL_APPROVED` siguen pendientes.

| Punto de comparación | Referencia oficial de hPanel | Cyberfuel RC16 |
| --- | --- | --- |
| Configuración de contenedores, YAML y despliegue | [Guía de Docker con capturas](https://www.hostinger.com/support/12040815-how-to-deploy-your-first-container-with-hostinger-docker-manager/) | [Formulario RC16](desktop-compose-service.png) |
| Estado, consumo y acceso del VPS | [Guía del resumen VPS con capturas](https://www.hostinger.com/support/5726606-how-to-use-the-vps-dashboard-in-hostinger/#overview) | [Resumen RC16](desktop-vps.png) |
