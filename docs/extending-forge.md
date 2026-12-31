# Extender Fragua

> Tipo: Guía
> Última revisión: 2026-12-30: límites de cada pieza, agentes en el ciclo, instalación en otras herramientas, constitución y proveedores, contra el código de la 5.0.0-beta.4. El 2026-12-06, revisados contra el código (`core/enrutador/perfiles.js`, `core/instalacion/agentes-nativos.js`, `core/llm-providers/index.js`, `anfitriones/claude/`, `core/ciclo/perfiles.js`) los agentes en otras herramientas y los proveedores de modelos. El resto del documento conserva la revisión del 2026-11-10 (commit 55a9dd9) y **no se ha vuelto a comprobar**. Lo vigente sobre estado y anfitriones: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) y [ANFITRIONES.md](ANFITRIONES.md)

Cómo añadir un agente, un comando, una skill, un hook de proyecto o una regla de constitución, qué formato espera cada uno y qué límites tiene. Los pasos que exigen las pruebas, con los archivos exactos que hay que tocar, están en [CONTRIBUTING.md](../CONTRIBUTING.md). Aquí está el contenido de cada pieza. Para saber dónde vive cada módulo: [mapa-de-modulos.md](mapa-de-modulos.md).

## Qué se puede extender y hasta dónde

| Pieza | Dónde | Qué recibe | Límite principal |
|---|---|---|---|
| Agente | `agents/<nombre>.md` | Se invoca desde un comando con la herramienta `Task` de Claude Code; en otras herramientas la instalación reescribe `Task(` como `delegar_a_rol(` (`core/instalacion/construcciones-claude.js`) | **No es solo de Claude Code:** `fragua init` genera agentes nativos para Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, opencode y Kiro (`CLAVES_CON_AGENTE_NATIVO` en `core/instalacion/agentes-nativos.js`; carpetas en `core/enrutador/perfiles.js`); Windsurf, Zed, Goose y las carpetas común y genérica no tienen formato de agente confirmado ([ANFITRIONES.md](ANFITRIONES.md)). Ninguna está probada con un modelo y que cada herramienta invoque el agente instalado **no está verificado**. El ciclo verificado usa tres roles fijos; un agente nuevo solo entra como implementador de la tarea que lo nombre |
| Comando | `commands/<nombre>.md` | Un `/<nombre>` en Claude Code, y una skill generada para otras herramientas | La skill generada copia el cuerpo sin cambios y al instalarla se adapta el texto a cada herramienta (`core/enrutador/variantes.js`): lo que dependa de Claude Code puede no funcionar fuera |
| Skill | `skills/<nombre>/SKILL.md` | Las herramientas que leen el formato abierto de skills (no verificado fuera de Claude Code) | `allowed-tools` es experimental en ese formato |
| Hook de proyecto | `.sdd/hooks/<antes\|despues>_<comando>.sh` | Lo ejecuta el texto del comando | **No lo ejecuta el motor**: depende de que el modelo siga el comando. No cancela nada |
| Regla de constitución | `.sdd/memoria/constitucion.md` | Los agentes la leen; un hook aplica dos patrones | Solo dos reglas se aplican por máquina |
| Proveedor de modelos | `core/llm-providers/` | El ciclo verificado | Guía propia: [guia-anadir-proveedor.md](guia-anadir-proveedor.md) |
| Puerta de calidad | Sección `puertas:` de `sdd.config.yaml` | Se ejecuta tras las pruebas, en el mismo contenedor | [puertas-de-calidad.md](puertas-de-calidad.md) |

Cualquier cambio en el repositorio de Fragua sigue el flujo de [CONTRIBUTING.md](../CONTRIBUTING.md): una especificación en `.sdd/especificaciones/`, pruebas antes que código, y un ADR si la decisión no es trivial. Añadir un agente, comando o skill además obliga a actualizar las cifras que repiten los documentos.

## Agente

