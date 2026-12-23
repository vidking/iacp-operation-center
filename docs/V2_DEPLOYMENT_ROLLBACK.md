# Publicación y rollback de IACoC V2

La candidata QA más reciente es **2.0.0-rc29-qa-0149a3f**. El usuario realizará cualquier redeploy empresarial manual; este documento no modifica ni actualiza Portainer.

## Rollback RC34 a RC33

Imagen anterior: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:e9ae2f9c1638ae56fac00dba0dd45a73fb2a33974c90b7516970483d288d4101`. RC34 no cambia el esquema de SQLite ni el keyring.

## Rollback RC33 a RC32

Imagen anterior: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:57acbf92c97fd5be1af06c88e8c554839d7a59e4b78251d1cd731c086ef4c87b`. RC33 no cambia el esquema de SQLite ni el keyring.

## Rollback RC32 a RC31

Imagen anterior: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:e554b405499b89e9757186e13d9a816ad156163ab5e6e6402d407f897a328f93`. RC32 no cambia el esquema de SQLite ni el keyring.

## RC31 · portal solo hPanel

- Rollback a RC30: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:ff6cce1fe688f92e4ee473603440ea631934cd16adf9eff2080d3cfd9709369c`, recreando solo `portal` y conservando SQLite y keyring.
- RC31 añade `connections.owner_tenant`. RC30 ignora la columna; no hace falta revertir la base.

## RC30 QA · paridad hPanel y credenciales

- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:ff6cce1fe688f92e4ee473603440ea631934cd16adf9eff2080d3cfd9709369c` (linux/amd64, tag `2.0.0-rc30-qa-72cd50f`).
- Rollback a RC29: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:570eb1cb8e8cba523ae07a1796c8ac76323a49f5a68770b70db7c875a6dba4e9`, recreando solo el servicio `portal` y conservando los volúmenes SQLite y keyring.

## RC29 QA · acceso y credenciales

- Commit funcional `0149a3f9a418277fc56b03066c0f7eb6f5d81f38`, tag `2.0.0-rc29-qa-0149a3f`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:570eb1cb8e8cba523ae07a1796c8ac76323a49f5a68770b70db7c875a6dba4e9`. Manifiesto linux/amd64 `sha256:fca419036aa282108ba838d0936502308e08b210866b3eba8c1fdea6354af3e8`.
- Arranque por digest comprobado sobre el laboratorio existente, con SQLite y keyring preservados. `/`, `/health/live` y `/health/ready` devolvieron HTTP 200. El API sin sesión devolvió HTTP 401.
- En Portainer, el usuario puede actualizar manualmente solo `IACOC_IMAGE`. Para volver a RC28, restaurar `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:f2ea9ef2e6b769b5f2d3ba29e88d6b25c897ac41de47cf4c5e3aa9730c4af38e` y redeplegar con la misma configuración y montajes.
- En el laboratorio, la reversión usa el manifiesto local de aceptación y el digest de RC28. El comando recrea solo el contenedor.

```sh
IACOC_CERT_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:f2ea9ef2e6b769b5f2d3ba29e88d6b25c897ac41de47cf4c5e3aa9730c4af38e \
  docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc28.compose.json \
  up -d --no-deps --wait portal
```

Los [resultados comerciales](certification/PRODUCT_CERTIFICATION_MATRIX.md) distinguen QA y lecturas LIVE. No se ejecutó una campaña mutativa.

## RC28 QA · sustitución contextual y recuperación

- Commit funcional `c4afe3872a465f5d10a3c9200c06613f6646ccd8`, rama `feat/iacoc-hpanel-visual-rebuild`, tag `2.0.0-rc28-qa-c4afe38`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:f2ea9ef2e6b769b5f2d3ba29e88d6b25c897ac41de47cf4c5e3aa9730c4af38e`. Registry pull autenticado e inspección verificaron linux/amd64, versión RC28 y revisión del commit.
- Laboratorio `http://localhost:5183` healthy con el digest; SQLite y keyring originales conservados. Chromium autenticado verificó inventario, wizard y rutas contextuales de instancia/servicio. El catálogo contextual LIVE mostró los cuatro productos sin selección disponible. No se ejecutaron mutaciones; preflight final encontró ocho jobs activos. Por ello no se declara `LIVE_GUI_MUTATION_PASS` ni `PHYSICAL_PASS`.
- Validación: 160 pruebas de workspace, 131 escenarios Chromium acumulados (siete timeouts iniciales pasaron en repetición acotada; seis regresiones visuales/flujo pasaron tras el último ajuste), persistencia 59/59, lint, tipos, build, matriz y drift OpenAPI aprobados. Ver [detalle y evidencia](integration/RC28_DEV_RECONCILIATION.md).
- Rollback manual empresarial a RC27: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:bbd2ccd7b2eb15b0298b85d3bfb86a8bad8d044f7a46c1d3a6330a21f9ce7f0a`; conservar variables, SQLite y keyring.
- Rollback del laboratorio: `IACOC_CERT_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:bbd2ccd7b2eb15b0298b85d3bfb86a8bad8d044f7a46c1d3a6330a21f9ce7f0a docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc28.compose.json up -d --no-deps --wait portal`. No ejecutar `down -v`. El Compose preserva loopback y ambos volúmenes externos.
- [Evidencia Chromium](evidence/rc28/README.md) · [reconciliación DEV](integration/RC28_DEV_RECONCILIATION.md).

## RC27 QA · catálogo contextual y seguridad

- Commit final `63c3ed302ffadda26f2782d3bb7e457f398b8f9e`, tag Git/OCI `2.0.0-rc27-qa-63c3ed3`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:bbd2ccd7b2eb15b0298b85d3bfb86a8bad8d044f7a46c1d3a6330a21f9ce7f0a`. Manifiesto linux/amd64 `sha256:0cfe0c5b4baecfa9c2fd63b593b68e412ce6d9945951a298a6b6eff55526a7ba`.
- Pull autenticado por digest, metadata OCI, healthy y smoke HTTP verificados en el laboratorio. SQLite y keyring conservados. Validación del runner Docker final: exit 0, 155 workspace, 125/125 Playwright, lint sin warnings, persistencia 59/59, contract drift sin cambios. Auditoría npm de producción 0; cinco avisos exclusivos del runner.
- El digest intermedio 9041298 no se recomienda para esta revisión; el digest final contiene la corrección de las proporciones de logos detectada en la inspección visual real. La evidencia de consumidor sigue acotada a lecturas LIVE del catálogo y formularios.
- Rollback empresarial manual, restaurar `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:37a1fa55839b5eb2063d1c1e41930605dde29d47b6499f6c74f1defc364e6ed5` y redeploy con los montajes originales.
- Rollback laboratorio con la misma referencia en `IACOC_CERT_IMAGE` y `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc27.compose.json up -d --no-deps --wait portal`. Si el archivo temporal ya no existe, reconstruir la configuración desde el contenedor del laboratorio manteniendo el binding loopback y ambos volúmenes externos. No usar down -v.
- [Evidencia](evidence/rc27/README.md) y [matriz de reconciliación](integration/RC27_DEV_RECONCILIATION.md).

