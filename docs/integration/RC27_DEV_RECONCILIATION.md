# RC27 · reconciliación DEV y seguridad

## Control Plane efectivo

El 22-12-2026, la inspección de solo lectura del Control Plane mediante el alias autorizado confirmó que la API y los doce workers DEV ejecutan `959b1499001de36889831104f2ced14cda500827`. Forgejo publicó `3343489` en `feat/plataforma-integral-dev`. El diff de API y worker entre ambas revisiones es vacío. El OpenAPI remoto conserva 107 rutas, 129 operaciones y SHA-256 `90b3a86b65a4ecf4c2eda35561b32e1e992ca40c94189cfbb77296f200ceced3`.

Los cambios desde el runtime del snapshot RC26 migran la identidad DNS a publicación por aplicación y las observaciones TLS a (instance_id, fqdn). El informe `docs/release/INFORME_CERTIFICACION_RC.md` del Control Plane acredita 33/33 comprobaciones físicas de instalación, baja y sustitución preservando la KVM y su IP sobre 959b149. Se mantiene una sola aplicación de catálogo viva por KVM. Los proyectos Compose múltiples siguen siendo una capacidad diferente. El borde compartido fue revertido de la candidata y queda experimental.

| Capacidad | Integración RC27 | Evidencia y límite |
| --- | --- | --- |
| Catálogo y sustitución | Búsqueda contextual de imágenes y aplicaciones, selección de producto en el VPS y enlace al wizard existente. Alta disponible según identidad del VPS, inventario leído sin error, contrato publicado, administración local y producto habilitado. | IACP 33/33; consumidor LIVE mutativo pendiente. La baja independiente conserva KVM/IP conforme al impacto remoto. |
| Identidad y publicación | Exclusión de servicios cuyo estado publicado es deleted al resolver el contexto; selección explícita conserva el identificador oficial y el workspace reinicia estados locales si cambia la selección. | Dominios y TLS continúan consultándose por service_id/domain_id; no se agregan rutas. |
| Configuración | Validación compartida de valores obligatorios y opcionales, límites, patrones y campos condicionales del catálogo en wizard y reconstrucción. | La API conserva la validación definitiva. Formatos inválidos se explican antes de enviar. |
| Variables, secretos, Docker, Compose, logs | Superficies RC26 conservadas, revisiones y scopes de IACP. | Certificación backend 102/102 anterior; consumidor mutativo pendiente. |
| Terminal y acceso | Consola oficial VPS/contenedor/recuperación, root y claves SSH integrados. | No se abre una sesión privilegiada sobre recursos existentes. |
| Snapshots y firewall invitado | Módulos existentes de snapshots y firewall mediante IACP. | Backups externos PBS/Veeam y firewall de hipervisor fuera de alcance. |
| Credenciales | Recibo parcial, revelación individual y reemplazo mediante entorno según scope. | Falta schema de respuesta seguro del recibo en OpenAPI. |
| OAuth | Reanudación oficial integrada. | IACP certificó autorización y reanudación con TLS staging; entrega pública e inferencia después de recreate pendientes. |

La matriz generada de 129 operaciones mantiene una tarea de integración parcial del recibo. No hay nuevos endpoints publicados.

## Auditoría npm

Auditoría en Docker sobre el lockfile RC26 y posterior al ajuste compatible.

| Conjunto | Antes | Después |
| --- | --- | --- |
| Todos los workspaces | 14: 8 moderadas, 2 altas, 4 críticas | 5: 1 moderada, 2 altas, 2 críticas |
| npm audit --omit=dev | 1 moderada (semver) | 0 |

Se actualizó exclusivamente el conjunto solicitado de dependencias compatibles con las restricciones existentes: semver 6.3.2/7.8.6, cross-spawn 7.1.2, minimatch y su cadena, Vite 6.4.6 y typescript-eslint 8.77.0. No se ejecutó audit fix --force.

Las restantes corresponden a Vitest, @vitest/mocker, tinypool, jsdom y parse5. El auditor propone Vitest 5.1.2 (salto desde 3) y jsdom 31.3.0 (salto desde 26); requieren una migración independiente del runner y revisión de compatibilidad. Vitest y jsdom solo se invocan en pruebas. La etapa production instala dependencias del BFF con omit=dev y sirve el frontend compilado. La inspección de RC26 confirmó semver anidado en Fastify y ausencia de los paquetes de prueba señalados. La auditoría npm no constituye un escaneo de vulnerabilidades del SO o del runtime Node. Vitest y su mocker tienen avisos de traversal e inyección mediante registro de mocks; tinypool tiene un aviso de prototype pollution con posible ejecución de código en opciones del worker. jsdom/parse5 tienen un aviso de denegación de servicio en el procesamiento de HTML. Son dependencias del runner con entradas de prueba controladas y no aparecen en la imagen desplegable.

## Admisión LIVE

Chromium autenticado en el laboratorio con Secret Service consultó el conector DEV. Catálogo HTTP 200 (los cuatro servicios de aplicación más KVM en el wizard), inventario HTTP 200 con seis servicios awaiting_customer (tres n8n y tres Nextcloud), cero jobs activos y una operación activa en la segunda lectura. El listado local de campañas devolvió cero registros; no acredita ausencia de campañas de otros consumidores. El preflight del runbook exige confirmar una ventana compatible con el equipo IACP y no ejecutar altas mientras haya operaciones abiertas. Los recursos ajenos se mantienen en modo lectura.

## Evidencia del formulario y límites de esquema

En la imagen funcional 9041298, Chromium cargó con el catálogo DEV los cuatro formularios sin enviar altas ni consultas de modelo con credenciales. Hermes y OpenClaw publican un mínimo de 12 caracteres para la contraseña web y el portal mostró la validación al introducir un valor de prueba corto, eliminado inmediatamente. Los esquemas UI de n8n y Nextcloud publican `secrets.owner_password` y `secrets.admin_password`, pero sin `validation.minLength`, patrón ni condición de generación. Confirmado en `api/provisioning_catalog.py` de 959b149. Se requiere publicar las restricciones efectivas en ese esquema para unificar la validación previa sin inventar reglas. La validación definitiva de IACP sigue vigente.

Durante el smoke funcional posterior, los servicios observados cambiaron a installing. La búsqueda por catálogo funcionó desde rutas de servicio n8n y Nextcloud y desde el VPS de n8n; la ruta VPS de Nextcloud no completó la comprobación dentro del plazo. No se modificó su estado ni se abrió una sesión de entrega.

El preflight repetido durante QA informó cero operaciones abiertas y cuatro jobs de provisión activos; el inventario tenía cuatro servicios installing y dos awaiting_customer. La campaña del consumidor continúa bloqueada por la concurrencia efectiva, independientemente de la autorización del usuario para crear recursos desechables.
