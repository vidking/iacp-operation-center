# Reconstrucción RC19 de entorno, Compose y registros

## Reproducción y causas

| Hallazgo | Causa confirmada | Corrección |
| --- | --- | --- |
| Checkboxes en Variables y secretos | `ResourceWorkspace` y `ProjectVariables` montaban el mismo `EnvironmentPanel`, que aún incluía el formulario general debajo del inventario | Filas editables con acciones por variable, borrador por revisión y una única solicitud set/unset |
| Registros en «Operación · Completada» | Aplicación mostraba el texto en la respuesta de operación y Docker usaba otro visor de texto | `LogViewer` compartido, con datos de aplicación o contenedor y diagnóstico plegado |
| «Revisión aplicada 0» | IACP `_applied` devuelve `(0, {})` si no hay fila en `service_environment` | La vista indica ausencia de revisión administrada y explica qué cubre el inventario |
| Compose observado y borrador mezclados | La lectura asíncrona alimentaba directamente la referencia del editor | Bloque de archivos observados con revisión registrada separada. El editor conserva borrador visual/YAML, validación y precondición de revisión |

Las dos rutas, `/app/resources/service/:id` y `/app/resources/instance/:id`, resuelven `ResourceWorkspace`. La segunda conserva la asociación publicada por `instance_id`; el BFF elige las rutas de instancia o servicio según el recurso y el comando. El entorno de aplicación usa `GET /v1/service-instances/{service_id}/environment` y el entorno Compose usa `GET …/docker/projects/{name}`. Son ámbitos distintos. Una consulta completada no confirma un cambio. La vista de entorno espera una revisión nueva y el editor Compose exige evidencia de la operación y de la revisión esperada.

Los archivos y logs observados provienen de `POST …/docker/operations` seguido de `GET /v1/guest-operations/{id}`. Los logs de aplicación usan `POST …/guest-operations`. IACP no publica un inventario general de variables efectivas del contenedor a través de estos contratos. El visor hace consultas acotadas, evita solaparlas, conserva la salida original redactada y marca severidad solo si la fuente la publica.

El HTML público de `iacoc.cyberfuel.com/login` y el laboratorio fijado al digest RC18 sirvieron los mismos assets `index-DIdiWay8.js` e `index-B2AWzlf9.css`. Es evidencia de coincidencia de esos bundles y no de la configuración privada de la Stack. [Entorno anterior en fixture](../rc15-docker/1440x900/environment.png) · [registros anteriores en fixture](../rc15-docker/1440x900/compose-logs.png).

## Evidencia posterior

Las capturas corresponden a Chromium con fixtures, al 100 % de zoom. En las capturas largas de Compose, la barra fija puede aparecer desplazada cuando Playwright captura después de hacer scroll hacia el editor.

| Recorrido | Evidencia |
| --- | --- |
| Entorno de aplicación desde ficha de servicio y ficha de VPS | [Servicio, tema oscuro](environment-fixture.png) · [VPS, tema claro](instance-environment-light.png) |
| Entorno administrado del proyecto | [Variables publicadas y secreto enmascarado](project-environment-rebuild.png) |
| Compose observado y borrador | [Configuración observada](compose-observed-rebuild.png) · [editor visual](compose-visual-fixture.png) · [editor YAML](compose-editor-fixture.png) |
| Registros de aplicación | [Servicio, tema oscuro](logs-fixture.png) · [VPS, tema claro](instance-logs-light.png) |
| Registros de contenedor | [Vista estructurada y traza](compose-logs-fixture.png) · [vista original redactada](compose-logs-original-fixture.png) |

La revisión visual se limitó a las rutas reconstruidas y sus puntos de entrada. Se conserva el lifecycle existente de Docker. IACP no publica aquí un historial de revisiones por proyecto apto para reconstruir diffs históricos. Se muestran la operación de consulta, la revisión registrada y la comparación con la base observada del borrador.

## Estado LIVE

DEV observado en `35ccff6`. La ampliación de releases de producto quedó apartada del cambio correctivo. No hay un contrato nuevo de entorno efectivo o streaming en esa revisión. El laboratorio ejecuta el digest publicado de RC19 con SQLite y keyring originales. El login público respondió HTTP 200 en Chromium. Las dos capturas claras de la ruta VPS se reprodujeron sobre el mismo digest con respuestas fixture. `laboratorio.admin` es su única cuenta. La entrada de Secret Service devolvió `401 AUTH_INVALID` y la entrada de IACoC del archivo autorizado corresponde al origen empresarial y a otra identidad. Se requiere la credencial local del laboratorio para abrir `hermes-cert-r11` desde la GUI. Quedan pendientes su lectura y las pruebas mutativas admitidas sobre recursos desechables.
