# RC12 QA · Comparación visual de la administración contextual

Capturas de Chromium a escala 1 con datos de fixture. El viewport y el ancho de la imagen coinciden. La captura de página completa puede incluir contenido por debajo del viewport. Antes corresponde al HEAD de RC11, `45d77d6`, que conserva la composición de RC10. Después corresponde a la primera revisión del shell de RC12, `71b053b`. La revisión posterior ajustó el orden de los estados y la visibilidad del enlace de aplicación.

## Comparación por tamaño

| Viewport | VPS anterior | VPS reconstruido | Docker anterior | Docker reconstruido |
| --- | --- | --- | --- | --- |
| 1920 × 1080 | [Anterior](before-xl-vps-overview.png) | [Actual](after-xl-vps-overview.png) | [Anterior](before-xl-docker-manager.png) | [Actual](after-xl-docker-manager.png) |
| 1440 × 900 | [Anterior](before-desktop-vps-overview.png) | [Actual](after-desktop-vps-overview.png) | [Anterior](before-desktop-docker-manager.png) | [Actual](after-desktop-docker-manager.png) |
| 1280 × 800 | [Anterior](before-wide-vps-overview.png) | [Actual](after-wide-vps-overview.png) | [Anterior](before-wide-docker-manager.png) | [Actual](after-wide-docker-manager.png) |
| 768 × 900 | [Anterior](before-tablet-vps-overview.png) | [Actual](after-tablet-vps-overview.png) | [Anterior](before-tablet-docker-manager.png) | [Actual](after-tablet-docker-manager.png) |
| 390 × 844 | [Anterior](before-mobile-vps-overview.png) | [Actual](after-mobile-vps-overview.png) | [Anterior](before-mobile-docker-manager.png) | [Actual](after-mobile-docker-manager.png) |

## Revisión respecto a las referencias adjuntas

| Vista | Referencia y criterio | Cambios comprobados | Pendiente |
| --- | --- | --- | --- |
| App Shell y resumen VPS | La referencia dark separa navegación global, identidad de VPS y contenido. La referencia light prioriza estado, acceso y consumo. | Rail de producto y columna fija de 248 px en escritorio. Encabezado compacto, métricas en cuatro columnas, tarjetas independientes y datos de red separados. En móvil, navegación global desplegable y contexto en dos columnas. | Reducir la altura inicial del contexto móvil. Estado y período de cada medición requieren evidencia poblada. |
| Docker y [Compose](after-desktop-compose-editor.png) | La referencia Docker agrupa proyectos expandibles y una acción para componer. | Grupo contextual propio con proyectos, credenciales y catálogo. El editor, inventario y variables conservan las integraciones de RC10. | Unificar las acciones de proyecto en un menú compacto. Credenciales y catálogo interno requieren contratos. |
| Sistema operativo y acceso | La referencia separa catálogo de SO y conexión SSH de la información general. | Consulta dedicada de distribución, versión e imagen. SSH conserva IP, usuario, puerto y copia de comando cuando IACP los publica. | Aceptación visual con catálogo y recurso real. Reinstalación y contraseña solo con contrato verificado. |
| [Seguridad](after-desktop-security.png) y recuperación | La referencia muestra reglas efectivas de firewall y un inventario con restauración. | Firewall invitado conserva sus validaciones de RC11. Monitorización y snapshots quedan juntos en el sidebar. | El fixture de seguridad no activa reglas. Backups y prueba física del firewall siguen pendientes. |
| [Aplicaciones](after-desktop-application-settings.png), [variables](after-desktop-environment.png) y [dominios](after-desktop-domains-tls.png) | Administración dentro del contexto del servidor. | Secciones independientes y estado contextual, con tratamiento distinto de servicio y KVM. | Experiencias especializadas n8n, Nextcloud, Hermes y OpenClaw. Aceptación de Managed, TLS y traspaso. |
| Marketplace y wizard | Selección visual de planes, imágenes y aplicaciones. | Mantienen el flujo existente bajo el nuevo shell. | Reconstrucción integral y comparación antes/después específica del wizard. |

