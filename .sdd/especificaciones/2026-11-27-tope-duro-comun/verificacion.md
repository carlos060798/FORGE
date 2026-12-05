---
spec_id: 2026-11-27-tope-duro-comun
fecha_verificacion: 2026-11-28
veredicto: PARCIAL  # implementado y probado; pendiente de ratificación del dueño y de medir contra un proveedor real
---

# Verificación: 2026-11-27-tope-duro-comun

## Veredicto: **PARCIAL**

Implementado con pruebas en `tests/tope-duro-comun.test.js` (20 pruebas, en verde) más las suites existentes de presupuesto, gasto, orquestador y CLI (ver «Ejecución»). Sigue **PARCIAL** porque (a) la spec está aprobada por delegación y pendiente de ratificar, (b) nada se midió contra la factura de un proveedor real (fuera de alcance, §8) y (c) quedan los límites de «Lo que no cubre».

Las pruebas se escribieron antes que el código: la primera pasada falló entera porque no existían los módulos nuevos (`core/libro-costos.js`, `core/libro-clasico.js`). Las pruebas de CLI de la parada no se vieron fallar por su propia aserción (fallaban antes por la importación); no hay una pasada en rojo aislada contra el motor clásico anterior.

## Criterios de aceptación

| CA | Test | Estado |
|---|---|---|
| CA-001-01 | `HU-001 … CA-001-01`: las funciones del ciclo son las del módulo común (`===`) y solo hay una definición de `costoDe` en `core/` | cumplido |
| CA-001-02 | `HU-001 … CA-001-02`: seis llamadas fijas (anthropic con y sin caché, openai, gemini, modelo desconocido, stub) con los importes medidos antes de extraer, y las transiciones `ok → degradado → agotado` | cumplido |
| CA-001-03 | `HU-001 … CA-001-03`: NaN, negativo, decimal, ausente, texto e Infinity lanzan `ErrorConsumo` en `costoDe` y en `LibroDeSesion.registrar`; el stub cuenta cero | cumplido |
| CA-002-01 | CLI: con tope 1,5 y tres tareas encadenadas se hacen dos llamadas, la tercera no se inicia y sale con 3; con tope 0 no se hace ninguna; unidad: el orquestador con libro agotado no resuelve ni el agente | cumplido (código 3: ver decisiones) |
| CA-002-02 | `CA-002-02`: sin configurar 2,00; un archivo del proyecto con 50 se ignora; con 0,5 baja; `FRAGUA_BUDGET_USD=7` manda (usa `leerConfigCiclo`, la misma fuente que el ciclo) | cumplido |
| CA-002-03 | sin prueba propia: criterio negativo (el clásico no tiene el equivalente de `nodos.js:77-79` y no se le inventó). El ciclo no se tocó y sus suites siguen en verde | cumplido por ausencia; no probado de forma específica |
| CA-002-04 | CLI: evento `task_paused` con `motivo: presupuesto`, `gastado_usd` y `tope_usd` en `events.jsonl`, y la salida estándar nombra el tope, el gasto y `--presupuesto-extra` | cumplido |
| CA-003-01 | `HU-003 … CA-003-01`: el mismo modelo cuesta cero con proveedor `stub`, el precio de Anthropic con `anthropic` y el de la tabla de OpenAI con `openai`. Un evento sin `proveedor` conserva la valoración anterior | cumplido |
| CA-003-02 | `SessionBudget.puedeLlamar()` pasa a false al alcanzar `tope_usd`; `budget:warning` se sigue emitiendo al umbral | cumplido en `SessionBudget`; ver límites sobre quién lo consulta |
| CA-003-03 | recuentos inválidos (NaN, negativo, decimal, texto, Infinity) no hacen bajar ni corrompen el acumulador, y de un proveedor con costo detienen (`puedeLlamar()` false); un proveedor sin costo no detiene | cumplido |
| CA-003-04 | `new SessionBudget()` tiene tope 2,00; en un proceso limpio el singleton también (2, `puedeLlamar` true). Un valor inválido de la variable no deja el tope en 0 ni ilimitado (por construcción, sin prueba propia) | cumplido |
| CA-004-01 | `abrirLibroClasico`: lo gastado se guarda tras cada llamada y `nueva: false` parte de ello; `nueva: true` empieza de cero; escenario 3 (1,90 + 0,30 → agotado, también al reabrir); un archivo con el sello roto (tope y extra inflados a mano) se ignora; CLI: `forge resume` no gasta más sin ampliar | cumplido |
| CA-004-02 | `abrirLibroClasico(..., { presupuestoExtra })` usa `ampliar` del libro común; la ampliación se guarda; CLI: `resume --decision continuar --presupuesto-extra 5` completa la tarea parada | cumplido (solo junto con `--decision`, ver decisiones) |
| CA-005-01 | `HU-005`: un consumidor de juguete usa `LibroDeSesion` (registrar, degradado, agotado, ampliar) sin ser el ciclo ni el orquestador | cumplido |
| CA-005-02 | `LibroDeSesion` sin tope válido (undefined, null, NaN, negativo, texto, Infinity) lanza `ErrorSinTope`; `estadoDe` con tope inválido devuelve `agotado` | cumplido |

