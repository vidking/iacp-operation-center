# Descubrimiento de proveedores y modelos para Hermes y OpenClaw

## Reconciliación actual con DEV · 15 de diciembre de 2026

La lectura de solo consulta del runtime DEV observó la imagen de IACP `7851141c8ab43f42539c36eec74eeb4d7908d09d`. El OpenAPI publicado permanece en 1.0.0, 93 rutas y SHA-256 `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94`.

El OpenAPI efectivo publica `POST /v1/agent-providers/models`. `AgentModelsRequest.provider` permite `anthropic`, `cyberfuel-router`, `deepseek`, `google`, `nous`, `openai`, `openai-compatible`, `openrouter` y `xai`; requiere `provider_api_key` y permite `base_url` opcional. La respuesta `200` sigue con schema `{}` y no declara `verified`, `available_models` ni `recommended_models`.

El schema de `AgentBootstrapModel` publica el mismo conjunto más `openai-codex`; `model_id` es una cadena con patrón de caracteres, no un catálogo ni una declaración de disponibilidad personalizada. La UI, por ello, solo permite IDs que devuelve el catálogo del producto/modo o una consulta BYOK verificada por IACP. El catálogo filtrado por aplicación sigue siendo quien determina la compatibilidad efectiva; que un proveedor aparezca en el schema general de descubrimiento no habilita su uso con cada agente. DEV no publica una bandera de `custom model` para este flujo. Cuando un campo `enum_source=models` llega sin opciones, IACoC muestra una selección deshabilitada y no ofrece entrada libre.

El formulario de `/docs` y el BFF del portal usan el endpoint de IACP; el navegador del portal no llama directamente al proveedor. Los proveedores/canales conocidos tienen marcas servidas localmente. Los IDs nuevos se muestran con monograma y siguen sujetos al catálogo; el mapa visual no habilita capacidades.

## Contrato de IACP

El formulario oficial de /docs consulta POST /v1/agent-providers/models con provider, provider_api_key y base_url opcional. base_url corresponde a openai-compatible. La respuesta que consume el frontend de /docs incluye verified, available_models y recommended_models. El esquema de respuesta todavía no está declarado en el OpenAPI desplegado.

Los proveedores y sus modos compatibles provienen de GET /v1/provisioning-catalog, en applications[].providers, auth_modes, agent_bootstrap.options y channels. models y recommended_models son metadatos del catálogo. Solo una respuesta de descubrimiento con verified=true acredita que el endpoint de IACP verificó la clave y devolvió modelos para esa cuenta. La lista recomendada no acredita la validez de una clave.

IACP valida modelos durante el aprovisionamiento y mantiene el acceso a proveedores en su relay. IACoC no solicita directamente modelos a proveedores. OAuth no requiere ni envía una API key. Se usan únicamente los modelos y opciones publicados para la receta compatible. El runtime puede requerir que la persona complete OAuth después de instalar el agente.

## Integración en IACoC

| Pantalla                                           | Acción                                                                              | Endpoint desde BFF                                                                                     | Permisos y resultado                                                                                                                                                |
| -------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Marketplace → Hermes/OpenClaw → autenticación BYOK | Seleccionar proveedor, ingresar clave y solicitar validación                        | POST /api/v2/agent-providers/models → POST /v1/agent-providers/models                                  | Sesión, Administrator, CSRF, origen permitido, conexión activa y acceso de edición. Devuelve solo listas de modelos filtradas y estado verified                     |
| Wizard → modelo                                    | Buscar y seleccionar modelos publicados                                             | Resultado de catálogo, luego lista verificada cuando existe                                            | La clave cambia, el modelo y su validación anterior quedan descartados. BYOK no permite desplegar hasta que el modelo seleccionado esté en una respuesta verificada |
| Wizard → proveedor OAuth                           | Seleccionar solo el proveedor y modo habilitados por la receta                      | GET /v1/provisioning-catalog; seguimiento del servicio después del alta                                | No se consulta una cuenta antes de completar el flujo OAuth. IACoC no declara autenticación basada solo en el despliegue                                            |
| VPS → Aplicación → Ajustes del agente              | Volver a consultar modelos al actualizar una credencial y solicitar reautenticación | Mismo endpoint de descubrimiento; acción actual POST /v1/service-instances/{service_id}/reauthenticate | Solo Administrator y servicio con administración concedida. No se recupera ni muestra una clave anterior                                                            |

