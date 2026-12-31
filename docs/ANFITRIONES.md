# Anfitriones: qué recibe cada herramienta de código

> Tipo: Referencia · Última revisión: 2026-12-30 (instalación, gancho de fin de turno y diagnóstico, contra el código de la 5.0.0-beta.4); 2026-12-05 (opencode, Copilot, Cursor, Devin, Kiro, Zed y Goose: [COMPATIBILIDAD.md](COMPATIBILIDAD.md)) · Origen: `PLAN-AGNOSTICO.md` (documento interno, no publicado), specs del 2026-12-03 y las cuatro correcciones de la auditoría del 2026-12-02 en `.sdd/especificaciones/` (borradores, sin aprobar)

> **Estado (2026-12-09): vigente.** Mientras no haya una sesión real registrada, todas las herramientas, también las dos objetivo, son experimentales ([tabla generada](SOPORTE-POR-HERRAMIENTA.md)). Las herramientas objetivo de esta beta son **Claude Code y Codex CLI**. Las demás (Antigravity, Gemini CLI, opencode, GitHub Copilot, Cursor, Windsurf/Devin, Kiro, Zed, Goose y las carpetas común y genérica) son **experimentales o no se han probado en una sesión real**. **Ninguna** está probada de extremo a extremo con un modelo. Resumen por herramienta: [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md). Si algo difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda ese.

Un **anfitrión** es la herramienta de código donde se usa Fragua (Claude Code, Codex, Gemini CLI, Antigravity…). El motor (`fragua run`, `resume`, `verificar`, el servidor MCP) no depende de ninguno. Lo que cambia entre anfitriones es la capa de metodología, y los datos que cambian entre herramientas están en **una tabla**: [`core/enrutador/perfiles.js`](../core/enrutador/perfiles.js) (ADR-48, propuesta). El instalador y `fragua doctor` preguntan al perfil, no comparan con una herramienta concreta. Los hooks y la conversión de agentes tienen además código propio por herramienta (ver «Dependencias de Claude Code que no se pueden eliminar»).

**Plataforma:** todo lo que dice esta página se refiere a Windows 10 y 11, la única plataforma admitida en esta versión (ADR-43, propuesta). En Linux es experimental y en macOS está sin probar.

## Qué depende de la herramienta y qué no

Tres niveles, de más a menos independiente de la herramienta. **Ninguna herramienta está probada de extremo a extremo con un modelo en esta versión.** Con Codex CLI 0.172.0 y Gemini CLI 0.71.1 instalados se comprobó, sin modelo, que descubren las skills, arrancan o conectan el servidor MCP y registran los hooks; Antigravity, Cursor y las demás no se probaron.

| Nivel | Qué es | Estado fuera de Claude Code |
|---|---|---|
| **Motor** | `fragua run`, `resume`, `verificar`, el servidor MCP y la API HTTP. El ciclo verificado y el aislamiento con Docker | No depende de la herramienta de código: es la orden de terminal. Solo Anthropic está probado con llamadas reales, en ejecuciones sueltas; OpenAI y Ollama, contra servidores falsos |
| **Metodología** | Comandos, agentes y skills | Una fuente neutral y una variante por herramienta: Claude Code recibe comandos y subagentes; Gemini CLI, comandos `.toml`, skills y agentes; Codex, Antigravity y las demás, skills, roles `rol-*` y agentes nativos donde su formato está confirmado. Sin subagentes, un rol se ejecuta en la misma conversación |
| **Guardián** | Reglas que intentan bloquear comandos destructivos, lecturas de secretos y escrituras de agentes de solo lectura | Por hooks. En Claude Code, Codex, Antigravity y opencode `init` lo registra sin pedirlo; en Gemini CLI, Copilot, Cursor y Windsurf, con `--con-hooks`. Gemini CLI y Windsurf **fallan abiertos**; en Codex y Antigravity la herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar `node`, la acción pasa. Kiro, Zed y Goose no tienen guardián. Es una red de seguridad, no un límite: se puede esquivar y en Claude Code solo se le vio bloquear sin interfaz; en las demás herramientas no se ha visto |

