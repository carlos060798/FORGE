# Verificación: pruebas por anfitrión

> Estado: verificación sin aprobar. La spec sigue en borrador.
> Fecha de ejecución: 2026-12-02. Equipo: Windows 11, Node 24.20, Git Bash. Codex CLI 0.172.0 y Gemini CLI 0.71.1 instalados; Antigravity, Cursor y las demás, no.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 la orden registrada decide como la herramienta espera | **Tiene prueba (simulación)** para Codex, Gemini, Antigravity, Cursor, Copilot, Windsurf, opencode (plugin importado) y Claude Code | `tests/pruebas-por-anfitrion.test.js` |
| CA-001-02 ninguna herramienta nueva sin caso | **Tiene prueba** | misma suite |
| CA-001-03 el MCP declarado responde | **Tiene prueba** (con la CLI del repositorio en lugar del comando `fragua`, que no está publicado) | misma suite |
| CA-002-01 herramientas reales sin modelo | **Hecho** con Codex y Gemini (abajo). Antigravity, Cursor, Copilot, Windsurf, opencode, Kiro, Zed y Goose: **no probado** | abajo |
| CA-002-02 prueba corta con modelo | **No hecha**: ninguna de las dos herramientas está autenticada (`codex login status` → `Not logged in`; Gemini sin `GEMINI_API_KEY` ni credenciales de OAuth). Claude Code no está en el PATH de la consola | |
| CA-002-03 lo no probado queda dicho | **Hecho** | esta página |

## Codex CLI 0.172.0

Proyecto temporal con `fragua init --integracion codex,gemini,antigravity --con-hooks --con-mcp`; `CODEX_HOME` temporal (no se tocó la configuración del usuario).

| Orden | Resultado |
|---|---|
| `codex mcp list` con el proyecto sin confianza | `No MCP servers configured yet.` |
| `codex mcp list` con el proyecto declarado de confianza en el `CODEX_HOME` temporal | `fragua  fragua  mcp --perfil verificacion  ... enabled` |
| `codex app-server`, `thread/start` en el proyecto, con un lanzador `fragua.cmd` temporal en el PATH | avisos `mcpServer/startupStatus/updated`: `starting` y después `ready` para `fragua` (**el servidor MCP arranca dentro de Codex en Windows**) |
| `codex app-server`, `skills/list` | 57 skills, de ellas **51 con alcance de repositorio** (las instaladas), **0 errores** |
| `codex debug prompt-input` (lo que se pondría delante del modelo, sin llamarlo) | las **51 skills listadas con su descripción completa**, `AGENTS.md` incluido, y los agentes de `.codex/agents/` como «Available roles» de la herramienta de delegación |
| `codex app-server`, `hooks/list` | los **4 hooks de `.codex/hooks.json` descubiertos** (`preToolUse` del guardián y tres `postToolUse`), `source: project`, `enabled: true`, **`trustStatus: "untrusted"`** |
| `codex features list` | `hooks  stable  true` |

**Aprobaciones que pide Codex:** confianza del proyecto (sin ella no carga `.codex/config.toml`) y confianza de cada hook (`untrusted` hasta que la persona lo revisa). **No se aprobó ninguno** ni se usó `--dangerously-bypass-hook-trust`: **no está comprobado que Codex ejecute el guardián en una sesión**.

## Gemini CLI 0.71.1

`HOME` temporal; confianza de la carpeta declarada en un archivo temporal (`GEMINI_CLI_TRUSTED_FOLDERS_PATH`), sin `--skip-trust` ni `--yolo`.

| Orden | Resultado |
|---|---|
| `gemini mcp list` (carpeta sin confianza; ejecutado por el encargo de MCP) | servidores en `Disabled` |
| `gemini mcp list` con confianza | `✓ fragua: fragua mcp --perfil verificacion (stdio) - Connected` |
| `gemini skills list` en la primera instalación (skills en `.gemini/skills` **y** en `.agents/skills`) | 51 habilitadas y **51 avisos `Skill conflict detected`**: Gemini lee las dos carpetas |
| tras corregirlo (si `.agents/skills` se instala para otra herramienta, Gemini no recibe una segunda copia) | **51 habilitadas, 0 conflictos** |
| `gemini skills list -d` | `Hook registry initialized with 4 hook entries` y `Hook system initialized successfully` |
| lector TOML de Gemini sobre los comandos generados (encargo del generador) | los 39 `.toml` se leyeron |

**No probado en Gemini:** que los comandos `/sdd:*` aparezcan en `/help` y que un hook se dispare en una sesión (necesitan una sesión interactiva autenticada). Tampoco que cargue `.gemini/agents/`.

## Hallazgos que cambiaron el producto

1. Gemini CLI lee también `.agents/skills`: instalar las dos carpetas duplicaba las 51 skills. El perfil lo declara (`leeTambien`) y el instalador no duplica.
2. `fragua mcp --transporte http` no conectó con Gemini CLI (el servidor HTTP solo atiende la revisión sin estado 2026-07-28 y responde 400 a `initialize`). El transporte comprobado es stdio.

## No probado

Antigravity, Cursor, GitHub Copilot, Windsurf, opencode, Kiro, Zed y Goose reales: nada. Claude Code: la instalación como plugin se validó con `claude plugin validate` (ver el barrido); no se ejecutó una sesión.
