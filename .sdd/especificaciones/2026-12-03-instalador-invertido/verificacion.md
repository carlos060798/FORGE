# Verificación: instalador invertido

> Estado: verificación sin aprobar. La spec sigue en borrador.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24.20, Git Bash.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 núcleo y configuración iguales para cualquier herramienta | **Tiene prueba** | `tests/instalador-invertido.test.js` |
| CA-001-02 el instalador y el diagnóstico no deciden comparando con una herramienta | **Tiene prueba** (de texto: `esClaude`, `.nativa` y comparaciones de clave). Queda una comparación del nombre de la **orden** (`ordenEnPath("claude")`) y el aviso por señal de editor, que son datos del perfil | misma suite |
| CA-001-03 `init` sin opciones | **Tiene prueba** | misma suite y `tests/instalacion-equivalencia.test.js` |
| CA-002-01 cada perfil, completo y con skills válidas | **Tiene prueba** (11 herramientas) | misma suite |
| CA-002-02 Antigravity con hooks y MCP | **Tiene prueba** (archivos y orden). **No probado en Antigravity** | misma suite |
| CA-002-03, CA-002-04 varias herramientas, carpeta compartida, fusión, `update` idempotente | **Tiene prueba** | misma suite |
| CA-003-01 `--global` por perfil | **Tiene prueba** (Codex, Gemini, Antigravity y el rechazo de Cursor). Claude Code global, por las pruebas anteriores | misma suite |
| CA-003-02, CA-003-03 compatibilidad y detección | **Tiene prueba** | misma suite, `tests/instalacion-integraciones.test.js` |
| CA-004-01, CA-004-02 diagnóstico por herramienta | **Tiene prueba**. `doctor` solo ve su propio `PATH` y no puede saber si la persona aprobó el hook o el servidor: lo dice | misma suite y `tests/doctor-*.test.js` |

## Cambios de comportamiento a propósito (con las pruebas que los fijaban actualizadas)

- Un archivo de hooks que ya existe **se fusiona** en lugar de dejarse intacto; solo el que no se puede interpretar (o un plugin ajeno) no se toca. Lo que la persona añadió a la entrada de Fragua se conserva.
- `init` en un proyecto de Claude Code escribe `@AGENTS.md` al principio de `CLAUDE.md`.
- En una instalación por proyecto, los comandos y agentes de Claude Code piden la raíz del paquete a `fragua ruta-paquete` (la variable del plugin no existe allí).
- Instalar otra herramienta **acumula**; antes sustituía la configuración guardada.
- Sin `--integracion`, un proyecto con la carpeta propia de otra herramienta se instala para ella.
- `init` por primera vez protege los archivos ajenos también en `.claude/` (antes los sobrescribía); `update` y la reinstalación actualizan como antes.
- Gemini CLI no recibe `.gemini/skills` cuando `.agents/skills` ya se instala para otra herramienta (la lee: comprobado en 0.71.1).

## Decisiones para el dueño

1. Qué instalar cuando nadie dice nada y no hay señales: hoy Claude Code, por compatibilidad, y se dice.
2. Si el guardián debe registrarse sin pedirlo en las demás herramientas (`--con-hooks`): hoy solo Claude Code, porque ninguna otra se probó ejecutándolo.
3. Si `.mcp.json` debe escribirse solo con `--con-mcp` (hoy): Claude Code lo carga sin preguntar en modo no interactivo.
4. Mover la copia del guardián de Claude Code de `.claude/hooks/` a `.fragua/guardian/`.

## Lo que sigue acoplado a Claude Code y por qué

- La sección del `settings.json` y su plantilla: es el formato propio de esa herramienta (`registro: "plantilla"` en su perfil).
- La distribución como plugin (`.claude-plugin/`), que ninguna otra herramienta tiene.
- `fragua doctor` conserva un bloque de comprobaciones del `settings.json`, de `CLAUDE.md` y de `CLAUDE_AGENT_NAME`, que solo corre cuando está instalada la herramienta que usa ese registro.
- Las guardias de agentes de solo lectura y la memoria por agente dependen de que la herramienta identifique al agente; solo Claude Code lo hace.

## Texto para CHANGELOG e INDICE

Consolidados en `CHANGELOG.md` y `.sdd/INDICE.md`.
