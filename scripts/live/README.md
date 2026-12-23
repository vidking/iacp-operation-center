# Campaña LIVE desde la GUI

`scripts/live/run.sh <paso>` usa Chromium contra un IACoC aislado en `http://localhost:5184` (nunca producción). Requiere la conexión DEV registrada por GUI (`scripts/live-portal-gui-register-dev.mjs`) y en `.artifacts/live/` (fuera de Git): `admin`, `root-pass`, `client-pass` y, para SSH, `key.pub`.

Crea un único recurso efímero; su id queda en `.artifacts/live/state.json` y `remove` solo elimina ese. Coordinar antes con la sesión de IACP.

Orden de la campaña A: `status`, `provision`, `wait`, `isolation`, `keys add`, `keys remove`, `recovery`, `dockerInstall`, `project`, `routes add|publish|check|remove`, `remove`.

Cada paso guarda una captura y solo imprime método, ruta y estado HTTP. Los pasos aún no ejecutados contra DEV pueden necesitar ajustar selectores; no cuentan como evidencia hasta revisar su captura.
