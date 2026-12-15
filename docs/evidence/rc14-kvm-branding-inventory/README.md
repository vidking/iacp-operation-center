# RC14 — identidad KVM e inventario VPS

Capturas Chromium con zoom del navegador al 100 %. Todas las imágenes de esta
carpeta son de Playwright con fixtures locales; los nombres y las direcciones
`203.0.113.0/24` están reservados para documentación. No son evidencia LIVE ni
datos de clientes.

## KVM en Marketplace y wizard

La misma ilustración usa el marco compartido de producto en Marketplace y en
el resumen del wizard. En móvil las fichas se apilan sin cambiar la escala del
asset.

- [Marketplace, 1920 × 1080](marketplace-kvm-1920x1080-fixture.png)
- [Marketplace, 390 × 844](marketplace-kvm-390x844-fixture.png)
- [Selección de sistema operativo, 1440 × 900](wizard-kvm-image-selection-1440x900-fixture.png)
- [Resumen del wizard, 1440 × 900](wizard-kvm-review-1440x900-fixture.png)

## Inventario de servidores y aplicaciones

La regresión muestra la asociación por `instance_id`, confirma las columnas
Nodo, VMID e IP y verifica que una fila sin relación publicada no copie esos
datos por coincidencia de nombre. En móvil la tabla contextual indica el
desplazamiento horizontal.

- [1920 × 1080](applications-vps-1920x1080.png)
- [1440 × 900](applications-vps-1440x900.png)
- [1280 × 800](applications-vps-1280x800.png)
- [390 × 844](applications-vps-390x844.png)

## Evaluación

El asset KVM ya no es un placeholder y el inventario conserva una tipografía
legible a zoom normal. La corrección funcional de asociación y columnas está
reprobada desde Playwright. `VISUAL_PASS` sigue `NOT_APPROVED`: estas capturas
no certifican recursos reales y la aplicación todavía requiere la siguiente
fase de composición y navegación contextual hPanel.
