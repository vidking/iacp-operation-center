## Entrega QA RC12 · Descubrimiento de modelos de agentes

Commit `c0546ec5eccd53ad354049fbeff4b0f18d05afd5` y tag `2.0.0-rc.12-qa-c0546ec` en `feat/iacoc-hpanel-visual-rebuild`.

| Gate | Resultado |
| --- | --- |
| `UNIT_PASS` / lint / TypeScript | PASS; 80 pruebas de workspace: BFF 45, Web 20, API client 7, Contracts 8. |
| `CONTRACT_PASS` | PASS; drift limpio contra OpenAPI DEV de 93 rutas/112 operaciones, SHA `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94`. La ruta de discovery sigue sin schema de respuesta declarado. |
| `MOCK_E2E_PASS` | PASS; 115/115 escenarios Playwright. Los casos de proveedor/modelo son fixtures y no se cuentan como LIVE. |
| `OCI_PASS` | PASS; índice `sha256:ea4cb7414f459688ac89a2e35db4ed5acb6b86c88807d6e1524484234c22603d`; manifiesto linux/amd64 `sha256:c2ce60dd4112fe967fb5429a281f5855cffa12449aac4eed892f2112672c8cc1`. Pull autenticado, etiquetas y smoke por digest: health/readiness 200, ruta sin sesión 401. |
| `OCI_GUI_SMOKE` | PASS; Chromium 1440×900 cargó la GUI del digest publicado en el laboratorio sin sesión. No verifica navegación autenticada. |
| `LIVE_GUI_PASS` para listar modelos de proveedor | BLOCKED; falta una API key de proveedor autorizada. La Bearer de integración no se reutilizó. |
| `LIVE_GUI_READ_PASS` / `LIVE_GUI_MUTATION_PASS` / `PHYSICAL_PASS` / `CLEANUP_PASS` | No aprobados en esta iteración. |
| `VISUAL_PASS` | No declarado. Evidencia comparativa local disponible, pero el selector aún carece de logos y revisión autenticada con datos reales. |

La ruta de IACP consumida es `POST /v1/agent-providers/models`; el BFF protege y limita la llamada, no almacena resultados ni secretos, y el wizard exige respuesta verificada para habilitar BYOK. La implementación y brechas de contrato están en [Descubrimiento dinámico de modelos](../integration/AI_PROVIDER_MODEL_DISCOVERY.md) y [brechas hPanel](../integration/HPANEL_API_GAP_ANALYSIS.md).

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:ea4cb7414f459688ac89a2e35db4ed5acb6b86c88807d6e1524484234c22603d
```

El laboratorio `http://localhost:5183` se actualizó a ese digest preservando SQLite y keyring (`iacoc-acceptance-data`, `iacoc-acceptance-keyring`). Rollback OCI a RC11: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:efd25f4daec7a799d27e05a237d81ee111763281b6ac0dc9f5b8d3d1ec7c2ee4`. La Stack empresarial de Portainer no se modificó.

`./scripts/validate.sh` quedó incompleto porque el build del runner se atascó en `npm ci`. Lint, TypeScript, unit, build y Playwright se completaron en el runner Docker ya provisionado; `./scripts/validate-persistence.sh` terminó 45/45.

## Entrega QA RC11 · Firewall del invitado

Commit `24fd4595b3181584b8d8d12ca0663eceac4e4d74` en `feat/iacoc-hpanel-visual-rebuild`. La candidata añade la sección Security contextual para el firewall del sistema operativo invitado, gobernada por el contrato publicado en DEV. No modifica el Control Plane ni habilita firewall de hipervisor.

