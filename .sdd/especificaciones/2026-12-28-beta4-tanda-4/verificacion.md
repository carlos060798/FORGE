# Verificación: beta.4, tanda 4

> La especificación sigue en borrador; nada aquí es una aprobación.
> Pruebas: archivos sueltos en Windows; la suite completa no se ejecutó en esta rama.

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 a CA-001-05 | Con prueba | `tests/beta4-tanda-4.test.js`, `tests/api-http.test.js`, `tests/resume-tareas-pedidas.test.js`, `tests/revision-en-el-ciclo.test.js` |
| CA-002-01 a CA-002-06 | Con prueba | `tests/beta4-tanda-4.test.js` y las pruebas del guardián |
| CA-003-01 a CA-003-03 | Con prueba | `tests/beta4-tanda-4.test.js` |

Resultado: guardián, hooks y tanda 4, 1271 pruebas con 0 fallos; otros 92 archivos relacionados, 1744 con 3 fallos (una lectura de variable de esta tanda, ya corregida, y dos que vienen de la base: la huella de `skills/validacion-spec` y CA-007-06 sobre el CHANGELOG). Las dos pruebas de índice de especificaciones fallan hasta que se añada la fila de esta tanda en `.sdd/INDICE.md`.

## Lo que no cubre

- La persona se simula en las pruebas importando el motor; el código en un terminal real no se ha tecleado a mano.
- No se ha probado dentro de una sesión real de ninguna herramienta.
- CA-002-02: `sed` no está entre las órdenes que solo muestran texto (puede ejecutar), y sigue deteniéndose.
- CA-002-04: un mensaje de commit escrito con `$(cat <<'EOF' …)` sigue deteniéndose si nombra una orden peligrosa.
- CA-002-03: un programa de Node o Python que muestra un `>` seguido de una ruta protegida sigue deteniéndose.
- CA-002-06: solo una variable fijada al principio y solo cuando la terminal es de tipo Unix.
- El informe de origen proponía retirar la interfaz de red; se recortó en su lugar.
