# Especificación: Independencia del anfitrión (Claude Code como un destino más)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-01
> Relacionada con: ADR-44 (fuente neutral y generadores por anfitrión, propuesta); ADR-19 (niveles neutrales); ADR-39 (guardián autónomo); ADR-40 (fuente neutral de comandos); spec `2026-11-10-metodologia-agnostica`; spec `2026-11-29-fuente-neutral-comandos`
> Origen: auditoría externa del 2026-12-01 sobre `tmp/unificar` (1b88c49); petición del dueño: «quitar toda dependencia de Claude Code en skills, agentes, conectores y guardián»

## 1. Contexto y motivación

Fragua se presenta como un marco agnóstico de la herramienta de código, pero su **fuente de verdad está escrita en el formato de Claude Code** y las demás herramientas reciben una copia reescrita al instalar. La auditoría midió la dependencia real (todo verificado en el árbol `1b88c49`, sin contar `node_modules`, `docs/archivo` ni el historial):

| Capa | Dependencia de Claude Code hoy | Medida |
|---|---|---|
| `agents/*.md` (14) | Cabecera de subagente de Claude Code: `model: opus\|sonnet`, `color`, `tools` con los nombres de herramienta de Claude Code (`Read`, `Write`, `Grep`, `Glob`, `Bash`). Las demás herramientas reciben `rol-*` o un agente nativo traducido | 14 de 14 |
| `skills/*/SKILL.md` (31) | `model:` (campo que no existe en el estándar abierto Agent Skills; se quita al instalar fuera de Claude Code) en 14 skills; `allowed-tools` con comas (el estándar lo define separado por espacios) en 31; 5 skills dependen de scripts de `claude-hooks/` (`SKILLS_SOLO_CLAUDE`) | 14 + 31 + 5 |
| `commands/*.md` (39) | Órdenes `/sdd.x`, `Task(` (subagentes), `TodoWrite`, `/effort`, `$ARGUMENTS`, `$CLAUDE_PLUGIN_ROOT`, `CLAUDE.md`. Se reescriben con el catálogo `construcciones-claude.js`; residuo medido: 10 de 79 artefactos | 39 |
| `claude-hooks/` | Nombre de la carpeta y 172 referencias en código, pruebas y configuración; `CLAUDE_AGENT_NAME`, `CLAUDE_PROJECT_DIR` como identidad y raíz (ya con alternativas `FRAGUA_AGENTE` y resolución por ubicación en `guardian-entrada.js`) | 172 referencias |
| Contrato del guardián (`docs/contrato/evento-herramienta.md`) | El vocabulario canónico es el de Claude Code (`Write`, `Edit`, `Bash`…); cada anfitrión traduce (`hooks-anfitrion.js`, `NOMBRES`) | 7 nombres |
| `.claude-plugin/plugin.json` | No cumple la referencia oficial del manifiesto: `commands`, `agents` y `skills` son nombres sueltos (la referencia exige rutas `./…` que existan; `agents` solo archivos `.md`); `userConfig` usa `label` y `type: "select"` (la referencia exige `title`, `description` y `type` ∈ `string\|number\|boolean\|directory\|file`; una clave desconocida dentro de una opción **impide cargar el plugin**); la opción `modelo_principal` lista identificadores concretos de Claude (`claude-opus-4-8`…) | 1 archivo |
| `.mcp.json` del paquete | Declara dos servidores ajenos: `playwright` (`npx -y @playwright/mcp`, descarga en el primer uso) y `github` (HTTP remoto con `GITHUB_PERSONAL_ACCESS_TOKEN`). Ninguno es de Fragua; contradicen «local primero» y no se instalan en otras herramientas | 2 servidores |
| `core/` | 30 archivos nombran Claude: la mayoría son el destino `claude` del instalador (`construcciones-claude.js`, `guardian-claude.js`, `senal-claude.js`), la tabla de precios y el proveedor de Anthropic (legítimos). Residuos: `llm-providers/index.js` cae en `anthropic` cuando no hay proveedor configurado ni credenciales («fallback histórico»); `core/adapters/claude-code-adapter.js` detecta el anfitrión por `CLAUDE_AGENT_NAME` / `.claude/settings.json` | 2 residuos |
| `cli/` | `instalar.js` (93 menciones) y `doctor.js` (73) tratan a Claude Code como camino por defecto (`--integracion claude` si no se indica); los bloques ya están condicionados a la integración (fase 2D) | por defecto `claude` |
| Documentación | 69 archivos y 1132 menciones; el README abre con «SDD para Claude Code y otras herramientas de código» | posicionamiento |

