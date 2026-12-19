# RC26 · cruce entre certificación IACP e integración IACoC

## Revisión y fuentes

- DEV responde con 107 rutas y 129 operaciones. El SHA-256 del OpenAPI descargado el 18-12-2026 es `90b3a86b65a4ecf4c2eda35561b32e1e992ca40c94189cfbb77296f200ceced3`, idéntico al snapshot RC26 `2b0b6e7`. `/health/live` solo publica `status=alive`; no se afirma una revisión de código a partir de ese endpoint.
- La rama IACP `feat/plataforma-integral-dev` está en `f4c13d7`. Desde el snapshot/runtime `2b0b6e7`, el diff son siete archivos de documentación y herramientas de certificación (357 inserciones, 4 eliminaciones); no añade rutas ni schemas. Las últimas ramas revisadas son `main` `6cf0abd`, `develop` `2af0294`, `feat/plataforma-agentes-comercial` `ef057b6`, `feat/plataforma-agentes-comercial-completion` `93be948` y `feat/consola-dominios-dev` `e476a61`.
- El último trabajo describe diseño de coexistencia de varias aplicaciones por VPS, reconciliación de timeout y pruebas OAuth. Son diseños/escenarios de rama. IACP documenta una aplicación de catálogo viva por KVM; el soporte a **varios proyectos Compose** por recurso es una capacidad distinta y sí está publicado.

## Qué certificó el Control Plane

La campaña `20261218125640` informa 102/102 comprobaciones PASS en n8n, Nextcloud, Hermes y OpenClaw. La tabla de certificación enumera administración managed después de la entrega, lectura y edición por lote del entorno, revelación autorizada y redacción, sustitución/revelación de secretos, reinicio/verificación, dos proyectos Compose concurrentes con creación/edición/eliminación, baja de variables y login SSH externo con la contraseña de alta. La corrida previa `20261218123542` también tenía 102/102, pero no verificó SSH; se toma la posterior con el escenario SSH corregido como evidencia del backend.

Esto no demuestra que IACoC haya emitido esas mutaciones. Son evidencias de IACP y su worker, no de Chromium contra la GUI del consumidor.

| Capacidad | Contrato DEV | Cliente API / BFF / GUI IACoC | Evidencia de consumidor RC26 | Brecha restante |
|---|---|---|---|---|
| Administración del propietario después de entrega | `GET /management`, environment y operaciones específicas por servicio | Cliente, BFF y workspace de servicio consumen policy/capabilities; la navegación refleja disponibilidad efectiva | Lecturas previas por Chromium observaron Managed y `available=true` en los cuatro productos | No hubo recurso después del cleanup para repetir las lecturas en este corte |
| Variables declaradas | `GET/PATCH …/{service_id}/environment`, `POST …/validate`; `expected_revision` controla concurrencia | Environment panel presenta valores no sensibles y valores protegidos enmascarados; BFF valida permiso, contrato y revisiones | Lectura GUI previa: 1 variable (1 sensible) en Hermes/n8n/Nextcloud y 2 (1 sensible) en OpenClaw; evidencia sin valores | No se ejecutó un cambio desde la GUI ni se verificó persistencia del consumidor |
| Revelación y sustitución autorizada de secretos | `GET …/environment/{name}/reveal`; `PATCH …/environment`; scope explícito `environment-secret-reveal` | Acción de revelar individual bajo sesión de Administrador/CSRF; el secreto permanece efímero y `no-store`; `PATCH` no registra el valor | Adaptador y pruebas locales; la GUI LIVE no reveló secretos ni realizó sustituciones | Verificación mutativa LIVE desde IACoC pendiente |
| Varios proyectos Docker | `/docker/projects`, `/validate`, `/{name}`, `/{name}/environment`, `/docker/operations` | API client, BFF y Docker Manager exponen inventario por servicio/VPS, editor Compose y operaciones contextualizadas | Lectura GUI previa devolvió `available=true`, cero proyectos personalizados tras cleanup | La creación/edición/eliminación física 102/102 es de IACP; no hay mutación desde el portal |
| Compose observado y borrador | `GET …/docker/projects/{name}` devuelve configuración observada; `PUT` requiere revisión publicada y seguimiento | El workspace separa observado/aplicado/borrador y usa editor visual/YAML compartido | E2E con interceptación local; sin recurso de campaña para abrir Compose activo en Chromium | Lectura y escritura LIVE desde IACoC pendientes |
| Registros | Lecturas de logs por los endpoints de Docker publicados y scope `logs` | El visor integrado consume el origen seleccionado y normaliza JSON/texto sin HTML; detalles de operación quedan secundarios | Regresiones locales; no se obtuvo logs LIVE en RC26 porque el inventario de servicios estaba vacío tras limpieza | Los 102 checks citados no enumeran lectura de logs; no se atribuye a esa campaña |
| SSH | Información publicada, claves SSH y acceso root son contratos distintos | Secciones de acceso/llaves y cambio de contraseña usan endpoints específicos; no se solicita clave privada | IACP comprobó login SSH externo con la contraseña de alta; E2E local del consumidor aprobado | Alta/revocación de clave y conexión presentada por IACoC no se certificaron contra una KVM de campaña |
| Formulario por producto | `ui_schema`, schemas de aplicación, campos de secretos y modos de proveedor publicados en catálogo | Wizard comparte renderizador de campos; distingue acceso VPS, credenciales web y credenciales de proveedor; OAuth/BYOK/modelos dependen del catálogo | Playwright Chromium cubre Hermes, OpenClaw, n8n y Nextcloud con respuestas interceptadas y comprueba payload/redacción | Es `MOCK_E2E_PASS`, no alta LIVE ni prueba de acceso con credenciales de campaña |
| Recibo de credenciales web | `POST …/credentials` sigue con respuesta OpenAPI sin schema | API client, BFF y `ServiceDeliveryAction` limitan nombres por el catálogo, exigen recibo y no persisten valores | Pruebas locales del componente; no recorrido LIVE | `CONTRACT_INTEGRATED` parcial: falta schema tipado de respuesta, alcance/recuperación e idempotencia formal verificable en OpenAPI |
| Instalar/eliminar app en KVM existente | `POST /v1/instances/{id}/applications`, vista de impacto y eliminación independiente | Wizard contextual, preview, confirmación, seguimiento y refresco de inventario conectados al BFF/API client | Tests del consumidor; sin mutaciones GUI LIVE | IACP campaña `20261218145138` certificó backend, conserva KVM/IP al eliminar; consumer LIVE pendiente |
| Consola/reconstrucción/contraseña root | Sesiones de consola, reinstall/impact y cambio root publicados | Cliente, BFF y superficies GUI están implementados con ticket de consola en memoria del BFF, CSRF, policy y seguimiento | Pruebas locales; sin conexión LIVE de consumidor en este corte | Certificación IACP en campañas separadas no sustituye el recorrido Chromium IACoC |
| Dominios y TLS | Publicación y observaciones TLS, CA piloto según contrato | Módulo Domains & TLS presenta estado publicado, evidencia y restricciones | Contrato integrado; sin mutación TLS en RC26 | Falta revisar evidencia LIVE con un servicio activo de campaña |

