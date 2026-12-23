#!/bin/sh
# Ejecuta un paso de la campaña dentro del runner contra el laboratorio aislado en :5184.
# Estado y secretos en .artifacts/live (fuera de Git): admin, root-pass, state.json, capturas.
set -eu
umask 077
cd "$(dirname "$0")/../.."
mkdir -p .artifacts/live
exec timeout 1200 docker run --rm -i --network host \
  -v "$PWD/scripts:/workspace/scripts:ro" -v "$PWD/.artifacts/live:/workspace/state" \
  -w /workspace iacoc-v2:runner node scripts/live/campaign.mjs "$@" < .artifacts/live/admin
