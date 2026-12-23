# IaCoC Operation Center V2

La V2 es una reconstrucción React independiente de la línea SvelteKit V1.
Consume las superficies KVM y Applications de IACP mediante una conexión LIVE
cifrada en backend; su GUI adopta el lenguaje visual de una consola de
operaciones compacta inspirado por MikroDash.

La Stack de Portainer resuelve la imagen con `IACOC_IMAGE`. El tag debe existir
en el Docker endpoint antes de redeplegar la Stack; Portainer conserva este
valor en su `stack.env`.

El portal sigue la composición de hPanel (VPS, aplicaciones, agentes, dominios y
catálogo). La experiencia de aprovisionamiento,
catalogación dinámica y evidencias visuales está descrita en
[`docs/V2_PROVISIONING_EXPERIENCE.md`](docs/V2_PROVISIONING_EXPERIENCE.md).

## Desarrollo local

El entorno local está aislado de producción y no contiene credenciales
predeterminadas ni un Bearer real. Para habilitar conectores localmente se
provisiona primero un keyring externo en el volumen de desarrollo:

    docker compose -f deploy/v2/docker-compose.yml up --build

El primer Administrador y el keyring se crean mediante comandos separados que
leen exclusivamente stdin; nunca se pasan como argumentos ni se guardan en Git.

Abrimos http://localhost:5174. Sin una sesión creada, la aplicación muestra
el estado desconectado y solicita autenticación. El mock IACP solo se inicia
con el perfil de pruebas.

## Validación

Todos los comandos Node, npm, builds, formatters y pruebas se ejecutan dentro
de Docker:

    ./scripts/validate.sh
    ./scripts/validate-persistence.sh
    git diff --check

No se modifican Portainer, producción, IACP, Proxmox ni Terraform.
