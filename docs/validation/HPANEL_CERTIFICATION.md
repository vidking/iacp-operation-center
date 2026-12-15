# Certificación de la candidata hPanel Evolution

## Alcance de la evidencia

- **Contrato DEV**. OpenAPI público recuperado con TLS, 76 rutas, SHA-256 del contenido recibido `fc8d9616e3fc3ca2fba443dd08b53a7905d36c06ebccb22d16495b9336d0bfa8`. El detector comparó el documento público con el snapshot semántico.
- **Local**. Suites de Docker y Playwright Chromium. Los fixtures viven en pruebas. Las capturas acreditan navegación, responsive, estados y presentación de resultados simulados.
- **Físico IaCoC DEV**. BLOCKED. El mapa autorizado `/home/despinoza/Documents/IACP/secrets` no está presente en este equipo. El volumen SQLite local carece de usuarios y conexiones. El inventario DEV sin Bearer devuelve HTTP 401. No se aprovisionaron, modificaron ni liberaron recursos. La evidencia de Control Plane por CLI/Docs está atribuida en el [handoff](../integration/CONTROLPLANE_HANDOFF.md).

## Campaña física pendiente

Con una conexión DEV de integración registrada por GUI y una ventana acordada, crear una instancia nueva según el aislamiento de MNG vigente. Seguir la operación, comprobar infraestructura y ownership, verificar estado y logs de la aplicación, ejecutar lifecycle, validar y aplicar un cambio de configuración, operar un proyecto Docker personalizado, comprobar persistencia y HTTPS cuando el caso lo requiera. Limpiar exclusivamente los recursos creados por la campaña. Confirmar operación final, liberación de VMID y reservas de red o motivo de retención. Registrar revisión, modalidad, producto, entorno, resultado y evidencia redactada.

## Capturas

El workspace de administración genera capturas locales en los resultados de Playwright para cinco viewports. Se conservan las [capturas de escritorio y móvil](../evidence/hpanel-evolution/README.md). Las capturas históricas del catálogo, wizard y agentes están en [evidencia del wizard](../evidence/provisioning/README.md).

## Validación de entrega y Portainer

El manifiesto [Docker Standalone](../../deploy/portainer/docker-compose.yml) interpola `IACOC_IMAGE` en `iacoc-web.image`, usa la red externa `proxy_network` y declara el router `websecure` con TLS. El servicio no publica puertos. Validación local con `docker compose -f deploy/portainer/docker-compose.yml config --format json` y valores de preflight. La configuración efectiva del host se verifica antes del redeploy manual.

1. Registrar en Portainer la referencia actual por digest y conservarla para rollback. Conservar el volumen `configuration-v2`, su copia de SQLite y el keyring correspondiente en una ubicación separada.
2. Verificar la red externa, el entrypoint `websecure`, el certificado de `iacoc.cyberfuel.com` y el archivo de keyring de solo lectura en el host. Mantener `IACOC_KEYRING_HOST_FILE`, el valor vigente de `LIVE_ENABLED`, `IACP_ALLOWED_TARGETS` y los límites de recursos `IACOC_MEMORY_LIMIT`, `IACOC_CPU_LIMIT` e `IACOC_PIDS_LIMIT`. La allowlist contiene orígenes HTTPS y direcciones aprobadas. La credencial de conexión se registra por GUI y permanece cifrada.
3. Usar el Registry privado `scm.cyberfuel.com` configurado en Portainer con autorización de lectura del paquete `cyberfuel/iacoc`. Actualizar `IACOC_IMAGE` al digest de esta candidata y redeplegar manualmente.
4. Verificar el digest del contenedor, readiness, login, inventario autorizado y navegación. La prueba física en DEV requiere una campaña aislada.
5. Para rollback, volver al digest efectivo registrado en el paso 1, redeplegar con las mismas variables y volúmenes y comprobar readiness y login. La candidata anterior publicada `2.0.0-rc.3` usa `scm.cyberfuel.com/cyberfuel/iacoc@sha256:0b823b1b39de1321c3581cd96baedae11a6c95516bea8c6c2e5858002293284f`. Confirmar que ese sea el digest anterior de la Stack antes de usarlo. La candidata hPanel Evolution no introduce migraciones SQLite.

