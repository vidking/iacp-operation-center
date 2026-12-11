# Integración API V2

## Contrato DEV y detección de drift

La auditoría inicial del 10 de diciembre de 2026 capturó el OpenAPI completo
desde la imagen DEV `24decfb130750b7733272ead3d8659a5ee104220` y generó los
tipos del cliente desde ese archivo. El recheck del 11 de diciembre encontró
la imagen `5791722a3f84c13aa2c1787ce76a798ce1687040`, TLS público válido y el
mismo contrato semántico (61 paths, 68 operaciones, 69 schemas). El snapshot
está en
`docs/audits/IACP_DEV_OPENAPI_2026-12-10.json`; no representa por sí mismo una
prueba de que una ruta autenticada responda en el runtime.

El comando `npm run contract:drift` compara el snapshot vigente con un archivo
OpenAPI candidato y reporta rutas, métodos, schemas y metadatos agregados,
retirados o modificados. Para validar una copia montada en Docker:

```sh
docker compose -f deploy/v2/docker-compose.yml --profile test run --rm \
  -e IACP_OPENAPI_PATH=/workspace/openapi.json runner npm run contract:drift
```

Para consultar el documento público, el comando usa HTTPS con validación TLS,
sin credenciales ni redirecciones:

```sh
docker compose -f deploy/v2/docker-compose.yml --profile test run --rm \
  -e IACP_OPENAPI_URL=https://dev-iac.cyberfuel.com/openapi.json runner npm run contract:drift
```

Si detecta cambios, revisa el diff semántico, actualiza el snapshot mediante
`npm run generate:api` desde un archivo montado en Docker y ajusta la matriz de
reconciliación. El comando no guarda tokens ni realiza llamadas autenticadas.

IaCoC mantiene una conexión por origen, cada una con su propio Bearer cifrado,
alcance confirmado y permisos locales. Una conexión puede exponer KVM y
aplicaciones a la vez. La auditoría actual leyó DEV únicamente: no se ha
verificado que PROD publique el mismo contrato, inventario o disponibilidad.
La UI conserva credenciales, consultas y operaciones separadas por conexión.

`packages/api-client/src/generated-openapi.ts` se genera desde el snapshot DEV.
Monta el OpenAPI candidato en el contenedor y ejecuta
`IACP_OPENAPI_PATH=/workspace/openapi.json npm run generate:api`. La allowlist
del BFF especifica método y ruta para cada operación que utiliza. No hagas
llamadas mutativas a PROD desde este proceso.

| Uso | Fuente publicada |
| --- | --- |
| Validar conexión | Health y lectura autenticada del catálogo de planes. Observabilidad aporta alcance cuando lo publica. |
| Aprovisionar KVM | Planes, imágenes, compatibilidad publicada, autorización y perfiles de red de la fuente. IACoC oculta planes/imágenes deshabilitados y filtra imágenes por `compatible_plans`. La solicitud estándar usa `POST /v1/instances` con `environment: lab` e idempotencia. |
| Test Campaigns | `POST /v1/test-campaigns`, consulta individual, heartbeat y cierre están conectados desde Operations. El run_id y el estado de envío se persisten localmente; la creación de una KVM puede enviar `X-IACP-Test-Campaign` tras aceptación. La lista local no se presenta como colección remota completa. |
| Observar KVM | Inventario y detalle. El detalle consulta energía y red por separado. Una asignación IP no acredita conectividad. |
| Operar KVM | Encender, apagar, reiniciar y eliminar mediante sus rutas dedicadas. El borrado exige confirmación local y el contrato vigente no define cuerpo upstream. Las eliminaciones inciertas se investigan mediante su operación original. |
| Reconciliar DNS KVM | Administrator solicita `POST /v1/instances/{instance_id}/dns/reconcile` desde el detalle después de confirmar el recurso. BFF aplica CSRF, conexión y permiso de recurso. El OpenAPI no declara `Idempotency-Key`, por lo que no se envía ni se reintenta automáticamente. |
| Auditar | Operaciones y eventos independientes y paginados. El detalle correlaciona eventos con `operation_id`. |
| Workers | Lista publicada y telemetría opcional de observabilidad. Los registros históricos no acreditan un worker activo. |
| Aplicaciones | El BFF obtiene el catálogo desde `/v1/provisioning-catalog`; la UI filtra productos, planes, imágenes, redes, modos, proveedores y campos desde el catálogo publicado. El contrato de creación vigente enumera Nextcloud, n8n, Hermes y OpenClaw. |
| Trabajos de aplicaciones | El detalle del servicio publica `jobs`. El detalle de cada trabajo publica su historial de eventos. Las acciones manuales conservan autorización, confirmación y los estados que exige IACP. |
| Seguimiento y conexiones de agentes | El cliente ofrece `serviceProvisioning`, `reauthenticateAgent` y `configureAgentConnections`. El seguimiento requiere sesión y acceso a la conexión. Los cambios requieren además autorización de administrador, origen autorizado y CSRF. Se conservan las decisiones y estados del agente publicados por IACP. |

## API Explorer y CRM Simulator

API Explorer consulta `GET /openapi.json` del conector seleccionado a través
del BFF, sin guardar el documento en caché persistente. El BFF quita valores de
`default`, `example`, `examples` y `const`, además de campos sensibles, antes
de devolver el contrato. La ejecución se limita a `GET`, a las rutas
allowlisted por el adaptador upstream y a parámetros declarados en el OpenAPI.
La llamada desde el navegador pasa por sesión, CSRF y permiso de lectura del
conector; el Bearer no se expone. Las mutaciones se inspeccionan en el contrato
y deben usar su módulo dedicado.