## RC26 QA · acciones del propietario y wizard de aplicaciones por schema

- Commit funcional `31e2c8f6ca54e6fa5d71b0beb704ed26f20ce7c9`; rama `feat/iacoc-hpanel-visual-rebuild`; tag Git/OCI `2.0.0-rc26-qa-31e2c8f`.
- OCI index/digest: `sha256:37a1fa55839b5eb2063d1c1e41930605dde29d47b6499f6c74f1defc364e6ed5`; manifiesto `linux/amd64`: `sha256:fc9c88cbf1c6386032c52011858c2b3c0f26ea78f4c239431bac9e5ed87050c8`.
- Valor exacto para configuración manual de Portainer: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:37a1fa55839b5eb2063d1c1e41930605dde29d47b6499f6c74f1defc364e6ed5`.
- El pull autenticado por digest verificó plataforma `linux/amd64`, versión `2.0.0-rc26-qa` y revisión funcional completa `31e2c8f6ca54e6fa5d71b0beb704ed26f20ce7c9`. El laboratorio `localhost:5183` corre ese digest: `/`, `/health/live` y `/health/ready` responden 200; la API protegida sin sesión responde 401. Montajes originales conservados: SQLite `iacoc-acceptance-data` y keyring `iacoc-acceptance-keyring`.
- Validación del commit funcional: `./scripts/validate.sh` PASS (BFF 59, Web 68, API client 12, contracts 14, Playwright 125/125, build/matriz); `./scripts/validate-persistence.sh` PASS (59/59); `npm run contract:drift` reportó sin drift sobre el snapshot DEV observado. El build mostró 12 avisos de vulnerabilidades en dependencias de desarrollo (8 moderadas, 4 críticas) y 1 moderada de runtime; quedan por revisar antes de promoción empresarial.
- Smoke GUI LIVE de lectura en Chromium: catálogo DEV y formularios publicados para Hermes, OpenClaw, n8n y Nextcloud. No se envió aprovisionamiento ni escritura. Las campañas IACP 102/102 certifican el backend solamente; no hubo recurso/despliegue de campaña para certificar la GUI post-entrega. Ver [evidencia de formularios](evidence/rc26/live-wizard/README.md) y [cruce de capacidades](integration/RC26_IACP_CERTIFICATION_CROSSWALK.md).
- **Actualización manual empresarial:** cambiar únicamente `IACOC_IMAGE` al valor por digest indicado, conservar la configuración, volúmenes SQLite y montaje de keyring; no sustituir el resto de variables. Tras actualizar, verificar el digest resuelto, health/readiness y login. Esta guía no autoriza ni ejecuta la modificación de la Stack.
- **Rollback empresarial:** restaurar `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:72f2ad4ab009b35ffacae83c014c195a4f0a8144d2b68a9f131bbcd5094784ef` (RC25) y redeploy manual conservando las mismas variables, SQLite y keyring.
- **Rollback solo del laboratorio** a RC25, sin eliminar ni recrear los volúmenes: `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc24-published.compose.json -f /tmp/iacoc-acceptance-rc25.override.json up -d --no-deps --wait portal`.

La publicación RC26 no representa una actualización de la Stack empresarial ni una certificación física de mutaciones desde IACoC.

## RC25 QA · revelación segura de secretos y capacidades administradas

- Commit funcional `29a7fb2` (`feat(rc25): integrate scoped secret reveal and managed capabilities`), rama `feat/iacoc-hpanel-visual-rebuild`; tag Git/OCI `2.0.0-rc25-qa-29a7fb2`.
- Imagen etiquetada: `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc25-qa-29a7fb2`.
- Índice OCI: `sha256:72f2ad4ab009b35ffacae83c014c195a4f0a8144d2b68a9f131bbcd5094784ef`; manifiesto `linux/amd64`: `sha256:8288209ed5c2601019f95409ee7fb3f95852ee85f282b6cc4bd62700ca8b9853`.
- Valor exacto de imagen por digest: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:72f2ad4ab009b35ffacae83c014c195a4f0a8144d2b68a9f131bbcd5094784ef`.
- Verificación: Registry confirmó manifiesto `linux/amd64`; pull autenticado por digest e inspección confirmaron `org.opencontainers.image.version=2.0.0-rc25-qa` y revisión `29a7fb2`. Smoke aislado con red `none`, rootfs de solo lectura, almacenamiento temporal y `LIVE_ENABLED=false`: `/`, `/health/live`, `/health/ready` HTTP 200; `/api/v2/connections` anónimo HTTP 401.
- Calidad: `./scripts/validate.sh` PASS (134 pruebas de workspace; 124/124 Playwright; build y matriz 116 operaciones/1 pendiente); `./scripts/validate-persistence.sh` PASS 53/53; `npm run contract:drift` contra DEV `OPENAPI_DRIFT_CLEAR` (97 rutas/116 operaciones, SHA-256 `25bc363aec8ec88e8d7de37c229becab3279dd8e399a6c3231de575310a25bdd`). `git diff --check` y escaneo seguro de secretos staged PASS.
- El runner Chromium autenticó en el laboratorio desde Secret Service y consultó el conector DEV: inventario HTTP 200, `items=0`, `total=0`, sin próxima página/filtros y con el conector seleccionado coincidente. No había recursos para revalidar las vistas por producto. La lectura anterior de la sesión vio los cuatro productos Managed con policy y consultas de entorno/proyectos/logs HTTP 200, pero sus valores no se almacenaron. No se ejecutaron mutaciones porque la confirmación de ventana requerida por admisión DEV no estaba disponible. Por tanto esta imagen no reclama `LIVE_GUI_MUTATION_PASS` ni certificación física de esas acciones.
- El laboratorio `http://localhost:5183` ejecuta este digest, está healthy y conserva los volúmenes originales `iacoc-acceptance-data` (SQLite) y `iacoc-acceptance-keyring` (keyring). Chromium confirmó login local, raíz y readiness HTTP 200.
- Actualización empresarial manual: registrar el `IACOC_IMAGE` actualmente desplegado y cambiar solo la variable al valor por digest de RC25; conservar variables de entorno, volúmenes y keyring. Verificar el digest resuelto, `/health/live`, readiness y login. No modificar la Stack desde esta sesión.
- Rollback empresarial: restaurar el `IACOC_IMAGE` previo, RC24 `scm.cyberfuel.com/cyberfuel/iacoc@sha256:7d9483e8e58663203d9b5b407b380673105321f83b53a41e8a8707cbd933eee5`, conservando configuración y volúmenes. Para rollback del laboratorio, sin eliminar volúmenes: `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc24-published.compose.json up -d --no-deps --wait portal`.

