# hPanel Evolution · fase II

## Alcance del contrato

El baseline funcional es `be595e4` (RC4). La rama de integración del orquestador es `feat/plataforma-integral-dev`. El contenedor DEV observado ejecutaba `2c559918d90325905bc7a6eab5885522fd6a5409`. El OpenAPI servido por HTTPS conserva SHA-256 `fc8d9616e3fc3ca2fba443dd08b53a7905d36c06ebccb22d16495b9336d0bfa8` y coincide semánticamente con el snapshot de RC4. Developer Docs, el contrato `docs/INTEGRACION_PORTAL.md`, la CLI `scripts/iacp.py`, los DTO y las validaciones de la rama se examinaron en lectura. Las fichas de Docker y dominios posteriores al final del contrato son aditivas respecto de su lista inicial de pantallas pendientes.

- **Disponible en DEV**. `2c55991` documenta un solo login para Hermes 1.x y el uso de `/login` en la aplicación. Hermes 0.23.x y OpenClaw conservan la autenticación documentada. El panel abre la URL de acceso publicada por IACP y distingue autenticación, acceso web e inferencia según `publication`.
- **Certificado físicamente por Control Plane**. `9709d60` registra liberación automática de dos direcciones retenidas tras retirar los registros DNS externos de las pruebas. Es evidencia del orquestador y de retención IPAM, con el margen de `90e0ea9`.
- **Disponible e integrado en fase II**. Operaciones managed de dominio, limpieza de proyectos Docker preservando volúmenes, definición declarativa por producto, uso puntual de contenedores y evidencia TLS/ACME publicada.
- **Pendiente o experimental**. Terminal auditado, firewall, backups, snapshots, series históricas y actualización administrada por producto carecen de un contrato listo para IaCoC. La CA piloto en `GET …/tls-ca` entrega PEM para `access_mode=ip`; su alcance y media type son distintos de la política Multi-CA. La consola muestra observación y agenda ACME de IACP cuando existen.

## Matriz de equivalencia

`S` representa `/v1/service-instances/{service_id}`. `LOCAL_PASS` se refiere a pruebas locales. `CONTRACT_PASS` se refiere a OpenAPI y validaciones del BFF. `LIVE_PASS` se reserva para una operación realizada y verificada desde la GUI contra DEV.

| Referencia hPanel / Contabo | Alcance y contrato IACP | BFF y UI | Evidencia y dependencia |
| --- | --- | --- | --- |
| Marketplace, selección de plan e imagen, resumen del despliegue | Catálogo, planes, imágenes y POST de KVM o servicio | INTEGRATED. Wizard RC4 y selección de modalidad preservados | LOCAL_PASS / CONTRACT_PASS. Campaña GUI BLOCKED |
| Workspace, quick actions y modalidad | Instancia, energía y `GET S/management`; acción fija por recurso | INTEGRATED. Modalidad, propiedad, permisos y estado. Las capacidades incorporadas comprueban su contrato antes de encolar | LOCAL_PASS. Terminal / firewall / backups / snapshots NOT_SUPPORTED en DEV |
| Docker Projects, YAML y revisión | `S/docker/projects`, `…/validate`, PUT/DELETE por nombre y `S/docker/operations` | INTEGRATED. Validación con ruta estructural, comparación con Compose redactado, resumen de servicios, revisión, confirmación y borrado que conserva volúmenes | LOCAL_PASS / CONTRACT_PASS. Pendientes variables propias del proyecto, historial de revisiones y restauración manual |
| Docker overview y contenedores | Inventario, inspect, logs y operaciones asíncronas | INTEGRATED. Imágenes, redes, volúmenes, proyectos, uso actual y acciones diferenciadas por tipo | LOCAL_PASS / CONTRACT_PASS. Snapshots bajo demanda; históricos NOT_SUPPORTED |
| Application Settings de n8n, Nextcloud, Hermes y OpenClaw | `/v1/application-schemas/{application_id}`, `S/environment`, `S/guest-operations` | INTEGRATED. Campos y valores declarados por producto, revisiones, generación/rotación write-only y estado publicado | LOCAL_PASS / CONTRACT_PASS. Actualización por producto, mantenimiento avanzado de Nextcloud e inferencia actual PARTIAL |
| Management de agentes | `S/connections`, `S/reauthenticate`, device login, estado de publicación | INTEGRATED. Flujos existentes y estado de acceso, auth, proveedor, modelo e inferencia publicada en contexto de recurso | LOCAL_PASS. OAuth y BYOK físicos BLOCKED |
| Dominios, alias, principal, BYOD y HTTPS | `S/domains`, verificación y `S/domains/{domain_id}/apply`; `publication.tls_observation` y `publication.acme_schedule` | INTEGRATED. Operaciones publicadas por dominio, confirmación, seguimiento y refetch; observación y agenda TLS | LOCAL_PASS / CONTRACT_PASS. Multi-CA PARTIAL: falta política de emisores/failover y emisor efectivo por cert |
| Observabilidad, logs y auditoría | Observabilidad, workers, eventos, operaciones, inventario Docker y logs | INTEGRATED para snapshots, historial de operaciones y logs acotados | LOCAL_PASS. Métricas históricas y descarga diagnóstica NOT_SUPPORTED |
| API Explorer, integración CRM y campañas | OpenAPI, REST allowlist, capacidades de campañas | INTEGRATED. Enrutamiento y controles existentes preservados | LOCAL_PASS / CONTRACT_PASS. Certificación física BLOCKED |
| Suscripciones, precios y checkout | Responsabilidad comercial ajena a IaCoC | OUT_OF_SCOPE | No aplica |

