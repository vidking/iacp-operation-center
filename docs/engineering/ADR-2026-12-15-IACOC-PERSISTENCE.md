# ADR · Persistencia de IACoC para una réplica

**Decisión** — Mantener SQLite en QA y en el despliegue actual de una réplica. PostgreSQL propio de IACoC queda como candidato para un despliegue que requiera alta disponibilidad de la capa de autenticación o escrituras desde réplicas independientes. Redis queda fuera de esta etapa.

## Límites del sistema

IACoC guarda identidades y hashes Argon2id, digest de sesión y CSRF, roles, preferencias, configuración y scope de conectores, permisos y asignaciones locales, auditoría, intenciones idempotentes y seguimiento local de campañas. Los Bearer de conectores se guardan cifrados con AES-GCM. El keyring vive en un montaje separado y el cifrado vincula el identificador de conexión y la versión de la credencial como AAD.

El estado de máquinas, aplicaciones, Docker, variables y secretos gestionados, dominios, certificados, copias, métricas y operaciones pertenece a IACP. La API oficial sigue siendo el acceso a ese estado. El registro local de una intención conserva correlación e idempotencia durante un fallo de comunicación. No certifica que se haya aplicado la operación.

El BFF abre un `DatabaseSync` de `node:sqlite` por proceso con WAL, claves foráneas y borrado seguro. El esquema se inicializa con DDL idempotente y comprobaciones de columnas. La búsqueda de sesión usa su clave primaria. Los índices auxiliares cubren caducidad, conexiones activas, asignaciones y recorrido de intenciones. `auth.ts`, `connections.ts`, `technical.ts` y handlers de `server.ts` todavía preparan SQL directamente. La conexión es síncrona y las escrituras se serializan. Hay transacciones explícitas para operaciones como eliminar una conexión con auditoría. Los reemplazos de grants ejecutan varias sentencias y conviene hacerlos atómicos antes de introducir otro adaptador. El listado de usuarios consulta grants por usuario y merece perfilado con un directorio grande.

## Medición

Datos sintéticos y temporalmente aislados. Node 22.24, SQLite 3.54.1 y PostgreSQL 17.12. Se sembraron 250 sesiones con identidad distinta. Por cada cinco operaciones, cuatro leen preferencias y una modifica el tema. Cada operación comprueba sesión. Las escrituras comprueban CSRF y persisten un UPSERT. Las fases de rampa duran 1,5 s por nivel después de un calentamiento. La fase de 250 sostenidos dura 12 s. Es una medición corta de saturación reproducible.

SQLite se midió directamente mediante las funciones reales de repositorio y mediante `Fastify.inject` en las rutas reales. La inyección incluye validación, middleware y serialización del BFF. La comparación PostgreSQL ejecuta las consultas equivalentes sobre TCP en una red Docker privada con pool de 24 y commit síncrono. SQLite tuvo un presupuesto de 2 CPU y 768 MiB. En PostgreSQL cliente y servidor tuvieron 1 CPU y 384 MiB cada uno. La separación de procesos y el pool añaden cola y costes de comunicación. El escenario no incluye red de usuario, llamadas IACP, login masivo Argon2, ingestión masiva de auditoría ni el comportamiento de un despliegue de PostgreSQL ajustado para producción.

### Rampa

| Usuarios | SQLite directo ops/s | SQLite directo p50/p95/p99 ms | BFF actual req/s | BFF p50/p95/p99 ms | PostgreSQL ops/s | PostgreSQL p50/p95/p99 ms |
| ---: | ---: | --- | ---: | --- | ---: | --- |
| 1 | 4144 | 0,067 / 0,901 / 1,222 | 2151 | 0,219 / 1,588 / 2,340 | 1396 | 0,429 / 2,372 / 3,169 |
| 10 | 4104 | 0,067 / 0,916 / 1,213 | 2721 | 0,156 / 4,567 / 6,455 | 2251 | 0,822 / 5,407 / 74,519 |
| 25 | 4413 | 0,060 / 0,915 / 1,185 | 2636 | 0,168 / 10,174 / 14,017 | 1373 | 2,436 / 88,414 / 93,243 |
| 50 | 4463 | 0,058 / 0,930 / 1,353 | 2742 | 0,165 / 18,905 / 24,410 | 1694 | 5,855 / 91,366 / 96,356 |
| 100 | 4589 | 0,058 / 0,936 / 6,968 | 2832 | 0,155 / 35,505 / 43,435 | 1679 | 83,514 / 105,106 / 188,523 |
| 250 | 4332 | 0,062 / 1,076 / 40,971 | 2944 | 0,142 / 84,156 / 98,184 | 1696 | 103,985 / 299,512 / 382,100 |

### Carga sostenida y almacenamiento

