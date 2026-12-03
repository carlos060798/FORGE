# Verificación: el entorno aislado llega con lo que necesitan las pruebas ya preparado

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20, Docker Desktop 29.7.2. **Retrospectiva** (la especificación se escribió después del código, commit `2b8bf4c`) y **no es una revisión independiente**.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | `tests/sandbox-lenguajes.test.js` «el Dockerfile calienta la caché con una prueba de verdad, en un módulo desechable que no es el proyecto» |
| CA-001-02 | Hecho | La misma prueba (módulo propio, archivo de pruebas, borrado y ningún código del proyecto). Comprueba el texto de la preparación, no el contenido de la imagen |
| CA-001-03 | Hecho | `tests/sandbox-lenguajes.test.js`, con Docker real: «con una dependencia: se descarga al preparar la imagen y las pruebas corren sin red» y «el código de pruebas no tiene red ni puede escribir en la raíz» |
| CA-001-04 | Hecho, sin prueba | El commit solo cambia `core/sandbox/preparar-imagen.js` (4 líneas); no toca ningún límite |
| CA-001-05 | Hecho | `tests/mutacion-revision.test.js`, con Docker real: «pruebas sin aserciones: los errores de compilación (case duplicado, byte desbordado) NO cuentan como detectados» (134 s) y «pruebas con aserciones: detectan todas las alteraciones que compilan» (76 s) |

Las pruebas con Docker real de la tabla se ejecutaron el 2026-12-03 en la rama `trabajo/restos`, sueltas y con las imágenes que ya había en el equipo.

## Sin hacer o sin comprobar

- Las cifras de antes y después por ejecución (unos 33 s frente a unos 2 s) son de quien hizo la corrección: no se volvieron a medir.
- No se reconstruyó la imagen desde cero en esta verificación.
- No hay prueba que falle si la ejecución vuelve a ser lenta: la única red es el límite de tiempo de la medición por alteraciones.
- La suite completa con Docker real en paralelo sigue sin ser fiable en este equipo (ver la validación de la ronda anterior).
