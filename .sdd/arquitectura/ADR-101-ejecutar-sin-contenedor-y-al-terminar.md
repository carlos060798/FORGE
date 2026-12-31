# ADR-101: Quién puede ejecutar pruebas sin contenedor y qué autoriza el gancho de fin de turno

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-30
> Relacionada con: especificaciones `2026-12-29-resultado-sin-docker` y `2026-12-29-comprobar-al-terminar`; Principio V de la constitución
> Autor: Claude. Describe lo que el código ya hace.

## Contexto

Sin Docker, `fragua comprobar` no daba ningún resultado. Y comprobar cuando el asistente termina significa ejecutar código sin
que la persona esté delante. La constitución admite probar en el equipo solo si la persona lo elige en una especificación que
aprueba.

## Decisión

1. `fragua comprobar --sin-aislar` ejecuta sobre una copia temporal, en el equipo. Lo autoriza la persona cada vez, en su
   terminal y con un código, o la especificación aprobada con `pruebas_en: equipo`. Un agente solo puede por la segunda vía.
2. Nunca es una alternativa automática, y `sandbox.requerido: true` la impide siempre.
3. El gancho de fin de turno necesita un permiso firmado que se guarda fuera del proyecto. Registrarlo en el repositorio no basta.
4. En cada turno no hay una persona delante: el gancho prueba en Docker, o en el equipo solo por la especificación aprobada.

## Consecuencias

- La vía del código tecleado no pasa por una especificación. Se apoya en que ejecuta la persona, no un agente. Si el dueño lee
  el Principio V de forma más estricta, basta con quitar esa vía en `autorizarSinAislar` (`core/verificar/sin-aislar.js`).
- Sin contenedor no se detiene código dañino: se reduce el daño de un accidente, y el resultado lo dice.

Pruebas: `tests/comprobar-sin-aislar.test.js` y `tests/comprobar-al-terminar.test.js`.
