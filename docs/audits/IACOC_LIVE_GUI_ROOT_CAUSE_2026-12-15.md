# IACoC LIVE GUI — análisis y correcciones (2026-12-15)

## Continuidad de RC9-QA — recuperación del laboratorio

- La revisión DEV observada al continuar es `controlplane-3481fc9464a6b28ab1724b202e5d06af8b2622bf`; OpenAPI continúa en 93 rutas / 112 operaciones y SHA-256 `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94`. Hay comportamiento publicado posterior al snapshot para GTS/EAB y evidencia de CA, pero no cambia el contrato. El checkout `ade32e0` de Claude no se consideró desplegado. Ver [reconciliación](IACOC_API_RECONCILIATION_2026-12-15.md).
- La conexión `ACTIVA PARCIAL` es un estado explícito de la política local: tras health, catálogo y alcance confirmado, `activateConnection` persiste `active-partial`. La validación también consulta observabilidad opcional. No codifica autorización CRUD y no concede mutación general; cada acción requiere rol/policy y respuesta de IACP.
- Diagnóstico de `localhost:5182`: el host tiene `ip rule` priority 5270 hacia tabla 52 antes de `main`; el lookup de la IP bridge devuelve `tailscale0`, por lo que cambiar únicamente el subnet Docker no corrige la ruta seleccionada. No se tocó Tailscale ni rutas corporativas. Compose quedó con bridge de laboratorio dedicado `172.30.250.0/24`, volúmenes `iacoc-dev-certification_data` y `_keyring` preservados. El acceso publicado sigue fallando en este host.
- Alternativa local aislada: el servicio `iacoc-acceptance` en `http://localhost:5183` usa `network_mode: host`, `HOST=127.0.0.1`, y volúmenes distintos `iacoc-acceptance-data`/`iacoc-acceptance-keyring`. `/health/ready` devuelve `ok`. Esto mantiene loopback y no cambia rutas compartidas. No equivale a login ni a certificación LIVE.
- Los primeros intentos de registro terminaron antes de visitar Connectors. Chromium mostró que el login devolvía HTTP 401 cuando la contraseña y el Bearer llegaban concatenados por stdin. Con separadores explícitos, el navegador completó el registro y la confirmación de alcance. Tras recarga observó conexión activa parcial, ambiente `lab` y catálogo visible. El script ahora verifica el HTTP de login y espera el cambio de ruta del portal.
- La credencial de Secret Service del laboratorio original dejó de coincidir con su usuario tras la sustitución prematura de la entrada del gestor. SQLite y keyring originales se preservaron. La cuenta independiente del perfil de aceptación usa su propia entrada de Secret Service.
- El usuario instruyó no llamar MNG directamente. Todas las acciones funcionales contra la infraestructura deben originarse en IACoC conectado a DEV; PROD permanece fuera. No hubo preflight/confirmación actual del equipo IACP, por lo que no se inició una campaña ni se emitieron mutaciones físicas.

## Revisión efectiva

- Rama local: `feat/iacoc-hpanel-visual-rebuild`; baseline antes de estos cambios `ae8a90a95f98519b9390d4da717e4383a87710da`.
- La empresa no se modificó. El digest empresarial no se pudo comprobar con los mecanismos locales disponibles; no se usa el sitio empresarial como evidencia de la versión actual.
- El laboratorio se recuperó sobre RC8 (`scm.cyberfuel.com/cyberfuel/iacoc@sha256:e4060ee27f83f30c9b8cae22301c493b1a095e95ce89b388f5ceef4954c04fbc`) y se actualizó a una imagen QA local sin publicar. Los volúmenes `iacoc-dev-certification_data` y `iacoc-dev-certification_keyring` permanecen conectados y saludables.
- DEV, leído del host Control Plane al inicio: imagen `scm.cyberfuel.com/cyberfuel/iacp-controlplane:258bda2a9728ce86d19ca2cd99e5a1793a598115`; revalidado al cierre: imagen `scm.cyberfuel.com/cyberfuel/iacp-controlplane:f173d7567325027671b26015994641bc28c5b88b`. OpenAPI sigue igual (93 rutas, hash anotado abajo). Repositorio IACP local está en `ade32e04e686b4fb24a118601cf2f97fbc8533c1` con modificaciones pendientes; no se modificó.
- OpenAPI activo: versión 1.0.0, 93 rutas; SHA-256 `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94`. Incluye firewall y reinstalación KVM añadidos después del snapshot RC8. [Reconciliación y schemas](IACOC_API_RECONCILIATION_2026-12-15.md).
- Conector del laboratorio configurado y comprobado por GUI: endpoint DEV, ambiente `lab`, catálogo visible (4 planes), estado `ACTIVA PARCIAL`. Esto acredita conexión LIVE de alcance parcial, no permiso de mutación para cada recurso.
- Recurso Hermes observado en solo lectura: servicio bloqueado, infraestructura lista, fase `recovery`; el código actual publicado es `SERVICE_GUEST_REPLAY_LIMIT`. El estado previo `OAUTH_LOGIN_REQUIRED` de las capturas ya no corresponde al estado actual. Publicación DNS `published`, TLS `unknown`, URL HTTPS de aplicación ausente. `GET /service-instances/{id}/domains` devolvió lista vacía; el FQDN está en `publication`, que representa una evidencia distinta.

