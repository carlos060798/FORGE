# Verificación: medir las pruebas sin abrir un entorno aislado por cada error

Autoevaluación del 2026-12-30 en Windows 11 con Docker Desktop 29.7.2 (WSL 2). Sin revisión independiente y sin modelos reales. La especificación está sin aprobar.

Pruebas: `tests/medicion-un-contenedor.test.js` (sin Docker) y `tests/medicion-un-contenedor-real.test.js` (con `FORGE_TEST_DOCKER=1`).

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí | Node, Python y Go; `comprobar` y `verificar --mutacion` lo usan por el mismo sitio |
| CA-001-02 | Parcial: se cumple en Node; en Python, según la carga del equipo; `comprobar` se queda alrededor de la mitad | **No se cumple** en pruebas que abren conexiones de red: ahí no hay ganancia |
| CA-001-03 | Sí | Docker y la imagen se consultan una vez por contenedor, no por error |
| CA-002-01 | Sí | Cinco suites con Docker real, cuatro de ellas contaminantes: mismos errores, mismo resultado y mismo motivo, uno a uno |
| CA-002-02 | Sí | Incluye un cambio del mismo tamaño con la fecha de antes. Docker Desktop no deja cambiar esa fecha: con Docker solo se probó el contenido |
| CA-002-03 | Sí | Temporales, copia, procesos sueltos, puertos y memoria agotada. Colas y memoria compartida también |
| CA-002-04 | Sí | Una prueba intenta matar a todos los procesos y otra mata al envoltorio |
| CA-002-05 | Sí | Se comparan, desde dentro, usuario, capacidades, límites, red y entorno por los dos caminos |
| CA-002-06 | Sí | |
| CA-002-07 | Sí | |
| CA-003-01 | Sí | También si la medición se rompe a mitad |
| CA-003-02 | Sí | Se mata a Fragua con las pruebas en marcha |
| CA-003-03 | Por construcción | Solo se cierra el contenedor propio, por su nombre; el barrido por etiqueta no cambia |

## Tiempos

Segundos en total, tres veces cada caso, por turnos. Mismo proyecto, mismos errores, mismo resultado por los dos caminos.

| Carga | Un contenedor por ejecución | Un contenedor por medición |
|---|---|---|
| Node, 10 errores (12 ejecuciones) | 76,5 · 74,3 · 79,3 | 26,2 · 29,5 · 29,2 |
| Python, 10 errores (12 ejecuciones), equipo muy cargado | 89,6 · 147,0 · 166,0 | 74,8 · 57,8 · 105,1 |
| Python, lo mismo con el equipo menos cargado (versión anterior del cambio, que rehacía la copia entera) | 100,9 · 97,2 · 104,7 | 33,9 · 30,2 · 30,5 |
| `fragua comprobar` en Node, 5 errores, equipo muy cargado | 219,0 · 128,2 · 128,8 | 84,4 · 70,0 · 90,2 |
| `fragua comprobar`, menos cargado (versión anterior del cambio) | 93,4 · 89,6 · 98,5 | 49,4 · 46,1 · 47,1 |

Una sola vez cada uno:

| Carga | Antes | Después |
|---|---|---|
| Node con 600 archivos de datos, 5 errores | 131,8 | 71,2 (con un contenedor descartado de más, defecto ya corregido) |
| Node, una prueba que abre conexiones, 4 errores | 53,9 | 58,2: no gana y pierde lo que cuesta intentarlo |
| Go, cada error (3 errores, versión anterior del cambio) | 12,3 a 15,4 | 6,9 a 8,2 |

Con el equipo muy cargado, dos de las tres mediciones de Python y dos de las tres de `comprobar` no llegan a la mitad.

El equipo estaba compartido con otros agentes y el procesador al 100 % parte del rato. Se midió por turnos (antes, después, antes…) para repartir ese ruido. Sirve para comparar, no para prometer una cifra.

## Sin comprobar

- Linux y macOS. En Linux el usuario de las pruebas es el dueño de la copia y puede cambiar permisos y fechas; la prueba con Docker real está preparada para la integración continua, pero no se ha ejecutado allí.
- Los dos proyectos registrados (`reservas-python` y `prueba feagua`): no se han vuelto a medir.
- Un ciclo completo con un modelo real.
- Otros mecanismos de aislamiento (`sandbox.runtime`). Si no dan los datos que mira el vigilante, se usa un contenedor por ejecución.
