# Changelog V2

## 2.0.0-rc43-qa (2026-12-23)

- «Reinstalar SO» es una tarjeta aparte bajo el selector de sistema operativo, como en hPanel.
- Dominios se lista en una tabla con buscador, como en hPanel.
- Cambio de tema con selector claro/oscuro y apertura en círculo, como en hPanel.
- Corregidos los enlaces del menú que podían quedar apagados (animación de entrada retirada).
- «Usuarios»: la organización aparece rellena al entrar directamente y el botón usa el estilo actual.
- Los rechazos de Compose se explican en español.
- Cambio del nombre de host del VPS desde «Ajustes» (IACP `f9083f2`); «Resumen» muestra el real.
- Historial de revisiones ordenado y sin jerga interna.
- «Dominios y TLS» muestra solo la dirección, si está lista, HTTPS y vigencia del certificado.
- Retirados «Dominios», «Administrador de DNS», la vinculación de dominios externos y «Mi dominio»: todavía no hay registrador ni zonas.
- En Docker, la aplicación que aún se instala aparece como un proyecto con su entorno dentro.
- Retiradas las listas de capacidades internas del panel del agente y los códigos internos en avisos.
- La tarjeta de la aplicación ya no se repite en cada pestaña; «Dirección IP» omite redes internas y repetidas.
- Las claves SSH de la plataforma no se muestran ni se pueden retirar.
- Hermes y OpenClaw pueden instalarse sin proveedor de IA («Lo haré después», IACP `cb37e07`).
- Docker en un VPS apagado u ocupado explica el motivo publicado por IACP en lugar de un mensaje genérico.
- Un agente sin proveedor puede conectarlo después; una instalación detenida se reintenta desde «Resumen».
- Las acciones de agente solo aparecen en agentes; los botones de la aplicación están en español.
- El enlace temporal de OpenClaw vuelve a funcionar (IACP repite la clave de idempotencia) y admite la URL opaca de IACP `e1698f3`, que entra sin pedir la contraseña web.
- Pruebas: cobertura contractual de todas las operaciones ofrecidas y aislamiento entre clientes de una misma conexión.

## 2.0.0-rc42-qa (2026-12-23)

- El Administrador de Docker vuelve a estar disponible en un VPS sin aplicación, como en hPanel: la respuesta del BFF omitía la modalidad y la interfaz lo daba por no disponible.

## 2.0.0-rc41-qa (2026-12-23)

- Los contenedores de proyectos propios se muestran sin el prefijo interno (`qaweb-web-1`).
- LIVE con RC40: entrega y credenciales de n8n, proyecto Compose (crear, cambiar imagen, historial y restaurar), «Últimas acciones», eliminar la aplicación y eliminar el VPS.

## 2.0.0-rc40-qa (2026-12-23)

- «Últimas acciones» de un VPS muestra las solicitudes registradas del servidor (`/v1/audit/requests`): snapshots, cortafuegos, reinstalación, energía y eliminación. Un 202 aparece como «Aceptada».
- «Reiniciar» se pinta completo como botón principal en el Resumen.
- LIVE con RC39 en DEV `849f408`: snapshot (crear, restaurar, borrar), cortafuegos (activar, añadir y quitar regla, desactivar), reinstalación y eliminación.

## 2.0.0-rc39-qa (2026-12-23)

- Firewall usa «cortafuegos» como hPanel y el aviso de disponibilidad deja de montarse sobre la tarjeta siguiente.

## 2.0.0-rc38-qa (2026-12-23)

- Resumen del VPS con la disposición de hPanel: tarjeta de la aplicación con «Administrador de Docker» y «Abrir app», tarjeta del servidor con acceso SSH, dirección IP y restablecer contraseña, seis métricas con minigráfica de las últimas 24 horas, accesos a claves SSH, firewall y snapshots, y detalles del VPS y del plan.
- Las métricas, reglas y snapshots mostrados son los que publica el contrato; lo ausente aparece como «Sin datos» o «Administrar».

## 2.0.0-rc37-qa (2026-12-23)

- Detalle de proyecto Docker rehecho según hPanel: tarjetas compactas, editor visual por filas, encabezado y editor YAML, registros en texto plano (filtros en «Opciones de registros») y Entorno plegado.
- Proyectos administrados con nombre legible (`n8n-4b6f`) y contenedores sin prefijo interno.
- El límite del proxy de IACP ya no rompe la vista: se respeta `Retry-After` y se comparten lecturas simultáneas.

