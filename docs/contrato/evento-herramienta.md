# Contrato de evento de herramienta (guardián y memoria)

> Versión del contrato: 2 (spec `2026-12-02-contrato-guardian-v2`, borrador; la versión 1 sigue aceptándose) · Plan: `PLAN-AGNOSTICO.md` (documento interno, no publicado), F3 · Estado: implementado para la CLI y para Cursor, GitHub Copilot, Gemini CLI, Codex, Antigravity, Windsurf y opencode (`--anfitrion`); esquemas leídos de la documentación oficial el 2026-11-10, el 2026-12-01 y el 2026-12-03 (Antigravity); **ninguno se ha probado dentro de una sesión de su herramienta**.

Una herramienta de código que quiera usar el guardián o la memoria de Fragua traduce su evento a este JSON y lo pasa por la entrada estándar.

```
fragua guardian evaluar    # antes de ejecutar una herramienta (equivale a PreToolUse)
fragua memoria registrar   # después de ejecutarla (equivale a PostToolUse, tras escribir o editar)
```

## Evento (versión 2)

```json
{ "formato": 2, "herramienta": "escribir", "entrada": { "file_path": "src/a.js", "content": "..." }, "respuesta": "ok" }
```

| Campo | Tipo | Uso |
|---|---|---|
| `formato` | número | `2`. Obligatorio en esta versión: un evento sin `formato` es de la versión 1. Cualquier otro valor se bloquea |
| `herramienta` | string | una palabra del vocabulario (abajo). Falta o no es texto: se bloquea (`evento sin herramienta: bloqueado`) |
| `modo` | string, opcional | subtipo dentro de la palabra; uno que no se reconoce se ignora |
| `entrada` | objeto | `file_path` o `path` (escritura y lectura), `content` o `new_string` (escribir, editar), `edits` (editar varias veces), `command` (terminal), `pattern`, `glob` y `path` (buscar), `url` (web) |
| `respuesta` | string u objeto | solo para los hooks posteriores (`memoria`, `contexto`, `convenciones`) |
| `modelo` | string, opcional | el modelo que la herramienta dice usar (Codex `model`, Antigravity `modelName`); solo lo lee el hook de contexto para valorar el gasto. Sin él, se valora al precio más caro conocido |

Las claves de `entrada` son las mismas de la versión 1: solo cambió el nombre de la herramienta.

### Vocabulario

El guardián decide por estas siete palabras, no por el nombre que cada herramienta da a sus funciones:

| Palabra | Qué es | `modo` que admite | Qué evalúa el guardián |
|---|---|---|---|
| `leer` | leer un archivo | `cuaderno` | secretos y credenciales por su ruta |
| `escribir` | crear o reemplazar un archivo | — | rutas protegidas, estado del flujo, secretos en el contenido, agentes de solo lectura |
| `editar` | cambiar parte de un archivo | `multiple`, `cuaderno` | lo mismo que `escribir`, y que el archivo exista (salvo `cuaderno`) |
| `buscar` | buscar en archivos | `contenido` (ruta y `glob`), `nombre` (patrón de nombres) | que la ruta o el patrón no apunten a secretos ni credenciales. Sin `modo` se evalúa como `contenido` |
| `terminal` | ejecutar una orden | `powershell` | todas las reglas de órdenes (`evaluarComando`) |
| `web` | pedir una URL | — | sin `file://`, sin el propio equipo, sin metadatos de la nube |
| `delegar` | lanzar un subagente | — | nada: no hay regla que aplicar (límite declarado) |

Una `herramienta` fuera del vocabulario (un MCP, una búsqueda en la web) pasa sin reglas, como pasa una herramienta que no se conoce en la versión 1. **Excepción:** un nombre del contrato v1 (`Bash`, `Write`…) dentro de un evento v2 se bloquea con un motivo que dice qué palabra usar, porque dejarlo pasar abriría el guardián por un error de traducción.

## Evento (versión 1, se sigue aceptando)

```json
{ "tool_name": "Write", "tool_input": { "file_path": "src/a.js", "content": "..." }, "tool_response": "ok" }
```

