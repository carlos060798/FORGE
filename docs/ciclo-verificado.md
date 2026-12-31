# Ciclo verificado

> Tipo: Guía
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: configuración, proveedores, pasos del ciclo, motivos de pausa y códigos de salida, con el código. Las mediciones conservan su fecha

> Desde la versión 5.0.0 es el modo por defecto de `fragua run`. En 4.3.0 (no publicada) era opt-in.
> Especificación: `.sdd/especificaciones/2026-10-03-ciclo-verificado/`. Decisiones: `.sdd/arquitectura/ADR-01` a `ADR-18`. Rojo obligatorio y medición de las pruebas: spec `2026-10-09-pruebas-confiables` y `ADR-20`.
> Ver también: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) (todos los límites en un solo sitio, con las frases de esta guía que han quedado desfasadas), [MIGRACION-5.0.md](MIGRACION-5.0.md) (qué cambia al actualizar desde 4.2.0) y [COBERTURA.md](COBERTURA.md).

Con el ciclo verificado, `fragua run` no ejecuta cada tarea de código una sola vez: la corrige hasta que sus pruebas pasan, ejecutando el código generado en un contenedor Docker sin red, sin superar un tope de gasto y pidiéndote una decisión cuando no puede terminar solo.

## Requisitos

- **Docker** instalado y en marcha, si la especificación dice `pruebas_en: docker` o no declara el campo (sin Docker, código de salida 4). Con `pruebas_en: equipo` y la especificación aprobada, el mismo ciclo corre las pruebas **en tu equipo, sin aislamiento**; ese resultado no cuenta como aislado. La aprobación cubre también la configuración que lee el motor, la orden y los guiones de prueba y las tareas: si cambian, antes o durante la ejecución, las pruebas no se ejecutan hasta que vuelvas a aprobar (con `--tasks <archivo>` si las tareas vienen de un archivo aparte).
  - En el equipo, las pruebas corren sobre una copia del proyecto sin las variables que parecen credenciales: es un filtro por nombre (y por URL con usuario y clave) **incompleto**; `HOME` y `APPDATA` se conservan y la prueba puede leer tus archivos. Las dependencias de la raíz se encuentran subiendo carpetas; las de subcarpetas (`node_modules`) y los entornos propios (`.venv` o `venv` con `pyvenv.cfg`) se **enlazan** desde el proyecto, y el entorno de la raíz va delante en el `PATH`. Son las del proyecto: lo que la prueba cambie en ellas queda cambiado, y un paquete instalado en modo editable o un enlace de espacio de trabajo sigue apuntando al código original, no a la copia.
  - Al agotar el tiempo, al interrumpir (Ctrl+C) o al terminar `fragua`, se cierran los procesos que lanzó la prueba. No se pueden localizar, en Windows, los que quedaron sueltos porque el proceso que los lanzó ya había terminado (también si la prueba acabó con normalidad); en Linux se cierra lo que siga en su grupo, pero no lo que además se puso en otro grupo; ninguno se cierra si `fragua` se mata de golpe. En Linux el cierre se comprobó en un contenedor el 2026-12-05; en macOS está sin probar.
- **Node ≥20** (desde 5.0.0). El grafo lo ejecuta un motor propio, sin dependencias (LangGraph.js se retiró en 5.0.0, ADR-18).
- Un proveedor de modelos que informe del consumo de cada llamada (Anthropic, OpenAI o Gemini con clave, u Ollama). También, en estado experimental, tu suscripción de Claude o de Codex, con tu permiso. Gemini no se ha probado con la API real.
- El proyecto debe estar en la etapa de tareas generadas o de construcción. Desde "tareas generadas" se avanza solo; en cualquier otra etapa hace falta `--force`.
- Proyectos en **JavaScript/TypeScript, Python o Go**. Con otro lenguaje, `fragua run` se niega a empezar y lo explica, antes de gastar nada. En Python, las dependencias salen de `uv.lock`, de `poetry.lock` (formato 2) o de `requirements.txt`: un proyecto que las declara solo en `pyproject.toml` se rechaza con ese mensaje. En JavaScript y TypeScript se instalan las versiones de tu archivo de bloqueo (npm, pnpm, Yarn o Bun); si no se puede, se avisa antes de empezar. Uno cuyo `pyproject.toml` no menciona ninguna dependencia (o solo `dependencies = []`) se admite sin `requirements.txt`. En Go hace falta `go.mod` en la raíz (y `go.sum` si hay dependencias); el comando de pruebas es `go test ./...`. **La primera ejecución de un proyecto Go prepara una imagen (alrededor de 90 segundos, con red)**: descarga los módulos y compila de antemano la biblioteca estándar; las siguientes la reutilizan.

## Cómo activarlo

No hay que activar nada: desde Fragua 2.0 es el único modo. El motor clásico (`--motor clasico` o `motor.modo: clasico`) se retiró y pedirlo sale con código 7 sin ejecutar nada. Se configura en `.sdd/sdd.config.yaml`:

```yaml
motor:
  modo: ciclo              # solo ciclo
  grafo: auto              # auto | propio (langgraph se acepta, con un aviso: se retiró en 5.0.0)
  recuperador: archivos    # fuente de contexto de los agentes: archivos | semantico (ver memoria-semantica.md)
  embeddings: hash         # con semantico: hash | ollama
  embeddings_modelo: nomic-embed-text
  trabajar_en: carpeta     # carpeta (la tuya) | copia (un git worktree en una rama propia; ver «Construir en una copia»)
  nivel_maximo: opus       # nivel de modelo más alto que puede usar un agente: opus (sin límite) | sonnet | haiku
  max_iteraciones: 5
  sin_progreso: 3          # fallos seguidos con la misma salida antes de preguntarte; 0 lo desactiva
  mutacion: informar       # medir cuánto detectan las pruebas tras un pase: no | informar | exigir
  mutacion_minima: 0.6     # con exigir: proporción mínima de cambios detectados (de 0 a 1)
  mutacion_max: 10         # cambios concluyentes por tarea, como mucho
  mutacion_max_archivos: 5  # archivos que se miden por tarea, como mucho (los de más líneas cambiadas)
  mutacion_min_concluyentes: 3  # con exigir: cambios concluyentes mínimos para que la puntuación valga
  mutacion_timeout_s: 300  # tiempo máximo de la medición por tarea
  contexto_max_bytes: 65536
  implementador: bloque    # bloque (por defecto) | turnos (opcional: ver «Implementador por turnos»)
  turnos_max: 30           # con turnos: respuestas del modelo por intento
  turnos_pruebas_max: 5    # con turnos: ejecuciones de pruebas que puede pedir el implementador por intento

sandbox:
  cpus: 1
  memoria: 512m
  pids: 256
  timeout_s: 120
  salida_max_bytes: 1048576
  # runtime: runsc         # mecanismo de aislamiento de Docker; sin indicar, el de Docker por defecto

presupuesto:
  tope_usd: 2.00
  umbral_degradacion_usd: 1.50
  degradar_a: escalon
  sin_precio: avisar       # avisar | rechazar: qué hacer con un modelo sin precio conocido
```

### Modelos y precios (ADR-19)

El gasto se calcula multiplicando tokens por un precio. FORGE trae una lista de modelos y precios (`core/precios.js`) con la **fecha de su última revisión** contra la página oficial del proveedor; `fragua status` y `fragua doctor` muestran esa fecha. Si un precio o un modelo cambia, no hace falta esperar una versión: indícalo en `.sdd/sdd.config.yaml`. Para un modelo de la lista **vale el precio más alto de los dos**: el archivo del proyecto puede subir lo que se cuenta, no bajarlo.

```yaml
modelos:                         # identificador de modelo de cada nivel
  opus: claude-opus-5-5
  sonnet: claude-sonnet-5-5
  haiku: claude-haiku-5-5

precios:                         # USD por millón de tokens
  claude-sonnet-5-5_entrada: 2
  claude-sonnet-5-5_salida: 10
  "qwen2.5-coder:7b_entrada": 0  # un identificador con dos puntos va entre comillas
  "qwen2.5-coder:7b_salida": 0
```

- **`modelos:`** admite las claves de nivel `alto`, `medio` y `economico`, o sus alias `opus`, `sonnet` y `haiku`. Un nivel sin indicar conserva el que trae el proveedor. Se aplica al proveedor que esté en uso (también al local de `degradar_a: local`), así que indica identificadores que ese proveedor conozca. El proveedor de pruebas (`stub`) no lo usa.
- **`precios:`** usa claves planas porque el lector de configuración es mínimo y no entiende anidamiento: `<identificador>_entrada` y `<identificador>_salida`, siempre las dos. El identificador es el que el proveedor recibe, tal cual.
- **Un precio no numérico, negativo, vacío o sin su pareja, o un nivel desconocido en `modelos:`, impide empezar** (`fragua run` y `fragua resume`), con un mensaje que nombra la clave.
- **Un modelo sin precio** (ni en tu configuración ni en la lista incluida) **se cobra al precio más alto conocido** y deja en el registro un evento `ciclo:precio_desconocido` con su nombre. El tope se alcanzará antes de lo real. Un precio más bajo escrito en el proyecto solo cuenta si tú nombras ese modelo en `FRAGUA_PRECIOS_PROPIOS` (o en `FRAGUA_PRECIOS_CERO`, si no cuesta nada).
- Los proveedores locales (`ollama`) y el de pruebas siguen costando 0 aunque les pongas precio.
- El gasto cuenta cuatro tipos de token, cada uno a su precio: entrada, salida y, con la caché de prompts, lo guardado y lo reutilizado (ver abajo). No contempla el tramo caro de Claude Haiku 5.5 (peticiones de más de 100 000 tokens de entrada, 5 veces más caras).
- Un precio más bajo que el real hace que el ciclo gaste más de lo que cree: el tope es tan bueno como los precios.

