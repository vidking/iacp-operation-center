#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
docker compose -f deploy/v2/docker-compose.yml config --quiet
docker compose -f deploy/v2/docker-compose.yml --profile test build runner
docker compose -f deploy/v2/docker-compose.yml --profile test run --rm -e IACOC_E2E_WORKERS="${IACOC_E2E_WORKERS:-1}" \
  -e VITEST_MAX_FORKS="${IACOC_TEST_WORKERS:-2}" -e VITEST_MIN_FORKS=1 \
  -e VITEST_MAX_THREADS="${IACOC_TEST_WORKERS:-2}" -e VITEST_MIN_THREADS=1 runner sh -c \
  'npm run lint && npm run check && npm test && npm run build && node scripts/integration-matrix.mjs --check && npm run test:e2e -- --workers="$IACOC_E2E_WORKERS"'
echo "V2_VALIDATION_PASS"
