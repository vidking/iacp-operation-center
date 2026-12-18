# Evidencia visual RC22

Las capturas se generaron con Chromium a 1440×900 y zoom 100 % desde las rutas reales de IACoC. Las respuestas funcionales de estas tomas proceden de fixtures aislados de Playwright: los nombres, dominios, estados, métricas y operaciones visibles son de prueba, no datos de DEV. No se realizaron mutaciones LIVE para producirlas.

Se capturó el viewport visible, no una captura de página completa, para evitar duplicar las barras fijas al componer imágenes largas.

| Ruta | Claro | Oscuro |
| --- | --- | --- |
| Resumen VPS | [Claro](vps-overview-light-fixture.png) | [Oscuro](vps-overview-dark-fixture.png) |
| Docker Manager | [Claro](docker-manager-light-fixture.png) | [Oscuro](docker-manager-dark-fixture.png) |
| Editor visual Compose | [Claro](compose-visual-light-fixture.png) | [Oscuro](compose-visual-dark-fixture.png) |
| Editor YAML | [Claro](compose-yaml-light-fixture.png) | [Oscuro](compose-yaml-dark-fixture.png) |
| Entorno del proyecto | [Claro](environment-light-fixture.png) | [Oscuro](environment-dark-fixture.png) |
| Registros | [Claro](logs-light-fixture.png) | [Oscuro](logs-dark-fixture.png) |
| Dominios y TLS | [Claro](domains-tls-light-fixture.png) | [Oscuro](domains-tls-dark-fixture.png) |
| Sistema operativo y reinstalación | [Claro](os-reinstall-light-fixture.png) | [Oscuro](os-reinstall-dark-fixture.png) |

Las pruebas de rutas con datos de IACP se registran por separado en [auditoría de rutas RC22](../../audits/PORTAL_ROUTE_AUDIT_RC22.md). El laboratorio observado durante esa auditoría aún servía RC21. Estas capturas de fixtures no acreditan una comparación visual aprobada, operación física, integración LIVE de reinstalación ni `VISUAL_APPROVED`.
