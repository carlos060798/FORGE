# Anfitriones: qué recibe cada herramienta de código

> Tipo: Referencia · Última revisión: 2026-12-02 · Origen: [PLAN-AGNOSTICO.md](PLAN-AGNOSTICO.md), specs del 2026-12-03 y las cuatro correcciones de la auditoría del 2026-12-02 en `.sdd/especificaciones/` (borradores, sin aprobar)

Un **anfitrión** es la herramienta de código donde se usa Fragua (Claude Code, Codex, Gemini CLI, Antigravity…). El motor (`fragua run`, `resume`, `verificar`, el servidor MCP) no depende de ninguno. Lo que cambia entre anfitriones es la capa de metodología, y todo lo que cambia está en **una tabla**: [`core/enrutador/perfiles.js`](../core/enrutador/perfiles.js) (ADR-48, propuesta). El instalador y `fragua doctor` preguntan al perfil, no comparan con una herramienta concreta.

**Plataforma:** todo lo que dice esta página se refiere a Windows 10 y 11, la única plataforma admitida en esta versión (ADR-43, propuesta). En Linux es experimental y en macOS está sin probar.

## Tres niveles de verificación

| Nivel | Qué significa |
|---|---|
| **Real** | La herramienta instalada en una máquina leyó o arrancó lo que instala Fragua (sin consumir modelo) |
| **Simulación** | Una prueba ejecuta la orden que quedó registrada, con eventos de la forma que la herramienta documenta. No interviene la herramienta |
| **Documentación** | Sale de la documentación oficial de la herramienta. Nadie lo ha visto funcionar |