La publicación RC25 no acredita una actualización de la Stack empresarial.

## RC24 QA · administración del propietario e integración por operación

## RC24 QA · administración del propietario e integración por operación

- Commit funcional `941ea325563e247bb090cd0fd21b67bc2e1d7a55`, rama `feat/iacoc-hpanel-visual-rebuild`; tag Git/OCI `2.0.0-rc24-owner-admin-qa-941ea32`.
- Imagen: `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc24-owner-admin-qa-941ea32`.
- Índice OCI: `sha256:7d9483e8e58663203d9b5b407b380673105321f83b53a41e8a8707cbd933eee5`; manifiesto `linux/amd64`: `sha256:f428b9a9986e087362c27d096fe904ee4f293ab3cfe3762f319ce8f10eb8831f`.
- Valor exacto para Portainer: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:7d9483e8e58663203d9b5b407b380673105321f83b53a41e8a8707cbd933eee5`.
- Registry confirmó el índice y la plataforma; pull autenticado por digest e inspección confirmaron `linux/amd64`, `org.opencontainers.image.version=2.0.0-rc24-owner-admin-qa` y revisión `941ea325563e247bb090cd0fd21b67bc2e1d7a55`.
- Calidad: `./scripts/validate.sh` PASS (124/124 Playwright); `./scripts/validate-persistence.sh` PASS (52/52 BFF); `npm run contract:drift` consultó OpenAPI DEV desde el runner y obtuvo `OPENAPI_DRIFT_CLEAR` (96 rutas, 115 operaciones, SHA-256 `a7fed731e424194345cbf30f0313667814b5ece0876c868af6b6cadc080a49df`). La matriz por operationId deja una sola operación sin integración: `POST /v1/service-instances/{service_id}/credentials`, cuya respuesta no describe de forma segura el recibo que puede contener secretos.
- Smoke del digest aislado, `--network none`, rootfs read-only, capabilities eliminadas y almacenamiento temporal: `/`, `/health/live`, `/health/ready` HTTP 200 y API de conexiones anónima HTTP 401. Compose empresarial pasó `config --quiet` con placeholders; no se cambió la Stack de Portainer.
- El laboratorio `http://localhost:5183` ejecuta el digest y está healthy. Se conservaron `iacoc-acceptance-data` (SQLite) y `iacoc-acceptance-keyring`; raíz/readiness 200 y API anónima 401. Chromium Playwright recorrió la raíz y `/app/overview`; sin sesión ambos mostraron “Sesión requerida”. Evidencia `LOCAL_OCI · ANÓNIMO`: [captura y alcance](evidence/rc24/README.md). No se reclama GUI LIVE autenticada ni certificación física de estos flujos.
- Rollback empresarial a RC23: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:9e3e4d3403f6b87f8baaaaff49f55e571936a46162584df7c395b1f238eb31a1`. El usuario debe registrar el digest realmente activo antes de cualquier redeploy y conservar configuración, SQLite y keyring.
- Rollback del laboratorio, sin eliminar volúmenes: `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc24-before-published.compose.json up -d --no-deps --wait portal`. Ese Compose restaura la imagen local previa `2.0.0-rc24-local`.
- Handoff actualizado en [SESSION_HANDOFF.md](engineering/SESSION_HANDOFF.md). No se ejecutaron mutaciones DEV ni se modificó PROD, Tailscale, el repositorio IACP o la Stack empresarial.

## RC23 lifecycle QA · acciones del VPS desde resumen, aplicación e inventario

- Commit funcional `c2b7f30002925c401b7f16b345b5be0f6e4145a3`, rama `feat/iacoc-hpanel-visual-rebuild`; tag Git/OCI `2.0.0-rc23-lifecycle-qa-c2b7f30`.
- Índice OCI `sha256:9e3e4d3403f6b87f8baaaaff49f55e571936a46162584df7c395b1f238eb31a`; manifiesto `linux/amd64` `sha256:0bd69c4f3375110ac1bd1d2d73949f29d142bdfe3ec4e9ed2d872a7526b5b60b`. Se comprobó pull autenticado por índice, arquitectura, versión y revisión.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:9e3e4d3403f6b87f8baaaaff49f55e571936a46162584df7c395b1f238eb31a1`.
- La imagen digest arrancó aislada con rootfs read-only, red `none` y almacenamiento efímero: `/`, `/health/live`, `/health/ready` HTTP 200; `/api/v2/connections` sin sesión HTTP 401. `deploy/portainer/docker-compose.yml config --quiet` pasó con placeholders. El laboratorio `localhost:5183` ahora ejecuta el digest nuevo, healthy, con los mismos volúmenes SQLite/keyring; Chromium revalidó la barra desde rutas de servicio, VPS e inventario sin emitir mutaciones.
- `./scripts/validate.sh` PASS, 123/123 Playwright; `./scripts/validate-persistence.sh` PASS, 49/49. La confirmación destructiva, elegibilidad y alcance se verifican en pruebas GUI locales; el recurso LIVE observado está encendido, por lo que no se abrió el diálogo ni se intentó eliminarlo. No se certifica mutación física ni aceptación empresarial.
- Estado empresarial de este corte: `authenticated=false`; la navegación anónima observó `/assets/index-jxB40LNN.js`, pero no pudo determinar la versión semántica. El asset local de la candidata es distinto. El login empresarial queda pendiente de credencial restablecida en el gestor autorizado; no se usaron los valores del archivo de secretos tras el incidente de exposición descrito sin valores en [la auditoría RC23](audits/PORTAL_LIVE_ACCEPTANCE_RC23.md). No se modificó Portainer.
- Rollback: volver a `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:1df52b78b180cafb43ebf10524cb57b855e20160c3ac7bb3b3b8827e47db57dc` y desplegar manualmente conservando configuración, SQLite y keyring. Para revertir solo el laboratorio: `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc23.compose.json up -d --no-deps --wait portal`.

