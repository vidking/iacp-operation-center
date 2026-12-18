# Auditoría de rutas y componentes activos · RC21

Fecha: 17 de diciembre de 2026. La fuente del inventario es el route tree de `apps/web/src/router.tsx` y sus importaciones activas.

| Ruta activa | Renderizador | Resultado de revisión |
| --- | --- | --- |
| `/login` | `LoginPage` | Login local; las claves llegan al BFF y no se definen usuarios predeterminados. |
| `/app/overview` | `PortalHome` | Resumen e inventarios contextuales. |
| `/app/instances` | `InstancesPage` | VPS y aplicaciones publicados por IACP; búsqueda actual usa `Busca por nombre`. |
| `/app/applications` | `ApplicationsPage` | Catálogo/inventario de aplicaciones; el detalle abre el mismo workspace contextual. |
| `/app/agents` | `AgentsPage` → `ApplicationsPage(agentOnly)` | Inventario de agentes; Hermes y OpenClaw abren su centro específico dentro del recurso. |
| `/app/resources/$kind/$resourceId` | `ResourceManagementPage` | Ruta única para Overview, Docker, Application Settings, Environment Variables, Logs, Domains & TLS, SSH, seguridad, sistema, monitorización, snapshots y demás secciones disponibles. |
| `/app/domains` | `PortalHome(domainsOnly)` | Inventario de dominios. El estado y las acciones siguen en el recurso asociado. |
| `/app/marketplace` | `CloudMarketplacePage` | Navega al wizard de aprovisionamiento KVM; no se usa como instalador dentro de una KVM existente. |
| `/app/provisioning` | `ProvisioningRoutePage` | Wizard de aprovisionamiento existente. |
| `/app/advanced` | `AdvancedWorkspace` | Navegación al plano técnico actual. |
| `/app/advanced/overview` | `HomeRedirect` | Alias de compatibilidad que vuelve al resumen; no monta el dashboard anterior. |
| `/app/operations`, `/app/events`, `/app/workers`, `/app/incidents` | Inventarios remotos de `pages.tsx` | La consulta depende de sesión y conexión. `RemoteModulePage` es un renderizador común de estas rutas activas, no el placeholder legacy `ModulePage`. |
| `/app/connectors`, `/app/users`, `/app/settings` | `ConnectorsPage`, `UsersPage`, `SettingsPage` | Administración local; no replica el estado autoritativo de IACP. |
| `/app/api-explorer`, `/app/test-campaigns`, `/app/crm-simulator` | Herramientas internas existentes | Mantienen contrato y permisos propios. El formulario de campañas incluye `agent_recipe`, `tls_mode` y los campos Multi-CA de staging publicados por DEV. |

## Administración contextual de aplicaciones

`ApplicationWorkspace` ahora renderiza centros propios para Hermes Agent, OpenClaw, n8n y Nextcloud. Sus hechos proceden de `service`, `PublicationStatus`, `service-provisioning` y el catálogo de aplicaciones ya consultados por la ruta. Los estados de pairing, SSO, almacenamiento, workflows o releases no publicados se mantienen como ausencia de evidencia; no se fabrican operaciones para rellenarlos.

Los centros muestran capacidades y condiciones de acceso de entorno, Docker, logs, dominios/TLS y releases. Los vínculos aparecen únicamente cuando la autorización/consulta de IACP habilita la sección. Releases mutables continúan integrados solo para Hermes en DEV. El código de releases Nextcloud/n8n presente en `feat/lifecycle-apps` no se atribuye al runtime y permanece pendiente de publicación contractual.

## Eliminación legacy y stash RC19

- Las rutas activas no referencian el dashboard de plataforma anterior, `ModulePage` placeholder ni el modal `ServiceDetailContent`.
- Variables, Compose y registros continúan usando las implementaciones RC19/RC20 ya montadas por `ResourceManagementPage`; no se añadió una segunda versión de esos editores.
- Se inspeccionó `stash@{0}` sin aplicarlo ni eliminarlo. Los adaptadores de release, pruebas BFF/API-client y el workspace especializado que contiene coinciden con el trabajo ya incorporado a RC20. Los archivos donde RC20 reconstruyó interfaz (`docker-manager.tsx`, `environment.tsx`, `page.tsx`, router, estilos y auditorías) difieren de la base antigua del stash; aplicarla completa revertiría las correcciones actuales. El stash se conserva intacto para comprobaciones futuras.

## Sesión local y evidencia LIVE

El laboratorio `localhost:5183` se encuentra en RC21, con sus volúmenes SQLite/keyring originales. La credencial local QA se recuperó mediante `updateUser` con Argon2id; antes se copiaron ambos volúmenes a los respaldos RC21. Chromium llegó a `/app/overview` autenticado. El inventario DEV consultado desde `/app/instances` publicó 25 VPS y una aplicación en total, pero ninguna coincidencia para el filtro `hermes-agent`; por ello no se realizaron acciones mutativas ni certificación física.

La regresión GUI se ajustó a la búsqueda y tarjetas actuales. Distingue login correcto de `LIVE_GUI_BLOCKED` cuando DEV no publica un recurso objetivo, y no crea ni modifica infraestructura. Esta lectura es evidencia de acceso/inventario, no `LIVE_VERIFIED` de administración ni aprobación visual.

El detalle de contratos y dependencias sigue en [HPANEL_API_GAP_ANALYSIS.md](../integration/HPANEL_API_GAP_ANALYSIS.md). No se accedió a Portainer ni se modificó el Control Plane.
