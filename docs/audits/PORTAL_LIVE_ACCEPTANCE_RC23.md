# Auditoría funcional del portal empresarial · RC23

Fecha: 18 de diciembre de 2026. Navegación autenticada con Chromium desde Omarchy, sin fixtures ni mutaciones remotas. Se permitió únicamente POST de login local. No se exportaron sesiones, headers, payloads completos ni credenciales. El portal empresarial mantiene su Stack.

## Evidencia del despliegue y del recurso

- El portal empresarial sirvió `index-DHS9cuwn.js`, SHA-256 `269495e9d8f5d6bfed112318ee0de9714ddb901c028add5ef706929d27524cfc`, idéntico byte por byte al bundle del Registry `2.0.0-rc.21-qa-902e84c`. RC22 contiene `index-feWBEiLc.js`. El laboratorio inicial sirvió `index-DIYBgw9a.js` (candidata posterior a RC22). El frontend de producción IACoC observado es RC21; no se inspeccionó el digest privado de la Stack.
- Dos conexiones empresariales: DEV `controlplane-v2` y PROD `controlplane`, ambas LIVE, alcance confirmado y estado `active-partial`. La aplicación observada pertenece a DEV. Se restringió la auditoría del recurso a DEV.
- Conector DEV `d432d557-d94b-4eeb-9a55-482b98f27c63`. Servicio `5d0a0f00-1d18-4f37-86bb-3d66db1a7eda` llamado `agente-hermes`; KVM `58921dd3-f438-4b68-8b17-2b3318848009` por el campo oficial `instance_id`. Estado de servicio `awaiting_customer`, instalación completada y autenticación verificada. El estado actual de energía consultado fue apagado. No implica inferencia funcional actual.
- En el contenedor DEV activo `iacp-controlplane-dev-v1-api-1` se inspeccionaron exclusivamente método, ruta y status de los access logs de los últimos 40 minutos. Se observaron 195 GET management 200, 57 GET capabilities 200, 36 GET power 200 y 13 GET ssh-keys 409 para esos IDs, incluyendo tráfico de otras lecturas dentro de la ventana. También un GET capabilities 500 aislado, sin atribución confirmada a este recorrido.
- La GUI empresarial obtuvo HTTP 200 en `GET /api/v2/service-instances/{service_id}/manage/management` con `mode=self_managed`, `available=false`, `unavailable_reason=SERVICE_NOT_MANAGED`, y `capabilities.environment/application/docker/projects/operation=true`. Las capabilities de IACoC representan compatibilidad estructural de rutas. No reflejan concesión de scopes. Se reproduce el resultado recargando y desde la ruta de VPS asociada.

| Hallazgo | Clasificación | Causa y tratamiento |
|---|---|---|
| Las tarjetas dicen que IACP no publica entorno, Docker o logs | FRONTEND_BUG | El centro de producto confundía contrato con permiso del recurso. Se muestra modalidad, causa de la restricción y se conserva la denegación efectiva. |
| Docker, entorno y registros ausentes del menú | PERMISSION_RESTRICTED | IACP informó `SERVICE_NOT_MANAGED`. La propiedad impide administrar el invitado incluso cuando el contrato existe. |
| Aplicación creada sin administración | PROVISIONING_CONFIGURATION | RC21/RC22 permiten dejar la modalidad vacía; el payload omite `management`. IACP usa `self_managed` si no se registra un permiso. El historial observable no prueba si esta creación histórica omitió el campo, lo seleccionó expresamente o fue traspasada. El estado actual sí prueba la modalidad. El wizard obliga a escogerla cuando el contrato la publica y documenta consecuencias. |
| Versión empresarial atrasada | DEPLOYMENT_MISMATCH | Bundle exacto de RC21 frente al laboratorio posterior a RC22. La actualización manual corresponde al propietario. |
| Consulta 404 de capabilities sin ID del VPS | FRONTEND_BUG | Se observaron 14 llamadas a `/api/v2/instances//maintenance/capabilities` al montar la ruta de servicio. Se añade una guardia común de identificador/conexión al hook; el recurso se consulta una vez resuelta la relación. |
| Claves SSH | PERMISSION_RESTRICTED | El endpoint de claves del VPS devolvió HTTP 409; el código IACP añade restricciones de invitado cuando el VPS está apagado o existe servicio autoadministrado. No se infieren permisos SSH desde la IP. |
| No se puede encender un VPS apagado desde el contexto | FRONTEND_BUG | IACP expone `status=stopped` para un VPS aprovisionado apagado. La UI exigía `ready` para montar las acciones. Se acepta `stopped` para energía y elegibilidad de mantenimiento que no exija invitado en ejecución. |
| Clave de idempotencia en eliminación contextual | BFF_BUG | La ruta de eliminación del VPS generaba una clave nueva incluso si el cliente proponía una. Se valida el UUID y se transmite, manteniendo la generación existente para callers anteriores. |
| Eliminación, traspaso y reinstalación dispersos | FRONTEND_BUG | El borrado de KVM estaba en el diálogo del inventario y la reinstalación en OS. Ahora existe Administración del recurso con acceso contextual, impacto, confirmación y enlace a reinstalación/traspaso. |
| Eliminar una aplicación conservando su VPS; reinstalar/sustituir app | API_CONTRACT_MISSING | El DELETE de servicio en DEV llama a `create_destroy(instance_id)` exactamente igual que DELETE de KVM. No existe contrato no destructivo equivalente. |
| Permisos por acción de servicio Managed | API_CONTRACT_MISSING | `describe()` devuelve siempre `list(ACTIONS)` y no devuelve scopes concedidos. `_require_scope()` verifica la autorización real antes de operar. El BFF no puede presentar ese inventario como permiso granular probado. |
| Entorno efectivo de toda la aplicación y proyectos protegidos | API_CONTRACT_MISSING | `/environment` contiene configuración administrada y revisión, no inventario completo de variables efectivas del contenedor. Los proyectos personalizados se diferencian del inventario Docker observado mediante QGA. |