El motor (`fragua run`, `resume`, `verificar`, `mcp`, `api`) **no depende de ningún anfitrión**: se comprobó ejecutando `verificar` con Docker real, el servidor MCP en sus tres perfiles por stdio y la API HTTP, todo sin Claude Code. La dependencia está en la capa de metodología y en el empaquetado.

Lo que sí cumple hoy con los estándares abiertos: las skills instaladas fuera de Claude Code pasan `validarSkill` estricto (campos del estándar Agent Skills: `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools`); el `AGENTS.md` generado es Markdown llano, como pide el formato de la Agentic AI Foundation; el servidor MCP atiende las revisiones 2024-11-05, 2025-03-26, 2025-06-18, 2025-11-25 y la revisión sin estado 2026-07-28 por stdio (sin Streamable HTTP ni autorización OAuth: no se puede desplegar como servidor remoto).

Comprobación documental de los anfitriones (páginas oficiales leídas el 2026-12-01; **ninguna herramienta probada en real**):

- **Cursor:** la documentación de hooks (`cursor.com/docs/hooks`) redirige hoy a `docs.grok.com/build/agents-window/hooks` (Grok Build, «Agents Window»), que conserva `.cursor/hooks.json`, `version: 1`, `preToolUse`, `beforeShellExecution`, `beforeReadFile`, `afterFileEdit`, herramientas `Shell`, `Read`, `Write`, `Grep`, `Delete`, `Task` y `MCP:<tool>`; bloquea con `{"permission":"deny"}` o salida 2; `failClosed` (por defecto `false`: falla abierto). La tabla `NOMBRES.cursor` de Fragua no traduce `Grep` ni `Delete`.
- **Codex CLI:** `.codex/hooks.json` (proyecto de confianza), `PreToolUse` con `matcher` regex sobre `tool_name`: `Bash`, `apply_patch` (también coincide como `Edit`/`Write`), `spawn_agent` (`Agent`), `mcp__<server>__<tool>`; bloquea con salida 2 o JSON `hookSpecificOutput.permissionDecision: "deny"`; ante error, tiempo agotado o respuesta mal formada la herramienta se ejecuta (falla abierto). Coincide con `NOMBRES.codex` y con `ANFITRIONES_FALLAN_ABIERTO`.
- **Gemini CLI:** `settings.json` → `hooks.BeforeTool` con `matcher` regex; `tool_name` y `tool_input`; bloquea con salida 2 o JSON `decision: "deny"`; cualquier otra salida es un aviso y continúa (falla abierto). `read_file` y `run_shell_command` confirmados; `write_file` y `replace` no aparecen en la referencia de hooks (sí en la de herramientas, leída el 2026-11-11).
- **Kiro:** `.kiro/hooks/<nombre>.json` con `version: "v1"`, disparadores `PreToolUse` y `PostToolUse`, `matcher` por id de herramienta, categoría (`read`, `write`, `shell`, `web`, `spec`) o regex; el comando recibe `hook_event_name`, `cwd`, `session_id`, `tool_name`, `tool_input` por la entrada estándar. **La documentación no dice qué código de salida bloquea** una herramienta en `PreToolUse` (solo para `PermissionRequest`), así que la decisión «sin adaptador» de `hooks-anfitrion.js` sigue siendo correcta, pero ya no por falta de disparador: falta la semántica de bloqueo.
- **GitHub Copilot:** `.github/hooks/*.json` con `preToolUse`; en el agente en la nube solo se honra `bash` (no `powershell`) y corre en un sandbox Linux con red limitada. Coincide con la plantilla de Fragua; la plantilla también escribe `powershell`, que allí se ignora.

## 2. Objetivo

Que la **fuente de verdad** de la metodología (agentes, skills, comandos, guardián, empaquetado) no esté escrita en el formato de ninguna herramienta, y que Claude Code sea **un destino generado más**, con los mismos derechos y la misma prueba que Codex, Cursor, Copilot, Gemini, Windsurf, opencode, Kiro, Zed y Goose. Sin perder lo que hoy funciona en Claude Code (anfitrión de referencia, único probado en real).

