# 03. El primer recorrido, paso a paso

> **Foto del 2026-11-28:** lo que este capítulo dice del paquete, de ramas y de pruebas es de esos días. La 5.0.0-beta.1 está en npm desde el 2026-12-07; la 5.0.0-beta.3 no está publicada.
>
> **Estado (2026-12-06): guía histórica del 2026-11-28, conservada en el paquete como referencia. No es el punto de entrada y, por ahora, no se recomienda a quien llega** (decisión provisional, pendiente de la persona titular: T-18). Para empezar, lee [QUE-ES-FRAGUA.md](../QUE-ES-FRAGUA.md) y [PRIMEROS-15-MINUTOS.md](../PRIMEROS-15-MINUTOS.md) (el tiempo de su título es un objetivo, no una medición). Las salidas, los códigos de salida y los mensajes de este capítulo son de su fecha y de una instalación sin `npm install`; los vigentes están en [referencia-cli.md](../referencia-cli.md) y [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md). Fragua es una beta experimental, no apta para producción: las herramientas objetivo son Claude Code y Codex CLI, las demás son experimentales, y Windows es la referencia.
> Las menciones de este capítulo a la rama local `tmp/unificar`, a `origin/desarrollo` y a otra sesión de trabajo son ramas y commits de aquellos días (2026-11-28 a 2026-12-01): no son referencias vigentes. El estado actual está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y [PROBLEMAS-CONOCIDOS.md](../PROBLEMAS-CONOCIDOS.md).

> Escrito el 2026-11-28 para una persona que nunca ha usado Fragua (antes FORGE), sabe abrir una terminal y quería ver, antes de comprometerse, cómo es el primer día con un proyecto pequeño. No hace falta saber qué es una especificación ni qué es un contenedor.

Este capítulo cuenta el primer recorrido completo con un proyecto de ejemplo: **una API de tareas pendientes** (crear una tarea, listarlas, marcarla como hecha). Es lo bastante pequeña para pasar por todas las etapas; cuánto se tarda no se midió.

Hay una advertencia que condiciona todo lo demás: **la mitad del recorrido ocurre dentro de Claude Code**, y quien escribió este capítulo no pudo ejecutarla. Por eso cada paso lleva un rótulo.

## Cómo leer los rótulos

| Rótulo | Significa |
|---|---|
| **[EJECUTADO]** | Se corrió el comando en una carpeta temporal nueva, con el proveedor de pruebas (`FORGE_LLM_PROVIDER=stub`), sin clave, sin Docker arrancado y sin Claude Code. La salida está copiada tal cual (a veces recortada, y se dice). |
| **[NO EJECUTADO AQUÍ]** | Es un comando de Claude Code (`/sdd.*`). Lo que se cuenta sale de leer el texto del comando en el repositorio. Describe lo esperable, no lo observado. |
| **[SIMULADO]** | Se preparó a mano un archivo para provocar un caso concreto y se ejecutó el comando real contra él. Se dice qué se preparó. |
| **[ILUSTRATIVO]** | Un ejemplo inventado para que se entienda la forma de un archivo. No es salida del programa. |

Condiciones de las ejecuciones: Windows 11, Node 24.20.0, versión 5.0.0-beta.1 de Fragua ejecutada directamente desde el repositorio con `node cli/index.js`. El repositorio no trae `node_modules` (no se corrió `npm install`), así que todo lo que necesita una dependencia externa falla y se dice cuando ocurre. Docker Desktop estaba apagado.

## Requisitos, dónde se ejecuta cada paso y qué hacer si falla

**Requisitos antes del primer comando** (detalle en la sección 2): Node >= 20, Git, una herramienta objetivo (Claude Code o Codex CLI) usada en terminal, una clave de API de un proveedor de modelos (se paga aparte con tu clave) y, según dónde corran las pruebas, Docker. Windows 10/11 es la referencia; Linux es experimental y macOS está sin probar. Los `/sdd.*` de este capítulo están escritos con la forma de Claude Code; en Codex CLI se invocan de otra manera y no se verificó en una sesión real.

**Dónde se ejecuta cada paso.** Los pasos con orden `fragua ...` o `npm ...` se ejecutan en una `TERMINAL` normal, en la carpeta del proyecto. Los pasos con `/sdd.*` se escriben en el `CHAT de la herramienta` (la sesión de Claude Code). El paso 5 combina los dos: la spec se escribe en el chat y se aprueba en la terminal.

**Tu salida variará.** Las salidas `[EJECUTADO]` son de una máquina, un día y una versión (2026-11-28/29); lo que escriben los comandos `/sdd.*` lo decide un modelo y cambia entre ejecuciones. Lo que dice «qué se debe ver» es una descripción, no una captura.

**Si falla**, la sección 8 trae la tabla Síntoma / Causa / Arreglo con los mensajes literales que se vieron.

## 1. El recorrido completo de un vistazo

El camino documentado tiene cinco comandos de Claude Code, más la instalación y el diagnóstico. El diagrama no usa colores ni formas distintas: los pasos de terminal se reconocen porque empiezan por `fragua` o «Terminal:», y los comandos de Claude Code porque empiezan por `/`. (Diagrama **no renderizado**: sintaxis revisada a mano.)

```mermaid
flowchart TD
    A["Instalar Fragua desde el repositorio"] --> B["fragua init en tu proyecto"]
    B --> C["fragua doctor"]
    C --> D{"Hay constitucion en .sdd/memoria?"}
    D -- "no, es lo normal tras init" --> E["/sdd.constitucion (no esta en el perfil esencial)"]
    D -- "si" --> F["/sdd.especificar idea"]
    E --> F
    F --> G["Tu: lees la spec"]
    G --> H["Terminal: fragua aprobar spec"]
    H --> I["/sdd.planificar"]
    I --> J["Tu: apruebas el plan"]
    J --> K["/sdd.tareas"]
    K --> L["/sdd.implementar = fragua run"]
    L --> M{"Codigo de salida"}
    M -- "0" --> N["/sdd.verificar (perfil completo)"]
    M -- "1, 3 o 4" --> O["Leer estado, decidir, fragua resume"]
    O --> L
```

Qué se debe ver: una puerta de aprobación **firmada y comprobada por el motor** (la spec, con `fragua aprobar spec`), una aprobación del plan que se da dentro de la conversación y **no** firma nada ni la exige la máquina de estados (solo pide que `plan.md` esté escrito), un desvío por la constitución y un bucle entre `fragua run` y `fragua resume` cuando el ciclo no termina limpio. *Actualización 2026-11-29:* en `tmp/unificar` el desvío por la constitución ya no detiene el primer paso: si falta, `/sdd.especificar` crea una constitución provisional («BORRADOR — sin ratificar»); `/sdd.constitucion` sigue sin estar en el perfil esencial, y ratificarla es cosa tuya.

**Un matiz importante.** El camino lleva a `/sdd.verificar` al final, pero ese comando **no se instala con el perfil esencial** (el de `fragua init` sin opciones). Se comprobó: tras `init` hay seis comandos (`forge`, `sdd.especificar`, `sdd.estado`, `sdd.implementar`, `sdd.planificar`, `sdd.tareas`). Con `fragua init --perfil completo` hay 39, entre ellos `sdd.constitucion`, `sdd.verificar` y `sdd.ayuda`.

## 2. Antes de empezar: ¿tengo lo necesario?

Tres cosas deciden hasta dónde llegas. La documentación del proyecto las llama requisitos; aquí se ordenan por lo que te dejan hacer.

```mermaid
flowchart TD
    S["Empiezo"] --> Q1{"Tengo Claude Code?"}
    Q1 -- "no" --> R1["Solo terminal: init, doctor, status, step, validate. Sin /sdd.*"]
    Q1 -- "si" --> Q2{"Tengo ANTHROPIC_API_KEY?"}
    Q2 -- "no" --> R2["Claude Code puede escribir spec y plan segun tu cuenta. El ciclo fragua run con modelo real no arranca"]
    Q2 -- "si" --> Q3{"Docker Desktop esta en marcha?"}
    Q3 -- "no" --> R3["fragua run sale con codigo 4. Alternativa con menos garantia: --motor clasico"]
    Q3 -- "si" --> R4["Recorrido completo posible"]
```