## Causas raíz y tratamiento en IACoC

| Inconsistencia observada | Causa raíz | Corrección IACoC / estado |
| --- | --- | --- |
| Docker Manager en KVM declaraba capacidad no disponible | La vista KVM enviaba `instance_id` a la gestión de una aplicación. IACP respondió `INSTANCE_HAS_APPLICATION`; al existir servicio se debe usar su ID. | Resolución compartida y exacta por `service.instance_id`; la política se consulta en el servicio asociado. Docker aparece solo con autorización/capabilities. Para Hermes actual `self_managed`, la restricción permanece. |
| Applications y Resource Management presentaban contextos diferentes | Applications navegaba con `service_id`; KVM no resolvía servicios asociados fuera de Overview. | Resource Management consulta el inventario paginado, compara exclusivamente `instance_id` y permite elegir explícitamente entre asociaciones múltiples. El enlace de navegación conserva el ID del servicio. |
| OS, vCPU, RAM y disco aparecían como no publicados | La UI leía propiedades top-level que no existen; IACP las publica en `instance.spec` y en el plan. | La página lee `spec` primero y el plan publicado como fallback. No calcula valores ni usa nombres de recursos para correlacionar. |
| IP vacía o inferida desde DNS | No se consultaba `/instances/{id}/network` y DNS se trataba como si probara la IP de KVM. | Se consulta la observación de red. Solo se presenta IPv4 validada con estado `published` y observación remota `observed`; se muestran fuente, estado y fecha. FQDN se presenta separadamente. |
| Dominio oculto al entrar desde VPS | El inventario `/service-instances/{service_id}/domains` está ligado al servicio, no directamente a KVM; la vista KVM no resolvía esa asociación. | Domains & TLS del workspace KVM usa el `service_id` asociado y presenta tanto inventario como `publication.fqdn`, DNS, TLS y URL disponible. FQDN publicado no se considera prueba de TLS ni readiness. |
| SSH Access quedaba sin contenido con la KVM detenida; el mensaje de restricción no aparecía | La consulta de capabilities se habilitaba solo si `instance.status=ready`. El recurso Hermes estaba apagado y la GUI omitía por completo la consulta y componente SSH, aunque el endpoint estuviera publicado. Al habilitar la consulta se confirmó el 403 `SERVICE_MANAGEMENT_NOT_GRANTED` debido a la modalidad `self_managed`. Es una restricción de gestión del servicio, independiente de la capacidad de energía de la KVM. | El descubrimiento de contrato ahora depende de conexión DEV LIVE autorizada, no del estado de ejecución de la instancia. Métricas/snapshots siguen condicionados a KVM disponible; SSH presenta el resultado real de autorización sin habilitar bypass. E2E cubre KVM detenida + endpoint publicado + rechazo y LIVE GUI vuelve a confirmar el estado en Hermes. |
| Configuración y acciones de aplicación diferentes según el punto de entrada | Applications habilitaba acciones con rol local Administrator sin combinarlo con la política de administración de IACP. | La vista Applications ahora requiere `available=true` de `/management` antes de habilitar acciones, dominios, OAuth o cambios. En modalidad self-managed muestra el estado publicado como solo lectura. |
| OAuth de capturas frente al estado actual | El job actual está bloqueado por `SERVICE_GUEST_REPLAY_LIMIT`, no por `OAUTH_LOGIN_REQUIRED`; el endpoint device-login está condicionado por IACP a un job de instalación bloqueado precisamente por OAuth. | Se añadió continuación OAuth basada en OpenAPI/device-login, restringida a Hermes/OpenClaw, job/servicio exactos, estado `blocked/OAUTH_LOGIN_REQUIRED`, sesión Admin y permiso vigente. En el Hermes existente no aparece ni se solicita desafío. Tras `authorized`, el administrador confirma el retry oficial de ese job. |
| Registros Docker, variables y logs | `/management` informa `mode=self_managed`, `available=false`, `SERVICE_NOT_MANAGED`; no existe autorización efectiva para operaciones de invitado. | No se falsean capabilities ni se accede al guest. Application Settings ofrece evidencia publicada y explica la restricción; acciones protegidas quedan ocultas o bloqueadas por policy. |
| Login GUI en contenedor QA | El BFF valida `Origin` contra `PUBLIC_ORIGIN=http://localhost:5182`; el hostname interno Docker devolvió HTTP 403 `ORIGIN_REJECTED`. | El runbook y scripts GUI usan red host y `http://localhost:5182`; se conserva la validación estricta. El login se repitió correctamente.

## Pantalla → acción → API