## RC23-QA · auditoría LIVE y ciclo de vida

- Commit funcional `8a88981875052837c95395fc1b8ce103d9f65365`, tag Git/OCI `2.0.0-rc.23-qa-8a88981`.
- Índice OCI `sha256:1df52b78b180cafb43ebf10524cb57b855e20160c3ac7bb3b3b8827e47db57dc`; manifiesto `linux/amd64` `sha256:e081cf427b03d991bfb207e73d29a8139c840f595a8357ae3e9e57d1ed817e04`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:1df52b78b180cafb43ebf10524cb57b855e20160c3ac7bb3b3b8827e47db57dc`.
- Pull autenticado por digest, revisión/arquitectura, ausencia de archivos de secretos, Compose empresarial y readiness comprobados. El laboratorio ejecuta el digest publicado y conserva SQLite y keyring. Chromium autenticado sobre esa imagen repitió la lectura del Hermes real DEV, la comprobación de habilitación de energía y confirmación de borrado sin enviar la mutación, y Review del wizard n8n Managed.
- `validate.sh` PASS, 102 pruebas workspace, 123 Playwright. `validate-persistence.sh` PASS, 47 pruebas. OpenAPI drift PASS. Una ejecución anterior perdió un trace porque runners simultáneos compartían el directorio de salida; la prueba pasó tres repeticiones aisladas y la suite completa aprobó con un solo runner.
- Actualización empresarial manual: registrar el valor anterior de `IACOC_IMAGE` en Portainer, cambiar solo esa variable al digest RC23, conservar configuración, volumen y keyring y verificar readiness. El frontend empresarial observado antes de la actualización coincide con RC21. Rollback al valor previo de la Stack (RC21 publicado `scm.cyberfuel.com/cyberfuel/iacoc@sha256:0301e037550ce14bd698abec74b208d3136919f3dece39c50be456f26c7941c6`). La candidata RC22 también permanece disponible como `scm.cyberfuel.com/cyberfuel/iacoc@sha256:199f40498e2c924d6c81b6f805618b01eb980162a56cc651e21c289bdc0575ac`.
- Rollback del laboratorio: `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-before-rc23-audit.compose.json up -d --no-deps --wait portal`. Se preservan los montajes.
- Certificación QA con lectura real y verificación negativa de ownership. La campaña Managed y reinstalación/eliminación físicas están pendientes de admisión. [Auditoría](audits/PORTAL_LIVE_ACCEPTANCE_RC23.md).

## RC22-QA · dominios/TLS y reinstalación tipados

- Commit funcional `4bb2d8953d320c08755e741bb87f5df6d180b760`; tag Git `2.0.0-rc.22-qa-4bb2d89`; rama `feat/iacoc-hpanel-visual-rebuild`.
- Tag OCI: `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.22-qa-4bb2d89`.
- Índice OCI `sha256:199f40498e2c924d6c81b6f805618b01eb980162a56cc651e21c289bdc0575ac`; manifiesto linux/amd64 `sha256:1cdb93afafba4b67bb1f09a0c3b667258f1e4b0e01e2bffe479489b5f4a92ecf`.
- Valor por digest: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:199f40498e2c924d6c81b6f805618b01eb980162a56cc651e21c289bdc0575ac`.
- Pull e inspección del Registry confirmaron `linux/amd64`, versión `2.0.0-rc.22-qa` y la revisión completa. Smoke efímero por digest con `LIVE_ENABLED=false`, red `none`, rootfs read-only y almacenamiento temporal: `/`, `/health/live`, `/health/ready` HTTP 200; `/api/v2/connections` sin sesión HTTP 401. Contenedor retirado al terminar.
- Validaciones: `./scripts/validate.sh` PASS (123/123 Playwright); `./scripts/validate-persistence.sh` PASS (47/47); `npm run contract:drift` `OPENAPI_DRIFT_CLEAR`; Compose empresarial `config --quiet`, `git diff --check` y escaneo del diff PASS. Las capturas de [evidencia RC22](evidence/rc22/README.md) son fixtures QA, no certificación DEV ni aprobación visual.
- La lectura DEV de rutas se realizó con el laboratorio RC21 antes de construir RC22. No se ejecutó una operación LIVE ni se actualizó el laboratorio durante este corte. El procedimiento de campaña exige ventana mutativa libre confirmada y no llegó esa confirmación. No se accedió ni modificó Portainer, PROD, Tailscale o el repositorio IACP. El usuario mantiene la actualización empresarial manual.
- Rollback inmediato RC21: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:0301e037550ce14bd698abec74b208d3136919f3dece39c50be456f26c7941c6`. Conservar los volúmenes SQLite y keyring existentes; no eliminar datos para revertir.
- Handoff, límites de certificación, drift y dependencias de Claude: [SESSION_HANDOFF.md](engineering/SESSION_HANDOFF.md), [matriz de brechas](integration/HPANEL_API_GAP_ANALYSIS.md) y [auditoría de rutas](audits/PORTAL_ROUTE_AUDIT_RC22.md).

## RC21-QA · centros especializados de aplicaciones y actualización del laboratorio

- Commit funcional `902e84c1f8071459738817d9d599fdce92dd40aa`, tag Git `2.0.0-rc.21-qa-902e84c` y tag OCI `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.21-qa-902e84c`.
- Índice OCI `sha256:0301e037550ce14bd698abec74b208d3136919f3dece39c50be456f26c7941c6`; manifiesto `linux/amd64` `sha256:15022f091e720947050c1174cdc782ab778ef29c4c3f867416f2b2982620df4a`. `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:0301e037550ce14bd698abec74b208d3136919f3dece39c50be456f26c7941c6`.
- Inspección Registry por tag/digest y pull por digest PASS; labels OCI (`version=2.0.0-rc.21-qa`, `revision=902e84c`) y arquitectura `linux/amd64` coinciden con el commit.
- Smoke del digest exacto con red `none`, rootfs de solo lectura, almacenamiento SQLite temporal, sin keyring empresarial y `LIVE_ENABLED=false`: `/`, `/health/live`, `/health/ready` HTTP 200; `/api/v2/connections` anónimo HTTP 401. El contenedor efímero se eliminó.
- Laboratorio `http://localhost:5183` actualizado al digest final; contenedor healthy, `/` y readiness HTTP 200, API anónima HTTP 401. Se preservaron los volúmenes `iacoc-acceptance-data` y `iacoc-acceptance-keyring`, además de las copias separadas `iacoc-acceptance-rc21-backup-data` y `iacoc-acceptance-rc21-backup-keyring`.
- Rollback del laboratorio RC20: `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc20.compose.json up -d --no-deps --wait portal`. Mantiene los volúmenes existentes; no eliminar volúmenes para revertir. El Compose local RC21 final está en `/tmp/iacoc-acceptance-rc21-r2.compose.json`.
- Calidad: `./scripts/validate.sh` PASS (93 pruebas de workspace y 123/123 E2E); `./scripts/validate-persistence.sh` PASS (46/46); Compose de `deploy/portainer/docker-compose.yml` pasó `config --quiet` con interpolaciones de prueba. `git diff --check`, escaneo preventivo de credenciales y `npm run contract:drift` PASS, OpenAPI DEV SHA-256 `760da19e011bac152dfb9bb4f1b5a1a31d57fb7c9d0cc493e704a65385b73ff2`.
- Evidencia fixture Chromium clara/graphite a 1440 × 900 en [evidencia RC21](evidence/rc21/README.md). No representa datos LIVE ni aprobación visual. Login local recuperado y autenticado; el inventario DEV no publicó Hermes para el filtro, por lo que no se hizo campaña mutativa ni certificación física. Dependencias en [SESSION_HANDOFF.md](engineering/SESSION_HANDOFF.md) y [matriz de brechas](integration/HPANEL_API_GAP_ANALYSIS.md).
- Portainer no se accedió ni modificó. El usuario aplicará manualmente el nuevo `IACOC_IMAGE`. No se modificaron PROD, Tailscale, recursos empresariales ni el repositorio del Control Plane.

