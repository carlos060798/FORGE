# Verificación: saber el gasto antes de firmar y que el tope valga para todas las llamadas

Autoevaluación del 2026-12-29 en Windows 11. Sin revisión independiente y sin modelo real. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/gasto-reservado.test.js`, `tests/ciclo-motor.test.js` | Con la suscripción la respuesta no tiene un máximo conocido: la última llamada del día puede pasarse del cupo de tokens |
| CA-001-02 | Sí, cuatro procesos reales a la vez | En dinero y en tokens |
| CA-001-03 | Sí | La estimación es por longitud del texto, no una medida |
| CA-001-04 | Sí | |
| CA-002-01 | Sí | |
| CA-002-02 | Sí | La terminal se simula. `FRAGUA_BUDGET_USD` en el entorno sigue cambiando el tope sin código |
| CA-002-03 | Sí | |
| CA-003-01 | Sí, `tests/estimacion-de-gasto.test.js` | En `aprobar`, hasta la petición del código; no se tecleó en una terminal real |
| CA-003-02 | Sí | |
| CA-003-03 | Sí | Dos construcciones son muy pocos datos: el intervalo es orientativo |
| CA-003-04 | Sí | |
| CA-003-05 | Sí | |

No se hizo: suite completa, Linux, macOS, ni una ejecución con un modelo o una suscripción reales.
