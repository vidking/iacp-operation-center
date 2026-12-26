# IACoC 3.0 — Mapa de navegación

```
/acceso
/                       Inicio: servidores, aplicaciones y agentes con su estado
/vps                    Todos los VPS (con y sin aplicación)
/aplicaciones           n8n y Nextcloud (filtro sobre los mismos recursos)
/agentes                Hermes y OpenClaw (mismo filtro)
/crear?producto=        VPS KVM · Nextcloud · n8n · Hermes Agent · OpenClaw
/servidor/:id
    resumen             estado, consumo, IP, acceso root, encender/reiniciar/apagar, terminal
    aplicacion          solo si hay aplicación: abrir, credenciales nativas, versión, dominios, IA del agente
    docker              proyectos
    docker/:proyecto    contenedores · editor visual · YAML · entorno · registros · dominios · revisiones
    docker/:proyecto/:contenedor   imagen, estado, puertos, volúmenes, redes, consumo, registros, terminal
    monitorizacion      CPU, RAM, red y disco (disco solo valor actual)
    sistema             reinstalar sistema o aplicación
    snapshots
    seguridad           firewall (Ubuntu y Debian)
    ssh                 claves y contraseña root
    ajustes             nombre de host, modalidad de administración, eliminación
    actividad           historial de operaciones del recurso
/conexiones             solo Administrator
```

Reglas: una sección aparece solo si el recurso puede usarla; si existe pero está bloqueada, explica por qué. La
terminal y los registros se abren desde el contenedor elegido, no desde un selector aparte. Los identificadores
internos (UUID, `kvm-4`, nombres de red) no se muestran.
