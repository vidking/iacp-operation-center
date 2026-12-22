# Runbook permanente — certificación LIVE GUI de IACoC

Este runbook separa pruebas de interfaz con fixtures de operaciones reales en DEV. Solo la segunda categoría certifica el contrato desplegado. Nunca apunta a PROD ni usa fixtures en solicitudes LIVE.

## Preflight

1. Leer `AGENTS.md`, `docs/engineering/SESSION_HANDOFF.md`, el handoff del Control Plane y la última matriz de capacidades.
2. Registrar HEAD/branch de IACoC, versión/digest del laboratorio, revisión del Control Plane DEV y SHA-256 de `https://dev-iac.cyberfuel.com/openapi.json`.
3. Confirmar con el equipo de IACP que no hay una campaña mutativa activa que pueda interferir. Si no se puede confirmar, limitarse a lectura y dejar mutaciones como `BLOCKED`.
4. Confirmar el laboratorio en `http://localhost:5182`, `/health/live`, `/health/ready`, volúmenes de SQLite/keyring y login existente. No resetear usuarios ni recrear volúmenes.
5. Revisar conexión existente por GUI. Una conexión `ACTIVA PARCIAL` no implica permisos completos; comprobar ambiente, catálogo, policy y permisos por cada recurso/acción.
6. Comprobar que capturas/traces/HAR estén desactivados en los flujos que muestren secretos, códigos OAuth, credenciales, claves o datos sensibles. No habilitar tracing general en la campaña LIVE.

## Registro de DEV por GUI

Usar en el laboratorio **Connectors → Preparar conexión DEV → Agregar y validar → Confirmar y conectar**. Endpoint esperado: `https://dev-iac.cyberfuel.com`. Introducir el Bearer con el mecanismo local autorizado, sin argumentos, logs, archivo de evidencia ni chat. Exigir TLS válido, autenticación, ambiente `lab`, catálogo y permisos publicados. Reload del navegador y confirmar persistencia. No insertar conexiones en SQLite ni reutilizar credenciales de PROD.

El script idempotente `scripts/live-portal-gui-register-dev.mjs` puede verificar el flujo con Chromium dentro de Docker. Lee usuario, contraseña de laboratorio y Bearer desde stdin y no registra valores. Solo usar el Bearer si el administrador lo autorizó para la campaña concreta.

## Lectura segura del incidente Hermes existente

`node scripts/live-hermes-context-gui.mjs` inicia sesión usando stdin, consulta únicamente la GUI y nunca crea capturas, HAR o traces. El target por defecto es `http://localhost:5182`. Para que el `Origin` del navegador coincida con `PUBLIC_ORIGIN` del BFF, ejecútalo con red host (o desde el propio host), no mediante el hostname interno del contenedor.

Ejemplo de ejecución (la contraseña viaja solo por el pipe):

```bash
{
  printf '%s\n' 'laboratorio.admin'
  secret-tool lookup service iacoc-dev-certification account laboratorio.admin | tr -d '\n'
  printf '\n'
} | docker run -i --rm \
  --network host \
  -e IACOC_GUI_BASE_URL=http://localhost:5182 \
  -w /workspace \
  iacoc-v2:runner node scripts/live-hermes-context-gui.mjs
```

No cambiar el script para reiniciar, restaurar, editar, borrar o reprovisionar el recurso Hermes observado. Su propósito es verificar lectura/UX y los rechazos legítimos. Las mutaciones de campaña se hacen exclusivamente sobre recursos con nombre único creados para la campaña.

### Auditoría de acceso y preflight

`scripts/live-portal-access-audit.mjs` recibe usuario y contraseña por stdin autorizado. El laboratorio por defecto es `http://localhost:5183`. Para la inspección empresarial de solo lectura, seleccionar `IACOC_GUI_BASE_URL=https://iacoc.cyberfuel.com`. El navegador solo permite la escritura del login y bloquea lectura de credenciales y sesiones de terminal. El informe contiene contadores, estados, permisos y presencia del workspace. No genera capturas ni trazas. Su resultado no constituye admisión.

## Campaña mutativa DEV

1. Registrar prefijo único de campaña y responsable. Concurrencia inicial `1`.
2. Capturar inventario inicial, IDs, estados de recursos y operaciones activas mediante la GUI. No asumir que los recursos preexistentes son desechables.
3. Elegir un producto/plan/imagen publicados y habilitados para `lab`. Guardar la combinación real usada, no generar combinaciones implícitas.
4. Aprovisionar desde Marketplace/Wizard. Confirmar que el POST procede del flujo de navegador y seguir el estado asíncrono hasta terminal.
   En DEV con administración del propietario por defecto, verificar que el alta omite `management` y que el alcance efectivo se puede leer después de la entrega. La revocación solo se prueba cuando sea el caso específico de la campaña.
