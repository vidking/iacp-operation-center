# Roadmap V2

## Hito inicial

Completamos shell React, temas Glass, navegación SPA, command palette, sesión
local, BFF, contratos técnicos, keyring AES-GCM, alta/validación/activación de
conectores para ambas APIs ControlPlane y Overview con evidencia desconectada o parcial.

## Hito técnico actual

El BFF ya consume planes, imágenes, inventario, operaciones y eventos del
OpenAPI técnico publicado. Connectors permite mantener varias fuentes activas,
con confirmación single-tenant idempotente por fuente. Provisioning envía
intenciones KVM de laboratorio con secreto de acceso efímero y
Idempotency-Key; el resultado sigue siendo el estado que IACP publica.

También completamos el primer plano operativo: inventario con filtros de
estado y campos etiquetados, Operations con títulos prácticos y pasos
publicados, Events en actualización acotada, Workers con observabilidad real o
historial explícito, e Incidents derivado de fallos/incertidumbres. Users &
Access aplica los tres roles con asignación por conector y Settings persiste
tema claro/oscuro, tamaño de letra, densidad y movimiento reducido. Las
ausencias de evidencia se presentan como estados compactos, no como paneles
vacíos de pantalla completa.

La reconciliación DEV actual amplía el cliente al OpenAPI observado de 61
paths, agrega catálogo dinámico de servicios, publicación de ambientes, un
formulario con vista previa redactada, seguimiento de provisioning,
reautenticación de Hermes/OpenClaw, gestión básica de dominios, API Explorer de
solo lectura, CRM Simulator técnico restringido a DEV y gestión de Test
Campaigns. Operations conserva localmente run_id creados por IACoC, consulta el
estado individual publicado, permite heartbeat/finalización explícitos y asocia
una KVM mediante el header de campaña cuando el envío ya fue aceptado. El BFF
rechaza mutaciones en conectores PROD. Los campos
`iacoc_current_status` y `current_certification` de
`docs/audits/IACOC_API_RECONCILIATION_2026-12-10.json` distinguen adaptación de
código y certificación real.

## Siguiente hito

Completar las brechas marcadas `PARTIAL`, ampliar los detalles profundos y las
acciones de recuperación que el OpenAPI permita, y terminar el flujo de
consentimiento/handoff de dominios y la administración posterior de conexiones
de agentes. Certificar los módulos nuevos contra DEV y cerrar el hallazgo de
desalineación entre el OpenAPI de campañas y el checkout de código Control
Plane. Completar el seguimiento de resultados finales del Simulator y detectar
cambios de operaciones por ambiente. La consola no rellenará huecos con
métricas sintéticas.

## Hitos posteriores

Añadimos acciones de recuperación autorizada únicamente cuando las capacidades
y permisos publicados por IACP estén disponibles. CRM Simulator será una
herramienta técnica para probar contratos y respuestas de IACP; no sustituye
al CRM ni añade dependencia de facturación, órdenes o cuotas locales.
