# Auditoría de reconciliación IACoC ↔ IACP DEV — 2026-12-10

## Alcance y método

Auditoría inicial de solo lectura. Se revisó IACoC `main` (`4cf54d0e407e545b5dd9571f865f6c85a1c37eaa`), las ramas limpias `feat/bff-dominios-iacp` (`80db853`) y `feat/observabilidad-plataforma-agentes` (`7b693aa`), el checkout Control Plane `devops/features` (`ade32e0`, con 33 cambios preexistentes) y el artefacto DEV en ejecución.

El contrato se leyó por HTTP dentro del contenedor API DEV activo, alcanzado mediante `ssh controlplane`; respondió 200. La imagen activa es `scm.cyberfuel.com/cyberfuel/iacp-controlplane:24decfb130750b7733272ead3d8659a5ee104220@sha256:2469a74629b4fac3eef31ebad3d1c1a3345346000eaf54a8b4a68108c675daed`. OpenAPI 3.1.0 declara 61 paths, 68 operaciones y 69 schemas; SHA-256 del cuerpo HTTP: `bcd99ce84a11767bef54d31650acaa178034c7f4db4da65f7c4cdb80f369f5ca`. El snapshot íntegro está en [IACP_DEV_OPENAPI_2026-12-10.json](IACP_DEV_OPENAPI_2026-12-10.json) y la matriz fila por operación en [IACOC_API_RECONCILIATION_2026-12-10.json](IACOC_API_RECONCILIATION_2026-12-10.json).

La revisión no alteró Control Plane, infraestructura ni recursos. La fuente de contrato fue el commit de la imagen activa, no el checkout local que tiene cambios sin commit.

## DEV observado

- API: contenedor `healthy`; `GET /health/live` y `GET /health/ready` internos devolvieron 200.
- La revisión del contenedor declara API + seis workers KVM + seis workers de servicios/agentes; los 13 contenedores observados aparecían `healthy` en Docker.
- API pública: certificado `CN=*.cyberfuel.com`, serie `8C3FAB237BFEF7D26696492C8644E22C`, vencido el 2026-12-10 23:59:59 UTC (17:59:59 Costa Rica). A las 20:29 hora local, `curl -fsS https://dev-iac.cyberfuel.com/openapi.json` falló la verificación TLS. No se desactivó TLS ni se enviaron solicitudes autenticadas o mutativas.
- La certificación funcional de rutas autenticadas queda bloqueada hasta restaurar TLS y disponer de conexión Bearer autorizada. Las sondas internas no certifican el acceso público ni el comportamiento de las rutas de negocio.

## Repositorios, ramas y despliegue

| Proyecto / árbol | Revisión | Estado |
| --- | --- | --- |
| IACoC `/home/despinoza/Projects/iacp-operation-center` | `main` `4cf54d0` | limpio; tracking `origin/main` |
| IACoC `/home/despinoza/Projects/iacoc-bff-dominios` | `feat/bff-dominios-iacp` `80db853` | limpio; tipos de 61 paths y trabajo de dominios/agentes |
| IACoC `/home/despinoza/Projects/iacoc-plataforma-completion` | `feat/observabilidad-plataforma-agentes` `7b693aa` | limpio; observabilidad/agentes |
| Control Plane checkout principal | `devops/features` `ade32e0` | 33 cambios preexistentes; preservados |
| Control Plane DEV efectivo | `24decfb130750b7733272ead3d8659a5ee104220` | imagen OCI fijada por digest; 12 workers saludables |

Ambos worktrees de features IACoC tipan 61 paths; `main` tipa 31 y carece de 30. La rama de dominios modifica `AGENTS.md` y contiene tres guardas `requireOperatorRole` para acciones mutativas. Eso contradice las instrucciones vigentes: solo Administrator puede solicitar mutaciones. No se adoptará esa política; las nuevas rutas requieren Administrator y tests que denieguen Lector/Operador.

El despliegue IACoC no está activo localmente (`docker ps` vacío). El Compose empresarial usa `${IACOC_IMAGE}` y no publica puertos; el repo contempla Portainer, pero no contiene workflow Forgejo/CI. No se encontró entorno IACoC aislado desplegado ni conexión DEV activa/validada. No se tocó `iacoc.cyberfuel.com`. Para desplegar hace falta destino paralelo aislado, imagen por digest, endpoint DEV, TLS válido y secretos inyectados por el flujo aprobado.

## Estado resumido por capacidad

