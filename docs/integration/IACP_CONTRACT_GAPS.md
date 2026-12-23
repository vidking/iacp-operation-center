# Brechas comerciales para el equipo del Control Plane

Auditoría contra DEV `959b1499001de36889831104f2ced14cda500827`, OpenAPI SHA-256 `90b3a86b65a4ecf4c2eda35561b32e1e992ca40c94189cfbb77296f200ceced3`. La punta observada de Forgejo `feat/plataforma-integral-dev` era `70cf3848`, con evidencia posterior de OAuth, firewall y snapshots. Esa evidencia corresponde al Control Plane.

## Corrección RC31

- La consola de recuperación **sí** existe en el contrato (`console-sessions`, `kind: recovery`, gráfica); falta la interfaz en IACoC. No debe contarse como brecha de «modo de emergencia».
- Scripts posteriores a la instalación, PTR, servidores de nombres y Monarx están declarados fuera de alcance por IACP.
- La terminal de contenedor (`kind: container`, `return_to_host`) queda integrada.

## IACP-GW-01 · P0 · OpenClaw · Recuperación y rotación posterior a la entrega

Un cliente llega al Gateway pero desconoce su credencial. IACP genera un token dedicado y lo publica en el recibo inicial `POST /v1/service-instances/{service_id}/credentials`, con idempotencia y ventana de recuperación. `GET /v1/service-instances/{service_id}/environment` consulta otro almacén. La receta reserva `OPENCLAW_*`, y el contrato individual de variables solo revela secretos administrados registrados. Chromium observó `awaiting_customer`, recibo indisponible y alcance de revelación de entorno presente. No hay evidencia de acceso, pairing ni conversación desde IACoC.

**Para Claude.** Definir y publicar el contrato de metadatos del Gateway OpenClaw por servicio, incluyendo autenticación activa, existencia/custodia de la credencial, estado de aplicación y elegibilidad de revelación o rotación. Usar autorización explícita por tenant y servicio, con permisos distintos para lectura, revelación y rotación, auditoría sin valores, secreto fuera de URLs y consultas cacheables. Si el modo de custodia impide recuperar, publicar la posibilidad de rotación. Una rotación debe responder con una operación idempotente con revisión esperada, reconciliación del resultado después de un timeout y evidencia de verificación en el Gateway. Documentar efectos sobre logins nuevos, sesiones y dispositivos, proveedor/modelo, identidad DNS, VPS/IP y persistencia. Tipar la respuesta de recibo y el motivo de indisponibilidad. Publicar pairing/dispositivos únicamente según el contrato nativo soportado.

Aceptación del equipo IACP: probar autorización, redacción y reintento del mismo intento, login con credencial nueva, rechazo de la anterior en logins nuevos y persistencia tras recreación. Aceptación IACoC adicional: repetir desde Chromium con un recurso propio, sin SSH ni obtención lateral del secreto. Dependencia frontend: adaptador y centro de credenciales reúnen resultados de esos contratos cuando exista publicación compatible.

## IACP-CONSOLE-02 · P0 · VPS y productos con aplicación · Elegibilidad de consola

La asignación desde el host seleccionado está integrada. `POST /v1/instances/{instance_id}/console-sessions` usa `kind=vps`, TTL, ticket de un uso, stream y DELETE. El scope `console-vps` faltaba en la policy efectivamente observada. La GUI ahora explica ese estado sin emitir el POST. El caso concreto es `PERMISSION_RESTRICTED`. La decisión sobre otorgar consola de root a un producto comercial corresponde a IACP.

**Para Claude.** Confirmar cómo se concede ese alcance por producto, variante y estado de lifecycle desde el catálogo o contrato de administración. Considerar publicación de disponibilidad/razón para consola de host, contenedor y recuperación, diferenciando roles, runtime y restricciones. Mantener TTL, un solo uso y revocación. Para varios servicios asociados, publicar la relación efectiva que decide la autorización. Pruebas solicitadas: host protegido, servicio instalado con/sin scope, consola de KVM sin aplicación, sesión/tenant ajenos, cierre y expiración. La GUI necesita semántica verificable antes de ofrecer una sesión y luego debe certificar la shell correcta.

