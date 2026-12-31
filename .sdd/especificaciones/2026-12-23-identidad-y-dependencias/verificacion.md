# Verificación: identidad del agente, dependencias, memoria y gasto

> Estado de la especificación: borrador, **sin aprobar**. Los cambios se aplicaron antes de aprobarla; el dueño decide si se conservan.
> Fecha: 2026-12-24. Auditada tres veces por un asistente, en solo lectura (no es la revisión independiente que pide la lista de publicación). La segunda vio que la corrección de `resume` de la primera estaba a medias: una tarea nueva con el identificador de otra especificación se daba por hecha sin construirla. Corregido, con una prueba que cuenta las llamadas. La tercera halló que `resume` y `run` podían dejar sin atender una tarea pedida y salir como éxito; corregido, con `tests/resume-tareas-pedidas.test.js`. Una evaluación posterior encontró siete casos más de la misma clase; la causa era que cuatro sitios decidían por su cuenta, y ahora decide una sola función sin disco (`core/plan-de-reanudacion.js`).

| Criterio | Prueba | Estado |
|---|---|---|
| CA-001-01, CA-001-02 | `tests/identidad-del-evento.test.js` | Con prueba |
| CA-001-03, CA-001-04 | `tests/dependencias-y-pendientes.test.js` | Con prueba sobre el orquestador; el código de salida, sin prueba propia |
| CA-001-05 | `tests/plan-de-reanudacion.test.js`, `tests/dependencias-y-pendientes.test.js`, `tests/resume-tareas-pedidas.test.js` | Con prueba de la selección (también en todas las combinaciones de dos tareas) y del ciclo con dobles; con Docker real, no |
| CA-001-06 | `tests/ciclo-motor.test.js` | Con prueba en modo bloque; reanudar por turnos en otro proceso, no |
| CA-001-07 a CA-001-09 | `tests/memoria-senales-y-gasto.test.js` | Con prueba |
| CA-001-10 | `tests/memoria-senales-y-gasto.test.js`, `tests/cache-prompts.test.js` | Con prueba del libro y del resumen |
| CA-001-11 | `tests/estructura-de-modulos.test.js` | Con prueba; los módulos sin uso solo se miran en `core/` y `utils/` |

Fuera de los criterios: los defectos que halló el barrido del 2026-12-24 (órdenes, ganchos, configuración y guardián) se corrigieron con un caso cada uno en `tests/barrido-segundo-informe.test.js` y `tests/ui-panel-seguro.test.js`. Los de los defectos se comprobaron fallando sobre el código anterior.

Límites:

- No se ha visto en una sesión real de ninguna herramienta que `agent_type` llegue con ese nombre. Nada se probó con un modelo real ni en Linux.
- `run` no repite una tarea ya completada en el ciclo aunque se vuelva a aprobar la especificación, ni compara definiciones: nombra las que no repite.
- Los círculos y las dependencias inexistentes se detectan antes de gastar, pero después de crear la sesión.
- El consumo no se ve en el panel, y siguen existiendo dos registros de sucesos.