La clave se conserva en estado efímero de formulario, se transmite en un POST con Cache-Control: no-store, y no se incluye en URL, respuesta, registro de consulta ni identificador de alcance. El BFF únicamente acepta IDs de modelo con formato acotado, elimina cualquier cadena que coincida con la clave o Bearer, reduce los errores del proveedor a códigos conocidos y no devuelve cuerpos de error remotos. Para el proveedor compatible, la URL usa HTTPS y no admite credenciales, query ni fragment. IACP sigue aplicando su propia validación de destino y relay protegido.

Los proveedores, modos, recomendaciones y canales visibles proceden del catálogo de la conexión seleccionada. El nombre mostrado puede traducirse para legibilidad, pero esa presentación nunca habilita un proveedor que el catálogo deshabilite.

## Canales

La UI consume channels[].enabled, configuration_supported, status, required_actions, required_secrets y ui_fields. Los secretos requeridos aparecen como campos de contraseña vinculados a la selección del canal. Los campos type=list se transmiten como arreglos. La selección queda inválida mientras falte un secreto o un campo requerido. Al deseleccionar un canal se borran sus credenciales de estado local y del payload.

Las acciones que IACP publica como posteriores al despliegue, como pairing OAuth de una integración de mensajería, se explican como tales. Los canales con configuration_supported=false permanecen desactivados. IACoC no inventa pairing, webhook, credenciales ni aprobación del canal.

## Errores

| Código IACP                                       | Presentación BFF             | Tratamiento                                                                                   |
| ------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------- |
| SERVICE_AGENT_PROVIDER_CREDENTIAL_REJECTED        | PROVIDER_CREDENTIAL_REJECTED | La clave o sus permisos fueron rechazados                                                     |
| HTTP 429                                          | PROVIDER_RATE_LIMIT          | Indica que la consulta fue limitada, si IACP devuelve ese estado                              |
| SERVICE_AGENT_PROVIDER_UNREACHABLE                | PROVIDER_UNAVAILABLE         | Proveedor o listado no disponible, incluyendo timeout/errores de proveedor que IACP consolida |
| Otros errores o respuesta con contrato inesperado | PROVIDER_MODELS_UNAVAILABLE  | Error genérico sin cuerpo remoto                                                              |

IACP actualmente consolida fallos del proveedor, timeout y respuestas no válidas en SERVICE_AGENT_PROVIDER_UNREACHABLE HTTP 503. El consumidor no puede distinguirlos de manera fiable ni atribuir un rate limit del proveedor cuando IACP lo convierte a 503.

## Estado de validación RC12

- `lint`, TypeScript, workspace y build: PASS en runner Docker; 45 BFF, 20 Web, 7 API client y 8 contratos. Persistencia BFF: 45/45. Playwright: 115/115.
- BFF y cliente API: cubiertos por pruebas locales de catálogo, autorización, credencial rechazada, respuesta malformada, eliminación de valores sensibles y `no-store`.
- Playwright local: OpenAI, Google y Anthropic, cambio de proveedor, OAuth/BYOK, respuesta `verified: false`, invalidación de modelos, canales tipados y payload de Hermes/OpenClaw. Se usan respuestas fixture; no equivalen a LIVE.
- En `verified: false`, el wizard conserva opciones del catálogo y bloquea el avance BYOK. Un identificador recibido como no verificado no se ofrece como modelo de cuenta.
- Las claves permanecen en estado efímero del formulario; la regresión comprueba que no entran a `localStorage`. Las capturas publicadas para esta iteración no contienen credenciales y el trace de Playwright para el proyecto de aprovisionamiento está desactivado.
- DEV: el OpenAPI auditado conserva 93 rutas y el hash `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94`. La respuesta de `POST /v1/agent-providers/models` aún carece de schema OpenAPI.
- `LIVE_GUI_PASS` para descubrimiento de modelos: `BLOCKED`. No se dispone de una API key de proveedor autorizada para prueba. No usar la Bearer de integración como clave del proveedor ni probar credenciales ajenas. IACP además consolida timeout, rate limit y fallos del proveedor como `SERVICE_AGENT_PROVIDER_UNREACHABLE` HTTP 503, limitando el diagnóstico del consumidor.