## 2.0.0-rc36-qa (2026-12-23)

Hallazgos de la primera campaña LIVE sobre una KVM kvm-4 y de la comparación con hPanel.

- **Corrige dos regresiones de contrato con IACP `607bc22`:** instalar una aplicación en un VPS existente y reinstalar quedaban bloqueados. Una prueba nueva compara todas las huellas contra el último contrato auditado.
- **Aislamiento:** el historial de métricas de un VMID reutilizado ya no llega al navegador; se filtra por la creación de la KVM.
- El catálogo de un VPS instala en ese VPS, no abre la creación de otro.
- Resumen como hPanel: tarjetas enlazadas, memoria en %, estado en etiqueta y usuario SSH.
- Firewall con estado vacío, contraseña root en una fila, buscador de sistema operativo y asistente sin textos en inglés.
- Un límite momentáneo de consultas ya no se presenta como recurso no disponible.

## 2.0.0-rc35-qa (2026-12-23)

- **Corrige una regresión de RC34 frente a DEV:** validar, crear y actualizar proyectos Docker quedaba bloqueado como contrato incompatible al cambiar `DockerProjectRequest` en IACP `607bc22`. Se aceptan la huella nueva y la anterior.
- Dominios y TLS por proyecto Docker: listar, añadir, publicar, comprobar y retirar.
- Importar un proyecto desde URL o GitHub.
- Consola de emergencia gráfica (`recovery`) con noVNC, desde «Modo de emergencia». La compilación pasa a ES2022.
- Ajustes de VPS como lista con divisores y campo para añadir dominio.
- Prueba de latencia separada y en serie dentro de la validación.
- `scripts/release.sh` y `scripts/deploy-stack.py`: entrega por digest con escaneo, comprobación de salud y vuelta atrás.

## 2.0.0-rc34-qa (2026-12-23)

- Administrador de Docker según hPanel: tabla ordenable de proyectos, tarjetas de contenedor, editor con Implementar y Cancelar, y «+ Contenedor». Las variables de entorno están dentro del proyecto.
- Catálogo de Docker con las aplicaciones reales. Retirada la sección Credenciales de Docker, sin contrato.
- Reconstruidos: Uso del servidor, Snapshots, Sistema operativo, Últimas acciones y Claves SSH. Resumen sin bloque técnico.
- Menú completo de hPanel. Modo de emergencia, scripts, credenciales de Docker, licencias, escáner de malware, eventos anti-DDoS, PTR y los cinco ajustes del VPS se muestran sin operación en el contrato: al pulsarlos avisan que no están disponibles y no hacen nada. Decisión del propietario; el contrato se ampliará aparte.
- Administrador de DNS dentro del VPS, menú lateral con texto fuera del servidor, Inicio con pestañas e inventarios en tabla ordenable.
- «Instalar Docker» aparece cuando el servidor no tiene proyectos ni contenedores.

## 2.0.0-rc33-qa

- Retirados: sección Infraestructura, tarjetas de conexión SSH y «Acceso al invitado», bloque de IA en Docker, capacidades y esquema en Configuración, fases e identificadores de operación.
- Reconstruidos: Claves SSH, centro de cada aplicación, progreso de instalación y Variables y secretos.
- Mensaje claro cuando falta elegir el servicio asociado; errores de Compose en español.

## 2.0.0-rc32-qa (2026-12-23)

- Corregido: «Cambiar contraseña root» quedaba deshabilitado contra IACP `482c7ef`, que solo cambió descripciones. Las huellas de mantenimiento fijan ahora la forma y la seguridad de cada operación.
- Corregido en tema claro: el menú de perfil mostraba texto blanco sobre blanco, y varios estados no alcanzaban contraste AA.
- Corregido: menú de energía translúcido, desbordamiento en móvil en Usuarios y Configuración, y estilos de RC31 que se escribieron en una hoja que no se importaba.
- Usuarios y Configuración en español, sin el panel técnico. Sin «Administración del recurso» en el menú. Respaldos automáticos se informan como no disponibles.
- Listas con «Reintentar»; un recurso sin estado muestra «Desconocida». Aviso de propagación DNS antes de verificar un dominio.
- Nueva auditoría visual automática: todas las rutas, cuatro tamaños, claro y oscuro, desplegables incluidos.

