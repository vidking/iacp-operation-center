# Handoff de integración IaCoC

## Revisión observada

La imagen del contenedor API DEV quedó confirmada por lectura en el IACP Control Plane como `90e0ea9d5eb3188431afb7024eaf20a360d9c17f@sha256:79346433ef1f19a3195875f40dcf257af6e9d3f66335e633068c258fcac86e55`. Una lectura anterior observó `20047f2` durante la misma sesión. El contrato público se obtuvo mediante TLS en [DEV OpenAPI](https://dev-iac.cyberfuel.com/openapi.json) y se cotejó con [Developer Docs](https://dev-iac.cyberfuel.com/docs) y [Swagger](https://dev-iac.cyberfuel.com/swagger). El documento tiene 76 paths y `info.version=1.0.0`.

En `feat/plataforma-integral-dev` se inspeccionaron el commit publicado `90e0ea9` y los cambios visibles del checkout, en modo lectura. El contrato de portal disponible ahí es `docs/INTEGRACION_PORTAL.md`, junto con `scripts/iacp.py`, `api/main.py`, `api/service_models.py`, `api/guest_operations.py` y `api/docker_projects.py`. Los nombres históricos `IACOC_CONTRACT.md` y `CRM_INTEGRATION.md` no aparecieron en los checkouts examinados. El historial identifica `44b1f6e` y `5dedcd1` para Docker y `08526f3` y `20047f2` para dominios posteriores. La revisión `90e0ea9` incorpora cambios de retención de IP.

## Evidencia anterior del orquestador

- `dd7a9f6`, `docs/auditorias/DOCKER_MANAGER_Y_RETENCION_DEV_20261214.md`, registra Docker Manager y lifecycle n8n en DEV a través de CLI/Docs.
- `ffa417f`, `docs/auditorias/DOMINIOS_POSTERIORES_DEV_20261214.md`, registra alias, promoción y reversión de principal en Nextcloud vía CLI, con HTTPS válido.
- Cada campaña IaCoC requiere una conexión DEV de integración, ventana coordinada con el equipo de Control Plane y recursos nuevos en MNG. La GUI debe verificar el resultado asíncrono y la limpieza, incluidas las reservas retenidas por DNS externo según la política vigente.

## Sincronización

Ejecutar `npm run contract:drift` dentro del runner con `IACP_OPENAPI_URL=https://dev-iac.cyberfuel.com/openapi.json`. El chequeo rechaza respuestas sin rutas, detecta diferencias semánticas y lista cambios. Tras una revisión intencional, regenerar tipos con `IACP_OPENAPI_PATH` apuntando al snapshot auditado. Revisar cada método y schema afectado. El BFF comprueba huellas por operación, incluidos los schemas referenciados. La prueba `resource-management.test.ts` verifica que cada huella coincida con el snapshot y que un cambio de enum cierre la capacidad correspondiente. La combinación de modalidad, disponibilidad, operación compatible y sesión determina las acciones expuestas.

## Fase II · 2c55991

DEV incorporó `2c55991` (inicio de sesión único Hermes 1.x) y `9709d60` (evidencia de liberación de IPAM). El OpenAPI publicado sigue equivalente al snapshot de RC4. IaCoC consume ahora `S/domains/{domain_id}/apply` con las acciones publicadas por dominio, `DELETE S/docker/projects/{name}` para proyectos personalizados preservando volúmenes, y el esquema declarativo por aplicación. Reutiliza `publication.tls_observation` y `publication.acme_schedule` sin inferir el emisor efectivo a partir de uno programado.

Para la siguiente sincronización se requieren DTO de (1) issuer efectivo, emisión y política de failover, (2) historial/versionado de Compose y rollback solicitado, (3) autorización y estado de actualización administrada por producto, (4) métricas históricas y diagnóstico auditado de terminal, firewall, backups y snapshots. La [matriz y el procedimiento de certificación Fase II](../validation/HPANEL_PHASE_II.md) registran el alcance.

## Fase III · 2c55991 y contratos en desarrollo

`ca99416` añade evidencia de KVM física para el inicio de sesión de Hermes 1.0.3; chat, WebSocket y actualización quedaron limitados por cupo TLS. El diff visible en `feat/plataforma-integral-dev` incorpora `api/instance_features.py`, operaciones de snapshots y métricas por intervalo y la CLI correspondiente. En la reconciliación, DEV conservaba `2c55991` y esas rutas no aparecían en su OpenAPI. La consola incorpora las capacidades vigentes de retención y traspaso, mientras la activación de snapshots e históricos depende de su despliegue y compatibilidad.

Se solicita al equipo de Control Plane un mecanismo de credencial de integración autorizable por cliente y ámbito, o una entrega aprobada del Bearer DEV vigente para la campaña aislada. El contrato de autorización observado utiliza un Bearer único por entorno. [Laboratorio, certificación y matriz](../validation/HPANEL_CERTIFICATION.md#fase-iii--laboratorio-gui-aislado).
