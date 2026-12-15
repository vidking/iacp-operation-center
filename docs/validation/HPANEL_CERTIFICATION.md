# Certificación de la candidata hPanel Evolution

## Alcance de la evidencia

- **Contrato DEV**. OpenAPI público recuperado con TLS, 76 rutas, SHA-256 del contenido recibido `fc8d9616e3fc3ca2fba443dd08b53a7905d36c06ebccb22d16495b9336d0bfa8`. El detector comparó el documento público con el snapshot semántico.
- **Local**. Suites de Docker y Playwright Chromium. Los fixtures viven en pruebas. Las capturas acreditan navegación, responsive, estados y presentación de resultados simulados.
- **Físico IaCoC DEV**. BLOCKED. El mapa autorizado `/home/despinoza/Documents/IACP/secrets` no está presente en este equipo. El volumen SQLite local carece de usuarios y conexiones. El inventario DEV sin Bearer devuelve HTTP 401. No se aprovisionaron, modificaron ni liberaron recursos. La evidencia de Control Plane por CLI/Docs está atribuida en el [handoff](../integration/CONTROLPLANE_HANDOFF.md).

## Campaña física pendiente

Con una conexión DEV de integración registrada por GUI y una ventana acordada, crear una instancia nueva según el aislamiento de MNG vigente. Seguir la operación, comprobar infraestructura y ownership, verificar estado y logs de la aplicación, ejecutar lifecycle, validar y aplicar un cambio de configuración, operar un proyecto Docker personalizado, comprobar persistencia y HTTPS cuando el caso lo requiera. Limpiar exclusivamente los recursos creados por la campaña. Confirmar operación final, liberación de VMID y reservas de red o motivo de retención. Registrar revisión, modalidad, producto, entorno, resultado y evidencia redactada.

## Capturas

El workspace de administración genera capturas locales en los resultados de Playwright para cinco viewports. Se conservan las [capturas de escritorio y móvil](../evidence/hpanel-evolution/README.md). Las capturas históricas del catálogo, wizard y agentes están en [evidencia del wizard](../evidence/provisioning/README.md).

## Validación de entrega y Portainer

El manifiesto [Docker Standalone](../../deploy/portainer/docker-compose.yml) interpola `IACOC_IMAGE` en `iacoc-web.image`, usa la red externa `proxy_network` y declara el router `websecure` con TLS. El servicio no publica puertos. Validación local con `docker compose -f deploy/portainer/docker-compose.yml config --format json` y valores de preflight. La configuración efectiva del host se verifica antes del redeploy manual.

1. Registrar en Portainer la referencia actual por digest y conservarla para rollback. Conservar el volumen `configuration-v2`, su copia de SQLite y el keyring correspondiente en una ubicación separada.
2. Verificar la red externa, el entrypoint `websecure`, el certificado de `iacoc.cyberfuel.com` y el archivo de keyring de solo lectura en el host. Mantener `IACOC_KEYRING_HOST_FILE`, el valor vigente de `LIVE_ENABLED`, `IACP_ALLOWED_TARGETS` y los límites de recursos `IACOC_MEMORY_LIMIT`, `IACOC_CPU_LIMIT` e `IACOC_PIDS_LIMIT`. La allowlist contiene orígenes HTTPS y direcciones aprobadas. La credencial de conexión se registra por GUI y permanece cifrada.
3. Usar el Registry privado `scm.cyberfuel.com` configurado en Portainer con autorización de lectura del paquete `cyberfuel/iacoc`. Actualizar `IACOC_IMAGE` al digest de esta candidata y redeplegar manualmente.
4. Verificar el digest del contenedor, readiness, login, inventario autorizado y navegación. La prueba física en DEV requiere una campaña aislada.
5. Para rollback, volver al digest efectivo registrado en el paso 1, redeplegar con las mismas variables y volúmenes y comprobar readiness y login. La candidata anterior publicada `2.0.0-rc.3` usa `scm.cyberfuel.com/cyberfuel/iacoc@sha256:0b823b1b39de1321c3581cd96baedae11a6c95516bea8c6c2e5858002293284f`. Confirmar que ese sea el digest anterior de la Stack antes de usarlo. La candidata hPanel Evolution no introduce migraciones SQLite.

## Resultados de validación

| Comando | Resultado |
| --- | --- |
| `./scripts/validate.sh` | PASS. Lint, TypeScript, 66 pruebas de workspace, build, 95 pruebas Playwright, navegación y rendimiento |
| `./scripts/validate-persistence.sh` | PASS. 40 pruebas del BFF, incluidas persistencia, sesiones, RBAC, CSRF y redacción |
| `IACP_OPENAPI_URL=https://dev-iac.cyberfuel.com/openapi.json npm run contract:drift`, en el runner | PASS. `OPENAPI_DRIFT_CLEAR` |
| `IACP_OPENAPI_PATH=/workspace/docs/audits/IACP_DEV_OPENAPI_2026-12-14.json npm run generate:api`, en el runner | PASS. Tipos regenerados desde el snapshot |
| `docker buildx build --platform linux/amd64 --target production --load` | PASS. La carga diferida del workspace resultó en 16,01 kB minificados. El chunk principal sigue sobre el umbral de aviso de Vite, con 690,45 kB minificados |
| Smoke del contenedor con red `none` y LIVE deshabilitado | PASS. Readiness, liveness, sesión anónima y rutas SPA en HTTP 200. El endpoint administrativo devuelve HTTP 401 sin sesión |
| `git diff --check`, inspección de Compose y búsqueda de patrones de credenciales | PASS. El manifiesto usa `IACOC_IMAGE` y la red externa prevista |

## Entrega OCI 2.0.0-rc.4

- Rama publicada `feat/iacoc-hpanel-evolution`.
- Revisión funcional y etiqueta OCI `org.opencontainers.image.revision`: `be595e49d3e2f3f4823772a8d7021c2db367d1eb`.
- Tag `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.4-be595e49d3e2f3f4823772a8d7021c2db367d1eb`.
- Digest del índice `sha256:4738298a294948269218103f49524366e16af125ce85b241491d3acd75ea29a9`.
- Manifiesto `linux/amd64` `sha256:7a3882d078af50c749d53d9b0180f3685796f667e634a25a6cedcf60d9d89f91`.

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:4738298a294948269218103f49524366e16af125ce85b241491d3acd75ea29a9
```

Publicación con `docker buildx build --platform linux/amd64 --target production --push`. El digest devuelto por el build coincide con el inspect remoto del tag. `docker buildx imagetools inspect --raw` confirmó el manifiesto de plataforma. `docker pull --platform linux/amd64` autenticado por digest y `docker image inspect` confirmaron artefacto, arquitectura, versión y revisión. Se repitió el smoke con el digest remoto en red `none` y LIVE deshabilitado, con el mismo resultado PASS. Compose resolvió exactamente el digest sin puertos publicados. La Stack empresarial quedó fuera de la publicación OCI.