## Lo que no cubre

- **El orquestador solo consulta su propio libro.** `SessionBudget.puedeLlamar()` existe y está probado, pero ningún camino de Fragua lo consulta todavía: el orquestador usa el `LibroDeSesion` del clásico (`options.libro`), alimentado directamente por la respuesta de cada llamada. Un `Orchestrator` construido sin `libro` (uso como biblioteca) no tiene parada. Un componente futuro debe usar el libro común o consultar `puedeLlamar()`.
- **`SessionBudget` sigue en memoria**: se pierde al reanudar; lo que persiste es el libro del clásico.
- **Otros consumidores de `agent:result`** (p. ej. `core/mcp/`) no se buscaron ni se conectaron al libro (pregunta abierta de §9, sin resolver).
- **La parada del clásico se comprueba antes de cada tarea.** Una tarea clásica hace una llamada al agente, así que coincide con «antes de cada llamada»; si un agente hiciera varias llamadas dentro de una tarea, contarían después.
- **Un archivo de gasto sin sello válido** (ajeno, o clave perdida) se ignora y se empieza de cero, como el estado del ciclo; no es una parada. Un proyecto que traiga su `.sdd/gasto-clasico.json` no puede subir el tope, pero tampoco se puede reanudar un gasto sellado en otro equipo.
- **Los importes de la prueba de caracterización** se midieron con el código anterior a la extracción, no contra una factura.
- **La suite completa no se ejecutó** (instrucción de la tarea).

## Decisiones tomadas por delegación (pendientes de ratificar)

1. **Código de salida de la parada del clásico: 3** (semántica de «revisión humana pendiente», como el ciclo con el motivo `presupuesto`). La tarea queda como `task_paused` con `motivo: presupuesto`, de modo que `informarRevision` y `forge resume --decision continuar [--presupuesto-extra USD]` funcionan igual que con el ciclo. Consecuencia: reanudar tras la parada exige `--decision` (el flujo existente para tareas en revisión).
2. **Dónde viven las funciones de precio:** nuevo `core/precio-llamada.js` (sin el bus de eventos). `core/session-budget.js` las reexporta con los mismos nombres. Rompe la importación circular (`presupuesto.js` → `session-budget.js`).
3. **`SessionBudget` se conserva como fachada** (misma interfaz y misma forma de `snapshot()`; la parada se lee con `puedeLlamar()` y `estado()`); no se retira.
4. **El libro común es `core/libro-costos.js`** (lo que era `core/ciclo/presupuesto.js`, sin tocar su aritmética); `core/ciclo/presupuesto.js` lo reexporta y conserva `limitarNivel` y `modeloEfectivo`, que son del ciclo. `TOPE_POR_DEFECTO_USD` se define en el libro y `core/ciclo/config.js` lo reexporta.
5. **El gasto del clásico se guarda en `.sdd/gasto-clasico.json`** (no en `.sdd/motor/`: una prueba existente exige que el clásico no toque esa carpeta), sellado con la clave del usuario; el tope nunca se lee del archivo. `forge run` lo reinicia; `forge resume` parte de él.
6. **Un proveedor con costo que responde sin consumo en el clásico** falla la tarea y detiene toda llamada posterior (falla cerrado, como `ErrorConsumo` en el ciclo). Sin prueba propia.
7. **El clásico con libro corre en secuencia** (sin el paralelismo de `parallelThreshold`), igual que con el ciclo: la parada dura exige comprobar antes de cada llamada. Cambia el comportamiento de quien usaba el clásico con 3 o más tareas independientes.
8. **Tope de `SessionBudget` sin configurar:** 2,00 USD, o el umbral si el usuario lo fijó más alto; el umbral sigue siendo solo el aviso.
9. **Los eventos `agent:result`** llevan ahora `proveedor` (el que informó el agente).

## Ejecución

Ver el informe de la entrega con los resultados exactos de cada suite.
