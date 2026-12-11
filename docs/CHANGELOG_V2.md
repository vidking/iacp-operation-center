# Changelog V2

## 2026-12-11 · candidata reconciliada y validada en Docker

- Sincroniza el adaptador con los 68 métodos del OpenAPI DEV auditado y añade
  `contract:drift` para detectar cambios en rutas, schemas y metadatos.
- Integra catálogo dinámico, provisión de aplicaciones, agentes, dominios,
  API Explorer de solo lectura, CRM Simulator DEV y seguimiento de operaciones.
- Añade Test Campaigns: creación, lectura, heartbeat, cierre, control de rol,
  aislamiento por conexión y asociación opcional de KVM tras aceptación.
- Conserva DEV/PROD aislados; el BFF rechaza mutaciones a PROD. No persiste
  tokens de IACP en el navegador ni incluye credenciales en el payload de cURL.
- Completa matriz de 68 operaciones: 48 `IMPLEMENTED`, 10 `PARTIAL`, 2
  `MISSING` y 8 `BLOCKED`, con evidencia y brechas por operación en
  `docs/audits/IACOC_API_RECONCILIATION_2026-12-10.json`.
- El runtime DEV revalidado ejecuta imagen
  `5791722a3f84c13aa2c1787ce76a798ce1687040`; el OpenAPI público responde con
  TLS válido y coincide con el snapshot. No se hicieron llamadas autenticadas
  ni mutaciones porque falta el Bearer autorizado de laboratorio.

### Validación

- `./scripts/validate.sh`: PASS; Prettier, ESLint, TypeScript, 60 pruebas
  unitarias, build y 87 pruebas Playwright.
- `./scripts/validate-persistence.sh`: PASS; 38 pruebas BFF en 8 archivos.
- Runtime efímero de Compose: PASS para `/health/live` (HTTP 200) y `/login`
  (HTTP 200) desde la red interna Docker; se retiraron los contenedores al
  terminar.
- `contract:drift`: PASS contra el snapshot cuyo SHA-256 coincide con el
  OpenAPI público revalidado.
- Compose local y manifiesto empresarial con valores placeholder: PASS en
  parseo; el parseo no valida el host ni el runtime Portainer.
- `git diff --check`: PASS. Las pruebas E2E usan fixtures y no certifican
  operaciones remotas.
- Build web: PASS con chunk principal de 1,041.49 kB y dos advertencias de
  Rollup al quitar anotaciones `@__PURE__` de Zod; queda deuda de rendimiento.
- Revisión gráfica nativa con CUA: NOT TESTED; el host de ejecución no expone
  X11 ni Wayland. Las pruebas Playwright sí abrieron las vistas en Chromium
  automatizado, pero no se registran como una sesión GUI interactiva.
- Pruebas físicas de provisioning/lifecycle: NOT TESTED; no se crearon recursos.
- OCI publicada para `linux/amd64` con el commit funcional
  `28bf4cd` y `VCS_REF=a8cad4f699cc5ee33679d3eea2aa92ded117a43e`; digest e
  instrucciones manuales están en `docs/V2_DEPLOYMENT_ROLLBACK.md`.
- Stack Portainer: no modificada; el usuario hará el redeploy manual.

Las lecturas remotas y la certificación física siguen bloqueadas hasta registrar
por el flujo autorizado una credencial Bearer de laboratorio. La aplicación
arranca con LIVE deshabilitado y no presenta métricas sintéticas.