## 3. Decisiones del dueño que esta spec necesita

| # | Decisión | Propuesta |
|---|---|---|
| D1 | Vocabulario neutral de herramientas en agentes y en el contrato del guardián | `leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar`. Cada anfitrión tiene una tabla de ida y vuelta; la de Claude Code: `Read`, `Write`, `Edit`, `Grep\|Glob`, `Bash\|PowerShell`, `WebFetch\|WebSearch`, `Task` |
| D2 | Nombre neutral de la carpeta `claude-hooks/` | `guardian/` (la carpeta ya es sobre todo el guardián y la memoria; `hooks/` choca con la disposición estándar del plugin de Claude Code, donde `hooks/hooks.json` es configuración). Con reexportaciones desde la ruta antigua durante una versión MENOR |
| D3 | Dónde viven los artefactos generados por anfitrión | `anfitriones/<clave>/` versionado en el repositorio (como ya se hace con `skills-generadas/`), regenerado por `scripts/generar-anfitriones.mjs` y comprobado en la CI con `--verificar` |
| D4 | Qué hace el motor sin proveedor configurado ni credenciales | Detenerse con `ErrorProveedorNoConfigurado` (salida propia) en vez de caer en `anthropic`. Afecta a CA-001 de `stub-explicito` («anthropic por defecto, sin clave: ErrorClaveAusente»): hay que enmendarlo |
| D5 | Nombre del plugin y del espacio de nombres de los comandos | Hoy `forge` (los comandos se ven como `/forge:sdd.especificar`). Cambiarlo a `fragua` rompe a quien ya lo instaló; es la decisión I8 de `honestidad-documental-2` |
| D6 | Servidores MCP ajenos (`playwright`, `github`) | Fuera del paquete; quedan como ejemplo en `configuracion-ejemplo/mcp-opcionales.json`. El plugin declara solo el servidor MCP de Fragua |

## 4. Requisitos y criterios de aceptación

### Requisito 001: el manifiesto del plugin cumple la referencia oficial y no fija modelos (fase 1, esta entrega)

- **CA-001-01** Toda ruta de componente de `.claude-plugin/plugin.json` (`commands`, `agents`, `skills`) empieza por `./`, existe y, en `agents`, es un archivo `.md`; la lista de `agents` coincide exactamente con `agents/`.
- **CA-001-02** Cada opción de `userConfig` tiene solo claves de la referencia (`type`, `title`, `description`, `required`, `default`, `options`, `multiple`, `sensitive`, `min`, `max`), `type` ∈ `string|number|boolean|directory|file`, `title` y `description` no vacíos, y `default` dentro de `options` cuando hay `options`.
- **CA-001-03** Ningún valor de `userConfig` ni del resto del manifiesto es un identificador concreto de modelo (`claude-*`, `gpt-*`, `gemini-*`…): los niveles son `alto`, `medio`, `economico` (ADR-19).
- **CA-001-04** El `.mcp.json` del paquete declara **solo** servidores que ejecutan código de Fragua (`command: node` sobre `cli/index.js`), ninguno remoto (`url`) ni descargado (`npx -y`). Los servidores ajenos viven en `configuracion-ejemplo/mcp-opcionales.json`, y `commands/sdd.qa.md` y `agents/tester.md` remiten a ese archivo.
- **CA-001-05** Las pruebas de consistencia (`tests/consistency.test.js` §7, `tests/release-safety.test.js` §4 y §5) comprueban la forma nueva, y una prueba nueva (`tests/plugin-manifest.test.js`) fija CA-001-01 a CA-001-04.

### Requisito 002: las skills fuente cumplen el estándar abierto Agent Skills (fase 1, esta entrega)

- **CA-002-01** Ninguna `skills/*/SKILL.md` lleva `model:` en la cabecera; el nivel pasa a `metadata.fragua-nivel` con un nivel neutral (`alto|medio|economico`).
- **CA-002-02** `validarSkill` en modo estricto acepta las 31 skills fuente sin adaptar (hoy solo se exigía a lo instalado fuera de Claude Code), salvo `allowed-tools` con comas, que queda como deuda declarada hasta la fase 2.
- **CA-002-03** Lo que recibe Claude Code no cambia de comportamiento salvo la pérdida del modelo por skill, que se declara en el CHANGELOG (Claude Code lee `model` en una skill; ninguna otra herramienta lo hace).

