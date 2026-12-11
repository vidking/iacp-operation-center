# Publicación y rollback de IACoC V2

## Estado de esta candidata

La candidata pasó validación en Docker y su imagen OCI está publicada. No hay
un entorno aislado de IACoC configurado. El Compose empresarial versionado
declara el host `iacoc.cyberfuel.com`; la Stack no se desplegó ni modificó.
El usuario hará el redeploy manual en Portainer.

### Imagen publicada para actualizar manualmente

- Commit funcional: `28bf4cd` (`feat(operations): add IACP test campaign management`).
- `org.opencontainers.image.revision` / `VCS_REF` del artefacto:
  `a8cad4f699cc5ee33679d3eea2aa92ded117a43e`.
- Tag: `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.1-a8cad4f699cc5ee33679d3eea2aa92ded117a43e`.
- Digest verificado en el Registry, plataforma `linux/amd64`:
  `sha256:9c8f6769ce135d2a2f6e1503468ee8192226b51ec68d80f7774bc02183e49a48`.
- Valor recomendado para la variable de Stack `IACOC_IMAGE`:
  `scm.cyberfuel.com/cyberfuel/iacoc@sha256:9c8f6769ce135d2a2f6e1503468ee8192226b51ec68d80f7774bc02183e49a48`.
- Runtime local de la imagen, red Docker `none`, `LIVE_ENABLED=false`:
  `/health/live`, `/health/ready` y `/` devolvieron HTTP 200. El contenedor de
  smoke se detuvo y eliminó automáticamente.
- Verificación gráfica nativa: `NOT TESTED`; este host no expone X11 ni
  Wayland. Las 87 pruebas Playwright pasan, pero no son una sesión GUI manual.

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

En la Stack `iac-oc`, confirma que la variable `IACOC_IMAGE` resuelva al digest
arriba. Si el error de despliegue todavía nombra `iacp-operation-center`, la
Stack continúa usando la referencia anterior y no aplicó el digest nuevo. La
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
APP_VERSION=2.0.0-rc.1
VCS_REF="$(git rev-parse HEAD)"
docker buildx build --platform linux/amd64 --target production \
  --build-arg "APP_VERSION=${APP_VERSION}" \
  --build-arg "VCS_REF=${VCS_REF}" \
  --tag "scm.cyberfuel.com/cyberfuel/iacoc:${APP_VERSION}-${VCS_REF}" \
  --push .
```

El digest de esta candidata ya está registrado arriba. Usa el digest nuevo en
`IACOC_IMAGE` y conserva el anterior como referencia de rollback. Publicar una
imagen no acredita una conexión empresarial ni despliega una Stack.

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
2. Reasigna el digest OCI anterior en la Stack aislada y vuelve a desplegarla.
3. Conserva los volúmenes actuales hasta confirmar la salud de la versión
   anterior. Si la candidata aplicó una migración SQLite incompatible, restaura
   la copia de SQLite y el keyring V2 que corresponda a esa copia; no mezcles
   pares de respaldos.
4. Comprueba `/health/live`, readiness y una lectura local sin conexión remota.
5. Registra digest nuevo/anterior, SHA, tiempos, resultado y cualquier operación
   remota incierta. No borres recursos IACP como parte del rollback de IACoC.

No hay rollback de runtime que ejecutar mientras no exista un despliegue
aislado. Ninguna Stack productiva se modificó en esta misión.