## RC20-QA · integración de releases y workspaces contextuales

- Commit funcional `bffab7fd1df7f5b4aaddbe40db1ed5de274b3fd8` y tag Git `2.0.0-rc.20-qa-bffab7f`.
- Tag OCI `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.20-qa-bffab7f`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:3361c3748c93bb104255a3cee48ae8540b440f586422c43d1aba0d80fedc28b0` (índice OCI).
- Manifiesto de plataforma `linux/amd64`: `sha256:fcce56624f33448875affff8c241ea033393d4722611a0d040b3d21eabb43a6d`. Pull autenticado y etiquetas `org.opencontainers.image.version=2.0.0-rc.20-qa`, `revision=bffab7f` verificados.
- Smoke sobre el digest publicado: contenedor efímero, red `none`, rootfs de solo lectura, SQLite temporal, sin keyring montado y `LIVE_ENABLED=false`. `/`, `/health/live` y `/health/ready` devolvieron HTTP 200; `/api/v2/connections` anónimo devolvió HTTP 401. El contenedor se eliminó al terminar.
- `./scripts/validate.sh`: PASS; lint, TypeScript, build, suites workspace y 122/122 Playwright. `./scripts/validate-persistence.sh`: 46/46. Drift OpenAPI: `OPENAPI_DRIFT_CLEAR`, DEV SHA-256 `0ce0db51d804355bf241948071aba28fb4a7977e82a5adf505f63134179515c9`. Compose empresarial pasó `config --quiet`; no se modificó ninguna Stack.
- El adaptador integra los endpoints publicados de releases de Hermes. Se recuperaron selectivamente del stash RC19 la administración contextual y el panel de releases; el stash se conserva intacto. Se retiraron el dashboard sin ruta, el placeholder genérico y el modal duplicado de detalle de aplicación. La auditoría de rutas documenta los componentes efectivamente activos y las capacidades pendientes.
- Evidencia de rutas renderizadas con fixtures QA, nunca con inventario LIVE: [capturas RC20](evidence/rc20/README.md) y [auditoría de rutas](audits/PORTAL_ROUTE_AUDIT_RC20.md). Es evidencia de regresión funcional, no `VISUAL_APPROVED`.
- Portainer no se inspeccionó: no había sesión de navegador visible ni URL del panel en el repositorio. La comparación de assets públicos confirma RC19, pero no determina el digest actualmente configurado en la Stack. No se hizo redeploy; el usuario conserva la actualización manual.
- El laboratorio local conserva los volúmenes SQLite/keyring y continúa con RC19. La autenticación local de aceptación respondió `401 AUTH_INVALID`; no se restableció el usuario ni se rotaron credenciales. Certificación GUI autenticada, mutaciones Managed, aceptación visual y física quedan pendientes.
- Rollback QA a RC19: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:80b731ec17ef2342d4e65838aabeadb11676cd8d135d2fa850e0ea52daf62a0d`. Mantener los volúmenes SQLite y keyring existentes. Esta referencia no ordena modificar Portainer empresarial.

