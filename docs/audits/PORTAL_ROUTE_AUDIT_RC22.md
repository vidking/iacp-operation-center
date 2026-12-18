# Auditoría de rutas IACoC RC22

## Alcance

El script `scripts/live-portal-route-audit-rc22.mjs` abre Chromium con viewport 1600×1000 y zoom 100 %, inicia sesión local mediante credenciales recibidas por stdin, selecciona la conexión DEV ya registrada y visita las rutas reales del portal. Recorre claro y oscuro; difumina formularios, código y campos marcados como sensibles antes de capturar. No realiza aprovisionamiento, lifecycle, configuración ni mutaciones de dominios.

La ejecución de referencia se hizo contra `http://localhost:5183` antes de construir RC22; el laboratorio servía RC21. Se visitaron 18 rutas globales y las rutas contextuales publicadas para la primera instancia y servicio visibles, hasta 51 rutas en total y 102 capturas locales en `/tmp/iacoc-rc22-route-evidence/`. Esa evidencia representa lectura de GUI real contra DEV en RC21. No acredita el layout final de la imagen RC22 ni aprobación visual.

El recurso de servicio consultado publicó DNS como `published` y TLS como `staging verified`, pero no una URL HTTPS lista, una fecha de vencimiento observada ni una CA efectiva. Por eso la interfaz no marcó acceso seguro listo. El inventario Docker no publicó proyectos ni contenedores para el servicio seleccionado; no se utilizó fixture para rellenar ese vacío. La ruta de instancia permitió leer su resumen y secciones contextuales. Las capturas locales contienen datos de inventario y no se agregan al repositorio.

## Reconciliación visual del candidato

Las pruebas Chromium de RC22 usan respuestas aisladas mediante `page.route` para revisar las nuevas vistas Domain/TLS, reinstalación, Docker, entorno, YAML, registros, resumen VPS y workspaces de aplicaciones. Las capturas representativas en [evidencia RC22](../evidence/rc22/README.md) muestran las rutas activas en viewport 1440×900 al 100 %. Son evidencia de regresión de UI con fixtures de prueba, no de DEV ni del funcionamiento físico. Los artefactos Playwright completos continúan fuera de la aplicación en runtime.

| Vista | Fuente de evidencia | Estado |
| --- | --- | --- |
| Portal global, resumen, módulos y rutas contextuales | Lectura Chromium autenticada del lab RC21 conectado a DEV | Rutas recorridas; requiere volver a capturar después del redeploy manual RC22 |
| Dominios y TLS / Multi-CA | Ruta contextual con respuesta de `PublicationStatus` en E2E | Regresión funcional; CA efectiva no publicada por IACP |
| Reinstalación | BFF/UI con contrato simulado solo en pruebas, y código limitado por capability/policy | Regresión funcional; no se envió una mutación LIVE |
| Docker Manager / Compose / entorno / registros | Recorridos Playwright de las rutas reales con fixtures aislados | Regresión funcional; no certifica datos DEV |
| Modo claro / oscuro | Viewports Chromium con tema explícito | Cobertura de regresión; aceptación visual sigue pendiente |

No se presenta `VISUAL_APPROVED`, `LIVE_VERIFIED` ni `PHYSICAL_PASS` en este corte. La confirmación de admisión requerida para una campaña de mutaciones destructivas no llegó durante esta ejecución; no se reinstaló ni se aprovisionó un recurso.
