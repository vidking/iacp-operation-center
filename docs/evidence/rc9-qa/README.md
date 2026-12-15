# Revisión visual local de RC9 QA

Chromium a escala 1, con un servicio administrado simulado y un inventario Docker de pruebas. Las capturas se tomaron a página completa. El ancho corresponde al viewport indicado y la altura de la imagen puede exceder la del viewport. El commit funcional es `c561973`.

| Viewport | Resumen contextual | Docker |
| --- | --- | --- |
| 390 × 844 | [Resumen](mobile-resource-overview-fixture.png) | [Docker](mobile-docker-manager-fixture.png) |
| 768 × 900 | [Resumen](tablet-resource-overview-fixture.png) | [Docker](tablet-docker-manager-fixture.png) |
| 1280 × 800 | [Resumen](wide-resource-overview-fixture.png) | [Docker](wide-docker-manager-fixture.png) |
| 1440 × 900 | [Resumen](desktop-resource-overview-fixture.png) | [Docker](desktop-docker-manager-fixture.png) |
| 1920 × 1080 | [Resumen](xl-resource-overview-fixture.png) | [Docker](xl-docker-manager-fixture.png) |

La referencia adjunta muestra barra global, navegación contextual y un resumen que prioriza aplicaciones y consumo. El portal organiza esas mismas tareas con navegación de producto y grupos de administración, mantiene las lecturas de consumo arriba y reúne información y acciones del servidor en el panel central. El menú móvil pasó de un panel de altura fija a una cuadrícula visible. Las tablas Docker conservan palabras completas con un área desplazable que admite el foco por teclado. Los identificadores de operaciones quedan en detalles desplegables.

En las capturas de resumen faltan métricas e IP observadas porque el fixture no las aporta. El contraste de jerarquía, navegación, proporciones y desbordamiento corresponde a una revisión local. La evaluación visual de toda la experiencia requiere repetirla con KVM, aplicaciones y agentes desechables conectados a DEV según el [runbook](../../validation/LIVE_GUI_CERTIFICATION_RUNBOOK.md).