| Gate | Resultado |
| --- | --- |
| `UNIT_PASS` / lint / TypeScript | PASS; 78 pruebas de workspace: BFF 43, Web 20, API client 7, Contracts 8. |
| `CONTRACT_PASS` | PASS; 93 paths, 112 operaciones; SHA `0c5540a080b1b3caad8d4bb1a9f9030b2f70297168957e3cd30c51c18d578f94`, sin deriva. |
| `MOCK_E2E_PASS` | PASS; 115/115 escenarios Chromium y 3 pruebas UI específicas de firewall, sin skips. |
| `OCI_PASS` | PASS; linux/amd64, pull por digest, health/readiness 200 y ruta operativa sin sesión 401. |
| `LIVE_GUI_READ_PASS` | No probado en esta iteración. |
| `LIVE_GUI_MUTATION_PASS` / `PHYSICAL_PASS` / `CLEANUP_PASS` | Pendiente de campaña Managed DEV y resultado físico. |
| `VISUAL_PASS` | No declarado; la interfaz tiene pruebas de componente, no capturas LIVE ni comparación visual completa de esta pantalla. |

La compilación del runner de `./scripts/validate.sh` se atascó en `npm ci` por la red aislada de Docker. Se ejecutaron lint, TypeScript, todas las pruebas, build y 115 escenarios en `iacoc-v2:rc10-check` con la copia actual. `./scripts/validate-persistence.sh` pasó 43/43. El contract drift se ejecutó dentro de Docker contra el OpenAPI descargado desde el host por HTTPS. `docker compose config --quiet`, `git diff --check` y el escaneo de patrones de credenciales pasaron. Las dependencias de desarrollo reportaron 11 alertas npm durante `npm ci`; la instalación runtime omitió las dependencias de desarrollo y reportó cero.

