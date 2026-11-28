---
spec_id: 2026-11-27-runner-falla-cerrado
fecha_verificacion: 2026-11-28
veredicto: APROBADO  # todos los criterios con prueba; pendiente de ratificación del dueño (spec aprobada por delegación)
---

# Verificación: 2026-11-27-runner-falla-cerrado

## Veredicto: **APROBADO** (con la spec pendiente de ratificar)

Pruebas en `tests/runner-falla-cerrado.test.js` (15 pruebas). La caracterización de los cinco lenguajes con runner se escribió junto con el cambio y está en verde antes y después. Nota honesta sobre el orden: la prueba de los lenguajes sin runner se vio fallar por la falta de la clase (`ErrorRunnerNoDisponible` no exportada); las de proceso (`run`, `status`) se ejecutaron por primera vez ya con el cambio puesto, no se vieron en rojo antes.

## Criterios de aceptación

| CA | Test | Estado |
|---|---|---|
| CA-001-01 | `runnerForStack: falla cerrado` (java, ruby, php, csharp, dart, unknown) | verificado |
| CA-001-02 | `run --motor clasico sale con 5, explica y no invoca npm` (`pom.xml`, `npm` falso en el `PATH`, marca ausente) | verificado |
| CA-001-03 | `caracterización de los lenguajes con runner` (typescript, javascript, python, go, rust) | verificado |
| CA-001-04 | La decisión usa `instanceof ErrorRunnerNoDisponible` en `runnerClasico` (`core/engine-cli.js`); la prueba comprueba la clase y `code` | verificado (que no se busque texto se ve en el código; ninguna prueba lo fuerza) |
| CA-002-01 | Mensaje con lenguaje, lista de lenguajes y «no se ejecutó nada», en español e inglés (prueba unitaria y por proceso) | verificado |
| CA-002-02 | `SALIDA.RUNNER_NO_DISPONIBLE === 5`, sin repetidos; cabecera de `core/engine-cli.js`; `docs/referencia-cli.md`, `docs/ciclo-verificado.md`, `docs/contrato/LEEME.md`, `docs/architecture.md` | verificado el código; las tablas de documentación no tienen prueba automática |
| CA-003-01 | `status sale con 0` en proyecto Java | verificado |
| CA-003-02 | `run --motor ciclo sigue rechazándose en comprobarProyecto` (mensaje «no cubre todavía proyectos en "java"», código distinto de 5) | verificado |

## Decisiones tomadas por delegación (pendientes de ratificar)

- Código de salida propio: **5** (la propuesta de la spec). Coincide en número con el 5 de `pytest` («sin pruebas») que el ciclo interpreta dentro del contenedor y no propaga como código del proceso; se aclaró en `docs/referencia-cli.md`.
- Dónde se lanza: **perezoso, en el primer uso**, no en `buildDeps`. `buildDeps` ya no crea el runner; `run` y `resume` lo crean con `runnerClasico` justo después de `prepararCiclo` y solo si el motor es el clásico. Así `status` y el ciclo verificado no lo necesitan (CA-003-01 y CA-003-02).

## No hecho / dudas

- No se buscaron consumidores de `runnerForStack` fuera de `core/` y `cli/` (la asunción [NV] de la spec sigue sin comprobar).
- `resume` con un proyecto sin runner: lo cubre el mismo código que `run` (`runnerClasico`), sin prueba propia.