5. Abrir el recurso desde la tarjeta de resultado y repetir el acceso por VPS/Applications si aplica. Confirmar identidad común por IDs publicados de IACP.
6. Ejecutar únicamente capacidades que `/management`, capabilities, ownership, estado y permisos autoricen. Para una KVM: infra, red observada, Monitoring y series; SSH con clave pública temporal; snapshot create/list/restore/delete solo si son compatibles. Usar marcador verificable en restore; si no hay marcador permitido, clasificar `BLOCKED`.
7. Para aplicaciones: configuración específica, variables redactadas, Docker, logs, dominios/TLS, auth/OAuth y actions según policy. OAuth requiere consentimiento humano real; capturas de pantalla/trace desactivadas mientras haya códigos. No simular aprobaciones.
8. Verificar persistencia mediante reload y lecturas nuevas. Seguir operaciones por GUI hasta estado terminal; distinguir `uncertain` de fallo.
9. Apagar/eliminar el recurso de campaña solo con confirmación explícita por GUI y estado compatible; verificar que IACP liberó reservas. Si la operación queda incierta, detener la limpieza repetida y diagnosticar antes de reintentar.
10. Confirmar limpieza comparando inventario anterior/posterior. No borrar volúmenes del laboratorio. Registrar recursos que no pudo liberar IACP como pendientes, sin cambiar la infraestructura para forzar el cierre.

La matriz legacy `scripts/live-portal-gui-matrix.mjs` también opera por GUI y permite `IACOC_GUI_MAX_CONCURRENCY=1`, `IACOC_GUI_CASE_LIMIT=1`, prefijos dedicados y verificación de limpieza. Revisar sus opciones y el caso de prueba antes de ejecutar; no lanzar lotes de planes ni retenciones masivas por defecto.

## Evidencia y clasificación

Por cada fila: producto, ruta, acción real del usuario, ID recurso/job, endpoint/método, versión OpenAPI, HTTP, estados asíncronos, resultado esperado/observado, permiso, evidencia GUI redactada, clasificación, causa, commit y repetición tras el fix.

Clasificar sin agregar estados:

- `UNIT_PASS`, `CONTRACT_PASS`, `MOCK_E2E_PASS`
- `LIVE_GUI_PASS`, `PHYSICAL_PASS`, `VISUAL_PASS`
- `BACKEND_PENDING`, `BFF_IMPLEMENTED`, `UI_IMPLEMENTED`
- `BLOCKED`, `FAIL`, `NOT_TESTED`, `NOT_SUPPORTED`

No contabilizar una capacidad no aplicable como PASS. No atribuir al GUI una evidencia obtenida solo por CLI. No incluir Bearer, contraseñas, API keys, user codes, private keys, cuerpos sin redactar, tokens ni headers en capturas, consola, logs, commits o documentación.

## Validación y promoción

Los [gates permanentes de release](../certification/RELEASE_GATES.md) y la [matriz por producto](../certification/PRODUCT_CERTIFICATION_MATRIX.md) registran el resultado funcional. Una operación que alcanza su estado terminal requiere corroboración en el producto para recibir `PASS_LIVE_GUI`.

Ejecutar dentro de Docker, desde la raíz del repo:

```bash
./scripts/validate.sh
./scripts/validate-persistence.sh
```

Agregar contract drift contra `https://dev-iac.cyberfuel.com/openapi.json`, smoke real de la GUI sobre el digest exacto y revisión de OCI por secretos antes de un release. Una suite de fixtures no sustituye `LIVE_GUI_PASS` ni `PHYSICAL_PASS`. Actualizar `docs/engineering/SESSION_HANDOFF.md` y la matriz de certificación tras cada hito.

## Admisión desde el portal

En **Administración avanzada → Test Campaigns**, declara solo el caso que se va a ejecutar y confirma el resultado remoto. La admisión guarda identidad, revisión, plazo y custodia de limpieza. No representa un lock global, una reserva de worker ni un cupo TLS. Verifica justo antes del alta que no haya otras campañas, operaciones ni jobs activos y que el escenario disponga de capacidad y presupuesto ACME. Si la política del operador requiere exclusión temporal, coordina la ventana con el responsable de DEV.

Desde Marketplace, configura el recurso cuyo nombre exacto fue admitido. En la revisión del wizard, abre **Campaña de certificación DEV** e indica su ID. IACoC exige que la campaña esté confirmada en ese conector y transmite `X-IACP-Test-Campaign`. IACP valida el caso antes de asociar el recurso. Usa un caso a la vez y aplica el cierre con limpieza del Campaign Manager.

Tras exposición de un Bearer, el responsable del runtime debe sustituir el token DEV mediante la configuración activa de IACP y verificar el rechazo del anterior. Abre **Connectors → Editar** en la conexión DEV existente. Completa **Bearer nuevo (opcional al editar)** con el valor del gestor seguro, guarda y valida. Confirma otra vez el alcance que presenta IACoC y verifica tras recargar. La rotación del token de Portainer corresponde a su propio responsable.