## Estado de calidad del consumidor

- `./scripts/validate.sh`: PASS. Lint, TypeScript, build, 59 pruebas BFF, 68 Web, 12 API client, 14 contracts y 125/125 Playwright en los viewports configurados.
- `./scripts/validate-persistence.sh`: PASS, 59 pruebas BFF.
- Los escenarios Chromium del wizard prueban los cuatro productos, campos publicados, OAuth/BYOK, filtrado de modelos, dominios, redacción y payload. Las llamadas API están interceptadas por Playwright: cuentan como `MOCK_E2E_PASS`, no `LIVE_GUI_READ_PASS` ni `LIVE_GUI_MUTATION_PASS`.
- La matriz completa está en [`IACP_OPERATION_MATRIX.md`](IACP_OPERATION_MATRIX.md), generada desde el OpenAPI efectivo y [`IACP_OPERATION_COVERAGE.json`](IACP_OPERATION_COVERAGE.json). Integración en código, LIVE GUI y físico son estados separados.

## Lectura autenticada de formularios LIVE DEV (RC26)

Chromium entró al laboratorio IACoC, seleccionó el conector IACP DEV en la GUI y recorrió el catálogo LIVE sin enviar acciones de aprovisionamiento. El catálogo devolvió KVM, Nextcloud, n8n, Hermes y OpenClaw. Para los cuatro productos solicitados, la etapa basada en schema publicada se renderizó correctamente: campos de identidad/interfaz/canales para Hermes y OpenClaw; correo/nombre/apellido/contraseña inicial para n8n; usuario administrador/contraseña inicial para Nextcloud. Las capturas están en [`evidence/rc26/live-wizard`](../evidence/rc26/live-wizard/README.md).

El navegador no emitió solicitudes mutativas después del login local. No se eligió BYOK con una clave real, no se completó OAuth, no se descubrieron modelos mediante credenciales reales y no se desplegó una aplicación. La consulta de modelos y el payload completo continúan cubiertos por `MOCK_E2E_PASS`, no por evidencia LIVE. El inventario DEV estaba vacío tras cleanup y no fue posible certificar acceso posterior/Compose/variables/logs/persistencia desde un recurso activo. No se reclama `LIVE_GUI_MUTATION_PASS` ni `PHYSICAL_PASS` para IACoC.

## Dependencias concretas para IACP

1. Tipar en OpenAPI la respuesta de `POST /v1/service-instances/{service_id}/credentials`, definir la semántica de recibo de una sola consulta/recuperación e idempotencia y publicar la política de expiración sin exponer secretos en listados.
2. Mantener publicada una señal suficiente para distinguir declaración de variables y configuración efectiva del proceso; el endpoint actual de environment representa la configuración administrada, no todo el entorno del contenedor.
3. Documentar en OpenAPI la evidencia estructurada de revisión Compose aplicada y reconciliación después de timeout; un resultado de operación no sustituye una observación efectiva.
4. No habilitar coexistencia de varias aplicaciones de catálogo por KVM hasta que el diseño de proxy compartido sea implementación, contrato y runtime DEV.
5. Definir en OpenAPI el contrato de actualización/recuperación de OAuth y el progreso de provisioning si se quiere mostrar una fase más fina que los estados actuales.

No se modificó IACP. No hubo aprovisionamientos ni mutaciones LIVE desde IACoC en RC26.
