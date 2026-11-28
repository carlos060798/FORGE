---
spec_id: 2026-11-27-implementar-por-motor
fecha_verificacion: 2026-11-28
veredicto: PARCIAL  # implementado por un agente; sin verificación independiente; ver «Lo no hecho o no verificado»
---

# Verificación: 2026-11-27-implementar-por-motor

## Veredicto: **PARCIAL**

`commands/sdd.implementar.md` se reescribió para invocar `fragua run` / `fragua resume` y decidir solo por el código de salida. Las pruebas de `tests/implementar-por-motor.test.js` (58) pasan, y lo hacen con un doble de la orden sin modelo ni red. No se ha probado con un motor real, con Docker ni en ningún anfitrión: ver al final.

## Decisiones tomadas por delegación (pendientes de ratificar)

| Pregunta abierta (§11) | Opción tomada | Motivo |
|---|---|---|
| Cinco formas citadas sin orden de CLI | (b) se conservan **solo como alias de skill**, con un aviso explícito en `commands/forge.md` y en las skills `explicame` y `share-progress`; ninguna se presenta como orden de terminal | Es la opción recomendada; las skills existen y funcionan por prompt |
| `sdd-lite/` en `sdd.exportar` | Se corrigen las tres rutas `core/` (`ir.types`, `ir-to-spec-mapper`, `project-memory`) a su archivo real `.js` con la ruta `core/...` del repositorio | Los `.ts` no existen; `cp` ya resolvía contra la raíz del repositorio |
| Modalidades `T003`, `fase A`, `rapido`, `prototipo` | Se retiran del texto: el motor no tiene esas opciones y ninguna puede omitir pruebas en silencio | CA-003-02 |
| Motor clásico | Solo por petición expresa de la persona en esa ejecución, con marca G1 y aviso «en tu equipo» | CA-001-03 |

## Criterios de aceptación

| CA | Prueba | Estado |
|---|---|---|
| CA-001-01 | `cita fragua run y fragua resume como órdenes` | cubierto |
| CA-001-02 | `sin --motor usa el ciclo verificado` | cubierto (texto del comando; el valor por defecto es del motor, `engine-cli.js:150`) |
| CA-001-03 | misma prueba: G1 y «en tu equipo» presentes | cubierto en el texto; que el motor imprima el aviso no se ha ejecutado |
| CA-001-04 | `no decide leyendo el texto…` (sin `Task(`) y rama `4` | cubierto en el texto |
| CA-002-01 a CA-002-05 | rama `case "$CODIGO"` ejecutada con bash para 0, 1, 3, 4 y 2, 127, 130, vacío | cubierto; «informar tareas leyendo el estado» es instrucción de texto, no ejecutable |
| CA-002-06 | doble por código con bash (se omite si no hay bash) | cubierto |
| CA-002-07 | tabla del comando == `Object.values(SALIDA)` | cubierto |
| CA-003-01 | no hay prueba con un `tareas.md` de la plantilla frente a `cargarTareas` | **pendiente** [NV] |
| CA-003-02 | revisión del texto: modalidades retiradas | cubierto por revisión, sin prueba automática |
| CA-003-03 | el texto prohíbe escribir aprobaciones y `.estado-tareas.json` | cubierto por revisión, sin prueba automática |
| CA-004-01 | `órdenes fragua/forge citadas existen en la CLI` (commands, skills, agents) | cubierto; pasaba ya antes de corregir nada |
| CA-004-02 | opción (b): aviso en `forge.md` y las dos skills; prueba de que apuntan a skills existentes | cubierto |
| CA-004-03 | `forge.md no presenta … como órdenes de la CLI` (sin barra, en commands/skills/agents) | cubierto en `forge.md`; las otras dos skills llevan la nota |
| CA-004-04 | `rutas core/ citadas en commands/ existen` | cubierto para `core/`. **No** cubre `sdd-lite/…` (ver abajo) |
| CA-004-05 | `generar-skills.mjs --verificar` y `consistencia-cifras` | cubierto: `sdd-exportar` sí lo cubre el generador; 39 skills al día |

## Efectos sobre otras pruebas

- `tests/skills-estandar.test.js`: `sdd-implementar` ya no pasa de 500 líneas; se quita de `LARGAS_CONOCIDAS` (lo pide el propio comentario) y `docs/limitations.md` pasa de «cuatro» a «tres» skills largas.
- `tests/instalacion-anfitrion.test.js` («Claude Code no cambia…»): exigía `Task(` y `TodoWrite` en `sdd.implementar.md`; ya no usa `Task(` (no implementa por prompt). Ahora comprueba `Task(` en `sdd.analizar.md` y `TodoWrite` en `sdd.implementar.md`.

## Lo no hecho o no verificado

- Que el formato de `tareas.md` coincida con `cargarTareas` (CA-003-01): sin prueba. [NV]
- Que cada herramienta anfitriona devuelva el código de salida de un comando al modelo: [NV]. El comando lo trata con honestidad (PASO 5: menor garantía, no «verificado»), pero no se ha comprobado en ningún anfitrión.
- Ejecución real de `fragua run` con Docker desde el comando: no se ha hecho.
- `sdd.exportar.md` sigue citando muchas rutas `sdd-lite/commands|skills|agents/…` que no existen (el `cp` las omite en silencio) y `sdd.md`/`sdd.construir.md` también mencionan `sdd-lite/`. No se tocó: queda fuera de las tres rutas `core/` que citaba la spec, y CA-004-04 (P2) pide más.
- El modo `prototipo` de la spec `modos-de-riesgo-y-persona` ([NECESITA_ACLARACION]): aquí solo se retiró del comando.
- La spec sigue `aprobada` por delegación, pendiente de ratificación del dueño.