El estado de integración describe IACoC `main`, no disponibilidad funcional probada en DEV. `VERIFIED` se limita a las sondas internas. El JSON detallado registra por operación entrada, parámetros, códigos/respuestas y autenticación.

| Capacidad | Estado en `main` | Operaciones |
| --- | --- | --- |
| applications | IMPLEMENTED: 10, MISSING: 13, PARTIAL: 3 | 26 |
| delegations | BLOCKED: 4, MISSING: 5 | 9 |
| disposable-deletion | IMPLEMENTED: 1 | 1 |
| environments | PARTIAL: 1 | 1 |
| health | VERIFIED: 2 | 2 |
| instances | IMPLEMENTED: 7, MISSING: 1 | 8 |
| kvm-lifecycle | IMPLEMENTED: 4 | 4 |
| observability | BLOCKED: 3, IMPLEMENTED: 3, MISSING: 6 | 12 |
| operations | IMPLEMENTED: 2, PARTIAL: 2 | 4 |
| provisioning | PARTIAL: 1 | 1 |

Conteo de operaciones por estado: `BLOCKED=7, IMPLEMENTED=27, MISSING=25, PARTIAL=7, VERIFIED=2`. OpenAPI no marca operaciones deprecated ni experimental. Guest delegation y router reconciliation no usan el esquema Bearer estándar: guest requiere capability/consentimiento y router requiere un token consumer dedicado. Ambos quedan `BLOCKED` para el conector estándar hasta definir flujo y manejo de credenciales compatibles.

## Brechas iniciales

1. **Contrato desactualizado:** el cliente generado contiene 31/61 paths. DEV publica catálogo dinámico, reconciliación KVM, DNS reconcile, delegación, administración de dominios, trazas y provisioning de servicios, device login, reinicio de suscripción, configuración/reautenticación de agentes y test campaigns.
2. **Catálogo y wizard:** `main` consume planes, imágenes, redes y aplicaciones desde rutas separadas, pero no `GET /v1/provisioning-catalog`. `application_id`, redes y environment siguen cerrados en Zod; Hermes/OpenClaw son de consulta. No existe wizard de varios pasos ni vista previa de cURL redactado.
3. **Dominios/TLS:** se visualizan algunos datos de publicación del servicio, pero no se administran disponibilidad, asociación, verificación ni retiro. Existe una rama candidata con BFF/UI; falta certificación real.
4. **Agentes:** la rama candidata agrega altas, bootstrap, conexiones y reautenticación. Falta completar separación entre infraestructura, aplicación, autenticación y readiness; además de proteger códigos OAuth temporales con `no-store` y redacción.
5. **Operaciones/observabilidad:** inventario, operaciones, eventos, workers e incidentes existen con evidencia real y estados desconocidos explícitos. Faltan seguimiento profundo de provisioning/jobs y test campaigns. No inferir capacidad/backlog/liveness ausente.
6. **Herramientas técnicas:** al inicio no había API Explorer ni detección automática de contract drift. El árbol actual incluye Explorer read-only y CRM Simulator técnico sobre el formulario dinámico. Explorer ejecuta únicamente GET allowlisted; Simulator no reemplaza un CRM.
7. **Ambientes:** hay credenciales/endpoints por conexión y la UI identifica DEV/PROD. CRM Simulator restringe su selector a DEV y el BFF rechaza mutaciones PROD, incluso si se intenta saltar la UI.
8. **Despliegue:** Compose local y empresarial están separados. No hay pipeline versionado ni entorno aislado conectado a DEV disponible para validar runtime.

## Certificación inicial

| Evidencia | Resultado |
| --- | --- |
| OpenAPI del artefacto DEV | PASS: endpoint interno 200; 61 paths / 68 operaciones / 69 schemas |
| Health live y ready | PASS: ambos 200 internos; API y 12 workers `healthy` |
| Rutas autenticadas DEV | BLOCKED: certificado TLS público vencido; no se relajó verificación |
| Build/tests IACoC | NOT TESTED al inicio de la implementación |
| Pruebas físicas lifecycle | BLOCKED; no se crearon recursos |
| Despliegue aislado IACoC | BLOCKED; sin destino paralelo configurado, producción intacta |

## Acciones de reconciliación

- Recuperar/verificar TLS de `dev-iac.cyberfuel.com` antes de probar rutas autenticadas.
- Integrar dominios/agentes desde los worktrees existentes solo con Administrator obligatorio.
- Completar catálogo/wizard dinámico, seguimiento, administración de agentes y dominios; mantener API Explorer read-only, CRM Simulator técnico y aislamiento/rotulado DEV/PROD.
- Añadir contract drift y validación Docker; luego certificar DEV real con instancias lab nuevas trazables y cierre verificado.
- Mantener fuera los flujos que requieren credenciales adicionales no incluidas en la única conexión Bearer hasta diseñar manejo autorizado.