| Pantalla / acción | Endpoint BFF → IACP | Resultado / permiso esperado |
| --- | --- | --- |
| VPS → asociar aplicación | `GET /api/v2/service-instances?limit&offset` → `GET /v1/service-instances` | Todas las páginas; unión exacta `instance_id`. Sin unión por dominio, IP o nombre. |
| Infrastructure | `GET /api/v2/instances/{id}` → `GET /v1/instances/{instance_id}`; planes e imágenes publicados | OS/plan/spec con procedencia. |
| IP observada | `GET /api/v2/instances/{id}/network` → `GET /v1/instances/{instance_id}/network` | Presentar solo observación válida; no reemplazar con DNS. |
| Application Settings / policy | `GET /api/v2/service-instances/{id}` y `/manage/management`; provisioning | Lecturas autorizadas; acción solo si policy permite. |
| Domains & TLS contextual | `GET /api/v2/service-instances/{id}/domains` y detalle `publication` | El inventario vacío no elimina la evidencia separada de publication. TLS unknown se mantiene desconocido. |
| SSH Access | `GET /api/v2/instances/{id}/ssh-keys` | IACP decide; denial explicada sin bypass. Mutación reservada a administrador/autorización y confirmación. |
| OAuth, solo si IACP reporta el estado previsto | BFF `POST /api/v2/api-explorer/read` con operationId publicado de `GET /v1/service-jobs/{job_id}/device-login`; luego `POST /api/v2/service-jobs/{job_id}/retry` | No-store para desafío temporal; no se registra código. Retry requiere estado `authorized`, confirmación, administración concedida e idempotencia del BFF/IACP. |

## Clasificación actual de Hermes

| Capacidad | Estado |
| --- | --- |
| KVM y servicio por ID publicado | `LIVE_GUI_PASS` de lectura en Chromium; asociación y navegación contextual coherentes. |
| Infraestructura plan/spec y red observada | `LIVE_GUI_PASS` de lectura; recursos publicados por spec/plan y sin inferencia desde DNS. |
| Monitoring/snapshots/KVM SSH endpoint | `BACKEND_AVAILABLE`; permiso por acción y recurso no se infiere del catálogo. |
| Docker, variables, logs y cambios de aplicación | `LIVE_GUI_BLOCKED` por `SERVICE_NOT_MANAGED` en este servicio. Restricción legítima vigente. |
| Domains custom inventory | `BACKEND_AVAILABLE`, inventario actual vacío; `publication.fqdn` DNS published, TLS unknown. |
| OAuth device-login | Contrato disponible pero `NOT_APPLICABLE` al job actual (`SERVICE_GUEST_REPLAY_LIMIT`). |
| Bootstrap/readiness funcional | `FAIL` para estado de aplicación actual (`blocked/recovery`); backend no publica URL HTTPS ni salud funcional utilizable. No se corrige desde IACoC. |
| Lectura GUI Hermes: Domains/TLS, SSH y Application Settings | `LIVE_GUI_PASS`; TLS desconocido no se presenta como listo, denegación SSH explicada, self-managed de solo lectura. |
| Conexión DEV/persistencia | `LIVE_GUI_PASS`; estado `ACTIVA PARCIAL`, ambiente `lab`, catálogo visible tras reload.
| Campaña física de KVM/aplicaciones | `BLOCKED`; no hay canal para confirmar con Claude una ventana MNG libre. No se crearon recursos.

## Seguridad de credenciales

`.secrets.txt` tiene permisos locales restringidos y está excluido de Git y del contexto OCI; no está rastreado en Git ni incluido en la imagen RC8 revisada. Dos valores de credenciales aparecieron en la salida de una llamada de herramientas por un error de lectura posicional. No se reproducen ni se usan en Portainer. El usuario autorizó continuar usando el Bearer DEV actual durante esta campaña y rotarlo después; rotar el Bearer DEV y el token de Portainer en sus sistemas oficiales al cierre. No se guardaron valores en evidencia, pruebas ni documentación. La conexión se registró por GUI, no mediante SQLite.

## Validación y límites

- `./scripts/validate.sh` en Docker: PASS; 42 BFF, 17 web, 7 API-client y 8 contracts; Playwright 111 aprobados y 4 skips explícitos; build incluido. Lint mantiene una advertencia Fast Refresh preexistente en `resource-management/evidence.tsx`; Vite advierte bundle principal >500 KB.
- `./scripts/validate-persistence.sh`: PASS, 42/42.
- `npm run contract:drift` contra snapshot DEV fechado: `OPENAPI_DRIFT_CLEAR`. Un intento de refresh remoto respondió 502; la siguiente lectura HTTPS obtuvo el snapshot actual de 93 rutas y regeneró el cliente.
- Smoke Chromium LIVE GUI en el laboratorio QA: login, asociación, infraestructura publicada, dominio/TLS, restricción SSH y settings self-managed: PASS. Conector persistente y catálogo tras reload: PASS.
- Sin certificación física de aprovisionamiento, métricas, snapshots, lifecycle, mutación SSH, limpieza o productos; sin capturas de recursos desechables. No se publica como candidata certificada.
- No hay publicación Forgejo/OCI ni actualización empresarial; la imagen QA solo existe localmente.