Qué se debe ver: tres preguntas en cadena; solo diciendo «sí» a las tres se llega al ciclo verificado. Las demás ramas son recorridos parciales.

Dos precisiones honestas sobre este diagrama:

- La segunda rama («Claude Code puede escribir spec y plan según tu cuenta») es una deducción: los comandos `/sdd.especificar`, `/sdd.planificar` y `/sdd.tareas` los ejecuta Claude Code con tu sesión, no el motor de Fragua. Que tu cuenta de Claude Code alcance es cosa tuya y no se probó.
- La clave `ANTHROPIC_API_KEY` la usa el motor (`fragua run`) para sus llamadas al modelo. Las vías sin clave de Anthropic que sí existen son: el proveedor de pruebas (`stub`, no escribe código real), Ollama (modelos locales, probado solo contra un servidor falso según la propia documentación), el motor clásico y `fragua verificar` (ver la sección de atascos).

Tabla de requisitos, tal como los declara el proyecto:

| Requisito | Para qué | Cómo comprobarlo |
|---|---|---|
| Node 20 o superior | Todo | `node --version` |
| Git | Volver atrás si algo sale mal | `git --version` |
| Claude Code | Los comandos `/sdd.*` | `claude --version` |
| `ANTHROPIC_API_KEY` | Llamadas al modelo del ciclo | `fragua doctor` |
| Docker en marcha | El ciclo verificado (`/sdd.implementar`) | `docker version` |
| Un proyecto en JavaScript/TypeScript, Python o Go | Son los lenguajes que el ciclo sabe probar | `package.json`, `pyproject.toml` o `go.mod` |

## 3. La máquina de estados y las pausas de aprobación

Fragua guarda en qué etapa va el proyecto en `.sdd/estado.json`. Una **máquina de estados** es una lista cerrada de etapas y de saltos permitidos entre ellas: no puedes ir de «idea» a «plan» sin pasar por las del medio. La definición está en `core/state-machine.js`.

```mermaid
stateDiagram-v2
    [*] --> idea
    idea --> discovery
    discovery --> ir : requiere ir_generado
    ir --> design : requiere ir_path
    design --> spec : requiere product_design_aprobado
    spec --> plan : requiere spec aprobada y firmada
    plan --> tasks : requiere plan.md escrito
    tasks --> code
    code --> done
    done --> [*]
```

Qué se debe ver: nueve etapas en línea recta, sin atajos, y cinco saltos con condición (`ir`, `design`, `spec`, `plan` y `tasks`: cada uno tiene un `guard` en `core/state-machine.js`; `tasks` pide el `plan.md` escrito). El de `spec` a `plan` es el único que exige una aprobación verificable por firma.

Hay dos vocabularios y conviene saberlo:

- El de la máquina: `idea`, `discovery`, `ir`, `design`, `spec`, `plan`, `tasks`, `code`, `done`. Es lo que enseña `fragua status`.
- El de los comandos `/sdd.*`, que escriben `fase_actual` con palabras propias (`especificacion`, `tareas_generadas`, `implementacion`). La máquina los traduce (`especificacion` se lee como `spec`, `tareas_generadas` como `tasks`, `implementacion` como `code`).

El camino de cinco comandos **no pasa por `discovery`, `ir` ni `design`** (esas etapas corresponden a otros comandos como `/forge` o `/sdd.descubrir`, fuera del alcance de este capítulo). Por eso, `fragua step` y el camino de comandos son dos formas de moverse por el mismo mapa y no siempre coinciden con lo que ves en la práctica.

### Qué pausas hay y quién decide cada una

| Pausa | Quién la resuelve | Cómo | Dónde queda constancia |
|---|---|---|---|
| Aprobar la spec | Tú, en una terminal real | `fragua aprobar spec` y teclear un código que ves en pantalla | `.sdd/aprobaciones.jsonl` con quién, cuándo y el hash de la spec |
| Aprobar el plan | Tú, conversando con Claude Code | Responder «sí» o `/sdd.planificar aprobar` | `plan_aprobado: true` en `.sdd/estado.json` (según el texto del comando) |
| Revisión humana durante el ciclo (dependencia nueva, configuración protegida) | Tú | `fragua resume --decision continuar\|aceptar\|abortar` | Estado del motor en `.sdd/motor/` |
| Tope de gasto, iteraciones agotadas, sin progreso | Tú | Cambias la configuración y `fragua resume` | `.sdd/motor/<sesión>/` |

Una diferencia que merece decirse: la aprobación de la spec se firma y se ata al contenido exacto del archivo (si lo editas después, hay que aprobar de nuevo). La del plan, según el texto del comando, solo escribe un valor verdadero/falso en `estado.json`. El propio repositorio reconoce que el valor de `spec_aprobado` lo puede escribir cualquiera con acceso al archivo (es la razón por la que la spec exige además la firma). No se comprobó qué ocurre si alguien edita `plan_aprobado` a mano.

## 4. Quién habla con quién

```mermaid
sequenceDiagram
    actor Persona
    participant CC as Claude Code
    participant Cmd as Comando sdd
    participant Mot as Motor fragua run
    participant Dk as Docker sin red

    Persona->>CC: /sdd.especificar "una API de tareas"
    CC->>Cmd: lee el texto del comando
    Cmd-->>Persona: spec.md en borrador
    Persona->>Persona: lee y aprueba con fragua aprobar spec
    Persona->>CC: /sdd.planificar
    CC-->>Persona: resumen del plan, pide aprobacion
    Persona->>CC: si
    Persona->>CC: /sdd.tareas
    CC-->>Persona: tareas.md
    Persona->>CC: /sdd.implementar
    CC->>Mot: ejecuta fragua run y lee el codigo de salida
    Mot->>Dk: pruebas en contenedor
    Dk-->>Mot: codigo de salida de las pruebas
    Mot-->>CC: 0, 1, 3 o 4
    CC-->>Persona: dice que sigue, sin afirmar verificado
```

Qué se debe ver: Claude Code actúa de relevo en los tres primeros comandos (escribe documentos) y, en `/sdd.implementar`, solo lanza el motor y lee su código de salida. El que decide si una tarea pasó es el código de salida de las pruebas dentro del contenedor, no el modelo. Eso es lo que el texto de `commands/sdd.implementar.md` pide expresamente («decides únicamente por el código de salida»). Que Claude Code lo cumpla al pie de la letra no se pudo observar.

## 5. Los pasos

Cada paso sigue el mismo orden: qué hace, qué archivos aparecen, qué mirar, qué puede salir mal.

### Paso 0. Preparar el proyecto de ejemplo

Se parte de una carpeta vacía con un `package.json`:

```bash
mkdir api-tareas
cd api-tareas
npm init -y
```

**[EJECUTADO]** Esto crea un `package.json` con `"main": "index.js"` y un script de prueba que falla a propósito: `"test": "echo \"Error: no test specified\" && exit 1"`. Anótalo: ese script se vuelve importante en el paso 9, porque el veredicto por pruebas necesita pruebas reales.

**Qué puede salir mal.** `npm init -y` también deja el proyecto como `"type": "commonjs"` (el valor por defecto). Con la versión probada, eso rompe el guardián de seguridad tras `init`; está en el paso 2.

### Paso 1. Instalar Fragua

