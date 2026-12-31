# Relación con Claude Code

> Tipo: Explicación
> Última revisión: 2026-12-30 (eventos de hook, recuentos y capacidades, contra el código de la 5.0.0-beta.4)

> **Estado (2026-12-06): vigente.** Las herramientas objetivo de esta beta son Claude Code y Codex CLI; las demás son experimentales o sin probar en una sesión real. Tabla por herramienta: [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md). Si difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda ese.

Qué usa Fragua de Claude Code, qué no, y qué funciona sin él. Detalle por herramienta: [ANFITRIONES.md](ANFITRIONES.md). El plan de volver el resto agnóstico es una propuesta sin aprobar (`PLAN-AGNOSTICO.md` (documento interno, no publicado)); este documento describe solo lo que el código hace hoy.

## Dos capas

- **Motor** (`core/`, `cli/`): ciclo verificado, aislamiento, proveedores de modelo, servidor MCP, API local. No depende de Claude Code. Admite los proveedores Anthropic, OpenAI, Gemini y Ollama, y uno simulado para pruebas; con llamadas reales solo consta Anthropic ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).
- **Metodología** (`commands/`, `agents/`, `skills/`, `guardian/`): una fuente neutral; un enrutador genera lo que cada herramienta entiende, Claude Code incluido (ver más abajo).

## Primitivas de Claude Code que usa

| Primitiva | Uso en Fragua | Dónde |
|---|---|---|
| Comandos (slash) | 38 comandos (`/forge`, `/compact`, `/sdd` y 35 etapas `/sdd.<nombre>`) | `commands/`, instalados en `.claude/commands` |
| Subagentes | 18 agentes (cabecera neutral en `agents/`; la de Claude Code se genera) | `anfitriones/claude/agents/`, instalados en `.claude/agents` |
| Hooks `PreToolUse` y `PostToolUse` | Guardián, memoria de agentes, convenciones | `guardian/`; contrato en [COMPATIBILIDAD.md](COMPATIBILIDAD.md) |
| Hook `Stop` (opcional, apagado) | Comprobar el cambio cuando el asistente dice que ha terminado; lo activa una persona con `--comprobar-al-terminar` | `.claude/settings.local.json` ([referencia](referencia-cli.md#comprobar-cuando-el-asistente-termina)) |
| Skills | 42 skills propias (formato `SKILL.md`) | `skills/`, instaladas en `.claude/skills` |
| `CLAUDE.md` y `settings.json` | Se instalan en el proyecto | `fragua init` ([ANFITRIONES.md](ANFITRIONES.md)) |
| Servidor MCP del plugin | Solo el de Fragua (`fragua mcp --perfil verificacion`): desde el 2026-12-01 el paquete no declara servidores ajenos; `playwright` y `github` son un ejemplo opcional en `configuracion-ejemplo/mcp-opcionales.json` | `.mcp.json` de la raíz, que el plugin carga siempre y es la **única** declaración (`plugin.json` no lleva `mcpServers`: el validador oficial listaba el servidor dos veces). La ruta es `${CLAUDE_PLUGIN_ROOT:-.}/cli/index.js` y el proyecto `${CLAUDE_PROJECT_DIR:-.}`: instalado como plugin se ancla a su raíz; en este repositorio valen `.`. **Sin probar** con una instalación real del plugin (la forma de expansión con valor por defecto en `.mcp.json` de un plugin la acepta el validador, pero no se ha visto arrancar el servidor desde un marketplace) |

## Qué no usa

- Otros eventos de hook además de `PreToolUse`, `PostToolUse` y, si lo activas, `Stop` ([COMPATIBILIDAD.md](COMPATIBILIDAD.md)).
- Agentes nativos de Windsurf, Zed, Goose, la carpeta común y la genérica: su formato no está confirmado y no se genera ninguno. Para Copilot, Cursor, Codex, Gemini, opencode y Kiro sí se generan (ver [ANFITRIONES.md](ANFITRIONES.md)).
- Claude Code no ejecuta el ciclo verificado: `fragua run` es el motor de Fragua, que llama al modelo por su cuenta.

## Qué recibe otra herramienta

Con `fragua init --integracion <clave>` distinta de `claude` (tabla en `core/enrutador/perfiles.js`): las skills propias adaptadas, los comandos como skills `sdd-*` (en Gemini CLI, además, comandos), los agentes como skills de rol `rol-*` (los 18 con `--ruta tecnico`) y `AGENTS.md`. Donde el formato está confirmado (Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, opencode, Kiro), también los agentes en formato nativo. En las herramientas con adaptador (Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode): el guardián y, donde hay evento posterior, memoria, contexto y convenciones; en Codex, Antigravity y opencode sin pedirlo, en las demás con `--con-hooks`. El servidor MCP, donde el formato está confirmado: sin pedirlo en esas tres, en las demás con `--con-mcp`. **No** recibe `.claude/`, `settings.json` ni `CLAUDE.md`. Ninguna está probada de extremo a extremo con un modelo; qué se comprobó en cada una, en [ANFITRIONES.md](ANFITRIONES.md).

## Qué se puede usar sin Claude Code

| Capacidad | Cómo | Estado (probado hasta aquí; el resto, sin probar) |
|---|---|---|
| Ciclo verificado | `fragua run`, `fragua resume`; aislamiento Docker | Docker real probado solo en Windows ([SEGURIDAD-PARA-NOTECNICOS.md](SEGURIDAD-PARA-NOTECNICOS.md)) |
| Veredicto de pruebas sin modelo | `fragua verificar` | Igual |
| Servidor MCP | `fragua mcp` con `--perfil completo`, `--perfil verificacion` o `--perfil guardian`; `verificacion` también por HTTP ([mcp-verificar.md](mcp-verificar.md), [servidor-mcp.md](servidor-mcp.md)) | Comprobado sin modelo con Gemini CLI y Codex; los demás clientes, sin probar |
| CLI de gestión | `init`, `doctor`, `config`, `status`, `export`, `import`… | Ver `fragua help` |

Fuera de Claude Code el guardián es un hook: `init` lo registra solo en Codex, Antigravity y opencode, y con `--con-hooks` en Gemini CLI, GitHub Copilot, Cursor y Windsurf, además de la orden `fragua guardian evaluar`. No se ha visto bloquear dentro de una sesión de esas herramientas y es consultivo donde la herramienta falla abierto (matriz en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md)). El motor aplica además controles propios (aislamiento, perfiles, estado sellado).
