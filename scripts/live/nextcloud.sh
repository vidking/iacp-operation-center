#!/bin/sh
# Acceso real a Nextcloud. Uso: scripts/live/nextcloud.sh <https-url> <create|verify>
cd "$(dirname "$0")/../.." && exec docker run --rm --network host -v "$PWD/scripts:/workspace/scripts:ro" \
  -v "$PWD/.artifacts/live:/workspace/state" -w /workspace iacoc-v2:runner node scripts/live/nextcloud.mjs "$@"
