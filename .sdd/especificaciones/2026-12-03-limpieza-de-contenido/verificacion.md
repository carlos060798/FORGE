# Verificación: auditoría de las skills y limpieza de contenido neutral

> Spec `2026-12-03-limpieza-de-contenido` (borrador, sin aprobar). Rama `tmp/arq-contenido`. Fecha: 2026-12-03.
> Lo que sigue dice, criterio a criterio, qué tiene prueba, qué quedó a medias y qué no se hizo. Las pruebas miden **texto**: ninguna skill, comando ni orden se ejecutó dentro de Claude Code, Codex, Gemini CLI ni Antigravity.

## Cifras antes y después (contador `tests/ayudas/medir-menciones-producto.js`)

Menciones a productos (herramientas de código, proveedores y ids de modelo) por zona. «Fuera» es lo que cuenta contra el umbral (cero); «dentro» está en zona permitida (apartado `En <herramienta>`, `references/en-*`, `compatibility`, excepción por archivo, frase autorizada).

| Zona | Archivos antes → después | Archivos con menciones fuera, antes → después | Menciones fuera, antes → después | Ids de modelo fuera, antes → después | Dentro, después |
|---|---|---|---|---|---|
| `commands/` | 39 → 39 | 9 → 0 | 49 → 0 | 3 → 0 | 31 |
| `skills/` | 52 → 62 (+10 de `references/`, `scripts/`, `assets/`) | 6 → 0 | 49 → 0 | 24 → 0 | 64 |
| `agents/` | 14 → 14 | 0 → 0 | 0 → 0 | 0 → 0 | 0 |
| `plantillas/` | 18 → 18 | 4 → 0 | 12 → 0 | 0 → 0 | 9 |
| `configuracion-ejemplo/` | 12 → 12 | 6 → 0 | 42 → 0 | 10 → 10 (excepción declarada: catálogo de precios del motor) | 40 |

«Antes» sin ninguna zona permitida (todo cuenta). Con el criterio más estrecho de la tarea, `grep -il "claude\|anthropic"`: `commands/` 9 → 4 archivos (todos con el apartado `En <herramienta>` o la frase autorizada), `skills/` 6 → 7 (4 archivos de `references/en-*.md` y los `SKILL.md` de `effort-router`, `cache-audit` y `orquestacion-ptc`, solo por `compatibility` o el enlace a su referencia), `plantillas/` 4 → 2 (`.claudeignore` y `mcp-server.md` con su apartado), `configuracion-ejemplo/` 4 → 3 (excepciones). `agents/` 0 → 0. Los 14 agentes y `plantillas/AGENTS.md` ya eran neutrales: no se tocaron.

Descripciones de skill: la más larga medía 290 caracteres (umbral 512), así que ninguna incumplía la longitud; 14 de las 31 no decían cuándo usarla (medido con la misma expresión regular de la prueba sobre `HEAD`) y se reescribieron; se reescribieron o ajustaron las 31 para unificar la fórmula y entrecomillarlas. Cuerpos (líneas tras la cabecera): antes 4 skills pasaban de 200 (vercel-deploy 369, github-connect 336, interpretar-idea 242, mejorar-prompt 226); ahora el mayor mide 182 (`critica-diseno`, sin tocar).

## Requisito 001: auditoría de las skills

| Criterio | Estado | Cómo |
|---|---|---|
| CA-001-01 nombre = carpeta | prueba | `tests/skills-auditoria.test.js` |
| CA-001-02 descripción 1-512, español, dice cuándo | prueba | ídem. «Dice cuándo» es una expresión regular de fórmulas de uso: detecta su ausencia, no que la frase sea buena |
| CA-001-03 cuerpo ≤ 200 | prueba | ídem. Sin excepciones |
| CA-001-04 estructura, enlaces | prueba | ídem. Solo `SKILL.md`, `scripts/`, `references/`, `assets/`; un nivel; todo archivo enlazado; enlaces relativos resueltos |
| CA-001-05 cabecera y `allowed-tools` | prueba | ídem, más `validarSkill(..., { estricto: true })` |
| CA-001-06 `compatibility` honesto | prueba, a medias | La lista de skills que exigen algo (`REQUISITOS_DE_ENTORNO`) la escribí yo leyendo cada skill; una skill que dependa de algo y no esté en la lista no se detecta |
| CA-001-07 referencias cruzadas | prueba | ídem. `/forge.<x>` vale si lo enruta `commands/forge.md`; `/sdd.<x>` debe ser un comando |
| CA-001-08 pruebas existentes | cumplido | ver «Pruebas ejecutadas». Se ajustaron dos trinquetes a propósito (abajo) |