## 2026-12-22 · RC31 · portal solo hPanel, consola web y aislamiento por tenant

- **Cambio incompatible:** se retiran Administración avanzada, Operations, Events, Workers, Incidents, CRM Simulator, Test Campaigns y la vista previa de la solicitud. Sustituye el alcance de CRM Simulator de 0.6.0 por decisión del propietario.
- Listas de VPS, aplicaciones y agentes al estilo hPanel. Nombres canónicos `srv<VMID>`, `KVM n` y nombre de producto; los nombres internos no se muestran.
- Consola web a pantalla completa en `/app/console/{instance_id}`, con conexión automática desde todos los accesos y terminal por contenedor desde Docker.
- Conexiones y administradores ligados a su tenant; las campañas solo las lee un Administrador. Migración: columna `connections.owner_tenant`.
- Comparación de una revisión de Compose con la vigente antes de restaurarla. Sin 403 de `/power` tras eliminar un VPS.

## 2026-12-22 · RC30 QA · paridad con hPanel, credenciales recuperables y Compose

- Entregas compatibles con el IACP vigente y credenciales consultables de nuevo después de entregar.
- Contraseña root recuperable, Gateway Token y enlace temporal de OpenClaw, terminal con proxy WebSocket.
- Edición de Compose desde la definición registrada, historial de revisiones y reversión.
- Composición, tipografía DM Sans, paleta clara y oscura y transiciones tomadas de la referencia hPanel.
- Imagen QA linux/amd64 `scm.cyberfuel.com/cyberfuel/iacoc@sha256:ff6cce1fe688f92e4ee473603440ea631934cd16adf9eff2080d3cfd9709369c`, tag `2.0.0-rc30-qa-72cd50f`. No certificada comercialmente.

## 2026-12-22 · RC29 QA · acceso al producto y auditoría de certificación

