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
| Aplicaciones | El catálogo se muestra completo. IaCoC admite solicitudes de Nextcloud y n8n cuando el catálogo las habilita para la imagen elegida. Hermes y OpenClaw quedan en consulta, incluso si el catálogo los enumera con `enabled: true`. |
| Trabajos de aplicaciones | El detalle del servicio publica `jobs`. El detalle de cada trabajo publica su historial de eventos. Las acciones manuales conservan autorización, confirmación y los estados que exige IACP. |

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
