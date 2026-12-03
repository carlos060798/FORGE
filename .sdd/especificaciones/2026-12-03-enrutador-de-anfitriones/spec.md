# Especificación: enrutador de anfitriones y skills transversales

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-03
> Relacionada con: `2026-12-03-transversalidad/spikes/convenciones-anfitriones.md` (convenciones vigentes de Claude Code, Codex, Gemini CLI, Antigravity y del estándar Agent Skills); spec `2026-12-01-independencia-del-anfitrion`; spec `2026-12-02-skills-conformes`; spec `2026-11-29-fuente-neutral-comandos`; evaluación de agnosticismo del 2026-12-02; ADR-44 y ADR-48 (propuestas)
> Fuente del estándar: https://agentskills.io/specification

## 1. Contexto y motivación

La metodología de Fragua ya tiene una fuente neutral (`commands/`, `skills/`, `agents/`), pero lo que cambia de una herramienta a otra vive repartido: `INTEGRACIONES` (carpeta de skills y un indicador `nativa` que trata a Claude Code como caso base), `PREFIJO_INVOCACION`, `FORMATOS_NATIVOS` (agentes), `PLANTILLAS_HOOKS` y `NOMBRES` (hooks) y ramas `esClaude` en el instalador y el doctor. No hay un solo lugar que diga, para una herramienta, qué carpeta, qué formato, qué puente, qué dialecto de MCP ni cómo bloquea su hook. Antigravity, además, no tiene entrada propia.

## 2. Objetivo

Un **enrutador de anfitriones**: una tabla declarativa de perfiles (uno por herramienta) y generadores que producen, desde la fuente neutral, la variante de cada herramienta. Ningún módulo pregunta «¿es Claude?»; pregunta por una capacidad del perfil. Cada skill de la fuente, de las generadas y los roles se valida con una prueba contra el perfil de cada anfitrión.

## 3. Decisiones

- **Una tabla, no ramas:** `core/enrutador/perfiles.js` es la única fuente de las diferencias entre herramientas (carpeta de skills, comandos y su formato, agentes, archivo de instrucciones y su puente a `AGENTS.md`, campos de frontmatter conservados, sustituciones, hook —archivo, eventos, semántica de bloqueo, falla abierta—, MCP —archivo, formato, dialecto—, alcance global, presupuesto de contexto) y de lo que **no** se confirmó (`sinConfirmar`, que no puede sostener una garantía).
- **Antigravity es un perfil más** (`antigravity`), con las rutas oficiales del spike §5.
- **Las tablas heredadas se derivan o se contrastan:** hasta que el instalador se invierta (spec `2026-12-03-instalador-invertido`), `INTEGRACIONES`, `PREFIJO_INVOCACION`, `FORMATOS_NATIVOS` y `PLANTILLAS_HOOKS` no se rompen; una prueba comprueba que coinciden con el perfil.
- **Marcadores neutrales** en la fuente (argumentos de la persona, raíz del paquete) que cada perfil resuelve a su sintaxis o a la CLI `fragua` cuando la herramienta no expone la variable. Son dos: `{{argumentos}}` (lo que la persona escribió tras el nombre) y `{{raiz-paquete}}` (la carpeta del paquete instalado). Sustituyen a `$1`, `[PLUGIN_DIR]`, `{PLUGIN_DIR}`, `${PLUGIN_DIR}`, `$CLAUDE_PLUGIN_ROOT`, `${CLAUDE_PLUGIN_ROOT:-.}` y a las rutas relativas a `$0`. Un marcador sin resolver en una variante es un error.
- **Cómo se resuelve cada marcador:** `{{raiz-paquete}}` → lo que el perfil expone (`${CLAUDE_PLUGIN_ROOT}` en el plugin de Claude Code); donde no expone nada, `$(fragua ruta-paquete)` dentro de código y una frase que nombra la CLI en prosa. `{{argumentos}}` → la sintaxis del perfil para comandos (`$ARGUMENTS`, `{{args}}`) o, donde no hay (skills y herramientas sin variable), «lo que la persona escribió a continuación» en prosa y `<texto de la persona>` dentro de código. Un instalador puede fijar una ruta ya resuelta (por ejemplo, instalación en el proyecto).
- **`allowed-tools`** solo se conserva donde el perfil lo documenta (Claude Code) y siempre como cadena separada por espacios; nunca sostiene una garantía de seguridad, la sostiene el guardián.
- **Campos que se quitan no se pierden:** si el perfil no admite `compatibility`, `metadata` o `license` en la cabecera de una skill (Gemini CLI solo documenta `name` y `description`), su contenido pasa a una línea del cuerpo para que la skill siga diciendo, por ejemplo, qué herramienta exige una función.
- **Topes del perfil:** si una skill supera la descripción máxima o el cuerpo máximo de bytes del perfil (Antigravity: 24 000), el generador **no la recorta ni mueve texto por su cuenta**: lo señala como error de validación. Hoy ninguna lo supera (la mayor mide 19 721 bytes antes de la nota de anfitrión); la regla existe para que no ocurra sin que se vea.
- **Comandos:** donde el perfil dice `md`, un archivo por comando (la fuente con los marcadores resueltos; Claude Code es un adaptador más); donde dice `toml` (Gemini CLI), un `.toml` generado de la fuente neutral (`prompt`, `description`, `{{args}}`) cuyo nombre sale de la ruta: `sdd.planificar` → `sdd/planificar.toml` → `/sdd:planificar` (subcarpeta = espacio de nombres, documentado), con tildes y mayúsculas plegadas a ASCII; donde dice `skills`, el comando es la skill generada (la vía común).
- **Sintaxis propia de Gemini en el cuerpo:** `!{`, `@{` y un `{{args}}` literal del texto fuente se rompen con un carácter de ancho cero y el generador lo avisa: Gemini ejecutaría el primero y no ofrece forma de escaparlos. El resto del cuerpo no se toca.
- **Claude Code lee comandos generados:** `anfitriones/claude/commands/` se genera de `commands/` y el manifiesto del plugin apunta ahí. Las skills del plugin siguen leyéndose de `skills/` (el plugin siempre escanea esa carpeta): sus marcadores no se resuelven dentro del plugin, solo en lo que se instala con las variantes (límite conocido, ver `verificacion.md`).