El resultado de esta revisión es parcial. Las capturas no acreditan `VISUAL_PASS` de la experiencia completa ni aceptación física. Las referencias externas y las brechas funcionales están en el [análisis de integración](../../integration/HPANEL_API_GAP_ANALYSIS.md).

## Selector dinámico de modelos · evidencia local con fixtures

Estas capturas corresponden a Chromium al 100 % de zoom y usan fixtures locales identificados por la pantalla. No sustituyen respuestas LIVE de IACP. Las capturas de Hermes BYOK y cambio de proveedor de OpenClaw se inspeccionaron individualmente; se excluyeron estados con credenciales de prueba ingresadas. Los logos conocidos se sirven como SVG locales; los proveedores futuros conservan monogramas sin alterar la lista del catálogo.

La imagen del digest publicado se abrió en Chromium a 1440 × 900 contra el laboratorio local sin iniciar sesión. La GUI respondió HTTP 200 y mostró el estado de sesión requerida; no se reutilizó ni capturó una sesión autorizada. [Captura del digest RC12](rc12-digest-login-1440x900.png). Esto comprueba carga del frontend de la imagen publicada, no la navegación autenticada ni la integración LIVE con IACP.

| Flujo | 1920 × 1080 | 1440 × 900 | 1280 × 800 | Tablet 768 × 900 | Móvil 390 × 844 |
| --- | --- | --- | --- | --- | --- |
| Hermes · BYOK sin credencial ingresada | [captura](ai-model-discovery/hermes-byok-1920x1080-fixture.png) | [captura](ai-model-discovery/hermes-byok-1440x900-fixture.png) | [captura](ai-model-discovery/hermes-byok-1280x800-fixture.png) | [captura](ai-model-discovery/hermes-byok-768x900-fixture.png) | [captura](ai-model-discovery/hermes-byok-390x844-fixture.png) |
| OpenClaw · cambio de Google Gemini a Anthropic con clave vacía tras cambiar proveedor | [captura](ai-model-discovery/openclaw-switch-1920x1080-fixture.png) | [captura](ai-model-discovery/openclaw-switch-1440x900-fixture.png) | [captura](ai-model-discovery/openclaw-switch-1280x800-fixture.png) | [captura](ai-model-discovery/openclaw-switch-768x900-fixture.png) | [captura](ai-model-discovery/openclaw-switch-390x844-fixture.png) |
| Configuración OAuth de OpenClaw | [captura](ai-model-discovery/openclaw-oauth-1920x1080-fixture.png) | — | — | — | — |
| Gestión contextual de Hermes con modelo descubierto | — | [captura](ai-model-discovery/agent-management-1440x900-fixture.png) | [captura](ai-model-discovery/agent-management-1280x800-fixture.png) | — | — |

La UI obtiene proveedores, modos, recomendaciones, modelos y canales del catálogo de IACP; la consulta BYOK pasa por el BFF. OAuth no solicita API key. Cambiar producto, proveedor, modalidad, clave o endpoint invalida modelos y verificaciones anteriores. Una respuesta `verified: false` no acredita acceso ni habilita el avance. Un campo `enum_source=models` sin opciones queda deshabilitado y no cae a texto libre, porque DEV no publica un indicador explícito de modelo personalizado.

La comparación con la referencia adjunta confirma tarjetas visuales de proveedor y canal, selector acotado y jerarquía del wizard. El resumen permanece a la derecha en escritorio y se apila a ancho completo en tablet y móvil; una regresión comprueba esa distribución. Persisten etiquetas secundarias en inglés y el resto del flujo conserva partes del shell actual. Por eso `VISUAL_PASS` continúa `NOT_APPROVED`; esta evidencia fixture no certifica LIVE ni la experiencia hPanel completa.
