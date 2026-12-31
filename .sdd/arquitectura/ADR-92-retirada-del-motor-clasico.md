# ADR-92 — Retirada del motor clásico y de la ejecución en paralelo

Estado: propuesta (decidida por delegación, informe 540, 2026-12-09; falta la aceptación humana, J-01)
Fecha: 2026-12-09

## Contexto

El motor clásico (`--motor clasico`, `motor.modo: clasico`) llamaba al modelo, no escribía los archivos y ejecutaba las
pruebas en el equipo, sin aislamiento. Daba por terminadas tareas que no habían cambiado nada y obligaba a mantener dos
caminos con garantías distintas. `--parallel-threshold` solo existía en ese camino.

## Decisión

- Pedir cualquiera de las dos cosas sale con código 7 y un mensaje que dice qué hacer; no se ejecuta nada y `--force` no
  lo cambia.
- No se cae al ciclo en silencio.
- Para probar en el equipo, sin aislamiento, queda `pruebas_en: equipo` en una especificación aprobada.
- El código de salida 5 de `run` y `resume` queda reservado.

## Consecuencias

- Cambio incompatible con la beta publicada para quien usara el motor clásico; cabe porque la interfaz sigue siendo
  preliminar hasta 5.0.0. Va en el CHANGELOG.
- La constitución pide no romper `fragua run` ni `fragua resume` sin versión mayor: **esa decisión es del dueño** y por eso
  este registro queda en propuesta.
- `core/runners/` se retiró aparte (2026-12-09). `core/libro-clasico.js` sigue en el árbol sin uso desde el motor hasta que `docs/PROBLEMAS-CONOCIDOS.md` deje de citarlo.
- Los lenguajes sin imagen para el ciclo (Java, Rust, C#, Ruby, PHP) quedan sin forma de ejecutarse con `fragua run`.