## 4. Requisitos y criterios de aceptación

### Requisito 001: tabla de perfiles

- **CA-001-01** Existe un perfil por cada herramienta que Fragua soporta: `claude`, `codex`, `gemini`, `antigravity`, `copilot`, `cursor`, `windsurf`, `opencode`, `kiro`, `zed`, `goose`, más la carpeta común `agents` y la genérica.
- **CA-001-02** Cada perfil declara carpeta de skills, comandos (formato), agentes, archivo de instrucciones y puente, hooks (o `null`), MCP (o `null`), alcance global, sustituciones, contexto y `sinConfirmar`.
- **CA-001-03** El perfil de Antigravity trae `.agents/skills`, `.agents/agents`, `.agents/hooks.json` con bloqueo `json-deny` y falla abierto, y `.agents/mcp_config.json` con `serverUrl`.
- **CA-001-04** Claude Code y Gemini declaran el puente a `AGENTS.md` que necesitan (`@AGENTS.md` en `CLAUDE.md`; `context.fileName` en `.gemini/settings.json`); Codex y Antigravity no lo necesitan.

### Requisito 002: coherencia con las tablas heredadas

- **CA-002-01** Para toda clave de `INTEGRACIONES`, el perfil existe y coincide en nombre y carpeta de skills.
- **CA-002-02** `PREFIJO_INVOCACION`, la carpeta de `FORMATOS_NATIVOS` y la ruta de `PLANTILLAS_HOOKS` coinciden con el perfil.

### Requisito 003: variantes por herramienta