### Requisito 003: fuente neutral de agentes y generadores por anfitrión (fase 2)

- **CA-003-01** `agents/*.md` declara `nivel: alto|medio|economico`, `herramientas:` con el vocabulario D1 y `solo_lectura: true|false`; no declara `model`, `color` ni nombres de herramienta de ningún producto.
- **CA-003-02** Un generador por anfitrión produce el formato nativo (Claude Code: `model`, `tools`; Copilot `.agent.md`; Cursor; Codex TOML; opencode; Kiro JSON; Gemini) desde la fuente neutral; `anfitriones/claude/agents/*.md` es lo que el plugin declara en `agents`.
- **CA-003-03** Una prueba de ida y vuelta: generar → leer con la tabla del anfitrión → obtener la fuente neutral. La lista de herramientas traducida es igual o más estricta que la fuente (regla ya vigente en `agentes-nativos.js`).
- **CA-003-04** `AGENTES_SOLO_LECTURA` del guardián sale de `solo_lectura: true` de la fuente, no de una lista escrita en `guardian-reglas.js`.

### Requisito 004: contrato del guardián con vocabulario propio (fase 2)

- **CA-004-01** `docs/contrato/evento-herramienta.md` versión 2 define el evento con el vocabulario D1 y una tabla por anfitrión (Claude Code incluido). La versión 1 sigue aceptándose durante una versión MENOR.
- **CA-004-02** `guardian-reglas.js` no contiene nombres de herramienta de ningún producto: recibe eventos ya traducidos.
- **CA-004-03** La carpeta `claude-hooks/` pasa a `guardian/` (D2) con reexportaciones; `tests/hooks-contract.test.js` prueba cada anfitrión con un ejemplo real de su documentación, fechado.
- **CA-004-04** La identidad del agente y la raíz del proyecto no dependen de `CLAUDE_AGENT_NAME` ni de `CLAUDE_PROJECT_DIR`: son una fuente más en una lista por anfitrión.

### Requisito 005: motor sin proveedor por defecto (fase 2, decisión D4)

- **CA-005-01** Sin `llm.provider`, sin `FRAGUA_LLM_PROVIDER` y sin credenciales de ningún proveedor, `run`, `resume`, `probar-modelo` y `doctor` se detienen con un error que nombra las formas de configurarlo; no se elige `anthropic`.
- **CA-005-02** Con credenciales de un solo proveedor, se usa ese (como hoy, `proveedorPorCredenciales`).

### Requisito 006: MCP desplegable y conforme (fase 3)

- **CA-006-01** `fragua mcp --transporte http` sirve Streamable HTTP según la revisión 2026-07-28 (una petición POST por mensaje, cabeceras `Mcp-Method` y `Mcp-Name`, validación de `Origin`), en `127.0.0.1` por defecto, con un secreto de arranque como la API HTTP; OAuth 2.1 como servidor de recursos queda para una entrega posterior y se documenta como límite.
- **CA-006-02** El perfil `verificacion` es el único expuesto por red por defecto.

### Requisito 007: documentación y posicionamiento (fase 1 parcial, esta entrega)

- **CA-007-01** README, `docs/introduction.md` y `docs/ANFITRIONES.md` presentan Fragua como marco independiente de la herramienta, con Claude Code como **anfitrión de referencia** (el único probado en real), no como dueño del formato.
- **CA-007-02** `docs/ANFITRIONES.md` recoge la comprobación documental del 2026-12-01 (§1) con fechas y URL.

## 5. Fuera de alcance

Probar en real cada herramienta (sigue siendo del dueño, F5); Windsurf, Zed y Goose sin formato de agente confirmado; OAuth en el servidor MCP; traducir la documentación.

## 6. Riesgos

- La fase 2 cambia la forma de `agents/` y de `claude-hooks/`: toca más de 170 referencias y decenas de pruebas; debe hacerse en una rama propia con la suite completa, y Claude Code debe recibir **exactamente** lo que recibía (prueba por huella del artefacto generado contra el actual).
- Quitar `model:` de las skills hace que Claude Code use el modelo de la sesión en las 14 skills que lo fijaban (8 en `haiku`): puede subir el gasto de esas skills; se declara.
- D4 cambia el comportamiento de quien dependía del `anthropic` implícito: hay que avisarlo en el CHANGELOG y en `doctor`.
