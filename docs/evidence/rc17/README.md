# Evidencia de navegador RC17

- [Acceso RC16 por digest a 1440 px](rc16-digest-login-1440.png).
- [Acceso RC16 por digest a 390 px](rc16-digest-login-390.png).
- [Acceso RC17 por digest a 1440 px](rc17-digest-login-1440.png) en el contenedor efímero de aceptación.

Chromium capturó la pantalla pública del laboratorio en Omarchy después de recuperar el servicio con el digest RC16 publicado. La navegación y el formulario de acceso cargaron correctamente. Estas capturas documentan el arranque web y no contienen sesiones, credenciales ni recursos DEV.

[Editor Compose a 390 px](compose-mobile-fixture.png). Esta captura usa un fixture aislado y muestra la edición visual sobre el borrador compartido. La barra fija aparece a mitad de página porque la captura de página completa se tomó con foco en el editor. El recorrido Playwright comprueba que los campos siguen accesibles en el viewport móvil.

[Inventario Docker a 1440 px](docker-desktop-fixture.png) y [editor Compose a 1440 px](compose-desktop-fixture.png) usan el mismo escenario aislado. Se revisaron la jerarquía de proyectos, contenedores y editor contra los recorridos públicos de [Hostinger Docker Manager](https://www.hostinger.com/support/12040815-how-to-deploy-your-first-container-with-hostinger-docker-manager/) y [VPS](https://www.hostinger.com/support/5726606-how-to-use-the-vps-dashboard-in-hostinger/). La aceptación visual del portal completo sigue pendiente.
