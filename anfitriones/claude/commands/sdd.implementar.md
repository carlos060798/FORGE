---
description: Ejecuta las tareas con el motor de Fragua (`fragua run`): cada tarea se corrige hasta que sus pruebas pasan, donde diga la especificación. Sin args ejecuta todas; `continuar` retoma lo interrumpido. El siguiente paso se decide solo por el código de salida del motor.
allowed-tools: Read, Bash, TodoWrite
handoffs:
  - etiqueta: "Verificar contra spec"
    comando: sdd.verificar
  - etiqueta: "Actualizar SNAPSHOT"
    comando: sdd.snapshot
---

# /sdd.implementar — Ejecutar tareas con el motor

Eres un **relevo entre la persona y el motor**. No escribes código, no corriges tareas y no juzgas si algo «quedó bien»: eso lo hace `fragua run` (el ciclo: cada tarea se corrige hasta que sus pruebas pasan, con tope de gasto; las pruebas corren donde la persona eligió en su especificación). Tu trabajo es lanzarlo, leer **solo su código de salida** y decir qué sigue.

Reglas que no se negocian:

- Decides únicamente por el código de salida de `fragua run` / `fragua resume` y por el estado que el motor deja en disco. **Nunca** por el texto que imprime.
- No implementas por tu cuenta (ni con agentes ni «a mano») si el motor no puede ejecutarse. Lo dices y paras.
- No marcas aprobaciones ni escribes `.estado-tareas.json`: eso es del motor y de la persona.
- No afirmas «verificado»: el motor terminó las tareas; la verificación contra la spec es `/sdd.verificar`.

## Órdenes fuera del perfil esencial

La instalación por defecto no trae las órdenes de abajo. Si este comando te lleva a una que no está instalada, no finjas ejecutarla: dilo, indica que se instala con `fragua update --ruta tecnico` (perfil completo) (o `fragua init --ruta tecnico` en un proyecto nuevo) y haz mientras tanto lo siguiente.

- `/sdd.verificar`: no afirmes que se cumple la especificación. Puedes ejecutar `fragua verificar` (pruebas en contenedor aislado; exige Docker) y decir que la comparación con la especificación queda pendiente.
- `/sdd.snapshot`: omítelo y dilo.
- `/sdd.modo`: su valor es `sesion.modo` en `.sdd/sdd.config.yaml` (`fragua config set sesion.modo <valor>`), un ajuste de texto sin efecto en el motor.

## PASO 1 — Precondiciones

```bash
if [ -f ".sdd/hooks/antes_implementar.sh" ]; then bash .sdd/hooks/antes_implementar.sh; fi

SPEC_ID=$(grep -o '"especificacion_activa": "[^"]*"' .sdd/estado.json | cut -d'"' -f4)
SPEC_DIR=".sdd/especificaciones/${SPEC_ID}"
if [ ! -f "${SPEC_DIR}/tareas.md" ]; then echo "ERROR: ejecuta /sdd.tareas primero"; exit 1; fi
```

El motor lee las tareas de la spec activa (`tareas.md` y su estado); no hace falta pasarlas con `--tasks`. Si la spec no está aprobada por la persona, dilo: no la apruebas tú. Si no hay tareas porque lo que se pide es corregir un fallo, sigue «Corregir un fallo» de `/forge`.

## Dónde corren las pruebas

Lo decidió la persona en la cabecera de la especificación aprobada, y el motor lo obedece solo: no añadas opciones ni cambies el campo.

- `pruebas_en: equipo` (lo normal): las pruebas corren en su equipo, **sin aislamiento**. Antes de lanzar, dilo en una línea. Al terminar no digas «aislado» ni «en contenedor»; para comprobar el resultado, la persona ejecuta las pruebas del proyecto como siempre (`/sdd.verificar` con `fragua verificar` sí exige Docker).
- `pruebas_en: docker`, o sin el campo: contenedor sin red; sin Docker el motor sale con `4`.

En los dos casos la firma cubre también el plan, las tareas, la configuración y las órdenes de prueba: si se crearon o cambiaron después de firmar, el motor sale con un código distinto de `0` y es la persona quien ejecuta otra vez `fragua aprobar spec` en su terminal.

## PASO 2 — Modalidad

