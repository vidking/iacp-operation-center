# RC30 · auditoría LIVE y bloqueos de certificación

## Corte

- Base: RC29 funcional `0149a3f9a418277fc56b03066c0f7eb6f5d81f38`, rama `feat/iacoc-hpanel-visual-rebuild`; handoff RC29 `b9c77c2`.
- El árbol de trabajo ya tenía modificaciones en `playwright.config.ts` y `scripts/validate.sh`; se conservaron intactas.
- Se avanzó la reconstrucción visual del workspace VPS con componentes existentes y se ajustó evidencia QA; no se alteró el contrato ni se publicó una nueva candidata.

## Laboratorio y HTTP 401

El contenedor RC29 está arriba. La API local `/api/v2/session` contestó HTTP 200 con `authenticated=false`; por eso `/api/v2/connections` anónimo devolvió HTTP 401, que es el comportamiento de protección esperado. Root, liveness y readiness contestaron HTTP 200.

La lectura SQLite fue exclusivamente de metadatos: hay una cuenta Administrador local, un tenant local y una conexión DEV activa en modo LIVE (`active-partial`). La conexión tiene ciphertext y referencia a keyring; el volumen `iacoc-acceptance-keyring` está montado. Esto no demuestra que el navegador tenga credenciales de sesión ni que el Bearer autenticara en este corte. No se puede concluir que el 401 anónimo sea una falla del Bearer.

Al intentar reconocer el formato de `.secrets.txt`, una entrada sensible sin nombre de campo quedó accidentalmente expuesta en la salida del diagnóstico. No se vuelve a copiar, leer ni usar. No se realizó POST de login, no se intentó `AUTH_INVALID` con esa entrada ni se restableció la cuenta. Tratar el valor expuesto como comprometido. La autenticación GUI local queda `BLOCKED` hasta que el usuario sustituya localmente esa entrada por credenciales frescas y etiquetadas del usuario local existente. No enviar ningún valor por chat. La cuenta del portal empresarial no se presupone presente en SQLite.

## IACP y capacidad efectiva

- Forgejo: `feat/plataforma-integral-dev` en `ab18a3c`; `main` en `6cf0abd`. Las ramas históricas `feat/plataforma-agentes-comercial-completion` (`93be948`) y `feat/consola-dominios-dev` (`e476a61`) no son el runtime actual.
- La imagen DEV desplegada por API y los doce workers observados desde el host están en `959b1499001de36889831104f2ced14cda500827`; healthy. OpenAPI DEV: 107 rutas, 129 operaciones, SHA-256 `90b3a86b65a4ecf4c2eda35561b32e1e992ca40c94189cfbb77296f200ceced3`.
- Desde `959b149` la rama activa agrega documentación de release y un ensayo automatizado de reconciliación de timeout; no cambió el código runtime API/worker. OpenAPI no tiene drift.
- Rutas efectivas observadas públicamente: sesiones de consola VPS/contendor, recibo de credenciales por servicio y revelación individual de variables. No hay operaciones publicadas con “gateway” o “pairing” en la búsqueda estructural del OpenAPI. Por tanto no se habilitan recuperación/rotación permanente del Gateway Token ni pairing administrativo de OpenClaw.
- Las certificaciones dirigidas de IACP reportan, entre otros casos, aplicación/Compose/variables/secretos (102), consola (23), snapshots/firewall (34), credenciales web (72) y reconciliación de entorno tras 619 s (12). Son certificación del backend, no de la GUI IACoC.
- Contradicción para Claude: `INFORME_CERTIFICACION_RC.md` §5.3 declara resuelta la reconciliación de timeout, §9 registra 12/12, pero §7 aún la enumera entre las capacidades que el certificado no cubre. Solicitar coherencia documental; no afecta el contrato ni cambia el resultado de IACoC.

## Estado de integración y evidencia

