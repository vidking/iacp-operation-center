# Evidencia RC21

Las capturas muestran la ruta activa del centro de administración de n8n a 100 % de zoom, en viewport desktop de 1440 × 900, con tema graphite y claro.

- [Centro de n8n · graphite](application-workspace-desktop-dark-fixture.png)
- [Centro de n8n · claro](application-workspace-desktop-light-fixture.png)

Las imágenes se capturaron con Chromium/Playwright y respuestas identificadas como fixtures dentro de la suite E2E. Verifican el renderizador conectado a la ruta activa, sus estados de capacidad y los dos temas; no son evidencia de datos LIVE, certificación física ni aprobación visual frente a hPanel. La prueba de navegación se ejecutó en cinco perfiles de viewport.

La integración de los campos Multi-CA publicados por DEV también tiene capturas de fixture Chromium a 1440 × 900 en ambos temas:

- [Formulario Multi-CA · claro](campaign-multica-light-fixture.png)
- [Formulario Multi-CA · graphite](campaign-multica-dark-fixture.png)

El formulario muestra `google-staging`, `letsencrypt-staging` y una duración de ejemplo. Son datos sintéticos de prueba para verificar el contrato y la presentación; no se envió ninguna campaña LIVE.
