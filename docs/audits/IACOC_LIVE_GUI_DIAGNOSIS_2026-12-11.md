# Diagnóstico de provisioning LIVE desde la GUI — 2026-12-11

## Revisión de la GUI publicada

Se abrió `iacoc.cyberfuel.com/app/provisioning` con Chromium y una sesión local
autenticada. La revisión fue de solo lectura; no se envió ninguna mutación ni se
creó, alteró o eliminó un recurso IACP. El host no expone una ventana gráfica
para CUA, por lo que Chromium se ejecutó dentro del contenedor de pruebas.

La GUI real mostró:

- Fuente seleccionada: Control Plane DEV, `active-partial`, modo `LIVE`.
- Sesión con permiso de administrador; el bloqueo por rol no estaba visible.
- Catálogo de cinco productos cargado.
- Aviso `Connection is not ready for LIVE requests` todavía visible.
- Escala tipográfica `compact`, tamaño computado del body de 13,16 px.

## Causa

La validación BFF conserva una conexión como `active-partial` cuando IACP no
publica `tenant_id` o evidencia de dependencias. El conector exige que un
Administrador confirme el alcance remoto único antes de marcarla LIVE. Sin
embargo, Provisioning Studio requería simultáneamente `status === active`,
`tenantPublished` y un `tenantId`. Esa combinación no se satisface con el estado
parcial válido mostrado por el runtime, aunque la conexión esté activa, en LIVE
y con el alcance explícitamente confirmado.

## Corrección

Provisioning Studio ahora acepta `active` y `active-partial` cuando la fuente es
DEV, está activa en modo LIVE y tiene `scopeConfirmed`. No exige un `tenant_id`
que IACP no publica. PROD continúa bloqueado; los controles Administrator,
CSRF, BFF e IACP permanecen en vigor.

Se agregó una prueba Chromium de regresión que reproduce `active-partial`,
`tenantId: null` y `tenantPublished: false`, completa el wizard y verifica que
el BFF recibe el envío. Esa respuesta 202 está simulada localmente: no es una
operación IACP.

## Certificación

- GUI remota antes del cambio: el bloqueo fue reproducido en la página real.
- E2E local Chromium: PASS para la nueva condición; el request fue interceptado
  con una fixture identificada.
- `./scripts/validate.sh`: PASS; 90 E2E y suites de lint, tipos, unit tests y
  build.
- `./scripts/validate-persistence.sh`: PASS; 38 pruebas.
- Contract drift: PASS contra el snapshot DEV auditado.
- Aprovisionamiento físico / lifecycle contra DEV: `NOT TESTED`; no se creó
  ningún recurso.
- La GUI publicada no incorpora la corrección hasta que se actualice el
  contenedor desde la nueva imagen OCI. No se modificó Portainer.