El 2026-11-28 el paquete no estaba publicado en npm (la 5.0.0-beta.1 lo está desde el 2026-12-07). La documentación del proyecto pedía clonar el repositorio:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version
```

**Esta secuencia no se ejecutó** (se trabajó sobre una copia del repositorio sin `npm install`). Dos consecuencias:

- Lo que sí se comprobó: sin `npm install` los comandos que no necesitan dependencias (`init`, `doctor`, `status`, `step`, `validate`, `verificar`, `aprobar`) funcionan, y los que sí las necesitan (`run`, `resume`) se caen. Ver el paso 8.
- `npm install` instala dos dependencias de ejecución (`@anthropic-ai/sdk`, `acorn`) según el análisis del repositorio. El tiempo de instalación no se midió aquí.

**Qué puede salir mal.** No uses `npx fragua ...` ni `npx forge ...` para probar: el paquete no estaba publicado en esa fecha y `npx` ejecutaría lo que exista en npm con ese nombre. El propio README avisa de que `npx forge` descarga otro paquete. Sin instalar globalmente, la forma segura es `node /ruta/a/FORGE/cli/index.js <orden>`, que es la que se usó en este capítulo.

### Paso 2. `fragua init`

Instala Fragua dentro de tu proyecto. Sin opciones usa el perfil **esencial** y el preset **lean** (seis agentes activos).

**[EJECUTADO]** Salida real, recortada (se quitó el marco decorativo y se acortaron las rutas largas de la carpeta temporal):

```text
  Modo: PROYECTO (...\doc3\api-tareas\.claude)

⚠  Claude Code CLI no detectado en PATH. Los archivos se instalarán de todos modos.
❯ Copiando comandos...
✓ Comandos instalados (6 archivos, perfil esencial)
❯ Copiando agentes...
✓ Agentes instalados (14 archivos)
❯ Copiando skills...
✓ Skills instaladas (31 entradas)
❯ Instalando hooks de Claude Code...
✓ Hooks instalados (...\api-tareas\.claude\hooks)
✓ Settings de seguridad instalados (...\api-tareas\.claude\settings.json)
❯ Configurando estructura .sdd/ del proyecto...
✓ Plantillas copiadas a .sdd/plantillas/
✓ Configuración por defecto copiada (.sdd/sdd.config.yaml)
✓ .claudeignore creado — excluye node_modules, dist, observabilidad FORGE del contexto
✓ README de hooks creado (.sdd/hooks/README.md)
✓ Documentación copiada a .sdd/docs/
✓ CLAUDE.md creado con sección FORGE
✓ AGENTS.md creado a partir de la plantilla mínima (el proyecto aún no tiene constitución)
...
✓ Perfil esencial: solo el camino principal en el menú «/». Para todos los comandos: fragua init --perfil completo
```

**Qué archivos aparecen** (comprobado con un listado de la carpeta):

```text
.claude/commands/   forge, sdd.especificar, sdd.estado, sdd.implementar, sdd.planificar, sdd.tareas
.claude/agents/     14 archivos
.claude/skills/     31 entradas
.claude/hooks/      pre-tool-guard.js y otros (el guardián)
.claude/settings.json
.sdd/sdd.config.yaml   configuración (tope de gasto por defecto: tope_usd: 2.00)
.sdd/plantillas/       18 plantillas
.sdd/docs/             52 archivos de documentación copiados (recontados el 2026-12-01; eran 51)
.sdd/memoria/          vacía
.sdd/especificaciones/ vacía
.sdd/arquitectura/  .sdd/cambios/  .sdd/dominio/  .sdd/hooks/
CLAUDE.md   AGENTS.md   .claudeignore
```

**Qué mirar.**
- La línea «6 archivos, perfil esencial»: son los comandos que tendrás en el menú `/`.
- `.sdd/memoria/` está **vacía**. Ahí iría la constitución (paso 4).
- No hay `.sdd/estado.json`: se crea más tarde.

**Qué puede salir mal.**
- El aviso «Claude Code CLI no detectado en PATH» es solo informativo: instala igual.
- Cuánto tarda depende de la máquina; no se da un tiempo porque no se midió de forma repetible.
- La **superficie instalada**: con el perfil esencial se copian 6 comandos, 6 agentes y 9 skills, además de las plantillas y la documentación en `.sdd/`. Siguen siendo bastantes archivos nuevos en tu proyecto. Haz commit de tu trabajo antes de ejecutar `init`.
- **No pidas ayuda a `init` con `init --help` en una versión anterior al 2026-11-29: en `5e83456` ignoraba `--help` y escribía 161 archivos en la carpeta actual (hallazgo D16, reproducido).** En `tmp/unificar` `init --help` (como `update --help`, `verificar --help` y `ui --help`) imprime su ayuda y no crea nada (comprobado el 2026-11-29 en una carpeta vacía). Hasta que esa versión se publique, usa `fragua --help`.
- **Si ya tenías un `.claude/settings.json`:** hasta la fase 2A, `init` lo dejaba intacto («ya existe, no se sobreescribe»), no registraba el guardián y aun así imprimía «FORGE instalado». En `tmp/unificar` `init` añade solo los hooks que faltan y conserva tus permisos; si el guardián no queda registrado imprime «INSTALACIÓN INCOMPLETA» y sale con código **3** (valor pendiente de decisión del dueño). Un `settings.json` ilegible no se toca. Además, el registro del guardián que escribió una versión anterior pasa a la forma actual, guardando antes una copia. Sin probar en Claude Code real.

### Paso 3. `fragua doctor`

Diagnostica la instalación. **Termina siempre con código 0 aunque encuentre problemas**: léelo, no lo uses como puerta en un script.

**[EJECUTADO]** Salida real, recortada a las líneas que importan a una persona nueva:

```text
✓ Node 24.20.0 (>=20 requerido) ✓
✓ Proveedor stub: no usa clave en el entorno ✓
✓ Claude Code CLI no está en PATH (solo hace falta si lo usas como anfitrión: claude.ai/code)
✓ .claude/commands/ presente (6 comandos)
✓ .sdd/ presente
✓ pre-tool-guard registrado en .\.claude\settings.json
⚠  El guardián NO funciona (.claude/hooks/pre-tool-guard.js): con un evento benigno respondió 2 (debía ser 0): ... Make sure to set "type": "module" in the n. Repara con: fragua init (reinstala los hooks) o restaura el archivo.
⚠  Hook con error de sintaxis: .claude/hooks/pre-tool-guard.js
⚠  Hook con error de sintaxis: .claude/hooks/agent-memory.js
⚠  Hook con error de sintaxis: .claude/hooks/post-write-conventions.js
⚠  Hook con error de sintaxis: .claude/hooks/context-manager.js
⚠  .sdd/estado.json no existe — se creará al ejecutar el primer comando /forge
⚠  MCP Vercel: no instalado (opcional)
⚠  Docker no está disponible: failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine ... — es obligatorio para el ciclo verificado (código de salida 4)
⚠    Solución: Docker está instalado pero no arrancado: abre Docker Desktop, espera a que diga «Engine running» y vuelve a ejecutar fragua doctor
✓ Provider LLM activo: stub

⚠  6 problema(s) detectado(s). Revisa arriba.
❯ Siguiente paso
  Abre Claude Code en este proyecto y sigue el camino de cinco comandos: ...
