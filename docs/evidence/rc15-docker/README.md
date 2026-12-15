# RC15 · Evidencia de Docker y resumen VPS

Chromium en Docker, zoom inicial del navegador y viewport declarado en Playwright. Las capturas usan recursos de prueba de Playwright. Los valores de entorno de las referencias entregadas no se incorporan a la evidencia publicada.

| Recorrido de la referencia | Cambio visible frente a IACoC anterior | Evaluación |
| --- | --- | --- |
| Resumen VPS (captura 8) | Aplicaciones antes de la tarjeta del servidor, acceso al catálogo contextual y cuatro métricas con datos cuando existen | Consola y cambio root pendientes. Falta cotejo autenticado |
| Docker (capturas 6 y 7) | Tabla única, acciones agrupadas, filas expandibles, tarjetas de contenedor y disposición apilada en anchos pequeños | Sin enlaces a puertos inferidos. La consola y terminal esperan contrato |
| Administrar (captura 5) | Workspace de proyecto con acciones propias, banda de contenedores y pestañas | Los proyectos administrados conservan protecciones |
| Editor visual (capturas 3 y 4) | Tarjetas de servicios, edición de imagen, alta y retirada en borrador | Los campos avanzados siguen en YAML. Las referencias complejas se editan allí |
| YAML (captura 2) | Editor CodeMirror oscuro, validación por IACP y comparación con la referencia activa redactada | El archivo redactado se consulta en modo lectura |
| Entorno (capturas 1, 3, 9 y 10) | Tabla de revisión aplicada, secretos protegidos y borrador por lotes | La operación puede terminar antes de observar una nueva revisión |
| Registros | Consultas dentro del proyecto, selector, pausa manual, búsqueda y marcas de tiempo de IACP | Streaming y descarga esperan contrato |

El [inventario anterior](../portal-rebuild/1440x900/docker-manager-fixture.png) y el [editor anterior](../portal-rebuild/1440x900/compose-editor-fixture.png) permiten comparar la densidad y el flujo en IACoC. Las vistas respetan la marca y los estilos propios de Cyberfuel. `VISUAL_APPROVED` sigue pendiente. La evidencia local y la comprobación del OpenAPI no certifican ejecución física en DEV.

## Comparación a 1440 × 900

| Vista | IACoC anterior | RC15 |
| --- | --- | --- |
| Resumen | [Servidor anterior](../portal-rebuild/1440x900/vps-overview-fixture.png) | [Resumen](1440x900/resource-overview.png) |
| Proyectos | [Tabla anterior](../portal-rebuild/1440x900/docker-manager-fixture.png) | [Claro](1440x900/docker-manager-light.png) · [Oscuro](1440x900/docker-manager.png) |
| Contenedores | [Expansión anterior](../portal-rebuild/1440x900/docker-project-expanded-fixture.png) | [Proyectos expandidos](1440x900/docker-project-expanded.png) |
| Edición | [Compose anterior](../portal-rebuild/1440x900/compose-editor-fixture.png) | [Visual](1440x900/compose-visual.png) · [YAML](1440x900/compose-editor.png) · [Registros](1440x900/compose-logs.png) |
| Entorno | [Formulario anterior](../hpanel-phase-ii/desktop/environment-fixture.png) | [Entorno de aplicación](1440x900/environment.png) |

Las mismas capturas están disponibles a [1920 × 1080](1920x1080/), [1280 × 800](1280x800/), [768 × 900](768x900/) y [390 × 844](390x844/).
