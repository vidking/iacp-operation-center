# Auditoría de rutas activas IACoC · RC20

Fecha del corte: 17 de diciembre de 2026. Fuente: el route tree de `apps/web/src/router.tsx` y sus componentes efectivamente enlazados, no el inventario de archivos.

## Rutas de portal

| Ruta | Componente activo | Uso y estado |
| --- | --- | --- |
| `/login` | `LoginPage` | Autenticación local; no contiene identidad predeterminada. |
| `/app/overview` | `PortalHome` | Inventarios de servidores, aplicaciones y agentes. Abrir un recurso lleva a su workspace contextual. |
| `/app/advanced` | `AdvancedWorkspace` | Accesos al plano técnico, operaciones y administración local. |
| `/app/advanced/overview` | `HomeRedirect` | Alias de compatibilidad; redirige al resumen de portal. Ya no monta el dashboard de plataforma anterior. |
| `/app/domains` | `PortalHome(domainsOnly)` | Inventario de publicaciones; el detalle se administra desde el contexto de la aplicación. |
| `/app/instances` | `InstancesPage` | Inventario paginado y detalle de KVM con evidencia IACP. |
| `/app/applications` | `ApplicationsPage` | Catálogo e inventario de servicios. Seleccionar un servicio navega a `Application Settings` en su workspace contextual, no a un segundo modal de administración. |
| `/app/agents` | `AgentsPage` → `ApplicationsPage(agentOnly)` | Inventario de agentes publicado por IACP; el detalle Hermes/OpenClaw comparte el workspace contextual. |
| `/app/resources/$kind/$resourceId` | `ResourceManagementPage` → `ResourceWorkspace` | Ruta contextual única para resumen VPS, Docker, producto, entorno, dominios, SSH, seguridad, sistema operativo, métricas, snapshots y logs. |
| `/app/marketplace` | `CloudMarketplacePage` → `ProvisioningPage` → `UnifiedProvisioningWizard` | Aprovisionamiento mediante el flujo compartido. No se reutiliza como instalación dentro de una KVM existente. |
| `/app/provisioning` | `ProvisioningRoutePage` | Wizard de aprovisionamiento publicado. |
| `/app/operations`, `/app/events`, `/app/workers`, `/app/incidents` | páginas de inventario y evidencia de `pages.tsx` | Datos y acciones sujetos a conexión, sesión y permisos publicados. |
| `/app/connectors`, `/app/users`, `/app/settings` | `ConnectorsPage`, `UsersPage`, `SettingsPage` | Administración de conexión, RBAC local y preferencias; no duplican configuración del Control Plane. |
| `/app/api-explorer`, `/app/test-campaigns`, `/app/crm-simulator` | explorador y herramientas internas existentes | Mantienen rutas y controles propios. Las campañas operativas siguen condicionadas por admisión. |

## Secciones del workspace contextual

| Sección | Renderizado activo | Contrato y límites |
| --- | --- | --- |
| Resumen VPS | Tarjetas de aplicación, VPS, métricas e información publicada en `ResourceWorkspace` | Sin cuotas comerciales o fechas inventadas. |
| Docker Manager | `DockerPanel`: inventario, expansión de proyectos, workspace Compose visual/YAML, archivos observados, entorno administrado y logs | El borrador y el Compose observado permanecen separados. Lifecycle conserva autorización y operaciones IACP. |
| Variables y secretos | `EnvironmentPanel` RC19 compartido por aplicación y proyecto | Muestra el entorno declarado/administrado de ese ámbito. No afirma representar todas las variables efectivas del proceso o contenedor. Secretos redactados permanecen protegidos. |
| Registros | `LogViewer` RC19 compartido por aplicación y contenedor | Lectura acotada por operación; no hay terminal interactiva ni streaming publicado en DEV. |
| Configuración de aplicaciones | `ApplicationWorkspace`, `ApplicationReleases` y el panel especializado de agente cuando el catálogo lo habilita | Hermes y OpenClaw usan capacidades del catálogo; las transiciones de release solo están integradas para Hermes. n8n y Nextcloud comparten navegación, entorno, Docker, dominios y logs publicados. |
| Credenciales / Catálogo Docker | `DockerRegistryPanel` y `DockerCatalogPanel` | UI_READY; operaciones deshabilitadas mientras no haya contrato de custodia de registries o catálogo compatible con instalación en KVM existente. |
| Sistema operativo / software | Inventario de Golden Images, política y recorrido de reinstalación | La lista publicada no equivale a autorización para instalar. Mutación destructiva requiere contrato, permiso y admisión. |
| Acceso SSH | `InstanceSshKeys` y política del recurso | Sin acceso SSH directo desde el frontend. |
| Seguridad / firewall | `InstanceFirewall`, condicionado por capacidad y modalidad publicada | No se ofrecen reglas al propietario de un invitado self-managed. |
| Dominios y TLS | `ServiceDomainsPanel` | Servicio, permisos y estado de publicación provienen de IACP. |
| Monitorización | `InstanceMetrics`, `RuntimeUsage` y datos de red publicados | Campos ausentes conservan “No publicado”; no se sintetizan métricas. |
| Snapshots | `InstanceSnapshots` | Contrato de snapshots/restauración separado de backups. |
| Backups | Sección independiente con estado BACKEND_PENDING y vínculo a snapshots | No presenta snapshots como copias de seguridad ni habilita acciones ficticias. |
| Terminal | Estado no disponible con explicación | DEV no publica una sesión de terminal auditable; no se abre SSH, Docker Socket o Proxmox desde el navegador. |
| Actividad | Operaciones registradas en la política del recurso | La operación aceptada no se representa como configuración aplicada sin evidencia. |