| Función | Contrato/consumidor observado | Estado IACoC en este corte | Siguiente evidencia requerida |
| --- | --- | --- | --- |
| Variables y secretos | `GET/PATCH /service-instances/{id}/environment`, validate y reveal individual. La UI reconoce `result.reconciled`, no trata `succeeded` solo como aplicado y espera que cambie la revisión publicada. | `CONTRACT_INTEGRATED`, `QA_PASS`; no lectura autenticada ni mutación LIVE en este corte | Desde GUI, cambiar variable inocua de recurso propio y releer revisión/valor efectivo; probar secreto solo con autorización explícita |
| Timeout/reconciliación | IACP reporta 12/12 y 619 s, operación succeeded sin repetir efecto. El BFF permite resultado desconocido tipado y UI lee `reconciled` | `QA_PASS`, `LIVE_NOT_VERIFIED` | Esperar un caso admisible y verificar el cambio aplicado desde GUI; no inducir retrasos en recurso ajeno |
| Terminal VPS | `POST/GET/DELETE /v1/instances/{id}/console-sessions`, ticket de un uso y scope `console-vps`; cliente/BFF tienen adaptación | Integrada pero `LIVE_NOT_VERIFIED` por sesión local ausente. La policy reciente no se pudo consultar | Sobre KVM propia admitida: `whoami`, `hostname`, `id`, cerrar/revocar y confirmar identidad |
| Recibo inicial | `POST /v1/service-instances/{id}/credentials`; componente de entrega de RC29 derivado de `delivery_schema.web_fields` | `QA_PASS`, `LIVE_NOT_VERIFIED`; OpenAPI mantiene respuesta sin schema útil | GUI sobre servicio propio; revelar solo con acción humana solicitada, confirmar login de producto y nunca capturar el valor |
| Recuperación/rotación Gateway y pairing OpenClaw | No aparecen como operaciones del OpenAPI DEV actual | `API_CONTRACT_MISSING` para recuperación/rotación persistente y pairing administrativo; no fingir disponibilidad con reveal de entorno | Claude debe publicar metadatos de estado/custodia, scopes de rotación/recuperación, operación idempotente con reconciliación, semántica de sesiones y contrato de pairing/dispositivos |
| Docker, Compose, proyectos y logs | Rutas presentes e integradas en cliente/BFF/GUI; policy por servicio limita ejecución | `CONTRACT_INTEGRATED`, `LIVE_NOT_VERIFIED` en RC30 | Recurso propio admitido: inventario real, Compose observado, aplicar una modificación, recrear, log y persistencia por GUI |
| Instalación, sustitución y lifecycle | Contratos presentes; el flow de RC28 exige relación oficial, estado elegible y policy | Integrado/QA; sin recorrido consumidor físico nuevo | KVM/app propias de campaña y cierre de limpieza observado |

## Admisión y límites

El preflight de campaña del usuario exige autenticación GUI local, lectura de operaciones/jobs/campañas, confirmación de no interferencia y caso desechable. No se obtuvo sesión autenticada, así que no se consultaron esos contadores ni se admite una ventana. No hay mutaciones, recibos, tickets de consola ni secretos consultados en este corte. La auditoría no declara `LIVE_GUI_PASS`, `PHYSICAL_PASS` ni certificación comercial por inferencia.

### Próximo paso exacto

El usuario debe sustituir localmente la entrada expuesta de `.secrets.txt` por las credenciales frescas del administrador local existente (sin compartir valores por chat). Tras ello: ejecutar `live-portal-access-audit.mjs` por stdin bajo el procedimiento autorizado, comprobar session/tenant/connector y capabilities; hacer preflight inmediatamente antes de cualquier campaña; solo con admisión, certificar un recurso propio a concurrencia uno. Mantener intactos el conector, la SQLite, el keyring y las modificaciones preexistentes de los scripts de validación.

## Actualización de interfaz y QA · 22 de diciembre de 2026

- La barra compartida de ciclo de vida se presenta compacta en el resumen del VPS, las aplicaciones asociadas y las páginas contextuales. Docker agrupa actualización del inventario y composición junto al encabezado de proyectos; contadores y métricas quedan dentro de la misma superficie.
- Inspección al 100 % de las capturas Chromium QA [Resumen VPS](../evidence/rc30-visual/vps-summary-desktop-fixture.png) y [Docker](../evidence/rc30-visual/docker-manager-desktop-fixture.png). Ambas son fixtures, no evidencia LIVE.
- E2E desktop del recorrido contextual de aplicación, VPS, Docker, entorno, Compose, registros, dominios y demás rutas del servicio: 1/1 PASS. Se corrigió la respuesta mock incompleta (`capabilities: {}`) que hacía fallar la vista de delegaciones; el fallo no representaba una respuesta del runtime IACP.
- `npm run lint` y `npm run check` finalizaron PASS dentro del runner Docker. Build de web PASS con warnings de anotación de Zod y chunks mayores a 500 KB.
- La suite completa `tests/e2e/navigation.spec.ts` de Chromium desktop pasó 24/24. Los avisos ECONNREFUSED durante casos aislados corresponden a lecturas auxiliares de fixtures contra el BFF apagado y no invalidaron los escenarios; no equivalen a lecturas LIVE.
- Chromium real consultó de forma anónima `https://iacoc.cyberfuel.com` y `/login`: ambos HTTP 200; el formulario de acceso está presente. El login local sigue bloqueado porque la entrada utilizable en `.secrets.txt` quedó clasificada como comprometida; no se reutilizó. El host del driver gráfico CUA/X11 tampoco estaba disponible. No se presenta el acceso público anónimo como sesión autenticada ni como certificación LIVE.
- `.secrets.txt` sigue en modo 600, tamaño 460 bytes y mtime 2026-12-11. Contiene líneas sin etiquetas y la salida del chequeo de formato de metadatos expuso parcialmente una entrada sensible. No se utilizó para autenticar. Tratar el archivo completo como comprometido: no volver a leerlo ni usarlo. Se requiere que el propietario renueve e identifique localmente la credencial mediante el procedimiento autorizado.
