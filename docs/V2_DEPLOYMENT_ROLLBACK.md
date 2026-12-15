# Publicación y rollback de IACoC V2

La candidata del portal reconstruido es [RC8](validation/CLOUD_PORTAL_REBUILD.md#validación-publicación-y-rollback). Su baseline y rollback directo es [RC7](validation/HPANEL_CERTIFICATION.md#entrega-oci-y-rollback-de-rc7).

La entrega anterior está en [RC5, fase II](validation/HPANEL_PHASE_II.md#entrega-oci-200-rc5). Incluye el digest para Portainer, el rollback y la clasificación de evidencia física.

La entrega de hPanel Evolution `2.0.0-rc.4` tiene su [propia ficha de certificación, digest y procedimiento de Portainer](validation/HPANEL_CERTIFICATION.md). Esta página conserva la entrega histórica `2.0.0-rc.3`.

## Estado de esta candidata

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
