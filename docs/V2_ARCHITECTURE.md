# Arquitectura V2

Usamos una SPA React en apps/web, un BFF Fastify en apps/bff y paquetes
compartidos para contratos, cliente API, configuración y UI. La SPA nunca
recibe Bearer ni credenciales remotas.

TanStack Router mantiene un shell persistente. TanStack Query administra una
consulta por recurso y conexión; un cambio de endpoint, ambiente, estado de
alcance o versión de credencial reinicia el caché remoto de esa fuente. Una
respuesta upstream 401 oculta todas sus lecturas retenidas hasta que cambie la
configuración de la conexión. Login y logout limpian el caché de sesión. Las
consultas lentas no bloquean rutas. SQLite local conserva usuarios, sesiones, conexiones,
asignaciones de conectores, preferencias y auditoría. Las credenciales IACP se cifran con AES-GCM usando un
keyring externo; solo el BFF descifra en memoria durante la validación.

Los adaptadores upstream consumen únicamente paths presentes en el OpenAPI real
de IACP. El BFF decide sesión, RBAC, CSRF, origen, allowlist, DNS, TLS, límites
y correlación antes de llamar al servidor remoto. El módulo técnico recibe una
fuente seleccionada de forma explícita y no confunde el tenant local con el
alcance remoto.

Overview agrega todas las fuentes activas sin elegir una como sustituto de las
demás. Instances, Provisioning, Applications, Operations y Events tienen consultas de
TanStack Query separadas por conexión; una fuente lenta no bloquea la
navegación ni permite que una respuesta antigua sobrescriba otra selección.

Users & Access persiste los tres roles (`Lector`, `Operador` y
`Administrador`) y sus permisos por conector. `Lector` y `Operador` observan las
fuentes asignadas; únicamente `Administrador` solicita mutaciones. El BFF filtra
fuentes y bloquea lecturas o mutaciones no asignadas aunque la UI sea
manipulada; IACP conserva la decisión final sobre cada recurso. Settings
persiste tema, escala tipográfica, densidad de tablas y movimiento reducido por
identidad, sin permitir editar variables de Docker ni configuración empresarial
arbitraria.

API Explorer obtiene el OpenAPI conectado mediante una ruta BFF `no-store` y
ejecuta únicamente lecturas GET allowlisted con permiso de lectura. El BFF
redacta ejemplos y valores por defecto del contrato. Las mutaciones siguen en
sus módulos, y el permiso de operación bloquea conectores PROD en el servidor
antes de abrir una solicitud upstream.

Workers consulta `/v1/workers` cuando el contrato lo publica y, si una fuente
no lo expone, puede mostrar únicamente `worker_id` observado en operaciones
reales como historial. En ese caso heartbeat, liveness y cola permanecen
`Desconocido`; nunca derivamos workers vivos. Operations, Events e Incidents
mantienen títulos prácticos como presentación de campos publicados, muestran
evidencia compacta cuando faltan capacidades y no sustituyen ausencia por
fixtures. Incidents se construye solo de operaciones y eventos publicados con
estado `failed`, `uncertain` o `stale`.

Provisioning envía intenciones técnicas directamente al BFF. El BFF genera el
secreto de acceso efímero en memoria, agrega la clave de idempotencia y no
guarda credenciales remotas en SQLite. La eliminación exige la evidencia
`operation_id` y `plan_sha256` que publica IACP; IaCoC nunca inventa una prueba
de autorización.

Applications comparte el mismo connectionId y Bearer del Control Plane, pero
consume por separado el catálogo, las instalaciones, los trabajos y los
workers publicados por la API de servicios. Sus lecturas se actualizan de forma
periódica; las mutaciones exigen sesión, CSRF y Administrator y se auditan en
SQLite.

El catálogo de servicios se descubre desde `/v1/provisioning-catalog`; las
opciones y campos de la UI provienen de los metadatos publicados y se filtran
por el schema de creación vigente. El formulario retiene la clave de
idempotencia pendiente sin guardar secretos y muestra payload/cURL con valores
sensibles redactados. Cada consulta permanece separada por `connectionId` y
versión de credencial.

La etiqueta DEV/PROD se deriva del tipo de conexión local y permanece visible
en el selector de fuentes. La API actual observada expone `lab`; IaCoC no
permite seleccionar otros ambientes para mutaciones mientras no estén
publicados y soportados. El snapshot de DEV no acredita compatibilidad de PROD.
CRM Simulator restringe la selección a conexiones `controlplane-v2`, y la
política BFF rechaza mutaciones de cualquier conexión etiquetada
`controlplane`, aunque la solicitud omita la UI.

La reconciliación DNS de instancia exige Administrator, CSRF y permiso del
recurso, además de confirmación visual. No se envía idempotency key cuando el
OpenAPI de esa operación no la publica.

Test Campaigns se consume mediante rutas BFF explícitas, validadas contra el
OpenAPI y protegidas por la misma política de origen, TLS, DNS y tamaño del
cliente upstream. El BFF persiste únicamente `connection_id`, `run_id`, actor,
estado de envío local y marcas de tiempo en SQLite; no guarda el payload de
casos. El estado remoto siempre se obtiene de la consulta individual de IACP.
Crear campañas, enviar heartbeat y finalizar requieren Administrator, CSRF,
permiso de operación y conexión DEV. La instancia KVM opcionalmente incluye el
header `X-IACP-Test-Campaign`; el servidor permite asociarlo solo a un run_id
aceptado o confirmado en ese conector.