`tool_name` es uno de `Write`, `Edit`, `MultiEdit`, `NotebookEdit`, `Read`, `NotebookRead`, `Grep`, `Glob`, `Bash`, `PowerShell`, `WebFetch`, `Agent` (los nombres que el contrato heredó de Claude Code), sin distinguir mayúsculas ni espacios sobrantes. `tool_response` solo para `memoria registrar`. Es lo que Claude Code manda nativo a sus hooks y lo que mandan los hooks instalados en proyectos viejos: se lee con la tabla `claude` de abajo y da el mismo veredicto que su equivalente v2. Se retira en una versión MENOR posterior a la publicación de la versión 2; mientras tanto no hay ninguna razón para migrar un hook de Claude Code.

## Una tabla por herramienta

Cada herramienta, **Claude Code incluido**, es una tabla de nombres hacia el vocabulario: `NOMBRES` de `core/instalacion/hooks-anfitrion.js`. De ella sale la tabla inversa (`nombresNativos(anfitrion, palabra)`: qué nombres usa esa herramienta para una palabra) y `fragua guardian evaluar --anfitrion <x>` traduce con ella (`traducirEventoV2`; `traducirEvento` devuelve el v1 para quien aún lo consuma). Una prueba comprueba que la tabla `claude` y la lectura del evento v1 del guardián (`guardian/shared/contrato.js`) no se separen. Fuentes leídas el 2026-12-01 (Kiro y Windsurf/opencode, el 2026-11-11):

| Palabra (`modo`) | Claude Code | Cursor (`.cursor/hooks.json`, doc hoy en Grok Build) | Codex CLI | Gemini CLI | Copilot | Windsurf | opencode |
|---|---|---|---|---|---|---|---|
| `terminal` | `Bash` | `Shell` | `Bash` | `run_shell_command` | `bash` | `exec` | `shell`, `bash` |
| `terminal` (`powershell`) | `PowerShell` | — | — | — | `powershell` | — | — |
| `leer` | `Read` | `Read` | — (lee por `Bash`) | `read_file`, `read_many_files` | `view`, `read` | `read` | `read` |
| `leer` (`cuaderno`) | `NotebookRead` | — | — | — | — | — | — |
| `escribir` | `Write` | `Write` | `apply_patch` (un evento por archivo del parche) | `write_file` | `create`, `write` | `write`, `apply_patch` | `write`, `patch` |
| `editar` | `Edit` | `Edit` | `apply_patch` (ídem) | `replace` | `edit` | `edit` | `edit` |
| `editar` (`multiple`, `cuaderno`) | `MultiEdit`, `NotebookEdit` | — | — | — | — | — | — |
| `buscar` (`contenido`) | `Grep` | `Grep` | — | — | — | — | — |
| `buscar` (`nombre`) | `Glob` | — | — | — | — | — | — |
| `web` | `WebFetch` | — | — | `web_fetch` (por el nombre, ver abajo) | — | — | — |
| `delegar` | `Agent`, `Task` | `Task` | `spawn_agent` | — | — | — | — |
| sin palabra | `WebSearch`, `mcp__*` | `Delete` (se clasifica por su entrada), `MCP:*` | `mcp__*` | `mcp_*` | — | — | — |

**Antigravity** (`.agents/hooks.json`; `toolCall.name` y `toolCall.args`, leído el 2026-12-03 en antigravity.google/docs/hooks, sin probar en la herramienta): `run_command` → `terminal` (orden en `CommandLine`), `write_file` → `escribir` (`Path`, `Content`), `edit_file` → `editar` (`Path`; el texto nuevo, `Replacement`, entra como contenido y `Target` como `old_string`), `read_file` → `leer` (`Path`), `search_web` → `web` (solo lleva `query`: no hay regla de URL), `invoke_subagent` → `delegar`. Sin palabra: `call_mcp_tool` y el resto (`list_resources`, `manage_task`…); si traen orden o ruta, se clasifican por su entrada. La documentación **no lista** herramientas de búsqueda por contenido o por nombre ni de listado de carpetas: sin confirmar que no existan.

