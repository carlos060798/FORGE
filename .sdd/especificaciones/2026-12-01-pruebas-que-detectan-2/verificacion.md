# Verificación: Pruebas que detectan (segunda ronda)

> Estado: verificación sin aprobar. La spec está en borrador; la aprobación es del dueño y ningún agente la marca.
> Fecha: 2026-12-01. Origen: barrido de mutaciones V2 (54 mutaciones, 37 detectadas = 68,5 %).

## Criterios

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 circuito por agente | **`[V]`** | `tests/circuit-breaker-agente.test.js` (9 pruebas, reloj simulado sustituyendo `Date.now`, sin dormir) |
| CA-002-01 caminos felices de los guards | **`[V]`** | `tests/state-machine-caminos-felices.test.js` (`ir → design`, `design → spec`, `plan → tasks`; pasa con la condición y se rechaza sin ella) |
| CA-002-02 transiciones disponibles y errores de guard | **`[V]`** | mismo archivo (`availableTransitions` y `validateCurrentStep` de los 9 pasos) |
| CA-003-01 enlaces a carpetas | **`[V]`** | `tests/sitio-enlaces-y-opciones.test.js` (con y sin barra final, con y sin `index.html`) |
| CA-003-02 opciones de `comprobar-sitio` | **`[V]`** | mismo archivo (cada opción por separado, y juntas, con cuatro modos distintos de comprobar) |
| CA-004-01 política de destinos | **`[V]`** | `tests/protocolo-politica-destinos.test.js` (opciones frente a entorno, en los dos sentidos) |

## Mutante → prueba que lo mata

Cada mutante se aplicó a mano al archivo real de esta rama (con `git checkout` después, el árbol quedó limpio), se corrió solo el archivo de prueba indicado y se comprobó que falla con el mutante y pasa con el código real.

| Mutante | Archivo | Prueba que lo mata |
|---|---|---|
| `half_open` devuelve `false` (V2: `execution-context.js:139`) | `core/execution-context.js` | «medio abierto deja pasar» |
| `openedAt && Date.now()…` → `openedAt \|\| Date.now()…` (V2: `:140`) | ídem | «un circuito abierto sin marca de apertura no se reabre solo» |
| el final de `puedeEjecutarAgente` devuelve `true` (V2: `:144`) | ídem | «abierto sigue negando antes del tiempo de espera» |
| `>= HALF_OPEN_AFTER_MS` → `>` (nuevo) | ídem | «al cumplirse el tiempo de espera pasa a medio abierto» |
| `registrarExitoAgente` deja `failureCount: 1` (nuevo) | ídem | «un éxito en medio abierto lo cierra y borra la cuenta» |
| apertura sin `openedAt` (nuevo) | ídem | «un fallo en medio abierto lo reabre con una marca nueva» |
| guard `design → spec` devuelve 1 con la condición cumplida (V2: `state-machine.js:46`) | `core/state-machine.js` | «design → spec: con la condición avanza» |
| guard `plan → tasks` devuelve 1 (V2: `:75`) | ídem | «plan → tasks: con la condición avanza» |
| guard `ir → design` devuelve 1 (nuevo) | ídem | «ir → design: con la condición avanza» |
| `validateCurrentStep` filtra `t.from !== step` (V2: `:204`) | ídem | «solo trae los errores de las salidas del paso actual» |
| `availableTransitions` filtra `t.from !== from` (nuevo) | ídem | «desde cada paso: salidas» |
| `endsWith('/') \|\| carpetas.has` → `&&` (V2: `sitio/comprobar.js:240`) | `core/sitio/comprobar.js` | «SIN barra final y con index.html: sin error» |
| `/index.html` → `/portada.html` (nuevo) | ídem | «con barra final y con index.html: sin error» |
| `registrar \|\| exigirRevision` → `&&` (V2: `comprobar-sitio.js:78`) | `cli/comandos/comprobar-sitio.js` | «con --registrar sola: error» y «con --exigir-revision sola: error» |
| solo `registrar` / solo `exigirRevision` (nuevos) | ídem | las mismas, una por mutante |
| `!== undefined` → `=== undefined` (V2: `protocolo-archivos.js:315`) | `core/ciclo/protocolo-archivos.js` | «la opción manda…» (los dos sentidos) |
| la opción vacía deja de mandar (nuevo) | ídem | «la opción vacía no lo permite» |

Resultado: **18 de 18 matados**, 0 sobreviven. De ellos, 9 son los supervivientes que citaba V2 en estos archivos (V2 enumeraba 3 del circuito, 3 de la máquina de estados, 1 de enlaces, 1 de opciones y 1 de destinos) y 9 son variantes nuevas del mismo código.

## Defectos reales hallados

Ninguno. Las pruebas nuevas pasan contra el código sin cambios: eran huecos de prueba, no de código. No se tocó ningún archivo fuera de `tests/` y de la spec.

## Lo que no se cubrió

- Los supervivientes del guardián (`claude-hooks/pre-tool-guard.js`, `core/evidencia/guardian-reglas.js`, `core/instalacion/guardian-autonomo.js`: `importacionesRelativas` y las líneas citadas por V2), por estar en archivos que otra rama modifica y renombra. Siguen sin prueba.
- Los tres mutantes equivalentes que V2 señaló (`niveles.js:55`, `sitio/copia.js:36`, `sello-guardian.js:50`): sin acción.
- No se repitió el barrido completo de 54 mutaciones: solo estos 18 mutantes. El porcentaje global del barrido no se recalculó.
- La prueba del circuito sustituye `Date.now` por un reloj propio; no se probó con el reloj real ni con `mock.timers`, para no depender de la versión de Node.
