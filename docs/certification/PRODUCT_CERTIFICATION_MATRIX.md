# Matriz persistente de certificación comercial

## Corte RC31 · LIVE de consumidor

| Capacidad (kvm-4) | Implementación | QA | LIVE desde IACoC |
| --- | --- | --- | --- |
| Terminal del VPS | Sí | Componente, BFF, Chromium | PASS en KVM con n8n |
| Terminal de contenedor | Sí | Componente, BFF | PASS en `app-1` de n8n |
| Apagado y eliminación del VPS | Sí | Componente, Chromium | PASS |
| Alta de n8n | Sí | Chromium | Hasta `awaiting_customer`; entrega y login sin probar |
| Aislamiento entre tenants | Sí | BFF, dos identidades | Sin probar |
| Nextcloud, Hermes, OpenClaw | Sí | Chromium | Sin probar |

La certificación física publicada por IACP es evidencia del backend y no se cuenta como LIVE de IACoC.

Corte RC29 · DEV `959b149`. La columna QA identifica el nivel de prueba y los cinco productos registran el resultado LIVE de la capacidad. Los permisos son adicionales al tenant, conexión válida y rol Administrador de IACoC para mutaciones. Las rutas completas, esquemas y adaptadores API/BFF/UI están en la [matriz contractual por operación](../integration/IACP_OPERATION_MATRIX.md). Los nombres de scopes solo se usan donde fueron comprobados.

| Acción y superficie | Contrato efectivo, permiso e integración GUI/BFF | Prueba QA y evidencia esperada | KVM | Nextcloud | n8n | Hermes | OpenClaw |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Overview, inventario, métricas actuales/históricas | Inventario, métricas de VPS y monitorización según contrato, tarjetas y vista de series | Chromium interceptado; contrastar consumo y series del VPS seleccionado | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Catálogo, wizard, planes e imágenes, alta | Catálogo y provisión KVM/servicio, scopes según producto, seguimiento de operación | Chromium interceptado; entregar recurso y comprobar uso desde GUI | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION |
| Energía del VPS | Acciones IACP de start/shutdown/reboot, estado y autorización de recurso | Componente y Chromium interceptado; comprobar estado observado y recuperación | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Terminal del VPS | Sesiones, ticket, stream, DELETE; `console-vps` con servicio; BFF conserva el ticket | Componente y BFF; shell, identidad, I/O, resize, expiración, roles y aislamiento | BLOCKED_ADMISSION | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | PERMISSION_RESTRICTED |
| SSH, root y claves | SSH keys y contraseña root bajo políticas del VPS, formularios específicos | Componente y BFF; login, cambio root, alta/retiro de clave y acceso posterior | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Entrega y autenticación del producto | Credenciales iniciales, recibo e idempotencia según producto | BFF y componente; KVM vía SSH, aplicaciones con mecanismo nativo | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Gateway y dispositivos | Recibo inicial publicado; recuperación permanente, rotación y pairing administrativo sin contrato compatible | Componente para recibo; login y conversación tras rotación requieren IACP-GW-01 | NOT_APPLICABLE | NOT_APPLICABLE | NOT_APPLICABLE | NOT_APPLICABLE | CONTRACT_GAP |
| Uso real | Resultado en la aplicación, después de una entrega iniciada desde IACoC | Archivo y recuperación / ejecución de workflow / conversación real; para KVM, shell en fila Terminal | NOT_APPLICABLE | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION |
| Configuración nativa, variables y secretos | Entorno por servicio, validación, cambios por revisión, adapters nativos, reveal individual con `environment-secret-reveal` | Componente y BFF; rotar e iniciar sesión, verificar entorno y persistencia | NOT_APPLICABLE | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Proveedores IA y modelos, OAuth/BYOK | Catálogo, descubrimiento dinámico y autenticación según receta y proveedor | Chromium interceptado para payload; demostrar inferencia real con credencial elegida | NOT_APPLICABLE | NOT_APPLICABLE | NOT_APPLICABLE | NOT_CERTIFIED | NOT_CERTIFIED |
| Docker, proyectos, Compose y logs | Inventario, Compose activo/observado, workspace visual/YAML, operaciones y logs bajo policy | Componente y Chromium interceptado; inspeccionar contenedor, editar, recrear y comprobar logs | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Actualizaciones y releases | Rutas de releases según producto y policy de IACP | Componente/BFF; comprobar versión, servicio y rollback tras actualizaciones | NOT_APPLICABLE | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Reinstalación y sustitución | Impacto, instalación contextual y retiro de servicio por scope `application-lifecycle` | Chromium interceptado; revisar estado, identidad del VPS/IP y nuevo servicio | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Snapshots, backups y firewall | Snapshots y firewall del invitado integrados; backups externos diferidos | Chromium interceptado para snapshots/firewall; validar restauración y reglas aplicadas | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Dominios, DNS, HTTPS y CA | Contratos de dominio/TLS y evidencia IACP por alcance | Componente y Chromium interceptado; validar DNS, certificado y acceso HTTP real | NOT_APPLICABLE | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |
| Operaciones, recuperación y eliminación | Seguimiento, preflight, idempotencia, cierre y limpieza por IACP | Chromium interceptado y arnés LIVE; comprobar recursos, reservas y operaciones al cierre | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION | BLOCKED_ADMISSION |
| Seguridad: sesiones, usuarios, roles, tenants y conectores | BFF local, SQLite, CSRF, RBAC, grants y keyring | BFF/persistencia; validación LIVE por dos identidades controladas | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED | NOT_CERTIFIED |