## RC19-QA · Reconstrucción de entorno, Compose y registros

- Commit funcional `6b691c2555ce73670ec219953ae222318e53ca39` y tag Git/OCI `2.0.0-rc.19-qa-6b691c2`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:80b731ec17ef2342d4e65838aabeadb11676cd8d135d2fa850e0ea52daf62a0d`.
- Manifiesto `linux/amd64` `sha256:252adfe6ca2073602e18c776ecd6e1ce83a36e10f88bbfbb48a4925ecf8adf89`.
- Pull autenticado y smoke aislado por digest con LIVE deshabilitado. Login y health respondieron HTTP 200 y la API anónima respondió HTTP 401. Chromium recorrió Variables y Registros desde un VPS con respuestas fixture. El laboratorio en `http://localhost:5183` quedó en el mismo digest, con readiness 200, acceso público Chromium y los montajes previos.
- Compose empresarial validado mediante `config --images` con un valor de interpolación de prueba para la ruta del keyring. En Portainer sustituir solo `IACOC_IMAGE`, conservar los montajes y comprobar digest y readiness tras el redeploy manual. La candidata queda disponible para evaluación QA. [Evidencias y estado de certificación](evidence/rc19-reconstruction/README.md).
- Rollback manual a `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:ea091a0760cc376671f69b4cc8a66550d471e3976fe77d2d2a1d76e1c7c3df50`, con los mismos volúmenes. En el laboratorio, usar `docker compose -p iacoc-acceptance -f /tmp/iacoc-acceptance-rc18.compose.json up -d --no-deps --wait portal`.

## RC18-QA

- Commit funcional `6509bb70f44a4827528c0dfaa9b8491ed3433a43` y tag Git/OCI `2.0.0-rc.18-qa-6509bb7`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:ea091a0760cc376671f69b4cc8a66550d471e3976fe77d2d2a1d76e1c7c3df50`.
- Manifiesto `linux/amd64` `sha256:1325373965888f9451058c4c09cf85ea7176586e3311dc8731d2ecaf85bc80bd`.
- Pull autenticado, readiness HTTP 200, API sin sesión HTTP 401 y Chromium sobre el digest aprobados. El smoke usó SQLite temporal y LIVE deshabilitado.
- Para la actualización manual en Portainer, cambia `IACOC_IMAGE` y comprueba el digest y readiness después del redeploy. El rollback usa RC17 con los montajes originales: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:e760b4652cab695e68f10362d5ae9760bb94d128be1166eeaca079ea3b2be66e`.

## RC17-QA

