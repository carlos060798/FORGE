# Verificación: lo que se prueba en el otro sistema se prueba como lo vería quien descarga el proyecto

> Autoevaluación de Claude, sin revisión independiente. 2026-12-05. La spec sigue en borrador.

## Criterios

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/probar-en-linux.test.js` sobre la orden que se construye; las pasadas posteriores al cambio, y la línea base con Node 20, usaron ese usuario |
| CA-001-02 | Con prueba sobre la orden | La vía con el motor del equipo montado no se ejecutó |
| CA-001-03 | Hecho | Los tres fallos observados fallaban también en el equipo de desarrollo; las dos cuentas solo bajan y el rechazo sigue exigiéndose |
| CA-001-04 | Hecho | `docs/PRUEBAS-EN-LINUX.md`, `docs/ESTADO-ACTUAL.md`, `docs/PLAN-DE-MEJORAS.md` |
| CA-002-01 | Con prueba sobre el texto del flujo | `tests/consistencia-cifras.test.js`. **El trabajo no se ha ejecutado** |
| CA-002-02 | Hecho | Revisado a mano en los documentos tocados |
| CA-003-01 | Con prueba, solo fuera de Windows | `tests/ejecutor-local-equipo.test.js`. El comportamiento ya existía: la prueba no estuvo en rojo |
| CA-003-02 | Con prueba, solo fuera de Windows | La misma suite; igual que la anterior |

## Cifras

Las de las pasadas en el sistema de destino y las del motor de aislamiento real en Windows están en `docs/PRUEBAS-EN-LINUX.md`.

## Límites

- Todo se midió en un contenedor del equipo del autor, no en la integración continua.
- Sin motor de aislamiento dentro del contenedor: el ciclo aislado en Linux sigue sin probar.
- Las comprobaciones a mano de la guía se hicieron una vez y no quedan como pruebas automáticas, salvo el cierre de procesos.
- Un proceso que se pone en otro grupo y pierde a su padre sigue vivo, y matar el programa de golpe no cierra nada. Quedan declarados, sin corregir.
- macOS sigue sin probar.
