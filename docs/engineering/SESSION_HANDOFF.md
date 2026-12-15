# Continuidad de ingeniería de IaCoC

Actualizado el 14 de diciembre de 2026 (Costa Rica).

## Cierre de RC7

- Versión publicada: `2.0.0-rc.7`. Commit funcional y HEAD local/remoto verificados antes del commit documental: `86d9086af3db636d217018bfaed4765a0308c018` en `feat/iacoc-hpanel-evolution`.
- Imagen OCI: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:d8a2d06c6422bf1d6afa7570cc5c4dc092989065ab4b9eabfdec94bf238e26fa`. Manifiesto `linux/amd64`: `sha256:0a63876f7ffc93f9e62a3461b9862c7e344944aef6394b4599893f0f25a67150`.
- Laboratorio activo con el digest RC7, mismos volúmenes de SQLite y keyring, login de Chromium HTTP 200 y formulario DEV preconfigurado. Cero conexiones registradas o activas tras el cambio.
- Resultados: `V2_VALIDATION_PASS`, `V2_PERSISTENCE_PASS`, `OPENAPI_DRIFT_CLEAR` y smoke sobre el digest remoto. La imagen de producción excluye los archivos de pruebas.
- Portainer: usar el valor exacto documentado en [entrega OCI y rollback](../validation/HPANEL_CERTIFICATION.md#entrega-oci-y-rollback-de-rc7) durante el redeploy manual. Rollback del laboratorio a RC6 con `IACOC_CERT_IMAGE`, los volúmenes existentes y la allowlist DEV.

## Estado recuperado

- Objetivo al recuperar: completar Monitoring y Snapshots en el workspace de KVM, publicar RC7 y conservar el laboratorio para la campaña física.
- Rama: `feat/iacoc-hpanel-evolution`. HEAD local y remoto al recuperar: `5d646e06e20e97b31ee5e84fda0fc2cd185fcd53`. Sin commits salientes, cambios staged ni stashes. Había cambios de métricas y snapshots sin publicar.
- Última publicación verificada al recuperar: RC6, commit funcional `02af19cc5966044e491232fe5212d4307e61a073`, OCI linux/amd64.
- Imagen RC6: `scm.cyberfuel.com/cyberfuel/iacoc@sha256:d0032d1e91ed9f7cca40cdf0dfa92e1db5fbbda693051118f0e7942faf9c0ca9`.
- Control Plane DEV observado por SSH: `d5ca0fad8185b44c1ea8346ca55d5fb8c64dfb5f`; OpenAPI 1.0.0 y esquema de persistencia 17. La revisión corrige la ejecución de claves SSH publicada en `8388777` y conserva `03eee95` (monitorización y snapshots) y `4956b44` (admisión del esquema).
- Laboratorio `http://localhost:5182` con RC6 al recuperar. Readiness, liveness y frontend correctos. Login Chromium HTTP 200 para `laboratorio.admin` usando el gestor de secretos. La API autenticada devolvió cero conexiones. Volúmenes existentes `iacoc-dev-certification_data` y `iacoc-dev-certification_keyring`.

## Contrato y cambios

Se comparó el OpenAPI efectivo con el snapshot [de métricas y snapshots](../audits/IACP_DEV_OPENAPI_2026-12-14_INSTANCE_FEATURES.json). El detector devolvió `OPENAPI_DRIFT_CLEAR`. La reconciliación leyó el repositorio hermano en modo lectura, usando el contrato `docs/INTEGRACION_PORTAL.md`, el CLI, `api/instance_features.py`, el ADR de administración y las auditorías de KVM, Docker, retención de IP y Hermes. Los nombres históricos `IACOC_CONTRACT.md` y `CRM_INTEGRATION.md` no estaban presentes en el checkout ni en el árbol del commit desplegado. OpenAPI omite los schemas de respuesta de las operaciones de métricas, snapshots y claves SSH. El BFF valida esos cuerpos según la implementación publicada.