Un agente es un Markdown con una cabecera YAML **neutral** (no nombra modelos ni herramientas de ningún producto; spec `2026-12-01-independencia-del-anfitrion`, ADR-44) y un cuerpo con su rol. No hay plantilla en `plantillas/`: copia uno existente parecido (`agents/revisor.md` para uno de solo lectura, `agents/tester.md` para uno que escribe) y respeta su cabecera. Lo que recibe cada herramienta se **genera** desde esa fuente: Claude Code, en `anfitriones/claude/agents/` (`node scripts/generar-anfitriones.mjs`; el repositorio lo versiona y una prueba exige que esté al día); las demás, al instalar (`core/instalacion/agentes-nativos.js`).

```markdown
---
name: auditor-accesibilidad
description: Audita componentes de interfaz contra WCAG 2.1 y reporta las violaciones. Solo lee.
nivel: medio
herramientas: ["leer", "buscar"]
solo_lectura: true
goal: "Que cada violación reportada lleve el criterio WCAG y el archivo"
backstory: "Una auditoría sin criterio citado no se puede corregir"
---

# Agente: Auditor de accesibilidad

## Rol
...
```

Lo que comprueban las pruebas de catálogo (`tests/catalogo.test.js`, `tests/agent-cabecera-tools.test.js`):

- `name` igual al nombre del archivo; `description` no vacía.
- `nivel` solo `alto`, `medio` o `economico` (niveles neutrales de ADR-19; cada proveedor los traduce a un modelo). Claude Code recibe `model: opus|sonnet|haiku` generado desde ahí.
- `herramientas` como **lista entre corchetes y entre comillas**, no vacía, con el vocabulario de Fragua: `leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar` (`core/instalacion/vocabulario-herramientas.js`). Claude Code recibe `tools: ["Read", "Grep", "Glob", "Bash"]` generado; las demás herramientas, su tabla. Sin corchetes o sin comillas se leería como una lista vacía y la prueba avisa.
- `solo_lectura: true` en los agentes que no escriben; debe coincidir con la lista del guardián (`AGENTES_SOLO_LECTURA`, `tests/anfitriones-claude.test.js`).
- Si añades un agente, añade su color a `COLORES_CLAUDE` en `core/instalacion/generar-anfitrion.js` (un dato de presentación de Claude Code que la fuente no lleva) y ejecuta `node scripts/generar-anfitriones.mjs`.
- La cabecera antigua (`model:`, `tools:` con nombres de Claude Code) se sigue leyendo para agentes de terceros, con aviso.
- Un agente que cita `skills/<x>.md` necesita que esa skill exista.

`goal` y `backstory` son campos propios de Fragua. No existe un campo `phases`.

**Solo lectura frente a escritura.** Si el agente no debe modificar archivos, añádelo a `AGENTES_SOLO_LECTURA` en `core/evidencia/guardian-reglas.js`: el guardián le bloquea las escrituras. Para que tenga memoria, añádelo a `AGENTES_CON_MEMORIA` en `guardian/agent-memory.js`. El guardián reconoce al agente por `FRAGUA_AGENTE` (o `FORGE_AGENTE`) y, si no está, por `CLAUDE_AGENT_NAME`; si ninguna está definida, esos bloqueos no actúan (hoy solo Claude Code fija `CLAUDE_AGENT_NAME`; en opencode, solo su versión 2 informa del agente y está sin confirmar: [ANFITRIONES.md](ANFITRIONES.md)) ([SECURITY.md](../SECURITY.md)).

**Asistente.** `/sdd.crear-agente` es un comando que guía la creación con preguntas (nombre, rol, tipo, herramientas) y escribe el archivo. Es un texto que sigue el modelo, no un generador determinista: ejecuta después `npm test` para ver qué se le olvidó registrar.

**El ciclo verificado casi no usa tus agentes.** Sus tres roles son fijos (`planner`, `qa` y `coder`, en `core/ciclo/perfiles.js`) y sus capacidades las impone el motor, no el archivo del agente. Planifica `arquitecto`, escribe las pruebas `tester` e implementa el agente que nombre la tarea: solo ahí cabe uno nuevo. Por lo demás, un agente nuevo sirve para los comandos que lo invocan, en Claude Code y en las herramientas que reciben agentes nativos (arriba); que la invocación funcione fuera de Claude Code no está verificado.