Kiro (`.kiro/hooks/<id>.json`) tiene categorías documentadas, `read`, `write`, `shell` y `web`, que corresponden a `leer`, `escribir`, `terminal` y `web` (`NOMBRES_SIN_ADAPTADOR`); **no tiene adaptador** porque la documentación no dice qué código de salida bloquea una herramienta, y sin eso un guardián dejaría pasar todo sin avisar. `traducirEventoV2("kiro", …)` falla cerrado.

## Herramientas con otros nombres: la clasificación mira los campos

Una herramienta cuyo nombre no está en la tabla de su anfitrión no se deja pasar por llamarse distinto: se clasifica por lo que trae su entrada (`clasificarDesconocida` en `core/instalacion/hooks-anfitrion.js`), en este orden:

| Si la entrada trae… | Se evalúa como |
|---|---|
| una orden (`command`, `cmd`, `script`, `commandLine`) | `terminal` |
| ruta y `edits[]` | `editar` (`multiple`): se mira cada `new_string` |
| `notebook_path` o `new_source` | `editar` (`cuaderno`) |
| ruta y contenido | `escribir` |
| una URL (`url`, `uri`, `urls[]`) | `web`: se bloquea `file:`, el propio equipo y los metadatos de la nube; una URL pública pasa |
| solo una ruta | `leer` |
| nada de lo anterior (búsquedas, `mcp_*`) | la palabra de la tabla de Claude Code si el nombre está en ella; si no, pasa tal cual: no hay regla que aplicar |

Con `url` y ruta sin contenido se evalúa como `web`; con `url` y ruta con contenido, como `escribir` (la más estricta). El propio guardián hace una clasificación más corta con el evento que le llega sin traducir (orden → `terminal`; ruta con contenido o `edits[]` → `escribir`; solo ruta → `leer`). Las `mcp__*` no cambian de palabra: sus órdenes y rutas, reconocidas por el nombre del campo, se juzgan con las reglas de órdenes, secretos y archivos (spec `2026-12-04-guardian-escapes-y-otras-ordenes`, borrador). Es lo que el código hace hoy; **no está probado con las herramientas reales**: no se sabe si cada una envía esos nombres de campo.

## Raíz del proyecto

El guardián mide las rutas contra la raíz del proyecto: `FRAGUA_PROYECTO` (o `FORGE_PROYECTO`); si no están, la variable del anfitrión (`CLAUDE_PROJECT_DIR`, `CURSOR_PROJECT_DIR`); si las dos formas de Fragua discrepan no se elige ninguna y vale la del anfitrión. Sin ninguna variable, `fragua guardian evaluar` sube desde el directorio de trabajo hasta el primer ancestro con `.sdd`, `.fragua`, `.git` o `.claude` (ni la carpeta personal ni la carpeta temporal del sistema cuentan como raíz); si no hay ninguno, usa el directorio de trabajo. Un guardián instalado en `.claude/hooks/` sin variable toma la raíz de su ubicación. La copia autónoma (`.fragua/guardian/`) fija la raíz por su ubicación y ninguna variable la cambia.

## Identidad del agente

`FRAGUA_AGENTE` (o `FORGE_AGENTE`); si no hay, `CLAUDE_AGENT_NAME`. Si las dos formas tienen valores distintos no se elige ninguna y no hay identidad. Además cuenta el agente que nombra el evento de la herramienta (`agent_type`, si lo manda; no visto en una sesión real): solo puede añadir límites, y el contrato v2 lo conserva como campo opcional `agent_type`. Sin identidad, las guardas de agentes de solo lectura quedan **desactivadas** y el guardián lo avisa.

## Códigos de salida (son contrato)