## Resultados de validación

| Comando | Resultado |
| --- | --- |
| `./scripts/validate.sh` | PASS. Lint, TypeScript, 66 pruebas de workspace, build, 95 pruebas Playwright, navegación y rendimiento |
| `./scripts/validate-persistence.sh` | PASS. 40 pruebas del BFF, incluidas persistencia, sesiones, RBAC, CSRF y redacción |
| `IACP_OPENAPI_URL=https://dev-iac.cyberfuel.com/openapi.json npm run contract:drift`, en el runner | PASS. `OPENAPI_DRIFT_CLEAR` |
| `IACP_OPENAPI_PATH=/workspace/docs/audits/IACP_DEV_OPENAPI_2026-12-14.json npm run generate:api`, en el runner | PASS. Tipos regenerados desde el snapshot |
| `docker buildx build --platform linux/amd64 --target production --load` | PASS. La carga diferida del workspace resultó en 16,01 kB minificados. El chunk principal sigue sobre el umbral de aviso de Vite, con 690,45 kB minificados |
| Smoke del contenedor con red `none` y LIVE deshabilitado | PASS. Readiness, liveness, sesión anónima y rutas SPA en HTTP 200. El endpoint administrativo devuelve HTTP 401 sin sesión |
| `git diff --check`, inspección de Compose y búsqueda de patrones de credenciales | PASS. El manifiesto usa `IACOC_IMAGE` y la red externa prevista |

## Entrega OCI 2.0.0-rc.4

- Rama publicada `feat/iacoc-hpanel-evolution`.
- Revisión funcional y etiqueta OCI `org.opencontainers.image.revision`: `be595e49d3e2f3f4823772a8d7021c2db367d1eb`.
- Tag `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.4-be595e49d3e2f3f4823772a8d7021c2db367d1eb`.
- Digest del índice `sha256:4738298a294948269218103f49524366e16af125ce85b241491d3acd75ea29a9`.
- Manifiesto `linux/amd64` `sha256:7a3882d078af50c749d53d9b0180f3685796f667e634a25a6cedcf60d9d89f91`.

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:4738298a294948269218103f49524366e16af125ce85b241491d3acd75ea29a9
```

Publicación con `docker buildx build --platform linux/amd64 --target production --push`. El digest devuelto por el build coincide con el inspect remoto del tag. `docker buildx imagetools inspect --raw` confirmó el manifiesto de plataforma. `docker pull --platform linux/amd64` autenticado por digest y `docker image inspect` confirmaron artefacto, arquitectura, versión y revisión. Se repitió el smoke con el digest remoto en red `none` y LIVE deshabilitado, con el mismo resultado PASS. Compose resolvió exactamente el digest sin puertos publicados. La Stack empresarial quedó fuera de la publicación OCI.

## Fase III · laboratorio GUI aislado

La fase continúa desde RC5 (`1e0b697`). El Compose [de certificación](../../deploy/certification/docker-compose.yml) crea el proyecto `iacoc-dev-certification` con red, SQLite y keyring independientes. Publica exclusivamente `http://localhost:5182` en loopback y permite únicamente IACP DEV. Se verificó la dirección de DEV en la resolución local y con TLS válido desde el host y desde el contenedor. El sitio productivo conserva su flujo de Portainer.

### Acceso y autorización