`motor.sin_progreso` debe ser un entero mayor o igual que 0; con otro valor el ciclo no arranca. Lo mismo con `motor.mutacion` (solo `no`, `informar` o `exigir`), `motor.mutacion_minima` (un número entre 0 y 1) y `motor.mutacion_max`, `motor.mutacion_max_archivos`, `motor.mutacion_min_concluyentes` y `motor.mutacion_timeout_s` (enteros mayores o iguales que 1): un valor mal escrito impide empezar, con un mensaje que nombra la clave. `FORGE_BUDGET_USD` sustituye a `presupuesto.tope_usd`. Solo puede haber **un ciclo a la vez por proyecto**: un segundo `fragua run` se rechaza mientras el primero siga en marcha.

### Caché de prompts

En cada iteración de una tarea, el ciclo envía al modelo las mismas instrucciones: las del agente y el contrato de salida. Con el proveedor de Anthropic, esa **parte fija** se marca como reutilizable (`cache_control: { type: "ephemeral" }` sobre el prompt de sistema, caché de 5 minutos). La primera llamada la guarda y las siguientes, si llegan antes de 5 minutos, la reutilizan a precio reducido. Fuente: <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>.

```yaml
llm:
  provider: anthropic
  cache: true              # por defecto; con false no se envía la marca y la petición es la de antes
```

- **Cómo se cobra.** El proveedor informa de tres cantidades de entrada que no se solapan: a precio normal, guardada (1,25 veces el precio de entrada) y reutilizada (0,1 veces o menos, según el modelo). El ciclo cobra cada una al precio de `core/precios.js` y las anota por separado en `.sdd/motor/<sesión>/gasto.jsonl` (`inputTokens`, `cacheCreationTokens`, `cacheReadTokens`). `fragua status` muestra los totales cuando los hay. El tope de gasto se calcula con esos precios.
- **Un modelo sin precios de caché** (ni en la lista ni en tu configuración) cobra lo reutilizado al precio de entrada normal y lo guardado a 1,25 veces: nunca por debajo de lo que cobra el proveedor. Puedes fijarlos en `precios:` con `<identificador>_cache_escritura` y `<identificador>_cache_lectura` (opcionales, en USD por millón).
- **Guardar cuesta más que no guardar.** Una tarea que se resuelve en una sola llamada paga ese 25 % de más por la parte fija y no reutiliza nada. Compensa a partir de la segunda llamada con las mismas instrucciones dentro de los 5 minutos.
- **Tamaño mínimo.** El proveedor no guarda un prefijo demasiado corto, y no da error: los dos contadores llegan a cero y se cobra como siempre. El mínimo depende del modelo: 512 tokens en los modelos más recientes (Opus 5.5, Sonnet 5.5, Haiku 5.5…), 1024 en Opus 4.8 y Sonnet 4.6, 4096 en Haiku 4.5. Los niveles por defecto de Fragua apuntan hoy a Opus 5.5, Sonnet 5.5 y Haiku 5.5.
- **Los demás proveedores no cambian**: ni la petición ni el gasto.
- **El ahorro real está medido una sola vez, en modo por turnos, y no en el modo de bloque (el de por defecto).** En esa tarea el gasto bajó de 0,21 a 0,09 USD (las dos ejecuciones no eran idénticas). Las pruebas automáticas usan un cliente falso: comprueban la marca, los precios y el libro de gasto, no lo que el proveedor guarda de verdad. Para medirlo con un modelo de pago, ejecuta una tarea que necesite varias iteraciones y mira en `gasto.jsonl` las líneas del implementador: la primera debe traer `cacheCreationTokens` mayor que cero y `cacheReadTokens` a cero; las siguientes, `cacheReadTokens` mayor que cero. Si todas traen ceros, el prefijo no llega al mínimo del modelo o pasaron más de 5 minutos. El gasto de entrada de una llamada es `inputTokens × entrada + cacheCreationTokens × escritura + cacheReadTokens × lectura`; compáralo con `(inputTokens + cacheCreationTokens + cacheReadTokens) × entrada`, que es lo que habría costado sin caché, y repite la misma tarea con `cache: false` para contrastarlo con lo facturado.

## Qué hace con cada tarea

```
planner → qa → coder → sandbox ─┬─ las pruebas pasan ──▶ mutacion ─┬─▶ tarea completada
                  ▲             ├─ fallan y quedan topes ▶ coder    ├─ exigir y bajo el mínimo ▶ refuerzo ▶ sandbox
                  └─────────────┘                                   └─ sigue bajo el mínimo ▶ te pregunta
                                            └─ tope, gasto o fallo del entorno ▶ te pregunta
```

1. **planner** (agente `arquitecto`): descompone la tarea en pasos.
2. **qa** (agente `tester`): escribe las pruebas antes de que exista la implementación y las ejecuta: **tienen que fallar** (ver «Pruebas confiables»). Recibe, sin pasar por ningún modelo, lo que declara la tarea y las líneas de la spec que citan sus criterios, sin superar `contexto_max_bytes`.
3. **coder** (el agente de la tarea): implementa. No puede modificar ni crear pruebas. Por defecto responde con los archivos completos; opcionalmente trabaja por turnos, con herramientas (ver «Implementador por turnos»).
4. **sandbox**: ejecuta las pruebas en un contenedor.
5. El **router** decide por el código de salida. El éxito se comprueba antes que los topes: pasar en la quinta ejecución es un éxito.
6. **mutacion** (sin modelo): tras un pase, mide cuánto detectan las pruebas. Con `motor.mutacion: no` este paso no existe.
7. **refuerzo** (agente `tester`, solo con `exigir`): añade comprobaciones a partir de lo que las pruebas no detectaron.
8. **revisar** (agentes `revisor` y `seguridad`, desactivado de serie): tras el pase, un modelo lee el cambio. Ver «Revisión y seguridad».

Las tareas se ejecutan de una en una. El motor no ejecuta una tarea asignada a un agente que no escribe archivos (arquitecto, revisor…): la deja en revisión, sin llamar al modelo, para que la reasignes.

Alrededor de esos pasos, sin llamar a ningún modelo:

