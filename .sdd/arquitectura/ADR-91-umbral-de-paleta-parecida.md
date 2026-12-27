# ADR-91 — Cuándo dos paletas se parecen

Estado: propuesta (decidida por delegación, informe 540, 2026-12-09; falta la aceptación humana, J-01)
Fecha: 2026-12-09

## Contexto

D-d fijó, sin datos, que dos paletas están lejos si al menos 3 de sus 5 colores con papel difieren en ΔE OKLab ≥ 0,10. Con las ocho bases del paquete se ve que no sirve para fondos claros: entre las 21 parejas de bases claras, ninguna llega a 3 de 5, porque fondo, superficie y texto casi no cambian (ΔE menor que 0,10 en los tres). El aviso salía en casi cualquier diseño claro y dejaba de leerse.

## Decisión

Dos paletas se parecen si el **acento** y el **fondo** están cerca a la vez (ΔE < 0,10 en los dos). Si en alguna falta uno de esos dos papeles, se cuenta como antes. La pareja tipográfica repetida sigue avisando por su cuenta. Sigue siendo aviso en las dos rutas, nunca parada.

## Medido

- Entre las ocho bases solo queda cerca una pareja (`neutral-modern` y `vibrant-consumer`: azul y violeta, ΔE de acento 0,099). Antes eran casi todas las claras.
- Cada base frente a sí misma avisa.
- La prueba fija está en `tests/d2-unicidad.test.js`.

## Lo que se pierde

Una copia que conserve fondo, superficie y texto de una base y cambie el acento y las fuentes ya no avisa. Se acepta: esos neutros son los de casi cualquier web, y el acento es lo que se recuerda. La muestra es pequeña (ocho bases); una prueba de campo puede mover el umbral.