```

**Qué mirar y cómo interpretarlo.**

| Línea | Qué significa para ti |
|---|---|
| Docker no disponible | Esperado si Docker Desktop está cerrado. Sin él no hay ciclo verificado (código 4). |
| MCP Vercel, GitHub, Figma no instalados | Opcionales. Ignorables para este recorrido. |
| `.sdd/estado.json no existe` | Normal tras `init`. |
| `El guardián NO funciona` y errores de sintaxis en hooks | *Hasta el 2026-11-28*: **real y no era tu culpa**, el defecto D2 del análisis; corregido e integrado en `tmp/unificar` (ver abajo). Con la versión corregida, `doctor` ejecutado el 2026-11-29 en una instalación limpia dio «El guardián funciona» y solo avisó de la clave y de que Docker tardaba en responder. |
| Clave `ANTHROPIC_API_KEY` | Aquí no aparece porque se usó el proveedor de pruebas. Con el proveedor real, `doctor` avisa si falta. |

**El defecto del guardián.** `npm init -y` crea un proyecto `commonjs`, y los hooks que instala Fragua están escritos como módulos ES. Resultado: «Cannot use import statement outside a module». Como el guardián está hecho para fallar cerrado, la consecuencia descrita en el análisis es que **bloquea la herramienta** en Claude Code. **Actualización 2026-11-29:** el defecto está corregido e integrado en `tmp/unificar` (`86b8d4c`, fusión `809032d`; `init` copia `guardian/package.json` con `"type": "module"`); sigue sin publicarse. Lo que se probó aquí el 2026-11-28, sobre `5e83456`, **mostraba el defecto**. Si tu proyecto ya trae `"type": "module"` en su `package.json`, este problema no debería aparecer (esa condición se deduce del mensaje de error, no se probó). No se probó qué ve la persona dentro de Claude Code cuando el guardián falla.

**Qué puede salir mal.** «6 problemas» asusta. La mayoría son opcionales o dependen del entorno; los que cuentan para este recorrido son Docker, la clave y el guardián. Ver la sección 7.

### Paso 3b. Mirar el mapa con `fragua status`, `step`, `validate`

Estos tres son comandos de terminal que se pueden ejecutar sin Claude Code. Sirven para ver la máquina de estados funcionando.

**[EJECUTADO]** `fragua status` recién instalado (sin colores):

```text
FORGE — Estado del pipeline

💡 idea ◄  →  🔍 discovery  →  📋 ir  →  🎨 design  →  📝 spec  →  🏗️ plan  →  ✅ tasks  →  💻 code  →  🚀 done

Paso actual:    idea — Idea inicial
Actualizado:    n/a

Siguiente paso: discovery
  → fragua step discovery
```

**[EJECUTADO]** `fragua step discovery` avanza una etapa sin usar modelo:

```text
✓ Pipeline avanzado: idea → discovery
  Descubrimiento
  Siguiente: fragua step ir
```

**[EJECUTADO]** `fragua validate` en esa etapa. Falta una precondición y el comando sale con código 1:

```text
✗ Paso "discovery" tiene 1 precondición(es) incumplida(s):
  • El IR aún no ha sido generado (ir_generado=false)
```

**[EJECUTADO]** Intentar saltarse etapas:

```text
✗ Transición inválida: discovery → spec. Transiciones válidas desde discovery: [ir]
  Para forzar la transición: fragua step spec --force --motivo "por qué"
```

**Qué mirar.** El diagrama de nueve etapas con la flecha en la actual; la línea «Siguiente paso» (te da la orden exacta); y las «Precondiciones pendientes». Es la forma más rápida de saber dónde estás.

**Qué puede salir mal.** Avanzar a mano con `fragua step` **no hace el trabajo de esa etapa**: solo cambia el marcador. No lo uses para «ir más rápido»: las etapas siguientes buscarán archivos que nadie creó. A `code` y a `done` ni siquiera deja pasar sin evidencia (una prueba que falle; una verificación en verde de lo que hay). `--force` existe, exige un motivo, deja un evento firmado y queda a la vista en `fragua status`; para una persona nueva, no es la herramienta.

### Paso 4. Escribir la idea y la constitución previa

Antes de escribir nada, la idea. Una frase basta. Para el ejemplo:

> «Una API de tareas pendientes: puedo crear una tarea con título, ver la lista, marcarla como hecha y borrarla. Guarda los datos en un archivo, sin base de datos.»

Ahora el obstáculo de este capítulo. El texto de `/sdd.especificar` empieza con una verificación:

```bash
if [ ! -f ".sdd/memoria/constitucion.md" ]; then
  echo "ERROR: ejecuta /sdd.constitucion primero"
  exit 1
fi
```

**[SIMULADO por lectura e instalación real]** Tras `fragua init`, `.sdd/memoria/` está vacía (se comprobó) y `/sdd.constitucion` **no está instalado** en el perfil esencial (se comprobó). La guía rápida de inicio no menciona este paso. Eso es el hallazgo **D3** del análisis. Falta ejecutarlo en Claude Code para saber si el modelo se detiene en ese error o decide seguir; no se sabe.

**Qué hacer, en orden de menos a más riesgo:**

1. Instala el perfil completo en tu proyecto: `fragua init --perfil completo` (se probó en una carpeta aparte: instala 39 comandos, incluidos `sdd.constitucion`, `sdd.verificar` y `sdd.ayuda`). Después, en Claude Code, `/sdd.constitucion`. **[NO EJECUTADO AQUÍ]**: se espera que cree `.sdd/memoria/constitucion.md` con principios del proyecto (el texto del comando habla de versionado semántico y de handoffs a `/sdd.especificar` y `/sdd.configurar`).
2. Alternativa que no se probó: copiar a mano `.sdd/plantillas/constitucion.md` a `.sdd/memoria/constitucion.md` y rellenarla. La plantilla existe (comprobado); que el resto del flujo la acepte tal cual no se verificó.

**Qué mirar.** Que exista `.sdd/memoria/constitucion.md` antes de seguir. `AGENTS.md` dice que, cuando haya constitución, hay que repetir `fragua init` para que deje una propuesta en `.sdd/AGENTS.propuesto.md`.

### Paso 5. `/sdd.especificar` y la aprobación de la spec

**[NO EJECUTADO AQUÍ]** En Claude Code, dentro del proyecto:

```text
/sdd.especificar "Una API de tareas pendientes: crear, listar, marcar como hecha y borrar. Datos en un archivo."
```

**Qué hace, según el texto del comando.** Hace de «Analista de Requisitos»: captura QUÉ se quiere y POR QUÉ, sin tecnología. Clasifica el cambio por tamaño (micro, pequeño, mediano, grande; la API de tareas sería «pequeño»: un módulo nuevo simple), genera un identificador con la fecha y un nombre corto, y escribe la spec. Marca con `[NECESITA_ACLARACION]` lo que no sabe, en vez de inventarlo.

**Qué archivos aparecen** (según el comando):

```text
.sdd/especificaciones/2026-11-28-api-de-tareas-pendientes/spec.md
.sdd/INDICE.md          una fila nueva con estado «borrador»
.sdd/estado.json        con fase_actual: "especificacion" y especificacion_activa: "<id>"
```

**[ILUSTRATIVO]** Así se vería, abreviada, la parte útil de una spec (el comando define trece secciones; aquí solo cuatro):

```markdown
---
id: 2026-11-28-api-de-tareas-pendientes
estado: borrador
tamano: pequeño
---
# Especificación: API de tareas pendientes

## 2. Objetivo
Permitir crear, listar, completar y borrar tareas desde una API HTTP.

## 4. Historias de Usuario
### HU-001: Crear una tarea
**Como** persona usuaria **Quiero** crear una tarea con título **Para** no olvidarla
- [ ] **CA-001-01**: Crear una tarea con título válido devuelve la tarea con un id (P1)
- [ ] **CA-001-02**: Crear una tarea con título vacío devuelve un error y no guarda nada (P1)

