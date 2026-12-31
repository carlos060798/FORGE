# Verificación: menos pausas y gasto bajo control

> Autoevaluación del 2026-12-28, sin revisión independiente ni modelo real. No es una aprobación.

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 | con prueba | `tests/contexto-secciones.test.js` |
| CA-001-02 | con prueba, con sus límites (compara nombres y títulos) | `tests/contexto-secciones.test.js` |
| CA-001-03 | con prueba | `tests/contexto-secciones.test.js` |
| CA-001-04 | con prueba con proveedor falso | `tests/suscripcion-tiempo.test.js` |
| CA-001-05 | con prueba con proveedor falso | `tests/suscripcion-tiempo.test.js` |
| CA-001-06 | con prueba con programa falso | `tests/suscripcion-tiempo.test.js` |
| CA-001-07 | con prueba | `tests/suscripcion-tiempo.test.js` |
| CA-001-08 | con prueba con el ejecutor de Node en el equipo; sin probar en Docker ni con otros ejecutores reales | `tests/rojo-acotado.test.js` |
| CA-001-09 | el texto está; no se sabe si cambia lo que escribe el planificador | `tests/contexto-secciones.test.js` |

## Sin medir

- Cuánto tarda una llamada real por suscripción y si 600 segundos bastan.
- El plan original de la prueba no se volvió a ejecutar: los avisos se comprobaron con un plan de la misma forma.
