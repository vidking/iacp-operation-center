# RC26 · lectura LIVE de formularios del catálogo

## Alcance

Estas capturas se obtuvieron con Chromium autenticado en la GUI del laboratorio IACoC (`http://localhost:5183`), conectada explícitamente a IACP DEV. El navegador leyó el catálogo, planes, imágenes y schemas publicados para cada producto. Se inspeccionaron Hermes Agent, OpenClaw, n8n y Nextcloud al 100 % de zoom, viewport de 1440 px y escala de dispositivo 1.

No se envió una solicitud de aprovisionamiento, actualización, OAuth, BYOK ni cambio de configuración. Después del login local, las solicitudes de la sesión fueron de lectura. Para alcanzar el paso de configuración se introdujo un valor root sintético solo en el formulario del navegador; nunca se envió y no aparece en estas capturas. Los campos de contraseña están vacíos.

## Evidencia

| Producto | Paso observado | Esquema y datos visibles |
|---|---|---|
| Hermes Agent | Configuración de IA | Modos de conexión publicados, proveedores, identidad del agente, idioma/zona horaria, usuario y contraseña de interfaz, y canales publicados. |
| OpenClaw | Configuración de IA | Modos de conexión publicados, proveedores, identidad del agente, idioma/zona horaria, usuario y contraseña de interfaz, y canales publicados. |
| n8n | Configuración de aplicación | Correo y nombre del propietario, apellido y contraseña inicial. |
| Nextcloud | Configuración de aplicación | Usuario administrador y contraseña inicial. |

- [Hermes Agent](hermes-config.png)
- [OpenClaw](openclaw-config.png)
- [n8n](n8n-config.png)
- [Nextcloud](nextcloud-config.png)

## Resultado y límites

- `LIVE_GUI_READ_PASS`: catálogo DEV y formularios/esquemas actuales visibles desde Chromium.
- `MOCK_E2E_PASS`: pruebas del flujo completo con payloads interceptados, documentadas en el crosswalk RC26.
- No se reclama descubrimiento LIVE de modelos: no se envió una credencial BYOK ni se completó OAuth.
- No se reclama aprovisionamiento, acceso posterior, administración Docker/entorno/logs, persistencia ni eliminación desde IACoC. El inventario DEV estaba vacío después de la limpieza y no se realizó una campaña mutativa.
- La campaña física `20261218125640` (102/102) es evidencia del backend IACP y no sustituye la certificación del consumidor GUI.
- Las capturas muestran el tema oscuro del portal. No constituyen aceptación visual comparativa final contra hPanel.