## Reconciliación posterior a la implementación

La matriz JSON conserva `iacoc_main_status` como línea base anterior a los
cambios y agrega `iacoc_current_status`, `current_gap`, `current_action` y
`current_certification` por operación. La implementación actual del árbol de
trabajo queda así:

| Estado actual | Operaciones | Interpretación |
| --- | ---: | --- |
| IMPLEMENTED | 48 | Adaptador y flujo de IACoC identificados; certificación contra DEV aún pendiente. |
| PARTIAL | 10 | Lectura genérica por API Explorer o adaptación incompleta en UI. |
| MISSING | 2 | Reinicio de suscripción y continuación manual de aprovisionamiento no cubiertos. |
| BLOCKED | 8 | Requiere un modo de credencial o consentimiento distinto del conector Bearer disponible. |

Las 68 operaciones aparecen publicadas en el OpenAPI de la imagen DEV. Las
cuatro rutas de Test Campaigns ya tienen adaptador BFF, schemas alineados,
guardas de Administrator/CSRF/DEV, seguimiento local persistente del `run_id`,
una vista de Operations y asociación opcional de KVM mediante
`X-IACP-Test-Campaign`. Su comportamiento remoto sigue `NOT TESTED`.

La implementación de catálogo consulta `/v1/provisioning-catalog` y consume
sus planes, imágenes, perfiles de red, modos de autenticación, proveedores y
`ui_schema`. El contrato actual de `ServiceCreateRequest` todavía restringe
`application_id` a Nextcloud, n8n, Hermes y OpenClaw; un producto futuro que el
catálogo liste no puede enviarse hasta que IACP publique soporte de creación.
El aprovisionamiento KVM oculta planes/imágenes deshabilitados y filtra por
`compatible_plans` cuando IACP publica esa relación.
La UI ofrece payload/cURL redactados y guarda solo una clave UUID pendiente en
`sessionStorage`, junto con una huella sin secretos. El seguimiento publicado
se vuelve a consultar desde IACP tras recargar.

El módulo de dominios cubre disponibilidad, consulta, asociación, retiro y
verificaciones publicadas. La reconciliación DNS de instancias requiere
Administrator, CSRF, acceso de operación al recurso y confirmación en UI; el
contrato no declara header de idempotencia y no se inventa. El handoff del
propietario tiene adaptador parcial, sin interfaz completa. API Explorer permite
lecturas GET de TLS CA, device login y trace, y redacta `device_code`, pero
falta el panel especializado de esos flujos. AI Agents muestra provisioning y
estado separado de infraestructura, aplicación, autenticación e inferencia
cuando IACP los publica, además de reauthentication. La administración completa
de conexiones, OAuth device login y reinicio de suscripción sigue incompleta.
API Explorer presenta el OpenAPI de la conexión, elimina ejemplos y valores por
defecto, y ejecuta solo lecturas allowlisted. CRM Simulator ofrece catálogo,
formulario, vista previa redactada, clave de idempotencia y envío real al
conector DEV; el estado publicado se consulta desde Operations e inventario de
servicios. Ambos pasan pruebas locales con fixtures, pero no están certificados
contra DEV. El Simulator no cubre todos los flujos comerciales ni sustituye al
CRM.

La matriz clasifica como `PARTIAL` las lecturas cubiertas por el Explorer
genérico o sin vista especializada. Las dos operaciones `MISSING` son el
reinicio de suscripción y el aprovisionamiento posterior separado de instancia. Ocho operaciones continúan
`BLOCKED` por usar credenciales o capability distintos.

Los estados de implementación no equivalen a despliegue. No se encontró una
Stack paralela de IACoC; Portainer/OCI y la Stack productiva no se tocaron. La
certificación de DEV y el despliegue aislado siguen pendientes: el TLS público
ya valida correctamente, pero no hay un Bearer autorizado de laboratorio
disponible en el mapa local permitido y no existe un destino de validación
aislado configurado.

## Validación local de la candidata

