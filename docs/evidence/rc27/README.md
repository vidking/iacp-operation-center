# RC27 QA · evidencia Chromium LIVE

Digest final: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:bbd2ccd7b2eb15b0298b85d3bfb86a8bad8d044f7a46c1d3a6330a21f9ce7f0a`, revisión `63c3ed3`.

Chromium en el laboratorio de Omarchy, viewport 1440 × 900, deviceScaleFactor 1. Sesión autenticada mediante Secret Service y selección explícita del conector DEV. Después del login local se bloquearon las solicitudes no GET; no se observaron intentos de escritura. Las capturas contienen datos de catálogo real y borradores locales no enviados. El perfil de red que figura en el resumen es el nombre publicado por el catálogo DEV; no se realizó ninguna solicitud de creación ni conexión a PROD.

## Formularios del catálogo DEV

| Producto | Evidencia final | Resultado |
| --- | --- | --- |
| Hermes | [Configuración](live-wizard/hermes-form.png) | Campos publicados, validación local del mínimo de contraseña web |
| OpenClaw | [Configuración](live-wizard/openclaw-form.png) | Campos publicados, validación local del mínimo de contraseña web |
| n8n | [Configuración](live-wizard/n8n-form.png) | Campos de acceso inicial publicados, sin regla minLength en el schema UI |
| Nextcloud | [Configuración](live-wizard/nextcloud-form.png) | Campos de acceso inicial publicados, sin regla minLength en el schema UI |

Se llegó a los cuatro pasos de configuración sobre el digest final. OpenClaw y Nextcloud necesitaron una segunda lectura después de un timeout en la primera; la segunda completó ambas. No se enviaron credenciales de aplicación ni del proveedor, no se seleccionó un modelo con API key ni se aprovisionó.

## Catálogo contextual

| Ruta | Modo claro | Modo oscuro | Resultado |
| --- | --- | --- | --- |
| n8n · servicio | [Claro](live-catalog/n8n-service-light.png) | [Oscuro](live-catalog/n8n-service-graphite.png) | Búsqueda de productos y restricción por aplicación asociada |
| Nextcloud · servicio | [Claro](live-catalog/nextcloud-service-light.png) | [Oscuro](live-catalog/nextcloud-service-graphite.png) | Búsqueda de productos y restricción por aplicación asociada |
| Nextcloud · VPS | [Claro](live-catalog/nextcloud-instance-light.png) | [Oscuro](live-catalog/nextcloud-instance-graphite.png) | Búsqueda contextual; no ofrece alta mientras existen servicios asociados |

Se inspeccionó la proporción de logos después de la corrección final. La ruta VPS de n8n no completó la comprobación dentro del plazo. Las consultas BFF de management desde Configuración de la aplicación de n8n y Nextcloud devolvieron HTTP 429; no se obtuvo una policy verificable en ese momento. Se preservó el registro de ese resultado y no se infirieron permisos ni disponibilidad de Docker o variables. El inventario antes de la publicación contenía seis aplicaciones ajenas y cuatro jobs de provisión activos.

Estado: lectura LIVE del catálogo y formularios aprobada, verificación de gestión posterior parcial y bloqueada por evidencia de disponibilidad, sin certificación mutativa ni física del consumidor. La certificación de IACP 102/102 y la regresión 33/33 pertenecen al orquestador y se documentan en la [reconciliación](../../integration/RC27_DEV_RECONCILIATION.md).
