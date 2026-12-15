# Matriz de certificación IACoC — 15 de diciembre de 2026

Esta matriz registra el smoke GUI del laboratorio QA, no una certificación física de recursos desechables. El único recurso real inspeccionado en esta campaña es el Hermes existente; se mantuvo en solo lectura. Las automatizaciones GUI no interceptan solicitudes a IACP y no generan capturas, HAR ni traces.

## Identidad del software y backend

| Elemento | Evidencia |
| --- | --- |
| Rama / HEAD fuente | `feat/iacoc-hpanel-visual-rebuild` / `ae8a90a95f98519b9390d4da717e4383a87710da` con cambios locales no comprometidos |
| Imagen del laboratorio | `iacoc-v2:rc9-qa`, linux/amd64, local `sha256:9a2717fc69ecc2a4574998991eb0d4350eaa0181776e14db06871f26dfa50e0e`; no publicada en Registry |
| Lab | `http://localhost:5182`, healthy; `/health/live` y `/health/ready` OK; SQLite y keyring persistieron |
| DEV | Imagen Control Plane observada `f173d7567325027671b26015994641bc28c5b88b`; OpenAPI 1.0.0, 93 rutas, hash `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94` |
| Conexión DEV GUI | `ACTIVA PARCIAL`, entorno `lab`, catálogo visible tras reload |

## GUI LIVE — Hermes existente (solo lectura)

| Producto | Ruta GUI / acción | Endpoint contratado | Método | Contrato / resultado esperado | Resultado observado | Evidencia / clasificación |
| --- | --- | --- | --- | --- | --- | --- |
| Hermes | VPS → Administrar instancia; resolver servicio asociado | `/v1/service-instances` paginado; `/v1/instances/{instance_id}` | GET | Resolver por `instance_id` exacto; no correlacionar por nombre/IP | El servicio asociado abre el mismo workspace contextual | Script Chromium, `LIVE_GUI_PASS` |
| Hermes | Infraestructura | `/v1/instances/{instance_id}`, catálogo de planes/imágenes | GET | Presentar spec/plan publicado y desconocidos como desconocidos | vCPU 4, RAM 8192 MB, disco 200 GB; imagen sigue como identificador `ubuntu-2404`; IP sin evidencia publicada en esta vista | Script Chromium, `LIVE_GUI_PASS`; issue visual `image_id` pendiente de label catalogue y red IPv4 ausente |
| Hermes | Dominios y TLS | `/v1/service-instances/{service_id}/domains`, detalle de servicio `publication` | GET | Asociar por ID de servicio; DNS no prueba TLS ni readiness | Dominio contextual visible; TLS desconocido no aparece como HTTPS listo | Script Chromium, `LIVE_GUI_PASS` |
| Hermes | Acceso SSH; consultar claves | `/v1/instances/{instance_id}/ssh-keys` vía BFF `/api/v2/instances/{id}/maintenance/sshKeys`; discovery vía `/openapi.json` | GET | Mostrar autorización real y conservar restricciones | La KVM apagada ya no deja la sección vacía. IACP devuelve `SERVICE_MANAGEMENT_NOT_GRANTED`; UX explica que la administración del servicio no está concedida y mantiene el código en detalles técnicos | Script Chromium, `LIVE_GUI_PASS`; sin mutación de claves |
| Hermes | Administrar aplicación | `/v1/service-instances/{service_id}/manage/management` | GET | Self-managed sin acciones administradas | Read-only y restricción explicada | Script Chromium, `LIVE_GUI_PASS` |
| Hermes | Entrar desde VPS a la misma app | `/v1/service-instances/{service_id}` y provisioning/job | GET | Mismo contexto de servicio y autenticación efectiva | Entrada contextual coherente; estado actual de backend no cumple el antiguo caso OAuth; OAuth no se prueba ni se inicia | Script Chromium, `LIVE_GUI_PASS` |

Las comprobaciones GUI registran pantallas y estados visibles, pero no capturan response HTTP status/cuerpo; esos campos quedan `NOT_CAPTURED` en este smoke. La documentación de integración identifica los endpoints/schema y la clasificación del contrato, sin atribuir estatus HTTP que no se observaron.

## Otras capacidades

| Capacidad | Estado | Motivo / siguiente paso |
| --- | --- | --- |
| KVM: aprovisionamiento, Monitoring, snapshots, lifecycle y limpieza | `BLOCKED` | Requiere recurso desechable y confirmación de ventana DEV MNG sin interferir con campaña activa. No se creó recurso. |
| Nextcloud, n8n, Hermes nuevo, OpenClaw | `NOT_TESTED` físicamente | Suite local cubre flujos de catálogo/wizard, pero no reemplaza despliegue LIVE GUI. Se necesita ventana y recursos desechables. |
| Docker Manager, Environment Variables, logs de Hermes existente | `NOT_SUPPORTED` en el recurso inspeccionado | Policy `self_managed`, `available=false` / `SERVICE_NOT_MANAGED`; no falsear capability ni acceder al guest. Probar con un managed descartable. |
| OAuth continuation | `NOT_APPLICABLE` en el job inspeccionado | Estado actual es `SERVICE_GUEST_REPLAY_LIMIT` / recovery, no `OAUTH_LOGIN_REQUIRED`; no solicitar un nuevo desafío. Probar OAuth en un agente desechable con proveedor autorizado y consentimiento humano. |
| Firewall y reinstalación | `BACKEND_AVAILABLE` / `CONTRACT_INCOMPLETE`, UI mutation `NOT_SUPPORTED` | Contrato DEV publica rutas, pero faltan schemas de respuesta y semántica de estado/autorización/auditoría/concurrencia suficientes para UX segura. |
| Screenshots comparativas Hostinger/IACoC sobre datos de recurso desechable | `NOT_TESTED` | No se generaron capturas LIVE en este hito; no declarar `VISUAL_PASS`. |

## Validación local

- `./scripts/validate.sh`: `V2_VALIDATION_PASS`; lint, TypeScript, build, workspace y 115 casos Playwright (111 PASS, 4 SKIP).
- `./scripts/validate-persistence.sh`: `V2_PERSISTENCE_PASS`, 42/42.
- `npm run contract:drift` contra el snapshot auditado local: `OPENAPI_DRIFT_CLEAR`; no es por sí mismo validación live drift.
- OCI QA local inspeccionada: `.secrets.txt` ausente; el archivo permanece modo 600, ignorado por `.gitignore` y `.dockerignore`, no rastreado.

## Cierre de campaña

No hubo creación/eliminación de KVM ni aplicaciones, operaciones físicas, cleanup de recursos de campaña, publicación Forgejo/Registry, tag, ni cambio PROD. No declarar RC9 certificada. Próximo gate: confirmar una ventana DEV MNG libre con el equipo de IACP/Claude, ejecutar una KVM desechable desde GUI con concurrencia 1, evidenciar limpieza y luego ampliar aplicaciones.
