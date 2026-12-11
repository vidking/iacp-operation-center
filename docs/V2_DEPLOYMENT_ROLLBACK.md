# Publicación y rollback de IACoC V2

## Estado de esta candidata

La candidata pasó validación en Docker y su imagen OCI está publicada y
verificada por digest. No hay un entorno aislado de IACoC configurado. El
Compose empresarial versionado declara el host `iacoc.cyberfuel.com`; la Stack
no se desplegó ni modificó. El usuario hará el redeploy manual en Portainer.

### Imagen publicada para actualizar manualmente

- Commit funcional / `org.opencontainers.image.revision` / `VCS_REF`:
  `6d668aec3075267359366a0e80f3251d7eab869d`
  (`feat(provisioning): add unified cloud marketplace wizard`).
- Tag: `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.2-6d668aec3075267359366a0e80f3251d7eab869d`.
- Digest del índice OCI verificado en el Registry:
  `sha256:126dd0b9bbb53b24d65dbdfe84ae1ed0f55acc34b456132785c15f29b584f637`.
- Manifiesto de la plataforma `linux/amd64`:
  `sha256:8b017b8a2d67cd36c6235a7df5f458a2b2a6496de155d7d103636aa3e1f8d8db`.
- Valor recomendado para la variable de Stack `IACOC_IMAGE`:
- `scm.cyberfuel.com/cyberfuel/iacoc@sha256:126dd0b9bbb53b24d65dbdfe84ae1ed0f55acc34b456132785c15f29b584f637`.
- Pull autenticado por el digest del índice: PASS. La etiqueta de la imagen
  confirma `linux/amd64`, versión `2.0.0-rc.2` y la revisión funcional completa.
- Smoke del contenedor final, red Docker `none`, root filesystem de solo
  lectura, `LIVE_ENABLED=false`: `/health/ready`, `/health/live` y `/`
  devolvieron HTTP 200. El contenedor efímero se detuvo y eliminó.
- Verificación gráfica nativa: `NOT TESTED`; este host no expone X11 ni
  Wayland. Las 89 pruebas Playwright pasan, pero no son una sesión GUI manual.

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

Al actualizar Portainer, conserva la imagen/digest anterior en el historial de
la Stack como rollback. Mantén `LIVE_ENABLED=false` hasta registrar una
conexión DEV autorizada desde la GUI y completar la lectura real aprobada.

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
APP_VERSION=2.0.0-rc.2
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
   `scm.cyberfuel.com/cyberfuel/iacoc@sha256:9c8f6769ce135d2a2f6e1503468ee8192226b51ec68d80f7774bc02183e49a48`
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