## RC30 QA · resultados del 22 de diciembre de 2026

| Capacidad (KVM kvm-4) | QA | LIVE consumidor |
| --- | --- | --- |
| Aprovisionar desde GUI | PASS | PASS |
| Terminal: comandos, tamaño, reconexión, rechazo sin sesión | PASS | PASS |
| Consultar contraseña root | PASS | PASS |
| Reiniciar, apagar, eliminar | PASS | PASS |
| Servicios y agentes, Docker Manager, credenciales de aplicación | PASS | No ejecutado |
| Expiración de consola y aislamiento entre tenants | PASS | No ejecutado |

LIVE se ejecutó sobre `ee3a0e6`; el commit publicado `72cd50f` añade cambios visuales y el aviso de recuperación de credenciales.

## Actualización RC30 · auditoría sin campaña

- Runtime IACP DEV `959b149`, 107 rutas/129 operaciones, hash `90b3a86b65a4ecf4c2eda35561b32e1`; Forgejo `feat/plataforma-integral-dev` en `ab18a3c`. Las nuevas pruebas de reconciliación y las certificaciones de backend no cambian el estado LIVE de IACoC.
- El lab responde 200 en health. `/api/v2/session` responde 200 `authenticated=false`; un endpoint protegido responde 401 anónimo. SQLite tiene un administrador local y un tenant; el conector DEV está activo y cifra su Bearer con keyring montado. No se hizo login con el valor local que quedó expuesto durante inspección, ni se restauró ni modificó cuenta/connector.
- Sin autenticación local no fue posible ejecutar el preflight de campaña ni revisar capabilities por GUI. Mutaciones y certificación física de IACoC quedan `BLOCKED`, sin afirmar que la ventana DEV esté libre. No hay datos de recursos de campaña para este corte.
- IACP reporta reconciliación física de entorno 12/12, 619 s, con un solo efecto; IACoC tiene cobertura QA para `result.reconciled` y espera una nueva revisión. `LIVE_GUI_PASS` para ese recorrido sigue pendiente.
- OpenClaw: el recibo inicial está integrado para QA; recuperación/rotación del Gateway Token y pairing administrativo no están en el OpenAPI efectivo. El permiso de revelación de variable no sustituye esos contratos.
- La iteración visual del 22-dic añade QA Chromium local del resumen VPS y Docker y repite el flujo contextual completo (1/1 desktop); lint y tipos pasan en Docker. No cambia ningún estado `LIVE_*` de la tabla, porque la sesión del laboratorio no estaba autenticada y los datos son fixtures.
- [Auditoría RC30 y siguientes pasos](RC30_LIVE_AUDIT.md). Las validaciones de fixtures siguen en [auditoría de suites](TEST_COVERAGE_AUDIT.md); no equivalen a certificación comercial.

## Actualización RC30 · validación local del 22 de diciembre de 2026

Transporte WebSocket y composición del workspace VPS: `QA_PASS` (`V2_VALIDATION_PASS`, `V2_PERSISTENCE_PASS`). En la imagen de producción local solo se comprobó el rechazo de upgrades no autorizados. Ningún estado `LIVE` ni `PHYSICAL` de las tablas cambia.