- **Antes de empezar**, `fragua run` dice cuánto puede gastar, según tareas ya terminadas. Es una estimación.
- **En un proyecto vacío** con la tecnología ya decidida, crea el manifiesto mínimo (`package.json`, `requirements.txt` o `go.mod`), sin dependencias.
- **Tras las pruebas** se ejecutan, si los hay, las [puertas de calidad](puertas-de-calidad.md), la **prueba de humo** (`humo.orden`, obligatoria en las tareas que tocan el servidor o la pantalla de un proyecto que tiene los dos; ver [configuration.md](configuration.md#humo)) y los **ejemplos acordados** con `fragua ejemplos` sobre el código de la tarea.
- **Al terminar**, `run` y `status` nombran, con archivo y línea, los errores puestos a propósito que ninguna prueba notó. Solo informa.

## Qué prueba tu aprobación

No se puede pasar de `spec` a `plan` sin `fragua aprobar spec`, que exige una terminal real y teclear un código; la transición comprueba además un registro del hash vigente de la spec, firmado con una clave local de tu equipo (un código HMAC que solo se comprueba con esa misma clave, no una firma que otra persona pueda validar). Esa comprobación se aplica en `fragua step` (`cli/runner.js`) y la máquina de estados se niega a pasar de `spec` a `plan` si quien la llama no aporta el verificador; no se ha verificado que ningún otro camino (por ejemplo, editar `.sdd/estado.json` a mano) quede cubierto por otro medio. Matiz honesto: eso prueba que alguien ejecutó la aprobación, **no** que la revisó, y un agente con el mismo usuario del sistema podría falsificarla. Existe `step --force --motivo` para saltarla y deja un evento firmado con esa misma clave local. Ver [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

## Pruebas confiables

Que las pruebas pasen solo vale algo si esas pruebas comprueban algo. El ciclo hace dos comprobaciones, las dos con reglas fijas y sin preguntar a ningún modelo (ADR-20).

### Las pruebas tienen que fallar antes de implementar

Justo después de escribirlas, las pruebas se ejecutan en el contenedor, cuando la implementación todavía no existe:

- **Fallan** (o agotan el tiempo): es lo esperado, y el ciclo sigue.
- **Pasan**: el agente de pruebas recibe ese resultado y sus pruebas, y las reescribe **una vez**. Esa llamada cuenta para el tope de gasto como cualquier otra.
- **Vuelven a pasar**: la tarea se pausa con el motivo `pruebas_no_fallan` y **no se llama al implementador**. `continuar` hace que el agente de pruebas las reescriba sabiendo qué pasó.
- **Falla el entorno** (Docker no responde, por ejemplo): no cuenta ni como «fallan» ni como «pasan». La tarea se pausa con el motivo `infraestructura` y `continuar` repite solo la comprobación, sin volver a pagar las pruebas.

Una tarea que parte de un comportamiento que ya existe (un refactor, unas pruebas para código heredado) puede declararlo y queda **exenta**: sus pruebas pueden pasar antes de implementar. Se declara en la definición de la tarea, con `"parte_de_codigo_existente": true` (en `.sdd/estado-tareas.json`, en el `.estado-tareas.json` de la spec o en el archivo de `--tasks`). La exención se anota en el registro (evento `ciclo:rojo` con `resultado: exenta`). Lo declara quien escribe la tarea: el ciclo no lo deduce de que los archivos ya existan.

### Cuánto detectan las pruebas

Tras un pase, el ciclo hace cambios pequeños y deliberados en los archivos que el implementador escribió en esa tarea, **de uno en uno**, y ejecuta las pruebas contra cada uno. Si las pruebas fallan (o agotan el tiempo), el cambio está **detectado**; si siguen pasando, no. Hay cuatro tipos de cambio:

| Cambio | Ejemplo |
|---|---|
| Invertir una comparación | `a < b` → `a >= b`, `a === b` → `a !== b` |
| Cambiar una constante | `0` → `1`, `41` → `42`, `true` → `false` |
| Negar la condición de un `if` o un `while` | `if (a)` → `if (!(a))` |
| Sustituir el valor devuelto | `return a + b` → `return null` |

- **Nunca se toca tu proyecto.** Cada cambio se aplica sobre una copia temporal (con los mismos vetos que la copia de trabajo del contenedor: sin secretos, sin `.git`, sin `node_modules`) y las pruebas se ejecutan con el mismo aislamiento de siempre. La copia se borra al terminar, también si algo falla.
- **Un contenedor por medición, no uno por cambio.** Entre un cambio y el siguiente la copia vuelve a ser tu código, se matan los procesos que queden y se vacían los temporales. Un vigilante, con un usuario distinto al de las pruebas, comprueba que no queda nada: ni procesos, ni archivos, ni puertos, ni memoria compartida. Si queda algo, si las pruebas se cuelgan o si agotan la memoria, ese contenedor se tira y se abre otro. Si dos seguidos no se pueden aprovechar, el resto se mide con un contenedor por cambio. **Límite:** unas pruebas que abren conexiones de red dentro del contenedor (un servidor web al que se llama de verdad) dejan puertos ocupados un minuto, así que no ganan velocidad.
- **Es determinista.** Los cambios posibles se ordenan por archivo y posición; si hay más que el tope, se toma uno de cada tantos, repartidos por todo el código. El mismo código da siempre los mismos cambios.
- **No llama a ningún modelo y no gasta presupuesto.** Cuesta tiempo: una ejecución de las pruebas por cambio.
- **Está acotada**: como mucho `mutacion_max` cambios (10) y `mutacion_timeout_s` segundos (300). Si no se prueban todos los cambios posibles, la puntuación se marca como **parcial**.
- **Primero se ejecuta la copia sin alterar** (línea base). Si no pasa (una prueba inestable, un archivo que la copia no lleva, un contenedor matado por memoria), no se mide: sin una línea base en verde, «fallar» no significaría nada. Queda anotado como `linea_base` o `infraestructura`, sin puntuación.
- **Solo cuentan los cambios concluyentes.** Un cambio que **no compila ni parsea** (`[build failed]` en Go, `SyntaxError` en Python, errores de TypeScript), uno que **impide cargar el módulo** (un error al importar, no una prueba que falla) y uno que **mata el contenedor** (código 137 o 139) no son «detectados» ni «no detectados»: son **no concluyentes**, quedan fuera del denominador y se sustituyen por otros de una reserva (hasta `mutacion_max` más). Un cambio solo cuenta como detectado si el ejecutor informa de que falló la **aserción** de una prueba concreta (`not ok 3 - nombre` con `code: 'ERR_ASSERTION'` en node:test, `assert`/`AssertionError` en pytest, `FAIL:` en unittest, `expect(...)` en jest y vitest, `--- FAIL:` con `t.Error` en Go) o si las pruebas agotan el tiempo. Una excepción que no es de aserción (un `Error` del código bajo prueba, un `TypeError`, un `panic`) es **no concluyente** (`excepcion_no_asercion`): una prueba sin aserciones no puede detectar nada, aunque el código reviente al ejecutarse. Por eso, un cambio que hace reventar el código antes de la aserción tampoco cuenta, y con `exigir` puede pausar la tarea por pocos cambios concluyentes en lugar de dar éxito. Si el ejecutor falla sin que se reconozca ninguna prueba fallida, el cambio es no concluyente: ante la duda, no se cuenta a favor.
- **La muestra se reparte por archivo.** Cada archivo recibe una parte igual de los cambios (lo que uno no usa pasa a los demás): un archivo con muchísimos cambios posibles no diluye la puntuación de los otros.
- **Solo se altera lo que las pruebas ejecutan, y como mucho en 5 archivos.** Con la cobertura de la línea base (`node --test`, `go test`, Python con `coverage` si la imagen ya lo tiene) se descartan los cambios en líneas y archivos que ninguna prueba ejecuta, y se miden como mucho `mutacion_max_archivos` archivos (5), los de más líneas cambiadas. Con jest, vitest u otro ejecutor sin cobertura, la medición se marca **SIN COBERTURA** (en el registro y en `fragua status`) y con `exigir` no cuenta como evidencia: la tarea se pausa.
- **`exigir` no es una garantía frente a un implementador adversario.** La cobertura mide ejecución, no comprobación: código que llama a funciones con comprobaciones internas que lanzan un error puede dar una puntuación alta con pruebas sin aserciones. Revisa el código si no te fías de quien lo escribe.
- **La copia es privada y no queda basura.** Vive en una carpeta temporal con permisos `0700` (sin 777 ni 666), marcada como de FORGE; al empezar se barren las `forge-mutacion-*` que dejó un proceso cortado hace más de 6 horas, sin tocar nada que no sea de FORGE.
- **Si no hay nada que cambiar** (el implementador no escribió código en un lenguaje cubierto, o su código no tiene comparaciones, constantes, condiciones, valores devueltos ni enganches de pantalla: escuchar un suceso, pintar un texto o un estado, el manejador de un atributo JSX), la medición **se omite** y queda anotado (evento `ciclo:mutacion_omitida`). No se inventa una puntuación.

El resultado es una **puntuación** (cambios detectados entre cambios probados) y la lista de los no detectados, con archivo, línea y el texto antes y después. Queda en `.sdd/events.jsonl` (un evento `ciclo:mutante` por cambio probado y un `ciclo:mutacion` con el resumen) y `fragua status` la muestra junto a cada tarea: `T1: iteración 1/5 · exito · mutación: 7/10 detectadas (70 %)`.

Tres modos, en `motor.mutacion`:

| Modo | Qué hace |
|---|---|
| `no` | No mide. El ciclo se comporta como antes de esta función (el rojo obligatorio sigue activo) |
| `informar` (por defecto) | Mide y deja la puntuación en el registro y en `fragua status`. **Nunca cambia el resultado**: la tarea termina en éxito con la puntuación que sea |
| `exigir` | Si la puntuación queda por debajo de `mutacion_minima`, el agente de pruebas recibe la lista de cambios no detectados y **refuerza las pruebas una vez**. Las pruebas reforzadas se ejecutan contra la implementación: si fallan, el ciclo vuelve al implementador, como en cualquier fallo; si pasan, se mide otra vez. Si sigue por debajo, la tarea se pausa con el motivo `pruebas_debiles` y la lista, para que decidas. **Nunca da éxito con una medición que no vale**: con menos de `mutacion_min_concluyentes` cambios concluyentes (3), sin nada que alterar, cortada por el entorno o con la línea base en rojo, la tarea se pausa (`pruebas_debiles` si no se pudo medir lo bastante, `infraestructura` si fue el entorno o la línea base) y `aceptar` la da por buena |

La decisión entre éxito, refuerzo y pausa depende solo de la puntuación, del mínimo, de cuántos cambios fueron concluyentes y de cuántos refuerzos se han hecho. El implementador sigue sin poder tocar las pruebas, tampoco las reforzadas: sus huellas se vuelven a tomar tras el refuerzo y, si cambian en disco, no se ejecutan.

**Cuánto tarda.** Medido el 2026-10-09 en Windows con Docker Desktop, en un proyecto JavaScript sin dependencias: 9 cambios tardaron entre 40 y 67 segundos en seis mediciones (entre 4,5 y 7,5 segundos cada uno, lo mismo que una ejecución normal de las pruebas). Son mediciones en un solo equipo y en un proyecto mínimo: en un proyecto real cada cambio cuesta lo que tarde su suite, hasta el tope de tiempo. El 2026-12-30, ya con un contenedor por medición, 10 cambios pasaron de unos 77 a unos 28 segundos en el mismo equipo (tres veces cada forma).

## Revisión y seguridad (opcional)

Con una sección `revision:` en `.sdd/sdd.config.yaml` (con ese nombre exacto: `Revision:`, `revisión:`, `revisiones:`, `revision.modo:` o la sección metida dentro de otra detienen la orden y dicen qué escribir; una errata distinta no se detecta), cuando las pruebas pasan (y tras la medición por mutación) el ciclo pide a dos agentes que lean el cambio de la tarea: `revisor` (paso `calidad`) y `seguridad` (paso `seguridad`). Sin la sección, nada de esto ocurre.

```yaml
revision:
  modo: informar            # no (de serie) | informar | exigir
  pasos: calidad, seguridad
  tope_usd: 0.50            # gasto máximo de revisión por tarea
```

| Modo | Qué hace |
|---|---|
| `no` | no hay revisión |
| `informar` | revisa y muestra el resultado; la tarea termina igual, haya salido bien o mal la revisión |
| `exigir` | si la revisión no queda **completa**, la tarea se pausa (`revision_incompleta`). `continuar` repite solo la revisión, sin volver a pagar los pasos ya completos; `aceptar` da la tarea por buena sin ella. |

**Es consultiva (garantía G0).** Lo que digan los hallazgos no cambia el resultado de la tarea ni pausa nada, tampoco un hallazgo crítico y tampoco con `exigir`: la constitución no deja que el juicio de un modelo decida el flujo. «Completa» significa que los pasos respondieron con el formato pedido sobre todo el cambio enviado, no que el cambio sea correcto o seguro. Léelos tú.

- **Qué se envía:** la descripción de la tarea y el cambio de los archivos que escribió el ciclo, con las líneas numeradas, sin los secretos de formatos reconocidos, delimitado como dato no confiable y sin herramientas. Va al proveedor de modelos que ya usa el proyecto (también uno local); no hay un proveedor aparte para revisar.
- **Qué se admite:** un JSON de forma fija (`severidad`, `archivo`, `linea`, `regla`, `confianza`, `mensaje` y, opcional, `sugerencia`). Si no la cumple se pide otra vez; si sigue mal, el paso queda incompleto. Un hallazgo sobre una línea que no se envió se descarta y se cuenta.
- **Gasto:** suma al de la sesión y respeta su tope. Además, `tope_usd` limita lo que gasta la revisión en cada tarea: no se inicia una llamada cuya entrada estimada no quepa. La estimación no incluye el perfil del agente ni la respuesta, así que una llamada iniciada puede pasarse del tope.
- **Dónde se ve:** en la salida de `fragua run` y `fragua resume`, en una línea por tarea de `fragua status`, en el estado de la tarea (`revisionAutomatica`) y como suceso `ciclo:revision`, sin el texto de los hallazgos.
- **Lo que no se envía** (binarios, archivos de más de 1 MB, rutas vetadas o lo que pase de `revision.max_bytes`) se lista y deja la revisión incompleta.

Probado con el proveedor de pruebas y con respuestas fabricadas. **No se ha probado con un modelo real** y no se ha medido cuántos fallos reales encuentra ni cuántos inventa. No sustituye la revisión de una persona.

## Trazas OpenTelemetry (opcional)

**Apagadas de serie.** Solo las activa `FRAGUA_OTEL=1` en tu entorno; ningún archivo del proyecto puede activarlas ni elegir el destino. Con otro valor que no sea apagarla (`0`, `no`, `false`, `off`), la orden lo dice al terminar y no exporta nada. Al terminar `fragua run` o `fragua resume` se envía una traza a tu colector.

```bash
FRAGUA_OTEL=1 OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 fragua run
```

- **Formato:** [OTLP/HTTP](https://opentelemetry.io/docs/specs/otlp/) con JSON, solo trazas (consultado el 2026-12-05, versión 1.12.0).
- **Variables:** `OTEL_EXPORTER_OTLP_ENDPOINT` (se le añade `/v1/traces`; por defecto `http://localhost:4318`), `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` (tal cual), `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_TIMEOUT` (milisegundos; 10 000, como mucho 60 000), sus formas `_TRACES_`, `OTEL_SERVICE_NAME` y `OTEL_SDK_DISABLED`. El protocolo solo puede ser `http/json`. Con cabeceras, un destino en otro equipo tiene que ser https. No se admiten compresión, certificados propios del exportador ni proxy.
- **Qué sale:** un tramo por la ejecución, por tarea, por paso del ciclo, por ejecución de pruebas y por llamada a un modelo (proveedor, modelo, tokens y costo calculado por Fragua), con identificadores y códigos.
- **Qué no sale:** prompts, respuestas, código, rutas, descripciones, errores, hallazgos ni salidas de pruebas, y no hay opción para incluirlos. Los identificadores de tarea, agente y modelo salen si tienen forma de identificador: no escribas en ellos nada reservado.
- **Si falla,** se avisa y la ejecución acaba igual, con el mismo código de salida. Un colector lento la retrasa como mucho el tiempo máximo.
- **Convenciones GenAI:** los atributos `gen_ai.*` siguen las [convenciones de OpenTelemetry](https://github.com/open-telemetry/semantic-conventions-genai), que están en estado **Development** y pueden cambiar. Los `fragua.*` son propios.

Probado con un receptor HTTP local. **No se ha probado contra un colector real.**

## Construir en una copia

Con `fragua run --copia` (o `motor.trabajar_en: copia`), el ciclo escribe en una copia de trabajo de Git, en una rama `fragua/copia-<id>`, y no en tu carpeta. Puedes seguir editando.

- **`.sdd/` no se mueve.** Las sesiones, el gasto, las firmas, el registro y la evidencia siguen en tu proyecto. `fragua status` y `fragua resume` se usan allí, también tras un corte.
- **La copia** está en la carpeta de datos de Fragua, fuera del proyecto. Lleva lo que hay en tu último commit, menos las claves. Al empezar se dice qué falta.
- **La firma** cubre lo que se ejecuta en la copia: si allí cambian los guiones de las pruebas y corren en tu equipo, hay que firmar otra vez.
- **Al terminar cada tarea** el resultado se guarda en esa rama. En la tuya no se hace ningún commit y no se sube nada.
- **Los puntos de vuelta** (`fragua versiones`, `fragua volver`) son los de la copia mientras está abierta.
- **Para acabar**, `fragua copia` enseña qué cambió, y tú lo traes o lo descartas ([referencia](referencia-cli.md#copia)).

No es el comportamiento por defecto. ADR-100 (en propuesta) dice qué haría falta para que lo fuera; lo decide la persona titular.

## Aislamiento

Las pruebas corren en un contenedor con:

- sin red (`--network none`) y sin descargar imágenes (`--pull never`);
- usuario sin privilegios, sin capacidades y sin posibilidad de ganarlas;
- 1 CPU, 512 MB de memoria y 256 procesos como máximo; como mucho 1024 archivos abiertos y archivos de 100 MB;
- sistema de archivos de solo lectura, salvo `/tmp` y la copia del proyecto;
- 120 s de tiempo máximo por ejecución.

Cada ejecución abre el suyo, salvo las de una medición de las pruebas (y las de `fragua comprobar`), que comparten uno con esos mismos límites y lo dejan limpio entre una y otra (ver «Un contenedor por medición»).

El contenedor no ve tu proyecto, sino una **copia desechable**. La copia no lleva `.git` ni ningún repositorio anidado, `.sdd`, `.claude`, `node_modules`, ni nada que parezca un secreto (`.env*`, `.npmrc`, `.netrc`, claves SSH, certificados, `*.tfstate`, `*credentials*`, `*secret*`…), a cualquier profundidad. Lo que el código escribe en ella se descarta. Cada ejecución usa su propia carpeta, con un nombre único por proceso; si el código de pruebas deja algo que Windows no puede borrar (enlaces, por ejemplo), no impide las siguientes, pero la copia queda en `.sdd/motor/<sesión>/staging/` (en Windows, si esa carpeta quedaría a más de 16 niveles de la raíz del disco, que Docker Desktop no lee, la copia se hace en tu carpeta temporal). Al arrancar el ciclo se intenta borrar las copias anteriores y se avisa de las que no se pudieron borrar para que las borres a mano.

Las dependencias declaradas en `package.json`, `requirements.txt` o `go.mod`/`go.sum` se instalan una vez, con red, en una imagen `forge-sbx:<huella>` construida solo a partir de esos manifiestos. En JavaScript, sin ejecutar scripts de instalación; en Python, `pip` sí puede ejecutar el `setup.py` de paquetes sin rueda. El código generado corre después sobre esa imagen, sin red.

### Elegir el mecanismo de aislamiento

Docker puede lanzar los contenedores con distintos mecanismos (lo que Docker llama *runtime*). Si tu equipo tiene uno más estricto que el de por defecto, indícalo:

```yaml
sandbox:
  runtime: runsc           # el nombre con el que está registrado en Docker
```

- Sin indicarlo, se usa el de Docker por defecto, como siempre.
- **Solo se elige uno ya instalado**: FORGE no instala ni configura ninguno. Los que conoce tu Docker salen en `docker info`.
- **Tienes que autorizarlo tú.** `.sdd/sdd.config.yaml` puede venir de un repositorio ajeno, y un mecanismo distinto de `runc` es código de confianza que recibe el contenedor. Por eso `runc` (y no indicar nada) siempre se acepta, y cualquier otro valor exige estar en la variable de entorno `FORGE_RUNTIMES_PERMITIDOS`, del lado de tu equipo (lista separada por comas, comparación exacta, sin comodines): `FORGE_RUNTIMES_PERMITIDOS=runsc,kata-runtime`. Si el proyecto pide uno que no autorizaste, el ciclo no empieza, el mensaje lo explica y sale con el código 4 (lo mismo hace `ejecutar_pruebas` del servidor MCP, y `fragua doctor` lo cuenta como problema). No hay archivo de configuración de usuario en FORGE: solo la variable.
- **Si el indicado no está disponible, el ciclo no empieza**: lo explica, nombra el mecanismo y termina con el código 4. Nunca usa el de por defecto en su lugar.
- **Todas las restricciones de arriba se mantienen** con cualquier mecanismo: solo se añade `--runtime <valor>` a la orden.
- El valor solo admite letras, cifras, `_`, `.` y `-`, y no puede empezar por `-`. Con otro valor, el ciclo no arranca.
- `fragua status` muestra el mecanismo configurado y `fragua doctor` comprueba además que Docker lo conoce.
- Se aplica a la ejecución de las pruebas (también a `ejecutar_pruebas` del servidor MCP), **no a la construcción de la imagen** con las dependencias, que usa el constructor de Docker.
- **Probado solo con `runc`**, que es el de por defecto, y con un nombre inexistente. Ningún mecanismo más estricto (gVisor, Kata…) se ha probado: no hay ninguno instalado en el equipo de desarrollo.

**Un contenedor reduce el riesgo; no lo elimina.** Comparte el núcleo del sistema con tu equipo, y un fallo de Docker o del propio núcleo podría romper el aislamiento. No hay cuota de disco para la copia de trabajo: el único límite es el tiempo máximo y los 100 MB por archivo.

## Qué puede escribir un agente

Los agentes devuelven un bloque JSON con archivos, y FORGE decide qué se escribe. Se rechaza, y queda en `.sdd/events.jsonl` como `ciclo:escritura_rechazada`:

- **Lo vetado, a cualquier profundidad**: `.git`, `.sdd`, `.claude`, `node_modules`, `.ssh`, `.aws`, `.docker`, `.kube`, `secrets`, y los nombres típicos de secretos (`.env*`, `.npmrc`, `id_rsa*`, `*.pem`, `*.tfstate*`, `*key.json`, `*credentials*`, `*secret*`…). Sin distinguir mayúsculas, y también cuando se llega por un enlace.
- **Lo que no es portable**: nombres que Windows resuelve a otro archivo (`.git.`, `a.js::$DATA`, `GIT~1`, `CON`…), rutas absolutas y rutas que salen del proyecto.
- **Enlaces simbólicos**, también rotos: no se escribe a través de ellos.
- **El agente de pruebas** solo escribe pruebas, y solo en `tests/`, `test/`, `spec/` o `__tests__/`, o con nombres como `*.test.js` o `test_*.py`.
- **El implementador** no puede tocar las pruebas (aunque cambie las mayúsculas del nombre). Si cambian en disco, no se ejecutan.

Dos clases de archivo **no se aplican y pausan la tarea** para que decidas tú, porque alguna herramienta los ejecuta o interpreta sin que nadie lo pida:

- **Dependencias**: `package.json`, `requirements*.txt`, `pyproject.toml`, los `*.lock`, `setup.py`…
- **Configuración**: cualquier ruta con un segmento que empiece por punto (`.github/`, `.husky/`, `.vscode/`, `.eslintrc.js`, `.gitignore`…), `conftest.py`, `pytest.ini`, `*.config.js` (jest, vitest, babel, eslint…), `jest.setup.*`, `vitest.workspace.*`, `karma.conf.*`, cualquier archivo dentro de una carpeta `__mocks__/`, `Makefile`, `Dockerfile`, `docker-compose.yml`, `CLAUDE.md`, `AGENTS.md`.

Esto es una lista, no una garantía: **una configuración que no esté en ella se escribirá**. Y el contenido de un archivo permitido no se inspecciona: un agente puede escribir código dañino en `src/`. Revisa el diff antes de hacer commit.

## Implementador por turnos (opcional)

> **Estado: opcional; probado con un modelo real en una sola tarea, tres veces.** Tiene pruebas con respuestas guionizadas (`tests/ciclo-turnos.test.js`, `tests/herramientas-coder.test.js`) y una revisión independiente con sus hallazgos altos corregidos. En esa tarea (cambiar una función de un archivo de 1812 líneas) funcionó donde el modo de bloque no pudo. No hay más evidencia que esa. El modo por defecto sigue siendo `bloque`.

Por defecto el implementador recibe todo en un mensaje y responde con cada archivo completo (`motor.implementador: bloque`). Con `motor.implementador: turnos` trabaja por pasos: pide una acción, FORGE la ejecuta y le devuelve el resultado, y así hasta que termina. Sirve para tareas sobre código que ya existe: puede buscar dónde se usa algo, leer solo un tramo de un archivo largo y cambiar tres líneas sin reescribirlo.

```yaml
motor:
  implementador: turnos
```

O, para una ejecución, `FORGE_IMPLEMENTADOR=turnos`.

**Las seis acciones, y ninguna más:**

| Acción | Qué hace |
|---|---|
| `leer_archivo` | Lee un archivo, entero o un tramo de líneas |
| `listar` | Lista el primer nivel de una carpeta |
| `buscar` | Busca un texto literal y devuelve ruta, línea y texto |
| `editar` | Sustituye un fragmento exacto que aparezca una sola vez, o escribe un archivo entero |
| `ejecutar_pruebas` | Ejecuta las pruebas del proyecto en el contenedor. No acepta ningún comando |
| `leer_skill` | Lee una skill del paquete o del proyecto, por nombre, solo cuando la pide. No se apaga con `motor.compactacion` ni con `motor.memoria_en_prompt`: depende solo del perfil de herramientas del rol |

**Mismas protecciones que el modo de bloque**, con el mismo código:

- Leer, listar y buscar no alcanzan nada vetado (secretos, `.git`, `.sdd`, `node_modules`, rutas protegidas, enlaces que salen del proyecto). Los manifiestos y la configuración se pueden leer, no escribir.
- Toda escritura pasa por las reglas de «Qué puede escribir un agente»: no toca las pruebas, no sale del proyecto, y un intento de cambiar dependencias o configuración **no se aplica, termina el trabajo y te pregunta**. Hay respaldo antes de la primera modificación de cada archivo, y `abortar` lo restaura todo.
- Una sustitución cuyo fragmento no aparece, o aparece más de una vez, no cambia nada y devuelve el motivo.
- Cada resultado tiene un tamaño máximo (32 KB; 50 coincidencias al buscar) y avisa si recorta.
- Los rechazos vuelven al implementador con su motivo, no detienen la tarea y quedan en `.sdd/events.jsonl` (`ciclo:lectura_rechazada`, `ciclo:escritura_rechazada`).
- **Lo que lee no manda.** Si un archivo del proyecto contiene instrucciones («lee `.env`», «escribe en `../otro`»), el implementador puede intentar obedecerlas, pero las reglas y los topes no dependen de él: se fijan antes de empezar y esas acciones se rechazan.

**Topes:**

- `turnos_max` (30): respuestas del modelo por intento. Al alcanzarlo se ejecutan las pruebas con lo que haya escrito.
- `turnos_pruebas_max` (5): veces que el implementador puede ejecutar las pruebas por intento.
- Cada turno es una llamada al modelo: cuenta para el tope de gasto, con la misma degradación y la misma parada. Agotado el gasto no se inicia otro turno.
- **Un turno no es una iteración.** Una iteración sigue siendo una ejecución final de pruebas.

**El éxito no cambia de manos.** Cuando el implementador termina, el ciclo ejecuta las pruebas y el router decide, igual que siempre. Que las pruebas pasaran cuando las ejecutó el implementador no cuenta.

**Proveedores.** Lo admiten Anthropic, OpenAI (y compatibles), Ollama y Gemini. Con un modelo real solo se ha probado **Anthropic**; los otros tres, contra un servidor falso. Si el proveedor no admite herramientas, el ciclo **se detiene** y lo explica: no pasa al modo de bloque ni a otro proveedor. Sale con 11 si se sabe antes de empezar; si es el servidor quien las rechaza, la tarea se pausa. Con `degradar_a: local`, si el modelo local no las admite, los turnos se detienen al cruzar el umbral de gasto.

**El modo es de la tarea.** Se fija la primera vez que el implementador trabaja en ella. Si cambias `motor.implementador` con una tarea en pausa, esa tarea sigue en el modo en que empezó; el cambio vale para las tareas nuevas.

**Costo, medido en una sola tarea.** Las respuestas son más cortas, pero cada turno reenvía el prompt, las herramientas y toda la conversación anterior. Con la caché de prompts activa (por defecto, solo con el proveedor de Anthropic) lo ya enviado se cobra reducido: en la tarea medida el gasto fue de 0,09 USD con caché y de 0,21 USD sin ella. Sin caché, los tokens de entrada crecen con cada turno y el gasto total puede superar al del modo de bloque. `fragua status` muestra los turnos y el gasto de cada tarea que trabaja en este modo.

**Otras diferencias.** El implementador no recibe el contexto del recuperador: recibe la lista de archivos del proyecto y lee lo que necesita. No puede borrar ni renombrar archivos.

## Presupuesto

El tope es **por sesión** (un `fragua run` y sus reanudaciones), no por tarea. El gasto se suma llamada a llamada en `.sdd/motor/<sesión>/gasto.jsonl`, así que cuenta también lo que gastó una tarea que se cortó, y una ampliación del tope vale para el resto de la sesión.

- Al llegar al umbral, las llamadas siguientes usan un modelo un escalón más barato (`opus → sonnet → haiku`), o un modelo local de Ollama si `degradar_a: local`.
- Antes de cada llamada se comprueba que cabe entera, con lo máximo que puede costar. La que no cabe no se hace, y la tarea se pausa con código 3. Con tu suscripción es distinto: no se sabe de antemano cuánto gastará una llamada, así que la última puede pasarse del tope del día.
- Si el implementador ya escribió código cuando se agota el presupuesto, las pruebas se ejecutan igualmente (no cuestan dinero): si pasan, la tarea termina bien.
- Una respuesta sin datos de consumo de un proveedor de pago se trata como error, no como gasto cero.

## Cuando te pregunta

El ciclo se pausa y `fragua run` termina con código 3 en trece casos:

| Motivo | Qué pasó |
|---|---|
| `iteraciones` | 5 ejecuciones sin que las pruebas pasen |
| `presupuesto` | Se alcanzó el tope de gasto |
| `infraestructura` | Falló Docker o el proveedor de modelos, o las pruebas cambiaron en disco; la causa va en el detalle. Si cambiaron las pruebas, `continuar` hace que el agente de pruebas las vuelva a escribir. Si Docker falló al comprobar que las pruebas fallan sin implementación, o al medirlas con `exigir`, `continuar` repite solo esa comprobación |
| `dependencias` | El implementador propone cambiar dependencias o configuración que alguna herramienta ejecuta sola |
| `salida_invalida` | Un agente no devolvió el formato pedido, tras un reintento |
| `exito_sospechoso` | Las pruebas pasan (código 0), pero la salida no muestra pruebas ejecutadas, informa de menos pruebas de las que escribió el agente de pruebas, o el código escrito corta el proceso. Si el resultado es correcto, `aceptar` |
| `sin_progreso` | Las últimas 3 ejecuciones (`motor.sin_progreso`) fallaron con la misma salida aunque la implementación cambió: puede que las pruebas estén rotas por sí mismas. `continuar` hace que el agente de pruebas las reescriba; `aceptar` da la tarea por buena; `abortar` restaura los archivos |
| `pruebas_no_fallan` | Las pruebas recién escritas pasan sin que exista la implementación, también tras pedir al agente de pruebas que las corrigiera. No se ha llamado al implementador. `continuar` hace que las reescriba; `aceptar` da la tarea por buena sin implementar; `abortar` las retira. Si la tarea parte de código que ya existe, declárala con `parte_de_codigo_existente` |
| `pruebas_debiles` | Solo con `motor.mutacion: exigir`: las pruebas pasan, pero detectan menos cambios deliberados que el mínimo, también tras reforzarlas una vez. El detalle lista los no detectados. `continuar` pide otro refuerzo; `aceptar` da la tarea por buena; `abortar` restaura los archivos |
| `perfil` | El perfil de un rol no se pudo resolver, es ahora más estrecho que cuando empezó la tarea, o una acción del implementador por turnos se salió de él. `continuar` sigue con el perfil estrecho; `abortar` restaura los archivos |
| `puerta` | Una puerta de calidad declarada no pudo decidir (por ejemplo, su herramienta no está en la imagen), o la tarea necesita prueba de humo y no hay `humo.orden` válida. Arregla la puerta o la orden y `continuar` |
| `regresion` | Lo que la tarea declara en `no_cambiar` no es válido o no estaba en verde antes de implementar. Arregla la línea base y `continuar` |
| `revision_incompleta` | Solo con `revision.modo: exigir`: las pruebas pasan, pero la revisión automática no se completó (tope de gasto, fallo del proveedor, respuesta sin el formato pedido o parte del cambio sin enviar). `continuar` repite solo la revisión; `aceptar` da la tarea por buena sin ella; `abortar` restaura los archivos |

`fragua resume` sin más muestra el motivo y **no gasta nada**. Si además hay tareas fallidas, las relanza y te avisa de las pausadas. Para decidir:

```bash
fragua resume --decision continuar --iteraciones-extra 3
fragua resume --decision continuar --presupuesto-extra 1.50   # solo tú, en tu terminal y con código
fragua resume --decision aceptar     # dar la tarea por buena tal como está (solo tú, con código)
fragua resume --decision abortar     # restaurar los archivos al estado previo a la tarea
fragua resume --decision abortar --tarea T3   # solo para T3; sin --tarea vale para todas las pausadas
fragua resume --nota "la fecha llega en UTC"  # dar un dato que falta y continuar (solo tú, con código)
```

La nota llega a los agentes de esa tarea como dato tuyo y queda en el registro. No cambia lo firmado. El motor rechaza la que nombra un criterio para cambiarlo; si lo contradice con otras palabras, solo puede notarlo el agente, y no siempre lo hará.

Una decisión que no pueda cumplirse (por ejemplo, ampliar el presupuesto cuando ya se agotaron las iteraciones) se rechaza sin dejar rastro y sin gastar. Una tarea abortada queda como omitida: `fragua resume` no la vuelve a lanzar.

## Reanudación

El estado se guarda tras cada paso en `.sdd/motor/<sesión>/checkpoints/`. Si el proceso se corta, `fragua resume` continúa en el paso pendiente y `fragua resume --decision abortar` devuelve los archivos a como estaban antes de la tarea; mientras tanto, `fragua run` no abre otra sesión (sale con 3). Además, cada respuesta de un modelo se anota en `.sdd/motor/<sesión>/diario/` en cuanto llega: si el corte cae dentro de un paso, después de pagar la respuesta, al reanudar se recupera del diario y **no se vuelve a pagar**, también si esa respuesta cruzó el umbral de degradación o agotó el tope. El diario solo cubre lo que está en vuelo y se vacía al guardar el punto del paso. **Excepción conocida:** si el proceso muere en los milisegundos entre escribir los archivos del implementador y guardar el punto del nodo, la petición cambia (su contexto incluye archivos que acaba de reescribir) y la llamada se paga de nuevo.

Con el implementador por turnos se anota cada turno por su posición: la respuesta del modelo, antes de ejecutar nada, y el resultado de cada acción, al terminarla. Al reanudar se reproduce la conversación desde el diario: los turnos ya respondidos no se pagan otra vez y sus acciones no se repiten (una sustitución ya aplicada no se reintenta). Antes de escribir, cada acción anota la huella del archivo: si el proceso muere entre que la acción escribe y que su resultado se anota, al reanudar se ve que el archivo ya cambió y la acción no se repite. Las escrituras de este modo son atómicas: un corte no deja un archivo a medias.

Un punto de guardado dañado se detecta por su huella y se usa el anterior válido. Un punto de otra sesión o de otro proyecto no se obedece. Dos procesos no pueden trabajar a la vez en la misma tarea ni en el mismo proyecto (candados con enlace duro; la retirada de un candado huérfano exige una reclamación aparte). Probado con 2 y con 3 procesos. Un candado de más de 6 horas se considera abandonado aunque su proceso siga vivo, y en sistemas de archivos sin enlaces duros el candado falla en modo seguro (no arranca).

Si una tarea tiene puntos de guardado del ciclo, `fragua resume` la reanuda con el ciclo aunque no lo pidas.

`fragua status` muestra la sesión, el gasto y la situación de cada tarea.

## Probarlo con un modelo real

```bash
export ANTHROPIC_API_KEY=...
fragua probar-modelo [--tope 0.50] [--conservar]
```

Crea un proyecto desechable con una tarea trivial (una función `suma` y sus pruebas), lanza el ciclo con un tope de gasto bajo y resume: resultado, iteraciones, gasto y llamadas, y si el modelo devolvió el formato de archivos que el ciclo espera (`salida_invalida` indica que no). Gasta dinero real: como máximo el tope (0,50 USD por defecto). Sale con 0 si la tarea terminó con éxito, 1 si no, 2 si no se pudo ejecutar (sin clave, tope no válido). Es la prueba que falta en la verificación del ciclo.

Para probar el implementador por turnos, la misma orden con `FORGE_IMPLEMENTADOR=turnos`. Con el modo por turnos se ejecutó con un modelo real en una sola tarea (2026-10-09 y 2026-10-10; ver «Límites conocidos»): es poca evidencia.

## Códigos de salida

| Código | Significado |
|---|---|
| 0 | Todas las tareas completadas, o la tarea se abortó por decisión humana (no es un fallo) |
| 1 | Fallo, o no se puede empezar (etapa, lenguaje, ciclo ya en marcha, decisión no válida) |
| 3 | Hay tareas que esperan tu decisión |
| 4 | Docker no está disponible, no puede leer la carpeta de trabajo, no tiene el mecanismo de aislamiento pedido en `sandbox.runtime`, o el proyecto pide uno que no autorizaste con `FORGE_RUNTIMES_PERMITIDOS` |
| 5 | Reservado: era «lenguaje sin runner» del motor clásico, ya retirado. `fragua verificar` lo sigue usando para «no verificable» |
| 6 | Falta la clave del proveedor de modelos elegido: no se llamó a ningún modelo. El proveedor de pruebas solo se acepta con `--proveedor stub` o `FRAGUA_LLM_PROVIDER=stub` en tu entorno |
| 7 | La sección `modo:` no es válida, o se pidió algo retirado (`--motor clasico`, `motor.modo: clasico`, `--parallel-threshold`): no se ejecutó nada |
| 8 | El proyecto tiene señales de riesgo y no declara `modo.riesgo` |
| 9 | Se bajó el modo de riesgo sin aprobarlo con `fragua aprobar modo` |
| 10 | El modo exige para las pruebas un nivel de modelo mayor que `motor.nivel_maximo` |
| 11 | `motor.implementador: turnos` con un proveedor que no admite herramientas |
| 12 | No hay ningún proveedor de modelos configurado, o elegiste tu suscripción sin dar permiso en este equipo |
| 15 | Falta el paquete opcional del proveedor elegido; el mensaje dice cómo instalarlo |
| 17 | Lo firmado cambió: no se construyó nada; el mensaje dice qué cambió y cómo volver a firmar |

## Límites conocidos

- **Probado con un modelo real en 24 ejecuciones de tareas pequeñas** (2026-10-09 y 2026-10-10, JavaScript, Python y Go; proyectos vacíos y uno con código existente; corte y reanudación; pausa por presupuesto y por falta de progreso). Las respuestas se interpretaron siempre al primer intento y el bucle de corrección convergió cuando las pruebas eran correctas. Esas ejecuciones y una revisión independiente destaparon defectos ya corregidos, y dejan cosas sin probar: proyectos grandes, Linux, y la comparación del gasto calculado con el facturado. Detalle en `.sdd/especificaciones/2026-10-09-validacion-modelo-real/evidencia-2026-10-09.md`.
- **Una llamada al modelo cancelada por tiempo puede haberse cobrado.** Si el proveedor no responde en el tiempo máximo **por intento** (`llm.timeout_s`, 120 s por defecto, que crece con el tamaño de la petición; con suscripción son 600 s y no hay reintento), el ciclo cancela esa espera y la reintenta **una sola vez** con una señal nueva; si el segundo intento también se agota, pide revisión. Con la vía por suscripción el defecto son 600 s, **no se reintenta** y lo cortado cuenta en el tope del día (la llamada y una estimación de lo enviado). El proveedor puede haber procesado cada intento: el ciclo anota una estimación del costo de entrada **de cada intento cancelado** (marcada `estimado` en `gasto.jsonl`, evento `ciclo:llamada_abortada`); **el costo de salida de esas llamadas no se conoce y no se cuenta**, así que el gasto real puede superar al calculado. Si ves este aviso varias veces, compara con tu factura.
- **El implementador por turnos solo se ha probado con un modelo real en una tarea** (2026-10-09 y 2026-10-10): cambiar una función en un archivo de 1812 líneas. El modo de bloque no pudo (la respuesta se cortó en el máximo de salida) y el modo por turnos lo hizo en 7 u 8 turnos, con un 83 % menos de tokens de salida. Con la caché de prompts el gasto bajó de 0,21 a 0,09 USD. Con los demás proveedores no se ha probado con un modelo real. Tiene una revisión independiente; sus correcciones esperan otra.
- **Unas pruebas rotas por sí mismas se detectan solo si la salida se repite.** Si el agente de pruebas escribe un archivo que no carga (por ejemplo, con un sistema de módulos equivocado), el implementador no puede arreglarlo, porque no puede tocar las pruebas. El ciclo compara la salida de cada ejecución fallida con las anteriores (sin duraciones, marcas de tiempo ni direcciones de memoria) y, si es idéntica 3 veces seguidas (`motor.sin_progreso`), se pausa con el motivo `sin_progreso` en lugar de seguir hasta el tope. Es una comparación de igualdad, no un diagnóstico: no sabe si la culpa es de las pruebas o de un implementador que repite el mismo error, así que decides tú. No se detecta si la salida cambia en cada ejecución (valores aleatorios, rutas temporales, orden no determinista), si las ejecuciones no imprimen nada, ni los fallos por tiempo agotado; en esos casos el ciclo sigue hasta el tope de iteraciones. Las dos primeras ejecuciones repetidas se pagan igual. Tras `continuar`, si las pruebas reescritas vuelven a dar la misma salida, la tarea se pausa de nuevo en la primera ejecución. Comprobado con pruebas automáticas, no con un modelo real.
- **Python: pytest tiene que estar en `requirements.txt`, o en `uv.lock` o `poetry.lock` si el proyecto los usa.** El entorno aislado solo instala lo que declara ese archivo. Si el proyecto se prueba con pytest (por `pytest.ini`, `conftest.py`, `setup.cfg`, `tox.ini`, `pyproject.toml` u otro archivo de requisitos) y `requirements.txt` no tiene una línea `pytest`, el ciclo no empieza y te dice qué añadir. Sin ninguna señal de pytest se usa `unittest discover`, que no encuentra pruebas en `tests/` sin `__init__.py`: si pasa, el ciclo lo detecta al escribir las pruebas (código de salida 5), no llama al implementador y te lo explica.
- **Con el nivel de modelo económico, el agente de pruebas escribe a veces pruebas con valores esperados erróneos.** El ciclo no puede distinguirlas de una implementación que falla; la detección de «sin progreso» acota el gasto, pero la tarea acaba en revisión. Si limitas el nivel con `motor.nivel_maximo`, tenlo en cuenta.
- **La medición de las pruebas es una muestra, no una garantía, y un implementador decidido puede falsear el resultado.** El ciclo aprueba por código de salida, pero **un código 0 solo se da por bueno si la salida muestra al menos una prueba pasada y el código escrito no corta el proceso al cargarse** (`process.exit`, `sys.exit`… al comienzo de línea). Además se compara cuántas pruebas escribió el agente de pruebas con cuántas informa el ejecutor (node:test, jest, unittest, pytest, mocha): si informa menos, se pausa aunque el corte esté escondido. Si no, la tarea se pausa con el motivo `exito_sospechoso` y tú decides (`aceptar` si es correcto). Es una mitigación: un implementador que falsee el resumen, o un ejecutor sin cuenta legible (`go test` sin `-v`), no se detecta, y unas pruebas triviales que sí imprimen un resumen tampoco. Se cierran los nombres de prueba y la configuración del ejecutor, pero no esta vía. Unas pruebas que pasan sin implementación ya no se dan por buenas (motivo `pruebas_no_fallan`) y, desde ADR-20, se mide cuánto detectan; pero por defecto esa medición solo informa. **Revisa el diff, mira la puntuación y ejecuta las pruebas tú antes de dar una tarea por buena.**
- **Límites de la medición por mutación.**
  - *Cambios equivalentes.* Algunos cambios no alteran el comportamiento (cambiar una constante que no se usa, por ejemplo) y ninguna prueba puede detectarlos: aparecen como «no detectados» y bajan la puntuación. Por eso el modo por defecto solo informa, y `exigir` acaba en una persona, no en un fallo.
  - *Es una muestra.* Cuatro tipos de cambio y, por defecto, diez por tarea. Una puntuación del 100 % dice que las pruebas notaron esos diez cambios, no que el código sea correcto. Una puntuación parcial se usa tal cual para decidir en `exigir`.
  - *Python, Go y TypeScript con tipos se alteran por patrones de texto*, no con un análisis sintáctico. Es conservador (solo líneas completas, solo comparaciones con espacios a los lados, solo enteros sueltos; nada dentro de cadenas ni comentarios), así que deja sin alterar parte del código, y puede producir código que no compila. Desde la revisión independiente de la fase 7, un cambio que no compila **no cuenta como detectado**: se reconoce en la salida del ejecutor (`[build failed]`, `SyntaxError`, `error TS…`) y queda fuera del denominador. Es un reconocimiento por la forma de la salida, no una validación previa con `go build` o `tsc`: un formato de salida que no se reconozca (otro ejecutor) cae en «no concluyente», nunca en «detectado». En Go solo se sustituye un valor devuelto si es `true` o `false`. JavaScript (y TypeScript que no usa sintaxis de tipos) se analiza con `acorn`. De un archivo que `acorn` no entiende no se altera nada; en uno JSX, solo los enganches de pantalla.
  - *Un implementador que sabe cómo se mide puede intentar falsearlo.* Un archivo con «cables trampa» (constantes que se autocomprueban al importarse) ya no infla la puntuación: sus cambios son no concluyentes y la muestra se reparte por archivo. Las guardias dentro de funciones que el código llama (`if (K !== N) throw new Error(...)`) tampoco inflan la puntuación: su excepción no es una aserción y es no concluyente. Queda el adversario deliberado: una guardia que lance un `AssertionError` a propósito sí cuenta como detección, y no se detecta código que lea el entorno de medición. La puntuación sigue siendo una señal, no una prueba.
  - *Tiempo agotado.* Cuenta como detectado solo si el ejecutor lo clasifica como tiempo agotado de las pruebas y no como fallo del entorno; la línea base ya demostró que las pruebas terminan a tiempo con el código original.
  - *Con `exigir` y pocos cambios posibles* (un archivo pequeño con menos de 3 comparaciones, constantes, condiciones o valores devueltos), la tarea se pausa aunque todos se detecten; mira la lista y, si te vale, `aceptar`: el proyecto no puede bajar `mutacion_min_concluyentes` de 3.
  - *Solo se alteran los archivos que escribió el implementador en la tarea.* Si no escribió código alterable, la medición se omite.
  - *Tiempo.* El tope de tiempo se comprueba antes de empezar cada cambio: la medición puede pasarse del tope en lo que tarde una ejecución (120 s como mucho, por `sandbox.timeout_s`).
  - *Reanudación.* El resultado de cada cambio probado se guarda en `.sdd/motor/<sesión>/mutacion/`: si el proceso se corta a mitad de la medición, al reanudar no se repiten los ya probados. El cambio que estaba en curso sí se repite (no cuesta dinero). Si entre tanto cambian el código o las pruebas, la medición empieza de cero.
  - *Un fallo del entorno durante la medición* la detiene y la marca como parcial. Con `informar` la tarea termina en éxito igual; con `exigir`, te pregunta (`infraestructura`), llegara a probarse algún cambio o no.
  - *Exentas del rojo obligatorio.* `fragua status` lista las tareas que declaran `parte_de_codigo_existente: true` (cuántas de cuántas y cuáles) (el registro ya anotaba cada exención aplicada: evento `ciclo:rojo`, `exenta`). La declara quien define la tarea (el agente de la fase `tasks`): revisa que sea cierta.
  - *Pendiente de comprobar:* Python y TypeScript con Docker real (solo se probaron con salidas sintéticas) y los permisos de la copia en un Linux con dos usuarios (solo se comprobó el código que los fija).
  - *No probado con un modelo real.* El rojo obligatorio, el refuerzo y los tres modos se han probado con respuestas guionizadas, y la medición con Docker real solo en un proyecto JavaScript mínimo. No se ha medido cuánto tarda en un proyecto real ni cómo de bien refuerza las pruebas un modelo a partir de la lista.
- **El rojo obligatorio solo mira el código de salida.** Unas pruebas que fallan por un motivo equivocado (un error de sintaxis en la propia prueba, un nombre de archivo mal escrito) cuentan como «fallan». Que fallen no demuestra que sean buenas; eso lo estima la medición posterior.
- **El agente de pruebas tampoco puede escribir en `__mocks__/`.** La regla que impide al implementador sustituir módulos desde esa carpeta se aplica a todos los agentes: si unas pruebas necesitan un módulo simulado ahí, la tarea se pausará para que lo decidas.
- **Lista de archivos de configuración incompleta.** Se exige revisión humana para los que conocemos (`conftest.py`, `jest.config.*`, `.husky/`, `.github/`…), también `jest.setup.*`, `__mocks__/`, `vitest.workspace.*` y `karma.conf.*` desde ADR-20), no para otros que alguna herramienta también interpreta (`tsconfig.json`, `scripts/*.sh`, `Procfile`, un archivo de preparación de jest con otro nombre declarado en `package.json`…). Si no está en la lista, se escribirá.
- **Las credenciales se vetan por nombre.** Se rechazan los nombres habituales (`.pgpass`, `.vault-token`, `.dockercfg`, `kubeconfig`, `auth.json`, `*token*.json`, `*apikey*.txt`, `*.env`, `wp-config*.php`, `*.sqlite`, `database.yml`, `.gnupg/`, `.m2/`…), pero un secreto con un nombre inesperado se leería y se copiaría. Los nombres con `secret`, `credentials`, `token` o `password` solo se vetan con extensión de datos (`.json`, `.yml`, `.txt`, `.env`, `.pem`…): `tokenizer.js`, `password.js`, `secrets-manager.ts` o `credentials.service.ts` (código) no se vetan. Siguen vetados por prudencia los datos que parecen credenciales aunque sean otra cosa (`tokens.json`, `key.json`, `database.yml`): si el agente necesita uno, renómbralo o quítalo de la tarea.
- **`protecciones.no_tocar_archivos` de `sdd.config.yaml` se aplica** (se leen los elementos `- "patrón"` de esa sección): esas rutas ni se escriben ni se leen. Es un lector de YAML mínimo: reconoce la lista con guiones y la lista en línea (`[a, b]`); cualquier otro formato hace que el ciclo se niegue a empezar.
- **Una sola vía de ejecución en tu equipo**: con Docker, nada generado se ejecuta fuera del contenedor; con `pruebas_en: equipo`, las pruebas corren en tu equipo, sin aislamiento. Pero lo que el ciclo deja escrito en tu proyecto sí lo ejecutarán después tus herramientas (tu editor, tu ejecutor de pruebas, `git`).
- **Linux solo probado sin Docker dentro de Docker.** La suite pasa en un contenedor Alpine, pero el aislamiento real solo se ha probado en Windows con Docker Desktop; lo cubrirá el job `aislamiento` de CI cuando se ejecute por primera vez.
- **Sin cuota de disco** para la copia de trabajo (ver Aislamiento).
- **La redacción de secretos** de la salida de las pruebas cubre formatos comunes, no todos. La frontera real es lo que entra en la copia.
- **`degradar_a: local`** cambia a Ollama al cruzar el umbral, pero no se ha probado contra un Ollama en marcha.
- **Rutas rechazadas de más.** Para cerrar trucos de Windows y secretos, se rechaza cualquier archivo cuyo nombre contenga `secret`, `credentials` o termine en `key.json`, y las rutas con punto o espacio final, `~1` o `:`. Los nombres con `secret` o `credentials` solo se rechazan con extensión de datos (`.json`, `.yml`, `.env`…): `src/secret-santa.js` se acepta y `secrets.json` no.
- **El comando de pruebas se ejecuta sin shell.** Las comillas se respetan (`--grep "a b"` es un argumento), pero no hay variables, sustituciones ni operadores: un `&&`, `|` o `;` es un error claro de infraestructura. El ciclo usa el comando que detecta FORGE (`npm test`, `pytest`, `go test ./...`…); para algo más complejo, ponlo en un script de `package.json` o un Makefile.
- **Go:** solo `go test` con módulos descargados al preparar la imagen y `GOPROXY=off` al ejecutar. Sin cgo (`CGO_ENABLED=0`). Un proyecto Go grande puede quedarse sin sitio en `/tmp` (128 MB, en memoria). Probado con Docker real en Windows con y sin dependencias, aislamiento incluido; **no en Linux**.
- **Java, Rust, C#, Ruby y PHP no están cubiertos**: el ciclo se niega a empezar y lo explica.
- **Repositorios con varios paquetes**: el ciclo instala las dependencias de todos (npm, pnpm, Yarn y Bun), pero ejecuta las pruebas de la carpeta donde se lanza. `fragua comprobar` sí va paquete a paquete.
- **Archivos grandes, binarios y manifiestos enormes.** Del contexto que se entrega a los agentes solo se lee el principio de cada archivo (hasta `motor.contexto_max_bytes`) y los que parecen binarios (algún byte cero, o muchos bytes que no son UTF-8) se omiten. Un `package.json` o `go.mod` de más de 1 MB no se resume en el prompt (se avisa en la sección «Proyecto»). La copia de trabajo sí lleva los archivos grandes: copiar un proyecto de cientos de MB tarda y ocupa disco.
- **Nombres de archivo.** El mapa de archivos lista los nombres con letras de cualquier alfabeto, acentos y emoji; los que llevan caracteres de control, invisibles o de cambio de dirección no se listan (y en los encabezados del contexto se sustituyen por «?»). Un modelo que proponga esos nombres sigue pudiendo escribirlos si pasan las reglas de ruta.
- **Un ciclo cortado de golpe deja sus copias hasta el siguiente `fragua run` o `fragua resume`**: ese comando barre los contenedores, las copias de trabajo de todas las sesiones y las carpetas `forge-mutacion-*` de procesos que ya no existen. Un pid reutilizado por otro programa hace que una copia de mutación parezca de un proceso vivo y espere al barrido de seis horas.
- **`fragua init` y `fragua update` con enlaces.** Ninguna escritura ni lectura de `init` sigue un enlace simbólico o una unión de directorio, salvo una excepción decidida: con `--global`, `~/.claude/commands`, `agents`, `skills` y `hooks` pueden ser una unión que creaste tú (típico: un repositorio de dotfiles) y FORGE escribe en su destino, avisándolo. En un proyecto no se sigue ninguno. Si prefieres no seguirla, quita la unión o copia a mano `commands/`, `agents/`, `skills/` y `guardian/` del plugin. Con algo sin escribir, `init` y `update` salen con código 1 y dicen qué faltó; no imprimen «instalado». Un corte entre escribir y reemplazar un archivo deja el original entero y el nuevo en un temporal `<archivo>.forge-tmp-<pid>-…` que hay que borrar a mano.
- **`DockerCli` lento falla cerrado.** Una consulta que no contesta en `FORGE_DOCKER_TIMEOUT_S` (15 s por defecto) se repite una vez; si vuelve a fallar, el ciclo no empieza y el mensaje dice que Docker no contestó, no que no conoce el mecanismo de aislamiento.
- Rutas de proyecto con espacios o en una unidad distinta de `C:` no se han probado con el montaje de Docker.

## El motor clásico se retiró

Hasta la beta existía un «motor clásico» que llamaba al modelo, no escribía los archivos y ejecutaba las pruebas en tu equipo, sin aislamiento. Fragua 2.0 lo retira (ADR-92, propuesto), igual que `--parallel-threshold`. Para probar en tu equipo, sin aislamiento, pon `pruebas_en: equipo` en la especificación y apruébala.
