# IACoC 3.0 — Brechas contractuales (para IACP)

Estado (2026-12-26): IACP las recibió. **Ninguna entra en la candidata en certificación**; quedan para la versión
siguiente, pendientes de confirmación del propietario.

| # | Lo que la interfaz necesita | Qué devuelve hoy IACP | Qué se espera | Prioridad |
| --- | --- | --- | --- | --- |
| B1 | Leer el Compose del proyecto de una aplicación administrada | `GET .../docker/projects/{name}` → 404; solo `docker/operations compose`, redactado y en JSON de una línea | YAML de solo lectura (en candidata según su matriz) | P0 |
| B2 | Entorno efectivo por servicio de cualquier proyecto | Solo variables editables del producto y de proyectos propios | `environment[{service,name,value,sensitive,masked}]` y revelación en administrados (candidata) | P0 |
| B8 | Formato de las respuestas | 121 de 150 operaciones sin esquema de respuesta | Esquemas de respuesta y de `result` de cada operación de invitado en OpenAPI | P0 |
| B5 | Variables con ámbito de contenedor | `PATCH .../environment` es por proyecto, sin `service` | Declarar el ámbito real o admitir `service` | P1 |
| B6 | Rotar credenciales internas (p. ej. PostgreSQL de n8n) | Solo variables editables | Indicar cuáles son rotables y operación segura para hacerlo | P1 |
| B7 | Ver y regenerar el Gateway Token de OpenClaw | Solo `access-link` de un uso (exige `environment-secret-reveal`) | Operación de revelar/rotar, o confirmar que el enlace es la única vía | P1 |
| B9 | Saber qué puede hacerse en cada recurso | Se deduce de estado, modalidad y ámbito; `GET /instances/{id}/capabilities` no cubre Docker ni variables | Capacidades efectivas por recurso y proyecto, con motivo | P1 |
| B10 | Progreso de aprovisionamiento | Cinco pasos; crear la VM es el primero | Fase detallada en texto en español | P2 |
| B3 | Renombrar un proyecto | No hay operación | Operación, o confirmar que no se soportará (la interfaz no la ofrecerá) | P2 |
| B4 | Editar el proyecto de la aplicación | No se permite (versión certificada) | Confirmar que es definitivo | P2 |
| B11 | Cambiar de plan | No existe | Operación de cambio de plan | P2 |
| B12 | Histórico de disco | Solo valor actual | Serie temporal | P2 |
| B13 | Restablecer firewall y SSH, limpiar `/var/log`, registro privado de imágenes | No existe en el contrato revisado | Confirmar si la candidata lo incluye | P2 |

Mientras una brecha siga abierta, la interfaz no muestra el control correspondiente.
