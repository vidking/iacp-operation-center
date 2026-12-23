# Paridad funcional con hPanel por módulo (RC34)

Referencia: capturas y recorridos de hPanel aportados por el propietario. Diseño propio de Cyberfuel Cloud.

Estados: **Hecho** (funciona con el contrato vigente y tiene pruebas con datos de prueba), **Parcial**,
**Sin contrato** (IACP no publica la operación; se muestra como no disponible, sin simular).
La columna LIVE indica prueba física desde IACoC contra DEV; "no" significa sin probar, no que falle.

| Módulo | Estado | Diferencias frente a hPanel | LIVE |
|---|---|---|---|
| Inicio | Parcial | Saludo, pestañas y lista; sin bloques de negocio ni recomendaciones | no |
| Inventario VPS | Hecho | Sin columnas de ubicación ni vencimiento (no publicadas) | lectura |
| Aplicaciones y agentes | Hecho | — | lectura |
| Resumen del servidor | Hecho | Sin facturación, renovación ni ubicación | lectura |
| Consola web | Hecho | — | host y contenedor, kvm-4 (RC31) |
| Ajustes principales | Parcial | Contraseña root hecha; los otros cinco ajustes se muestran sin contrato | no |
| Claves SSH | Hecho | — | no |
| Dirección IP | Parcial | PTR sin contrato | no |
| Modo de emergencia | Sin contrato | Pantalla sin operación; la consola `recovery` (VNC) sigue sin interfaz | no |
| Scripts, credenciales de Docker, licencias, malware, anti-DDoS | Sin contrato | Pantallas sin operación | — |
| Sistema operativo y software | Parcial | Rejilla y buscador; catálogo limitado al propio | no |
| Administrador de Docker | Parcial | Proyectos, contenedores, Compose visual/YAML, entorno, registros, historial y terminal; efecto real de un cambio sin verificar | terminal de contenedor |
| Restauración de Compose | Parcial | Sin verificar el resultado en una KVM | no |
| Variables y secretos | Hecho | — | no |
| Snapshots | Hecho | — | no |
| Respaldos automáticos | Sin contrato | Se informa que no están disponibles | — |
| Monitorización | Hecho | Histórico de disco no publicado; se muestra el valor actual | no |
| Firewall | Hecho | — | no |
| Dominios y TLS | Hecho | — | no |
| Administrador de DNS | Parcial | Lleva a los dominios de las aplicaciones; sin editor de zonas | no |
| Asistente de creación | Parcial | Flujo propio por pasos | no (con esta interfaz) |
| Conexiones, usuarios, configuración | Propio | Herramientas internas sin equivalente en hPanel | — |

## Certificación LIVE por producto (kvm-4)

| Producto | Aprovisionar | Autenticar | Administrar | Reinicio/recreación | Eliminar |
|---|---|---|---|---|---|
| KVM | RC30 | terminal | no | no | RC31 |
| n8n | RC31 | no | terminal | no | RC31 |
| Nextcloud | no | no | no | no | no |
| Hermes | no | no | no | no | no |
| OpenClaw | no | no | no | no | no |

No hay certificación comercial mientras queden filas sin probar.

# Cobertura de pruebas: de 137 a 93 escenarios Chromium (RC30 → RC31)

`navigation.spec.ts` se ejecuta en cinco tamaños, así que cada título retirado allí restaba cinco escenarios.

| Título retirado | Motivo | Cobertura actual |
|---|---|---|
| CRM Simulator: ambos modos sobre el asistente | Módulo eliminado | No aplica |
| Tres escenarios de campañas de laboratorio | Pantalla eliminada | No aplica |
| Workers en grilla; Operations como historial; VMID en eventos | Pantallas eliminadas | No aplica |
| Nodo e IP de aplicaciones solo por `instance_id` | La columna se retiró | "resuelve servicio asociado desde KVM por instance_id" |
| Ciclo de vida con IP y acceso publicados | Modal antiguo eliminado | Resumen del VPS y "lista los VPS con nombre canónico" |
| Filtro de apagadas y excluye eliminadas; eliminadas solo en historial | Filtros eliminados | `inventory-views.test.tsx` (migrado en RC32) |
| Limpieza de registro pendiente y de provisión fallida sin VMID | Modal antiguo eliminado | `instance-power-actions.test.tsx` |
| Reintento de red temporalmente no disponible | Vista antigua eliminada | `inventory-views.test.tsx` (migrado en RC32) |

RC32 añade `visual-audit.spec.ts`: todas las rutas y secciones en 1440, 1920, 768 y 390 px, en claro y
oscuro, más los desplegables. Falla ante desbordamiento, contraste insuficiente, controles sin nombre,
jerga visible o errores de la interfaz. Usa datos de prueba; no sustituye la certificación LIVE.

## RC33: componentes heredados retirados

| Componente | Decisión |
| --- | --- |
| Sección Infraestructura e identificadores técnicos | Eliminada; IP y sistema quedan en Resumen y Dirección IP |
| Tarjetas «Conexión SSH» y «Acceso al invitado» | Eliminadas; el comando SSH sigue en el Resumen |
| Bloque «Proveedor de IA» en Docker | Eliminado; vive en Configuración de la aplicación |
| Capacidades, modalidad y esquema en Configuración | Eliminados |
| Fases de aprovisionamiento | Sustituidas por cinco pasos comprensibles |
| Identificador y fecha de operación | Eliminados de la interfaz; la auditoría del BFF no cambia |