Hallazgos de la auditoría que sí se arreglaron: 14 descripciones sin «cuándo»; referencias rotas (`/sdd.github-connect`, `/sdd.revertir`, `/forge.deploy`, `/sdd.spec`, `/sdd.init`, `/sdd.issue`, `/sdd.documentar`); `cache-audit` sin `compatibility`; `orquestacion-ptc` sin `compatibility`; descripciones en YAML sin comillas (ahora entrecomilladas, con una prueba que impide un «: » en un valor sin comillas); `compresion-tokens` con `compatibility` que decía «solo ejecuta Claude Code» (ahora neutral).

Qué se movió a `references/`, `scripts/`, `assets/`:
- `vercel-deploy` (369 → 70 líneas de cuerpo): los 6 pasos con su código a `references/pasos-del-flujo.md`; 9 documentos sueltos (`README`, `CHECKLIST`, `INTEGRATION`, `INDEX`, `MANIFEST`, `skill.yaml`, `FLOW.txt`, `EXEC-SUMMARY.txt`, `00-START-HERE.txt`) a `references/`, sin cambiar su contenido salvo rutas y el comando inexistente `/sdd.revertir`; `deploy.sh` y `vercel-deploy.sh` a `scripts/`; `estado.json.example` a `assets/`.
- `github-connect` (336 → 80 líneas de cuerpo): pasos y errores a `references/pasos-del-flujo.md` y `references/manejo-de-errores.md`; 7 documentos sueltos a `references/`; `github-connect.sh` a `scripts/`; `example-config.yaml` a `assets/`. Se quitaron del `SKILL.md` el apartado «Changelog» y una invocación `sdd skill github-connect --repo-name …` que no existe en la CLI.
- `interpretar-idea` (242 → 180), `mejorar-prompt` (226 → 133): ejemplos, plantillas y casos a `references/`. `indexador` (196 → 155) también movió su ejemplo de salida aunque ya cumplía.
- Documentos movidos describen todavía la disposición anterior (todo en la raíz); `SKILL.md` lo dice. Se conservan por la decisión D6 (el dueño decide si se borran).

## Requisito 002: contenido neutral

| Criterio | Estado | Cómo |
|---|---|---|
| CA-002-01 cero menciones fuera de zona | prueba | `tests/contenido-neutral.test.js`, una prueba por zona; las excepciones declaran motivo y deben seguir teniendo menciones |
| CA-002-02 sin ids de modelo | prueba | ídem, en `commands/`, `skills/`, `agents/`, `plantillas/`. `configuracion-ejemplo/sdd.config.yaml` los conserva (catálogo de precios del motor) |
| CA-002-03 `sdd.configurar` neutral | prueba | esfuerzo `bajo`/`medio`/`alto` neutral; `En Claude Code` (`/effort`, `CLAUDE_CODE_EFFORT_LEVEL`, `--effort`), `En Codex` (`model_reasoning_effort`), `En Gemini CLI y Antigravity` («sin confirmar») |
| CA-002-04 archivo de instrucciones | prueba | `sdd.comprimir`, `sdd.mapear`, `sdd.constitucion`, `simbolos-mapa`, `job-story-mejorar-prompt` |
| CA-002-05 instalación MCP por herramienta | prueba | `sdd.crear-mcp` y `plantillas/mcp-server.md`; `sdd.exportar` sin Claude |
| CA-002-06 `effort-router` y `cache-audit` | prueba | `compatibility` con «Claude Code», resumen neutral, `references/en-claude-code.md` enlazado; `effort-router` añade `references/en-proveedores-de-modelos.md` |
| CA-002-07 regla del catálogo | prueba | `apartado-claude-code` en `core/instalacion/construcciones-claude.js` (con su ejemplo en `tests/construcciones-claude.test.js`) |
| CA-002-08 puertas de generación | cumplido | `node scripts/generar-skills.mjs --verificar` y `node scripts/generar-anfitriones.mjs --verificar` en verde |

