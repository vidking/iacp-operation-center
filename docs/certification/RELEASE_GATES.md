# Gates de calidad y certificación comercial

| Gate | Evidencia de salida |
| --- | --- |
| 1 · Calidad de código | Diff revisado, lint, tipos y build en Docker |
| 2 · Unidad y componentes | Suites completas y regresiones focalizadas en fallos encontrados |
| 3 · BFF, seguridad y persistencia | Roles, CSRF, tenant, contexto, redacción, SQLite y keyring |
| 4 · Conformidad IACP | Revisión efectiva DEV, SHA OpenAPI, matriz y permisos por acción |
| 5 · Chromium QA y visual | Rutas reales del frontend sobre fixtures de test, ambos temas, escritorio/tablet/móvil, capturas inspeccionadas |
| 6 · Chromium LIVE con mutaciones | Admisión vigente, recurso desechable propio, intención desde GUI y resultado remoto |
| 7 · Uso efectivo | Para KVM, shell identificada. Para Nextcloud, archivo recuperado. Para n8n, ejecución de un workflow inocuo. Para Hermes y OpenClaw, conversación real y acceso con el mecanismo del producto |
| 8 · Recuperación y cierre | Reinicio o recreación según contrato, persistencia, eliminación, inventario y cleanup verificado |

Una imagen QA requiere gates técnicos aplicables y evidencia explícita de bloqueos. La certificación comercial de cada producto requiere sus gates LIVE y ausencia de bloqueos críticos de entrega, acceso, administración, persistencia y baja. La publicación de un digest es una operación de entrega de software. El estado comercial se registra por separado en la [matriz](PRODUCT_CERTIFICATION_MATRIX.md).

Una campaña solo comienza con la confirmación y el preflight del [runbook LIVE](../validation/LIVE_GUI_CERTIFICATION_RUNBOOK.md). Nunca conservar valores sensibles en trazas, capturas, HAR, historial URL o informes. Las comprobaciones de una credencial deben registrar solo el resultado. Si la campaña termina con estado incierto, preservar evidencia y detener los reintentos destructivos.
