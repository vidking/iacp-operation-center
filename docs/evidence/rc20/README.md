# Evidencia de rutas reales · RC20

Capturas producidas por Playwright contra las rutas activas de IACoC, con datos
de fixture de los tests y la aplicación construida desde este árbol. No
representan inventario ni respuestas LIVE. Chromium usó zoom predeterminado
(100 %); las capturas desktop se generaron a 1440 × 900 y la captura móvil a
390 × 844.

| Ruta/experiencia | Evidencia |
| --- | --- |
| Resumen VPS contextual | [desktop](vps-overview-desktop.png), [móvil](vps-overview-mobile.png) |
| Docker Manager | [oscuro](docker-manager-desktop.png), [claro](docker-manager-light-desktop.png) |
| Proyecto Docker expandido y contenedores | [desktop](docker-project-expanded-desktop.png) |
| Editor visual Compose | [desktop](compose-visual-desktop.png) |
| Variables administradas del ámbito de aplicación | [desktop](environment-desktop.png) |
| Registros contextualizados | [desktop](logs-desktop.png) |
| Snapshots de una KVM | [desktop](kvm-snapshots-desktop.png) |
| Workspace de aplicación | [desktop](application-workspace-desktop.png) |
| Workspace de administración Hermes | [desktop](agent-workspace-desktop.png) |

Las imágenes muestran la composición renderizada por las rutas de la app, no
componentes aislados. La suite también comprobó los flujos de navegación en
390, 768, 1280, 1440 y 1920 px. Son capturas de regresión funcional; no una
comparación pixel a pixel con hPanel. `VISUAL_APPROVED` y la aceptación visual
LIVE siguen pendientes.
