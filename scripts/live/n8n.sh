#!/bin/sh
# Acceso real a n8n desde Chromium. Uso: scripts/live/n8n.sh <https-url> <create|verify>
cd "$(dirname "$0")/../.." && exec docker run --rm --network host -v "$PWD/scripts:/workspace/scripts:ro" \
  -v "$PWD/.artifacts/live:/workspace/state" -w /workspace iacoc-v2:runner node scripts/live/n8n.mjs "$@"
