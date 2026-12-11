# Seguridad V2

La autenticación local usa Argon2id y sesiones SQLite. No creamos usuarios ni
contraseñas predeterminados; el primer Administrador se crea mediante el
bootstrap por stdin. RBAC se aplica en el BFF: `Lector` y `Operador` pueden
leer solo los conectores e instancias asignadas. Únicamente `Administrador`
solicita mutaciones y administra usuarios, conectores, asignaciones y el tenant
completo. IACP conserva la autorización final de cada recurso remoto.

El alta de conexiones IACP cifra cada Bearer con AES-GCM y un keyring
externo a SQLite/Git. El AAD incluye el identificador de conexión y la versión
de credencial. Nunca devolvemos cifrados o Bearer al navegador. Las mutaciones
exigen sesión, Origin permitido, CSRF y auditoría.

El BFF tampoco permite pasar una conexión a LIVE sin `last_validation_at` como
evidencia de validación exitosa; la confirmación single-tenant no sustituye esa
validación.

LIVE no exige que la API seleccionada publique `tenant_id`: cuando su contrato
publica un alcance single-tenant sin tenant, la confirmación administrativa
explícita es la evidencia de asociación. `tenant_id`, dependencias y heartbeat
ausentes se conservan como `null`, `not-published` o `unknown`.

La línea V2 usa un keyring externo nuevo, separado del keyring y del volumen de
SQLite de V1. Al rotarlo se conserva el AAD
`iacoc-v2:connection:<id>:credential:<version>` y no se sobrescribe el archivo
anterior durante la migración. El contenedor de producción solo monta el
archivo V2 en lectura.

El cliente remoto aplica allowlist de origen/IP, comprobación DNS, TLS,
timeouts, límite de cuerpo y redirects rechazados. No hay proxy arbitrario,
retries automáticos ni fallback de fixtures en LIVE.
El sanitizador remoto elimina `device_code`, tokens, credenciales y claves; los
valores `default` y `example` de OpenAPI no se envían al navegador. El código
de usuario requerido por device authorization solo vive en la respuesta
transitoria de la vista, nunca en localStorage, URL o auditoría.

El BFF bloquea las acciones mutativas de conexiones etiquetadas `controlplane`
(PROD) con `PROD_MUTATIONS_DISABLED`, incluidas las llamadas que omitan la UI.
En la SPA, el caché remoto se reinicia cuando cambia el endpoint, ambiente,
estado de alcance o versión de credencial de una conexión. Un 401 upstream
oculta las lecturas retenidas de esa fuente y pausa su polling hasta cambiar la
configuración; Login y logout limpian el estado asociado a la sesión.

Los test campaigns persisten únicamente `connection_id`, `run_id`, identidad
local, estado de envío local y fechas; el payload de casos no se guarda. Las
mutaciones de campaña exigen Administrator, CSRF, permiso de operación y una
conexión DEV. Heartbeat y finish no se reintentan automáticamente. El header
`X-IACP-Test-Campaign` solo se reenvía al crear una KVM cuando el run_id quedó
aceptado o confirmado desde la misma conexión.