- La terminal del VPS consulta el permiso efectivo del servicio antes de intentar conectar. El BFF limita el ticket a su sesión de origen.
- El recibo inicial está en el resumen y en Configuración. El token del Gateway de OpenClaw se identifica por separado de la contraseña web.
- Variables y secretos distingue el origen declarado y la disponibilidad del valor, permite copiar, mostrar y generar durante la edición, y separa las credenciales nativas del lote de variables generales.
- El catálogo contextual explica el requisito que impide seleccionar un producto. El informe de la [auditoría comercial](certification/PRODUCT_CERTIFICATION_MATRIX.md) conserva las brechas LIVE y los nuevos criterios de aceptación.
- Imagen QA linux/amd64 `scm.cyberfuel.com/cyberfuel/iacoc@sha256:570eb1cb8e8cba523ae07a1796c8ac76323a49f5a68770b70db7c875a6dba4e9`, tag `2.0.0-rc29-qa-0149a3f`. [Evidencia Chromium QA](evidence/rc29/README.md) y [rollback a RC28](V2_DEPLOYMENT_ROLLBACK.md#rc29-qa--acceso-y-credenciales).

## 2026-12-22 · RC28 QA · sustitución contextual y recuperación

- Seguimiento persistente de retirada de aplicación desde el catálogo del VPS; comprueba identidad, disponibilidad, inventario e IP antes de continuar al wizard.
- Instalación de la nueva aplicación en el VPS existente, confirmación de su identidad por servicio y acceso según evidencia publicada.
- Recuperación de aprovisionamiento según la proyección pública de IACP, con seguimiento de reintentos y estados DNS/TLS.
- Control de frecuencia por conexión y Retry-After HTTP 429; las mutaciones requieren una nueva acción explícita.
- [Reconciliación DEV](integration/RC28_DEV_RECONCILIATION.md).
- Publicación QA: `2.0.0-rc28-qa-c4afe38`, `scm.cyberfuel.com/cyberfuel/iacoc@sha256:f2ea9ef2e6b769b5f2d3ba29e88d6b25c897ac41de47cf4c5e3aa9730c4af38e`. Chromium en el laboratorio confirmó acceso al catálogo y lecturas LIVE. No hubo mutaciones: el preflight más reciente encontró ocho jobs activos.

## 2026-12-22 · RC27 QA · catálogo contextual, validación y seguridad

- Catálogo de software dentro del VPS con búsqueda, selección contextual y acceso al ciclo de vida independiente de aplicaciones.
- Validación compartida de restricciones publicadas entre wizard y reconstrucción, incluso para credenciales opcionales.
- Contexto de servicio descarta registros eliminados y mantiene la identidad de publicación por aplicación de DEV 959b149.
- Actualizaciones compatibles de dependencias: 14 alertas npm a 5; auditoría de producción de 1 a 0.
- Alcance de protección: snapshots y firewall invitado mediante IACP, backups externos diferidos.
- Validación final en Docker: 155 pruebas de workspace, 125/125 Playwright, 59/59 persistencia, lint sin warnings y drift DEV sin cambios.
- OCI final linux/amd64 `scm.cyberfuel.com/cyberfuel/iacoc@sha256:bbd2ccd7b2eb15b0298b85d3bfb86a8bad8d044f7a46c1d3a6330a21f9ce7f0a`, tag `2.0.0-rc27-qa-63c3ed3`.
- [Reconciliación DEV y auditoría de dependencias](integration/RC27_DEV_RECONCILIATION.md) y [evidencia Chromium](evidence/rc27/README.md).

## 2026-12-18 · RC26 QA · operaciones del propietario y configuración guiada por catálogo

- Comparte acciones compactas de energía, terminal y eliminación en resumen VPS, aplicaciones e inventario; la eliminación explica que el contrato DEV actual incluye la KVM y sus servicios asociados.
- Reutiliza el renderizador publicado por IACP para configurar aplicaciones nuevas, instalaciones contextuales y reinstalaciones. Distingue el acceso SSH del VPS, las credenciales de la aplicación y las credenciales del proveedor IA; los valores secretos del wizard son efímeros y se quitan del borrador al enviar.
- Registra la lectura Chromium autenticada de los schemas LIVE DEV para Hermes, OpenClaw, n8n y Nextcloud. No hubo altas ni escrituras al API; los recorridos con interceptación siguen identificados como mock.
- DEV permanece en 107 rutas y 129 operaciones. No se atribuye revisión de código a `/health/live`, que solo devuelve `alive`. La respuesta de recibo de credenciales continúa sin schema suficiente en OpenAPI.
- Validación funcional del commit RC26: `./scripts/validate.sh` PASS (125/125 Playwright); `./scripts/validate-persistence.sh` PASS (59/59); drift OpenAPI PASS. Sin campaña mutativa del consumidor y sin `PHYSICAL_PASS` de IACoC.
- OCI linux/amd64 publicada por digest: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:37a1fa55839b5eb2063d1c1e41930605dde29d47b6499f6c74f1defc364e6ed5`. Rollback a RC25: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:72f2ad4ab009b35ffacae83c014c195a4f0a8144d2b68a9f131bbcd5094784ef`.
- Detalle de evidencias y límites: [RC26 live-wizard](evidence/rc26/live-wizard/README.md) y [cruce con campañas IACP](integration/RC26_IACP_CERTIFICATION_CROSSWALK.md).

## 2026-12-18 · RC25 QA · secretos con scope y lecturas de administración

- Integra el contrato publicado de revelación individual de secretos con control de scope, sesión, rol Administrator, CSRF y fingerprint; el valor no se persiste ni se registra y vuelve a enmascararse al vencer su ventana temporal.
- Mantiene visibles las secciones concedidas por capabilities cuando la policy está temporalmente no disponible, deshabilitando acciones con la causa de estado en lugar de ocultar navegación autorizada.
- Diferencia variables declaradas, pendientes, observadas y aplicadas; una respuesta aceptada o revisión inicial cero no se presenta como reconciliación física.
- Distingue inventario Docker vacío de indisponibilidad y anota resultados de consultas de forma que no se confundan con cambios aplicados.
- DEV sigue en `ac55c300dfba9cce484099a6604a1c31d2ea74c8`, 97 rutas/116 operaciones. La integración del recibo seguro de credenciales, terminal y eventos de progreso sigue pendiente de contratos efectivos.
- Validación: `./scripts/validate.sh` PASS (134 pruebas workspace, 124/124 Playwright); `./scripts/validate-persistence.sh` PASS (53/53); OpenAPI drift PASS. Chromium autenticado al laboratorio confirmó conector DEV y total real de inventario cero después de la limpieza. Mutaciones GUI LIVE no ejecutadas por falta de la confirmación de admisión para ventana mutativa; los recursos de campaña ya no están disponibles para repetir Docker/variables/logs.
- OCI linux/amd64 publicada y verificada por digest. `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:72f2ad4ab009b35ffacae83c014c195a4f0a8144d2b68a9f131bbcd5094784ef`. Rollback a RC24: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:7d9483e8e58663203d9b5b407b380673105321f83b53a41e8a8707cbd933eee5`.

## 2026-12-18 · RC24 QA · administración del propietario y cobertura DEV

- Adopta el valor predeterminado de administración del propietario publicado por IACP. Llegar a la revisión del wizard exige una acción independiente para enviar el alta.
- Incorpora la descarga de la CA pública del piloto para servicios por IP, con validación X.509 y huella SHA-256. El Explorer ejecuta la consulta DEV del catálogo de esquemas y reserva la CA PEM para el workspace TLS.
- Incorpora lectura, revocación y verificación del resultado de concesiones DNS en el dominio correspondiente. Las operaciones DNS y del invitado conservan sus propias comprobaciones.
- Conecta las ofertas de dominio y las acciones delegables del propietario a sus contratos respectivos. Los códigos de emparejamiento se muestran una sola vez en la GUI, permanecen en memoria de la vista y no se recuperan desde inventarios.
- Integra la entrega del servicio solo en el estado publicado `awaiting_customer` con `credentials_available=false`. La interfaz distingue aceptación HTTP de entrega completada; la verificación sigue leyendo el estado de IACP.
- Añade una matriz por operación OpenAPI y un listado generado de tareas de integración. Los resultados físicos de IACP se registran por separado de la verificación de IACoC.
- La recuperación de credenciales permanece pendiente: el contrato DEV publica una respuesta vacía para una operación que devuelve secretos y no define una interfaz segura de recibo y custodia. La matriz por operación mantiene este endpoint como la única tarea de integración pendiente.
- La rama IACP `feat/plataforma-integral-dev` llegó a `fed64e2` con informes de certificación únicamente; el runtime y OpenAPI siguen en `1e853de`. `devops/features` (`4c5f447`) contiene trabajo de OAuth/recetas aún no desplegado, sin endpoints nuevos efectivos.
- Los informes físicos de IACP certifican el flujo Managed/entorno para n8n y parcialmente para Nextcloud/Hermes/OpenClaw; OpenClaw tuvo un `GUEST_OPERATION_TIMEOUT` intermitente de 600 s y el Docker Compose personalizado no fue parte de esa campaña. Son resultados del orquestador, no una certificación GUI de IACoC.
- Calidad: `./scripts/validate.sh` PASS (124/124 Playwright), `./scripts/validate-persistence.sh` PASS (52/52 BFF), OpenAPI drift DEV PASS. OCI linux/amd64 publicada y descargada por digest. El smoke de Chromium del laboratorio fue anónimo; los flujos nuevos aún no tienen `LIVE_GUI_READ_PASS` ni certificación física desde IACoC.
- Tag `2.0.0-rc24-owner-admin-qa-941ea32`; `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:7d9483e8e58663203d9b5b407b380673105321f83b53a41e8a8707cbd933eee5`. Rollback a RC23: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:9e3e4d3403f6b87f8baaaaff49f55e571936a46162584df7c395b1f238eb31a1`.

## 2026-12-17 · RC22 QA: domain evidence and guarded reinstall

- Adds a contextual Domains/TLS evidence panel that separates DNS publication,
  observed TLS, HTTPS readiness, certificate expiry/fingerprint/probes, and
  the scheduled ACME issuer. IACP remains authoritative for the effective CA
  and failover policy, which DEV does not currently publish.
- Integrates the published instance reinstall contract through the BFF and API
  client with exact-name confirmation, administrator authorization, CSRF,
  idempotency, public-key-only access credentials, and typed async operation
  status. Operation completion is not presented as proof of observed host
  state.
- Adds light/dark Chromium fixture captures for the active overview, Docker,
  Compose visual/YAML, environment, logs, Domains/TLS, and reinstall routes.
  These are QA fixtures and do not claim visual approval or LIVE certification.
- Reconciles source branches, schemas, permissions, behavior, DEV OpenAPI,
  `/docs`, and catalog. DEV remains at runtime `ff05206` with 96 routes and 115
  operations; `npm run contract:drift` reports `OPENAPI_DRIFT_CLEAR`.
- `./scripts/validate.sh`: PASS, including 123/123 Playwright scenarios.
  `./scripts/validate-persistence.sh`: PASS, 47/47. Published OCI
  `linux/amd64` by digest; pull, labels, and an isolated digest smoke passed.
- No LIVE mutations were sent because the required idle-window confirmation
  was not received. The local lab remains on RC21 for the user's manual update.
  Portainer, PROD, Tailscale, and the Control Plane repository were not changed.

## 2026-12-11 · unblock provisioning for confirmed partial LIVE scopes

- Fixes the Provisioning Studio readiness gate for a validated DEV connection
  in `active-partial` state. IACP may not publish `tenant_id` or dependency
  evidence; provisioning is permitted when the connection is active, LIVE and
  its single remote scope has been explicitly confirmed by an Administrator.
- Keeps the DEV-only and administrator checks. The BFF and IACP continue to
  authorize every actual request; this does not bypass backend policy.
- Adds a Chromium E2E regression for the exact `active-partial`, unpublished
  tenant case and captures the resulting UI state using local fixtures.
- Reproduces the incorrect LIVE warning in the authenticated published GUI
  without sending mutations. The diagnosis and exact source are recorded in
  `docs/audits/IACOC_LIVE_GUI_DIAGNOSIS_2026-12-11.md`.
- `./scripts/validate.sh`: PASS; 90 Playwright E2E tests plus lint, type checks,
  unit tests and build. Persistence validation: PASS, 38 tests. Contract drift:
  PASS against the checked-in DEV snapshot.
- Real DEV provisioning and lifecycle remain `NOT TESTED`; the new E2E response
  is a local fixture, and no IACP resource was created.
- OCI `linux/amd64` published as
  `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.3-d9fd2ec138805ef5d819e91a967adf814b330eed`.
  Index digest: `sha256:0b823b1b39de1321c3581cd96baedae11a6c95516bea8c6c2e5858002293284f`;
  AMD64 manifest: `sha256:cc361c2ffb030f7e41ff644f157bd1d8564a188bef82670108f10b524bc939b0`.
  Authenticated pull and isolated smoke passed; the exact `IACOC_IMAGE` is in
  `docs/V2_DEPLOYMENT_ROLLBACK.md`.
- Portainer and `iacoc.cyberfuel.com` have not been redeployed. The Stack is
  unchanged; the user will update it manually.

## 2026-12-11 · Cloud Marketplace and unified Provisioning Studio

- Replaces the separate KVM and application creation forms with one lazy-loaded
  React/TypeScript wizard shared by Provisioning, Marketplace, CRM Simulator and
  the Applications/Agents entry points.
- Adds catalog-driven product categories/cards, compatible plan and Golden
  Image selectors, application-schema fields, agent OAuth/BYOK choices,
  publication modes, a live summary and a redacted technical request preview.
- Adds validated KVM `Idempotency-Key` forwarding, plus per-connection history
  for up to 20 non-secret operation/resource tracking records and resume after
  reload.
- Operation and service status polling stops on terminal evidence, backs off
  after read errors and forwards cancellation signals to the API client.
- Adds local SVG/PNG product marks with attribution and Playwright screenshots
  for desktop, tablet, mobile, dark/light themes and fixture-only workflows.
- Adds focused tests for nested catalog conditions and secret redaction. Local
  fixture screenshots and E2E flows are not live DEV certification.

### Validation

- `./scripts/validate.sh`: PASS; Prettier, ESLint, TypeScript, 64 unit tests,
  production build and 89 Playwright E2E tests.
- `./scripts/validate-persistence.sh`: PASS; 38 BFF tests in 8 files.
- `npm run contract:drift`: PASS against the checked-in DEV OpenAPI audit
  snapshot (same SHA-256).
- Enterprise Portainer Compose parse with placeholder values: PASS. No Stack
  was changed; parsing does not verify the Portainer runtime or proxy.
- Playwright provisioning suite: PASS; 4 tests cover Marketplace, KVM plan and
  image selection, KVM request redaction and resume, applications, agents,
  domains and CRM modes. Captures are local fixtures, not DEV certification.
- Build: PASS. The lazy wizard chunk is 114.87 KB minified; the app entry chunk
  remains 1,005.18 KB and keeps Vite's 500 KB warning. Zod emits two removable
  annotation warnings in the validation build. The production OCI build emits
  a 62.62 KB wizard chunk and 687.49 KB app entry chunk; the entry still exceeds
  the 500 KB warning threshold and remains performance debt.
- Physical provisioning and lifecycle against DEV: `NOT TESTED`; no test
  resource was created. PROD received no mutation.
- OCI `linux/amd64` tag
  `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.2-6d668aec3075267359366a0e80f3251d7eab869d`
  published and verified. Index digest:
  `sha256:126dd0b9bbb53b24d65dbdfe84ae1ed0f55acc34b456132785c15f29b584f637`;
  platform manifest: `sha256:8b017b8a2d67cd36c6235a7df5f458a2b2a6496de155d7d103636aa3e1f8d8db`.
  Authenticated digest pull and isolated image smoke: PASS (readiness,
  liveness and `/` all HTTP 200). Manual Portainer value and rollback are in
  `docs/V2_DEPLOYMENT_ROLLBACK.md`.
- Portainer Stack and `iacoc.cyberfuel.com`: not modified; the user will perform
  the manual redeploy.

## 2026-12-11 · candidata reconciliada y validada en Docker

- Sincroniza el adaptador con los 68 métodos del OpenAPI DEV auditado y añade
  `contract:drift` para detectar cambios en rutas, schemas y metadatos.
- Integra catálogo dinámico, provisión de aplicaciones, agentes, dominios,
  API Explorer de solo lectura, CRM Simulator DEV y seguimiento de operaciones.
- Añade Test Campaigns: creación, lectura, heartbeat, cierre, control de rol,
  aislamiento por conexión y asociación opcional de KVM tras aceptación.
- Conserva DEV/PROD aislados; el BFF rechaza mutaciones a PROD. No persiste
  tokens de IACP en el navegador ni incluye credenciales en el payload de cURL.
- Completa matriz de 68 operaciones: 48 `IMPLEMENTED`, 10 `PARTIAL`, 2
  `MISSING` y 8 `BLOCKED`, con evidencia y brechas por operación en
  `docs/audits/IACOC_API_RECONCILIATION_2026-12-10.json`.
- El runtime DEV revalidado ejecuta imagen
  `5791722a3f84c13aa2c1787ce76a798ce1687040`; el OpenAPI público responde con
  TLS válido y coincide con el snapshot. No se hicieron llamadas autenticadas
  ni mutaciones porque falta el Bearer autorizado de laboratorio.

### Validación

- `./scripts/validate.sh`: PASS; Prettier, ESLint, TypeScript, 60 pruebas
  unitarias, build y 87 pruebas Playwright.
- `./scripts/validate-persistence.sh`: PASS; 38 pruebas BFF en 8 archivos.
- Runtime efímero de Compose: PASS para `/health/live` (HTTP 200) y `/login`
  (HTTP 200) desde la red interna Docker; se retiraron los contenedores al
  terminar.
- `contract:drift`: PASS contra el snapshot cuyo SHA-256 coincide con el
  OpenAPI público revalidado.
- Compose local y manifiesto empresarial con valores placeholder: PASS en
  parseo; el parseo no valida el host ni el runtime Portainer.
- `git diff --check`: PASS. Las pruebas E2E usan fixtures y no certifican
  operaciones remotas.
- Build web: PASS con chunk principal de 1,041.49 kB y dos advertencias de
  Rollup al quitar anotaciones `@__PURE__` de Zod; queda deuda de rendimiento.
- Revisión gráfica nativa con CUA: NOT TESTED; el host de ejecución no expone
  X11 ni Wayland. Las pruebas Playwright sí abrieron las vistas en Chromium
  automatizado, pero no se registran como una sesión GUI interactiva.
- Pruebas físicas de provisioning/lifecycle: NOT TESTED; no se crearon recursos.
- OCI publicada para `linux/amd64` con el commit funcional
  `28bf4cd` y `VCS_REF=a8cad4f699cc5ee33679d3eea2aa92ded117a43e`; digest e
  instrucciones manuales están en `docs/V2_DEPLOYMENT_ROLLBACK.md`.
- Stack Portainer: no modificada; el usuario hará el redeploy manual.

Las lecturas remotas y la certificación física siguen bloqueadas hasta registrar
por el flujo autorizado una credencial Bearer de laboratorio. La aplicación
arranca con LIVE deshabilitado y no presenta métricas sintéticas.