## Trazabilidad y equivalencia funcional con hPanel

Referencias de experiencia disponibles en el [benchmark previo](../HPANEL_EVOLUTION.md) y matriz de IACP `docs/MATRIZ_EQUIVALENCIA_HOSTINGER.md` en `17224b54`. Se mantiene un diseño propio de Cyberfuel. La tabla distingue lectura de interfaz y resultado físico.

| Experiencia | BFF → IACP efectivo | Estado observado / dependencia |
|---|---|---|
| VPS, red, plan, sistema operativo | `GET /api/v2/instances/{id}`, catálogos/network → `GET /v1/instances/{id}`, catalog/network | Navegación real por instancia y servicio, asociadas oficialmente. |
| Energía | `POST /api/v2/instances/{id}/power/{action}` → `POST /v1/instances/{id}/power/{action}` | Disponible según estado y permisos. Corregida visibilidad en VPS apagado. Mutación no ejecutada. |
| Eliminar VPS y servicios asociados | `DELETE /api/v2/instances/{id}` → `DELETE /v1/instances/{id}` | Confirmación por nombre del VPS, CSRF, Administrator, autorización de recurso, apagado confirmado, idempotencia y seguimiento. El mismo efecto de `DELETE /v1/service-instances/{id}` queda explicado. Se invalida inventario/operaciones al terminar. |
| Reinstalación | `POST /api/v2/instances/{id}/maintenance/reinstall` → `POST /v1/instances/{id}/reinstall`, GET de operación | IACP `instance_features.capabilities()` restringe en presencia de aplicaciones y protege VMID. Requiere acceso nuevo y confirmación; destruye datos y snapshots. |
| Traspaso | `DELETE /api/v2/service-instances/{id}/manage/management` → `DELETE /v1/service-instances/{id}/management` | Revocación definitiva, acceso desde el panel Seguridad. El recurso auditado ya es Self-managed. |
| Docker, inventario, contenedores, Compose, redes, volúmenes y logs | `GET …/manage/projects` y `POST …/manage/docker` → `GET …/docker/projects` y `POST …/docker/operations`, GET guest operation | Contratos publicados. Proyecto observado y editor diferenciado. Permisos denegados para agente-hermes; inventario físico Managed pendiente. |
| Variables y secretos | `GET …/manage/environment`, POST validate, PATCH apply → `GET /v1/service-instances/{id}/environment`, POST validate, PATCH environment | Variables declaradas, revisiones, secretos enmascarados, borrador y validación existentes; lectura denegada por propiedad en el caso real. Falta contrato de observación efectiva del entorno completo. |
| Logs de aplicación | `POST …/manage/application` → `POST …/guest-operations` y GET guest operation | Visor estructurado, búsqueda y consultas automáticas según permisos. Denegado en agente-hermes. |
| SSH, monitorización, snapshots, firewall | `GET …/maintenance/{view}` → endpoints tipados de instancia | Lecturas y secciones navegadas; SSH publica restricción. Mutaciones pendientes. |
| Dominios/TLS | `GET …/domains` y publicación de servicio | Estado publicado visible. Mutaciones y comprobación funcional pendientes. |
| Backups, terminal web, instalación app en KVM existente | Sin contrato DEV suficiente para estas operaciones | Dependencias en matriz de brechas. |

## Contrato y solicitud para Claude

DEV en `a1dd807b8da12e8f8cfc8c8e835ce84f831ede92`, OpenAPI `760da19e011bac152dfb9bb4f1b5a1a31d57fb7c9d0cc493e704a65385b73ff2`, 96 rutas y 115 operaciones. Forgejo rama `feat/plataforma-integral-dev` en `17224b54`; entre ambos commits no hay cambios en `api/`, sí documentación de certificación y herramientas. Otras ramas de agentes y dominios están en desarrollo. No se modificó el Control Plane.

