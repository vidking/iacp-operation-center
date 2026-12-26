# IACoC 3.0 — Matriz de capacidades

Contrato: ✔ publicado · ◐ parcial (ver brecha) · ✘ no existe. «—» no aplica.
Estado de 3.0 de todas las filas al iniciar: **NO CONSTRUIDO**. Una fila pasa a LIVE PASS solo desde el navegador
contra un recurso real de DEV, sin CLI ni API externa.

| Capacidad | KVM | n8n | Nextcloud | Hermes | OpenClaw | Brecha |
| --- | :-: | :-: | :-: | :-: | :-: | --- |
| Aprovisionar | ✔ | ✔ | ✔ | ✔ | ✔ | B10 |
| Enumerar proyectos y contenedores | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Crear / editar / eliminar proyecto propio | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Renombrar proyecto | ✘ | ✘ | ✘ | ✘ | ✘ | B3 |
| Editar el proyecto de la aplicación | — | ✘ | ✘ | ✘ | ✘ | B4 |
| Iniciar, detener, reiniciar, recrear | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Detalle, registros y consumo por contenedor | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Terminal del contenedor | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Ver Compose de proyecto propio | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Ver Compose de la aplicación (solo lectura) | — | ◐ | ◐ | ◐ | ◐ | B1 |
| Variables de proyecto propio: ver, cambiar, revelar | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Variables por contenedor | ◐ | ◐ | ◐ | ◐ | ◐ | B5 |
| Ver entorno completo de la aplicación | — | ◐ | ◐ | ◐ | ◐ | B2 |
| Cambiar y rotar variables de la aplicación | — | ✔ | ✔ | ✔ | ✔ | B6 |
| Credenciales nativas de la aplicación | — | ✔ | ✔ | ✔ | ✔ | — |
| Gateway Token | — | — | — | — | ◐ | B7 |
| Clave o suscripción del proveedor de IA | — | — | — | ✔ | ✔ | — |
| Revisiones y restauración de proyectos | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Dominios y TLS | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Energía, métricas, snapshots, reinstalación, hostname | ✔ | ✔ | ✔ | ✔ | ✔ | B12 |
| Contraseña root y claves SSH | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Firewall (Ubuntu/Debian) | ✔ | ✔ | ✔ | ✔ | ✔ | — |
| Cambiar de plan | ✘ | ✘ | ✘ | ✘ | ✘ | B11 |

Condiciones del contrato que la interfaz debe respetar: operaciones de aplicación solo en `managed`; revelar
variables de la aplicación exige el ámbito `environment-secret-reveal` pedido en el alta (los servicios existentes no
lo tienen); proyectos propios: máximo 10, 16 KiB, `image` publicada, puertos desde 1024.
