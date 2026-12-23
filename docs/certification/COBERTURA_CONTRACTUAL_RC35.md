# Cobertura contractual — RC35

Contrato: IACP `607bc22`, 121 rutas y 148 operaciones. Comprobado el 2026-12-23 que DEV sirve las mismas.
Instantánea: `docs/audits/IACP_DEV_OPENAPI_2026-12-23_607bc22.json`.

**Ninguna funcionalidad está en «implementada y certificada»:** RC35 no incluye campaña LIVE. «Sin certificar» significa probada con datos de prueba, no en servidores reales.

## Implementada sin certificar

| Funcionalidad | Nota |
| --- | --- |
| Creación de KVM, n8n, Nextcloud, Hermes y OpenClaw | Asistente con el catálogo vigente |
| Encendido, apagado, reinicio, reinstalación y eliminación | |
| Credenciales, contraseña root, claves SSH, Gateway Token | Falta verificar cada acceso real |
| Docker: proyectos, contenedores, Compose, revisiones, entorno, registros, terminal | |
| Docker: dominios y TLS por proyecto (10 operaciones) | Nuevo en RC35 |
| Docker: importar el proyecto desde URL o GitHub | Nuevo en RC35 |
| Consola web del VPS y de contenedor | |
| Consola de emergencia gráfica (`recovery`) | Nuevo en RC35; sin probar contra una KVM real |
| Snapshots, métricas, últimas acciones, firewall | |
| Dominios y TLS de aplicaciones | |

## Interfaz preparada, sin contrato

Al pulsar avisan «todavía no está disponible»; no envían nada.

| Funcionalidad | Lo que necesita del orquestador |
| --- | --- |
| Restablecer firewall / restablecer SSH | Operaciones de restablecimiento por KVM |
| Cambiar nombre de host | Operación de hostname |
| Eliminar registros innecesarios | Operación de limpieza de `/var/log` |
| Solucionadores DNS | Lectura y cambio de resolutores |
| Sistema de rescate | Arranque en modo rescate (distinto de la consola VNC) |
| Scripts posteriores a la instalación | CRUD de scripts y selección al instalar |
| Credenciales de registro privado de Docker | Alta, lista y baja de credenciales |
| Escáner de malware | Instalación, estado y resultados |
| Eventos anti-DDoS | Lectura de eventos |
| Licencias | Catálogo y asignación (confirmar si es alcance comercial) |
| PTR / DNS inverso | Lectura, alta y baja de PTR |
| Añadir un dominio sin aplicación | Zona DNS por cliente |

## Contrato disponible, integración pendiente

| Funcionalidad | Nota |
| --- | --- |
| `edge_mode: shared` al instalar n8n o Nextcloud | Sin él, esas KVM no admiten dominios de proyectos propios |
| Campañas de prueba (`/v1/test-campaigns`) | El BFF las usa solo para certificación |

## Fuera del alcance comercial

Facturación, publicidad, licencias de paneles de terceros y catálogos ajenos a Cyberfuel.
