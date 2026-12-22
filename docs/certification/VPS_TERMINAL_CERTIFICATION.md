# Certificación de terminal del VPS

**Resultado RC29** · `PERMISSION_RESTRICTED` para el servicio OpenClaw observado. Shell interactiva `BLOCKED_ADMISSION`.

La consola se solicita para el UUID del VPS asociado. El portal usa la relación `instance_id` del inventario del conector, y consulta `GET /v1/service-instances/{service_id}/management` para comprobar `console-vps` si hay un servicio activo. El scope `console-container` no concede consola del host. El código DEV autoriza directamente una KVM sin aplicación y exige modo Managed y alcance explícito si encuentra un servicio. Con asociación o alcance inciertos, la GUI explica la causa. La autorización remota sigue siendo la decisión definitiva.

En Chromium empresarial, el conector DEV respondió HTTP 200 a la policy del OpenClaw observado. Su modo era Managed, `available=false` y el scope no incluía `console-vps`. La lectura directa autorizada de tres servicios DEV activos también encontró los tres sin ese scope. Ambas lecturas usaron sus respectivos contextos de autorización. No se emitieron tickets sobre esos recursos. Esta evidencia explica el rechazo del caso observado y no demuestra un fallo general del transporte.

## Custodia

`POST /v1/instances/{instance_id}/console-sessions` usa `kind=vps` y TTL de 900 segundos. El BFF exige sesión de Administrador, acceso al recurso y conexión, Origin y CSRF. Aplica el fingerprint del contrato, mantiene el ticket en memoria y devuelve al navegador solo el ID y URL local. RC29 liga el ticket a la sesión que lo solicitó. El upgrade revalida sesión, permisos, origen, vigencia y versión de la credencial del conector. El BFF vuelve a comprobar autorización local durante el canal. IACP consume el ticket una vez. El canal transporta entrada/salida binaria y controles de tamaño/cierre. El cierre desde la GUI intenta revocar la sesión por DELETE, y la caducidad remota sigue siendo el límite de respaldo.

## Evidencia pendiente para PASS_LIVE_GUI

1. Aprovisionar una KVM nueva admitida desde la GUI. Verificar el UUID y la identidad del host esperado mediante observación autorizada.
2. Abrir la Terminal desde el resumen y comprobar `whoami`, `hostname`, `id`, `pwd` y `uname -a` con respuesta de ese VPS. Validar entrada, salida y resize.
3. Cerrar la consola. Verificar estado remoto, expiración y rechazo de reutilización del stream. Abrir una segunda sesión autorizada.
4. Comprobar el rechazo desde una sesión de menor rol y desde un tenant distinto sobre recursos propios de la campaña, con dos identidades autorizadas. Verificar la limpieza posterior.
5. Repetir en un servicio comercial con scope explícito, cuando el catálogo y la policy lo concedan. Si solo se concede consola de contenedor, registrar el caso separado.

El preflight observó tres operaciones activas y cero jobs activos. Una lectura posterior observó cero operaciones y cero jobs activos mientras se retiraban recursos del usuario. No se confirmó una ventana de mutación y la sesión local no quedó autenticada.