| Código | Significado |
|---|---|
| 0 | permitir. En Claude Code, si la orden borra datos, sube, publica o despliega y el modo de permisos pregunta (`default`, `acceptEdits` o `plan`), la salida estándar lleva `hookSpecificOutput.permissionDecision: "ask"`: decide la persona. En cualquier otro caso esas órdenes se bloquean con 2 |
| 2 | bloquear; el motivo va por la salida de error. También si el evento no es JSON o está vacío, si `--anfitrion` no se reconoce, o si el guardián no puede ejecutarse (falla cerrado en todos los casos) |
| 1 | uso incorrecto: subcomando desconocido (no es una evaluación). `fragua memoria registrar` no es una barrera y devuelve 1 ante un evento que no es JSON |

**Antigravity es la excepción** (adaptador de salida, `adaptarSalida` de `core/instalacion/hooks-anfitrion.js`; la semántica de cada herramienta es `perfil.hooks.bloqueo`): según el spike, un código de salida distinto de 0 se registra y se **ignora** (falla abierto; la página de hooks leída el 2026-12-03 no lo menciona). Para él el guardián bloquea imprimiendo `{"decision":"deny","reason":"…"}` por la salida estándar y saliendo con **0**, y permite con `{"decision":"allow"}` y 0; esto vale para todos los caminos de bloqueo de `entrada.js` y de `fragua guardian evaluar --anfitrion antigravity` (copia dañada, argumento desconocido, JSON inválido, error inesperado). Los hooks posteriores de Antigravity imprimen `{}` y 0. Un hook posterior nunca sale con 2 en ninguna herramienta (en Gemini y Codex reemplazaría el resultado de la herramienta): el 2 pasa a 0.
## Otras herramientas (`--anfitrion`)

`fragua guardian evaluar --anfitrion cursor|copilot|gemini|codex|antigravity|windsurf|opencode` recibe el evento propio de la herramienta y lo traduce a este contrato (`core/instalacion/hooks-anfitrion.js`; el guardián recibe el evento v2). Un parche `apply_patch` de Codex se evalúa como una escritura por cada archivo que toca. Un evento nativo de Claude Code (`--anfitrion claude`, el valor por defecto) entra tal cual y el guardián lo lee como v1. Dentro de un anfitrión conocido, una *herramienta* cuyo nombre no está en la tabla se clasifica por su entrada: con `command`, `cmd`, `script` o `commandLine` se evalúa como `terminal`; con ruta (`file_path`, `path`, `filePath`, `absolute_path` o una clave que hable de ruta o archivo) y contenido, como `escribir`; con solo ruta, como `leer`. Una herramienta sin orden ni ruta cuyo nombre es uno de la tabla `claude` sin distinguir mayúsculas (`glob`, `web_fetch`) toma esa palabra. La orden puede venir como texto o como lista de textos (`["bash", "-lc", "rm -rf /"]`, que se une con espacios), con nombre conocido o desconocido; en una herramienta desconocida, la orden o la ruta se buscan hasta dos niveles más adentro. La que no trae ni orden ni ruta pasa tal cual: no hay regla que aplicarle (desde el 2026-11-11; antes toda herramienta no reconocida pasaba, y hasta el 2026-11-24 una orden en lista también). Un *anfitrión* que no se reconoce no se evalúa «sin reglas»: falla cerrado (código 2). Si el evento no es JSON, falla cerrado (código 2).

## Orden autónoma (guardián en el proyecto)