## Comando

Un comando es un Markdown en `commands/`. Su cabecera lleva `description` y `allowed-tools`, ambos obligatorios y no vacíos (`tests/catalogo.test.js`):

```markdown
---
description: Una línea sobre qué hace el comando.
allowed-tools: Read, Write, Edit, Bash
handoffs:
  - etiqueta: "Siguiente paso"
    comando: sdd.algo-mas
---

# /sdd.<nombre> — Título

Instrucciones para el modelo...
```

- `handoffs` es opcional: sugiere el comando que sigue.
- `disable-model-invocation: true` es para lo que solo debe iniciar la persona (publicar). Solo llega a Claude Code. Ese comando no lleva `Bash` en `allowed-tools`, y ningún `handoffs` apunta a él: los demás dicen a la persona qué escribir.
- Cada comando genera una skill: `npm run generar-skills` escribe `skills-generadas/<nombre>/SKILL.md`. No se editan a mano, y `node scripts/generar-skills.mjs --verificar` falla si lo que hay en disco diverge.
- Declara el comando en `.claude-plugin/plugin.json`, menciónalo en `commands/sdd.ayuda.md` y mapéalo en `commands/sdd.md`.
- **Un comando es texto para el modelo.** Lo que pone lo ejecuta Claude Code interpretándolo; no hay código que lo garantice. Para que algo sea determinista, implementarlo en `core/` o en la CLI y que el comando lo invoque.

## Skill

Una skill sigue el formato abierto de Agent Skills: una carpeta con un `SKILL.md`.

- `name` igual al nombre de la carpeta (minúsculas, números y guiones, hasta 64 caracteres).
- `description` de 80 a 1024 caracteres: es lo que usa la herramienta para decidir cuándo cargarla.
- `allowed-tools` explícito.
- Declárala en `skills` de `.claude-plugin/plugin.json`.

Instalación en otras herramientas: `fragua init --integracion <clave>` copia las skills propias y las generadas de los comandos del perfil elegido a la carpeta de esa herramienta. Además instala los agentes como roles `rol-*` y, donde el formato está confirmado, como agentes nativos; los hooks, sin pedirlo en Codex, Antigravity y opencode, y con `--con-hooks` en las demás que los admiten ([ANFITRIONES.md](ANFITRIONES.md)). Que una skill instalada se invoque de verdad en otra herramienta **no se ha probado a mano** ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

## Hooks de proyecto (`.sdd/hooks/`)

Son scripts de shell que se ejecutan antes o después de un comando. Esto es lo que hacen y lo que **no** hacen, comprobado en el código:

- El texto del comando contiene una línea como `[ -f ".sdd/hooks/antes_implementar.sh" ] && bash .sdd/hooks/antes_implementar.sh`. **Quien lo ejecuta es la herramienta de código, porque el modelo sigue el comando.** El motor (`fragua run`, `core/`) no ejecuta estos hooks.
- **No cancelan nada.** La línea no mira el código de salida: un hook que termina con error no detiene el comando.
- **No reciben variables.** `FORGE_VERSION`, `SDD_SPEC_ACTIVA` o `SDD_PIPELINE_STEP` no se definen en ningún sitio. Si tu hook necesita el estado, léelo de `.sdd/estado.json`. Solo `antes_cada_tarea.sh` y `despues_cada_tarea.sh` reciben un argumento: el identificador de la tarea.
- Nombres que los comandos buscan: `antes_` y `despues_` de `constitucion`, `descubrir`, `especificar`, `planificar`, `tareas`, `implementar`, `cada_tarea` y `desplegar`; solo `antes_`: `importar`; solo `despues_`: `aclarar`, `analizar`, `canary`, `crear_app`, `crear_mcp`, `qa` y `retro`.
- En Unix, dale permiso de ejecución: `chmod +x`. `fragua init` deja un `.sdd/hooks/README.md` con esta lista.

Ejemplo que no depende de variables:

