# IACoC 3.0 — Arquitectura propuesta

## Principios

1. El contrato certificado de IACP define qué existe. La interfaz no muestra un control sin operación permitida.
2. Un solo modelo de recurso: un VPS, con o sin aplicación. KVM, aplicación y agente comparten pantallas.
3. Las respuestas sin esquema se validan en el BFF con un esquema propio (zod) antes de llegar al navegador.
4. Ningún secreto en URL, caché persistente, log ni captura.

## Qué es nuevo y qué se conserva

| Parte | Decisión |
| --- | --- |
| Frontend | **Nuevo** en `apps/portal`. No importa nada de `apps/web`: ni componentes, ni CSS, ni rutas |
| BFF: rutas de producto | **Nuevas**, por módulo, bajo `/api/v3`, con lista cerrada de operaciones del contrato |
| BFF: autenticación, sesiones, cifrado AES-GCM, política de salida (IP/DNS/TLS) y esquema SQLite | **Se conservan**. Ya cumplen las reglas del proyecto y rehacerlos obligaría a migrar usuarios, conexiones y keyring |
| `apps/web` (RC45) | Congelada. Se retira del repositorio solo después de certificar 3.0 |

## Capas del portal

```
apps/portal/src/
  app/        arranque, rutas, sesión, marco de navegación
  ui/         sistema de diseño Cyberfuel: tokens, botones, tablas, pestañas, diálogos, campos secretos
  features/   inventory · create · server · docker · variables · terminal · logs · monitoring ·
              snapshots · security · ssh · system · settings · activity · connections
  domain/     recurso, capacidades efectivas, seguimiento de operaciones (sin React)
  api/        cliente tipado de /api/v3
apps/bff/src/v3/
  gateway/    registro de operaciones permitidas, idempotencia, errores
  modules/    un archivo por módulo: rutas, validación de entrada y de respuesta, redacción
packages/contracts/src/v3/  esquemas zod compartidos entre BFF y portal
```

Dependencias permitidas: `features → domain → api`; `features → ui`. `ui` y `domain` no conocen la red.

## Piezas transversales

- **Capacidades efectivas** (`domain/capabilities`): una sola función responde «¿se puede hacer X en este recurso?»
  a partir del estado, la modalidad (`managed`/`self_managed`), el ámbito concedido y el tipo de proyecto Docker.
  Devuelve el motivo cuando es que no.
- **Operaciones**: todas las mutaciones pasan por un seguidor único (`Idempotency-Key`, un solo invitado activo por
  servicio, estados finales, `DOCKER_APPLY_ROLLED_BACK`). El avance se ve donde se pidió; no hay lista aparte.
- **Secretos**: un solo componente. Oculto por defecto, revelar y copiar bajo demanda con el endpoint de revelación,
  el valor vive en memoria del componente y se borra al ocultar, al salir o a los 60 s.
- **Compose**: una sola fuente en memoria; el editor visual y el YAML son dos vistas de ella y conservan claves que
  el editor visual no conoce.
- **Errores**: código de IACP → frase en español con la siguiente acción. Con 401/403 se descartan datos anteriores.

## Tecnología

React 19, TanStack Router y Query, Vite, CodeMirror 6, xterm y noVNC, como hoy. Sin dependencias nuevas de interfaz.