1. `GET /v1/service-instances/{service_id}/management`: publicar scopes concedidos y capabilities por acción/recurso con razón verificable. Reproducible con respuesta HTTP 200 en el caso de esta auditoría, que declara acciones incluso con `available=false`; fuente `api/guest_operations.py:describe`, `scope_of`, `_require_scope`. Necesario para diferenciar una aplicación Managed con scope parcial de una acción habilitada.
2. Contrato de desmontaje de servicio conservando el VPS, y reinstalación/sustitución sobre infraestructura existente. Debe especificar custodia de volúmenes y secretos, datos, DNS, IP, ownership, idempotencia, precondiciones y rollback/reconciliación. Actual `api/main.py:delete_service_instance` ejecuta destroy de KVM. No se propone proxy Docker/SSH.
3. Contrato redacted de entorno efectivo y vínculo del proyecto protegido de aplicación al servicio, distinguir de la configuración declarada y de proyectos personalizados. Exponer revisión declarada y observada, sin secretos recuperables.
4. Historial de provisión con modalidad y scopes solicitados/efectivos, sin valores sensibles. Permitir auditar si la falta de administración procede de elección original, default o revocación.

## Evidencia Chromium

- [Empresarial antes, RC21](../evidence/rc23-live-audit/enterprise-hermes-before.png).
- [Laboratorio con el mismo recurso DEV, ruta servicio](../evidence/rc23-live-audit/lab-hermes-service.png).
- [Laboratorio con el mismo recurso DEV, ruta VPS](../evidence/rc23-live-audit/lab-hermes-vps.png).

26 secciones de ambas rutas empresariales y 26 de la candidata local conectada al mismo DEV se renderizaron en Chromium, incluidas las vistas de restricción de entorno/Docker/logs. Las 14 consultas sin ID desaparecieron en la candidata local; se conservaron las dos respuestas SSH HTTP 409. [Rutas empresariales](../evidence/rc23-live-audit/enterprise-routes.json) y [rutas del laboratorio](../evidence/rc23-live-audit/lab-routes.json). Las marcas restricted/error corresponden a texto observado por el navegador y visible a la presencia de Docker en el menú; no certifican permisos ni operación física. Esto valida navegación de lectura y reproducción del defecto, no operaciones físicas. Las capturas omiten campos de entrada y bloques potencialmente sensibles y se inspeccionaron visualmente.

### Validación de la modalidad y preflight de campaña

En el laboratorio conectado a DEV, Chromium autenticó la cuenta local y abrió el Marketplace real. Se eligió n8n, plan kvm-1, Ubuntu y el perfil de red que publica DEV (`prod_static`, ambiente `lab`). En el paso Revisar y desplegar, la modalidad vacía tenía Deploy deshabilitado; al seleccionar Self-managed apareció la explicación de las capacidades que se pierden; al elegir Managed se mostraron 11 scopes publicados y la acción pasó a habilitarse. No se pulsó Deploy. La prueba usó el catálogo real y bloqueó por red todas las mutaciones salvo login. [Captura del selector Managed](../evidence/rc23-live-audit/lab-managed-review.png).

La auditoría del laboratorio observó 100 operaciones completadas en la página consultada, 6 workers KVM idle y respuesta de lista de campañas sin elementos. Estas lecturas no constituyen un preflight exhaustivo de trabajos/campañas ni una reserva. Falta confirmar con el equipo IACP que existe una ventana compatible, según el paso 3 de [runbook](../validation/LIVE_GUI_CERTIFICATION_RUNBOOK.md). No hubo admisión, aprovisionamiento, reinstalación, borrado ni mutación de recursos existentes. Por tanto, la certificación de Managed positiva y la limpieza física quedan BLOCKED; la propia GUI mostró la restricción real del Hermes auditado.

### Comprobación real de ciclo de vida

En el mismo Hermes DEV, el VPS estaba apagado. La candidata muestra Encender habilitado pese al estado público stopped, Apagar/Reiniciar deshabilitados por estado, reinstalación restringida por aplicación asociada y ausencia explícita de contrato para sustitución. El botón de eliminación combinada permaneció deshabilitado hasta escribir el nombre exacto del VPS. Chromium comprobó que se habilitaba y vació el campo sin pulsarlo. La ruta interceptó cualquier DELETE/POST de operación. [Administración del recurso](../evidence/rc23-live-audit/lab-resource-administration.png) · [zona de acciones destructivas](../evidence/rc23-live-audit/lab-destructive-actions.png). La validación de confirmación es real contra lecturas DEV; el resultado físico permanece pendiente.

El cliente transmite una clave de idempotencia UUID para una intención destructiva. El BFF valida y transmite esa clave a IACP, conserva el control de apagado y autorización local, registra auditoría e invalida el historial de conexión. Una respuesta incierta bloquea la repetición inmediata y obliga a consultar Actividad. El seguimiento obtiene el estado mediante el ID real de operación, sin certificar la eliminación por HTTP 202.