```bash
#!/bin/bash
# .sdd/hooks/antes_desplegar.sh
set -e
npm test
node -e "const e=require('./.sdd/estado.json'); console.log('Etapa:', e.pipeline_step)"
```

Si necesitas una barrera real antes de desplegar, no uses un hook de proyecto: usa una puerta de calidad (`puertas:` en `sdd.config.yaml`), que el motor ejecuta y de la que depende el veredicto.

## Constitución

`.sdd/memoria/constitucion.md` recoge las reglas del proyecto. Los agentes la leen como contexto. De todo lo que escribas allí, **el hook `post-write-conventions.js` solo aplica por máquina dos cosas**, que reconoce con estos patrones de texto:

| Regla | Cómo escribirla | Qué ocurre |
|---|---|---|
| Longitud máxima de función | `longitud función máxima: 50`, `max function lines: 50` o `funciones ≤ 50 líneas` | **Solo avisa**: el modelo ve el aviso y puede corregir, pero la escritura no se bloquea |
| Patrón prohibido | ``NUNCA: `patrón` ``, ``PROHIBIDO: `patrón` `` o ``NO USAR: `patrón` `` | **Bloquea** (código de salida 2) si el archivo escrito contiene ese texto, tal cual, como subcadena |

La **cobertura mínima** (`cobertura mínima: 80`, o `calidad.cobertura_tests_minima` en `sdd.config.yaml`) el hook la lee pero **ningún código la aplica**: hoy es solo una instrucción para el modelo. Si necesitas un umbral de cobertura que se cumpla, declara una puerta de calidad cuyo comando falle por debajo del umbral.

El hook también deduce estilo (comillas, punto y coma, sangría, nomenclatura) de ESLint y Prettier si existen. Cualquier otra frase de la constitución es una instrucción para el modelo, sin garantía. Además, un ADR **aceptado** de `.sdd/arquitectura/` con una sección `## Patrones prohibidos` se hace cumplir al escribir con el ciclo verificado (garantía G55 de [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md)).

## Proveedores de modelos

Los que existen (`PROVEEDORES_PRINCIPALES` en `core/llm-providers/index.js`) son `anthropic`, `openai` (con los alias `gpt`, `codex`, `azure`, `github-models` y `cursor`), `ollama` (alias `local`, `deepseek`, `llama`), `gemini` (alias `google`, `core/llm-providers/gemini-provider.js`, por HTTP sin SDK), `suscripcion-claude` y `suscripcion-codex` (experimentales: usan el programa oficial de tu herramienta y exigen tu permiso; ADR-80) y `stub`, el de pruebas. **El proveedor Gemini existe pero está sin probar con la API real**: solo se ha probado contra un servidor falso ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)); Gemini CLI, además, es un destino de instalación (anfitrión) distinto del proveedor. Para añadir uno: [guia-anadir-proveedor.md](guia-anadir-proveedor.md).

## Panel (`fragua ui`)

Sirve archivos estáticos de `ui/` y un servidor de solo lectura (`ui/server.js`). Una vista nueva: un archivo en `ui/src/`, un panel en `ui/index.html` y, si necesita datos, una ruta `GET` en el servidor. Dos reglas: todo lo que venga del proyecto y entre en `innerHTML` pasa por `ui/src/texto.js`, y la página no admite programas escritos dentro del HTML (se enlazan desde `ui/src/`). El panel no tiene contrato: puede cambiar ([api-reference.md](api-reference.md)).

## Prácticas que evitan problemas

- **Agentes:** herramientas mínimas; si el agente no escribe, que no tenga `escribir` ni `editar`. Describe el formato de salida y dónde se guarda.
- **Comandos:** una responsabilidad por comando; lee y escribe en `.sdd/`; si cambia la etapa del pipeline, hazlo con `fragua step`, que es lo que comprueba la aprobación, y no escribiendo `pipeline_step` a mano.
- **Skills:** sin estado entre invocaciones; documenta qué recibe y qué produce.
- **Todo:** si afirmas una capacidad en un documento, que haya una prueba o un módulo que la respalde.