- Commit funcional: `f757f1f90f655fed866f284a1a997beb63c572f9`.
- Tag Git y OCI: `2.0.0-rc.17-qa-f757f1f`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:e760b4652cab695e68f10362d5ae9760bb94d128be1166eeaca079ea3b2be66e`.
- Manifiesto `linux/amd64`: `sha256:07d1c0f979b3715ee9bc80d81b45f082ab537a1aa6fbdc5c1a8e0c6126544b13`.
- Pull autenticado, smoke HTTP y login público por Chromium aprobados. La certificación Managed en DEV está pendiente. [Handoff](engineering/SESSION_HANDOFF.md).

Para probar RC17 en Portainer, cambia `IACOC_IMAGE` al valor anterior y verifica el digest y readiness tras el redeploy. El rollback consiste en restablecer `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:a88ac6218f43c5678e6a69f7028846bca4c3bbb9a8deca2098cd2d48cf52d166` y volver a desplegar con los montajes existentes.

## RC16-QA · 15 de diciembre de 2026

RC16 es una imagen QA publicada para revisión manual. Pasó validación local, pull autenticado y smoke HTTP aislado por digest. No representa aceptación visual final, certificación física contra recursos DEV ni autorización GA. El usuario actualizará Portainer manualmente; ninguna Stack empresarial se modificó.

- Rama: `feat/iacoc-hpanel-visual-rebuild`.
- Commit fuente y etiqueta `org.opencontainers.image.revision`: `dd6e55bacda8a42dfc9693bddca79713c0884bad`.
- Tag Forgejo: `2.0.0-rc.16-qa-dd6e55b`.
- Tag OCI: `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.16-qa-dd6e55b`.
- Digest del índice OCI: `sha256:a88ac6218f43c5678e6a69f7028846bca4c3bbb9a8deca2098cd2d48cf52d166`.
- Manifiesto `linux/amd64`: `sha256:60243f9d8d1e70ae813d8f42e0b568b9baa2ec2f0d0f665f20a0dbe7b41b1c31`.
- `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:a88ac6218f43c5678e6a69f7028846bca4c3bbb9a8deca2098cd2d48cf52d166`.
- Pull autenticado por digest: PASS. Inspección remota confirmó `linux/amd64`, versión `2.0.0-rc.16-qa` y revisión fuente indicada.
- Smoke efímero con red Docker `none`, rootfs de solo lectura, almacenamiento temporal y `LIVE_ENABLED=false`: `/`, `/health/live`, `/health/ready` devolvieron HTTP 200; `/api/v2/connections` anónimo devolvió HTTP 401. El contenedor se eliminó al terminar. La navegación Chromium al listener efímero no completó (`ERR_ABORTED`); no se cuenta como GUI smoke del digest.
- `./scripts/validate.sh`: PASS, 46 pruebas de workspace y 122 escenarios Playwright; `./scripts/validate-persistence.sh`: PASS, 46 pruebas; drift del OpenAPI frente al snapshot DEV RC16: `OPENAPI_DRIFT_CLEAR`. Hay una advertencia de ESLint Fast Refresh y advertencias de tamaño del bundle.
- Las capturas de [evidencia RC16](evidence/rc16-docker/README.md) son fixtures locales. `VISUAL_PASS`, `LIVE_GUI_READ_PASS`, `LIVE_GUI_MUTATION_PASS` y `PHYSICAL_PASS` siguen pendientes.

### Rollback y prueba en Portainer

El rollback inmediato es RC15: `IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:281e2a1da584be24a26010413d452db5ca9920c915ce30ddde73ee64d5dea481` (tag `2.0.0-rc.15-qa-8a7acdd`). La inspección del Registry confirmó su manifiesto `linux/amd64`.

En Portainer, conserva la Stack y sus variables y cambia únicamente `IACOC_IMAGE` al digest RC16 indicado arriba. Usa el registro `scm.cyberfuel.com` autenticado con credencial de lectura de paquetes. Verifica que el Compose tome la imagen desde `IACOC_IMAGE`, que el contenedor resuelva al digest exacto y que readiness quede saludable. Para volver atrás, restaura el valor RC15 anterior. No introduzcas el Bearer DEV en Compose o en el navegador; no cambies LIVE/PROD ni el keyring empresarial como parte de esta revisión QA.

## Registro histórico — RC3

La candidata pasó validación en Docker y su imagen OCI está publicada y
verificada por digest. No hay un entorno aislado de IACoC configurado. El
Compose empresarial versionado declara el host `iacoc.cyberfuel.com`; la Stack
no se desplegó ni modificó. La imagen queda lista para el redeploy manual que
el usuario realizará en Portainer.

### Imagen publicada para actualizar manualmente

- Commit funcional / `org.opencontainers.image.revision` / `VCS_REF`:
  `d9fd2ec138805ef5d819e91a967adf814b330eed`
  (`fix(provisioning): honor confirmed partial LIVE DEV scopes`).
- Tag: `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.3-d9fd2ec138805ef5d819e91a967adf814b330eed`.
- Digest del índice OCI verificado en el Registry:
  `sha256:0b823b1b39de1321c3581cd96baedae11a6c95516bea8c6c2e5858002293284f`.
- Manifiesto de la plataforma `linux/amd64`:
  `sha256:cc361c2ffb030f7e41ff644f157bd1d8564a188bef82670108f10b524bc939b0`.
- Valor recomendado para la variable de Stack `IACOC_IMAGE`:
  `scm.cyberfuel.com/cyberfuel/iacoc@sha256:0b823b1b39de1321c3581cd96baedae11a6c95516bea8c6c2e5858002293284f`.
- Pull autenticado por el digest del índice: PASS. La etiqueta de la imagen
  confirma `linux/amd64`, versión `2.0.0-rc.3` y la revisión funcional completa.
- Smoke del contenedor final, red Docker `none`, root filesystem de solo
  lectura, `LIVE_ENABLED=false`: `/health/ready`, `/health/live` y `/`
  devolvieron HTTP 200. El contenedor efímero se detuvo y eliminó.
- GUI remota Chromium: PASS para reproducir el bloqueo anterior en solo lectura;
  no se envió una mutación. La verificación post-redeploy queda pendiente.
- `./scripts/validate.sh`: PASS; 90 E2E. `validate-persistence.sh`: PASS,
  38 pruebas. La evidencia está en
  `docs/audits/IACOC_LIVE_GUI_DIAGNOSIS_2026-12-11.md`.

### Preparar el pull privado en Portainer

El Registry de Forgejo requiere autenticación para este paquete: una consulta
anónima del digest devolvió HTTP 401. En Portainer registra `scm.cyberfuel.com`
como Custom Registry con un token Forgejo limitado a lectura de paquetes
(`read:package`) y selecciona esa Registry al desplegar la Stack. No incluyas
el token en Compose, `stack.env`, Git ni en este documento. La guía de
[Forgejo Container Registry](https://forgejo.org/docs/v15.0/user/packages/container/)
describe el login para pulls privados; el alcance
[`read:package`](https://forgejo.org/docs/v15.0/user/authentication/token-scope/)
permite descargar paquetes.

En Portainer, abre la Stack `iac-oc`, conserva las demás variables y define
`IACOC_IMAGE` exactamente con el valor por digest indicado arriba. Confirma que
la Stack use la Registry `scm.cyberfuel.com` autenticada y ejecuta el redeploy.
El Compose versionado toma la imagen de `${IACOC_IMAGE:?...}`, por lo que no hay
que editar un nombre de imagen distinto en el servicio. Tras el redeploy,
confirma en el contenedor que la imagen resuelta tenga el digest esperado y
revisa `/health/live` y readiness. Si el error todavía nombra
`iacp-operation-center`, inspecciona el Compose efectivo de la Stack y corrige
la referencia que siga usando el nombre antiguo. La
[guía de Stacks de Portainer](https://docs.portainer.io/user/docker/stacks/add)
explica cómo configurar variables y seleccionar registries para el despliegue.

Antes del redeploy, conserva el digest previo indicado en rollback. No cambies
el valor actual de `LIVE_ENABLED` ni la configuración de otras conexiones. La
GUI ya tiene una conexión DEV autorizada en LIVE; PROD permanece bloqueado por
la aplicación. Tras el redeploy, verifica que el wizard muestre la fuente DEV
`active-partial · LIVE` sin el aviso incorrecto y que el botón de despliegue se
habilite al completar el formulario.

El repositorio no contiene workflow de Forgejo Actions. La cadena documentada
Forgejo Actions → OCI Registry → Portainer aún no está automatizada aquí. El
manifiesto de Portainer requiere una imagen OCI por digest y no publica puertos.

## Requisitos para un despliegue aislado

Antes de preparar una Stack paralela, el responsable del entorno debe
proporcionar y verificar:

- Hostname aislado y certificado TLS válido para esa URL.
- Red externa y entrypoint aprobados en el proxy existente.
- Stack/volúmenes separados de producción, sin reutilizar SQLite, sesiones ni
  keyring empresarial.
- Keyring V2 aprovisionado fuera del repositorio y de la base de datos, con
  respaldo independiente.
- Imagen linux/amd64 identificada por commit SHA y digest OCI inmutable.
- `PUBLIC_ORIGIN`, regla del proxy y allowlist ajustadas al destino aislado.
- `LIVE_ENABLED=false` hasta disponer de TLS válido, conexión DEV autorizada y
  pruebas reales de lectura.

El compose `deploy/portainer/docker-compose.yml` no es una plantilla aislada:
su host, origen y regla del router son productivos. Este documento no autoriza
a cambiar esos valores en la Stack empresarial ni a instalar recursos de proxy.

## Preparación de imagen

Para construir una release linux/amd64 reproducible en otra revisión validada:

```sh
APP_VERSION=2.0.0-rc.3
VCS_REF="$(git rev-parse HEAD)"
docker buildx build --platform linux/amd64 --target production \
  --build-arg "APP_VERSION=${APP_VERSION}" \
  --build-arg "VCS_REF=${VCS_REF}" \
  --tag "scm.cyberfuel.com/cyberfuel/iacoc:${APP_VERSION}-${VCS_REF}" \
  --push .
