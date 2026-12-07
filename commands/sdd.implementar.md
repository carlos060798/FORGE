---
description: Ejecuta las tareas con el motor de Fragua (`fragua run`): cada tarea se corrige hasta que sus pruebas pasan, en aislamiento. Sin args ejecuta todas; `continuar` retoma lo interrumpido. El siguiente paso se decide solo por el código de salida del motor.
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

La instalación por defecto no trae las órdenes de abajo. Si este comando te lleva a una que no está instalada, no finjas ejecutarla: dilo, indica que se instala con `fragua update --perfil completo` (o `fragua init --perfil completo` en un proyecto nuevo) y haz mientras tanto lo siguiente.

- `/sdd.verificar`: no afirmes que se cumple la especificación. Puedes ejecutar `fragua verificar` (pruebas en contenedor aislado; exige Docker) y decir que la comparación con la especificación queda pendiente.
- `/sdd.snapshot`: omítelo y dilo.
- `/sdd.modo`: su valor es `sesion.modo` en `.sdd/sdd.config.yaml` (`fragua config set sesion.modo <valor>`), un ajuste de texto sin efecto en el motor.

## PASO 1 — Precondiciones

```bash
[ -f ".sdd/hooks/antes_implementar.sh" ] && bash .sdd/hooks/antes_implementar.sh

SPEC_ID=$(grep -o '"especificacion_activa": "[^"]*"' .sdd/estado.json | cut -d'"' -f4)
SPEC_DIR=".sdd/especificaciones/${SPEC_ID}"
[ ! -f "${SPEC_DIR}/tareas.md" ] && echo "ERROR: ejecuta /sdd.tareas primero" && exit 1
```

El motor lee las tareas de la spec activa (`tareas.md` y su estado); no hace falta pasarlas con `--tasks`. Si la spec no está aprobada por la persona, dilo: no la apruebas tú.

## Dónde corren las pruebas

Lo decidió la persona en la cabecera de la especificación aprobada, y el motor lo obedece solo: no añadas opciones ni cambies el campo.

- `pruebas_en: equipo` (lo normal): las pruebas corren en su equipo, **sin aislamiento**. Antes de lanzar, dilo en una línea. Al terminar no digas «aislado» ni «en contenedor»; para comprobar el resultado, la persona ejecuta las pruebas del proyecto como siempre (`/sdd.verificar` con `fragua verificar` sí exige Docker). Su aprobación cubre también las tareas, la configuración y las órdenes de prueba: si se crearon o cambiaron después, es ella quien ejecuta `fragua aprobar spec` en su terminal.
- `pruebas_en: docker`, o sin el campo: contenedor sin red; sin Docker el motor sale con `4`.

## PASO 2 — Modalidad

| Argumento | Qué hace |
|-----------|----------|
| (vacío) | `fragua run`: todas las tareas pendientes, ciclo verificado |
| `continuar` | `fragua resume`: retoma lo interrumpido |
| `clasico` | Solo si la persona lo escribe en esta ejecución: `fragua run --motor clasico` (ver PASO 4) |
| `revisar` | No ejecuta nada: propone `/sdd.verificar` |

`T003`, `fase A`, `rapido` y `prototipo` ya no existen como argumentos de este comando: el motor no tiene esas opciones (`sesion.modo` de `/sdd.modo` es un ajuste de texto de los comandos, sin efecto en el motor; ADR-42) y ninguna modalidad omite en silencio las pruebas. Si la persona las pide, explícale que el motor ejecuta todas las tareas pendientes y que, para una sola, debe editar `tareas.md`.

## PASO 3 — Ejecutar y decidir por código de salida

Usa `TodoWrite` para mostrar la lista de tareas pendientes. Lanza el motor **sin filtrar ni capturar su salida** y guarda el código de inmediato:

```bash
fragua run
```

Para retomar una ejecución interrumpida:

```bash
fragua resume
```

Sin `--motor`, el motor usa el ciclo verificado (valor por defecto). No añadas `--motor clasico` por tu cuenta ni `--force`.

Lee `$?` en cuanto termine y ramifica solo con esta tabla (es la de `SALIDA` en `core/engine-cli.js`):