## Iteración RC13-QA · descubrimiento dinámico y distribución responsive

- Se añadieron marcas locales de proveedor/canal para IDs conocidos, nombres de modalidad más claros y etiquetas localizadas en el paso de agente. Las marcas solo decoran entradas habilitadas por el catálogo IACP; identificadores nuevos usan monogramas.
- Se corrigió el resumen del wizard que comprimía el formulario en tablet. Permanece como columna lateral en desktop y pasa a una columna completa en viewports de 1180 px o menos. Las capturas muestran la distribución a 1920×1080, 1440×900, 1280×800, 768×900 y 390×844.
- La regresión `a model field without IACP-published choices never becomes free text` cubre un schema de prueba `type=text, enum_source=models` sin modelos: el usuario recibe un selector deshabilitado, no una entrada de texto libre. Otra aserción visual comprueba la geometría lateral/apilada del resumen para Hermes y OpenClaw.
- Validación local en runner Docker, con red de salida deshabilitada: lint PASS (un warning preexistente de Fast Refresh), TypeScript PASS, workspace 80/80, build PASS, Playwright 116/116 sin skips, BFF/persistencia 45/45, `contract:drift` PASS contra el snapshot auditado y `docker compose config --quiet` PASS. Los errores ECONNREFUSED del proxy Vite son esperados en este runner aislado; la campaña usa fixtures y no son respuestas LIVE.
- Chromium produjo diez capturas fixture; se inspeccionó cada tamaño. Las claves estaban vacías y no se guardó ninguna captura durante validación con credenciales de prueba. Aún quedan etiquetas secundarias en inglés y la pantalla conserva partes del shell actual. `VISUAL_PASS` sigue `NOT_APPROVED`; las capturas no certifican la reconstrucción completa hPanel.
- `LIVE_GUI_PASS` para descubrir modelos con credencial autorizada sigue `BLOCKED`: no hay API key de proveedor habilitada para esta campaña. No se usó el Bearer DEV como credencial de proveedor. El contrato y el endpoint se verificaron, pero las pruebas del selector usan fixtures y no son resultados LIVE.
- RC13-QA se publicó como `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.13-qa-8009ed0`. Índice OCI `sha256:00383b8aac9e4542478678f26a210e99b6310bd862dfd951950a9bd6cc196bf7`; manifiesto linux/amd64 `sha256:80e13bfe5a051abaaaead86168e4aa7936048558da743686a607f4fa3b9f7acb`. Pull autenticado, metadatos, ausencia de `.secrets.txt`/`.env` y smoke del digest aprobaron. El laboratorio `localhost:5183` ahora ejecuta ese digest, healthy; `/`, `/health/live` y `/health/ready` respondieron 200 y la API anónima respondió 401. Se conservaron los volúmenes `iacoc-acceptance-data` y `iacoc-acceptance-keyring`. El smoke fue HTTP, no una sesión Chromium autenticada ni una consulta LIVE a IACP.
- `OCI_PASS=PASS`; `UNIT_PASS=PASS`; `CONTRACT_PASS=PASS`; `MOCK_E2E_PASS=PASS`. `LIVE_GUI_PASS=BLOCKED`, `PHYSICAL_PASS=NOT_TESTED`, `VISUAL_PASS=NOT_APPROVED` y certificación empresarial siguen pendientes; RC13-QA no es candidata certificada para PROD.