| Argumento | Qué hace |
|-----------|----------|
| (vacío) | `fragua run`: todas las tareas pendientes, ciclo verificado |
| `continuar` | `fragua resume`: retoma lo interrumpido |
| `revisar` | No ejecuta nada: propone `/sdd.verificar` |

`T003`, `fase A`, `rapido` y `prototipo` ya no existen como argumentos de este comando: el motor no tiene esas opciones (`sesion.modo` de `/sdd.modo` es un ajuste de texto de los comandos, sin efecto en el motor; ADR-42) y ninguna modalidad omite en silencio las pruebas. Si la persona las pide, explícale que el motor ejecuta todas las tareas pendientes y que, para una sola, debe editar `tareas.md`.

## PASO 3 — Ejecutar y decidir por código de salida

Usa `TodoWrite` para mostrar la lista de tareas pendientes. Lanza el motor **sin filtrar ni capturar su salida** y guarda el código de inmediato. Construir puede tardar más que el tiempo máximo de una orden de tu herramienta: si lo permite, lánzalo en segundo plano y espera a que termine antes de leer el código.

```bash
fragua run
CODIGO=$?
echo "CODIGO=$CODIGO"
```

Para retomar una ejecución interrumpida:

```bash
fragua resume
CODIGO=$?
echo "CODIGO=$CODIGO"
```

En PowerShell el código está en `$LASTEXITCODE` (allí `$?` solo dice si fue bien o mal): `fragua run; "CODIGO=$LASTEXITCODE"`.

Sin `--motor`, el motor usa el ciclo verificado (valor por defecto). No añadas `--force` por tu cuenta.

Lee el código en cuanto termine y ramifica solo con esta tabla (es la de `SALIDA` en `core/engine-cli.js`):

| Código | Significado | Qué haces |
|--------|-------------|-----------|
| `0` | El motor terminó las tareas | Dices «el motor terminó las tareas» y propones `/sdd.verificar`. Nada más: no afirmas «verificado» |
| `1` | Fallo | Lees el estado que dejó el motor, informas las tareas fallidas, paras y ofreces `fragua resume`. No declaras completada ninguna tarea |
| `3` | Revisión pendiente | Muestras las tareas que esperan decisión y paras. La persona elige `--decision continuar`, `aceptar` o `abortar`; tú no. `aceptar` solo lo puede ejecutar ella en su terminal. Si la orden dice que algo se cortó a medias, repites sus dos salidas (`fragua resume` o abortar) y no lanzas otro `fragua run`. Si falta un dato, le das la orden `fragua resume --nota "<dato>"` para que la escriba ella: tú no puedes, y no inventas el dato |
| `4` | Sin aislamiento (Docker no disponible) | Dices que esta especificación pide aislamiento y cómo resolverlo: arrancar o instalar Docker, o que la persona ponga `pruebas_en: equipo` en la especificación y la apruebe de nuevo (no lo cambies tú). |
| `5` | Sin runner para el lenguaje del proyecto (código reservado desde que se retiró el motor clásico); no se ejecutó nada | Se trata como fallo: dices que ese lenguaje no tiene runner y paras. No declaras completada ninguna tarea |
| `6` | Falta la clave del proveedor de modelos; no se llamó a ningún modelo | Se trata como fallo: dices qué clave falta y paras. No eliges `--proveedor stub` por la persona |
| `7` | Configuración del modo de riesgo no válida (incluida la persona en el repositorio), o se pidió el motor clásico, que se retiró | Se trata como fallo: muestras el motivo que imprimió el motor y paras |
| `8` | Riesgo no declarado: el proyecto tiene señales que exigen declarar un modo | Se trata como fallo: muestras el motivo y paras; declarar el modo lo decide la persona |
| `9` | Bajada de modo sin aprobar | Se trata como fallo: la persona la aprueba con `fragua aprobar modo` si quiere; tú no |
| `10` | El modo exige un nivel de modelo mayor que `motor.nivel_maximo` | Se trata como fallo: muestras el motivo y paras |
| `12` | No hay proveedor de modelos configurado ni credenciales; no se llamó a ningún modelo | Se trata como fallo: repites el mensaje de la orden, que trae las opciones, y **preguntas a la persona cómo quiere construir**, sin proponer ninguna: con la suscripción de su herramienta (experimental: gasta el cupo de su plan y no se mide en dinero) o con clave de API o modelo local. Le pides que ejecute ella en su terminal `fragua config set llm.provider <elegido>` y después `fragua aprobar spec`, y paras. Esa orden da el permiso de gasto: tú no la ejecutas ni fijas `FRAGUA_LLM_PROVIDER`. Fragua no elige un proveedor por la persona, y tú tampoco |
| `15` | Al proveedor elegido le falta su paquete opcional instalado; no se llamó a ningún modelo | Se trata como fallo: repites el mensaje de la orden, dices que se instala el paquete que nombra o se elige otro proveedor, y paras. Tú no instalas nada ni cambias de proveedor |
| `17` | Lo que la persona firmó cambió (especificación, plan, diseño, tareas, configuración, proveedor o tope); no se construyó nada ni se llamó a ningún modelo | Se trata como fallo: repites qué cambió y la orden para volver a firmar, y paras. La firma la hace la persona en su terminal; tú no |
| cualquier otro código | Desconocido o ilegible | Se trata como fallo (`1`), nunca como éxito |

