# Auditoría de pruebas RC29

## Alcance de la evidencia

El informe de RC28 conserva 131 ejecuciones Chromium con API interceptada en la categoría QA. Los perfiles y reintentos pueden repetir el mismo escenario. No son 131 capacidades ni 131 recorridos contra DEV. RC28 registró lectura LIVE de catálogo, inventario y rutas contextuales. No aportó una sesión de terminal, un acceso a OpenClaw, la rotación de un secreto ni una sustitución efectivamente iniciada desde IACoC. El handoff ya separaba estas categorías.

| Suite | Clase | Evidencia que aporta | Límite |
| --- | --- | --- | --- |
| Web: `format`, `model`, `context`, `log-events`, `management-availability`, `replacement-state` | Unitaria | Representación, selección de contexto, parseo y reconciliación de estado | Sin IACP ni efectos físicos |
| Web: `components`, `query`, `domains`, `catalog-components` y componentes de `resource-management` | Componentes y consultas simuladas | Formularios, estados, permisos mostrados, payloads, recibos redactados y gestión de borradores | Un botón habilitado, un modal o una promesa resuelta solo comprueban el consumidor local |
| BFF: `access`, `scope`, `keyring`, `connections`, `upstream`, `campaigns`, `domains` | Unidad e integración local | Acceso, separación, almacenamiento y filtrado | Menor privilegio efectivo en DEV requiere observar la política real |
| BFF: `server`, `technical`, `resource-management` | Integración del BFF y contrato con upstream simulado | Sesión, CSRF, autorización, schemas, contenido redacted, efectos locales | Un ticket HTTP 201 no prueba el relay ni la shell |
| Paquetes `contracts` y `api-client` | Unitaria y contrato | Validación, transporte cliente, errores | Sin workers ni aplicación |
| `validate-persistence.sh` | Integración local | Persistencia SQLite, autenticación, keyring y estado de conexión en el entorno de prueba | Sin credenciales comerciales ni mutación DEV |
| `integration-matrix.mjs --check`, `contract:drift` | Conformidad y deriva | Cobertura registrada y comparación OpenAPI | Un endpoint publicado no concede alcance |
| `navigation.spec.ts` | Chromium con fixtures/API simulada | Rutas, permisos representados, acciones enviadas a interceptores, polling, estados sucesivos, viewport | Sin login de producto ni persistencia física |
| `provisioning-catalog.spec.ts` | Chromium con API simulada | Planes, productos, schemas y payload del wizard | Sin altas reales |
| `api-tools.spec.ts`, `performance.spec.ts`, `test-campaigns.spec.ts` | Chromium con API simulada | Explorador, tiempos con datos preparados y aplicación local de la admisión | Sin reserva real de ventana ni recurso |
| `live-portal-access-audit.mjs`, `live-portal-route-audit-rc22.mjs`, `live-hermes-context-gui.mjs`, `live-portal-gui-modules.mjs` | Chromium LIVE de lectura | Rutas autenticadas y lecturas observadas cuando el informe de ejecución las identifica | No acreditan una operación de producto |
| `live-portal-gui-register-dev.mjs` | Chromium e integración de conector | Registro del conector, cuando se ejecuta en el laboratorio | Sin lifecycle de producto |
| `live-portal-matrix.mjs` | API LIVE | Resultados de API y operaciones según la campaña | Sin prueba de que la acción salió de la GUI |
| `live-portal-gui-matrix.mjs` | Arnés Chromium LIVE con mutaciones | Alta, espera y limpieza si hay admisión y ejecución registrada | Por sí solo no verifica login de producto, archivo/flujo/inferencia, rotación o terminal interactiva |

Antes de asignar `PASS_LIVE_GUI`, registrar origen de la intención, endpoint, estado de IACP, resultado verificable en el producto y custodia de cleanup. Los artefactos Playwright con rutas interceptadas conservan `PASS_QA_GUI` únicamente para las aserciones que ejecutaron. Véanse los [gates](RELEASE_GATES.md) y la [matriz comercial](PRODUCT_CERTIFICATION_MATRIX.md).
