# Evidencia de laboratorio RC24

`lab-anonymous.png` fue capturada con Chromium Playwright a 1440 × 900 y 100 % de zoom desde el digest OCI publicado, servido por `http://localhost:5183`.

- Clase: `LOCAL_OCI · ANÓNIMO`.
- El portal y `/app/overview` cargan la pantalla de sesión requerida; la vista no usa fixtures ni contiene datos de recursos.
- La raíz y readiness respondieron HTTP 200; la API de conexiones anónima respondió HTTP 401.
- Esta captura comprueba el arranque y el control de sesión. No certifica rutas autenticadas, lectura LIVE, mutaciones ni operaciones físicas.

## Barrido Chromium autenticado de solo lectura

El 18 de diciembre de 2026 se autenticó el usuario local `laboratorio.admin` desde Chromium Playwright y se recorrieron 18 rutas del portal con el selector del conector DEV. La lectura del OpenAPI desde la documentación interactiva obtuvo 96 rutas, 115 operaciones y el mismo SHA-256 que el snapshot RC24. El resultado fue `LIVE_GUI_ROUTE_PASS` para la navegación.

La inspección no encontró una tarjeta de aplicación asociada ni un enlace VPS publicado para el alcance DEV seleccionado (`LIVE_GUI_RESOURCE_BLOCKED`). El filtro Hermes confirmó `no-Hermes-service-published-for-selected-DEV-filter`. Por ello no se abrieron secciones de un servicio real ni se verificaron capacidades Docker, entorno, Compose o logs desde esa GUI. No se ejecutaron mutaciones. La evidencia de campañas físicas de IACP no sustituye esta certificación del consumidor IACoC.
