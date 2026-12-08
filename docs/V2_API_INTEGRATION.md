# Integración API V2

IaCoC mantiene un conector por origen, cada uno con su propio Bearer cifrado,
alcance confirmado y permisos locales. Una conexión puede exponer KVM y
aplicaciones a la vez. El 22 de noviembre de 2026 se comprobó que
`iac.cyberfuel.com` y `dev-iac.cyberfuel.com` publican el mismo OpenAPI
1.0.0 de 31 rutas. La igualdad del contrato no significa que los dos orígenes
tengan el mismo inventario, configuración o disponibilidad.

`packages/api-client/src/generated-openapi.ts` se genera desde ese documento.
Para actualizarlo, descarga de ambos orígenes `/openapi.json`, compara sus
rutas y esquemas, monta una copia en Docker y ejecuta
`IACP_OPENAPI_PATH=/ruta/montada/openapi.json npm run generate:api`.
La allowlist del BFF especifica método y ruta para las operaciones que utiliza.

| Uso | Fuente publicada |
| --- | --- |
| Validar conexión | Health y lectura autenticada del catálogo de planes. Observabilidad aporta alcance cuando lo publica. |
| Aprovisionar KVM | Planes, imágenes y perfiles de red de la fuente. La solicitud estándar usa `POST /v1/instances` con `environment: lab` e idempotencia. |
| Observar KVM | Inventario y detalle. El detalle consulta energía y red por separado. Una asignación IP no acredita conectividad. |
| Operar KVM | Encender, apagar, reiniciar y eliminar mediante sus rutas dedicadas. El borrado exige confirmación local y el contrato vigente no define cuerpo upstream. Las eliminaciones inciertas se investigan mediante su operación original. |
| Auditar | Operaciones y eventos independientes y paginados. El detalle correlaciona eventos con `operation_id`. |
| Workers | Lista publicada y telemetría opcional de observabilidad. Los registros históricos no acreditan un worker activo. |
| Aplicaciones | El BFF admite Nextcloud, n8n, Hermes y OpenClaw si el catálogo publica la imagen. Para los agentes exige además que la fuente publique el proveedor y modo de autenticación solicitados. El formulario existente conserva su alcance visual. |
| Trabajos de aplicaciones | El detalle del servicio publica `jobs`. El detalle de cada trabajo publica su historial de eventos. Las acciones manuales conservan autorización, confirmación y los estados que exige IACP. |
| Seguimiento y conexiones de agentes | El cliente ofrece `serviceProvisioning`, `reauthenticateAgent` y `configureAgentConnections`. El seguimiento requiere sesión y acceso a la conexión. Los cambios requieren además autorización de administrador, origen autorizado y CSRF. Se conservan las decisiones y estados del agente publicados por IACP. |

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

El OpenAPI generado para la ampliación se tomó de DEV en la revisión
`642688ce520d15e9cbc974d451e1d850bd6e1b95`. El BFF valida publicación
automática, personalizada y BYOD, los campos de bootstrap, y las
credenciales correspondientes al modo y los canales solicitados. Los
secretos se envían a IACP dentro de la solicitud autorizada. IaCoC no
guarda su valor en auditoría y elimina de la respuesta los campos secretos
y las copias textuales de las credenciales que recibió. La validación de
propiedad DNS, las capacidades de cada receta y la ejecución siguen en IACP.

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
confirmación. Las concesiones de dominio aún no tienen interfaz.
