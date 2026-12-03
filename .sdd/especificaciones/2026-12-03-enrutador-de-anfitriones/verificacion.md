# Verificación: variantes por anfitrión, validación por perfil y puertas de CI (R003, R004 parte de validación, R005)

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/arq-skills` (desde `tmp/arquitecto`).
> Alcance de este documento: lo que cubre la rama `tmp/arq-skills`. Los criterios CA-001-xx y CA-002-xx (tabla de perfiles y coherencia con las tablas heredadas) los verificó el commit anterior de la spec; CA-004-01 y CA-004-02 (brevedad y prosa de las skills) los audita otro agente en paralelo.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-003-01 variante de una skill por perfil (campos del perfil, marcadores resueltos, sin rutas de otra herramienta) | **Tiene prueba** | `tests/enrutador-variantes.test.js` (grupo «variante de una skill»); en rojo antes del código (commit `284d61c`). `variantePorSkill` en `core/enrutador/variantes.js` |
| CA-003-02 variante de un comando (`md`, `toml`) | **Tiene prueba** | misma suite; Claude Code: la fuente con los marcadores resueltos, byte a byte; Gemini: `.toml` por comando |
| CA-003-03 31 skills, 39 generadas y 14 roles × los 13 perfiles superan la validación | **Tiene prueba** | misma suite, una prueba por perfil, más `validarMatriz` sobre el disco: **1268 variantes, 0 errores, 64 avisos** (`node scripts/generar-skills.mjs --verificar`) |
| CA-003-04 sin referencias cruzadas rotas ni rutas de otra herramienta | **Tiene prueba, con una excepción declarada** | misma suite. Seis comandos citados por la prosa de la fuente **no existen** (`/sdd.github-connect`, `/sdd.revertir`, `/sdd.spec`, `/sdd.init`, `/sdd.issue`, `/sdd.documentar`): el validador los avisa en vez de fallar y `REFERENCIAS_ROTAS_CONOCIDAS` es un trinquete (la lista no puede crecer y cada entrada debe seguir citada). Arreglarlos es trabajo de la auditoría de prosa |
| CA-003-05 marcadores en la fuente; cada perfil los resuelve; uno sin resolver es error | **Tiene prueba** | misma suite. Medido antes: `$ARGUMENTS` en **0** archivos de `commands/` y `skills/`; `$1` (argumento posicional de Claude Code) en 1 comando; la raíz del paquete como `[PLUGIN_DIR]`, `{PLUGIN_DIR}`, `${PLUGIN_DIR}`, `$CLAUDE_PLUGIN_ROOT` o `$(dirname "$0")` en 5 comandos, 5 skills y 1 agente. Ahora: `{{argumentos}}` en 1 comando y `{{raiz-paquete}}` en 11 archivos (28 usos) |
| CA-003-06 lo que el perfil quita de la cabecera sobrevive en el cuerpo | **Tiene prueba** | misma suite: en Gemini (solo `name` y `description`), `compatibility` y `metadata` pasan a líneas del cuerpo; las 3 skills con `compatibility` lo conservan en los 13 perfiles |
| CA-003-07 comando de Gemini CLI: TOML legible, `prompt`, `description`, `{{args}}`, sin sintaxis ajena | **Tiene prueba + comprobación contra Gemini real** | misma suite con un lector TOML mínimo independiente (`tests/ayudas/toml-minimo.js`); además los 39 `.toml` se leyeron con el lector TOML que trae Gemini CLI 0.71.1 (ver abajo) |
| CA-003-08 Claude Code lee comandos generados | **Tiene prueba** | misma suite; `anfitriones/claude/commands/` (39); `plugin.json` apunta ahí; `claude plugin validate .` lista 39 comandos, 31 skills y 14 agentes (ver abajo); `tests/adaptacion-garantias.test.js` e `tests/instalacion-equivalencia.test.js` comprueban que `init` copia los generados |
| CA-003-09 tope del perfil superado = error, sin recorte | **Tiene prueba** (sintética) | misma suite. **Ninguna skill real supera un tope hoy**: la mayor mide 19 721 bytes y Antigravity admite 24 000 |
| CA-004-03 validador por perfil (estándar + perfil + referencias) | **Tiene prueba** | `validarVariante` en `core/enrutador/validar.js`; pruebas negativas para cada regla (nombre ≠ carpeta, `--`, 65 caracteres, descripción, `compatibility`, `metadata`, `allowed-tools` con comas, campos del perfil, marcadores, `CLAUDE_PLUGIN_ROOT`, carpetas ajenas, guardián exento, aviso de `CLAUDE.md`, skill y comando inexistentes, TOML) |
| CA-005-01 puertas de CI | **Tiene prueba** | `node scripts/generar-skills.mjs --verificar` (39 al día; matriz válida) y `node scripts/generar-anfitriones.mjs --verificar` (14 agentes y 39 comandos al día, byte a byte; matriz válida). Hacen `exit 1` con el archivo, el perfil y el motivo |
| CA-005-02 las dos puertas ejecutan la matriz completa | **Tiene prueba** (`validarMatriz`, `validarVariantes`) | `scripts/fuentes-enrutador.mjs` |

## Decisiones tomadas (y por qué)

- **Marcadores `{{argumentos}}` y `{{raiz-paquete}}`**, resueltos según la posición: dentro de código (`$(fragua ruta-paquete)`, `<texto de la persona>`) o en prosa (una frase). Un instalador puede fijar la ruta (`raizPaquete`) o el modo `proyecto`.
- **`fragua ruta-paquete`** es un subcomando nuevo (4 líneas en `cli/index.js`): imprime la carpeta del paquete. Sin él, la variante de Codex, Antigravity, Cursor… habría citado una CLI que no existe. Lo prueba `tests/enrutador-variantes.test.js`.
- **Perfil: dos campos nuevos en `sustituciones`** (`argumentosEnSkill`, `textoNativo`) en `core/enrutador/perfiles.js`. `textoNativo` evita preguntar «¿es Claude?»: la fuente está escrita en el vocabulario de Claude Code, así que su variante solo resuelve marcadores (sin nota de anfitrión ni reescritura).
- **Gemini CLI, nombre del comando:** `sdd.planificar` → `.gemini/commands/sdd/planificar.toml` → `/sdd:planificar` (subcarpeta = espacio de nombres, documentado en la página de comandos personalizados). El lector de Gemini conserva los puntos, pero los caracteres fuera de `[a-zA-Z0-9_.-]` pasan a `_` (`diseñar` sería `dise_ar`), así que las tildes se pliegan: `sdd/disenar.toml`. Se prefirió la forma documentada a `sdd.planificar.toml` (funcionaría por el código, no por la documentación).
- **Sintaxis propia de Gemini en un cuerpo:** Gemini no ofrece escape de `!{`, `@{` ni `{{args}}`; el generador los rompe con un carácter de ancho cero y avisa. **Hoy ningún comando los contiene** (medido con grep); la regla está probada con un texto sintético.
- **Tope de cuerpo/descripción:** error de validación, no recorte ni traslado automático (ver spec).
- **Referencias a prosa que no existe:** aviso con trinquete (ver CA-003-04).
- **`CLAUDE.md`/`GEMINI.md` mencionados en otra herramienta:** aviso, no error. Hoy 5 menciones de `CLAUDE.md` en `sdd.comprimir` generan avisos en los perfiles que no son Claude.
- **Cambios en la fuente (solo tokens):** los de marcadores listados arriba; en `sdd.configurar` se quitó la línea `PLUGIN_DIR=$(dirname $(dirname $0))`, que definía la variable que sustituye el marcador; en `sdd.construir` el bloque que buscaba el mapper en `~/.claude/plugins/sdd-es/` y `${CLAUDE_PLUGIN_ROOT:-.}` queda en `MAPPER="{{raiz-paquete}}/core/ir-to-spec-mapper.js"` con la copia local como respaldo; en `wireframe-mvp` la **cabecera** (`description`) dejó de llevar una ruta con marcador (la descripción no se sustituye de forma fiable).
- **Cambios en código heredado:** `adaptarSkill`, `agenteARol` y `notaDeAnfitrion` delegan en `core/enrutador/variantes.js` (misma firma); `aplicarConstrucciones` resuelve los marcadores antes de reescribir; la nota de anfitrión ya no cita `$CLAUDE_PLUGIN_ROOT`; `agenteANativo` adapta también la **descripción** (varios agentes nativos llevaban `/sdd.planificar` o `/sdd.implementar` sin reescribir en la descripción); los campos quitados que se conservan en el cuerpo también pasan por la adaptación.

## Cambios en pruebas existentes (comportamiento cambiado a propósito)

- `tests/plugin-manifest.test.js` y `tests/consistency.test.js`: `commands` es `./anfitriones/claude/commands/`.
- `tests/adaptacion-garantias.test.js`: `init` copia comandos de `anfitriones/claude/commands/`; se quitaron 4 residuos conocidos que ya no existen (`$ARGUMENTS` en `sdd.constitucion`, `.claude/`, `CLAUDE_*` y `CLAUDE_PLUGIN_ROOT` en `sdd.construir`). `tests/baseline-construcciones-claude.json` bajó en consecuencia (trinquete).
- `tests/instalacion-equivalencia.test.js`: los comandos instalados se comparan con los generados.
- `tests/fixtures/anfitriones/claude/agents/product-designer.md`: la referencia dorada lleva `${CLAUDE_PLUGIN_ROOT}` en lugar de `{PLUGIN_DIR}` (el agente de Claude Code **cambia en esas dos líneas**: es la única diferencia byte a byte de los agentes de Claude respecto a antes).

## Lo que se comprobó contra las herramientas reales

- **`claude plugin validate .`** (Claude Code 2.1.333, binario de la extensión de VS Code): «Validation passed with warnings»; lista 39 comandos, 31 skills y 14 agentes. Los avisos (`CLAUDE.md` en la raíz del plugin; sin icono) ya existían. Además, en un plugin de prueba: un `commands` personalizado **sustituye** a la carpeta `commands/` por defecto, mientras que `skills` **suma** a `skills/` y un nombre repetido no da error (gana uno sin aviso).
- **Gemini CLI 0.71.1:** (1) el lector TOML de su paquete (`require_toml` de `chunk-4UW3VJTT.js`) leyó los 39 `.toml` generados: todos con `prompt` de texto y `description` de texto; (2) en un proyecto de prueba con las 84 skills y roles generados en `.gemini/skills/` (carpeta de confianza forzada con `GEMINI_CLI_TRUST_WORKSPACE=true`), `gemini skills list` descubrió **84 skills** sin avisos de formato; (3) se leyó el cargador de comandos del paquete (`FileCommandLoader`) para confirmar que la ruta relativa define el nombre (separador de carpeta → `:`) y cómo trata `{{args}}`, `!{` y `@{`; sin `{{args}}` Gemini añade la invocación completa al final del prompt.

## Lo que NO se pudo comprobar o NO se hizo

- **Los comandos de Gemini no se vieron en `/help`**: listarlos exige la sesión interactiva y no hay orden de solo lectura (`gemini skills list` no los incluye; escribir `/commands list` con `-p` no se ejecutó porque, si el texto no se reconociera como comando, se enviaría al modelo). Lo comprobado es la lectura del archivo y la regla de nombres por el código, **no** que `/sdd:planificar` funcione en una sesión.
- **Ninguna variante se probó dentro de Codex, Antigravity, Cursor, Copilot, Windsurf, opencode, Kiro, Zed ni Goose**: solo texto contra el estándar y contra la tabla de perfiles (cuyos campos `sinConfirmar` siguen aplicando). Codex 0.172.0 está instalado, pero no se ejecutó con las variantes.
- **Las skills del plugin de Claude Code se leen crudas de `skills/`** (el plugin siempre escanea esa carpeta): los **5 skills con `{{raiz-paquete}}`** (`cache-audit`, `critica-diseno`, `effort-router`, `elegir-direccion`, `wireframe-mvp`) llegan al plugin con el marcador sin resolver (antes llegaban con `{PLUGIN_DIR}`, igual de roto). La solución limpia exige mover la fuente neutral de las skills a otra carpeta y generar `skills/` como se hace con los comandos: **decisión del dueño/arquitecto**, no se hizo.
- **Instalación de Claude Code en el proyecto:** `copiarNucleo` copia ahora `anfitriones/claude/commands/` a `.claude/commands/`, que lleva `${CLAUDE_PLUGIN_ROOT}` (variable que solo existe dentro de un plugin). Los comandos `sdd.configurar`, `sdd.constitucion`, `sdd.construir`, `sdd.diseñar` y `sdd.exportar` quedan con esa variable sin definir en una instalación por proyecto (antes quedaban con `{PLUGIN_DIR}`, igual de roto). El instalador invertido debe llamar a `varianteDeComando(..., { modo: 'proyecto' })`, que da `$(fragua ruta-paquete)`. Las skills copiadas a `.claude/skills/` también llevan el marcador crudo.
- **Sustitución de `${CLAUDE_PLUGIN_ROOT}` en el cuerpo de un agente** de plugin: según la documentación (spike §2) se sustituye en el contenido de skills y comandos; en agentes **no se probó**.
- **Variante de agente de Antigravity** (`agentes.formato: 'antigravity'`): `agentes-nativos.js` no tiene ese formato, así que `varianteDeAgente` devuelve `null` para ese perfil (sus roles sí existen como skills `rol-*`). Pertenece a otra spec.
- **`handoffs`, `aliases` y `allowed-tools` de un comando** no pasan al `.toml` de Gemini (no tiene dónde); en las skills generadas siguen como `metadata` (`forge-handoffs`).
- **Colisión de nombre en Gemini:** `/compact` es alias integrado de `/compress`; el cargador busca primero por nombre exacto, así que el comando `compact.toml` prevalece. No se probó en sesión.
- No se ejecutó la suite completa (`npm test`).

## Pruebas ejecutadas

`node --test tests/enrutador-*.test.js tests/skills-*.test.js tests/instalacion-*.test.js tests/agents-md-anfitrion.test.js tests/anfitriones-claude.test.js tests/construcciones*.test.js tests/adaptacion*.test.js tests/plugin-manifest.test.js`, más `agentes-nativos`, `commands`, `consistency`, `consistencia-cifras`, `catalogo`, `empaquetado`, `doctor-*`, `hooks-anfitrion`, `guardian-autonomo-instalacion`, `escritura-global`, `sitio-docs`, `cli-ayuda`, `camino-ligero-*`, `aprobacion-verificable`, `constitucion-provisional`, `comandos-estado-json`, `ayuda-sin-sintaxis-retirada`; `npm run typecheck`; `node scripts/generar-skills.mjs --verificar`; `node scripts/generar-anfitriones.mjs --verificar`; `npm run emular`.

Resultados (2026-12-02): el barrido dio 994 pruebas, 985 pasan y 6 fallan con duraciones de unas 9 horas (el equipo se suspendió a mitad de la ejecución); los 7 archivos afectados se relanzaron: 145 pruebas, 142 pasan, 0 fallan (el resto se salta en este sistema). `tsc` sin errores; las dos puertas en verde (1268 variantes, 0 errores, 64 avisos); `npm run emular`: 24 instalaciones emuladas, 0 comprobaciones con FALLA.

## Archivos que otros agentes podrían haber tocado también (conflictos al fusionar)

`commands/sdd.configurar.md`, `sdd.constitucion.md`, `sdd.construir.md`, `sdd.diseñar.md`, `sdd.exportar.md`; `skills/cache-audit`, `critica-diseno`, `effort-router`, `elegir-direccion`, `wireframe-mvp` (solo las líneas con tokens); `agents/product-designer.md`; `skills-generadas/*` (regenerar con `node scripts/generar-skills.mjs`) y `anfitriones/claude/*` (regenerar con `node scripts/generar-anfitriones.mjs`: **no se resuelven a mano**); `tests/adaptacion-garantias.test.js` (lista de residuos) y `tests/baseline-construcciones-claude.json`; `cli/comandos/instalar.js` (una línea); `cli/index.js` (subcomando `ruta-paquete`); `core/enrutador/perfiles.js` (dos campos por perfil); `core/instalacion/adaptar-anfitrion.js`, `construcciones-claude.js`, `agentes-nativos.js`, `generar-anfitrion.js`.

## Texto para CHANGELOG e INDICE

### (a) CHANGELOG

```
### Añadido (2026-12-02; spec 2026-12-03-enrutador-de-anfitriones, borrador)
- Generador de variantes por anfitrión (`core/enrutador/variantes.js`, `marcadores.js`, `validar.js`, `matriz.js`): de una skill, un comando o un agente de la fuente neutral al archivo de cada herramienta, con los campos, topes y variables de su perfil. Dos marcadores neutrales en la fuente (`{{argumentos}}`, `{{raiz-paquete}}`) sustituyen a `$1`, `{PLUGIN_DIR}` y `$CLAUDE_PLUGIN_ROOT`. Gemini CLI recibe un `.toml` por comando (`.gemini/commands/sdd/planificar.toml` → `/sdd:planificar`). Nuevo subcomando `fragua ruta-paquete`.
- Validador por perfil y matriz (fuentes × 13 perfiles, 1268 variantes) en las puertas `generar-skills --verificar` y `generar-anfitriones --verificar`.
### Cambiado (2026-12-02; misma spec)
- Claude Code lee sus comandos de `anfitriones/claude/commands/` (generados, comprobados byte a byte); `.claude-plugin/plugin.json` y `fragua init` los toman de ahí. `agents/product-designer.md` resuelve la raíz del plugin en el agente de Claude Code.
- `adaptarSkill`, `agenteARol` y `notaDeAnfitrion` delegan en el generador; la descripción de los agentes nativos también se adapta.
```

### (b) Fila de `.sdd/INDICE.md` (si la rama de perfiles no la añadió ya; columnas ID, Título, Estado, Tamaño, Spec, Plan, Tareas, Verif, Fecha)

```
| 2026-12-03-enrutador-de-anfitriones | Enrutador de anfitriones: tabla de perfiles, variantes de skills, comandos y agentes por herramienta con marcadores neutrales, validador por perfil y matriz en CI; comandos de Claude Code generados | borrador (implementada R001-R003 y R005 y la validación de R004; **sin aprobar**) | grande | ✅ | — | — | ✅ | 2026-12-03 |
```

### (c) Frases exactas para `docs/ANFITRIONES.md`

- «Fragua genera, desde una fuente neutral, la variante de cada herramienta: los campos de cabecera que su perfil admite, las órdenes `/sdd.x` en su forma de invocar y los marcadores de argumentos y de raíz del paquete resueltos a su sintaxis o a la CLI `fragua`. Una prueba valida **texto** de esas variantes contra el estándar Agent Skills y contra su perfil en las 13 filas de la tabla; no prueba que funcionen dentro de cada herramienta.»
- «En Gemini CLI los comandos de Fragua son archivos `.toml` en `.gemini/commands/` (`/sdd:planificar`, `/forge`). El lector TOML de Gemini CLI 0.71.1 los leyó todos y `gemini skills list` descubrió las 84 skills y roles generados; **no se vieron los comandos en una sesión** (`/help` es interactivo).»
- «En Codex, Antigravity, Cursor, Copilot, Windsurf, opencode, Kiro, Zed y Goose los comandos son skills; las variantes se generan y validan como texto y **no se han probado en la herramienta**.»
- «Las skills del plugin de Claude Code se leen sin pasar por el generador: cinco de ellas citan la raíz del paquete con un marcador que el plugin no resuelve (límite conocido). Los comandos y los agentes del plugin sí salen generados.»
- «`fragua ruta-paquete` imprime la carpeta del paquete instalado; las variantes de las herramientas que no exponen una variable de plugin lo usan para localizar `craft/`, `design-systems/` y `presets/`.»
