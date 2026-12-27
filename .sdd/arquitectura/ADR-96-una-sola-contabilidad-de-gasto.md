# ADR-96 — Una sola aritmética de gasto para las cuatro cuentas

Estado: propuesta (falta la aceptación humana). Ficha E6-10 del plan Fragua 2.0
Fecha: 2026-12-09

## Contexto

Había cuatro cuentas del gasto: el presupuesto guardado del ciclo, `LibroDeSesion`, el libro en disco `gasto.jsonl` y
el acumulador `SessionBudget`. Tres usaban ya `core/libro-costos.js`; el acumulador repetía la fórmula.

## Decisión

- El importe de una llamada lo calcula solo `costoDe` (core/libro-costos.js). El acumulador la usa cuando el evento dice
  de qué proveedor es.
- No se funden los cuatro contenedores en uno: cada uno vive donde se necesita (estado, memoria, disco, eventos).
- Una prueba fija (`tests/una-sola-contabilidad.test.js`) exige la misma cifra, llamadas y tokens en los cuatro.

## Lo que sigue distinto, a propósito

- Un consumo no informado de un proveedor con precio: las tres primeras lanzan y no anotan; el acumulador cuenta la
  parte válida y se detiene (`puedeLlamar()` da false).
- Un evento sin proveedor (solo puede llegar al acumulador) se valora con el precio más caro que tenga ese modelo.
- El guardián de la herramienta (`context-manager.js`) estima el gasto de la sesión de TU asistente, no el del motor:
  es otra cosa y no entra aquí.
