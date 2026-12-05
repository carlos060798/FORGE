# Especificación: auditoría de las skills y limpieza de contenido neutral (entrega 5 y parte de la 1)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-03
> Relacionada con: spec `2026-12-03-enrutador-de-anfitriones` (ADR-48, propuesta); spec `2026-12-02-skills-conformes`; spec `2026-12-01-independencia-del-anfitrion`; spike `2026-12-03-transversalidad/spikes/convenciones-anfitriones.md` (§1 estándar Agent Skills, §2 a §5 anfitriones); ADR-19 (niveles neutrales de modelo)
> Fuente del estándar: https://agentskills.io/specification

## 1. Contexto y motivación

La fuente de la metodología (`commands/`, `skills/`, `agents/`, `plantillas/`, `configuracion-ejemplo/`) debe ser neutral: lo propio de una herramienta es dato del enrutador, no prosa del camino principal. La medición del 2026-12-03 (`grep -il "claude\|anthropic"`) encontró que 9 de 39 comandos, 6 de 52 archivos de `skills/`, 4 de 18 plantillas y 4 de 12 archivos de `configuracion-ejemplo/` citan Claude Code o Anthropic en su camino principal: el nivel de esfuerzo `/effort` y `CLAUDE_CODE_EFFORT_LEVEL` como único camino en `sdd.configurar`, `claude mcp add` en `sdd.crear-mcp`, `CLAUDE.md` en `sdd.comprimir`, ids de modelo concretos en ejemplos y en `effort-router`, etc. Además, las 31 skills fuente no se han auditado contra el estándar abierto más allá de la cabecera: hay descripciones que dicen qué hacen pero no cuándo usarlas, dos skills (`vercel-deploy`, `github-connect`) con 10 y 13 archivos sueltos en la raíz de la carpeta (resúmenes, índices, manifiestos) y cuerpos de hasta 387 líneas, y referencias a comandos que no existen (`/sdd.github-connect`, `/sdd.revertir`, `/forge.deploy`).

Presupuestos de contexto distintos (spike §7.5): Claude Code recorta la descripción a 1536 caracteres, Antigravity comparte 20 000 tokens entre skills, subagentes y herramientas, Codex reserva el 2 % de la ventana. Descripciones breves y cuerpos cortos con revelación progresiva sirven a todas.

## 2. Objetivo

1. Las 31 skills fuente cumplen una auditoría con umbrales explícitos y comprobable por prueba: nombre, descripción breve con qué hace y cuándo usarla, cuerpo corto con lo largo en `references/`, `scripts/` o `assets/`, `compatibility` honesto, `allowed-tools` como cadena, sin campos propios de una herramienta y sin referencias cruzadas rotas.
2. Ningún comando, skill, agente, plantilla ni ejemplo de configuración usa productos (herramientas de código ni modelos) en su camino principal. Lo propio de una herramienta va en un apartado `En <herramienta>` al final, en `references/en-<herramienta>.md` (skills) o en un archivo cuyo nombre ya es de esa herramienta.
3. Queda un contador de menciones a productos por zona, con su umbral, que impide que vuelvan.

## 3. Decisiones

