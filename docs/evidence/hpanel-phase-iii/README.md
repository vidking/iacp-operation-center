# Evidencia Chromium · fase III

- **BLOCKED**. El [formulario DEV en el laboratorio aislado](desktop/dev-sin-credencial-blocked.png) muestra IaCoC real, acceso autenticado local y el Bearer vacío. La captura se hizo antes de registrar una credencial.
- **LOCAL FIXTURE**. Las capturas siguientes se generaron con respuestas interceptadas por Playwright. Dan evidencia de presentación, accesibilidad del flujo y comportamiento local.
- **LIVE DEV**. La campaña espera la credencial autorizada y la coordinación de la ventana MNG.

| Vista | Evidencia |
| --- | --- |
| Workspace y navegación contextual | [1920×1080](desktop-xl/resource-overview-fixture.png) · [1440×900 Light](desktop/resource-light-1440x900-fixture.png) · [Tablet](tablet/resource-overview-fixture.png) · [Mobile](mobile/resource-overview-fixture.png) |
| Energía y operación de KVM | [1920×1080](desktop-xl/resource-power-fixture.png) · [Tablet](tablet/resource-power-fixture.png) · [Mobile](mobile/resource-power-fixture.png) |
| Seguridad y traspaso | [Desktop](desktop/security-fixture.png) · [Mobile](mobile/security-fixture.png) |
| Operations y retenciones IPAM | [Desktop](desktop/retained-addresses-fixture.png) · [Tablet](tablet/retained-addresses-fixture.png) · [Mobile](mobile/retained-addresses-fixture.png) |
| Docker Manager y Compose | [Desktop](desktop/docker-manager-fixture.png) · [Mobile](mobile/compose-editor-fixture.png) |
| Configuración y variables | [Desktop](desktop/application-settings-fixture.png) · [Mobile](mobile/environment-fixture.png) |
| Dominios, TLS y monitoring | [Dominios](desktop/domains-tls-fixture.png) · [Monitoring](mobile/monitoring-fixture.png) |

La revisión visual se centró en jerarquía, estados y legibilidad del mismo workspace en Graphite y Light. Los datos técnicos de las capturas de prueba no corresponden a recursos MNG. [Matriz y certificación](../../validation/HPANEL_CERTIFICATION.md#fase-iii--laboratorio-gui-aislado).
