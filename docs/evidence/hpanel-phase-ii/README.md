# Chromium · hPanel Evolution fase II

| Flujo | Escritorio | Móvil |
| --- | --- | --- |
| Registro DEV antes de introducir la credencial | [Captura](desktop/dev-onboarding-fixture.png) | [Captura](mobile/dev-onboarding-fixture.png) |
| Docker Manager | [Captura](desktop/docker-manager-fixture.png) | [Captura](mobile/docker-manager-fixture.png) |
| Compose YAML y ruta de validación | [Captura](desktop/compose-editor-fixture.png) | [Captura](mobile/compose-editor-fixture.png) |
| Configuración declarada de aplicación | [Captura](desktop/application-settings-fixture.png) | [Captura](mobile/application-settings-fixture.png) |
| Variables por producto | [Captura](desktop/environment-fixture.png) | [Captura](mobile/environment-fixture.png) |
| Dominios, alias y evidencia TLS | [Captura](desktop/domains-tls-fixture.png) | [Captura](mobile/domains-tls-fixture.png) |
| Uso actual de Docker | [Captura](desktop/monitoring-fixture.png) | [Captura](mobile/monitoring-fixture.png) |

Las capturas salen de pruebas Chromium con fixtures locales. La comparación con las referencias públicas de hPanel muestra un workspace contextual, una sección separada para proyectos y un editor de configuración integrado al recurso. IaCoC conserva su identidad Graphite. La ruta del error Compose proviene de un diagnóstico estructural; el contrato observado carece de números de línea. Monitoring conserva el cero y marca las muestras publicadas con más de 15 minutos como desactualizadas. [Matriz y certificación](../../validation/HPANEL_PHASE_II.md).