## 8. Fuera de Alcance
- No hay cuentas de usuario ni autenticación.
```

**Qué mirar al leerla.** Los criterios de aceptación (`CA-xxx`): son lo que después se convierte en pruebas. Pregúntate si cada uno se podría comprobar con un «sí» o un «no». Busca marcadores `[NECESITA_ACLARACION]`: si hay, el comando recomienda `/sdd.aclarar` (que solo está en el perfil completo). Mira «Fuera de alcance»: lo que no esté escrito ahí, el modelo puede interpretarlo como incluido.

**Aprobarla.** Es la primera pausa obligatoria. Cierra Claude Code o abre **otra terminal real** y ejecuta:

```bash
fragua aprobar spec
```

Te muestra un código de un solo uso y te pide teclearlo. No existe ninguna opción para saltarse esto.

**[EJECUTADO]** Lo que sí se pudo comprobar de este comando, en condiciones reales:

- Sin spec activa registrada: avisa y no hace nada.

```text
⚠  No hay spec activa ni draft para aprobar.
⚠    Ejecuta primero /sdd.diseñar en Claude Code para generar la spec.
```

- Con una spec activa pero desde un terminal que no es interactivo (como lo haría un agente, un script o la integración continua), lo rechaza:

```text
✗ Aprobar exige un terminal interactivo real (stdin y stdout deben ser un TTY) y que una persona teclee el código que se muestra. No hay forma de saltarse este requisito: ejecuta «fragua aprobar» tú, en tu propia terminal, no desde un agente, un script ni la CI.
```

Es lo que el diseño pretende: ni un agente ni un script pueden aprobar por ti. Lo que **no** se pudo probar es la aprobación correcta con teclado real (el entorno de prueba no tiene terminal interactiva) ni el código que se muestra.

**Dos cosas que pueden salir mal, ambas halladas ejecutando:**

1. **El mensaje manda a un comando que no tienes.** «Ejecuta primero /sdd.diseñar» apunta a un comando que no está en el perfil esencial y que no es el que enseña la guía. La instrucción correcta en este camino es `/sdd.especificar`.
2. **[SIMULADO] Posible desencuentro entre dos nombres de campo.** El texto de `/sdd.especificar` dice que escribe `especificacion_activa` en `.sdd/estado.json`. `fragua aprobar spec` busca `spec_activa`. Se preparó a mano un `estado.json` solo con `especificacion_activa` y una `spec.md` en su carpeta (esto es lo que describe el texto del comando) y se ejecutó `fragua aprobar spec`: respondió «No hay spec activa ni draft para aprobar». En cambio, `fragua status` sí reconoció la etapa (`spec`), porque la máquina de estados acepta ambos nombres. Cuando el estado lleva `spec_activa`, `aprobar` pasa de ese punto y llega a pedir el terminal. **No se sabe qué campo escribe en la práctica el modelo dentro de Claude Code**; si escribe solo `especificacion_activa`, este es un punto donde el camino documentado se detendría. Qué hacer si te ocurre: abre `.sdd/estado.json` y comprueba qué campos hay antes de seguir; no hay un procedimiento documentado para este caso y no se probó ninguna corrección manual.

*Corrección 2026-11-29.* Una versión anterior de esta guía sugería que este desencuentro explicaba el hallazgo D13 (`fragua run` se detiene con «No se puede leer la spec para comprobar su aprobación»). **Eso está refutado**: el rojo de la CI se debía a los *fixtures* de las pruebas, que no preparaban una aprobación firmada (mensaje del commit `8604ee2`). El desencuentro de nombres de campo era un defecto real y distinto; está corregido en `tmp/unificar` (commit `9b25e8b`, con 8 pruebas): `aprobar`, `step`, `run` y `resume` leen los dos nombres.

### Paso 6. `/sdd.planificar` y la aprobación del plan

**[NO EJECUTADO AQUÍ]**

```text
/sdd.planificar
```

**Qué hace, según el texto del comando.** Hace de «Orquestador del Plan». Lee la spec y la constitución, mira la estructura de tu proyecto, decide qué agentes participan (arquitecto, diseñador de API, asesor de datos, crítico, seguridad...) según el tipo de cambio y compone un plan con diecisiete secciones: enfoque, decisiones técnicas, archivos afectados, modelo de datos, contratos de API, estrategia de pruebas, dependencias nuevas, riesgos y fases. Antes de mostrártelo comprueba el plan contra la constitución; si viola un principio sin justificarlo, **se detiene**. Para la API de tareas elegiría con probabilidad el modelo `sonnet` para el arquitecto (el texto del comando usa la complejidad del IR para decidir entre `sonnet` y `opus`; sin `ir.json`, usa `opus`, que es más caro; no se probó cuál toma).

**Qué archivos aparecen:**

```text
.sdd/especificaciones/<id>/plan.md        estado: pendiente_aprobacion
.sdd/arquitectura/<fecha>-<titulo>.md     solo si hubo decisiones no triviales
.sdd/recursos-sesion.json                 posible, lo escribe la skill resource-selector
```

**Qué mirar.** El comando tiene dos modos de mostrar el plan. En el modo **guiado** (por defecto) te da un resumen en lenguaje llano: qué app, qué pantallas, dónde guarda datos. En el modo **experto** te muestra las diecisiete secciones. Lee sobre todo: «Archivos afectados», «Dependencias nuevas» (cada una tiene que estar justificada; para esta API, lo razonable es cero o muy pocas) y «Riesgos técnicos».

**[ILUSTRATIVO]** Resumen en modo guiado, con la forma que define el comando:

```text
He diseñado el plan para tu API de tareas.

  ✦ Un servidor que responde a peticiones web
  ✦ 4 operaciones: crear, listar, completar, borrar
  ✦ Guarda los datos en un archivo de tu computadora

¿Arranco la construcción? (sí / no / quiero cambiar algo)
```

**Aprobarlo.** Respondes «sí» (o `/sdd.planificar aprobar`). Si dices «quiero cambiar algo», edita el plan y vuelve a preguntar. Según el texto del comando, al aprobar se escribe `plan_aprobado: true` en `.sdd/estado.json`.

**Qué puede salir mal.** El texto de este comando contiene **dos secciones numeradas «PASO 8» y dos «PASO 9»** (el resumen y el modo guiado/experto se solapan). No se sabe qué orden seguirá el modelo en la práctica; si en algún momento te pide la aprobación dos veces o no la pide, es eso. No hay nada que hacer salvo responder con claridad. Además: en modo guiado, el «sí» sirve de aprobación sin teclear nada, a diferencia de la spec.

### Paso 7. `/sdd.tareas`

**[NO EJECUTADO AQUÍ]**

```text
/sdd.tareas
```

**Qué hace, según el texto del comando.** Si el plan no está aprobado (`plan_aprobado` distinto de `true`), se detiene con «El plan no está aprobado». Si lo está, lo desglosa en tareas atómicas (una responsabilidad cada una, menos de dos horas de trabajo humano equivalente, con un criterio de verificación ejecutable), las ordena por dependencias y asigna un agente a cada una. Antes de entregarte las tareas, revisa que cada criterio de aceptación tenga al menos una tarea.

**Qué archivos aparecen:**

```text
.sdd/especificaciones/<id>/tareas.md
.sdd/especificaciones/<id>/.estado-tareas.json
```

**[ILUSTRATIVO]** Una tarea, con la forma que define la plantilla:

```markdown
## T002 — Guardar y leer tareas en un archivo JSON

**Fase:** C (Capa de datos)
**Agente:** desarrollador-backend
**Archivos:** `src/almacen.js` (CREAR)
**Depende de:** T001
**Estado:** ⬜ pendiente