## IACP-ENV-03 · P1 · Valores declarados y efectivos

`GET/PATCH …/environment`, `POST …/environment/validate` y reveal individual están publicados. `GET` lee el conjunto administrado y el catálogo de schemas describe campos posibles. Un nombre de receta sin registro puede tener valor efectivo del proceso, configuración nativa o una credencial de entrega. Las credenciales nativas y variables de contenedor se aplican en operaciones distintas según el schema. DEV rechaza un valor vacío al aplicar. La interfaz puede distinguir una lectura vacía literal de un valor no publicado y conserva esa restricción de escritura.

**Para Claude.** Publicar procedencia, configuración declarada/observada, revisión y fecha de observación por campo, más estado de recuperabilidad por secreto. Redactar valores sensibles e inspecciones amplias. Exponer fallos de aplicación y evidencia de revisión efectiva, idempotencia con revisión esperada y reglas de valores vacíos por campo si se necesitan comercialmente. Confirmar política de inicialización y migración para credenciales anteriores al seeding del almacén. Aceptación: recursos nuevos y existentes, lectura con/sin alcance, cambios mixtos rechazados sin mutación parcial y secretos ausentes de los registros.

## IACP-CATALOG-04 · P1 · Instalación y sustitución contextuales

El catálogo publicó productos, mientras RC28 observó todos deshabilitados en los recursos de su muestreo. La lógica de IACoC también depende de ruta VPS, inventario, estado, imagen admitida, permiso local, contrato, scope `application-lifecycle` e impacto disponible. Las lecturas RC29 encontraron servicios sin ese scope. No permiten reproducir todos los predicados de los recursos exactos de RC28. La GUI ahora identifica el primer requisito pendiente. La sustitución sigue sin certificación física desde IACoC.

**Para Claude.** Si el contrato evoluciona, publicar elegibilidad y razón por VPS/producto, imagen, estado y política. Conservar solicitud idempotente y semántica de recuperación, identidad del VPS/IP, DNS/TLS por aplicación y ausencia de segunda mutación automática tras HTTP 429. Aceptación: recorrido con VPS elegible, recurso restringido, comparación de impacto y verificación posterior de identidad y limpieza.

Fuente de cobertura operación por operación: [Matriz IACP](IACP_OPERATION_MATRIX.md). Criterios de consumidor: [Matriz comercial](../certification/PRODUCT_CERTIFICATION_MATRIX.md).

## Addendum RC30 · runtime y certificaciones recientes

Lectura 2026-12-22: runtime API/workers DEV `959b149`, healthy; OpenAPI 107 rutas/129 operaciones, SHA-256 `90b3a86b65a4ecf4c2eda35561b32e1e992ca40c94189cfbb77296f200ceced3`. La punta `feat/plataforma-integral-dev` es `ab18a3c`; desde el runtime, el diff tiene documentación y pruebas dirigidas, sin modificaciones de código de API/worker. La certificación de reconciliación 12/12 reporta 619 s y un único efecto. El BFF conserva el resultado como evidencia y la UI espera el incremento de revisión; falta consumirlo LIVE desde IACoC.

Corrección documental solicitada a Claude: el §5.3 y la tabla §9 del informe de release declaran resuelta la reconciliación, pero el §7 todavía la incluye en la lista de capacidades no cubiertas. Aclarar que la prueba dirigida posterior sí cierra ese punto para IACP, sin atribuirlo a IACoC.

Los contratos de consola, recibo inicial y reveal siguen publicados. No se encontró en el OpenAPI runtime una operación de recuperación/rotación del secreto persistente del Gateway OpenClaw ni pairing/dispositivos administrativos; su ausencia sigue siendo contrato faltante. El recibo inicial y los 72/72 checks backend de credenciales web no demuestran esos mecanismos. El reciente branch completion y consola/dominios no es el runtime y no autoriza habilitar operaciones.

