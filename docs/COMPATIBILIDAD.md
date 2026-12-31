# Contrato de los hooks con Claude Code

> Tipo: Referencia
> Última revisión: 2026-12-30, eventos, códigos de salida y variables contra el código de la 5.0.0-beta.4. Antes, solo la tabla de campos del evento y la lista de herramientas que inspecciona el guardián se revisaron el 2026-12-01, contra el código de entonces (`a5557f2`); el resto se leyó el 2026-11-10 contra `55a9dd9` y no se ha vuelto a comprobar (no verificado). Los datos de otras herramientas son de la fecha que anota su sección

> **Estado (2026-12-06): vigente como referencia del contrato con Claude Code; el resto de secciones son lectura de documentación ajena.** Las herramientas objetivo de esta beta son Claude Code y Codex CLI; las demás son experimentales o sin probar en una sesión real ([SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md)). Los datos de terceros pueden haber cambiado desde la fecha anotada en cada sección.

Qué espera Fragua de Claude Code en sus hooks, comprobado contra `guardian/` y `tests/hooks-contract.test.js`. Qué hace cada hook: [hooks.md](hooks.md). Qué recibe otra herramienta: [ANFITRIONES.md](ANFITRIONES.md). El contrato de evento que usan las demás herramientas: [contrato/evento-herramienta.md](contrato/evento-herramienta.md).

## Versión de Claude Code

**No verificado.** No hay una versión de Claude Code fijada ni probada: la tabla «CLI ≥ 1.0, verificado 2026-06-21» de la versión anterior no tenía respaldo en el código y se retiró. Los hooks no comprueban la versión de Claude Code; `fragua doctor` sí la pregunta (`claude --version`), si encuentra el programa, para decir si el guardián frena también cuando falla él. El protocolo de hooks es el de la documentación de Claude Code, que puede cambiar.

## Node

`package.json` declara `"engines": { "node": ">=20.0.0" }`. Los `.sh` de los hooks buscan Node 20 o superior; sin él, `pre-tool-guard.sh` bloquea con código 2 en vez de dejar pasar (ver [hooks.md](hooks.md)). La suite completa se ejecutó en Node 24 (Windows 11) y la CI de Windows usa Node 22 ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Node 20 no figura como probado en esas fuentes: no verificado.

## Plataforma

Esta versión admite **Windows 10 y 11** (ADR-43, propuesta). Que los hooks funcionen en Linux es **experimental** y en macOS está **sin probar**; lo que dice este documento sobre los hooks se comprobó en Windows 11.

## Eventos que usa

Los registra el `settings.json` que escribe `fragua init` o, con el plugin, su `hooks/hooks.json` (ver «Qué registra cada `settings.json`» en [hooks.md](hooks.md)):

| Evento | Hooks | Filtro |
|---|---|---|
| `PreToolUse` | `pre-tool-guard.js` | Ninguno (todas las herramientas) |
| `PostToolUse` | `agent-memory.js`, `post-write-conventions.js` | `Write\|Edit` |
| `PostToolUse` | `ast-indexer.js` (solo el `settings.json` de este repositorio) | `Write\|Edit` |
| `PostToolUse` | `context-manager.js` (la plantilla de `fragua init` y el plugin; no el de este repositorio) | Ninguno |