Imagen publicada `2.0.0-rc.11-qa-24fd459`, digest del índice `sha256:efd25f4daec7a799d27e05a237d81ee111763281b6ac0dc9f5b8d3d1ec7c2ee4`, manifiesto linux/amd64 `sha256:839b528cc2799914c58c880c7ba5fe3e3ea30eeef67d2adb7dbda39d6d70d3ba`.

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:efd25f4daec7a799d27e05a237d81ee111763281b6ac0dc9f5b8d3d1ec7c2ee4
```

Para rollback de QA, restaura el digest previo RC10 `scm.cyberfuel.com/cyberfuel/iacoc@sha256:66457977d5fc596c063759023752c2f623ceddba9edefa8ea336491a48922065` conservando variables y volúmenes. Portainer empresarial no se modificó.

# Cyberfuel Cloud · reconstrucción visual

## Diseño y comparación

La rama `feat/iacoc-hpanel-visual-rebuild` parte del HEAD RC7 `cf511f7`. La captura aportada en el encargo muestra un concepto con navegación global reducida, zonas de administración por servidor y una vista principal que prioriza aplicaciones y consumo. El benchmark consultó la organización de los módulos de VPS y proyectos Docker en Hostinger, y el orden de configuración de recursos en Contabo. [VPS en Hostinger](https://www.hostinger.com/support/5726606-how-to-use-the-vps-dashboard-in-hostinger/) · [Proyectos Docker](https://www.hostinger.com/support/hostinger-vps-how-to-manage-your-docker-projects/) · [Configuración en Contabo](https://help.contabo.com/en/support/solutions/articles/103000394299-how-to-order-a-contabo-product)

| Aspecto | RC7 | Ejemplo del encargo | Cyberfuel Cloud |
| --- | --- | --- | --- |
| Navegación global | Rail operativo con workers, eventos y campañas al mismo nivel | Rail corto orientado a productos | Cabecera horizontal para Inicio, VPS, Aplicaciones, Agentes IA, Dominios y Marketplace. La cuenta abre Configuración y Administración avanzada. |
| Contexto | Lista plana de secciones dentro de la página | Sidebar contextual con identidad del servidor | Sidebar de 220 px en escritorio, grupos expandibles según evidencia y un panel desplazable acotado en móvil. La URL conserva conexión, recurso y sección. |
| Resumen | Campos técnicos y accesos sueltos | Aplicaciones y consumo en tarjetas | Aplicaciones asociadas, tarjeta de KVM con acciones, consumo de IACP y ficha en dos columnas. |
| Configuración | Tres columnas con pasos en un rail lateral | Configurador de servidor | Pasos arriba, área de configuración más ancha y resumen lateral. Catálogo usa todo el ancho. La revisión guarda el request redactado bajo un detalle. |
| Apariencia | Azul de consola, contrastes de panel denso | Neutro oscuro con acento violeta | Neutros minerales, acento verde, encabezado compacto, contenido limitado a 1420 px e identidad Cyberfuel. |

Comparación visual del baseline disponible en [RC7 · Monitoring](../evidence/hpanel-rc7/desktop/kvm-monitoring-fixture.png). Las capturas de esta fase se identifican como **LOCAL FIXTURE**. Renderizan la misma aplicación en Chromium a su escala normal con respuestas de prueba interceptadas por Playwright.

## Matriz pantalla → acción → contrato

Los paths `I` y `S` representan `/v1/instances/{instance_id}` y `/v1/service-instances/{service_id}`. IaCoC usa sesión local y acceso por conexión/recurso. Las mutaciones de mantenimiento aplican Administrator, origen y CSRF, endpoint permitido y protección DEV/PROD. IACP decide ownership, admisión, capacidad y resultado.

| Pantalla y acción | Operaciones IACP | Schema, datos y resultado | Estado |
| --- | --- | --- | --- |
| Inicio y dominios · consultar | GET `/v1/instances`, `/v1/service-instances` | Inventario paginado por conexión. Identificadores únicamente en navegación, sin exposición en las tarjetas. Los dominios visibles salen de `publication.fqdn`. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED |
| Marketplace · revisar compatibilidad | GET `/v1/applications`, `/v1/plans`, `/v1/images`, `/v1/network-profiles`, `/v1/environments` | Catálogo y perfiles remotos. Los IDs se mantienen para el payload. Los productos indisponibles conservan la explicación devuelta por catálogo. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED |
| Wizard · desplegar VPS, aplicación o agente | POST `/v1/instances`, `/v1/service-instances` | `InstanceCreateRequest`, `ServiceCreateRequest`. Ejemplo de campos técnicos de instancia `{"name":"vps-ejemplo","plan_id":"<publicado>","image_id":"<publicada>"}`. Configuración y credenciales se envían por la ruta protegida. Preview redactado e idempotencia por intención. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED, LIVE_GUI_BLOCKED |
| Instalación · consultar y continuar | GET `/v1/operations/{operation_id}`, `S/provisioning` | Estado y eventos publicados. Identificadores en detalles técnicos. El resultado enlaza al recurso cuando IACP publica su ID. El polling se detiene en estados terminales. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED |
| Resumen VPS · consultar estado y reiniciar | GET `I`, `I/power`; POST `I/power/{start,shutdown,reboot}` | Estado publicado, solicitud idempotente y seguimiento de operación. Confirmación para acciones de energía. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED |
| Monitorización · consultar | GET `I/metrics?timeframe=hour` | Selector validado contra los cinco intervalos. CPU en porcentaje, almacenamiento y RAM en bytes, tasas históricas en bytes/s. Los valores nulos se distinguen de cero. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED, CONTRACT_PASS |
| Snapshots · listar, crear, restaurar, eliminar | GET y POST `I/snapshots`; POST `I/snapshots/{name}/restore`; DELETE `I/snapshots/{name}`; GET `I/snapshot-operations/{operation_id}` | `SnapshotRequest`, por ejemplo `{"description":"Antes del mantenimiento"}`. Confirmaciones, idempotencia, tracking y actualización del inventario. Backup independiente requiere su propio contrato. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED, CONTRACT_PASS |
| SSH · consultar, autorizar o retirar | GET y POST `I/ssh-keys`; DELETE `I/ssh-keys/{key_id}` | `SshKeyRequest` acepta clave pública. La baja usa huella. IACP bloquea administración de invitado tras revocación. La orden para copiar exige usuario, dirección y puerto publicados. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED, CONTRACT_PASS |
| Seguridad · consultar y cambiar firewall invitado | GET/PUT `I/firewall`; POST `I/firewall/rules`; PUT/DELETE `I/firewall/rules/{rule_id}` | `FirewallSettingsRequest` y `FirewallRuleRequest`; respuesta verificada por Zod contra la evidencia de DEV porque OpenAPI declara schema vacío. Administrator, CSRF, conexión DEV, ownership/capabilities del invitado y confirmación para mutar. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED, CONTRACT_PASS; LIVE GUI y PHYSICAL pendientes |
| Docker · inventario, Compose y lifecycle | GET `S/docker/projects`; POST `S/docker/operations`, `S/docker/projects/validate`, `S/docker/projects`; PUT y DELETE `S/docker/projects/{name}`; GET `/v1/guest-operations/{guest_operation_id}` | `DockerOperationRequest`, `DockerProjectRequest`. Proyectos registrados, acciones sobre contenedores y detalle redactado. El BFF comprueba proyecto personalizado antes de cambiar o eliminar. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED |
| Docker · KVM sin aplicación | Las mismas rutas de proyectos y operaciones bajo `I/docker` | DEV `feb694d`, esquema 18. `{"action":"install"}` se permite solo en la ruta KVM y se muestra para Ubuntu. Preflight de disponibilidad de la instancia, semántica de proyectos existentes y seguimiento por `instance_id` más UUID de operación. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED, CONTRACT_PASS, LIVE_GUI_BLOCKED |
| Aplicaciones · estado, configuración, logs y traspaso | GET y DELETE `S/management`; POST `S/guest-operations`; GET `/v1/guest-operations/{guest_operation_id}`; GET `/v1/application-schemas/{application_id}`; GET/PATCH `S/environment`; POST `S/environment/validate` | `GuestOperationRequest`, `EnvironmentChangeRequest`. Las rutas dependen del contrato y modalidad. El cambio de modalidad elimina evidencia de gestión local. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED |
| Dominios · DNS, BYOD, alias, TLS | GET/POST `S/domains`; POST `S/domains/{id}/verify`, `S/domains/{id}/apply` | Cambio restringido a opciones publicadas. El detalle representa DNS, TLS y evidencia ACME. La elección de emisor sigue la política de IACP. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED |
| Agentes · conexión de cuenta y configuración | POST `S/connections`, `S/reauthenticate`; GET `/v1/service-jobs/{id}/device-login` | Opciones de catálogo y credenciales bajo rutas protegidas. El modo y el proveedor conservan su identificador técnico en el payload. | BACKEND_AVAILABLE, BFF_IMPLEMENTED, UI_IMPLEMENTED, LIVE_GUI_BLOCKED |
| Seguridad y recuperación pendientes | Backups independientes, terminal, reinstalación y actualización administrada por producto | Firewall de invitado ya tiene contrato y panel contextual. Las capacidades restantes siguen gobernadas por contrato y capabilities de IACP; no se habilitan por la mera presencia de rutas no tipadas. | BACKEND_PENDING para las capacidades sin contrato suficiente |

El OpenAPI de Docker por KVM publica además lectura directa de un proyecto y modificación de su entorno. El portal usa la lectura redactada por operación de Compose y el editor de proyectos existente. La edición específica de variables de proyecto queda pendiente de una vista y pruebas dedicadas. La cobertura física de los flujos nuevos sigue separada del resultado local.

## Certificación física

El laboratorio RC7 respondió con login persistido y cero conexiones. El código publicado de DEV y la documentación de integración describen un Bearer de entorno y su configuración en el runtime. Para la campaña, el administrador de IACP debe autorizar y entregar mediante su gestor seguro un Bearer vigente para el entorno DEV y confirmar el alcance MNG. Si el procedimiento organizacional requiere un token delegado, el equipo de Control Plane debe aprovisionar ese mecanismo.

En el laboratorio, abrir **Cuenta → Administración avanzada → Connectors → Preparar conexión DEV**. Pegar la credencial en el campo Bearer de la GUI, ejecutar **Agregar y validar**, revisar el alcance remoto y pulsar **Confirmar y conectar**. La conexión está preparada cuando muestra `LIVE` con estado `active` o `active-partial`, ambiente `lab` y catálogo publicado en Descubrimiento DEV. Después de coordinar la ventana con Claude, empezar con una KVM nueva y concurrencia uno. El procedimiento y la limpieza quedan en la [certificación hPanel](HPANEL_CERTIFICATION.md#fase-iii--laboratorio-gui-aislado).

## Validación, publicación y rollback

- `./scripts/validate.sh` ejecutó lint, TypeScript, 68 pruebas de workspace, build y Playwright. Docker registró código 0 para el runner y **106 escenarios aprobados**. Las cuatro omisiones corresponden únicamente al nuevo caso Docker de KVM, ejecutado en escritorio. Tras la corrección de proporciones se volvieron a ejecutar los cinco escenarios del configurador, con cinco aprobados.
- `./scripts/validate-persistence.sh`: `V2_PERSISTENCE_PASS`, 42 pruebas BFF. OpenAPI: `OPENAPI_GENERATION_PASS` y `OPENAPI_DRIFT_CLEAR`. Las comprobaciones incluyen sesión, CSRF, RBAC, idempotencia, aislamiento de recurso, compatibilidad de contrato y redacción.
- [Galería de Chromium](../evidence/portal-rebuild/README.md) con las cinco resoluciones y la comparación visual. El chunk de entrada de producción bajó de 696,03 kB minificados en RC7 a 413,01 kB en RC8, según los builds OCI. El build del runner aún emite el aviso de tamaño de Vite. El código de Marketplace, administración avanzada y workspace contextual se carga por ruta.
- Commits incrementales enviados a `feat/iacoc-hpanel-visual-rebuild`. Commit funcional y HEAD verificado antes del commit documental: `a9ed4ad4d9bd990e86e614c0315e2afaf35fd09c`.
- Build `git archive` y `docker buildx build --platform linux/amd64 --target production --push`. Tag `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.8-a9ed4ad4d9bd990e86e614c0315e2afaf35fd09c`. Manifiesto de plataforma `sha256:c70ad655364730855121d0b1afe24c35547d730bb26c1f502f82a6887da41a32`. Manifiesto remoto, pull autenticado, verificación de etiquetas y smoke por digest aprobados.
- Compose empresarial resolvió el digest esperado, filesystem de solo lectura, router TLS `websecure` y ausencia de puertos publicados. El preflight de destino y el redeploy manual quedan en [publicación y rollback](../V2_DEPLOYMENT_ROLLBACK.md).
- Laboratorio actualizado preservando `iacoc-dev-certification_data` y `iacoc-dev-certification_keyring`. Aprobados liveness, readiness, login persistido y formulario DEV mediante Chromium. La consulta autenticada devolvió cero conexiones después de la actualización.

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:e4060ee27f83f30c9b8cae22301c493b1a095e95ce89b388f5ceef4954c04fbc
```

Para revertir Portainer restaura el digest efectivo anterior. El baseline de esta entrega es RC7, `scm.cyberfuel.com/cyberfuel/iacoc@sha256:d8a2d06c6422bf1d6afa7570cc5c4dc092989065ab4b9eabfdec94bf238e26fa`. En el laboratorio selecciona ese digest mediante `IACOC_CERT_IMAGE`, conserva ambos volúmenes y usa la IP DEV aprobada al volver a iniciar el servicio Compose. La candidata conserva el esquema SQLite de RC7. Valida readiness e inicio de sesión después del cambio.