### Criterio de verificación
npm test -- almacen   # devuelve 0 si la tarea está completa
```

**Qué mirar.** (a) La **matriz de cobertura de criterios**: cada `CA-xxx` debe aparecer en alguna tarea. (b) Que cada tarea tenga un **criterio de verificación que se pueda ejecutar**; es lo que el ciclo usará para decidir si pasó. (c) Que no haya tareas que no entiendas: puedes borrarlas de `tareas.md`. Para ejecutar una sola, la única manera según `/sdd.implementar` es editar `tareas.md`; el comando ya no admite `T003` ni «fase A».

**Qué puede salir mal.** El criterio de verificación depende de que tu proyecto tenga un comando de pruebas que funcione. Recuerda el paso 0: el `package.json` de `npm init -y` trae un `npm test` que **falla a propósito**. Si no hay pruebas reales (las debe escribir el ciclo), la tarea no puede pasar.

### Paso 8. `/sdd.implementar` (el ciclo verificado)

**[NO EJECUTADO AQUÍ]**, pero sí se ejecutó lo que hay debajo: el motor `fragua run`.

```text
/sdd.implementar
```

**Qué hace, según el texto del comando.** Es un relevo: lanza `fragua run`, lee el código de salida y dice qué sigue. Según la documentación del proyecto, el motor hace esto por cada tarea de código: un agente escribe pruebas que fallan, otro escribe el código sin poder tocar las pruebas, y todo corre en un contenedor Docker sin red; decide el código de salida de las pruebas, no el modelo. Con tope de gasto de 2 USD por sesión (valor por defecto del archivo de configuración, comprobado). El texto prohíbe a Claude Code implementar «a mano» si el motor no puede ejecutarse, y le prohíbe afirmar «verificado».

**Los códigos de salida** (tabla de `commands/sdd.implementar.md`; la lista completa de `fragua --help` coincide):

| Código | Significa | Qué hace Claude Code, según el texto | Qué haces tú |
|---|---|---|---|
| 0 | El motor terminó las tareas | Dice «el motor terminó las tareas» y propone `/sdd.verificar`, sin afirmar «verificado» | Pasas a verificar |
| 1 | Fallo | Informa las tareas fallidas, para y ofrece `fragua resume` | Miras `.sdd/motor/` y decides |
| 3 | Revisión pendiente | Muestra qué espera decisión y para | Eliges `--decision continuar`, `aceptar` o `abortar` |
| 4 | Sin aislamiento (Docker no disponible) | Explica que el ciclo necesita Docker y muestra aparte `--motor clasico` | Abres Docker Desktop o aceptas el motor clásico con menos garantía |
| 5 | Sin runner para el lenguaje (solo `--motor clasico`) | Lo trata como fallo | Cambia de motor o de lenguaje |
| 6 | Falta la clave del proveedor de modelos; no se llamó a ningún modelo | Lo trata como fallo y dice qué clave falta | Exporta la clave |
| 7 a 10 | Problemas del modo de riesgo (configuración, riesgo no declarado, bajada sin aprobar, nivel de modelo) | Lo trata como fallo y muestra el motivo | Lo decides tú (`fragua aprobar modo` en la bajada) |
| 11 | Con `motor.implementador: turnos`, el proveedor no admite herramientas; el implementador falla cerrado (`SALIDA_SIN_HERRAMIENTAS`, fase 6.2, solo en `tmp/unificar`) | Hoy lo trata como «otro código»: fallo (no tiene fila en `sdd.implementar.md`; pendiente de decisión del dueño) | Usa un proveedor con herramientas o el motor por defecto |
| otro | Desconocido | Lo trata como fallo | Igual que el 1 |

**[EJECUTADO]** Lo que pasa hoy al ejecutar el motor en el entorno de prueba (sin `npm install` en el repositorio de Fragua). `fragua run`:

```text
node:internal/modules/package_json_reader:301
  throw new ERR_MODULE_NOT_FOUND(packageName, fileURLToPath(base), null);
        ^

Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'acorn' imported from ...\core\ciclo\mutacion.js
...
Node.js v24.20.0
```

Con código de salida 1. Es la consecuencia directa de que el repositorio no tiene `node_modules`; si instalas con `npm install`, esa dependencia estará. `fragua resume` falla igual. Esto **no** dice nada sobre si el ciclo funciona; solo que no se pudo ejecutar aquí.

**[EJECUTADO]** `fragua verificar` (veredicto de las pruebas en contenedor, sin modelo) con Docker apagado. Sale con código **4** y no ejecuta nada en tu equipo:

```text
INFRAESTRUCTURA: no se pudo ejecutar el aislamiento; no se ejecutó nada en tu equipo.
Motivo: Docker no está disponible: failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine; ...
Comando: npm test
Lenguaje: javascript
```

Es el comportamiento previsto: ante la duda, no ejecuta fuera del contenedor y lo dice. El comando de pruebas lo detectó solo (`npm test`, lenguaje `javascript`).

**Qué archivos aparecen** (según la documentación del proyecto; no observado): el código y las pruebas de tu proyecto, `.sdd/estado-tareas.json` y `.sdd/motor/<sesión>/` con puntos de guardado y `gasto.jsonl` (el gasto exacto de la sesión).

**Qué mirar.** El código de salida (en Claude Code lo lee el comando; en terminal, `echo $?` en Git Bash o `$LASTEXITCODE` en PowerShell). La carpeta `.sdd/motor/`. El gasto.

**Pausas esperables, según la guía de primeros pasos:**

| El ciclo dice | Significa | Qué hacer |
|---|---|---|
| «requiere revisión humana: dependencia» | El modelo quiso añadir un paquete | Añádelo tú si lo quieres y `fragua resume` |
| «requiere revisión humana: configuración protegida» | Quiso tocar `tsconfig`, CI o similares | Lo cambias tú o no |
| «sin progreso» o «iteraciones agotadas» | Las pruebas siguen en rojo | Revisa `.sdd/motor/`; a veces la spec era ambigua: corrígela y vuelve |
| «tope de gasto alcanzado» | Se gastó el límite (2 USD por defecto) | `fragua resume --decision continuar --presupuesto-extra <USD>`, o exporta `FRAGUA_BUDGET_USD` antes de lanzar. **No** sirve subir `presupuesto.tope_usd` en `.sdd/sdd.config.yaml` por encima de 2: un archivo del proyecto no puede subir el tope y el motor lo ignora con un aviso (`core/ciclo/config.js:463-465`). Un tope real y duro, en la consola de tu proveedor, es cosa tuya |
| «código 4: sin aislamiento» | Docker no responde | Abre Docker Desktop |

**Sobre el coste.** No hay una cifra de coste medida, y lo que Fragua calcula no se ha contrastado con una factura real. No se midió aquí: era imposible sin clave.

**Qué puede salir mal, en concreto.** (1) Haz `git commit` antes: Fragua no guarda tu código por su cuenta; lo que te devuelve atrás es Git. (2) La integración que se publicó el 2026-11-28 (`origin/desarrollo` en `5e83456`) tenía la CI en rojo: 40 pruebas fallaban, casi todas de `run` y `resume`, por *fixtures* de prueba sin aprobación firmada (D13; no es un defecto del producto). Está reparada solo en local; el estado de la CI sobre un commit nuevo **no está verificado**. Si la versión que clonas es esa, el ciclo podría detenerse ahí aunque tengas todo lo demás. El commit anterior (`9689619`) estaba en verde. (3) Para `fragua ui` (dashboard) en Windows hay un defecto conocido: no arranca (D7); no lo uses para este recorrido.

### Paso 9. `/sdd.verificar`

**[NO EJECUTADO AQUÍ]**

```text
/sdd.verificar
```

**Qué hace, según el texto del comando.** Hace de «Auditor de Cumplimiento»: extrae todos los criterios de aceptación de la spec y los comprueba contra el código, «sin asumirlo» y con independencia de lo que digan los agentes que implementaron. Es una auditoría de un modelo contra la spec, distinta del veredicto por código de salida de las pruebas.

**Requisito que la guía no dice.** No está en el perfil esencial. Hay que haber instalado con `--perfil completo` (se comprobó).

**Qué archivos aparecen.** Según el comando, un informe de verificación; el nombre exacto no se comprobó.

**Lo que sí puedes hacer sin Claude Code ni modelo:** `fragua verificar`, que ejecuta solo las pruebas de tu proyecto en el contenedor. Con Docker en marcha y pruebas reales da un veredicto sin llamar a un modelo (que las pruebas pasen no prueba que el código sea correcto); con Docker apagado, ya se vio que se detiene con código 4.

**Qué puede salir mal.** Si tu proyecto no tiene pruebas reales (el `npm test` por defecto de `npm init`), `fragua verificar` no puede dar un veredicto útil.

### Paso 10. La segunda funcionalidad

**[NO EJECUTADO AQUÍ]** (esta guía no lo hizo a mano; lo recorren las pruebas automáticas `tests/segunda-especificacion.test.js` y `tests/recorrido-por-comandos.test.js`, con la CLI real y el proveedor de pruebas; no se hizo a mano en esta guía)

Cuando cierras la primera tarea, el proyecto queda en `done`. Para la siguiente funcionalidad no hace falta reiniciar nada:

1. `/sdd.especificar` escribe la especificación nueva y la deja como activa.
2. Tú la apruebas en tu terminal: `fragua aprobar spec`. La aprobación de la primera no vale para la nueva.
3. `fragua step plan` (o `/sdd.planificar`, que lo ejecuta) empieza el ciclo de la nueva y avisa de que el plan, la aprobación en la conversación, las tareas generadas, la evidencia y lo que el motor anotó con la anterior no cuentan.
4. Sigue como la primera vez: plan, `fragua step tasks`, `fragua run` y `fragua step done`.

Mientras la especificación activa sea otra que la de la etapa, `fragua step` a cualquier otro paso, `fragua run` y `fragua resume` se niegan y dicen cómo empezar la nueva; `fragua status` y `fragua validate` lo muestran. Con la misma especificación no hay vuelta atrás salvo `fragua step plan --force --motivo "escribe aquí el motivo"`, que queda anotado como paso forzado. Si cambia una especificación ya recorrida y quieres rehacerla, esa es la salida (es una decisión tuya).

## 6. Qué archivos nacen en cada paso

```mermaid
flowchart LR
    P2["init"] --> F2[".claude/ .sdd/ CLAUDE.md AGENTS.md"]
    P4["constitucion"] --> F4[".sdd/memoria/constitucion.md"]
    P5["especificar"] --> F5["spec.md INDICE.md estado.json"]
    P5b["aprobar spec"] --> F5b["aprobaciones.jsonl"]
    P6["planificar"] --> F6["plan.md y ADR opcional"]
    P7["tareas"] --> F7["tareas.md y .estado-tareas.json"]
    P8["implementar"] --> F8["codigo, pruebas, .sdd/motor/"]
    P9["verificar"] --> F9["informe de verificacion"]
