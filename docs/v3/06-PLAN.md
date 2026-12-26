# IACoC 3.0 — Plan de implementación y certificación

Rama `feat/iacoc-v3-clean-slate`. RC45 (`2.0.0-rc45-qa-94b732f`,
`sha256:524e5f1a47ac8dda427a2de54f435910554e0561e9b3835f49218beaafe008b6`) sigue desplegada sin cambios.

| Módulo | Contenido | Terminado cuando |
| --- | --- | --- |
| M0 Base | `apps/portal`, sistema de diseño, acceso, conexiones, cliente y gateway v3, seguidor de operaciones | Se entra, se elige conexión y se listan recursos reales |
| M1 Docker | Proyectos, contenedores, detalle, registros, terminal, visual + YAML, revisiones, dominios | Pasos 2–6 y 9–11 del caso obligatorio |
| M2 Variables y credenciales | Entorno por proyecto y aplicación, secretos, credenciales nativas, Gateway Token, IA | Pasos 7 y 8 |
| M3 Servidor | Inicio, listas, resumen, energía, terminal del VPS | — |
| M4 Crear | Los cinco productos | Paso 1 |
| M5 Administración | Monitorización, sistema, snapshots, firewall, SSH, ajustes, actividad | — |
| M6 Certificación y relevo | Matriz completa en DEV, imagen, despliegue y retiro de `apps/web` | Todo lo visible en LIVE PASS |

Orden: M0 → M1 → M2 → M3 → M4 → M5 → M6. M1 va antes que el resto por ser la prioridad máxima.

## Certificación

1. **QA** (IACP-QA): tipos, lint, unitarias, contrato (cada respuesta validada contra su esquema) y navegador.
2. **LIVE** (solo con ventana certificada de IACP): desde el navegador, con el laboratorio de IACoC 3.0 en IACP-QA
   contra DEV, una kvm-4 propia a la vez, limpiando al terminar. RC45 no se sustituye.
3. Estados por celda: NO CONSTRUIDO · QA PASS · LIVE PASS · BLOQUEADO (brecha) · NOT TESTED.

Caso inicial obligatorio: aprovisionar n8n → Docker → contenedor PostgreSQL → registros → terminal → Compose →
variables → credenciales en contexto → proyecto propio → editar en visual y YAML → persistencia sin pérdida de datos.

Dependencias externas: digest certificado y ventana de IACP (bloquean LIVE, no la construcción); B1, B2 y B8.