**Ninguna herramienta está probada de extremo a extremo con un modelo**: en la máquina de pruebas ni Codex ni Gemini CLI estaban autenticados, Claude Code no está en la consola y Antigravity, Cursor y las demás no están instaladas. Lo comprobado en real, orden por orden, está en [`2026-12-03-pruebas-por-anfitrion/verificacion.md`](https://github.com/carlos060798/FORGE/blob/main/.sdd/especificaciones/2026-12-03-pruebas-por-anfitrion/verificacion.md).

## Instalar

```
fragua init --integracion <clave[,clave...]> [--con-hooks] [--con-mcp] [--perfil completo] [--global]
```

- **Varias a la vez**, y acumulan: instalar otra después no quita la anterior y `fragua update` actualiza todas.
- **Sin `--integracion`**: se usan las guardadas; si no hay, las que digan las carpetas del proyecto (`.claude/`, `.codex/`, `.gemini/`, `.cursor/`…); sin ninguna señal, Claude Code (comportamiento anterior, y se dice).
- **Siempre**: `.sdd/` con la misma configuración para cualquier herramienta, y `AGENTS.md`.
- **Carpeta compartida**: Codex, Antigravity, Zed y Goose leen `.agents/skills/`; Gemini CLI también la lee, así que no recibe una segunda copia. Con varias en la misma carpeta se genera una sola variante, sin prefijo de invocación ni campos propios de una.
- **`--global`**: Claude Code (`~/.claude`), Codex (`~/.agents`, `~/.codex/agents`), Gemini CLI (`~/.gemini`) y Antigravity (`~/.gemini/config`). En las demás la carpeta personal no está confirmada y se dice. En global no se registran hooks (salvo Claude Code) ni MCP.
- **Plugin de Claude Code** (sin `fragua init`): trae skills, comandos, agentes, el servidor MCP y, desde el 2026-12-02, los hooks (`hooks/hooks.json`: guardián antes de cada herramienta; memoria, contexto y convenciones después). El guardián del plugin actúa en todos los proyectos donde el plugin esté activo, también en los que no usan Fragua (allí no crea archivos). No pone la orden `fragua` en el `PATH`.

## Matriz

«Con `--con-hooks`» y «con `--con-mcp`» indican que no se escribe sin pedirlo.

| Herramienta (clave) | Skills | Comandos | Agentes nativos | Guardián (si el hook falla) | Tras la herramienta | MCP (`--con-mcp`) | Instrucciones |
|---|---|---|---|---|---|---|---|
| Claude Code (`claude`) | `.claude/skills` | `.claude/commands` (Markdown) | `.claude/agents` | siempre, `.claude/settings.json` (cerrado); el plugin, con `hooks/hooks.json` | memoria, contexto, convenciones | `.mcp.json` | `CLAUDE.md` con `@AGENTS.md` |
| Codex CLI (`codex`) | `.agents/skills` | las skills | `.codex/agents` (TOML) | con `--con-hooks`, `.codex/hooks.json` (**abierto**) | los tres | `.codex/config.toml` | `AGENTS.md` |
| Gemini CLI (`gemini`) | `.gemini/skills` o `.agents/skills` | `.gemini/commands/*.toml` (`/sdd:planificar`) | `.gemini/agents` | con `--con-hooks`, `.gemini/settings.json` (**abierto**) | los tres | `.gemini/settings.json` | `context.fileName` añade `AGENTS.md` |
| Antigravity (`antigravity`) | `.agents/skills` | las skills | `.agents/agents` | con `--con-hooks`, `.agents/hooks.json` (**abierto**; bloquea con JSON `deny` y salida 0) | memoria, convenciones | `.agents/mcp_config.json` | `AGENTS.md` |
| GitHub Copilot (`copilot`) | `.github/skills` | las skills | `.github/agents` | con `--con-hooks`, `.github/hooks/fragua-guardian.json` (cerrado ante error) | los tres | sin dialecto confirmado | `AGENTS.md` |
| Cursor (`cursor`) | `.cursor/skills` | las skills | `.cursor/agents` | con `--con-hooks`, `.cursor/hooks.json` (cerrado, `failClosed`) | memoria, convenciones | sin dialecto confirmado | `AGENTS.md` |
| Windsurf (`windsurf`) | `.devin/skills` | las skills | no (formato sin confirmar) | con `--con-hooks`, `.devin/hooks.v1.json` (**abierto**) | los tres | sin dialecto confirmado | `AGENTS.md` |
| opencode (`opencode`) | `.opencode/skills` | las skills | `.opencode/agents` | con `--con-hooks`, plugin (cerrado) | no hay evento confirmado | sin dialecto confirmado | `AGENTS.md` |
| Kiro (`kiro`) | `.kiro/skills` | las skills | `.kiro/agents` (JSON) | **sin adaptador** | no | `.kiro/settings/mcp.json` | `AGENTS.md` |
| Zed (`zed`) | `.agents/skills` | las skills | no | sin adaptador | no | sin dialecto confirmado | `AGENTS.md` (sin confirmar) |
| Goose (`goose`) | `.agents/skills` | las skills | no | sin adaptador | no | sin dialecto confirmado | `AGENTS.md` (sin confirmar) |
| Carpeta común (`agents`) y genérica (`generica`) | `.agents/skills` o la de `--carpeta-skills` | las skills | no | no | no | no | `AGENTS.md` |

Sin dialecto MCP confirmado, `--con-mcp` **no escribe ningún archivo**: imprime un fragmento marcado «sin confirmar».

## Qué está verificado, por herramienta

| Herramienta | Real (sin modelo) | Simulación | Solo documentación |
|---|---|---|---|
| Codex CLI 0.172.0 | Lista las 51 skills instaladas (descripción completa), incluye `AGENTS.md` y los agentes como roles en su contexto; descubre los 4 hooks de `.codex/hooks.json`, también al abrir desde una subcarpeta (estado `untrusted`: **la persona debe aprobarlos**); `codex mcp list` muestra `fragua` con el proyecto de confianza y su `app-server` arranca el servidor (`ready`), por stdio y por HTTP | La orden registrada bloquea leer y escribir `.env` y deja pasar lo inofensivo, también con la forma de lanzar de Codex en Windows (PowerShell), donde el bloqueo va como `permissionDecision: "deny"` | Que ejecute el guardián en una sesión aprobada. Que lance el hook con PowerShell sale de su código publicado, no de una sesión |
| Gemini CLI 0.71.1 | `gemini skills list`: 51 habilitadas, 0 conflictos; `gemini mcp list`: `fragua` conectado por stdio (carpeta de confianza) y por HTTP; inicializa su registro de hooks con 4 entradas; su ejecutor de hooks ejecuta la orden registrada y bloquea desde la raíz, una subcarpeta y fuera del proyecto; su lector leyó los 39 comandos `.toml` | La orden registrada decide como debe ante sus eventos | Comandos `/sdd:*` en `/help`, hooks y agentes dentro de una sesión |
| Claude Code | `claude plugin validate` (2.1.334) sobre el paquete: pasa con avisos y lista los cuatro hooks ([verificación](https://github.com/carlos060798/FORGE/blob/main/.sdd/especificaciones/2026-12-02-guardian-correcciones-de-auditoria/verificacion.md)) | La orden registrada en `settings.json` y la del plugin bloquean y dejan pasar; el servidor MCP declarado responde `tools/list` | Sesión real con esta versión; instalar el plugin desde un marketplace; `onFailure` (exige Claude Code 2.1.295) |
| Antigravity | **nada: no está instalado** | La orden registrada devuelve `deny` en JSON ante `cat .env` y escribir `.env`, y `allow` ante lo inofensivo | Todo lo demás, incluido qué hace con un código de salida distinto de 0 |
| Cursor, Copilot, Windsurf | nada | La orden registrada localiza el guardián desde la raíz y una subcarpeta (`cmd.exe`, Bash y, salvo Windsurf, Windows PowerShell 5.1) y decide como debe ante sus eventos | Todo lo demás, incluido el intérprete con que Windsurf lanza el hook en Windows (si fuera PowerShell, el bloqueo se perdería) |
| opencode | nada | El plugin instalado lanza ante un secreto y calla ante lo inofensivo | Que su evento tenga la forma supuesta y que un plugin pueda lanzar un proceso |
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

- La orden registrada en Cursor, Copilot, Gemini CLI, Codex, Antigravity y Windsurf es un programa corto de `node` que localiza `.fragua/guardian/` subiendo desde la carpeta de la sesión (antes, desde la raíz que la herramienta diga en una variable); opencode lo hace por la ubicación de su plugin. Si no la encuentra, bloquea. En Codex el bloqueo se entrega como `permissionDecision: "deny"`.
- El agente no puede reescribir lo que decide qué se ejecuta en cada herramienta: registro e interruptores de hooks (`.codex/config.toml` a cualquier profundidad incluido), las declaraciones MCP de Antigravity y Kiro y las carpetas de agentes, comandos, skills y hooks de cada perfil. Siguen editables `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.mcp.json`, `opencode.json`, `.cursor/mcp.json`, `.vscode/mcp.json` y la configuración personal fuera del proyecto (salvo `.codex/config.toml`). Verificado por prueba sobre las reglas; no en las herramientas.

## Lo que dicen los textos instalados

- Las skills instaladas fuera de Claude Code llevan una nota generada del perfil: cómo se invocan los comandos, si hay agentes nativos y qué guardián y hooks posteriores quedaron registrados. Verificado por prueba sobre los archivos escritos (Codex, Gemini CLI, Zed); que la herramienta los use **no** está verificado.
- `fragua doctor` nombra las herramientas instaladas, lee los servidores MCP del archivo de cada una y escribe los comandos como cada una los invoca (probado con Codex y, la función, sobre los 13 perfiles).
- Cada comando del perfil esencial dice qué hacer cuando cita una orden que no está instalada. Comprobado por texto en instalaciones para Claude Code, Codex y Gemini CLI; no en una sesión.
- Los apartados cuyo título nombra varias herramientas (`En Gemini CLI y Antigravity`) solo se instalan en esas herramientas y en las carpetas compartidas.
- Las skills `github-connect` y `vercel-deploy` publican solo tras una segunda ejecución con confirmación. Los guiones necesitan bash; probados con dobles en Windows (bash de Git), sin probar en Linux ni macOS ni contra los servicios reales.
- `.sdd/docs/` contiene solo la documentación de usuario.

## Límites fuera de Claude Code

- **El guardián no se impone por defecto**: sin `--con-hooks` las reglas de `AGENTS.md` se piden al modelo. Con él, donde la herramienta **falla abierto** (Codex, Gemini CLI, Antigravity, Windsurf) es consultivo: si `node` no arranca o el hook agota su tiempo, la acción continúa. Si `node` arranca y no encuentra la copia del guardián, la orden bloquea. La defensa que vale en cualquier anfitrión es el aislamiento del ciclo verificado y el servidor MCP con perfil `verificacion`.
- **Las guardias de agentes de solo lectura y la memoria por agente** necesitan que la herramienta identifique al agente: solo Claude Code lo hace (o `FRAGUA_AGENTE`).
- **Delegación**: donde no hay subagentes, un rol se carga y se ejecuta en la misma conversación; lo paralelo pasa a secuencial.
- **MCP por HTTP**: `fragua mcp --transporte http` atiende las revisiones del protocolo con saludo (sin sesión) y la sin estado 2026-07-28. Comprobado sin modelo, en la misma máquina: Gemini CLI 0.71.1 conecta (`gemini mcp list`) y Codex 0.172.0 lo arranca, lista y llama a `verificar` (`app-server`). La herramienta no arranca ese servidor: hay que tenerlo en marcha; por stdio lo arranca ella. El secreto HTTP nunca se escribe en un archivo. Los demás clientes por HTTP, sin probar. Para ponerlo en un servidor: [DESPLIEGUE.md](DESPLIEGUE.md) (detrás de un proxy TLS, sin OAuth).
- **`fragua` en el PATH**: la declaración MCP y `fragua ruta-paquete` (que usan comandos y skills para localizar `craft/`, `design-systems/` y `presets/`) requieren la orden `fragua`; el paquete aún no está publicado en npm.
- **Skills del plugin de Claude Code**: se leen de `skills/` sin generador; las que necesitan la raíz del paquete la piden a `fragua ruta-paquete`.
- **Adaptación textual**: lo que se instala fuera de Claude Code se genera desde la fuente neutral y una prueba valida **texto** (estándar Agent Skills y límites de cada perfil en 13 filas). El residuo conocido está en `RESIDUOS_CONOCIDOS` de `tests/adaptacion-garantias.test.js`.
- **Sin confirmar** en la documentación de cada herramienta: campo `sinConfirmar` de su perfil; `fragua doctor` lo muestra.

## Dependencias de Claude Code que no se pueden eliminar

Son del producto, no del marco: la distribución como plugin (`.claude-plugin/`), el nivel de esfuerzo y la caché de prompts que explotan las skills `effort-router` y `cache-audit` (se instalan en todas con `compatibility` que lo dice) y la identidad del subagente (`CLAUDE_AGENT_NAME`), que hoy solo entrega Claude Code. Además, por compatibilidad con instalaciones previas, la copia del guardián de Claude Code sigue en `.claude/hooks/`.

## Dónde mirar

- Hooks y contrato: [hooks.md](hooks.md), [contrato/evento-herramienta.md](contrato/evento-herramienta.md), [COMPATIBILIDAD.md](COMPATIBILIDAD.md).
- Servidor MCP: [servidor-mcp.md](servidor-mcp.md).
- Garantías y límites del guardián: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).
- Prueba manual por herramienta: [PRUEBA-MANUAL-F5.md](PRUEBA-MANUAL-F5.md).