```

Qué se debe ver: cada paso deja uno o dos archivos de texto en `.sdd/` y solo `implementar` toca tu código. Todo lo demás se puede leer con un editor, y eso es una ventaja: el estado vive en archivos, no en una base de datos oculta. Los archivos de `init` se comprobaron; el resto sale del texto de los comandos y no se observó.

## 7. Dónde se atasca una persona nueva

Esta sección resume lo que el análisis (`docs/analisis/DOFA-2026-11-28.md`, interno, no publicado) y las ejecuciones de este capítulo encontraron. Cada punto lleva su etiqueta de certeza.

### 7.1 La constitución previa que el camino no menciona (D3)

*Actualización 2026-11-29:* en `tmp/unificar`, `/sdd.especificar` ya no se detiene: crea una constitución provisional marcada «BORRADOR — sin ratificar» (con `[FECHA_RATIFICACION]` sin rellenar; no se ratifica nada) y sigue. Sin probar dentro de Claude Code real. Lo que sigue es lo que se vio el 2026-11-28: `/sdd.especificar` sale con error si falta `.sdd/memoria/constitucion.md`. Tras `init`, esa carpeta está vacía y `/sdd.constitucion` no se instala con el perfil esencial. **Verificado** por lectura del comando y por instalación real. **Sin verificar:** qué hace el modelo dentro de Claude Code al recibir ese error. Está en el paso 4.

### 7.2 Requisitos de Docker, clave y Claude Code (D1)

Con Claude Code, una clave de Anthropic y Docker, el análisis dice que se llega al ciclo; sin alguno de los tres, no. Se comprobó directamente la parte de Docker: sin él, `fragua verificar` sale con código 4 y el ciclo también. La ayuda del programa y la documentación presentan estos requisitos, pero el README también dice «No (todavía)» a quien espera algo «no-code», mientras `/forge` se dirige al «citizen developer» y promete «yo me encargo del resto» (D12). Es un mensaje contradictorio sobre quién es el público: léelo como que **hoy hace falta cierta soltura técnica**.

Vías parciales sin clave de Anthropic (según el análisis): Ollama, el proveedor de pruebas, `--motor clasico` y `fragua verificar`. Un crítico puntuó la reproducibilidad 4 de 10; es una opinión, no un dato.

### 7.3 Dos nombres para lo mismo: FORGE y Fragua

El proyecto cambió de nombre. Lo que se vio en las salidas reales:

- La ayuda dice «Fragua — CLI» y explica que «forge» sigue funcionando.
- El instalador imprime un recuadro «FORGE instalado» y `fragua status` se titula «FORGE — Estado del pipeline».
- El repositorio sigue llamándose `FORGE`, el archivo de configuración mezcla `forge.config.json` y `.sdd/sdd.config.yaml`, y un comando del texto de `/sdd.planificar` lee `forge.config.json`.

No rompe nada, pero **buscar ayuda en Internet con el nombre equivocado te lleva a otro sitio**: `npx forge` descarga otro paquete (el README lo avisa).

### 7.4 Ayuda incompleta o desactualizada (D6)

Comprobado en las ejecuciones:

- `fragua --help` **no lista `fragua aprobar`**, aunque es obligatorio para planificar. Hay que saber que existe por la guía.
- El mensaje de `aprobar` manda a `/sdd.diseñar`, que no está en tu menú y no es el camino documentado.
- Hasta el 2026-11-28, `fragua --help` recomendaba `{"command":"npx","args":["forge","mcp"]}` para configurar el servidor MCP, con el riesgo de cadena de suministro que describe A7 (el paquete no estaba publicado en esa fecha). El 2026-11-29 la ayuda ya no lo recomienda (`tmp/unificar`, fase 2B), pero varios documentos siguen usando `npx fragua …`.
- **`fragua init --help` (y `update`, `verificar`, `ui`) ya muestra su ayuda.** Hasta el 2026-11-28 `init --help` **instalaba 161 archivos** en la carpeta actual, `verificar --help` respondía «Opción desconocida» y `ui --help` arrancaba el panel (D16). Corregido en `tmp/unificar` (comprobado el 2026-11-29 en una carpeta vacía: imprime el uso y no crea nada); en una versión anterior, no ejecutes `init --help` dentro de un repositorio que te importe.
- Según el análisis, la ayuda `/sdd.ayuda` enseña una sintaxis que ya no existe. No se ejecutó aquí; está en el perfil completo.
- Cifras viejas en la documentación (24 frente a 53 especificaciones, y otras). No te afectan para empezar, pero indican que no todo está al día.

### 7.5 Otros tropiezos reales

| Tropiezo | Etiqueta | Dónde |
|---|---|---|
| Guardián roto tras `init` en proyectos `commonjs` (lo que crea `npm init -y`) | Verificado aquí el 2026-11-28; **corregido e integrado en `tmp/unificar`** (D2), sin publicar | Paso 3 |
| `aprobar spec` buscaba `spec_activa`, el comando escribe `especificacion_activa` | Simulado; **corregido en `tmp/unificar`** (`9b25e8b`); falta ver qué escribe el modelo real | Paso 5 |
| `run` y `resume` fallan sin `npm install` | Ejecutado | Paso 8 |
| La integración publicada el 2026-11-28 tenía la CI en rojo (D13, fixtures de prueba) | Declarado por el análisis; reparado solo en local, CI sin verificar | Paso 8 |
| `fragua ui` no arrancaba en Windows (D7) | Declarado por el análisis; corregido en `tmp/unificar` | Paso 8 |
| `doctor` mostraba varios avisos que no importan | Ejecutado el 2026-11-28 (6 problemas); tras la fase 2D, una instalación limpia solo avisa de la clave y, a veces, de Docker lento | Paso 3 |
| El texto de `/sdd.planificar` repite números de paso | Lectura del comando | Paso 6 |
| `/sdd.verificar` y `/sdd.constitucion` fuera del perfil esencial | Ejecutado (comprobado con `init`) | Pasos 4 y 9 |
| La guía de recuperación (`QUE-PASA-SI-FALLA.md`) habla de Vercel y GitHub y describe comportamientos sin probar de extremo a extremo | Lectura; el propio documento lo declara | Sección 8 |

### 7.6 Lo que se espera de ti, y cuánto cuesta

El propio proyecto pone la advertencia: «Tiempo medido: pendiente». El nombre del archivo, `PRIMEROS-15-MINUTOS.md`, expresa un objetivo: **esa cifra no se ha medido** (lo dice la propia guía). Para una persona nueva, con la constitución, la instalación y las aprobaciones, cuenta con bastante más; no hay medición que cite.

## 8. Si algo sale mal

El documento `QUE-PASA-SI-FALLA.md` empieza por una premisa que merece subrayarse: **Fragua no guarda tu código por su cuenta; lo que te permite volver atrás es Git**. Tres hábitos que salen de ahí:

1. `git init` y un commit **antes** de `fragua init` y otro antes de `/sdd.implementar`.
2. Si tienes dudas, `fragua status` y `fragua doctor`. Pásaselos a Claude Code junto con `.sdd/`.
3. Para saber qué falló en el ciclo: `.sdd/motor/` y `fragua logs --last 20` (consumo de tokens).

Aviso de lectura: algunas secciones de esa guía (despliegue en Vercel, GitHub) describen comportamientos esperados que, según su propio texto, no se ejecutaron de extremo a extremo.

### Tabla de síntomas

Los mensajes son los de la fecha de esta guía; si tu versión es otra, los de [TROUBLESHOOTING.md](../TROUBLESHOOTING.md) mandan.

| Síntoma | Causa | Arreglo |
|---|---|---|
| `Aprobar exige un terminal interactivo real (stdin y stdout deben ser un TTY) y que una persona teclee el código que se muestra.` | Se lanzó `fragua aprobar` desde un agente, un script o la integración continua | Ejecútalo tú, en tu propia terminal |
| `La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec` | La spec no está aprobada o cambió después de aprobarla | `fragua aprobar spec` en una terminal real |
| `Transición inválida: discovery → spec. Transiciones válidas desde discovery: [ir]` | Intentaste saltarte una etapa con `fragua step` | Sigue la línea «Siguiente paso» de `fragua status`; `--force --motivo` existe pero deja constancia |
| `INFRAESTRUCTURA: no se pudo ejecutar el aislamiento; no se ejecutó nada en tu equipo.` (salida 4 de `fragua verificar`) | Docker no está disponible | Abre Docker Desktop y repite; o, para `fragua run`, decide `pruebas_en: equipo` sabiendo que no hay aislamiento |
| `Cannot find package 'acorn'` al ejecutar `fragua run` o `resume` | El repositorio se usó sin `npm install` | Instala las dependencias; solo ocurrió porque esta guía trabajó sin ellas |
| `Falta la clave del proveedor de modelos` (salida 6 de `run`/`resume`) | La clave del proveedor elegido no está en tu entorno | Defínela en tu entorno; no se llamó a ningún modelo |

## 9. Flujo de una aprobación

Las dos aprobaciones del recorrido tienen mecanismos distintos. Este diagrama sigue la de la spec, que es la más estricta.

```mermaid
flowchart TD
    A["Spec escrita en borrador"] --> B["Persona abre una terminal real"]
    B --> C["fragua aprobar spec"]
    C --> D{"Hay spec activa en estado.json?"}
    D -- "no" --> E["Aviso y fin, no se registra nada"]
    D -- "si" --> F{"stdin y stdout son un terminal real?"}
    F -- "no: agente, script o CI" --> G["Rechazo, sin forma de saltarlo"]
    F -- "si" --> H["Muestra codigo de un solo uso"]
    H --> I["Persona teclea el codigo"]
    I --> J["Registro firmado en aprobaciones.jsonl con el hash de la spec"]
    J --> K["Se puede pasar de spec a plan"]
    K --> L{"La spec cambia despues?"}
    L -- "si" --> C
    L -- "no" --> M["Planificar"]
