# Matriz de aprovisionamiento IaCoC — 2026-11-20

Ejecución realizada desde la GUI autenticada de Operation Center, usando la fuente Control Plane V2 de laboratorio y el perfil `Lab_DHCP`. Los nombres de prueba llevan el prefijo `qa-261120-`.

## Cobertura

- KVM: 4 planes (`kvm-1`…`kvm-4`) × 6 imágenes publicadas (`ubuntu-2404`, `ubuntu-2604`, `almalinux-9`, `almalinux-10`, `fedora-45`, `debian-13`): 24 combinaciones.
- Aplicaciones: 4 aplicaciones publicadas (Nextcloud, n8n, Hermes Agent, OpenClaw) × 4 planes: 16 combinaciones. El sistema operativo fue `ubuntu-2404` en todas, como fija el contrato de servicios y la GUI.
- Se creó una intención única por combinación. Las contraseñas iniciales fueron efímeras y no se guardan en esta evidencia.

## Resultado KVM

- Matriz inicial: 23/24 quedaron `Lista`; falló `kvm-3 × almalinux-9` (VMID 40510, operación `d96aebc2-69a5-4257-8725-f3907763bb66`). El detalle de IACP solo publicó `OPERATION_FAILED`.
- Se hizo un nuevo intento GUI con un nombre/idempotencia nuevos para esa combinación. La instancia `qa-261120-retry-kvm3-almalinux-9` quedó `Lista`, encendida en `mng01`, VMID 40536.
- Resultado final de cobertura KVM: las 24 combinaciones tienen al menos una instancia `Lista`; el primer fallo queda conservado en el historial.

## Resultado de aplicaciones en el último refresco GUI

- Nextcloud: 4 `awaiting_customer`.
- n8n: 4 `awaiting_customer`.
- Hermes Agent: 3 `installing`; kvm-4 `waiting_vm` y con infraestructura `uncertain`.
- OpenClaw: kvm-1 `installing`; kvm-2…kvm-4 `waiting_vm`.
- Las 16 solicitudes fueron aceptadas y tienen instancia asociada. No se publicó `job_id` en las fichas. Los workers y servicios avanzaron gradualmente durante el seguimiento.
- No se pulsó `Entregar`: la confirmación de GUI exige asegurar que el servicio está configurado; los datos visibles no acreditan la configuración final.

## Clasificación

`PROVISIONED` significa que IACP reportó la instancia KVM como `Lista`; no equivale a aplicación instalada. `REMOTE_FAILED`, `AWAITING_CUSTOMER`, `IN_PROGRESS` y `PENDING_VM` conservan los resultados remotos observados y no se marcan PASS. En la matriz KVM, el caso fallido inicial se recuperó en un nuevo intento PASS.

Las combinaciones y ambos intentos KVM están en `provisioning-matrix-2026-11-20.jsonl`. La evidencia no contiene credenciales.

## Limpieza posterior

- Desde la sesión Administrator del Operation Center se solicitaron apagados para los 41 UUID; IACP aceptó la mayoría y publicó 24 KVM apagadas. Los apagados de VMID 40531/40532 fueron rechazados por IACP.
- Se solicitaron borrados para los 25 KVM (24 combinaciones más el reintento). IACP aceptó las solicitudes; 24 ya no aparecen en el inventario. VMID 40510 permanece apagado con estado `Incierta` durante su eliminación.
- Desde la GUI se solicitaron los borrados de los 16 servicios; 14 ya no aparecen. Los servicios de VMID 40531 (Hermes Agent) y 40532 (OpenClaw) continúan activos.
- IACP rechaza apagar y borrar 40531/40532 con `SERVICE_OPERATION_ACTIVE` (apagado: `IACP_REJECTED`). El detalle de 40531 publica `OPERATION_UNCERTAIN`; no hay `job_id` ni acción de recuperación expuesta en el Operation Center para cerrar ese estado. No se forzó el lifecycle fuera de IACP.
- Al último corte permanecen visibles 3 recursos de prueba: 40510 apagado e incierto durante borrado, 40531 con energía no publicada y 40532 encendido. Los otros 38 recursos ya no aparecen en el inventario del Operation Center.