## IACP-HPANEL-05 · P1 · Operaciones de administración de VPS sin contrato

Consulta del 22 de diciembre de 2026 sobre la copia `docs/audits/IACP_DEV_OPENAPI_2026-12-22_RC30.json` (111 rutas/134 operaciones, SHA-256 `ff64eaf78506d4ba86047c2643fb4e3d07e849543136331f54ffe73ebfa3baf9`). Este corte sustituye las cifras del addendum anterior: la copia ya publica `GET/PUT …/root-password`, `…/access-link` y revelación por variable de proyectos Docker.

No se encontró operación publicada para:

| Función pedida en el portal | Estado en IaCoC |
| --- | --- |
| Cambiar hostname | Fila deshabilitada, «Pendiente en IACP» |
| Resolutores DNS del VPS (`dns/reconcile` es otra operación) | Fila deshabilitada |
| Restablecer firewall a valores iniciales | Fila deshabilitada |
| Restablecer configuración SSH | Fila deshabilitada |
| Borrar registros del sistema | Fila deshabilitada |
| Registros PTR | Sin acción |
| Modo de emergencia o rescate | Sin acción |
| Scripts posteriores a la instalación | Sin acción |
| Licencias | Sin acción |
| Programación de respaldos | Sin acción nueva |

**Para Claude.** Decidir cuáles se ofrecerán y publicar, por cada una, operación, scope, elegibilidad con razón, idempotencia, seguimiento de la operación y evidencia del estado efectivo. IaCoC no las emula.


## IACP-HPANEL-06 · P1 · Paridad con hPanel: mapa completo observado

Recorrido de solo lectura del 22 de diciembre de 2026 por el hPanel del cliente. Sustituye el alcance de IACP-HPANEL-05: el cliente pide ofrecer en IaCoC todo lo que muestra su panel de referencia. IaCoC aporta la interfaz; cada fila sin contrato necesita que IACP la publique. No se repiten como faltantes las capacidades que IaCoC ya consume.

| Menú de referencia | Función | Contrato IACP necesario |
| --- | --- | --- |
| Docker · Credenciales | Credenciales de registros privados (alta, lista, borrado) | CRUD por VPS, secreto nunca devuelto |
| Ajustes · Ajustes principales | Restablecer firewall y SSH, hostname, borrar registros de `/var/log`, resolutores DNS | Una operación asíncrona por acción, con estado efectivo |
| Ajustes · Dirección IP | PTR por dirección | Lectura y cambio de PTR |
| Ajustes · Modo de emergencia | Arranque de rescate y salida | Estado, activar, desactivar, credencial temporal |
| Ajustes · Scripts posteriores | Scripts de inicio reutilizables | CRUD y selección al instalar o reinstalar |
| Sistema operativo · Licencias | Licencias de software | Solo si se comercializan |
| Respaldos | Programación y respaldos automáticos | Lectura y cambio de frecuencia, lista y restauración |
| Seguridad · Escáner de malware | Instalar, analizar, resultados, desinstalar | Operaciones y métricas por VPS |
| Seguridad · Firewall | Grupos de reglas reutilizables y sincronización | Si el contrato actual no cubre grupos compartidos |
| Seguridad · Eventos anti-DDoS | Historial de ataques y mitigación | Lista paginada de eventos |
| Administrador de DNS | Zonas y registros del cliente | CRUD de zona con validación |
| Resumen | Cambiar ubicación, renovación y plan | Decisión comercial; hoy fuera de alcance |

**Para Claude.** Por cada función aprobada: operación en OpenAPI, scope, elegibilidad con razón legible, idempotencia, seguimiento y evidencia del estado efectivo. Indicar explícitamente las que no se ofrecerán para retirarlas del alcance.
