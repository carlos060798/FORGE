# Verificación: arreglar un defecto sin papeleo y saber qué hace hoy el sistema

Autoevaluación del 2026-12-30 en Windows 11 y en Linux (contenedor `node:22`). Sin revisión independiente y sin modelo. La especificación está sin aprobar. Pruebas: `tests/defecto.test.js` y `tests/vigente.test.js`.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01, 02, 06, 07 | Sí | Ejecuciones reales en proyectos temporales con git, sin Docker (`--sin-aislar`) |
| CA-001-03 | Sí | Una prueba borrada impide cerrar; un agente no puede aceptarla |
| CA-001-04 | Parcial | La persona (terminal y código) se simula: nadie tecleó el código en una ventana real |
| CA-001-05, 08 | Sí | |
| CA-002-01 a 08 | Sí | Proyecto de ejemplo con varias especificaciones que se cambian, se cruzan y se contradicen |

En este repositorio `fragua vigente` da 0 requisitos: ninguna de sus 196 especificaciones está cerrada con firma. Es lo correcto, y no se ha guardado el archivo. Como ensayo, componer las 196 como si estuvieran cerradas da 2448 requisitos y 5 posibles contradicciones en menos de 4 segundos; ese resultado no se escribió en ningún sitio.

Con Docker de verdad se comprobó un defecto a mano en Windows, hasta el paso de la firma. No se hizo: firmar en una ventana real, macOS, proyectos Python o Go, ni una suite completa.
