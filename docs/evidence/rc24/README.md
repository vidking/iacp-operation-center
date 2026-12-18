# Evidencia de laboratorio RC24

## Relectura QA RC25 · 18 de diciembre de 2026

El digest RC25 autenticó el usuario local `laboratorio.admin` mediante Chromium y Secret Service, seleccionó el conector DEV y consultó el inventario de Aplicaciones. El BFF respondió HTTP 200 con cero elementos, `total=0`, sin página siguiente ni filtros aplicados y con la conexión solicitada coincidente. No se generó screenshot, HAR ni trace con datos de autenticación. La raíz y readiness del laboratorio RC25 respondieron HTTP 200.

La lectura anterior de esta sesión había encontrado Hermes, OpenClaw, n8n y Nextcloud como servicios Managed, con capabilities y endpoints de entorno/proyectos/logs disponibles. Tras la limpieza del backend, esos cuatro recursos ya no aparecen; no se atribuye el cero actual a permisos ni se reclaman nuevas pruebas por producto. No hubo mutaciones desde la GUI.

`lab-anonymous.png` fue capturada con Chromium Playwright a 1440 × 900 y 100 % de zoom desde el digest OCI publicado, servido por `http://localhost:5183`.

- Clase: `LOCAL_OCI · ANÓNIMO`.
- El portal y `/app/overview` cargan la pantalla de sesión requerida; la vista no usa fixtures ni contiene datos de recursos.
- La raíz y readiness respondieron HTTP 200; la API de conexiones anónima respondió HTTP 401.
- Esta captura comprueba el arranque y el control de sesión. No certifica rutas autenticadas, lectura LIVE, mutaciones ni operaciones físicas.

## Barrido Chromium autenticado de solo lectura

El 18 de diciembre de 2026 se autenticó el usuario local `laboratorio.admin` desde Chromium Playwright y se recorrieron 18 rutas del portal con el selector del conector DEV. La lectura del OpenAPI desde la documentación interactiva obtuvo 96 rutas, 115 operaciones y el mismo SHA-256 que el snapshot RC24. El resultado fue `LIVE_GUI_ROUTE_PASS` para la navegación.

La inspección no encontró una tarjeta de aplicación asociada ni un enlace VPS publicado para el alcance DEV seleccionado (`LIVE_GUI_RESOURCE_BLOCKED`). El filtro Hermes confirmó `no-Hermes-service-published-for-selected-DEV-filter`. Por ello no se abrieron secciones de un servicio real ni se verificaron capacidades Docker, entorno, Compose o logs desde esa GUI. No se ejecutaron mutaciones. La evidencia de campañas físicas de IACP no sustituye esta certificación del consumidor IACoC.

## Erratum de inventario · 18 de diciembre de 2026

La conclusión anterior de cero recursos fue un falso negativo de la auditoría, no una respuesta vacía demostrada de IACP. El verificador utilizó el selector obsoleto `.hpanel-service-card`, consultó la ruta de inventario equivocada (`/app/instances` en vez de **Aplicaciones**) y descartó estados distintos de `active`; la GUI vigente usa filas `button.service-instance-main` y el recurso Hermes estaba en instalación. La lectura autenticada BFF/Chromium posterior para el conector DEV publicó cuatro servicios y cuatro KVM asociadas. No se identificó filtro de estado upstream que explicara cero; el rol Administrador no aplicaba el filtro local de ownership. Clasificación: `FRONTEND_BUG` en el script/selección de ruta, no ausencia real de recursos, permiso denegado ni error del BFF. La sesión local de este corte no pudo autenticarse de nuevo, así que el dato corregido conserva la atribución a la lectura anterior y no se etiqueta como una nueva verificación LIVE.

## Relectura posterior a la limpieza de campaña · 18 de diciembre de 2026

En una sesión posterior, Chromium autenticado seleccionó el mismo conector DEV en **Aplicaciones** y el BFF respondió HTTP 200 con `items=0`, `page.total=0`, `limit=100`, `offset=0`, sin página siguiente y con el `connectionId` de la selección. No había nombre ni estado en los parámetros de la consulta. El rol era Administrador, por lo que el BFF preservó el total remoto. La lectura posterior confirma que los recursos de campaña ya no están publicados tras el cleanup; no contradice el erratum histórico de que sí existieron cuatro recursos en la lectura anterior.

Durante la lectura previa al cleanup, las cuatro aplicaciones estaban en modalidad Managed y publicaban scope de Docker, entorno y logs. Chromium confirmó respuestas de policy/entorno/proyectos HTTP 200 para Hermes, OpenClaw, n8n y Nextcloud; las variables se contaron sin capturar valores. Los proyectos Compose personalizados habían sido eliminados por la campaña. La nueva lectura vacía impide volver a consultar contenedores, Compose activo y logs; no se hizo ninguna mutación desde IACoC.
