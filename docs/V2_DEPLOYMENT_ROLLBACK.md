# Publicación y rollback de IACoC V2

## Estado de esta candidata

Esta revisión está validada localmente en Docker. No hay un entorno aislado de
IACoC configurado y el Compose empresarial versionado declara el host
`iacoc.cyberfuel.com`; no se debe usar para esta candidata porque es la ruta
productiva. No se desplegó, publicó al Registry ni se modificó Portainer.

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

Después de las validaciones del repositorio, una release puede construir una
imagen reproducible para el runtime Portainer:

```sh
APP_VERSION=2.0.0-rc.1
VCS_REF="$(git rev-parse HEAD)"
docker buildx build --platform linux/amd64 --target production \
  --build-arg "APP_VERSION=${APP_VERSION}" \
  --build-arg "VCS_REF=${VCS_REF}" \
  --tag "scm.cyberfuel.com/cyberfuel/iacoc:${APP_VERSION}-${VCS_REF}" \
  --push .
```

Registra el digest devuelto por el Registry y úsalo como
`IACOC_IMAGE=...@sha256:...` en la Stack aislada. Conserva el digest anterior
como referencia de rollback. Publicar una imagen no acredita una conexión
empresarial ni despliega una Stack.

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