1. En la estación donde corre Compose, abrir [IaCoC de certificación](http://localhost:5182/login) con `laboratorio.admin`. Su contraseña local se guardó en el gestor Secret Service bajo `service=iacoc-dev-certification` y `account=laboratorio.admin`. Para pegarla directamente en Wayland, ejecutar `secret-tool lookup service iacoc-dev-certification account laboratorio.admin | tr -d '\n' | wl-copy --paste-once`. Esta contraseña solo abre IaCoC local.
2. El contrato y `api/main.py::authorize` del orquestador comparan el Bearer de la petición con el Bearer configurado en el entorno. `docs/CONFIGURACION_RUNTIME.md` documenta custodia y separación DEV/PROD. El procedimiento publicado cubre acceso administrativo y no publica una emisión delegada por cliente o scope de laboratorio. El administrador de IACP debe autorizar y aprovisionar por su canal seguro un Bearer válido para **DEV y la campaña MNG**. Si la política no permite entregar el Bearer vigente a la integración, queda pendiente un mecanismo de acceso delegado del equipo de Control Plane. SSH al Control Plane se usó para inspección de revisión.
3. En **Connectors → Preparar conexión DEV**, introducir el Bearer directamente en el campo de contraseña, pulsar **Agregar y validar** y revisar el único alcance remoto mostrado. Confirmar con **Confirmar y conectar**. Verificar `LIVE`, estado `active` o `active-partial`, ambiente `lab` y catálogo en **Descubrimiento DEV**. El servidor comprueba TLS, health, autorización de lectura de planes y observabilidad; los permisos de ejecución se verifican en la campaña con recursos nuevos. IaCoC cifra la credencial con su keyring separado.
4. Para rotar localmente, seleccionar **Editar**, registrar el Bearer de reemplazo autorizado, validar y confirmar el alcance nuevamente. Una credencial anterior rechazada por IACP debe dejar de habilitar lecturas y operaciones. **Desconectar** revoca el uso LIVE local; **Eliminar** retira la credencial cifrada de IaCoC. La revocación efectiva de un Bearer de IACP compete al administrador del Control Plane.

Se inicializaron el administrador y el keyring en sus volúmenes. Chromium confirmó login, sesión productiva en loopback y el formulario DEV con el endpoint esperado. La prueba de conectividad desde el contenedor devolvió HTTP 200 para readiness de DEV. [Evidencia del formulario sin credencial](../evidence/hpanel-phase-iii/desktop/dev-sin-credencial-blocked.png).

### Revisión efectiva y evidencia de Control Plane

DEV siguió sirviendo `2c55991` y el OpenAPI público conservó SHA-256 `fc8d9616e3fc3ca2fba443dd08b53a7905d36c06ebccb22d16495b9336d0bfa8`. Se inspeccionaron el contrato de portal, CLI, modelos, rutas y el diff de trabajo de `feat/plataforma-integral-dev` en lectura.

| Capacidad de referencia hPanel | IACP efectivo y cambio observado | IaCoC fase III | Evidencia |
| --- | --- | --- | --- |
| Login y acceso a agentes | `ca99416` registra login nativo de Hermes 1.0.3 en KVM y acceso protegido. Chat/WebSocket y actualización física quedaron bloqueados por el cupo TLS. Staging puede terminar en `staging_tls_verified` sin habilitar administración | Acceso y estado de autenticación publicados, sin inferir funcionalidad. La certificación de acceso y chat permanece pendiente | Evidencia previa del Control Plane · `docs/auditorias/HERMES_INICIO_SESION_UNICO_DEV_20261214.md` |
| Workspace y energía | Contratos de lectura y acciones fijas de energía de la instancia | Acciones rápidas contextualizadas y seguimiento de operación con estado de energía autorizado | LOCAL_PASS y CONTRACT_PASS |
| Traspaso y propiedad | `DELETE /v1/service-instances/{service_id}/management`. IACP borra su custodia de variables y Compose y mantiene los servicios en la VM | Acción con confirmación en Security, validación BFF, invalidación de evidencia y protección tras el traspaso | Pruebas negativas de rol, CSRF y mutaciones posteriores |
| Eliminación e IPAM | `GET /v1/network/retained-addresses` y retención por DNS/TTL. `9709d60` documentó liberación automática previa | Operations muestra retenciones, motivo y próxima revisión solo a Administrator. Una lista vacía representa la evidencia actual del contrato | Prueba BFF y Chromium. Verificar liberación junto con estado terminal en cada campaña |
| Docker y persistencia | Compose e inventario gestionados por IACP. El borrado preserva volúmenes por defecto; `pull` y `redeploy` se limitan a proyectos personalizados | BFF comprueba el registro del proyecto antes de enviar operaciones genéricas que actualizan imágenes | Prueba negativa de proyecto administrado. LIVE_GUI_BLOCKED para persistencia tras borrado |
| Application Management, variables y dominios | Contratos y comportamiento incorporados en RC5 | Interfaces y seguimiento preservados. Reautenticación del agente entregado al propietario se rechaza en el BFF | LOCAL_PASS de RBAC y protección; LIVE_GUI_BLOCKED |
| Métricas históricas y snapshots | En el árbol en desarrollo aparecen `GET /v1/instances/{id}/metrics` con intervalos, snapshots y consulta de operaciones propias. El OpenAPI DEV observado aún carece de esas rutas | Uso puntual y evidencia vigente. Las secciones pendientes se documentan y las acciones esperan el contrato desplegado | BACKEND_PENDING |
| Actualización administrada, Multi-CA, terminal, firewall y backups | Sin contrato efectivo de ejecución compatible en DEV | Evidencia TLS/ACME publicada y dependencias abiertas | BACKEND_PENDING |

### Campaña, evidencias y criterios

| Producto | Estado físico IaCoC | Primera verificación cuando esté autorizado |
| --- | --- | --- |
| KVM | LIVE_GUI_BLOCKED | Un aprovisionamiento, energía, red y eliminación, luego verificar VMID, DNS e IPAM |
| n8n | LIVE_GUI_BLOCKED | Acceso web, Docker y persistencia de un volumen exclusivo tras eliminación del proyecto |
| Nextcloud | LIVE_GUI_BLOCKED | Acceso y archivo de prueba, dominio y TLS antes y después del lifecycle |
| Hermes Agent | LIVE_GUI_BLOCKED | OAuth autorizado, login único nativo y conversación funcional con evidencia. Coordinar cupo TLS con Control Plane |
| OpenClaw | LIVE_GUI_BLOCKED | Pairing y estado del gateway, acceso y verificación funcional con proveedor autorizado |

El bloqueo común es la autorización y entrega del Bearer DEV al entorno aislado, seguida de una ventana MNG coordinada con el equipo de Control Plane. El smoke empieza con concurrencia uno. `scripts/live-portal-gui-matrix.mjs` conserva las opciones `IACOC_GUI_CASE_LIMIT=1`, `IACOC_GUI_MAX_CONCURRENCY=1` e `IACOC_GUI_BASE_URL=http://localhost:5182`; para ejecutar Chromium en Docker sobre loopback, usar el runner con `--network host`. El script recibe usuario y contraseña local por stdin. Seleccionar solo recursos desechables del run y comprobar la limpieza en Operations. Las pruebas del orquestador mediante CLI o Docs conservan su atribución original.

Las capturas de escritorio, tablet y móvil están clasificadas en la [evidencia de fase III](../evidence/hpanel-phase-iii/README.md). La revisión visual usa como referencia la jerarquía del [Overview y navegación de hPanel](https://www.hostinger.com/support/5726606-how-to-use-the-vps-dashboard-in-hostinger/), la agrupación de [Docker Projects](https://www.hostinger.com/support/hostinger-vps-how-to-manage-your-docker-projects/) y la [configuración de Contabo](https://help.contabo.com/en/support/solutions/articles/103000394299-how-to-order-a-contabo-product).

### Resultados de validación de fase III

- `./scripts/validate.sh` alcanzó `V2_VALIDATION_PASS` con 66 pruebas de workspace y 100 escenarios Playwright. La suite cubre cinco viewports y la prueba existente de navegación con upstream lento.
- Tras inspeccionar la captura móvil, se confinó el desbordamiento de retenciones a su tabla. El código final pasó `npm run lint`, `npm run check` y los cinco escenarios de Operations con medición del ancho del documento.
- `./scripts/validate-persistence.sh` alcanzó `V2_PERSISTENCE_PASS` con 40 pruebas BFF. Las pruebas cubren rechazo por sesión, rol, CSRF, PROD, contrato, proyectos protegidos y acciones tras el traspaso.
- El detector de OpenAPI sobre DEV devolvió `OPENAPI_DRIFT_CLEAR`. El build OCI local y smoke con red deshabilitada aprobaron liveness, readiness, sesión y rutas SPA; el endpoint operativo devolvió 401 sin sesión. El chunk inicial de producción permanece por encima de 500 kB.
- `LIVE_GUI_BLOCKED` para KVM, n8n, Nextcloud, Hermes y OpenClaw. Permanece pendiente una conexión DEV autorizada para la campaña en el laboratorio ya desplegado.

### Entrega OCI y rollback de fase III

**OCI_PASS · 2.0.0-rc.6.** Candidata de integración y laboratorio con `LIVE_GUI_BLOCKED`. Commit funcional `02af19cc5966044e491232fe5212d4307e61a073`. Build `docker buildx build --platform linux/amd64 --target production --push`, verificación del manifiesto remoto, pull autenticado y smoke por digest sobre contenedor aislado, sin red y con LIVE deshabilitado.

- Tag `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.6-02af19cc5966044e491232fe5212d4307e61a073`.
- Digest del índice `sha256:d0032d1e91ed9f7cca40cdf0dfa92e1db5fbbda693051118f0e7942faf9c0ca9`.
- Manifiesto `linux/amd64` `sha256:343d0d04f90997a04cf6f93697d3593191985948028c573672ea1b9fee8249b6`.

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:d0032d1e91ed9f7cca40cdf0dfa92e1db5fbbda693051118f0e7942faf9c0ca9
```

El laboratorio local pasó de RC5 a este digest. Se verificaron los mismos volúmenes de datos y keyring, readiness y login del administrador persistido mediante Chromium. El Compose de certificación queda fijado a RC6 por defecto. Para recrearlo en esta estación, usar `IACOC_DEV_ADDRESS=192.168.1.50 docker compose -f deploy/certification/docker-compose.yml up -d --wait` tras verificar la dirección aprobada de DEV.

La Stack empresarial usa el mismo contrato de configuración. Compose resolvió `IACOC_IMAGE` por digest, sin puertos publicados y con filesystem de solo lectura. La actualización se realiza manualmente mediante el [preflight de Portainer](#validación-de-entrega-y-portainer), preservando `configuration-v2`, keyring, `LIVE_ENABLED`, allowlist y Router TLS. Para rollback, conservar y restaurar el digest efectivo anterior. Si corresponde a RC5, usar `scm.cyberfuel.com/cyberfuel/iacoc@sha256:5c1a58a0758b4ee2cfaeef09d19b445bbe46f64e098f3bb7b269dc49d771a30d`. En el laboratorio se aplica por `IACOC_CERT_IMAGE` con los mismos volúmenes. El esquema SQLite se conserva.

## RC7 · Administración de KVM

RC7 integra Monitoring, Snapshots y claves SSH en el workspace existente. El contrato DEV efectivo corresponde a `d5ca0fa` y OpenAPI `1.0.0`. Las rutas de claves SSH aparecieron en `8388777` y conservaron el mismo OpenAPI en `d5ca0fa`. Las seis operaciones de métricas y snapshots también están presentes desde `4956b44`. El BFF comprueba la huella de cada operación antes de habilitarla o invocarla. Las mutaciones exigen sesión, Administrator, alcance de conexión y recurso, CSRF y origen permitido. IACP aplica la identidad física, el estado de la KVM y las reglas de concurrencia. Las claves SSH se gestionan por huella, requieren la VM disponible y quedan inaccesibles para aplicaciones cuyo traspaso revocó la administración.

- Monitoring consulta IACP cada minuto mientras la página está visible. La hora de consulta local se distingue de la hora de las muestras upstream. Las seis series muestran CPU, memoria, RX, TX, lectura y escritura de disco. Un valor cero conserva su unidad y una muestra ausente se señala como no publicada. Se puede consultar cada valor de las series.
- Backups & Snapshots muestra el inventario y la operación asíncrona. El snapshot reside en la KVM, se elimina con ella y el nuevo reemplaza al anterior. Restore y delete requieren confirmación. IACP publica el nombre, la descripción, la fecha, el límite y el último estado de la operación.
- SSH Access muestra huella, tipo, comentario y restricciones de cada clave. Solo solicita claves públicas y confirma las altas y bajas. Un error de transporte puede dejar el resultado incierto; consultar el inventario antes de repetir.
- [Capturas Chromium de Monitoring móvil](../evidence/hpanel-rc7/mobile/kvm-monitoring-fixture.png) y [de escritorio](../evidence/hpanel-rc7/desktop/kvm-monitoring-fixture.png).
- [Capturas Chromium de Snapshots móvil](../evidence/hpanel-rc7/mobile/kvm-snapshots-fixture.png) y [de escritorio](../evidence/hpanel-rc7/desktop/kvm-snapshots-fixture.png).

La evidencia visual usa fixtures de Playwright. El laboratorio persistido fue verificado con Chromium y la API autenticada devolvió cero conexiones. La campaña física por GUI sigue `LIVE_GUI_BLOCKED`. Las comprobaciones de restauración y eliminación del orquestador sobre MNG se hicieron mediante Docs/CLI y se registran en su auditoría `MONITORIZACION_Y_SNAPSHOTS_DEV_20261214.md`. El [handoff](../engineering/SESSION_HANDOFF.md) contiene los requisitos para iniciar la campaña de IaCoC.

### Entrega OCI y rollback de RC7

- `./scripts/validate.sh`: `V2_VALIDATION_PASS`. Lint, TypeScript, 67 pruebas de workspace, build y 105 escenarios Playwright. En cinco viewports se ejercitaron el workspace de KVM y el ancho de Operations. Vite mantiene el aviso por el tamaño del chunk inicial y ESLint mantiene el aviso de Fast Refresh en `evidence.tsx`.
- `./scripts/validate-persistence.sh`: `V2_PERSISTENCE_PASS`, 41 pruebas BFF. El caso de integración cubre los métodos upstream, sesión, rol, CSRF, idempotencia, PROD, contrato, redacción y autorización tras el traspaso.
- `npm run generate:api` y `npm run contract:drift` en el runner, con el OpenAPI auditado y la URL efectiva DEV respectivamente: `OPENAPI_GENERATION_PASS` y `OPENAPI_DRIFT_CLEAR`.
- Commit funcional `86d9086af3db636d217018bfaed4765a0308c018` en `feat/iacoc-hpanel-evolution`, verificado con `git ls-remote`. Tag OCI `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.7-86d9086af3db636d217018bfaed4765a0308c018` construido con `git archive` y `docker buildx build --platform linux/amd64 --target production --push`.
- El Registry confirmó el índice y el manifiesto `linux/amd64` `sha256:0a63876f7ffc93f9e62a3461b9862c7e344944aef6394b4599893f0f25a67150`. `docker pull --platform linux/amd64` por digest, etiquetas OCI, verificación de exclusión de pruebas y smoke sobre el digest publicado aprobaron. El smoke aislado recibió HTTP 200 en health, readiness y SPA y HTTP 401 en las APIs operativas sin sesión.
- `docker compose -f deploy/portainer/docker-compose.yml config` resolvió el digest, filesystem de solo lectura, `proxy_network`, router `websecure` con TLS y ausencia de puertos publicados. El [preflight de Portainer](#validación-de-entrega-y-portainer) sigue aplicando al redeploy manual.
- `docker compose -f deploy/certification/docker-compose.yml up -d --wait` actualizó el laboratorio local. Se verificaron los mismos volúmenes `iacoc-dev-certification_data` e `iacoc-dev-certification_keyring`, liveness, readiness, login del administrador mediante Chromium y preparación del conector DEV. La API autenticada devolvió cero conexiones después de la actualización.

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:d8a2d06c6422bf1d6afa7570cc5c4dc092989065ab4b9eabfdec94bf238e26fa
```

Guarda el digest efectivo anterior para revertir Portainer. Si el anterior es RC6, restaura `scm.cyberfuel.com/cyberfuel/iacoc@sha256:d0032d1e91ed9f7cca40cdf0dfa92e1db5fbbda693051118f0e7942faf9c0ca9`. En el laboratorio usa ese digest como `IACOC_CERT_IMAGE` y vuelve a iniciar el servicio con su IP DEV aprobada. Conserva el volumen SQLite y el keyring por separado durante ambos procedimientos. RC7 conserva el esquema SQLite de RC6.
