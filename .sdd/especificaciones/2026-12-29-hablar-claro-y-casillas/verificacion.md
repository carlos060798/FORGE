# Verificación: entender lo que se firma y responder las casillas de una vez

Autoevaluación del 2026-12-30 en Windows 11. Sin revisión independiente y sin modelo. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/firma-clara.test.js` | El terminal y el código se inyectan, como en el resto del repositorio |
| CA-001-02 | Sí | Lo que no cabe se cuenta; si la especificación no dice qué queda fuera, el resumen lo avisa |
| CA-001-03 | Sí | Una sección nueva del motor hace fallar la prueba hasta que tenga su caso |
| CA-001-04 | Sí | Escribir «texto» enseña lo exacto y vuelve a pedir el mismo código; `--detalle` lo enseña directamente |
| CA-001-05 | Sí | La huella registrada es la misma con el resumen y con el texto exacto |
| CA-002-01 | Sí, `tests/lenguaje-claro.test.js` | Órdenes reales: `run`, `step`, `reset` y `status`. Las pausas, con el proveedor de pruebas y el Docker falso |
| CA-002-02 | Sí | La prueba recorre los motivos del ciclo, los códigos de salida y el código fuente. Ve los motivos escritos como texto literal; uno construido por partes no lo vería, y saldría con el texto de «desconocido» |
| CA-002-03 | Sí | Quien escribe `--force` recibe la respuesta técnica |
| CA-002-04 | Sí | `--detalle` da la misma salida que la ruta técnica; `--json` no se tocó |
| CA-002-05 | Sí | La salida técnica de siete paradas se compara con la de `--detalle` |
| CA-003-01 | Sí, `tests/sitio-asistente.test.js` | Ninguna persona ha usado el asistente en un terminal real |
| CA-003-02 | Sí | |
| CA-003-03 | Sí | |
| CA-003-04 | Sí | |
| CA-003-05 | Sí, `tests/sitio-cli.test.js` | |

Pruebas anteriores que leían en la ruta guiada un texto técnico: ahora lo piden con `--detalle` (`aprobacion-verificable`, `ciclo-flow`, `ciclo-hallazgos`, `cobertura-tareas`, `d2-06-parada-al-arrancar`, `resume-sin-proveedor`, `segunda-especificacion`, `segunda-ronda-configuracion`, `pasos-con-guardas`, `estado-ilegible`, `recorrido-usuario-nuevo`, `pruebas-en-tu-equipo`, `revision-en-el-ciclo`). `resume-tareas-pedidas` lee el texto nuevo. Ninguna deja de comprobar lo que comprobaba.

Tras unirla con las demás ramas de la fase 2 (2026-12-30), la tabla incluye también la tarea cortada a medias, la nota (sin persona, no válida, sin destino o contraria a lo firmado), la ampliación del tope sin persona, la llamada que no cabe en el tope y el archivo de bloqueo que no se respeta. El resumen de la firma lleva la estimación del gasto.

Límites conocidos:

- Los avisos que no detienen nada (por ejemplo, un contenedor de una ejecución anterior) y la salida de las pruebas no se traducen.
- El detalle que añade un motivo cita el mensaje original sin códigos; puede nombrar archivos y ajustes de configuración.
- El informe de entrega conserva los niveles `G0` a `G2`, explicados en el propio informe.

No se hizo: la suite completa, Docker real, Linux ni macOS, ni una prueba con personas.