## Restos legacy eliminados en este corte

- Se retiró `OverviewPage` y sus helpers exclusivos, que no tenían una ruta activa tras el cambio de `/app/advanced/overview` a `HomeRedirect`.
- Se retiró el placeholder genérico `ModulePage`, que tampoco estaba enlazado desde el route tree.
- Se retiró el modal duplicado `ServiceDetailContent`. El inventario global de aplicaciones lleva al mismo `ResourceManagementPage` y a `Application Settings`, donde se aplican las políticas, se reutilizan los componentes RC19 y se ofrecen operaciones contextualizadas.
- Las rutas de compatibilidad mantienen redirección; no conservan un segundo árbol de interfaz antiguo.
- `EnvironmentPanel` y `LogViewer` tienen un único punto de implementación RC19 en sus contextos de aplicación y Docker.

Los formularios de infraestructura, SSH, sistema operativo, seguridad, dominios y preferencias siguen siendo componentes activos y tipados; no son rutas muertas. La homogeneización visual detallada de cada formulario permanece en progreso y no se marca VISUAL_APPROVED por esta auditoría estática.

La evidencia de Chromium corresponde a estas rutas activas, con fixtures locales identificados: [Resumen VPS, Docker Manager claro/oscuro, proyecto expandido, Compose visual, variables, registros, snapshots, aplicación y agente](../evidence/rc20/README.md). La prueba completa pasó 122/122 escenarios; no sustituye una certificación LIVE ni la aprobación comparativa visual.

## Stash RC19

Se recuperaron de `stash@{0}` la administración especializada, su prueba, el adaptador de releases Hermes y las pruebas BFF/API-client. Se reconciliaron con el workspace RC19 y con la nueva navegación contextual. El stash se conserva intacto. Las capturas históricas incluidas en ese stash no se copiaron: muestran el modal de detalle sustituido en esta misma revisión y no serían evidencia de la ruta que ahora se ejecuta. La evidencia vigente de ruta real se conserva bajo `docs/evidence/rc20/`.

## Certificación

- El HTML y los bundles servidos por `iacoc.cyberfuel.com` coinciden por nombre y SHA-256 con los assets del contenedor local RC19. Esto verifica que la interfaz pública sirve las correcciones RC19 de Variables/Compose/Registros; no revela ni demuestra el digest configurado en la Stack Portainer.
- El login local del laboratorio continúa bloqueado por `401 AUTH_INVALID` para la entrada consultada. No se restableció usuario, no se rotaron credenciales y no se cambió el volumen SQLite/keyring. La certificación de lectura autenticada y la campaña Managed quedan `AUTH_BLOCKED` hasta contar con la credencial local vigente en el gestor aprobado.
- La inspección de Forgejo fue de solo lectura. El ref `feat/plataforma-integral-dev` está en `7aa413c`; el runtime DEV y OpenAPI siguen en `35ccff6`. Los cambios posteriores de Forgejo no se atribuyen al contrato efectivo hasta su despliegue.

Matriz de contratos y brechas: [HPANEL_API_GAP_ANALYSIS.md](../integration/HPANEL_API_GAP_ANALYSIS.md). Evidencia RC19 previa: [reconstrucción de entorno, Compose y registros](../evidence/rc19-reconstruction/README.md).
