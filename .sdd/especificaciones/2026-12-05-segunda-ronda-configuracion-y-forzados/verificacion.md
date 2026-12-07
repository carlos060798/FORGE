# Verificación: segunda ronda sobre la configuración y lo forzado

> Autoevaluación de Claude, sin revisión independiente. 2026-12-05. La spec sigue en borrador.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/segunda-ronda-configuracion.test.js`: 17 formas de la sección de revisión |
| CA-001-02 | Con prueba | 9 nombres casi iguales de las otras secciones que protegen |
| CA-001-03 | Con prueba | Configuraciones distribuidas (`configuracion-ejemplo/`, `presets/`, plantillas), el ejemplo documentado y nombres propios parecidos |
| CA-001-04 | Con prueba | `fragua config validate` |
| CA-002-01 | Con prueba | `run` y `resume`, pedido en la orden, en el archivo y con `--force`; sale con 7, sin marca de ejecución ni llamadas al proveedor de pruebas |
| CA-002-02 | Con prueba | Sin Docker y fuera de la etapa de código. El mensaje de la orden `/sdd.implementar` lo dice en texto: no se ha probado con un asistente |
| CA-002-03 | Con prueba | |
| CA-003-01 | Con prueba | Evento firmado, estado y `status` |
| CA-003-02 | Declarado, con prueba | `docs/GARANTIAS-Y-LIMITES.md`, `docs/referencia-cli.md`, `docs/PROBLEMAS-CONOCIDOS.md` (C-18) |
| CA-004-01 | Con prueba | Llamando al filtro y, en `tests/config-proyecto.test.js`, con una prueba real ejecutada en el equipo y valores falsos |
| CA-004-02 | Con prueba | |
| CA-005-01 | Con prueba | |

La prueba se confirmó en rojo antes del arreglo (45 casos, 38 fallaban). El caso de reanudar se corrigió después (no declaraba su tarea y no llegaba al motor) y se confirmó que fallaba sin el arreglo; la lectura de los eventos forzados apuntaba a otro registro y también se corrigió.

## Por qué forzar no exige una persona

- Exigir un terminal rompería las ejecuciones sin terminal (integración continua, guiones) y la demostración, que fuerza un paso precisamente porque no hay nadie delante.
- No cerraría el camino: `fragua run --force` y `fragua resume --force` también fuerzan, y una comprobación de terminal no distingue a una persona de un programa que abra un seudoterminal.
- Forzar no da lo que protege la aprobación: no registra ninguna, y con `pruebas_en: equipo` no se ejecuta nada sin ella.
- Lo que sí faltaba era que no se perdiera de vista: reiniciar borraba la lista de avances forzados.

Impedir que un agente pida esas órdenes sería una regla del guardián, que no se ha tocado aquí. Decisión del dueño.

## Cambios de comportamiento

- Un bloque de primer nivel llamado `revisiones:`, `revisions:`, `modos:`, `sandboxes:`, `proteccion:`, `puerta:` o `presupuestos:`, o el nombre de una sección que protege con tilde o guiones, detiene la orden.
- `sandbox.requerido: true` con el modo clásico sale con 7.
- `fragua reset --force` que cambia de etapa añade una entrada a `avances_forzados` y ya no borra las anteriores.
- Las variables añadidas al filtro dejan de llegar a las pruebas en el equipo.

## Regresión

Archivos de prueba relacionados con lo cambiado (configuración, ciclo, modos, aprobaciones, pasos, pruebas en el equipo, instalación, demostración, skills y documentación), ejecutados con `--test-concurrency=1` en Windows: terminan sin fallos, con un caso omitido. Antes de volver a traer la rama de la beta, tres casos de `tests/modos-lectores.test.js` fallaban porque su fotografía de la configuración no incluía `revision`; esa rama ya lo corregía. La suite completa y la rápida no se han ejecutado en esta rama. `npm run typecheck`, `npm run estilo`, `npm run typecheck:estricto` (905 errores, la línea base admite 908), `npm run emular` y las dos generaciones con `--verificar` terminan sin fallos.

## No verificado y límites

- No es un analizador de YAML: `revison:` u otra errata distinta de las listadas no se detecta.
- Dentro de otra sección solo se detecta la revisión con `modo` o `pasos`.
- El filtro de credenciales es una lista por nombre y por URL con clave: incompleto. `SENTRY_URL`, `PGSERVICEFILE`, `DOCKER_CONFIG`, `NPM_CONFIG_USERCONFIG`, `AWS_PROFILE`, `AWS_CONFIG_FILE`, `PGHOST`, `PGUSER`, `AZURE_CLIENT_ID` y cualquier nombre propio siguen llegando, y `HOME`, `USERPROFILE` y `APPDATA` se conservan.
- Forzar y reiniciar los puede pedir un agente; la firma del registro usa una clave que ese agente puede leer.
- Sin Docker real, sin modelo real, sin Linux ni macOS.