Hay un evento más, opcional y apagado: con `fragua update --comprobar-al-terminar`, una persona registra `Stop` en `.claude/settings.local.json` ([hooks.md](hooks.md#el-gancho-de-fin-de-turno-opcional)). No usa otros (`SessionStart`, etc.): no aparecen en ningún `settings.json` del repositorio.

## Entrada: JSON por stdin

Campos que los hooks leen realmente:

| Campo | Quién lo lee | Notas |
|---|---|---|
| `tool_name` | los hooks de arriba | `pre-tool-guard.js` inspecciona `Write`, `Edit`, `MultiEdit`, `NotebookEdit`, `Read`, `NotebookRead`, `Grep`, `Glob`, `WebFetch`, `Bash` y `PowerShell` (lista `NOMBRES_CANONICOS`, comprobada el 2026-12-01). Una herramienta con otro nombre que traiga una orden se evalúa como `Bash`, con ruta y contenido (o `edits[]`) como `Write`, y con solo una ruta como `Read`. De las herramientas `mcp__*` se juzga lo que llega en campos de nombre reconocido como orden o como ruta (desde el 2026-12-04); **no se evalúan** `WebSearch` ni lo demás de esas herramientas; un `Glob` sin nombres sensibles pasa |
| `tool_input.file_path` o `tool_input.path` | guardián, `agent-memory.js`, `post-write-conventions.js` | el guardián también lee `notebook_path` |
| `tool_input.content` / `new_string` | guardián, `agent-memory.js` | contenido propuesto o escrito |
| `tool_input.command` | guardián | para `Bash` y `PowerShell` |
| `tool_response.file_path` | solo `post-write-conventions.js` | como último recurso para hallar la ruta |

`agent-memory.js` no lee `tool_response`: la versión anterior de este documento decía que sí.

Si el evento no es un objeto, el guardián bloquea.

## Códigos de salida

| Código | Efecto | Dónde se emite |
|---|---|---|
| `0` | Permite / continúa | todos |
| `2` | Bloquea; el mensaje de stderr se muestra | `pre-tool-guard.js` (varios puntos, incluido `fallarCerrado`); `post-write-conventions.js` sale con `2` si hay errores (`guardian/post-write-conventions.js`) |

En `PostToolUse` la herramienta ya se ejecutó, así que el `2` solo informa al agente. `agent-memory.js` termina con `0` incluso si falla (`main(...).catch(() => process.exit(0))`). Qué hace Claude Code exactamente con otros códigos: no verificado aquí.

## Variables de entorno

| Variable | La lee | Para qué |
|---|---|---|
| `CLAUDE_AGENT_NAME` | `pre-tool-guard.js`, `agent-memory.js` | Identidad del agente. Sin ella, el guardián avisa y las reglas por agente (agentes de solo lectura) no actúan |
| `CLAUDE_PROJECT_DIR` | todos | Raíz del proyecto. `FRAGUA_PROYECTO` (o `FORGE_PROYECTO`) manda sobre ella |
| `FRAGUA_AGENTE` / `FORGE_AGENTE` | `pre-tool-guard.js`, `agent-memory.js` | Identidad del agente; va antes que `CLAUDE_AGENT_NAME` |
| `FRAGUA_EDITAR_GUARDIAN` / `FORGE_EDITAR_GUARDIAN` | `pre-tool-guard.js` | `1` permite editar los archivos del guardián; la fija el dueño, no un agente. Si discrepan, no permite |

Que Claude Code entregue `CLAUDE_AGENT_NAME` a los hooks en todas sus versiones: no verificado (el propio guardián emite un aviso para ese caso).

Las demás variables `FORGE_*` y `FRAGUA_*` son de Fragua, no de Claude Code: [referencia-cli.md](referencia-cli.md).

## Qué comprueba la prueba de contrato

`tests/hooks-contract.test.js` valida con ejemplos fijos que el evento tiene `tool_name` y `tool_input` (y `tool_response` en `PostToolUse`) y detecta si esos campos se renombran o desaparecen. **No** ejecuta Claude Code, así que no detecta que un hook haya dejado de invocarse.

Si Claude Code dejara de invocar `PreToolUse`, el guardián dejaría de actuar sin avisar, y la memoria y las convenciones dejarían de actualizarse. `fragua doctor` comprueba que los archivos de hook existan, tengan sintaxis válida y estén registrados en `settings.json`; no comprueba que Claude Code los invoque.

## Otros anfitriones

Este documento fija lo que Fragua espera de **Claude Code**. Para Cursor, Copilot, Gemini CLI, Codex, Antigravity, Windsurf (Devin) y opencode, `fragua guardian evaluar --anfitrion <x>` traduce el evento propio de cada herramienta al mismo contrato (`tool_name`, `tool_input`, `tool_response`); sus esquemas se leyeron de resúmenes de la documentación oficial y **no están verificados contra una instalación real** (lo que sí se comprobó, sin modelo, con Codex CLI y Gemini CLI está en [ANFITRIONES.md](ANFITRIONES.md)). Las pruebas están en `tests/hooks-anfitrion.test.js`. La identidad del agente puede darse con `FRAGUA_AGENTE` (o `FORGE_AGENTE`); `CLAUDE_AGENT_NAME` sigue como respaldo.

## Datos de las otras herramientas: fuente y fecha

Leído en la documentación o el código oficiales el **2026-12-05** (spec `.sdd/especificaciones/2026-12-05-herramientas-al-dia`). **Nada de esto se probó con la herramienta instalada**: dice qué escribe Fragua y de dónde sale el dato. Lo no confirmado va en `sinConfirmar` del perfil (`core/enrutador/perfiles.js`) y no sostiene ninguna garantía. Una página puede cambiar al día siguiente.

### opencode

| Dato | Fuente | Lo que dice |
|---|---|---|
| Skills | https://opencode.ai/docs/skills/ | `.opencode/skills`, `.claude/skills`, `.agents/skills`; con dos del mismo identificador gana la de `.opencode/skills`. Carpetas personales `~/.config/opencode/skills`, `~/.claude/skills`, `~/.agents/skills` |
| Extensiones (versión 2) | https://opencode.ai/docs/build/plugins/ , https://opencode.ai/docs/build/plugins/migrate-v1/ y código en https://github.com/anomalyco/opencode (etiqueta v2.4.5) | La exportación por defecto es `{ id, setup }`; `ctx.tool.hook("execute.before", …)`; una excepción rechaza esa llamada. Si la extensión no carga, la sesión sigue sin ella. Se cargan los `.ts` y `.js` de `plugin/` y `plugins/` |
| Extensiones (versión 1) | código en la etiqueta v1.19.6 | `{ id, server }`; `"tool.execute.before"`; la forma doble se admite desde la 1.18.29. Con una versión 1 anterior a esa, la extensión de Fragua no sirve y no hay guardián |
| Herramientas | código de las dos etiquetas | 2: `shell`, `read`, `write`, `edit`, `patch` (`patchText`), `grep`, `glob`; 1: `bash`, `apply_patch`, argumentos con `filePath` |
| Desactivar extensiones | código de v2.4.5 | `plugins: ["-fragua-guardian"]` o `"-*"` en la configuración; en la 1, `--pure` |
| Servidores MCP | https://opencode.ai/docs/mcp-servers/ y `packages/schema/src/mcp.ts` | `opencode.json`, `mcp.servers.<nombre>`: local `{ type: "local", command: [orden, …] }`, remoto `{ type: "remote", url, headers, oauth }`; `{env:NOMBRE}`. La 1.19.6 admite la misma envoltura |
| Agentes | https://opencode.ai/docs/agents/ | `.opencode/agents/<nombre>.md`; `permissions` (lista, versión 2). La versión 1 no aplica esa lista: lee el mapa `permission` (esquema de v1.19.6), y Fragua escribe los dos |

Sin verificar: la extensión y el servidor dentro de la herramienta, la confianza de las extensiones del proyecto y el tiempo que concede a un hook.

### GitHub Copilot

| Dato | Fuente | Lo que dice |
|---|---|---|
| Skills | https://docs.github.com/en/copilot/concepts/agents/about-agent-skills | Proyecto: `.github/skills`, `.claude/skills`, `.agents/skills`; personales: `~/.copilot/skills`, `~/.agents/skills` |
| Hooks | https://docs.github.com/en/copilot/reference/hooks-configuration | `.github/hooks/*.json`, `version: 1`; en `preToolUse` cualquier salida distinta de 0 deniega; un tiempo agotado deja pasar; herramientas `bash`, `powershell`, `view`, `create`, `edit`, `glob`, `grep`, `web_fetch`, `ask_user`, `task` |
| Agentes | https://docs.github.com/en/copilot/reference/custom-agents-configuration y https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/create-custom-agents-for-cli | `.github/agents/*.agent.md`; alias `execute`, `read`, `edit`, `search`, `agent`, `web`, `todo`; sin `tools` quedan todas |
| Servidores MCP | https://docs.github.com/en/copilot/reference/cli-command-reference y https://code.visualstudio.com/docs/copilot/reference/mcp-configuration | `.mcp.json` en la raíz con `mcpServers` (la CLI no lee `.vscode/mcp.json`); `type` `stdio`/`local` o `http`; `${NOMBRE}` en el formato portable |

Sin verificar: las claves de `toolArgs`, desde dónde y con qué intérprete se lanza el hook, y la sintaxis de variables en cabeceras en la CLI.

### Cursor (ahora documentado como Grok Build)

El 2026-12-05 `cursor.com` redirige su documentación a `docs.grok.com`, que la titula «Grok Build»; las rutas `.cursor/` siguen documentadas.

| Dato | Fuente | Lo que dice |
|---|---|---|
| Skills | https://docs.grok.com/build/agents-window/skills | `.cursor/skills`, `.agents/skills` y, por compatibilidad, `.claude/skills` y `.codex/skills`; las mismas bajo `~/`. No dice qué pasa con dos iguales |
| Hooks | https://docs.grok.com/build/agents-window/hooks | `.cursor/hooks.json`, `version: 1`; `failClosed`; salida 2 bloquea; `CURSOR_PROJECT_DIR` |
| Agentes | https://docs.grok.com/build/agents-window/subagents | `.cursor/agents/` (y lee `.claude/agents/`); `name`, `description`, `model`, `readonly` |
| Servidores MCP | https://docs.grok.com/build/agents-window/mcp | `.cursor/mcp.json`, `mcpServers`; `${env:NOMBRE}` también en `headers` |

Sin verificar: que una instalación con el nombre «Cursor» siga estas páginas, y si `postToolUse` trae la salida. La interfaz de terminal usa `.grok/` para sus hooks y Fragua no la cubre.

### Devin (antes Windsurf)

| Dato | Fuente | Lo que dice |
|---|---|---|
| Skills | https://docs.devin.ai/desktop/cascade/skills y https://docs.devin.ai/cli/extensibility/skills/overview.md | `.devin/skills`, `.agents/skills`, `.windsurf/skills`; la CLI lee además `.claude/skills`, `.github/skills`, `.codex/skills`, `.kiro/skills`. Se invocan con `/<nombre>` (corregido: antes `@<nombre>`) |
| Hooks | https://docs.devin.ai/cli/extensibility/hooks/overview.md y https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks.md | `.devin/hooks.v1.json` (el archivo es el objeto); solo la salida 2 bloquea; carga también los de `.claude/` salvo que se desactive `read_config_from.claude` |
| Servidores MCP | https://docs.devin.ai/cli/extensibility/mcp/configuration.md y https://docs.devin.ai/desktop/devin-local/customizations.md | `.devin/mcp_config.json`, `mcpServers`. `${env:…}` solo consta en los campos de OAuth: Fragua escribe solo stdio |

Sin verificar: las claves de `tool_input` de las herramientas de archivo, si el agente Cascade anterior usa los mismos hooks, y las variables en cabeceras.

### Kiro

| Dato | Fuente | Lo que dice |
|---|---|---|
| Skills | https://kiro.dev/docs/skills/ | `.kiro/skills` y `~/.kiro/skills`; la CLI 3.7.1 o posterior lee también `.agents/skills`, y gana la de `.kiro/skills` |
| Hooks | https://kiro.dev/docs/hooks/ y https://kiro.dev/docs/hooks/actions/ | `.kiro/hooks/<id>.json`; en `PreToolUse` una orden que sale distinto de 0 bloquea. **Fragua no tiene adaptador**: faltan el formato del archivo y el evento |
| Agentes | https://kiro.dev/docs/custom-agents/ | `.kiro/agents/<nombre>.json` o `.md`; solo en carpetas de confianza |
| Servidores MCP | https://kiro.dev/docs/mcp/configuration/ | `.kiro/settings/mcp.json`, `mcpServers`; `${VARIABLE}` solo si está aprobada |

### Zed

| Dato | Fuente | Lo que dice |
|---|---|---|
| Skills | https://zed.dev/docs/ai/skills | Solo `.agents/skills` (de confianza) y `~/.agents/skills` |
| Instrucciones | https://zed.dev/docs/ai/instructions | Usa solo el primer archivo que exista de: `.rules`, `.cursorrules`, `.windsurfrules`, `.clinerules`, `.github/copilot-instructions.md`, `AGENT.md`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` |
| Servidores MCP | https://zed.dev/docs/ai/mcp | `context_servers` en el archivo de ajustes; no nombra uno del proyecto: Fragua no escribe nada y muestra la forma |

Fragua no registra guardián en Zed y lo avisa al instalar.

### Goose

| Dato | Fuente | Lo que dice |
|---|---|---|
| Skills | https://goose-docs.ai/docs/guides/context-engineering/using-skills | `.agents/skills`; por compatibilidad `.goose/skills` y `.claude/skills` |
| Instrucciones | https://goose-docs.ai/docs/guides/context-engineering/using-goosehints | `AGENTS.md` y `.goosehints` |
| Servidores MCP | https://goose-docs.ai/docs/getting-started/using-extensions | `extensions:` en `~/.config/goose/config.yaml`; sin archivo de proyecto: Fragua no escribe nada y muestra la forma |
| Hooks | https://goose-docs.ai/docs/guides/context-engineering/hooks/ | En extensiones bajo `.agents/plugins/<nombre>/hooks/hooks.json`; la salida 2 bloquea. **Fragua no tiene adaptador** |

## Si cambia el formato

1. Mira el evento real (añade temporalmente `process.stderr.write(raw)` en el hook).
2. Actualiza los ejemplos de `tests/hooks-contract.test.js` y las tablas de arriba.
3. Ejecuta `npm test` y `fragua doctor`.