CRM Simulator (`/app/crm-simulator`) reutiliza el catálogo live, el formulario
de servicios, la vista previa de payload/cURL redactada y la idempotencia de
Applications. Su selector solo incluye conexiones `controlplane-v2` (DEV); el
BFF rechaza cualquier solicitud mutativa dirigida a `controlplane` (PROD) con
`PROD_MUTATIONS_DISABLED`, incluso si se intenta saltar la UI. Es una
herramienta técnica de laboratorio: IACP decide admisión y capacidad, y no se
añaden `tenant_id`, órdenes, suscripciones ni facturación comerciales. El
estado de las solicitudes se consulta según la evidencia publicada por
Operations y el inventario de servicios. El Simulator no representa todos los
casos comerciales ni ofrece una interfaz genérica para mutaciones del OpenAPI.

El módulo Test Campaigns exige Administrator, CSRF, conexión no productiva y
registro previo local para heartbeat/cierre. Las acciones mutativas no tienen
reintentos automáticos; si falla la creación, el run_id queda con evidencia
local incierta y puede consultarse antes de tomar otra decisión. El payload de
campaña no contiene secretos. Las pruebas BFF y Playwright usan fixtures y no
certifican los handlers remotos.

El TLS público del DEV se verificó correctamente el 11 de diciembre. Aún no se
enviaron solicitudes autenticadas ni se crearon instancias porque no estaba
disponible un Bearer autorizado de laboratorio. No se usaron credenciales
personales.

Para ejecutar scripts Playwright desde `runner` contra el stack aislado en la
red Compose, configura `IACOC_PUBLIC_ORIGIN=http://web:5174`; así el BFF acepta
el origen real del navegador. El uso normal desde el host conserva
`http://localhost:5174`.

Para la red, ambas fuentes publican una lectura separada en
`GET /v1/instances/{instance_id}/network`. `observed_ipv4` contiene únicamente
direcciones confirmadas por Guest Agent; cuando existe una reserva estática,
`network_allocation.address` se muestra solo con estado `allocated`. El BFF
normaliza ambos campos a `ip_addresses` sin convertir el CIDR configurado ni una
IP histórica en conectividad actual. No existe una bifurcación de red legacy.

Producción y desarrollo son APIs independientes: cada una conserva su endpoint,
credencial y estado, y el adaptador no se bifurca por entorno. El
aprovisionamiento KVM envía las credenciales indicadas (contraseña root o llaves
SSH); no se persisten ni se devuelven al navegador. Antes de eliminar, el BFF
exige que IACP publique la instancia como apagada.

Administrador accede a todo el tenant. Operador y Lector solo ven instancias,
operaciones, eventos, incidentes, workers y servicios de recursos asignados; las
mutaciones de aplicaciones y dominios siguen reservadas a Administrador.

El OpenAPI generado corresponde al snapshot auditado inicialmente desde la
imagen DEV `24decfb130750b7733272ead3d8659a5ee104220`; el runtime revalidado
`5791722a3f84c13aa2c1787ce76a798ce1687040` publica el mismo contrato semántico
(61 paths, 68 operaciones, 69 schemas). El BFF valida los campos del contrato de creación de servicios y
sanitiza valores sensibles del catálogo. Los secretos solo se envían a IACP en
la solicitud autorizada; IaCoC no guarda sus valores en auditoría y elimina de
las respuestas las copias que recibió. La validación DNS, las capacidades de
cada receta y la ejecución siguen en IACP.

Los endpoints de registro de credenciales, diagnóstico que pueda iniciar
recursos y planificación de bajo nivel quedan fuera de la interfaz actual.
El reclamo de credenciales de un servicio usa el canal autorizado de IACP.
IaCoC conserva únicamente el indicador booleano de disponibilidad y muestra
la entrega cuando el cliente ya reclamó las credenciales.

La vista Incidents deriva señales recientes de operaciones y eventos paginados.
Para ampliar la investigación se usa el historial y la correlación por
operación. El estado original, el normalizado y las fechas publicadas se
mantienen separados. Las métricas son opcionales y el OC no estima heartbeat,
profundidad, capacidad, cupos ni disponibilidad del sistema invitado.

## Recuperación futura

Un flujo de recuperación puede empezar con el identificador de operación, sus
eventos, el estado físico publicado y la acción que admite la API. La
reconciliación KVM del contrato actual puede encender una VM detenida, por lo
que requiere un flujo explícito de autorización y verificación antes de
incorporarse. Las reparaciones de host, migraciones y scripts de matrices
requieren contratos dedicados de diagnóstico, admisión y auditoría en IACP
antes de ofrecerse en el OC.

## Dominios de servicios existentes

El BFF expone bajo `/api/v2` la disponibilidad de subdominios y, por servicio,
el listado, alta, verificaciones, retiro y concesiones de dominio. Requiere
sesión y acceso a la conexión; las mutaciones exigen además origen permitido,
CSRF, rol administrador y permiso de operación, y se registran en auditoría.
El retiro y la revocación piden `confirm: true`.

El código de emparejamiento solo aparece en la respuesta `no-store` que crea la
concesión: no se incluye en listados ni en auditoría. El consentimiento del
propietario dentro del invitado sigue siendo obligatorio. Esta superficie está
probada con una fuente IACP simulada; falta su certificación contra dominios
reales.

La interfaz web usa estas rutas desde Applications: la disponibilidad de
subdominio en la propia página y, en el detalle de cada instancia de servicio,
el listado, el alta de dominio externo, los registros DNS publicados, las
verificaciones, la renovación del reto y el retiro. Solo el rol Administrador ve
las acciones; el retiro, la renovación y la verificación como principal piden
confirmación. La concesión/handoff del propietario tiene adaptador BFF, pero
todavía no cuenta con interfaz completa del consentimiento. La administración
posterior de conexiones de agente también sigue parcial.