| Camino | Operaciones/s | p95 / p99 ms | Escrituras | p99 escritura ms | CPU del proceso / RSS máxima |
| --- | ---: | --- | ---: | ---: | --- |
| SQLite directo | 4318 | 0,937 / 1,400 | 10 363 | 1,938 | 45 % de un núcleo / 146 MiB |
| BFF SQLite | 2342 | 102,722 / 135,571 | 5800 | 153,380 | 81 % de un núcleo / 160 MiB |
| Cliente PostgreSQL | 1420 | 380,345 / 406,662 | 3472 | 493,602 | 28 % de un núcleo / 121 MiB |

La medida de escritura incluye comprobación de sesión, CSRF y commit implícito. El p99 del bucle de eventos del BFF alcanzó 146,93 ms. Las fases registraron cero errores. SQLite creció de 245 760 a 274 432 bytes y el WAL alcanzó 4 120 032 bytes antes de truncarse con un checkpoint. PostgreSQL pasó de 8 132 275 a 8 287 923 bytes de tamaño de base, con catálogos incluidos y WAL de clúster separado. Una muestra Docker posterior a la carga indicó 27,23 MiB del servidor y 51,5 MB / 721 MB de BlockIO acumulado, incluida la inicialización. Esa muestra no estima el pico del servidor.

El incremento de latencia de cola se observa sobre todo en el recorrido del BFF a alta concurrencia. El ensayo no atribuye a SQLite la latencia de IACP. La prueba controlada con una segunda conexión devolvió bloqueo durante `BEGIN IMMEDIATE` y permitió escribir después de rollback. El alcance de WAL y el modelo de concurrencia de PostgreSQL están descritos en la [documentación de SQLite](https://www.sqlite.org/wal.html) y la [documentación de PostgreSQL](https://www.postgresql.org/docs/17/mvcc-intro.html).

## Reproducción

Usar el mismo runner Docker de IACoC con `npm ci --include=dev` y un volumen de dependencias. Ejecutar `./node_modules/.bin/tsx scripts/benchmark-persistence.ts sqlite` dentro del runner con red deshabilitada. Fijar `IACOC_BENCH_MS=1500` y `IACOC_BENCH_SUSTAINED_MS=12000` para reproducir la duración registrada. Ejecutar el modo `recovery` en las mismas condiciones. La salida JSON no contiene credenciales.

Para comparar, iniciar un `postgres:17-alpine` desechable en una red Docker `--internal` exclusiva, sin puertos publicados, con nombre `iacoc-benchmark-postgres` y base nueva `iacoc_benchmark`. La ejecución registrada usó autenticación trust solo en esa red efímera. Instalar `pg@8.16.3` en un volumen independiente montado como `/opt/benchmark`, fuera de las dependencias de producción. Lanzar el modo `postgres` en la misma red con `PGHOST=iacoc-benchmark-postgres`, `PGDATABASE=iacoc_benchmark` y el usuario sintético. Eliminar el contenedor y su red al terminar. Salidas completas en [evidencia de persistencia](../evidence/rc15-persistence/).

## Backup, restauración y evolución

Se ejecutó `VACUUM INTO` sobre la base sintética, se reabrió la copia y se verificaron integridad, claves foráneas, login Argon2id, sesión, CSRF, rol, grants, preferencias y descifrado con el keyring externo original. El original conservó un cambio posterior a la copia. Esta prueba valida la técnica de copia consistente y retorno a un punto anterior con material sintético.

Para restaurar una instalación existente, detener escrituras, conservar el archivo y volúmenes originales y verificar una copia consistente en otro volumen mediante `integrity_check` y `foreign_key_check`. Custodiar en paralelo un backup independiente del keyring. Arrancar la misma revisión sobre la copia en una red de prueba, verificar autenticación y comprobar acceso autorizado al conector sin exponer la credencial. El rollback vuelve a montar el volumen original y la referencia OCI anterior. Debe considerarse la pérdida de escrituras realizadas después del punto de copia.

Si el despliegue necesita réplicas de escritura, separar repositorios y unidad transaccional, introducir migraciones versionadas y preparar un PostgreSQL exclusivo con TLS o red privada y un pool acotado por réplica. Antes de cambiar Portainer, comparar las dos implementaciones BFF sobre un flujo equivalente con latencia de red, volumen de auditoría representativo y pruebas de fallo. Ensayar una ventana de corte de escrituras, exportar de la copia SQLite consistente sin rehash ni descifrado, conservar IDs, roles, digests, ciphertext, nonce, tags, key IDs y versión, validar conteos, relaciones y autenticación, y documentar la estrategia para las escrituras posteriores al corte antes de habilitar réplicas. Las sesiones pueden seguir en PostgreSQL. Redis solo volvería a evaluarse si las métricas demuestran coste de lecturas o coordinación que PostgreSQL no pueda cubrir con el diseño previsto.