| Comando | Resultado |
| --- | --- |
| `./scripts/validate.sh` | PASS final: Compose local, Prettier, ESLint, TypeScript, 60 pruebas unitarias, build web/BFF y 87 pruebas Playwright, incluidas campañas y vínculo con provisioning. |
| `npx playwright test --project=campaigns` en `runner` | PASS: 2 pruebas de navegador para creación, lectura, heartbeat y permisos de Test Campaigns. |
| `./scripts/validate-persistence.sh` | PASS final: 38 pruebas BFF en 8 archivos, incluidas persistencia y autorización de campañas. |
| `docker compose -f deploy/v2/docker-compose.yml config --quiet` | PASS: configuración local válida. |
| Compose empresarial parseado con valores placeholder | PASS: manifiesto válido; no se verificó el host, red, certificado ni runtime de destino. |
| `npm run contract:drift` en `runner` | PASS final: snapshot idéntico al documento público revalidado; SHA-256 `2ea7ee3de26185b5429ba0d1f7df92276ac9689391622da750f6207277758ae8`. |
| `git diff --check` | PASS: sin errores de whitespace. |
| Runtime local efímero | PASS: BFF `/health/live` HTTP 200 y web `/login` HTTP 200 desde la red Docker; contenedores detenidos después. |
| Revisión gráfica nativa | NOT TESTED: el driver CUA informa X11 no alcanzable y `WAYLAND_DISPLAY` ausente en el host. E2E Playwright ejecutó Chromium automatizado, pero no equivale a GUI interactiva. |
| Revisión de la Stack empresarial | NOT DEPLOYED: no se editó ni actualizó. |
| Ejecución de operaciones autenticadas contra DEV | NOT TESTED: TLS público válido; falta un Bearer autorizado de laboratorio. |
| Imagen OCI linux/amd64 publicada | PASS: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:9c8f6769ce135d2a2f6e1503468ee8192226b51ec68d80f7774bc02183e49a48`; el Registry confirma `linux/amd64`. Portainer no se modificó. |

El build muestra dos advertencias de anotaciones `@__PURE__` de Zod que Rollup
quita y un chunk principal de 1,041.49 kB, por encima del umbral de 500 kB. No
falló el build, pero el tamaño queda como deuda de rendimiento. Los E2E locales
usan fixtures y reportaron solicitudes de proxy sin BFF para casos intencionales
de error; esas solicitudes no sustituyen observabilidad ni pruebas remotas.

La imagen publicada se ejecutó localmente con red Docker `none` y
`LIVE_ENABLED=false`: `/health/live`, `/health/ready` y `/` respondieron HTTP
200. Esto verifica el arranque aislado de la imagen, no una conexión empresarial
ni un despliegue en Portainer.

Las lecturas remotas se aíslan por conexión y se reinician al cambiar endpoint,
ambiente, alcance o versión de credencial. Un upstream 401 oculta los snapshots
de esa fuente y detiene su polling hasta que cambie su configuración; los
flujos de login/logout limpian caché y estado de revocación.

## Revalidación final del runtime DEV — 2026-12-11 00:14 CST

- `ssh controlplane hostname` devolvió `iacp-controlplane-01`.
- DEV ejecuta imagen `5791722a3f84c13aa2c1787ce76a798ce1687040`, digest
  `sha256:d0bf375ec3405b978bd844d157dd06318e0a0845af22b3bbf5cfd8cf2625db71`.
- API, seis workers KVM y seis workers de servicios/agentes aparecen `healthy`;
  PROD fue solo inspeccionado y no recibió acciones.
- HTTPS público de `openapi.json` respondió HTTP 200 con verificación TLS 0;
  `/health/live` respondió `alive` y `/health/ready` respondió `ready`.
- OpenAPI conserva 61 paths, 68 operaciones y 69 schemas. El SHA-256 del cuerpo
  actual es `2ea7ee3de26185b5429ba0d1f7df92276ac9689391622da750f6207277758ae8`;
  la comprobación semántica contra el snapshot no detectó drift.
- No se enviaron solicitudes autenticadas ni mutativas: el mapa de credenciales
  de laboratorio autorizado (`/home/despinoza/Documents/IACP/secrets`) no está
  disponible en este host. No se usaron credenciales personales.
- Hallazgo independiente: el checkout local de Control Plane
  `devops/features@ade32e0` no contiene referencias a handlers `test_campaign`
  en `api`, `tests` o `docs`, mientras el OpenAPI del runtime publica cuatro
  rutas de campañas. El comportamiento autenticado y el código exacto del
  release quedan por verificar; IACoC no modifica Control Plane.

El certificado vencido descrito en la auditoría inicial fue un incidente
temporal y se conserva como evidencia histórica. El bloqueo actual es acceso
autenticado de laboratorio y falta de un destino paralelo de IACoC, no TLS.
