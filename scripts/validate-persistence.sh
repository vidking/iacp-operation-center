#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
docker compose -f deploy/v2/docker-compose.yml --profile test run --rm \
  -e VITEST_MAX_FORKS="${IACOC_TEST_WORKERS:-2}" -e VITEST_MIN_FORKS=1 \
  -e VITEST_MAX_THREADS="${IACOC_TEST_WORKERS:-2}" -e VITEST_MIN_THREADS=1 runner \
  npm run test --workspace @iacoc/bff
echo "V2_PERSISTENCE_PASS"
