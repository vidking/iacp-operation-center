#!/bin/sh
# Entrega reproducible de IaCoC: validar, publicar la imagen por digest y actualizar el laboratorio.
# Uso: scripts/release.sh 2.0.0-rc35-qa [--deploy]
#   --deploy actualiza además la Stack de laboratorio `iac-oc` por la API de Portainer.
set -eu
cd "$(dirname "$0")/.."

version=${1:?indique la versión, por ejemplo 2.0.0-rc35-qa}
deploy=${2:-}
image=scm.cyberfuel.com/cyberfuel/iacoc
lab_compose=${IACOC_LAB_COMPOSE:-.artifacts/rc30/lab.compose.json}

[ -z "$(git status --porcelain)" ] || { echo "Hay cambios sin commit." >&2; exit 1; }
revision=$(git rev-parse HEAD)
tag="$version-$(git rev-parse --short=7 HEAD)"

./scripts/validate.sh
./scripts/validate-persistence.sh

docker build --platform linux/amd64 --build-arg APP_VERSION="$version" \
  --build-arg VCS_REF="$revision" -t "$image:$tag" .

# Ningún secreto ni estado local dentro de la imagen.
found=$(docker run --rm --entrypoint sh "$image:$tag" -c '
  find / -xdev \( -name ".secrets*" -o -name ".env" -o -name "*.sqlite" -o -name "*keyring*.json" \) 2>/dev/null
  grep -rlE "ptr_[A-Za-z0-9+/=]{40}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----.{40}" /app --exclude-dir=node_modules 2>/dev/null || true')
[ -z "$found" ] || { echo "La imagen contiene archivos no permitidos:" >&2; echo "$found" >&2; exit 1; }

docker push -q "$image:$tag" >/dev/null
digest=$(docker image inspect "$image:$tag" --format '{{index .RepoDigests 0}}')
git tag "$tag"
git push -q origin HEAD "$tag"

if [ -f "$lab_compose" ]; then
  IACOC_CERT_IMAGE="$digest" docker compose -p iacoc-acceptance -f "$lab_compose" \
    up -d --no-deps --wait portal
fi

if [ "$deploy" = "--deploy" ]; then
  python3 -I scripts/deploy-stack.py "$digest"
fi

echo "Imagen: $digest"
echo "Tag: $tag"