Benchmark público y capturas de referencia de [Docker Projects de Hostinger](https://www.hostinger.com/support/hostinger-vps-how-to-manage-your-docker-projects/), [variables y Compose de aplicaciones administradas](https://www.hostinger.com/support/hostinger-managed-apps-how-to-manage-environment-variables-and-docker-compose-yaml/) y [configuración de Contabo](https://help.contabo.com/en/support/solutions/articles/103000394299-how-to-order-a-contabo-product). La comparación visual usa estructura de navegación y agrupación de acciones de la documentación pública.

## Credencial DEV y certificación física

El volumen SQLite local contiene cero conexiones y cero usuarios. La ruta autorizada `/home/despinoza/Documents/IACP/secrets` está ausente. `/v1/observability` de DEV responde 401 sin Bearer. SSH confirmó identidad y revisión del Control Plane para inspección de solo lectura. El acceso SSH y el Bearer de integración son autorizaciones independientes.

1. Preparar un IACoC aislado con su administrador local, SQLite, keyring separado, `LIVE_ENABLED=true` e `IACP_ALLOWED_TARGETS` con el origen `https://dev-iac.cyberfuel.com` y las direcciones DEV aprobadas por el operador. Usar el bootstrap administrativo local existente por stdin. Conservar TLS válido y el DNS pinning.
2. En **Connectors → Registrar fuente IACP → Preparar conexión DEV**, el administrador del laboratorio pega directamente la credencial Bearer emitida por el procedimiento aprobado para el API DEV y el alcance autorizado de MNG. El scope efectivo debe cubrir inventario/observabilidad, catálogo, altas desechables, operaciones aplicables por recurso, verificación y limpieza. IACP no publicó una lista de scopes OAuth para inventar etiquetas adicionales. La credencial debe corresponder a la integración del laboratorio y su único alcance remoto autorizado.
3. Ejecutar **Agregar y validar**. Verificar catálogo, autenticación y el alcance remoto descubierto. Confirmar explícitamente el alcance single-tenant. Comprobar `LIVE` y estado `active` o `active-partial` con evidencia conforme. Registrar por GUI y mantener los secretos fuera de capturas, trazas y Git.
4. Coordinar una ventana con Control Plane y comprobar que hay al menos un worker y capacidad de laboratorio disponibles para el caso, sin consumir la capacidad de campañas ajenas. Smoke de **concurrencia 1**, desde Marketplace. Configurar `IACOC_GUI_BASE_URL` con el HTTPS del entorno aislado o una URL loopback alcanzable desde Chromium; las claves de idempotencia de la GUI requieren contexto seguro. Los scripts GUI existentes permiten limitar casos y concurrencia; las comprobaciones administrativas se certifican navegando el workspace en Chromium.
5. Ejecutar y verificar KVM primero, luego Nextcloud, n8n, Hermes y OpenClaw uno a uno. Usar el ID de operación, estado de infraestructura, aplicación y modalidad. Para managed, verificar Docker, logs, cambios autorizados y persistencia. Para dominios, seguir la publicación, validar HTTPS y respetar la programación ACME. Para agentes, verificar autorización y una comprobación funcional separada, según lo publicado.
6. Eliminar exclusivamente los recursos desechables de la campaña. Verificar finalización, VMID, IPAM y DNS. Un BYOD que aún resuelve a la IP puede retenerla hasta que el propietario retire el DNS y venza el TTL observado. La certificación de liberación requiere evidencia terminal de IACP.

**Resultado físico de esta candidata: BLOCKED.** Falta una conexión DEV Bearer registrada en el entorno aislado y la coordinación de la ventana MNG. Durante esta fase no hubo escrituras a DEV ni cambios de infraestructura.

## Validación de la candidata

- `./scripts/validate.sh` aprobó lint, TypeScript, 66 pruebas de workspace, build y 95 escenarios Playwright, incluidos cinco viewports y rendimiento de navegación. Se corrigió el selector de tabla que se volvió ambiguo al incorporar el uso de Docker, y el fixture declara las capacidades de escritura que prueba.
- `./scripts/validate-persistence.sh` aprobó 40 pruebas BFF. Las pruebas verifican alias permitido, acción no publicada, proyecto protegido, limpieza preservando volúmenes, validación Compose sin insumos en el error, rechazo de PROD mal etiquetado, CSRF, idempotencia y revocación.
- `IACP_OPENAPI_URL=https://dev-iac.cyberfuel.com/openapi.json npm run contract:drift`, dentro del runner, devolvió `OPENAPI_DRIFT_CLEAR`. El smoke OCI aislado aprobó salud, readiness, sesión anónima y ruta SPA. El endpoint operativo devolvió HTTP 401 sin sesión.
- El build de producción divide el workspace en un chunk de 24,56 kB minificado. El chunk inicial es de 691,60 kB minificados y conserva la advertencia de Vite. Las [capturas Chromium de fase II](../evidence/hpanel-phase-ii/README.md) registran los módulos modificados.

## Actualización manual y rollback

Aplicar el digest de esta candidata en `IACOC_IMAGE` de la Stack Portainer, con la Registry privada `scm.cyberfuel.com` seleccionada. Conservar el volumen `configuration-v2`, el archivo indicado por `IACOC_KEYRING_HOST_FILE`, el `LIVE_ENABLED` vigente y la allowlist `IACP_ALLOWED_TARGETS`. El [procedimiento de Portainer y preflight](HPANEL_CERTIFICATION.md#validación-de-entrega-y-portainer) detalla red `proxy_network`, router `websecure`, TLS y backup de SQLite y keyring.

Guardar el digest efectivo anterior antes de actualizar. Para volver atrás, restaurar ese valor en `IACOC_IMAGE`, redeplegar con los mismos volúmenes y comprobar readiness y login. Si la Stack está en RC4, su referencia es `scm.cyberfuel.com/cyberfuel/iacoc@sha256:4738298a294948269218103f49524366e16af125ce85b241491d3acd75ea29a9`. El código de fase II conserva el esquema SQLite de RC4.

## Entrega OCI 2.0.0-rc.5

- Commit funcional `1e0b6970565a31a899e971f904b91470534b7b47`, publicado en `feat/iacoc-hpanel-evolution`.
- Tag `scm.cyberfuel.com/cyberfuel/iacoc:2.0.0-rc.5-1e0b6970565a31a899e971f904b91470534b7b47`.
- Digest del índice `sha256:5c1a58a0758b4ee2cfaeef09d19b445bbe46f64e098f3bb7b269dc49d771a30d`.
- Manifiesto `linux/amd64` `sha256:d5897df7fc5972fd3ac1587b2b7fdf320cfc052e5ac62638f1b62df02c4e532f`.

```dotenv
IACOC_IMAGE=scm.cyberfuel.com/cyberfuel/iacoc@sha256:5c1a58a0758b4ee2cfaeef09d19b445bbe46f64e098f3bb7b269dc49d771a30d
```

Publicación mediante `docker buildx build --platform linux/amd64 --target production --push`. El inspect remoto del tag coincidió con el digest devuelto por Buildx. `docker buildx imagetools inspect --raw` confirmó el manifiesto amd64. El pull autenticado con `docker pull --platform linux/amd64` por digest y `docker image inspect` confirmaron arquitectura, versión y revisión. El smoke del artefacto remoto pasó en un contenedor aislado con red deshabilitada y LIVE apagado. Compose resolvió el digest publicado, filesystem de solo lectura y cero puertos publicados. La actualización empresarial queda a cargo del flujo manual de Portainer.
