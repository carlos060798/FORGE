# ADR-79: La etapa del proyecto pertenece a una especificación, y cambiar de especificación reabre la planificación

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-04-segunda-especificacion
> Relacionada con: constitución, principio XI (honestidad); ADR-20 (rojo obligatorio)
> Autor: Claude, a partir del encargo del plan de la beta pública (falta la aceptación del dueño)

## Contexto

La máquina de estados es una línea de nueve etapas sin vuelta atrás y el proyecto tiene una sola etapa. Al cerrar la primera funcionalidad no había forma de planificar la segunda. A la vez, los identificadores de tarea (`T001`) se repiten entre especificaciones y el motor miraba todo su historial.

## Decisión

1. Al entrar en `plan` o más allá, el estado anota a qué especificación pertenece la etapa (`spec_del_ciclo`). Si falta, se deduce de la ruta de `plan_activo`.
2. Cuando la activa es otra, la única transición disponible es volver a `plan`, con las mismas guardas que `spec → plan`: especificación activa y aprobación firmada y vigente. Avanzar desde la etapa de la anterior se rechaza.
3. Al abrir el ciclo nuevo se retiran `plan_activo`, `plan_aprobado` y `tareas_generadas`, y se anota desde cuándo cuenta (`ciclo_desde`). Lo que el motor anotó antes no cierra ni da por hecha ninguna tarea de la nueva, y una constancia de pruebas anterior a ese momento no vale aunque sea de la misma especificación. Si la activa tiene su propia lista de tareas, es la que se ejecuta; las de la lista común que la propia no trae solo impiden cerrar si nada las cerró. La aprobación firmada y la evidencia ya iban atadas a la especificación y a su contenido.
4. Con la misma especificación, volver a planificar solo con `--force --motivo`, que deja registro firmado.
5. `fragua reset` sigue dejando la etapa en `idea` y además quita `fase_actual` y `spec_del_ciclo`; después, la fase que anota la orden de descubrir o de especificar (`descubrimiento` o `especificacion`) vuelve a contar. Eso permite llegar a `spec` desde `idea` sin pasar por la IR y el diseño, como ya ocurría en un proyecto que nunca anotó `pipeline_step`; `spec → plan` sigue exigiendo la aprobación firmada.

## Alternativas consideradas

- **Una etapa por especificación** (un estado por carpeta). Permite llevar varias a la vez, pero cambia el formato de `.sdd/estado.json`, que es parte del contrato público, y todos sus lectores.
- **Permitir `done → spec` sin condiciones.** Deja volver atrás sobre el mismo trabajo sin dejar constancia, y no resuelve las tareas que se llaman igual.
- **Pedir `fragua reset` entre especificaciones.** Convierte lo normal en un paso forzado que queda anotado como excepción, y obliga a una persona a hacer algo que no decide nada.
- **Etiquetar cada suceso del motor con su especificación.** Más preciso, pero cambia el formato de los sucesos y no sirve para los ya escritos.

## Consecuencias

- El proyecto sigue teniendo una sola etapa: volver a una especificación anterior abre su ciclo otra vez, sin su evidencia ni lo que el motor anotó; su `plan.md`, su aprobación vigente y su propia lista de tareas son archivos suyos y se respetan tal como están.
- `spec_del_ciclo` y `ciclo_desde` son campos del estado que un agente puede escribir y que el guardián no protege.
- La lista común `.sdd/estado-tareas.json` no distingue especificaciones: tras cambiar, manda la de la especificación activa si la tiene, y `fragua step plan` avisa de que existe.
- Los sucesos del motor siguen sin llevar la especificación: se separan por el momento en que empezó el ciclo, no por su contenido.