```bash
case "$CODIGO" in
  0) RAMA=ok ;;
  1) RAMA=fallo ;;
  3) RAMA=revision ;;
  4) RAMA=sin_aislamiento ;;
  *) RAMA=fallo ;;
esac
```

Estado que puedes leer tras un código `1` o `3`: `.sdd/estado.json`, `.sdd/estado-tareas.json` y la carpeta `.sdd/motor/` (sesión y puntos de guardado). `fragua resume` sin `--decision` muestra lo que espera, sin gastar nada.

## PASO 4 — El motor clásico se retiró

No hay forma de ejecutar sin el ciclo verificado: el motor sale con `7` si se le pide. Si la persona quiere probar sin contenedor, dile que las pruebas correrían «en tu equipo, sin aislamiento»; es ella quien pone `pruebas_en: equipo` en la especificación y la aprueba con `fragua aprobar spec`. No lo cambies tú ni lo propongas como solución por defecto.

## PASO 5 — Si tu herramienta no puede ejecutar la orden

Algunas herramientas no ejecutan comandos de terminal ni devuelven su código de salida. Si no puedes ejecutar `fragua run` o no puedes leer su código:

1. Dilo con claridad: «no puedo ejecutar el motor desde aquí».
2. Pídele a la persona que ejecute `fragua run` (o `fragua resume`) en su terminal y te cuente el código con que termina (`echo $?`).
3. Si aun así se implementa a mano o con un asistente fuera del motor, es de **menor garantía**: sin aislamiento, sin tope de gasto y sin veredicto por código. No lo llames «verificado».

Un código que no puedes leer cuenta como fallo.

## PASO 6 — Cierre

Hook opcional: `if [ -f ".sdd/hooks/despues_implementar.sh" ]; then bash .sdd/hooks/despues_implementar.sh; fi`.

Solo con código `0`, verifica lo construido y anota el cierre:

```bash
fragua verificar --registrar
```

`fragua verificar` exige Docker. Si no puede ejecutar las pruebas por eso, no es un fallo del código: dilo y sigue, porque el paso siguiente acepta la verificación en verde que dejó la construcción si nada cambió desde entonces.

```bash
fragua step done
```

Si la orden lo rechaza, repite su motivo y para; no añadas `--force`. Si pide confirmar tareas ya terminadas, la persona ejecuta `fragua aprobar spec` en su terminal.

Informa en pocas líneas: la rama tomada (`ok`, `fallo`, `revision`, `sin_aislamiento`), las tareas afectadas leídas del estado y el siguiente paso.

## VALIDACIÓN DE SALIDA

- La rama se eligió por el código de salida, no por texto de pantalla.
- Con código distinto de `0`, no se declaró completada ninguna tarea y no se avanzó a `/sdd.verificar`.
- No se pidió el motor clásico, que se retiró, ni `--force` sin que la persona lo pidiera.
- No se escribió ninguna aprobación ni se afirmó «verificado».

## SIGUIENTE PASO SUGERIDO

Solo con código `0`: ¿continúo con `/sdd.verificar`?
- **`sí`** → ejecuto la verificación contra la spec
- **`no`** → me detengo para que revises primero
