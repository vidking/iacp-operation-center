# Inventario hPanel → IACoC: brechas de contrato y restos heredados

2026-12-25. Contrato revisado: 150 operaciones (`CLASIFICACION_CONTRATO.md`). Portal: RC44 más `7a8bb03`.

## 1. Funciones de hPanel sin operación en el contrato

No se intentó ningún endpoint: no existe. El portal muestra la pantalla y avisa que no está disponible.

| Pantalla hPanel | Operación |
| --- | --- |
| VPS · Ajustes | Restablecer firewall a valores de fábrica; restablecer SSH; borrar registros de `/var/log`; cambiar resolutores DNS |
| VPS · Dirección IP | Establecer registro PTR |
| VPS · Modo de emergencia | Arrancar sistema de rescate |
| Sistema operativo · Scripts | Crear script posterior a la instalación |
| Docker Manager · Credenciales | Guardar credenciales de registro privado |
| VPS · Resumen | Mejorar plan (cambiar el plan del VPS). Visto por la sesión IACP; previsto en la próxima candidata |
| Uso del servidor | Histórico de disco: `/metrics` solo publica el valor actual |
| Licencias | Listar y asignar licencias |
| Seguridad | Escáner de malware; historial de eventos DDoS |
| Dominios | Registro y compra (fuera de alcance por decisión del propietario) |

## 2. Se comporta distinto

| Pantalla | Endpoint | Hoy |
| --- | --- | --- |
| Agente · Proveedor de IA | `POST /v1/service-instances/{id}/reauthenticate` | 422 al pasar de suscripción a API key si nació con suscripción. Anunciado para la candidata |
| Aplicación · Retirar | `POST /v1/service-instances/{id}/application/removal` | Borra los proyectos Docker propios. Anunciado `preserved_projects` |
| Agente · Proveedor tras la entrega | `POST .../reauthenticate` | 409: se cambia desde el agente o variables de entorno |
| Aplicaciones · Cancelar instalación | `POST /v1/service-jobs/{id}/cancel` | Existe; falta el botón (IACoC) |
| Agente · Canales | `POST /v1/service-instances/{id}/connections` | Existe; falta la pantalla (IACoC) |
| VPS · Ajustes · Nombre de host | `GET /v1/instances/{id}/hostname` | Un 502 aislado el 2026-12-26 00:2x UTC antes de un borrado |

## 3. Restos heredados

Son de la interfaz de IACoC (los corrige IACoC):

- Asistente: franja «Conexión · Control Plane V2» y ambiente «Laboratorio» a la vista del cliente.
- Asistente · revisión: identificadores crudos (`ubuntu-2404`, `kvm-4`, `Prod_Static`), tres tarjetas de acceso y la de «Administración desde el portal».
- Asistente · pie: «Solicitudes recientes», «Seguimientos (n)» y «Seguir otra operación» (pide un ID de operación).
- Inventarios: selector de conexión «ControlPlane».
- Navegación: rutas `api-explorer` y `connectors` (administración; hPanel no las tiene).

Dependen de datos que IACP publica sin nombre para el cliente:

- `GET /v1/network-profiles`: `profile_id` (`prod_static`, `lab_dhcp`) como nombre visible.
- `GET /v1/plans`: `plan_id` (`kvm-4`); el portal lo rotula «KVM 4».