## Tres niveles de verificación

| Nivel | Qué significa |
|---|---|
| **Real** | La herramienta instalada en una máquina leyó o arrancó lo que instala Fragua (sin consumir modelo) |
| **Simulación** | Una prueba ejecuta la orden que quedó registrada, con eventos de la forma que la herramienta documenta. No interviene la herramienta |
| **Documentación** | Sale de la documentación oficial de la herramienta. Nadie lo ha visto funcionar |

**Ninguna herramienta está probada de extremo a extremo con un modelo**: en la máquina de pruebas ni Codex ni Gemini CLI estaban autenticados, Claude Code no está en la consola y Antigravity, Cursor y las demás no están instaladas. Lo comprobado en real, orden por orden, está en [`2026-12-03-pruebas-por-anfitrion/verificacion.md`](https://github.com/carlos060798/FORGE/blob/main/.sdd/especificaciones/2026-12-03-pruebas-por-anfitrion/verificacion.md).

## Instalar

```
fragua init --integracion <clave[,clave...]> [--con-hooks | --sin-hooks] [--con-mcp] [--ruta tecnico] [--global]
```

- **Guardián y MCP sin pedirlo** en Claude Code, Codex, Antigravity y opencode, al instalar en el proyecto; `--sin-hooks` evita las dos cosas. En las demás herramientas hacen falta `--con-hooks` y `--con-mcp`. Con `--global` no cambia nada.
- **Comprobar al terminar** (opcional, apagado): en Claude Code y Codex, `--comprobar-al-terminar` registra un gancho `Stop` que comprueba el cambio cuando el asistente dice que ha acabado. Lo activa una persona y no se ha probado en una sesión real ([referencia](referencia-cli.md#comprobar-cuando-el-asistente-termina)).
- **Varias a la vez**, y acumulan: instalar otra después no quita la anterior y `fragua update` actualiza todas.
- **Sin `--integracion`**: se usan las guardadas; si no hay, las que digan las carpetas del proyecto (`.claude/`, `.codex/`, `.gemini/`, `.cursor/`…); sin ninguna señal, Claude Code (comportamiento anterior, y se dice).
- **Siempre**: `.sdd/` con la misma configuración, sea cual sea la herramienta, y `AGENTS.md`.
- **Carpeta compartida**: Codex, Antigravity, Zed y Goose usan `.agents/skills/`; Gemini CLI, Copilot, Cursor, Devin y opencode también la leen, así que si ya se instala para otra no reciben una segunda copia. Con varias en la misma carpeta se genera una sola variante, sin prefijo de invocación ni campos propios de una.
- **Skills repetidas**: Copilot, Cursor, Devin y Goose leen además la carpeta de Claude Code (y la CLI de Devin otras), que Fragua no comparte con ellas porque Claude Code recibe comandos en vez de skills. Si se instalan juntas, `init` y `update` lo avisan con las carpetas; opencode y Kiro documentan cuál usan y no se avisa.
- **Lo que se avisa de cada una**: Zed no recibe guardián ni servidor MCP y usa solo el primer archivo de instrucciones que encuentre (si hay `.rules`, `.cursorrules` u otro anterior en su lista, no lee `AGENTS.md`); Devin carga además, por defecto, los hooks de `.claude/settings.json`.
- **`--global`**: Claude Code (`~/.claude`), Codex (`~/.agents`, `~/.codex/agents`), Gemini CLI (`~/.gemini`) y Antigravity (`~/.gemini/config`). En las demás Fragua todavía no instala en la carpeta personal y se dice. En global no se registran hooks (salvo Claude Code) ni MCP.
- **Plugin de Claude Code** (sin `fragua init`): trae skills, comandos, agentes, el servidor MCP y, desde el 2026-12-02, los hooks (`hooks/hooks.json`: guardián antes de cada herramienta; memoria, contexto y convenciones después). El guardián del plugin actúa en todos los proyectos donde el plugin esté activo, también en los que no usan Fragua (allí no crea archivos). No pone la orden `fragua` en el `PATH`.

## Herramientas con guardián y MCP por defecto

`fragua init` registra sin pedirlo el guardián y el servidor MCP en estas cuatro herramientas. **Claude Code y Codex CLI son las herramientas objetivo de esta beta. Antigravity y opencode son experimentales**: no estaban instaladas en la máquina de pruebas y solo se ejecutó la orden registrada con eventos construidos. La última columna la rellena el dueño al probar con la herramienta real y un modelo, siguiendo `PRUEBAS-DEL-DUENO.md` (documento interno, no publicado). Una celda vacía significa **sin probar**; hoy están vacías las cuatro.

| Herramienta | Se instala con `init` | Si el guardián falla o tarda | `fragua guardian probar` (simulación) | Probado por el dueño (fecha y versión) |
|---|---|---|---|---|
| Claude Code | guardián y MCP | bloquea | bloquea `.env` y `rm -rf` con código 2 | |
| Codex CLI | guardián y MCP | bloquea con `permissionDecision: "deny"`; si la herramienta no llega a lanzar el programa (falta `node`), **deja pasar** | bloquea los dos casos | |
| Antigravity | guardián y MCP | bloquea con `{"decision":"deny"}`; si la herramienta no llega a lanzar el programa, **deja pasar** | bloquea los dos casos | |
| opencode | guardián (extensión) y MCP | lanza una excepción dentro del hook; si la extensión no carga o está excluida, **no hay guardián** | bloquea los dos casos | |

`fragua guardian probar` envía dos acciones simuladas a lo que quedó registrado en el proyecto. No prueba que la herramienta cargue el hook ni que respete la respuesta.

## Matriz

«Con `--con-hooks`» y «con `--con-mcp`» indican que no se escribe sin pedirlo; «por defecto», que `init` lo escribe salvo con `--sin-hooks`.

| Herramienta (clave) | Skills | Comandos | Agentes nativos | Guardián (si el hook falla) | Tras la herramienta | MCP (`--con-mcp`) | Instrucciones |
|---|---|---|---|---|---|---|---|
| Claude Code (`claude`) | `.claude/skills` | `.claude/commands` (Markdown) | `.claude/agents` | siempre, `.claude/settings.json` (cerrado); el plugin, con `hooks/hooks.json` | memoria, contexto, convenciones | `.mcp.json` | `CLAUDE.md` con `@AGENTS.md` |
| Codex CLI (`codex`) | `.agents/skills` | las skills | `.codex/agents` (TOML) | por defecto, `.codex/hooks.json` (error o tiempo agotado del guardián: bloquea; **abierto** si el programa no llega a lanzarse) | los tres | `.codex/config.toml` | `AGENTS.md` |
| Gemini CLI (`gemini`) | `.gemini/skills` o `.agents/skills` | `.gemini/commands/*.toml` (`/sdd:planificar`) | `.gemini/agents` | con `--con-hooks`, `.gemini/settings.json` (**abierto**) | los tres | `.gemini/settings.json` | `context.fileName` añade `AGENTS.md` |
| Antigravity (`antigravity`) | `.agents/skills` | las skills | `.agents/agents` | por defecto, `.agents/hooks.json` (bloquea con JSON `deny` y salida 0, también ante error o tiempo agotado; **abierto** si el programa no llega a lanzarse) | memoria, convenciones | `.agents/mcp_config.json` | `AGENTS.md` |
| GitHub Copilot (`copilot`) | `.github/skills` o `.agents/skills` | las skills | `.github/agents` | con `--con-hooks`, `.github/hooks/fragua-guardian.json` (cerrado ante error) | los tres | `.mcp.json` | `AGENTS.md` |
| Cursor (`cursor`) | `.cursor/skills` o `.agents/skills` | las skills | `.cursor/agents` | con `--con-hooks`, `.cursor/hooks.json` (cerrado, `failClosed`) | memoria, convenciones | `.cursor/mcp.json` | `AGENTS.md` |
| Windsurf, hoy Devin (`windsurf`) | `.devin/skills` o `.agents/skills` | las skills | no (formato sin confirmar) | con `--con-hooks`, `.devin/hooks.v1.json` (**abierto**) | los tres | `.devin/mcp_config.json` (solo stdio) | `AGENTS.md` |
| opencode (`opencode`) | `.opencode/skills` o `.agents/skills` | las skills | `.opencode/agents` | por defecto, extensión (cerrado dentro del hook; si no carga o se desactiva, **sin guardián**) | memoria, contexto y convenciones (la extensión; nunca bloquean). Solo la versión 2 informa del agente: ahí se aplican además las reglas de solo lectura. Sin confirmar en la herramienta, igual que el paso de las llamadas de subagentes por los hooks | `opencode.json` | `AGENTS.md` |
| Kiro (`kiro`) | `.kiro/skills` | las skills | `.kiro/agents` (JSON) | **sin adaptador** | no | `.kiro/settings/mcp.json` | `AGENTS.md` |
| Zed (`zed`) | `.agents/skills` | las skills | no | sin adaptador | no | no se escribe (muestra `context_servers`) | `AGENTS.md` solo si no hay otro anterior en su lista |
| Goose (`goose`) | `.agents/skills` | las skills | no | sin adaptador | no | no se escribe (muestra la forma de su `config.yaml`) | `AGENTS.md` |
| Carpeta común (`agents`) y genérica (`generica`) | `.agents/skills` o la de `--carpeta-skills` | las skills | no | no | no | no | `AGENTS.md` |

Sin un archivo de proyecto confirmado, `--con-mcp` **no escribe ningún archivo**: imprime un fragmento marcado «sin confirmar», con la forma documentada de la herramienta donde la hay (Zed, Goose). Los archivos MCP de Copilot, Cursor, Devin y opencode siguen la documentación leída el 2026-12-05 y no se han probado en la herramienta.

## Qué está verificado, por herramienta

| Herramienta | Real (sin modelo) | Simulación | Solo documentación |
|---|---|---|---|
| Codex CLI 0.172.0 | Lista las skills instaladas (el 2026-12-02, con el paquete de entonces; la cantidad de hoy es otra), incluye `AGENTS.md` y los agentes como roles en su contexto; descubre los hooks de `.codex/hooks.json`, también al abrir desde una subcarpeta (estado `untrusted`: **la persona debe aprobarlos**); `codex mcp list` muestra `fragua` con el proyecto de confianza y su `app-server` arranca el servidor (`ready`), por stdio y por HTTP | La orden registrada bloquea leer y escribir `.env` y deja pasar lo inofensivo, también con la forma de lanzar de Codex en Windows (PowerShell), donde el bloqueo va como `permissionDecision: "deny"` | Que ejecute el guardián en una sesión aprobada. Que lance el hook con PowerShell sale de su código publicado, no de una sesión |
| Gemini CLI 0.71.1 | `gemini skills list`: las habilitó sin conflictos (el 2026-12-02, con el paquete de entonces); `gemini mcp list`: `fragua` conectado por stdio (carpeta de confianza) y por HTTP; inicializa su registro de hooks con las entradas de Fragua; su ejecutor de hooks ejecuta la orden registrada y bloquea desde la raíz, una subcarpeta y fuera del proyecto; su lector leyó los comandos `.toml` | La orden registrada decide como debe ante sus eventos | Comandos `/sdd:*` en `/help`, hooks y agentes dentro de una sesión |
| Claude Code | `claude plugin validate` (2.1.334) sobre el paquete: pasa con avisos y lista los cuatro hooks ([verificación](https://github.com/carlos060798/FORGE/blob/main/.sdd/especificaciones/2026-12-02-guardian-correcciones-de-auditoria/verificacion.md)) | La orden registrada en `settings.json` y la del plugin bloquean y dejan pasar; el servidor MCP declarado responde `tools/list` | Sesión real con esta versión; instalar el plugin desde un marketplace; `onFailure` (exige Claude Code 2.1.295) |
| Antigravity | **nada: no está instalado** | La orden registrada devuelve `deny` en JSON ante `cat .env` y escribir `.env`, y `allow` ante lo inofensivo | Todo lo demás, incluido qué hace con un código de salida distinto de 0 |
| Cursor, Copilot, Windsurf | nada | La orden registrada localiza el guardián desde la raíz y una subcarpeta (`cmd.exe`, Bash y, salvo Windsurf, Windows PowerShell 5.1) y decide como debe ante sus eventos | Todo lo demás, incluido el intérprete con que Windsurf lanza el hook en Windows (si fuera PowerShell, el bloqueo se perdería) |
| opencode | nada | La extensión generada, cargada por un doble de los dos cargadores (versiones 2.4.5 y 1.19.6 de su código publicado), bloquea lo que el guardián bloquea y deja pasar lo inofensivo | Que la herramienta instalada la cargue y la llame así |
| Kiro, Zed, Goose | nada | nada (sin guardián) | Skills y rutas |

## Aprobaciones que cada herramienta exige

Fragua no aprueba nada por nadie ni activa opciones que salten la confianza (`trust`, `autoApprove`). Quien actualice una instalación anterior (`fragua update`) tendrá que volver a aprobar el hook en Codex y Gemini CLI: la orden cambió.

| Herramienta | Qué tiene que hacer la persona |
|---|---|
| Claude Code | Aprobar el servidor de `.mcp.json` en una sesión interactiva (en modo no interactivo lo carga **sin preguntar**: tenlo en cuenta antes de `--con-mcp` en un proyecto compartido) |
| Codex CLI | Marcar el proyecto como de confianza y revisar y aprobar cada hook |
| Gemini CLI | Marcar la carpeta como de confianza; revisar los hooks (`/hooks`) |
| Antigravity | La documentación leída no describe aprobación: comprobar en la herramienta que hook y servidor figuran activos |

## La orden del hook y lo que protege

- La orden registrada en Cursor, Copilot, Gemini CLI, Codex, Antigravity y Windsurf es un programa corto de `node` que localiza `.fragua/guardian/` subiendo desde la carpeta de la sesión (antes, desde la raíz que la herramienta diga en una variable); opencode lo hace por la ubicación de su extensión. Si no la encuentra, bloquea. Límite sin corregir (GU-8): en Codex, Antigravity y Gemini CLI, una subcarpeta puede traer su propia copia de `.fragua/guardian/` y, si la sesión trabaja desde ahí, se ejecuta esa; detalle en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md). En Codex el bloqueo se entrega como `permissionDecision: "deny"`.
- El agente no puede reescribir lo que decide qué se ejecuta en cada herramienta: registro e interruptores de hooks (`.codex/config.toml` a cualquier profundidad incluido), las declaraciones MCP de Antigravity, Kiro, Cursor y Devin y las carpetas de agentes, comandos, skills y hooks de cada perfil. Siguen editables `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.mcp.json` (que también lee Copilot), `opencode.json` (que además puede desactivar la extensión del guardián), `.vscode/mcp.json` y la configuración personal fuera del proyecto (salvo `.codex/config.toml`). Verificado por prueba sobre las reglas; no en las herramientas.

## Lo que dicen los textos instalados

- Las skills instaladas fuera de Claude Code llevan una nota generada del perfil: cómo se invocan los comandos, si hay agentes nativos y qué guardián y hooks posteriores quedaron registrados. Verificado por prueba sobre los archivos escritos (Codex, Gemini CLI, Zed); que la herramienta los use **no** está verificado.
- `fragua doctor` nombra las herramientas instaladas, lee los servidores MCP del archivo de cada una y escribe los comandos como cada una los invoca (probado con Codex y, la función, sobre los 13 perfiles).
- Cada comando del perfil esencial dice qué hacer cuando cita una orden que no está instalada. Comprobado por texto en instalaciones para Claude Code, Codex y Gemini CLI; no en una sesión.
- Los apartados cuyo título nombra varias herramientas (`En Gemini CLI y Antigravity`) solo se instalan en esas herramientas y en las carpetas compartidas.
- Las skills `github-connect` y `vercel-deploy` publican solo tras una segunda ejecución con confirmación. Los guiones necesitan bash; probados con dobles en Windows (bash de Git), sin probar en Linux ni macOS ni contra los servicios reales.
- `.sdd/docs/` contiene solo la documentación de usuario.

## Límites fuera de Claude Code

- **El guardián es una red, no un límite**: en Gemini CLI, Copilot, Cursor y Windsurf solo existe con `--con-hooks`, y sin guardián las reglas de `AGENTS.md` se piden al modelo. Donde la herramienta **falla abierto** es consultivo: en Gemini CLI y Windsurf, si `node` no arranca o el hook agota su tiempo, la acción continúa. En Codex y Antigravity, la herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar `node`, la acción pasa. El programa registrado se corta a los 20 segundos. Si `node` arranca y no encuentra la copia del guardián, la orden bloquea. Lo que no depende de la herramienta es el aislamiento del ciclo verificado (solo si la especificación elige `pruebas_en: docker`) y el servidor MCP con perfil `verificacion`; Docker real solo se ha medido en Windows 11.
- **`guardian probar` y `doctor` no ejecutan un guardián ajeno**: solo lanzan el script del guardián del proyecto si él y los archivos que carga son, byte a byte, los del paquete instalado (ni con el sello rehecho). Una instalación de una versión anterior sale con 1 y pide `fragua update`; sigue protegiendo mientras tanto, pero no se prueba.
- **Subagentes de solo lectura en opencode**: en opencode el guardián es una extensión y no está confirmado que vea las llamadas que hace un subagente (fallo de la herramienta citado en la auditoría del 2026-12-05 y no comprobado aquí). Por eso, en opencode todo agente nativo de solo lectura lleva el deny de edición y de terminal en el archivo del agente, en las dos formas de permiso (`permissions` en la versión 2, `permission` en la 1), **también `revisor` e `investigador`**, que en las demás herramientas conservan la terminal (el primero para ejecutar las pruebas, el segundo para consultar versiones); `revisor` informa entonces «pruebas no ejecutadas» y revisa por lectura. Lo que hay es prueba de que el deny **queda escrito** en el archivo generado (`tests/agentes-nativos.test.js`); **no se ha probado en opencode real que lo respete**, y que el guardián de la extensión no vea las llamadas de un subagente (fallo upstream #5894) solo consta en la auditoría del 2026-12-05, no se comprobó aquí. `fragua guardian probar --anfitrion opencode` ejercita las dos interfaces de la extensión, pero es simulación.
- **Las guardias de agentes de solo lectura y la memoria por agente** necesitan que la herramienta identifique al agente: solo Claude Code lo hace (o `FRAGUA_AGENTE`).
- **Delegación**: donde no hay subagentes, un rol se carga y se ejecuta en la misma conversación; lo paralelo pasa a secuencial.
- **MCP por HTTP**: `fragua mcp --transporte http` atiende las revisiones del protocolo con saludo (sin sesión) y la sin estado 2026-07-28. Comprobado sin modelo, en la misma máquina: Gemini CLI 0.71.1 conecta (`gemini mcp list`) y Codex 0.172.0 lo arranca, lista y llama a `verificar` (`app-server`); son pruebas anteriores a los cambios del transporte HTTP del 2026-12-05 y no se repitieron. La herramienta no arranca ese servidor: hay que tenerlo en marcha; por stdio lo arranca ella. El secreto HTTP nunca se escribe en un archivo. Los demás clientes por HTTP, sin probar. Para ponerlo en un servidor: [DESPLIEGUE.md](DESPLIEGUE.md) (detrás de un proxy TLS, sin OAuth).
- **`fragua` en el PATH**: la declaración MCP y `fragua ruta-paquete` (que usan comandos y skills para localizar `craft/`, `design-systems/` y `presets/`) requieren la orden `fragua` en el PATH; instalar el plugin no la pone.
- **Skills del plugin de Claude Code**: se leen de `skills/` sin generador; las que necesitan la raíz del paquete la piden a `fragua ruta-paquete`.
- **Adaptación textual**: lo que se instala fuera de Claude Code se genera desde la fuente neutral y una prueba valida **texto** (estándar Agent Skills y límites de cada perfil en 13 filas). El residuo conocido está en `RESIDUOS_CONOCIDOS` de `tests/adaptacion-garantias.test.js`.
- **Sin confirmar** en la documentación de cada herramienta: campo `sinConfirmar` de su perfil; `fragua doctor` lo muestra.
- **Qué pasa si el hook falla es un dato de sí o no en el perfil** (`fallaAbierto`): no recoge el caso de Codex y Antigravity, y `fragua doctor` escribe para ellas «falla abierto (la acción continúa)» sin el matiz de la tabla de arriba. El cambio a tres estados sigue pendiente ([PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md), AN-1).
- **Guardián por defecto sin sesión observada**: en Codex, Antigravity y opencode se registra sin pedirlo y nadie lo ha visto bloquear dentro de una sesión real de la herramienta (AN-2).
- **`fragua doctor` y un guardián que falta**: en la instalación por defecto de Codex, Antigravity y opencode, si faltan a la vez el registro y la copia `.fragua/guardian/`, lo cuenta como problema, salvo con `--sin-hooks` (AN-3, corregido el 2026-12-24).
- **El plugin de Claude Code no pone `fragua` en el `PATH`**: los pasos que piden esa orden necesitan además el paquete instalado (AN-4).

## Dependencias de Claude Code que no se pueden eliminar

Son del producto, no del marco: la distribución como plugin (`.claude-plugin/`), el nivel de esfuerzo y la caché de prompts que explotan las skills `effort-router` y `cache-audit` (se instalan en todas con `compatibility` que lo dice) y la identidad del subagente (`CLAUDE_AGENT_NAME`), que hoy solo entrega Claude Code. Además, por compatibilidad con instalaciones previas, la copia del guardián de Claude Code sigue en `.claude/hooks/`.

**La fuente usa el formato de Claude Code, y se acepta así.** `commands/`, `skills/` y `agents/` están escritos en ese formato: la cabecera `allowed-tools` lleva nombres de herramientas de Claude Code, las órdenes se escriben `/sdd.x` y los agentes son subagentes de Claude Code. En las demás herramientas eso **se traduce o se pierde** al instalar: `allowed-tools` se quita, o pasa de comas a espacios donde el perfil lo admite; `disable-model-invocation`, que en Claude Code impide que el modelo lance `/sdd.desplegar`, `/sdd.release`, `/sdd.canary` y la skill `vercel-deploy`, se quita, y en las demás queda solo la instrucción escrita; `/sdd.x` se reescribe con la forma de invocar de cada herramienta; y un agente solo se convierte donde su formato está confirmado. Por lo mismo, **añadir una herramienta que solo recibe skills es añadir un perfil** a `core/enrutador/perfiles.js`, pero **si tiene hooks o agentes en formato propio hace falta código**: el adaptador de hooks (`core/instalacion/hooks-anfitrion.js`) y el conversor de agentes (`core/instalacion/agentes-nativos.js`) tienen ramas por herramienta. Leído en el código el 2026-12-06 sobre el commit `e11b5509`; no probado en ninguna herramienta.

## Dónde mirar

- Hooks y contrato: [hooks.md](hooks.md), [contrato/evento-herramienta.md](contrato/evento-herramienta.md), [COMPATIBILIDAD.md](COMPATIBILIDAD.md).
- Qué recibe y qué se observó por herramienta, en una tabla: [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md).
- Servidor MCP: [servidor-mcp.md](servidor-mcp.md).
- Garantías y límites del guardián: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).
- Prueba por herramienta con modelo real: `PRUEBAS-DEL-DUENO.md` (documento interno, no publicado); guion detallado de una herramienta distinta de Claude Code: `PRUEBA-MANUAL-F5.md` (documento interno, no publicado).