- **D1. Qué es «un producto».** Una herramienta de código (Claude Code, Codex, Gemini CLI, Antigravity, Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose), un proveedor o familia de modelos (Anthropic, OpenAI, ChatGPT, Gemini) o un id de modelo concreto (`claude-…`, `gpt-…`, `gemini-…`). No cuentan servicios de despliegue o de código (Vercel, GitHub): `deploy-vercel` y `github-connect` existen para ellos.
- **D2. Zonas permitidas.** Una mención solo es válida en (a) un apartado cuyo encabezado empieza por `En Claude Code`, `En Codex`, `En Gemini CLI` o `En Antigravity`, hasta el siguiente encabezado del mismo nivel o superior; (b) `references/en-*.md` de una skill (`en-<herramienta>.md`, o `en-proveedores-de-modelos.md` para la correspondencia nivel → modelo de `effort-router`) y la ruta a ese archivo cuando otro archivo lo enlaza; (c) la línea `compatibility:` de una skill; (d) las excepciones declaradas por archivo con su motivo (§5.3), que son archivos cuyo nombre ya es de una herramienta (`.claudeignore`, `.claude/CLAUDE.md`) o catálogos de lo soportado (proveedores de modelos del motor en `sdd.config.yaml`); (e) la frase autorizada «archivo de instrucciones de tu herramienta (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`)», que nombra a propósito los archivos que leen las herramientas soportadas; (f) los tokens `$CLAUDE_PLUGIN_ROOT` y `${CLAUDE_PLUGIN_ROOT…}`, que sustituye el generador de variantes (D9) y que dejarán de existir al fusionarlo.
- **D3. Equivalencias solo si están confirmadas.** En los apartados `En <herramienta>` solo se afirma lo que el spike o una comprobación posterior confirman. Confirmado: `codex mcp add <nombre> -- <comando>` y `gemini mcp add <nombre> <comando> [args]` (ayuda de cada CLI, ejecutada en esta máquina el 2026-12-03, sin añadir ningún servidor), `model_reasoning_effort` como clave de `config.toml` de Codex (documentación de la herramienta, sin probar en ella), `.agents/mcp_config.json` de Antigravity (spike §5). Sin confirmar, y así se escribe: control del nivel de razonamiento en Gemini CLI y Antigravity.
- **D4. `effort-router` y `cache-audit` se quedan.** Dependen de funciones de Claude Code (nivel de esfuerzo, semántica de caché de prompts de Anthropic). Se mantienen con `compatibility` honesto, un resumen neutral al principio y los detalles de Claude Code en `references/en-claude-code.md`. No se inventan equivalentes en otras herramientas.
- **D5. Niveles de modelo.** Los ids concretos pasan a `alto`, `medio`, `economico` (ADR-19). Los alias `opus`, `sonnet`, `haiku` que usa la configuración del motor no se tocan: son el vocabulario de `sdd.config.yaml` y de `presets/` y cambiarlos exige cambiar el motor (fuera de alcance, decisión del dueño §8).
- **D6. Archivos de documentación sueltos de una skill.** Los de `vercel-deploy` y `github-connect` (índices, resúmenes, manifiestos, listas de verificación) se mueven a `references/`; los scripts a `scripts/`; los ejemplos de datos a `assets/`. Se conservan, no se borran: su valor lo decide el dueño (§8).
- **D7. Apartado `En Claude Code` en comandos y fuentes adaptadas.** (El inventario de construcciones propias de Claude Code de las pruebas de adaptación no cuenta ni los apartados `En Claude Code` ni `references/en-*.md`: la adaptación quita aquellos y copia estos tal cual.) Los comandos se instalan en otras herramientas por sustitución de texto (`core/instalacion/construcciones-claude.js`), que convertiría el encabezado en «En tu herramienta de código» con contenido de Claude Code. Por eso el catálogo gana una regla que quita el apartado `En Claude Code` de los textos adaptados. Los apartados de otras herramientas se conservan. La regla es provisional hasta que el generador por anfitrión elija el apartado por herramienta.
- **D8. Las referencias cruzadas se validan contra lo que existe.** `/sdd.<x>` debe ser un archivo de `commands/`; `/forge.<x>` debe aparecer en `commands/forge.md` (es el enrutador de alias); `skills/<x>` debe ser una carpeta de `skills/`; `agents/<x>.md` debe existir; un enlace Markdown relativo debe resolver.
- **D9. No se tocan** los tokens `$ARGUMENTS`, `$CLAUDE_PLUGIN_ROOT`, `${CLAUDE_PLUGIN_ROOT}` ni `[PLUGIN_DIR]` (los reemplaza el generador de variantes, encargo A): si una línea los contiene se edita alrededor.

## 4. Requisitos y criterios de aceptación

### Requisito 001: auditoría de las 31 skills fuente

Umbrales: descripción 1 a 1024 (estándar) y como máximo **512**; cuerpo menos de **500** líneas (estándar) y como máximo **200** (objetivo); `compatibility` como máximo 500.

- **CA-001-01** Cada carpeta de `skills/` tiene `SKILL.md`, su `name` coincide con la carpeta y cumple el patrón del estándar (1 a 64, minúsculas, dígitos y guiones).
- **CA-001-02** Cada `description` tiene entre 1 y 512 caracteres, está en español y dice cuándo usarla (contiene una fórmula de uso: «Úsala», «Úsalo», «Se invoca», «cuando», «al pedir», «tras», «antes de»…).
- **CA-001-03** El cuerpo de cada `SKILL.md` tiene como máximo 200 líneas, sin excepciones.
- **CA-001-04** La carpeta de una skill contiene solo `SKILL.md` y las carpetas `scripts/`, `references/` y `assets/`; estas carpetas no tienen subcarpetas; todo archivo de ellas está enlazado con ruta relativa desde `SKILL.md`; todo enlace relativo de `SKILL.md` y de `references/*.md` resuelve a un archivo que existe.
- **CA-001-05** La cabecera solo lleva `name`, `description`, `license`, `compatibility`, `metadata` (texto a texto) y `allowed-tools`; este último es una cadena sin comas, sin corchetes y sin lista YAML.
- **CA-001-06** Las skills cuyo procedimiento exige una herramienta o servicio concreto declaran `compatibility` con él (`effort-router` y `cache-audit`: Claude Code; `vercel-deploy` y `deploy-vercel`: token o MCP de Vercel; `github-connect`: git y `gh`; `indexar-proyecto`: la CLI `fragua`; `observabilidad-consumo`, `memory-compactor` y `adr-indexer`: el hook del guardián que alimenta sus datos), y ninguna otra declara `compatibility` con un producto.
- **CA-001-07** Referencias cruzadas sin romper (D8) en `skills/`, `commands/` y `agents/`.
- **CA-001-08** Las pruebas existentes de skills (`skills-conformes`, `skills-estandar`, `skills-solo-claude`) y de adaptación siguen pasando; una prueba que fija texto cambiado a propósito se ajusta y `verificacion.md` lo dice.

### Requisito 002: contenido neutral

- **CA-002-01** El contador de menciones a productos (`tests/ayudas/medir-menciones-producto.js`) da **cero** fuera de las zonas de D2 en `commands/`, `skills/`, `agents/`, `plantillas/` y `configuracion-ejemplo/`. Cada excepción por archivo declara su motivo y sigue teniendo menciones (la lista no se pudre).
- **CA-002-02** No queda ningún id de modelo concreto (`claude-…`, `gpt-…`, `gemini-…`) en `commands/`, `skills/`, `agents/` ni `plantillas/` fuera de apartados `En <herramienta>`; los ejemplos usan `alto`, `medio`, `economico`.
- **CA-002-03** `sdd.configurar` describe el esfuerzo o razonamiento de forma neutral antes de cualquier herramienta y aporta la forma de ajustarlo en `## En Claude Code` y `## En Codex`, y declara sin confirmar Gemini CLI y Antigravity.
- **CA-002-04** Ningún comando ni plantilla menciona `CLAUDE.md` fuera de un apartado de herramienta: hablan del «archivo de instrucciones de tu herramienta (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`)» o de «el agente».
- **CA-002-05** `sdd.crear-mcp`, `sdd.exportar` y la plantilla `mcp-server.md` dan la instalación del servidor MCP en un apartado por herramienta, con las órdenes confirmadas de D3.
- **CA-002-06** `effort-router` y `cache-audit` tienen `compatibility` con «Claude Code», un resumen neutral antes del primer encabezado de procedimiento y `references/en-claude-code.md` enlazado desde `SKILL.md` con los detalles de Claude Code; su `SKILL.md` no menciona productos.
- **CA-002-07** El catálogo de construcciones quita el apartado `En Claude Code` de lo que se instala fuera de Claude Code (D7), y las pruebas de adaptación (`adaptacion-garantias`, `construcciones-claude`) pasan con las cifras de residuos y de baseline actualizadas.
- **CA-002-08** `node scripts/generar-skills.mjs --verificar` y `node scripts/generar-anfitriones.mjs --verificar` pasan tras la limpieza.

### Requisito 003: medición

- **CA-003-01** `tests/ayudas/medir-menciones-producto.js` cuenta, por zona y por producto, las menciones fuera de las zonas permitidas y las que están dentro, sin escribir nada; `verificacion.md` da las cifras antes y después.
- **CA-003-02** Una prueba falla si una zona supera su umbral (cero) o si una excepción declarada ya no tiene menciones.
- **CA-003-03** La prueba de la prueba: el contador detecta un producto en prosa, un id de modelo y no cuenta una mención dentro de `## En Codex`, de `compatibility:` ni de `references/en-*.md`.

## 5. Medición inicial (2026-12-03, antes del cambio)

Archivos con alguna mención (`claude`, `anthropic`, `codex`, `gemini`, `copilot`, `windsurf`, `antigravity`, `openai`, `chatgpt`, `opencode`, `kiro`, `gpt-`, `Cursor`, `Zed`, `Goose`):

| Zona | Archivos | Con menciones |
|---|---|---|
| `commands/` | 39 | 9 |
| `skills/` | 52 | 6 (7 con la palabra `cursor` en minúscula, que es paginación y no un producto) |
| `agents/` | 14 | 0 (2 con `cursor`, paginación) |
| `plantillas/` | 18 | 4 |
| `configuracion-ejemplo/` | 12 | 6 |

Las cifras exactas por producto las produce el contador y quedan en `verificacion.md`.

### 5.3 Excepciones por archivo (D2)

`plantillas/.claudeignore`, `configuracion-ejemplo/.claudeignore` y `configuracion-ejemplo/.claude/CLAUDE.md` (archivos que Claude Code lee por su nombre; `fragua init` los instala para esa herramienta); `configuracion-ejemplo/sdd.config.yaml` (catálogo de proveedores de modelos del motor: `anthropic`, `openai`, `ollama`, `gemini`); `configuracion-ejemplo/mcp-opcionales.json` (la URL del servidor MCP de GitHub contiene `githubcopilot.com`).

## 6. Fuera de alcance

- `AGENTS.md`, `CLAUDE.md`, `README*.md` y `docs/ANFITRIONES.md` (los consolida el arquitecto).
- Los tokens de D9.
- Cambiar el vocabulario `opus`/`sonnet`/`haiku` del motor y de los presets.
- Probar ninguna skill ni comando en una herramienta real.
- Los textos de `docs/` y de `.sdd/` que citen productos.

## 7. Plan de implementación (referencia, no vinculante)

1. Spec, ayuda de medición y pruebas en rojo (commit 1).
2. Reescritura de descripciones; mover lo largo a `references/`, `scripts/`, `assets/`; `compatibility`; referencias rotas.
3. Limpieza de comandos, plantillas y ejemplos; regla D7 en el catálogo; baseline y residuos.
4. Regenerar `skills-generadas/`, correr las puertas de CI, `verificacion.md`.

## 8. Decisiones que quedan para el dueño

- Si los resúmenes y manifiestos sueltos de `vercel-deploy` y `github-connect` se conservan en `references/` o se borran.
- Si el vocabulario `opus`/`sonnet`/`haiku` de la configuración del motor pasa a los niveles `alto`/`medio`/`economico` (cambia el motor y los presets).
- Si `sdd.config.yaml` conserva el catálogo de proveedores como excepción o se mueve a un `references/` de proveedores.