| Módulo | Estado efectivo |
| --- | --- |
| Monitoring | Métricas de KVM lista. Intervalos hour/day/week/month/year; CPU porcentual, RAM y disco en bytes, RX/TX acumulados actuales, tasas de red y de I/O en las series, uptime en segundos y uso de `/` cuando el invitado responde. QEMU Guest Agent usa el campo de instancia cuando IACP lo publica. |
| Snapshots | Inventario, límite publicado, descripción, fecha y última operación. Crear reemplaza el anterior. Restaurar descarta cambios posteriores del disco; eliminar es irreversible. Las tres mutaciones requieren confirmación e idempotencia. IACP autoriza identidad física, restricciones y concurrencia. No publica tamaño ni referencia activa separada. |
| Claves SSH | Inventario, alta de clave pública y retiro por huella desde SSH Access. La mutación exige Administrator y confirmación. IACP requiere KVM disponible y rechaza aplicaciones autoadministradas. |
| Traspaso, Docker, aplicación e IP | Se conservan los flujos de RC6. `self_managed` deshabilita la gestión del invitado. Las capacidades nuevas operan sobre la KVM lista y aplican el acceso a esa instancia. La retención se lee en Operations; IACP libera las reservas. |
| Hermes | La revisión `2c55991` entrega el inicio de sesión nativo de Hermes 1.x en el propio producto. El portal usa el acceso publicado y respeta los estados de TLS. La auditoría del orquestador dejó chat físico y actualización bloqueados por cupo TLS. |
| Multi-CA | La selección, fallback, presupuestos y EAB corresponden al orquestador. IaCoC usa evidencia TLS, estado ACME y el certificado público de confianza publicado para staging. |
| Actualización administrada, backup, firewall, terminal | Sin contrato ejecutable compatible en el OpenAPI efectivo. El orquestador documenta que el almacenamiento de backups no está disponible para su token y el firewall de hipervisor está deshabilitado. |

Archivos principales: `apps/bff/src/instance-maintenance.ts`, `apps/bff/src/technical.ts`, `apps/bff/src/server.ts`, `apps/web/src/app/resource-management/instance-maintenance.tsx`, `packages/api-client/src/index.ts`, `tests/e2e/navigation.spec.ts`. Evidencias y rollback de releases en [certificación hPanel](../validation/HPANEL_CERTIFICATION.md) y [runbook OCI](../V2_DEPLOYMENT_ROLLBACK.md).

## Validación y siguiente tarea

En RC7, la validación integral aprobó 67 pruebas de workspace y 105 escenarios Playwright. La validación de persistencia aprobó 41 pruebas BFF. Generación del cliente, comparación de OpenAPI y revisión de Compose también aprobaron. La validación local incluye escenarios con fixtures y arranque OCI con LIVE deshabilitado.

- `./scripts/validate.sh`
- `./scripts/validate-persistence.sh`
- `docker compose -f deploy/v2/docker-compose.yml --profile test run --rm -e IACP_OPENAPI_URL=https://dev-iac.cyberfuel.com/openapi.json runner npm run contract:drift`

La certificación física de KVM, n8n, Nextcloud, Hermes y OpenClaw sigue pendiente. El administrador registra el Bearer autorizado en **Connectors → Preparar conexión DEV → Agregar y validar → Confirmar y conectar**. Coordinar una ventana MNG con Claude y confirmar alcance, permisos, catálogo y ambiente. Aceptación inicial: una KVM nueva, concurrencia uno, cero recursos ajenos, aprovisionamiento, lectura de métricas, snapshot, restauración con marcador verificable, eliminación de snapshot y KVM, liberación de reservas o retención explicada por IACP. Después certificar n8n, Nextcloud, Hermes y OpenClaw por separado. La evidencia previa del Control Plane sobre KVM se obtuvo por CLI y Docs y conserva esa atribución.
