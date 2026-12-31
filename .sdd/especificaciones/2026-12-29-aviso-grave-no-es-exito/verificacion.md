# Verificación: un aviso grave no puede contar como éxito

Autoevaluación del 2026-12-30 en Windows 11, Docker 29.7.2. Sin revisión independiente y sin modelo. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/avisos-graves.test.js` y `tests/comprobar-comite.test.js` | Los cinco avisos graves. Con Docker real: ver abajo |
| CA-001-02 | Sí | `--json`, `--registrar`, evento, informe de entrega y constancias en `avisos-graves`; la integración continua y MCP usan el mismo veredicto (`tests/verificar-en-ci.test.js`, `tests/mcp-verificar.test.js`, sin caso propio de avisos graves) |
| CA-001-03 | Sí | Renombrar, mover, juntar y marca condicionada, y los casos correctos del banco |
| CA-001-04 | Sí | 1 de 1, 1 de 2, 1 de 3 y 0 de 0 |
| CA-001-05 | Sí | Medido sobre el historial: 182 de 335 cambios con código y pruebas |
| CA-001-06 | Sí | El terminal y el código son simulados: nadie la ha aceptado tecleando en una ventana real |
| CA-001-07 | Sí | Agente, integración continua y sin terminal. Rechazo comprobado además desde la terminal de un asistente con la orden real |

## Medición de falsas alarmas

Se comparó cada confirmación del historial con la anterior, solo leyendo los archivos de prueba y sin ejecutar nada:

| Qué | Cambios |
|---|---|
| Con código y pruebas a la vez | 335 |
| De ellos, tocan alguna prueba que ya existía | 195 |
| Cambian una prueba antigua sin quitar nada (solo avisa) | 182 |
| Quitan alguna prueba (grave) | 43 |
| Añaden una marca de salto (grave si además no corre) | 39 |
| Con algún aviso grave posible | 74 |

La medición es anterior a comparar comprobación a comprobación en vez de línea a línea, que solo puede reconocer más pruebas movidas o juntas. No mide las líneas sin ejecutar ni los errores no detectados, que exigen ejecutar cada cambio.

## Reglas antiguas que cambian a propósito

- `tests/comprobar-comite.test.js`: una función que nadie ejecuta, una comprobación floja con menos de la mitad, una prueba que no comprueba nada y una prueba pendiente (`todo`) nueva esperaban un 0 con aviso; ahora esperan un 1.
- `tests/comprobar-si-falsos.test.js`: con el título repetido y la prueba nueva sin vigilar nada, se espera un 1.
- `scripts/banco-comprobar.mjs`: prueba borrada y prueba saltada esperaban un 0; ahora, un 1. Hay tres casos nuevos.

## Con Docker real

- `npm run banco:comprobar` el 2026-12-30: 28 de 28 en una pasada completa. Los nueve casos correctos o que solo avisan siguen en 0. Con el código anterior, prueba borrada daba 0.
- La noche anterior, con el equipo saturado, el caso bueno dio una vez un «no» por fallo del entorno (no por esta regla) y otra pasada se detuvo porque Docker no contestó.
- Aceptación explícita sobre un proyecto de ensayo temporal con una prueba borrada: 0, `avisos_aceptados`, motivo en el registro y garantía `G1`. El contenedor era real; el terminal y el código tecleado, simulados.

No se hizo: la suite completa, Linux ni macOS, ni una aceptación tecleada por una persona.