Hechos de las herramientas (D3) y cómo se comprobaron:
- `codex mcp add <NOMBRE> -- <COMANDO>...`: **comprobado en la ayuda** de Codex CLI 0.172.0 instalada aquí. No se añadió ningún servidor.
- `gemini mcp add <name> <commandOrUrl> [args...]` (transporte por defecto `stdio`, alcance por defecto `project`): **comprobado en la ayuda** de Gemini CLI 0.71.1 instalada aquí. No se añadió ningún servidor.
- `model_reasoning_effort` como clave de `config.toml` de Codex: **según la documentación** (config reference de la herramienta, página leída hasta el carácter 100 000 de 166 143); no probado. La opción `-c clave=valor` sí está en la ayuda de la CLI, pero que valga para esta clave no se probó.
- `/effort`, `CLAUDE_CODE_EFFORT_LEVEL`, `--effort`, `effortLevel` y los niveles `low` a `max` de Claude Code: **según la documentación** (https://code.claude.com/docs/en/model-config, página leída hasta el carácter 100 000 de 143 523); `claude` no está instalado en esta máquina, así que no se probó. **Contradice un detalle del texto anterior:** `sdd.configurar` decía que `xhigh` «equivale a ultracode»; la documentación trata `ultracode` como un modo aparte (`/effort ultracode`), así que esa frase se retiró.
- `.agents/mcp_config.json` de Antigravity: del spike (§5, documentación), sin probar; Antigravity no está instalado.
- Control del nivel de razonamiento en Gemini CLI y Antigravity: **sin confirmar**; el texto lo dice así. No se inventó equivalente.

## Requisito 003: medición

| Criterio | Estado |
|---|---|
| CA-003-01 contador por zona y producto | cumplido (`medirZona`, `medirTodo`; cifras arriba) |
| CA-003-02 prueba de umbral y de excepciones | cumplido |
| CA-003-03 la prueba de la prueba | cumplido |

## Cambios a pruebas existentes (a propósito)

- `tests/adaptacion-garantias.test.js`, `RESIDUOS_CONOCIDOS`: `sdd.comprimir` `CLAUDE.md` pasa de 5 a 2 (la frase autorizada nombra los tres archivos a propósito); desaparecen `sdd.configurar` `CLAUDE_*` y `sdd.construir` `.claude/`. El trinquete solo avanza.
- `tests/baseline-construcciones-claude.json`: regenerado con `tests/ayudas/medir-construcciones.js`. `inventarioDelFuente()` ya no cuenta los apartados `## En Claude Code` ni `references/en-*.md`: la adaptación quita aquellos y copia estos tal cual, así que no son construcciones que ella deba resolver. Sin ese cambio, lo propio de Claude Code que ahora vive en esos sitios habría subido el baseline.
- `tests/ayudas/medir-construcciones.js`: lo anterior. `core/instalacion/construcciones-claude.js`: regla nueva `apartado-claude-code` (antes de `claude-code-sujeto`; «Claude Code» sigue siendo la última).
- `scripts/emular-instalacion.mjs` (puerta de CI `npm run emular`), comprobación `sintaxis`: salta los archivos `references/en-<herramienta>.md`. La primera ejecución, sin ese cambio, falló 22 de 24 celdas porque `skills/cache-audit/references/en-claude-code.md` nombra `.claude/agents/` y el emulador prohíbe esa ruta en lo que se instala fuera de Claude Code. Esos archivos nombran su herramienta a propósito y se copian sin adaptar (el instalador solo adapta `SKILL.md`); si se quisiera lo contrario, habría que quitar la ruta de `en-claude-code.md`. Los `SKILL.md` y los roles siguen sometidos a la misma comprobación de antes.
- Ninguna prueba de las existentes fijaba el texto reescrito de las skills o comandos salvo las dos de arriba y `tests/camino-ligero-comandos.test.js` (confirmación explícita, `casilla`, `comprobar-sitio` y «sitio estático»), que sigue pasando.

## Qué NO se hizo o no se probó

- **Nada se probó dentro de una herramienta real.** Los textos «En <herramienta>» son documentación: dos órdenes están comprobadas en la ayuda de la CLI; el resto, leído de la documentación o del spike.
- **Los tokens `$CLAUDE_PLUGIN_ROOT` / `${CLAUDE_PLUGIN_ROOT:-.}` de `sdd.construir` siguen ahí** (dos menciones): son del encargo A. El contador los exime (frase y tokens en `sinZonasPermitidas`); al fusionar, ese reemplazo deja la exención sin efecto. Si el generador de A cambia sus marcadores, hay que revisar esa exención.
- **`sdd.construir` cambió su búsqueda de respaldo del mapper:** antes buscaba en `$HOME/.claude/plugins/sdd-es/…`; ahora en `$(npm root -g)/fragua/core/…` y la ruta de Claude queda descrita en `## En Claude Code`. No se ejecutó el mapper por ninguna de las dos rutas.
- **La regla `apartado-claude-code` es provisional** (D7): quita el apartado de Claude para el resto de herramientas, pero conserva los de Codex, Gemini CLI y Antigravity en todas (también en Claude Code). Lo correcto es que el generador por herramienta (encargo A) elija el apartado de la suya.
- **No se unificó el vocabulario `opus`/`sonnet`/`haiku`** de `sdd.config.yaml`, `presets/` y la configuración del motor (D5): `sdd.configurar` usa ahora `alto`/`medio`/`economico` y avisa de que la configuración acepta ambos. Los 14 agentes ya usaban `nivel:`.
- **`configuracion-ejemplo/sdd.config.yaml`** sigue citando proveedores y ids de modelo (excepción declarada: es el catálogo del motor). Tiene además dos frases de prosa («Recomendación de Anthropic», `cache … solo Anthropic`) que no cambié porque otras pruebas leen ese archivo.
- **`github-connect` sigue diciendo que el valor por defecto de `repo_visibility` es `public`.** La spec `2026-11-27-github-connect-seguro` (borrador) lo quiere `private`; no es de este encargo y no lo toqué.
- **`docs/` y `.sdd/` que citen productos o rutas movidas** (`docs/INVENTARIO-AGENTES-Y-SKILLS.md`, `docs-site/`): no se revisaron. La carpeta `docs-site/assets/data.js` cita `deploy-vercel` y `github-connect` por nombre, no por ruta de archivo.
- **No se midió que las descripciones nuevas mejoren la invocación automática** de ninguna herramienta; se escribieron con la fórmula «qué hace + Úsala cuando…» y en español natural.

## Pruebas ejecutadas

Todo en verde sobre el árbol de la rama:
- `node --test` sobre `skills-*`, `instalacion-*`, `agents-md-anfitrion`, `construcciones*`, `adaptacion*`, `comandos*`, `fuente-neutral*`, `anfitriones-claude`, `camino-ligero-comandos`, `contenido-neutral`, `agentes-nativos`, `fuentes-integraciones` y `evidencia-comando`: 294 pruebas, 294 pasan.
- `node --test` sobre `consistencia-cifras`, `consistency`, `plugin-manifest`, `docs-sin-afirmaciones-retiradas`, `garantias-documentadas`, `enlaces-no-verificados` y `sitio-docs`: 142 pruebas, 142 pasan.
- `npm run typecheck`, `node scripts/generar-skills.mjs --verificar` (39 al día) y `node scripts/generar-anfitriones.mjs --verificar` (14 al día): sin errores.
- `node scripts/emular-instalacion.mjs` (`npm run emular`), ejecución final: 24 instalaciones emuladas, 0 comprobaciones con falla (con la exención de `references/en-*.md` descrita arriba). Una ejecución intermedia, durante la que la máquina estuvo horas sin avanzar, dio además dos fallos que no se repitieron en la final y cuya causa no se investigó: «push forzado no bloqueado» en `claude/js/hooks` y «segunda pasada con código null» en `generica/js/idempotencia`.

No se ejecutó la suite completa (la corre el arquitecto).

## Texto para CHANGELOG e INDICE

### (a) CHANGELOG

```
### Cambiado (2026-12-03; spec `2026-12-03-limpieza-de-contenido`, borrador)

- **La fuente neutral deja de usar productos en su camino principal.** `commands/`, `skills/`, `agents/`, `plantillas/` y `configuracion-ejemplo/` pasaron de 152 menciones a herramientas de código, proveedores o ids de modelo (49 en comandos, 49 en skills, 12 en plantillas, 42 en ejemplos de configuración) a cero fuera de los apartados `## En <herramienta>`, de `references/en-*.md`, de `compatibility`, de cinco excepciones declaradas (archivos de Claude Code por su nombre y el catálogo de proveedores del motor) y de dos tokens del generador de variantes. `sdd.configurar` describe el esfuerzo de forma neutral y da `/effort` (Claude Code), `model_reasoning_effort` (Codex, según su documentación) y declara sin confirmar Gemini CLI y Antigravity; `sdd.crear-mcp` y `plantillas/mcp-server.md` dan `claude mcp add`, `codex mcp add` y `gemini mcp add` (las dos últimas comprobadas en la ayuda de cada CLI, ninguna probada añadiendo un servidor) y `.agents/mcp_config.json` para Antigravity (documentación). `effort-router` y `cache-audit` se mantienen con `compatibility` de Claude Code, un resumen neutral y sus detalles en `references/en-claude-code.md`. Nada se probó dentro de una herramienta real.
- **Las 31 skills pasan una auditoría con umbrales** (`tests/skills-auditoria.test.js`): descripción de 1 a 512 caracteres que dice cuándo usarla, cuerpo de como máximo 200 líneas (antes 4 skills pasaban de 200, hasta 369), solo `SKILL.md` más `scripts/`, `references/` y `assets/` a un nivel y enlazados, `compatibility` honesto y referencias cruzadas sin romper (se corrigieron siete comandos inexistentes). `vercel-deploy` y `github-connect` movieron sus 16 documentos sueltos a `references/`, sus scripts a `scripts/` y sus ejemplos a `assets/`.
- **El catálogo de construcciones gana la regla `apartado-claude-code`:** lo que se instala fuera de Claude Code pierde el apartado `En Claude Code` (provisional hasta que el generador por herramienta elija el apartado de la suya). `tests/ayudas/medir-menciones-producto.js` cuenta las menciones por zona y producto; `tests/contenido-neutral.test.js` las mantiene en cero.
```

### (b) Fila de `.sdd/INDICE.md`

```
| 2026-12-03-limpieza-de-contenido | Auditoría de las 31 skills (umbrales de descripción, cuerpo, estructura, `compatibility`, referencias) y limpieza de productos en comandos, skills, plantillas y ejemplos; contador de menciones por zona | borrador (implementada; **sin aprobar**) | mediano | ✅ | — | — | ✅ | 2026-12-03 |
```

### (c) Frases exactas para `docs/ANFITRIONES.md`

- «Los comandos, las skills, los agentes, las plantillas y los ejemplos de configuración de Fragua no usan el nombre de ninguna herramienta en su camino principal; lo propio de cada una está en apartados `En <herramienta>`, en `references/en-<herramienta>.md` o en archivos que esa herramienta lee por su nombre. Una prueba cuenta las menciones por zona y falla si aparece una fuera de esos sitios.»
- «Las órdenes `codex mcp add <nombre> -- <comando>` y `gemini mcp add <nombre> <comando> [args]` están comprobadas en la ayuda de cada CLI (Codex CLI 0.172.0 y Gemini CLI 0.71.1), sin añadir un servidor para probarlas. `claude mcp add` y `.agents/mcp_config.json` (Antigravity) vienen de la documentación y no se probaron en la herramienta.»
- «El esfuerzo de razonamiento se ajusta con `/effort`, `CLAUDE_CODE_EFFORT_LEVEL` o `--effort` en Claude Code y con `model_reasoning_effort` de `config.toml` en Codex, según la documentación de cada una, sin probar. En Gemini CLI y Antigravity no hay un control confirmado.»
- «`effort-router` y `cache-audit` dependen de funciones de Claude Code (nivel de esfuerzo y caché de prompts de Anthropic): se instalan en todas las herramientas con `compatibility` que lo dice, y fuera de Claude Code sirven solo de guía. No hay equivalente confirmado en otra herramienta.»
- «Las 31 skills cumplen el estándar abierto (https://agentskills.io/specification) en lo que una prueba puede medir: nombre, descripción de hasta 512 caracteres, cuerpo de hasta 200 líneas, `references/`, `scripts/` y `assets/` a un nivel y `allowed-tools` como cadena. Que cada herramienta las cargue y las invoque bien no está probado.»