| Código | Significado | Qué haces |
|--------|-------------|-----------|
| `0` | El motor terminó las tareas | Dices «el motor terminó las tareas» y propones `/sdd.verificar`. Nada más: no afirmas «verificado» |
| `1` | Fallo | Lees el estado que dejó el motor, informas las tareas fallidas, paras y ofreces `fragua resume`. No declaras completada ninguna tarea |
| `3` | Revisión pendiente | Muestras las tareas que esperan decisión y paras. La persona elige `--decision continuar`, `aceptar` o `abortar`; tú no |
| `4` | Sin aislamiento (Docker no disponible) | Dices que esta especificación pide aislamiento y cómo resolverlo: arrancar o instalar Docker, o que la persona ponga `pruebas_en: equipo` en la especificación y la apruebe de nuevo (no lo cambies tú). Como única alternativa, muestras aparte la orden expresa del PASO 4, sin elegirla por la persona (no la muestres si la salida dice que el proyecto exige aislamiento, `sandbox.requerido: true`) |
| `5` | Sin runner para el lenguaje del proyecto (solo con `--motor clasico`); no se ejecutó nada | Se trata como fallo: dices que ese lenguaje no tiene runner y paras. No declaras completada ninguna tarea |
| `6` | Falta la clave del proveedor de modelos; no se llamó a ningún modelo | Se trata como fallo: dices qué clave falta y paras. No eliges `--proveedor stub` por la persona |
| `7` | Configuración del modo de riesgo no válida (incluida la persona en el repositorio), o se pidió el modo clásico en un proyecto que exige aislamiento (`sandbox.requerido: true`) | Se trata como fallo: muestras el motivo que imprimió el motor y paras |
| `8` | Riesgo no declarado: el proyecto tiene señales que exigen declarar un modo | Se trata como fallo: muestras el motivo y paras; declarar el modo lo decide la persona |
| `9` | Bajada de modo sin aprobar | Se trata como fallo: la persona la aprueba con `fragua aprobar modo` si quiere; tú no |
| `10` | El modo exige un nivel de modelo mayor que `motor.nivel_maximo` | Se trata como fallo: muestras el motivo y paras |
| `12` | No hay proveedor de modelos configurado ni credenciales; no se llamó a ningún modelo | Se trata como fallo: repites el mensaje de la orden, dices las tres formas de elegirlo (`FRAGUA_LLM_PROVIDER`, `llm.provider` en `.sdd/sdd.config.yaml`, o la credencial del proveedor) y paras. Fragua no elige un proveedor por la persona, y tú tampoco |
| `15` | Al proveedor elegido le falta su paquete opcional instalado; no se llamó a ningún modelo | Se trata como fallo: repites el mensaje de la orden, dices que se instala el paquete que nombra o se elige otro proveedor, y paras. Tú no instalas nada ni cambias de proveedor |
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

## PASO 4 — Motor clásico: solo por orden expresa

Si la persona, en esta ejecución, pide el motor clásico, ejecuta `fragua run --motor clasico` y dile antes, sin suavizarlo:

> Nivel de garantía G1 (sin aislamiento): las pruebas se ejecutan en tu equipo, con el código que escribió un modelo. Es de menor garantía que el ciclo verificado.

Si el proyecto exige aislamiento (`sandbox.requerido: true`) el motor no lo ejecuta (código `7`): no cambies esa clave. Marca el resultado como G1 en lo que informes. No lo propongas como solución por defecto ni lo uses si el motor salió con `4` y la persona no lo pidió.

## PASO 5 — Si tu herramienta no puede ejecutar la orden

Algunas herramientas no ejecutan comandos de terminal ni devuelven su código de salida. Si no puedes ejecutar `fragua run` o no puedes leer su código:

1. Dilo con claridad: «no puedo ejecutar el motor desde aquí».
2. Pídele a la persona que ejecute `fragua run` (o `fragua resume`) en su terminal y te cuente el código con que termina (`echo $?`).
3. Si aun así se implementa a mano o con un asistente fuera del motor, es de **menor garantía**: sin aislamiento, sin tope de gasto y sin veredicto por código. No lo llames «verificado».

Un código que no puedes leer cuenta como fallo.

## PASO 6 — Cierre

Hook opcional: `[ -f ".sdd/hooks/despues_implementar.sh" ] && bash .sdd/hooks/despues_implementar.sh`.

Informa en pocas líneas: la rama tomada (`ok`, `fallo`, `revision`, `sin_aislamiento`), las tareas afectadas leídas del estado y el siguiente paso.

## VALIDACIÓN DE SALIDA

- La rama se eligió por el código de salida, no por texto de pantalla.
- Con código distinto de `0`, no se declaró completada ninguna tarea y no se avanzó a `/sdd.verificar`.
- No se usó el motor clásico sin petición expresa de la persona en esta ejecución.
- No se escribió ninguna aprobación ni se afirmó «verificado».

## SIGUIENTE PASO SUGERIDO

Solo con código `0`: ¿continúo con `/sdd.verificar`?
- **`sí`** → ejecuto la verificación contra la spec
- **`no`** → me detengo para que revises primero