```

Qué se debe ver: tres rechazos posibles antes del registro (sin spec, sin terminal real, código mal tecleado) y un bucle: si editas la spec después de aprobarla, el hash ya no coincide y hay que aprobar otra vez. Las ramas «sin spec activa» y «sin terminal real» se **ejecutaron**; la rama «código tecleado» y el registro en `aprobaciones.jsonl` se leen en `cli/comandos/aprobar.js` y en `core/aprobaciones-identidad.js` y **no se ejecutaron**.

**El límite que el propio repositorio admite (D10).** La aprobación se firma con una clave local que el mismo usuario del sistema puede leer. Sirve para que un agente no apruebe por ti, no como control entre personas. Si trabajas solo, es exactamente lo que necesitas; si esperabas una firma que valga ante terceros, no lo es.

## 10. Lo que se obtiene y lo que cuesta

Balance honesto del recorrido, tal como se vio:

| Lo bueno | Lo malo |
|---|---|
| Los comandos de terminal sin modelo funcionan y sus salidas son claras: `init`, `doctor`, `status`, `step`, `validate` | El camino documentado probablemente se detiene en el primer comando de Claude Code por la constitución (D3) |
| `doctor` acaba con un «Siguiente paso» y la mayoría de los errores dicen qué hacer | `doctor` sale con 0 aunque falle, y trae avisos opcionales que asustan |
| La aprobación de la spec no se puede saltar ni delegar en un agente (comprobado) | La del plan es una respuesta conversacional que escribe un valor en un archivo |
| Ante la duda, no ejecuta fuera del contenedor y lo dice (`verificar`, código 4) | Necesita Docker, y sin él el ciclo no existe |
| Todo el estado vive en archivos de texto en `.sdd/` | Muchos archivos copiados (14 agentes, 31 skills, 52 documentos) para seis comandos |
| El ciclo decide por el código de salida de las pruebas, no por lo que diga el modelo (declarado por el texto; no observado aquí) | Hoy, la integración publicada tiene la CI en rojo y el ciclo podría no arrancar |
| Metodología completa en español | Mezcla de nombres FORGE y Fragua, y ayuda que no lista `aprobar` |

## 11. Resumen de qué se ejecutó y qué no

| Paso | ¿Ejecutado? | Resultado |
|---|---|---|
| `npm init -y` | Sí | `package.json` commonjs con `npm test` que falla |
| `fragua --help` | Sí | No lista `aprobar`; mezcla `forge` y `fragua` |
| `fragua init` | Sí | 6 comandos, 14 agentes, 31 skills; `.sdd/memoria/` vacía |
| `fragua init --perfil completo` | Sí (otra carpeta) | 39 comandos, incluye constitución y verificar |
| `fragua doctor` | Sí | 6 problemas; guardián roto en proyecto commonjs; Docker apagado |
| `fragua status`, `step discovery`, `validate`, `state` | Sí | Máquina de estados funciona; `state` falla porque aún no hay `estado.json` |
| `fragua aprobar spec` | Parcial | Rechazos comprobados; aprobación con teclado real, no |
| `fragua verificar` | Sí | Código 4 sin Docker |
| `fragua run`, `fragua resume` | Sí | Se caen sin `acorn` (sin `npm install`) |
| `npm install -g .` y `git clone` | No | |
| `/sdd.constitucion`, `/sdd.especificar`, `/sdd.planificar`, `/sdd.tareas`, `/sdd.implementar`, `/sdd.verificar` | No | Descritos por el texto del comando |
| Ciclo verificado con Docker y modelo real | No | |


---
**Navegación:** [Índice](00-indice.md) · [← La estructura](02-estructura.md) · [El ciclo verificado y la seguridad →](04-ciclo-y-seguridad.md)
