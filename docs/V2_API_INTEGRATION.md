# Integración API V2

El OpenAPI publicado por IACP es la autoridad para la integración técnica. El
runtime IACP del repo hermano publica en el mismo servidor dos superficies
funcionales: infraestructura KVM y catálogo/aprovisionamiento de aplicaciones.
No son dos conexiones Bearer independientes. V2 no conserva CRM ni contratos
comerciales del ControlPlane anterior.

El generador monta ese OpenAPI en modo lectura y produce una vista tipada
técnica. Mientras ControlPlaneV2 termina de retirar metadata histórica del
documento publicado, el límite de IaCoC elimina esos campos antes de generar
tipos; no modifica el repositorio ni el servicio ControlPlaneV2.

El cliente no inventa endpoints upstream. KVM consume `/v1/plans`, `/v1/images`,
`/v1/network-profiles`, `/v1/instances`, `/v1/operations`, `/v1/events`,
`/v1/workers` y `/v1/observability`. Aplicaciones consume
`/v1/applications`, `/v1/service-instances`, `/v1/service-jobs/{id}` y
`/v1/service-workers`, además de las acciones retry, cancel, deliver y delete
publicadas por esa API. Las respuestas conservan status,
normalized_status, códigos, correlation_id, fechas de evidencia y estados
uncertain/stale/unknown. tenant_id, dependencies, worker_liveness y cualquier
capacidad ausente se representan como no publicados o desconocidos; su ausencia
no convierte una conexión sana en caída.

IaCoC mantiene una fuente local por endpoint. Varias fuentes ControlPlaneV2
pueden estar activas al mismo tiempo y cada lectura técnica exige el
`connectionId` explícito de la fuente seleccionada. La activación single-tenant
usa exactamente `{ action: "activate", confirmSingleTenant: true }`, persiste el
alcance confirmado y es idempotente mientras no cambien endpoint, credencial o
contrato detectado.

La pantalla de Connectors muestra una sola confirmación para la fuente
validada. Si ya existe una confirmación pendiente, otro clic en Conectar solo
enfoca esa confirmación; no vuelve a validar ni borra el checkbox.

Workers y la consola de ejecución usan los campos publicados por
`/v1/workers`, `/v1/observability`, `/v1/operations` y `/v1/events`. Los títulos
de la interfaz son etiquetas de presentación de `kind`, `command`, `action` y
`code`; no alteran el estado remoto. Incidents es una vista derivada de fallos
e incertidumbres ya publicados y no un endpoint inventado. Las respuestas del
BFF añaden evidencia (`source`, disponibilidad, cantidad y motivo) de forma
aditiva para que la UI distinga una colección vacía, una capacidad no publicada
y un error upstream.

El aprovisionamiento KVM usa `POST /v1/instances` con environment `lab`,
`plan_id`, `image_id`, `network_profile`, acceso y `start_on_create` de la
API actual. Los planes, imágenes y perfiles se obtienen del catálogo LIVE; no
se codifican identificadores ni se filtran combinaciones en IaCoC. IaCoC envía
una contraseña root efímera generada en memoria, no la persiste ni la devuelve
al navegador, incluye una Idempotency-Key nueva y devuelve el estado que IACP
haya aceptado. Un timeout no crea otra instancia:
la intención existente debe consultarse mediante operaciones antes de decidir
el siguiente paso.

El aprovisionamiento de aplicaciones usa `POST /v1/service-instances` con
application_id, instancia, configuración y secretos transitorios. El BFF
genera una Idempotency-Key nueva, no persiste payloads ni secretos y elimina
de las respuestas los campos sensibles, incluidos api_key. La UI muestra el
catálogo publicado aunque los servicios estén deshabilitados y refleja el
rechazo de IACP. Viewer y Operator observan; solo Administrator puede solicitar
mutaciones desde el servidor IaCoC.

La eliminación exige confirmación administrativa en IaCoC. Si la versión
publicada del OpenAPI devuelve un `operation_id` y `plan_sha256` para un plan
revisado, IaCoC los reenvía; si el contrato vivo acepta el cuerpo vacío, solo
envía la intención confirmada y deja ownership, estado y locks a IACP. IaCoC
nunca inventa un digest, VMID o permiso.