- **CA-003-01** Una función pura produce, dada una skill fuente y un perfil, la variante de esa herramienta: conserva solo los campos que el perfil admite, resuelve los marcadores neutrales, y no deja referencias a rutas que solo existen con otra herramienta.
- **CA-003-02** Una función pura produce, dado un comando fuente y un perfil con `comandos.formato` `md` o `toml`, el archivo de comando de esa herramienta.
- **CA-003-03** Las 31 skills fuente, las 39 generadas y los 14 roles, en la variante de **cada** perfil, superan una validación contra el estándar y contra los límites del perfil (nombre igual a la carpeta, descripción de 1 a 1024, `compatibility` ≤ 500, sin campos que el perfil no admite, cuerpo bajo el tope del perfil).
- **CA-003-04** Ninguna variante contiene una referencia cruzada rota a otra skill ni a una ruta de otra herramienta.
- **CA-003-05** Los marcadores `{{argumentos}}` y `{{raiz-paquete}}` están en la fuente (`commands/`, `skills/`, `agents/`) y ningún `$1`, `[PLUGIN_DIR]`, `{PLUGIN_DIR}`, `${PLUGIN_DIR}` ni `$CLAUDE_PLUGIN_ROOT` de Claude Code queda en ella. Cada perfil los resuelve a su sintaxis o a la CLI `fragua`; una variante con un marcador sin resolver es un error.
- **CA-003-06** Si el perfil no admite `compatibility`, `metadata` o `license` en la cabecera, la variante conserva su contenido como una línea del cuerpo (la skill sigue diciendo para qué herramienta se diseñó).
- **CA-003-07** El comando de Gemini CLI es un `.toml` que un lector de TOML entiende, con `prompt` y `description`, `{{args}}` donde la fuente tenía `{{argumentos}}`, y sin sintaxis propia de Gemini (`!{`, `@{`) que no haya puesto el generador.
- **CA-003-08** Claude Code recibe sus comandos de `anfitriones/claude/commands/` (generados, comprobados byte a byte por la puerta de CI) y el manifiesto del plugin los lee de ahí.
- **CA-003-09** Una skill que supera la descripción máxima o el cuerpo máximo del perfil es un error de validación; el generador no la recorta.

### Requisito 004: auditoría de las skills fuente

- **CA-004-01** Cada skill fuente tiene el nombre igual a la carpeta, descripción de 1 a 1024 caracteres y, como objetivo de brevedad, de 512 o menos; el cuerpo tiene menos de 500 líneas y los recursos largos están en `references/`, `scripts/` o `assets/` a un solo nivel.
- **CA-004-02** Ninguna fuente lleva un campo propio de una herramienta; `compatibility` es honesto (dice qué herramienta exige una función, si alguna); `allowed-tools` es una cadena separada por espacios.

- **CA-004-03** Un validador por perfil comprueba una skill, un comando o un agente generados contra el estándar (nombre igual a la carpeta, de 1 a 64 caracteres en minúsculas, dígitos y guiones sin `--`; descripción de 1 a 1024; `compatibility` de 500 o menos; `metadata` de cadenas; `allowed-tools` como cadena sin comas) **y** contra los campos y topes del perfil, y detecta referencias cruzadas rotas: otra skill o comando nombrado que no existe en esa variante, una orden de Claude Code sin reescribir, o una carpeta que pertenece a otra herramienta. La mención de `CLAUDE.md`, `GEMINI.md` y similares es un aviso, no un error (nombra un archivo, no una ruta que se rompa); una línea que habla del guardián queda exenta de la comprobación de carpetas ajenas (protege `.claude/` con razón).

### Requisito 005: puertas de CI

- **CA-005-01** `node scripts/generar-skills.mjs --verificar` y `node scripts/generar-anfitriones.mjs --verificar` siguen siendo las puertas y fallan si algo diverge; la segunda valida además las variantes por perfil y compara byte a byte los comandos de Claude Code.
- **CA-005-02** Las dos puertas ejecutan la matriz completa (fuentes × perfiles de herramienta) y fallan con el nombre del archivo, el perfil y el motivo si una variante no supera la validación.

## 5. Fuera de alcance

Reescribir el instalador (spec `2026-12-03-instalador-invertido`); los escritores de MCP y de puentes (`2026-12-03-antigravity-y-mcp`); el adaptador de hook de Antigravity (`2026-12-03-hooks-y-guardian-neutrales`); probar las variantes en una herramienta real salvo lo que permitan Codex y Gemini instalados.
