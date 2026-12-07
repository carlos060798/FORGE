# Verificación: campos del estado que el guardián protege

> **Autoevaluación de Claude, sin revisión independiente de estas correcciones.** Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · Rama `trabajo/f1-guardian-5`
> Prueba: `tests/guardian-campos-del-estado.test.js` (11). Las órdenes se entregan al guardián como texto: ninguna se ejecuta.
> En rojo antes del código, con su commit: 7 de 11 fallaban (escribir o quitar `spec_del_ciclo`, `ciclo_desde` y `avances_forzados`, y editar a mano `plan_aprobado` y `product_design_aprobado`); pasaban los casos de lo que debe seguir permitido y el de PowerShell, que ya se detenía antes (reemplaza el archivo entero).

## Qué campos deciden un avance o una aprobación

Revisado en `core/state-machine.js`, `core/tareas.js`, `core/spec-del-ciclo.js` y los comandos `/sdd.*`.

| Campo | Quién lo escribe | Protección |
|---|---|---|
| `spec_aprobado`, `pipeline_step` | el motor (`fragua step`, `fragua aprobar`) | ya estaba, por todos los caminos |
| `spec_del_ciclo`, `ciclo_desde`, `avances_forzados` | solo el motor | nueva, por todos los caminos |
| `plan_aprobado`, `product_design_aprobado` | los comandos, con un programa en línea | nueva solo frente a la edición directa; **no** frente a un programa en línea |
| `ir_generado`, `ir_path`, especificación activa, `fase_actual`, `plan_activo`, `tareas_generadas` | los comandos | **sin proteger** |

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 campos del motor | Hecho para las formas probadas (herramienta de escritura, escapes, `echo >>`, `sed -i`, `node -e`, `python3 -c`, PowerShell) | «CA-001-01» y el caso por el hook |
| CA-001-02 reemplazo entero | Hecho | «CA-001-02» |
| CA-001-03 lectura y avance | Hecho para la lista | «CA-001-03»: `cat`, `jq`, `grep`, `node` que lee, `fragua step`, `fragua aprobar`, `fragua status`, `npx fragua step` |
| CA-002-01 confirmaciones editadas a mano | Hecho para las formas probadas | «CA-002-01» y el caso por el hook |
| CA-002-02 programa en línea de los comandos | Pasa a propósito | «CA-002-02»: el de aprobar el plan y el de confirmar el diseño. Es el **límite**: el guardián no los distingue de un programa de un agente |
| CA-003-01 sin falsos positivos | Hecho para la lista | «CA-003-01», también por el hook |

## Comparación con el punto de partida (`439d7fc`)

Un guion fuera del repositorio evaluó con las reglas de `439d7fc` y con las de esta rama 25202 textos (todos los literales de las pruebas actuales y de `8187d1a`, los tramos de código de los informes privados y familias generadas), en cuatro dialectos y con y sin ruta: 201616 evaluaciones.

- Ninguna orden que se detenía deja de detenerse.
- Pasan a detenerse 9, y son exactamente los 9 textos de la prueba nueva (campos del motor y confirmaciones editadas a mano).
- Esto compara reglas sobre texto: **no** prueba que no haya otras órdenes corrientes que ahora se detengan.

## Cifras

Ejecutadas el 2026-12-05 en Windows 11, por lotes y con `--test-concurrency=1`, sin Docker y **sin la suite completa**:

| Lote | Pruebas | Pasan | Fallan |
|---|---|---|---|
| Campos del estado, hook de contenido, rondas segunda a cuarta | 123 | 123 | 0 |
| Recorrido por los comandos, segunda especificación, reglas, rutas, protección que no se baja, bloques de órdenes y `pre-tool-guard` | 195 | 195 | 0 |
| Garantías documentadas, documentos al día, consistencia de cifras y enlaces relativos | 68 | 68 | 0 |
| Segunda especificación y pruebas de tareas, tras el ajuste de tipos de `core/tareas.js` | 21 | 21 | 0 |

`npm run typecheck` sin errores, `npm run typecheck:estricto` («nada empeora», 905 errores, la línea base admite 905) y `npm run estilo` sin hallazgos.

**Cambio fuera de área:** al empezar, `typecheck:estricto` fallaba en el punto de partida (`core/tareas.js`: 4 a 6 errores, por los accesos a `ciclo_desde` que añadió la segunda especificación). Se corrigió con dos anotaciones de tipo en `core/tareas.js` (sin cambio de comportamiento).

`tests/recorrido-por-comandos.test.js` y `tests/segunda-especificacion.test.js` siguen verdes: los programas en línea de los comandos (`/sdd.planificar`, `/sdd.diseñar`) pasan por el guardián real.

## Fuera de alcance (sigue abierto)

- Un programa en línea que escriba `plan_aprobado` o `product_design_aprobado` pasa; no hay registro firmado de esas confirmaciones.
- `ir_generado`, `ir_path`, la especificación activa, `fase_actual`, `plan_activo` y `tareas_generadas` no se protegen.
- Los archivos de tareas (`.sdd/estado-tareas.json` y `.estado-tareas.json`) no se protegen.
- Una edición cuyo texto no nombre el campo (`old_string` como `false,`) no se ve.
- Nada se probó dentro de ninguna herramienta de código, ni en Linux o macOS.