```

La publicación de esta candidata está registrada arriba. Usa el digest nuevo
en `IACOC_IMAGE` y conserva el digest anterior como referencia de rollback.
Publicar una imagen no acredita una conexión empresarial ni despliega una
Stack.

## Preflight y verificación

1. Ejecuta `./scripts/validate.sh` y `./scripts/validate-persistence.sh` en
   Docker. Revisa `git diff --check`, Compose y el escaneo de secretos.
2. Confirma que el digest está disponible en el Registry y que corresponde al
   commit esperado.
3. Verifica en el destino el hostname aislado, certificado, red externa,
   entrypoint, límites y bind mount de keyring; no infieras estos datos desde
   la configuración local.
4. Respalda SQLite y keyring por separado siguiendo el runbook del destino.
   No copies credenciales Bearer a variables del navegador, comandos o logs.
5. Despliega solo la Stack aislada con la imagen fijada por digest y LIVE
   deshabilitado.
6. Verifica desde el runtime aislado `/health/live`, readiness, versión/commit,
   login administrativo provisionado por el proceso autorizado y ausencia de
   rutas o escrituras a producción.
7. Habilita lecturas DEV únicamente después de restablecer TLS público y
   registrar por GUI una conexión Bearer autorizada. Certifica cada mutación
   con recursos nuevos de la campaña y evidencia del resultado final.

La Stack de producción debe conservar su imagen, datos, keyring y configuración
durante esta validación.

## Rollback

1. Si falla readiness o la verificación funcional aislada, deshabilita LIVE en
   esa Stack y detén su tráfico por el mecanismo existente del entorno.
2. Reasigna el digest OCI previo
   `scm.cyberfuel.com/cyberfuel/iacoc@sha256:126dd0b9bbb53b24d65dbdfe84ae1ed0f55acc34b456132785c15f29b584f637`
   en la Stack aislada y vuelve a desplegarla.
3. Conserva los volúmenes actuales hasta confirmar la salud de la versión
   anterior. Si la candidata aplicó una migración SQLite incompatible, restaura
   la copia de SQLite y el keyring V2 que corresponda a esa copia; no mezcles
   pares de respaldos.
4. Comprueba `/health/live`, readiness y una lectura local sin conexión remota.
5. Registra digest nuevo/anterior, SHA, tiempos, resultado y cualquier operación
   remota incierta. No borres recursos IACP como parte del rollback de IACoC.

No hay rollback de runtime que ejecutar mientras no exista un despliegue
aislado. Ninguna Stack productiva se modificó en esta misión.


## RC34-QA desplegada (2026-12-23)

- Commit funcional `5b705d7`, tag `2.0.0-rc34-qa-5b705d7`.
- Imagen `scm.cyberfuel.com/cyberfuel/iacoc@sha256:44eeb0e89b9996af4794a31bc75dbf509cea2bbd688b3d27bfc8a2edb099abce` (linux/amd64).
- Desplegada en el laboratorio local y en el Stack `iac-oc` (Portainer, id 33, endpoint 3). Solo cambiaron `IACOC_IMAGE` e `IACOC_IMAGE_DIGEST`; contenedor sano y `/health/ready` 200.
- Retorno del Stack: RC32 `sha256:57acbf92c97fd5be1af06c88e8c554839d7a59e4b78251d1cd731c086ef4c87b` (era la que corría).
- Validación oficial: 101 escenarios; persistencia en verde; auditoría visual 8/8 sin hallazgos.
- Sin verificar: comparación en el portal real con sesión iniciada, certificación LIVE y de credenciales. No certificada comercialmente.
- No se sincronizó el espejo público de GitHub.