Con `init --con-hooks`, el hook de cada herramienta ejecuta una copia del guardián sellada dentro del proyecto (specs `guardian-autonomo` y `2026-12-02-guardian-correcciones-de-auditoria`, borradores; ADR-39 y ADR-49 en propuesta). La orden registrada es `node -e "<localizador>" fragua --anfitrion <x> [--salida-json] [--memoria | --contexto | --convenciones] [--agente <nombre>]`: el localizador sube desde la carpeta de la sesión (antes, desde la variable de raíz de la herramienta si la documenta) hasta `.fragua/guardian/entrada.js`, lo carga en el mismo proceso y, si no lo halla, bloquea. `--salida-json` (Codex) entrega el bloqueo como `hookSpecificOutput.permissionDecision: "deny"` con código 0, porque en Windows Codex lanza el hook con PowerShell, que pierde el código 2. opencode ejecuta `entrada.js` desde su plugin, anclado por la ubicación del plugin. Sin modo es el guardián; `--memoria`, `--contexto` (`context-manager.js`: avisos de tamaño y gasto) y `--convenciones` (`post-write-conventions.js`) son los hooks posteriores, con el mismo traductor y la misma copia (spec `2026-12-03-hooks-y-guardian-neutrales`, borrador). Recibe el mismo evento, aplica la misma traducción y devuelve el mismo resultado (0 permitir, 2 bloquear; con Antigravity y con `--salida-json`, la denegación por la salida y 0): `fragua guardian evaluar` sigue existiendo, sin `--salida-json`. `entrada.js` bloquea si la copia está incompleta, alterada o sin sello; una copia vieja pero íntegra funciona. La forma de la orden está probada por simulación (`cmd.exe`, Bash, Windows PowerShell 5.1) y con el ejecutor de hooks de Gemini CLI; **sin verificar dentro de ninguna herramienta:** directorio de trabajo con que lanza el hook, intérprete (el de Windsurf en Windows) y `PATH`.

## Archivos protegidos

El guardián bloquea cualquier escritura, movimiento o borrado del agente sobre lo que decide qué se ejecuta: el registro del guardián y lo que puede apagarlo (`.claude/settings*`, `.claude/hooks/`, `.codex/hooks.json`, `.agents/hooks.json`, `.cursor/hooks.json`, `.gemini/settings*`, `.devin/hooks*` y `.devin/config*.json`, `.github/copilot/settings*.json`, `.opencode/plugins/`, `.opencode/plugin/`; `.codex/config.toml` y la copia `.fragua/guardian*` a cualquier profundidad), las declaraciones MCP `.agents/mcp_config.json`, `.kiro/settings/mcp.json`, `.cursor/mcp.json` y `.devin/mcp_config*.json`, las carpetas de agentes, comandos, skills y hooks de cada perfil, los archivos del guardián del paquete, `.git/`, `.sdd/execution-level.json`, `.sdd/aprobaciones.jsonl`, `.sdd/ejemplos/` y `.sdd/historial/`, y las carpetas que contienen todo ello cuando se borran o mueven (también tras un `cd`). Se comparan sin distinguir mayúsculas, con cualquier tipo de barra, sin `./`, resolviendo `..` y sin flujos NTFS (`:flujo`) ni puntos o espacios finales. Siguen editables `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.mcp.json`, `opencode.json` (el archivo general de opencode; protegerlo está pendiente de decisión) y lo que la tabla de perfiles no describe (`.vscode/mcp.json`). `FRAGUA_EDITAR_GUARDIAN=1` (o `FORGE_EDITAR_GUARDIAN=1`), fijada por el dueño y no por el agente, lo permite. Una prueba compara la lista con la tabla de perfiles (`tests/guardian-rutas-de-herramientas.test.js`).

## Memoria y MCP

`fragua memoria registrar --anfitrion <x>` traduce el evento posterior a la herramienta y sale siempre con 0, también si el evento está roto: la memoria nunca bloquea. Cuando la llama otra herramienta (`FRAGUA_ANFITRION` distinto de `claude`, que fijan `fragua memoria registrar --anfitrion <x>` y `.fragua/guardian/entrada.js`), no lee ni escribe en `~/.claude/projects/` (el directorio global de Claude Code). El servidor MCP, con `--perfil guardian`, expone `guardian_evaluar` como herramienta consultiva (el modelo puede no llamarla).

## Alcance honesto

- Es **la misma lógica** que los hooks que registra `fragua init`: la orden ejecuta `guardian/pre-tool-guard.js` y `agent-memory.js`. No hay reglas duplicadas.
- Solo es **impuesto** si la herramienta llama a la orden en un hook que pueda bloquear. Llamada a mano o desde un modelo, es **consultivo**.
- Requiere Node 20 o superior.
- La herramienta MCP `guardian_evaluar` vive en un perfil aparte (`guardian`): el perfil `verificacion` expone únicamente `verificar` y se mantiene así.
