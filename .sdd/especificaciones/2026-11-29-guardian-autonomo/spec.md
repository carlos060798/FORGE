---
id: 2026-11-29-guardian-autonomo
titulo: "Guardián autónomo en el proyecto: el hook de las otras herramientas deja de depender de `fragua` en el PATH"
tamano: grande  # micro | pequeño | mediano | grande
estado: borrador  # sin aprobar: la aprobación es del dueño del proyecto
creada: 2026-11-29
actualizada: 2026-11-29
autor: humano  # humano | importado
constitucion_version: 1.1.0
etiquetas: [guardian, hooks, agnosticismo, instalacion, diseno]
---

# Especificación: Guardián autónomo en el proyecto

> **Estado: borrador de DISEÑO, sin aprobar y sin implementar.** La aprobación y la ratificación son del dueño; ningún agente las marca. Este documento no cambia código: lo escribe un diseñador mientras otro agente modifica `claude-hooks/pre-tool-guard.js` y archivos vecinos. ADR relacionado en estado «propuesta»: `ADR-39-guardian-autonomo-en-el-proyecto.md`.
>
> **Etiquetas de evidencia:** `[V]` verificado leyendo el código de esta rama; `[D]` deducido por lectura; `[NV]` no verificado (requiere la herramienta real); `[DOC]` lo dice la documentación guardada en `docs/ANFITRIONES.md` o en los spikes de `.sdd/especificaciones/2026-11-10-metodologia-agnostica/spikes/`, leída, no probada.

## 1. Contexto y motivación

### 1.1 Lo que pasa hoy

Para las seis herramientas con adaptador de hook que no son Claude Code (Cursor, Copilot, Gemini CLI, Codex, Windsurf y opencode), `init --con-hooks` escribe un archivo de configuración cuyo hook ejecuta la orden `fragua guardian evaluar --anfitrion <x>` (`core/instalacion/hooks-anfitrion.js`: `ordenDeGuardian`, `PLANTILLAS_HOOKS`) `[V]`. Esa orden:

1. exige que `fragua` esté en el `PATH` de quien lanza el hook `[V]`;
2. por dentro (`cli/comandos/guardian.js`, `ejecutarHook`) localiza `claude-hooks/pre-tool-guard.js` **dentro del paquete** (`PLUGIN_DIR`), no del proyecto `[V]`.

Con una instalación local (`npm i fragua` en el proyecto, sin `-g`), `fragua` solo vive en `node_modules/.bin`, que no está en el `PATH` de un hook. El guardián **no actúa** y, según la herramienta, o bloquea toda acción (Cursor con `failClosed`, opencode) o deja pasar todo en silencio (Gemini, Codex, Windsurf: fallan abiertos) `[V]` (`nota` de cada plantilla). Lo vio el barrido de instalación del 2026-11-28 (`docs/analisis/INFORME-GENERAL-2026-11-28.md` §3.4, fallo 6, «suposición» en ese informe; aquí queda explicado por el código). `fragua doctor` ya avisa si `fragua` no está en el `PATH` (`cli/comandos/doctor.js`, `fraguaEnPath`) `[V]`, pero avisar no arregla.

Hay dos problemas más en el mismo mecanismo:

- **Identidad del agente.** Las guardas de los agentes de solo lectura dependen de `CLAUDE_AGENT_NAME`, que solo define Claude Code (`agenteActivo` en `claude-hooks/shared/entorno.js` acepta antes `FRAGUA_AGENTE`/`FORGE_AGENTE`) `[V]`. Sin identidad el guardián avisa y **desactiva esas guardas** (`pre-tool-guard.js`, aviso AG-01) `[V]`. En las otras seis herramientas nadie define ninguna de las dos variables: `adaptarAgentsMd` ya lo dice al usuario («ninguna herramienta define `FRAGUA_AGENTE`») `[V]`.
- **Tres herramientas fallan abiertas** (Gemini, Codex, Windsurf) `[V][DOC]`: un error del hook, un tiempo agotado o un comando inexistente deja pasar la acción. Hoy se documenta como «consultivo» (`docs/ANFITRIONES.md`).

### 1.2 Lo que ya está bien y no debe romperse

El hook de Claude Code **ya es autónomo en el proyecto** `[V]`: `init` copia `claude-hooks/` a `.claude/hooks/` (`cli/comandos/instalar.js`, `copiarNucleo`), sustituye `shared/protegidos.js` y `shared/guardian-reglas.js` por copias de la fuente única de `core/evidencia/`, copia `claude-hooks/package.json` (`"type": "module"`) y registra el comando con `$CLAUDE_PROJECT_DIR` y fallo de arranque = salida 2 (`core/instalacion/guardian-claude.js`, spec `guardian-cierre-c07`). Ese camino **no se toca**.

## 2. Objetivo

Que el guardián de las otras herramientas funcione con una instalación local y sin `fragua` en el `PATH`, que una copia vieja o dañada se detecte y se diga, y que las guardas por agente tengan una vía de identidad propia de Fragua, **sin cambiar lo que recibe Claude Code**.

## 3. Alcance

**Dentro:** una copia autónoma del evaluador dentro del proyecto; el registro de los seis hooks apuntando a ella; su actualización, su sello y su comprobación en `doctor`; el comportamiento ante copia ausente o corrupta; la vía de identidad del agente; las pruebas, incluida la matriz de los 7 anfitriones.

**Fuera:** cambiar las reglas del guardián (`core/evidencia/guardian-reglas.js`, subtrabajo 1A del plan MVP); cambiar `claude-hooks/pre-tool-guard.js` (subtrabajo 1B, lo hace otro agente); añadir adaptador a Kiro, Zed o Goose (siguen sin hook confirmado); volver «impuesto» lo que la herramienta deja abierto (no depende de Fragua); probar nada en una herramienta real (queda como pasos manuales declarados en §9).

## 4. Diseño

### 4.1 La copia autónoma: `.fragua/guardian/`

`init --con-hooks` (y `update`, si la instalación tiene `con_hooks: true`) escribe en el proyecto:

```
.fragua/guardian/
  package.json            {"type":"module"}          (misma razón que claude-hooks/package.json)
  entrada.js              punto de entrada: node .fragua/guardian/entrada.js --anfitrion <x> [--memoria] [--agente <nombre>]
  pre-tool-guard.js       copia byte a byte de claude-hooks/pre-tool-guard.js
  agent-memory.js         copia de claude-hooks/agent-memory.js (solo si la herramienta tiene memoria)
  shared/                 config.js, entorno.js, guardian-reglas.js, protegidos.js, hooks-anfitrion.js
  SELLO.json              {fragua, contrato, archivos:{ruta: sha256}, anfitriones, generado}
```

Decisiones de diseño:

- **El evaluador es el mismo código que el de Claude Code.** No se reescribe nada: `pre-tool-guard.js` y `shared/*` son copias de los de `claude-hooks/` (con las mismas sustituciones de `shared/protegidos.js` y `shared/guardian-reglas.js` por la fuente de `core/evidencia/`). Así una regla nueva llega a los dos caminos y no hay un segundo guardián que se desfase.
- **Sin `node_modules` y sin `PATH` de `fragua`.** Solo se necesita `node` (≥20, el mínimo del proyecto). El script se lanza con la ruta del proyecto; no importa nada del paquete `fragua`. `[D]`: los módulos copiados solo importan de `node:*` y entre sí (el guardián ya se instala así en `.claude/hooks`). Una prueba debe fijarlo (CA-A04).
- **`entrada.js` es nuevo y pequeño** (~60 líneas). Hace lo que hoy hacen `cmdGuardian`/`correr`/`ejecutarHook` de `cli/comandos/guardian.js`: lee el evento por la entrada estándar, lo traduce con `traducirEvento` (copia de `core/instalacion/hooks-anfitrion.js` en `shared/`), ejecuta `pre-tool-guard.js` con `process.execPath` y la raíz del proyecto, y devuelve 0 o 2. Para no tener dos implementaciones, la lógica común se mueve a un módulo `claude-hooks/guardian-anfitrion.js` (función `evaluarEvento({ cual, anfitrion, entrada, dirScripts, env, cwd })`) que usan **tanto** `cli/comandos/guardian.js` (con `dirScripts = PLUGIN_DIR/claude-hooks`) **como** `entrada.js` (con `dirScripts = su propia carpeta`). `cli/comandos/guardian.js` queda como la orden de compatibilidad para quien ya la tenga registrada o la use a mano.
- **Raíz del proyecto por ubicación, no por entorno.** `entrada.js` calcula la raíz como dos carpetas por encima de sí mismo y la pasa al evaluador como `CLAUDE_PROJECT_DIR` en el entorno del proceso hijo (que es lo que ya lee `raizDelProyecto()`; **no hace falta tocar `entorno.js`**). Así las rutas críticas se miden contra el proyecto aunque el hook se lance desde otra carpeta (la misma razón de `guardian-cierre-c07`). Si el hook ya trae `CLAUDE_PROJECT_DIR` (p. ej. Copilot, que también lee la configuración de Claude `[DOC]`), manda la ubicación del script y se avisa si difieren.
- **Dónde vive en el repositorio:** `claude-hooks/guardian-entrada.js` (fuente de `entrada.js`) y `claude-hooks/guardian-anfitrion.js`; la lista de archivos a copiar y el sellado, en un módulo nuevo `core/instalacion/guardian-autonomo.js` (puro salvo la copia). La lista se **deriva** del contenido de `claude-hooks/shared/` y de los imports estáticos de `pre-tool-guard.js` (no se escribe a mano), con una prueba de «cierre de importaciones» (CA-A04): si el subtrabajo 1B añade un módulo nuevo a `shared/`, se copia solo o la prueba falla.
- **Protegida contra escritura por el propio guardián.** `.fragua/guardian/` pasa a ser ruta crítica en `esRutaCriticaDelGuardian` (`core/evidencia/guardian-reglas.js`), como ya lo son `claude-hooks/` y `.claude/hooks/`; la prueba «toda plantilla de hook apunta a una ruta crítica» (`tests/hooks-anfitrion.test.js`) se amplía al directorio del evaluador. Sin esto un agente podría apagar el guardián reescribiéndolo.
- **¿Versionada en git?** Propuesta: **sí, se versiona** (se incluye en el commit del proyecto). Razón: quien clona el repositorio recibe un guardián que funciona sin ejecutar nada. Costo: la copia puede quedar vieja respecto de `fragua` (lo detecta §4.3). Es una decisión del dueño (§11, D1).

### 4.2 Cómo se registra el hook de cada herramienta

La orden registrada pasa de `fragua guardian evaluar --anfitrion <x>` a la forma `node ".fragua/guardian/entrada.js" --anfitrion <x>` (memoria: añade `--memoria`; hoy es `ordenDeMemoria`, que sustituye `guardian evaluar` por `memoria registrar`). Las plantillas siguen siendo funciones puras de la orden, así que el cambio es una función `ordenDeGuardian` nueva más una `ordenLegada` para reconocer instalaciones anteriores.

**El problema del anclaje.** La ruta `.fragua/guardian/entrada.js` es relativa: solo resuelve si la herramienta lanza el hook con el directorio de trabajo en la raíz del proyecto. Lo que se sabe:

| Herramienta | Dónde se ejecuta el hook | Estado |
|---|---|---|
| Claude Code | `$CLAUDE_PROJECT_DIR` (ya usado) | `[V]` en el código; no probado en la herramienta real |
| Kiro (sin adaptador) | el evento trae `cwd`, lo que indica que **puede variar** | `[DOC]` (spike `hooks-windsurf-opencode-kiro.md`) |
| Cursor, Copilot, Gemini CLI, Codex, Windsurf | directorio de trabajo del hook, variable de proyecto propia, intérprete de comandos que lo ejecuta: **no confirmados** en la documentación guardada | `[NV]` |
| opencode | el plugin es un módulo del propio proyecto: puede anclarse por la **ubicación del plugin** (`new URL("../../.fragua/guardian/entrada.js", import.meta.url)`), sin depender del directorio de trabajo | `[NV]`: que el plugin se cargue como ESM con `import.meta.url` no está confirmado |

Por eso el diseño ofrece **dos modos de anclaje** y no elige uno a ciegas:

- **`relativo`** (por defecto): `node ".fragua/guardian/entrada.js" …`. Portable y versionable; falla si el hook corre desde otra carpeta.
- **`absoluto`**: la ruta absoluta del proyecto se escribe en el archivo de hooks (con la opción `--hooks-anclaje absoluto`). No se versiona (lleva la ruta de esta máquina; el archivo se añade a `.gitignore` con aviso) y se rompe si el proyecto se mueve, pero resuelve el caso en que la herramienta no lanza desde la raíz. El modo `absoluto` es el plan B hasta que un paso manual (§9) confirme el directorio de trabajo de cada herramienta.

Una excepción de nombre: si `entrada.js` **no se encuentra**, `node` sale con 1 (`Cannot find module`). Qué pasa entonces depende de la herramienta, y se documenta, no se promete:

| Herramienta | Si el script no existe o no arranca | Mitigación en el registro |
|---|---|---|
| Cursor | bloquea con `failClosed: true` `[V][DOC]` | ninguna necesaria |
| Copilot CLI | cualquier código ≠ 0 deniega; el tiempo agotado deja pasar `[DOC]` | ninguna; el tiempo agotado sigue siendo un hueco declarado |
| Gemini CLI | solo el 2 bloquea: **falla abierto** `[DOC]` | envoltorio de orden que convierte «no arrancó» en 2 (abajo) |
| Codex | solo el 2 bloquea: **falla abierto** `[DOC]`; además exige confianza en `.codex/` y aprobación del hook | envoltorio igual |
| Windsurf (Devin) | solo el 2 bloquea: **falla abierto** `[DOC]` | envoltorio igual |
| opencode | el plugin lanza (`throw`) si el proceso falla: falla cerrado, y si el script no existe el plugin lanza `[V]` | el plugin comprueba antes `existsSync` y da un mensaje claro |

**Envoltorio de orden** (Gemini, Codex, Windsurf): `node ".fragua/guardian/entrada.js" --anfitrion <x> || exit 2`, de modo que «no arrancó» (1 o 127) pase a 2, y el 0 y el 2 propios del guardián se conserven. Es la idea de `comandoDelGuardian` de Claude (`guardian-claude.js`), que además deja pasar el 2 legítimo. **Límites, dichos sin adorno:**

- el envoltorio exige que la herramienta ejecute la orden a través de un intérprete de comandos; si hace `exec` directo del texto, `||` llega a `node` como argumento y falla `[NV]`;
- `||` existe en `bash`, `cmd.exe` y PowerShell 7+, **no** en Windows PowerShell 5.1 `[D]`;
- si `node` no está en el `PATH` del hook (herramientas de escritorio lanzadas desde un menú, `node` instalado con un gestor de versiones), el guardián no arranca: cambia una dependencia (`fragua` en el `PATH`) por otra (`node` en el `PATH`), que es mucho más común pero no desaparece. `doctor` lo comprueba (§4.3).
- **donde la herramienta falla abierto y no ejecuta el envoltorio, sigue fallando abierto.** No hay forma de arreglarlo desde Fragua. `docs/ANFITRIONES.md` mantiene «consultivo» para Gemini, Codex y Windsurf.

Anfitriones con archivo compartido (`.gemini/settings.json`): hoy «si existe, no se toca» y se avisa. Se mantiene en la primera entrega; fusionar la clave `hooks` del archivo ajeno con la heurística de `fusionarSettings` queda como tarea posterior (T12) para no multiplicar el riesgo.

### 4.3 Actualización, sello y detección de copia vieja

- **`fragua update`** (`cmdUpdate` en `cli/comandos/instalar.js`): si la instalación guardada tiene `con_hooks: true`, reescribe `.fragua/guardian/` completo (se escribe en `.fragua/guardian.nuevo/` y se renombra; una copia a medias nunca queda en su sitio) y recalcula el sello. Respeta `--sin-hooks`.
- **Migración desde la orden vieja.** El archivo de hooks que generó Fragua tiene un contenido conocido: `plantilla.contenido(ordenLegada)`. Si coincide exactamente (normalizando fin de línea), `update` lo reescribe con la orden nueva. Si no coincide (lo editó la persona), no se toca y se imprime la orden nueva para pegarla a mano, como hoy.
- **Sello** (`SELLO.json`): versión de Fragua que la escribió, versión del contrato de evento (hoy 1), lista de archivos con su sha256 y los anfitriones para los que se generó. Lo calcula `core/instalacion/guardian-autonomo.js` con `node:crypto`; no hay dependencia nueva.
- **`fragua doctor`** (`cli/comandos/doctor.js`) distingue cuatro estados y los dice con palabras distintas:
  1. **al día**: el sello coincide con la versión instalada y todos los hashes coinciden;
  2. **vieja**: el sello existe, los hashes coinciden con lo que él declara, pero la versión es anterior a la del paquete → «ejecuta `fragua update`»; sigue protegiendo, **no** se bloquea nada por esto;
  3. **modificada o incompleta**: falta un archivo o un hash no coincide → problema (cuenta en el resumen);
  4. **ausente**: hay `con_hooks: true` y el archivo de hooks apunta a `.fragua/guardian/` pero la carpeta no existe → problema.
  
  Además `doctor` ejecuta la orden registrada como lo haría la herramienta (misma idea que `probarGuardianRegistrado`: evento benigno → 0, evento que debe bloquear → 2), desde la raíz **y desde una subcarpeta**, y comprueba `node` en el `PATH`. El resultado desde la subcarpeta no es un fallo en modo `relativo`: es información («la herramienta debe lanzar el hook desde la raíz del proyecto; confírmalo en la herramienta real»). Sustituye el aviso actual de `fragua` en el `PATH`, que desaparece para las instalaciones nuevas.
- **En tiempo de ejecución** `entrada.js` hace una comprobación barata y cierra en caso de duda:
  - si falta `pre-tool-guard.js` o un módulo de `shared/`, o el hash de algún archivo no coincide con el sello → **salida 2** con el motivo y «ejecuta `fragua update`» (falla cerrado dentro de lo que `entrada.js` controla);
  - si falta `SELLO.json` o no se puede leer → salida 2 (una copia sin sello no se puede distinguir de una manipulada);
  - una copia **vieja** pero íntegra **funciona**: bloquear por antigüedad pondría a todo el equipo contra un guardián que sí protege.
  
  Coste: hashear ~10 archivos pequeños por llamada. `[NV]` sin medir; si pasa de unos milisegundos se hashea solo `pre-tool-guard.js` y `shared/guardian-reglas.js` y el resto lo cubre `doctor`. Esta comprobación no es una defensa contra un atacante con escritura (que reescribiría también el sello); eso lo cubre que la carpeta sea ruta crítica (§4.1). Es una defensa contra copias a medias y contra descuidos.
- **Qué NO puede hacer el hook** y se documenta tal cual: si el propio `entrada.js` no arranca (borrado, `node` ausente) y la herramienta falla abierta sin ejecutar el envoltorio, no hay nada que decidir: pasa. Solo `doctor` y la prueba de arranque del instalador lo detectan, y solo cuando alguien los ejecuta.

### 4.4 Identidad del agente

**Mecanismo.** La variable propia es `FRAGUA_AGENTE` (con su forma antigua `FORGE_AGENTE`), que `agenteActivo()` ya lee con prioridad sobre `CLAUDE_AGENT_NAME` `[V]`. Se añade una segunda fuente, el argumento `--agente <nombre>` de `entrada.js`, que se traduce a esa variable en el entorno del evaluador. El nombre se normaliza con la función que añadió 1A (`normalizarNombreAgente`) `[V]` antes de compararlo con `AGENTES_SOLO_LECTURA`.

**Regla de conflicto (cambia una regla actual, ver CA-A10).** Hoy, si las dos formas de la variable difieren, no se elige ninguna y **no hay identidad** (guardas desactivadas), que es lo más permisivo. Para la identidad por registro y por variable, un conflicto debe resolverse hacia lo más restrictivo: si cualquiera de las fuentes nombra a un agente de solo lectura, se aplican sus guardas. Es un cambio en `claude-hooks/shared/entorno.js` (territorio de 1B).

**Qué adaptador puede rellenarla con lo que la herramienta ofrece de verdad.** Esta tabla es deliberadamente pesimista:

| Herramienta | ¿Dato de identidad en el evento o el entorno del hook? | ¿Hooks por agente? | Qué se puede prometer |
|---|---|---|---|
| Claude Code | `CLAUDE_AGENT_NAME` `[V]` (lo usa el código; que lo defina en cada subagente no está probado aquí `[NV]`) | sí (hooks en la cabecera del agente) | ya funciona; no se toca |
| Copilot | el spike confirma «frontmatter `hooks` de agente» en VS Code `[DOC]`; no confirma que el evento traiga el nombre del agente | sí, en VS Code `[DOC]`; en CLI `[NV]` | el formato nativo (`agentes-nativos.js`) podría escribir en la cabecera de cada agente un hook con `--agente <nombre>`. **Requiere un spike** (T9): formato exacto, si un hook de agente se combina o sustituye al global, y si aplica en la CLI |
| Kiro | el evento de `PreToolUse` trae `hook_event_name`, `cwd`, `session_id`, `tool_name`, `tool_input`: **ningún nombre de agente** `[DOC]`; los perfiles de agente admiten hooks en línea `[DOC]` | sí `[DOC]` | **no hay adaptador de hook** (§3, fuera); si lo hubiera, el hook en línea del perfil serviría para fijar `--agente` |
| Cursor | el evento trae `hook_event_name`, `command`, `file_path` y similares; **sin nombre de agente** en lo guardado; los subagentes de Cursor tienen campo `readonly` `[DOC]` | no confirmado | nada. El agente nativo se marca `readonly: true` (ya se hace), que es una barrera **de la herramienta**, mejor que una guarda nuestra |
| Codex | agentes en TOML (`name`, `description`, `developer_instructions`); no hay hooks por agente ni identidad en el evento en lo guardado `[DOC]` | no confirmado | nada de identidad. «Solo lectura» va como instrucción (`agentes-nativos.js` lo declara) |
| Gemini CLI | agentes con `tools` y `kind`; nada de identidad en el evento `[DOC]` | no confirmado | el agente nativo limita las herramientas (barrera de la herramienta); sin identidad |
| Windsurf (Devin) | sin formato de agente confirmado `[DOC]` | no | nada |
| opencode | agentes con `permissions` (`edit`/`shell` en `deny`, ya generado); el plugin recibe `input.tool` y `output.args` `[NV]`: que `input` traiga el agente **no está confirmado** | no confirmado | nada de identidad; el `permissions` del agente nativo es la barrera |

Conclusión honesta: **hoy ningún dato guardado permite rellenar `FRAGUA_AGENTE` de forma automática y fiable en las seis herramientas.** El diseño entrega tres cosas reales y no inventa una cuarta:

1. **El mecanismo** (`--agente` y la regla de conflicto restrictiva), para cuando una herramienta lo permita.
2. **Una vía manual y verificable**: una sesión dedicada se lanza con `FRAGUA_AGENTE=revisor <herramienta>`. Sirve para un modo «revisión» donde toda la sesión es de solo lectura; se documenta en `docs/ANFITRIONES.md`. Es una decisión de la persona que lanza la herramienta, no del modelo.
3. **Un spike** (T9) por herramienta con hooks por agente (Copilot en primer lugar, Kiro después) antes de escribir una línea de adaptador.

Se **rechaza** una marca de rol escrita por el agente (un archivo `.sdd/rol-activo`): el agente puede escribirla o no, así que no es una identidad, y daría una sensación de barrera que no existe (Principio XI).

Mientras no haya identidad, las guardas por agente siguen desactivadas en esas seis herramientas y el guardián lo avisa (aviso AG-01, que hoy nombra `CLAUDE_AGENT_NAME` y debe nombrar también `--agente`). Los roles `rol-*` corren en la conversación principal y **no pueden** tener identidad propia; ya se declara.

### 4.5 Relación con el hook de Claude Code

- **No se toca** `.claude/hooks/`, `.claude/settings.json`, `core/instalacion/guardian-claude.js` ni `comandoDelGuardian`. `--integracion claude` no instala `.fragua/guardian/`.
- Una instalación con **Claude y otra herramienta a la vez** tendrá las dos copias, de la misma versión. `doctor` compara los dos sellos y avisa si difieren. Cursor lee `.claude/agents/` `[DOC]` y Copilot lee la configuración de hooks de Claude `[DOC]`: en esos casos un mismo evento podría evaluarse dos veces (idempotente, pero duplicaría una entrada en el registro de bloqueos). `[NV]`: hay que comprobarlo en la herramienta real; si ocurre, `entrada.js` puede detectar `CLAUDE_PROJECT_DIR` y no registrar dos veces. No se resuelve por adelantado.
- **Un cambio que llega a los dos caminos:** cualquier cambio en `pre-tool-guard.js` o en `shared/` llega a `.claude/hooks` y a `.fragua/guardian` por el mismo `update`. La prueba de matriz (§7) fija que el veredicto es el mismo.
- **Compatibilidad hacia atrás:** `fragua guardian evaluar --anfitrion <x>` y `fragua memoria registrar --anfitrion <x>` siguen existiendo y con la misma salida (interfaz pública, `AGENTS.md`: «NO romper la interfaz pública»). Dejan de ser lo que registra `init`. Una instalación anterior sigue funcionando mientras `fragua` esté en el `PATH`.

## 5. Criterios de aceptación

- [ ] **CA-A01**: con `init --integracion <x> --con-hooks` para cada `x` en `cursor`, `copilot`, `gemini`, `codex`, `windsurf`, `opencode`, el proyecto contiene `.fragua/guardian/` con todos los archivos del §4.1 y un `SELLO.json` cuyos hashes coinciden con los archivos.
- [ ] **CA-A02**: la orden registrada en el archivo de hooks de cada herramienta no contiene `fragua` ni depende de `node_modules`; ejecutada con un `PATH` que solo contiene el directorio de `node`, desde la raíz del proyecto, da 0 para un evento benigno y 2 para uno que debe bloquear, con el evento en la forma propia de esa herramienta.
- [ ] **CA-A03** (paridad): para el mismo conjunto de eventos, el veredicto de `entrada.js` coincide con el de `fragua guardian evaluar --anfitrion <x>` y, para los eventos traducibles a Claude, con el de `.claude/hooks/pre-tool-guard.js`.
- [ ] **CA-A04** (cierre de importaciones): cada `import` estático de `pre-tool-guard.js`, `agent-memory.js`, `entrada.js` y de los módulos de `shared/` copiados resuelve dentro de `.fragua/guardian/` o es un módulo `node:*`. Falla si una versión futura de 1B añade un módulo que la copia no lleva.
- [ ] **CA-A05** (falla cerrado en lo que Fragua controla): con `pre-tool-guard.js` borrado, con un módulo de `shared/` borrado, con un hash alterado o con `SELLO.json` ausente, `entrada.js` sale con 2 y dice qué falta y que se ejecute `fragua update`.
- [ ] **CA-A06**: una copia con sello de una versión anterior pero íntegra **no bloquea** (sale 0/2 según el evento) y `doctor` la marca «vieja» con la orden `fragua update`.
- [ ] **CA-A07**: `fragua update` reemplaza `.fragua/guardian/` completo y de forma atómica (una interrupción simulada no deja una copia a medias en su sitio); reescribe el archivo de hooks solo si coincide exactamente con el contenido que generó Fragua con la orden legada; si lo editó la persona, no lo toca y muestra la orden nueva.
- [ ] **CA-A08**: `doctor` distingue «al día», «vieja», «modificada o incompleta» y «ausente», ejecuta la orden registrada desde la raíz y desde una subcarpeta, y comprueba `node` en el `PATH`; para las instalaciones nuevas ya no avisa por `fragua` fuera del `PATH`.
- [ ] **CA-A09**: `.fragua/guardian/**` es ruta crítica del guardián: una escritura de un agente a cualquier archivo de esa carpeta se bloquea en los siete anfitriones, y la prueba que exige que toda plantilla de hook apunte a una ruta crítica cubre también esta carpeta.
- [ ] **CA-A10** (identidad): `entrada.js --agente revisor` aplica las guardas de solo lectura de `revisor` aunque no haya `CLAUDE_AGENT_NAME` ni `FRAGUA_AGENTE`; `--agente` y la variable en conflicto, o con el nombre en distinta capitalización o con prefijo `plugin:`, aplican la más restrictiva; sin ninguna, las guardas siguen desactivadas y el aviso nombra las tres vías.
- [ ] **CA-A11** (no regresión de Claude Code): `init` con la integración `claude` produce un `.claude/` idéntico byte a byte al de antes de este cambio (hooks, `settings.json`, `shared/`), no crea `.fragua/`, y la prueba `guardian-cierre-c07` y las de `hook-instalado` siguen en verde sin modificarse.
- [ ] **CA-A12** (compatibilidad): `fragua guardian evaluar` y `fragua memoria registrar` conservan sus salidas y códigos (`tests/guardian-cli.test.js`, `tests/hooks-anfitrion.test.js` sin cambios).
- [ ] **CA-A13** (honestidad documental): `docs/ANFITRIONES.md`, `docs/hooks.md`, `docs/contrato/evento-herramienta.md` y los textos que imprime `init` dicen qué herramientas fallan abiertas, que el anclaje es `[NV]`, que la identidad automática no existe fuera de Claude Code y que nada de esto está probado en una herramienta real.
- [ ] **CA-A14** (opencode): el plugin generado ancla la ruta por su ubicación, comprueba que el script existe y lanza con un mensaje claro si no; la prueba carga el plugin con un doble de `input`/`output` y comprueba que lanza ante un guardián que bloquea, ante un guardián ausente y que no lanza ante un evento benigno.

## 6. Archivos a cambiar y crear

| Archivo | Cambio | Quién lo toca hoy |
|---|---|---|
| `claude-hooks/guardian-anfitrion.js` (nuevo) | lógica común de evaluación de eventos de otras herramientas | nadie |
| `claude-hooks/guardian-entrada.js` (nuevo) | fuente de `entrada.js` | nadie |
| `cli/comandos/guardian.js` | pasa a usar `guardian-anfitrion.js` (sin cambio de comportamiento) | nadie |
| `core/instalacion/guardian-autonomo.js` (nuevo) | lista derivada de archivos, copia atómica, sello, verificación | nadie |
| `core/instalacion/hooks-anfitrion.js` | `ordenDeGuardian`/`ordenDeMemoria` nuevas, `ordenLegada`, plantillas con envoltorio y anclaje, plugin de opencode anclado | nadie, pero lo importan `adaptar-anfitrion.js`, `doctor.js`, `emular-instalacion.mjs` y las pruebas |
| `claude-hooks/shared/hooks-anfitrion.js` (nuevo) | reexporta el módulo anterior; `init` lo sustituye por la copia real (mismo patrón que `shared/guardian-reglas.js`) | nadie |
| `cli/comandos/instalar.js` | `instalarHookDeGuardian` copia el evaluador; `cmdUpdate` lo actualiza y migra; elimina el aviso «Requiere que la orden fragua esté en el PATH» | otro agente puede estar en `instalar.js` (fase 2); coordinar |
| `cli/comandos/doctor.js` | estados del sello, orden registrada desde raíz y subcarpeta, `node` en el `PATH` | fase 2D del plan MVP |
| `core/evidencia/guardian-reglas.js` | `.fragua/guardian/` como ruta crítica | fase 1A, ya fusionada en la rama; un cambio pequeño |
| `claude-hooks/shared/entorno.js` | regla de conflicto de identidad restrictiva | **fase 1B: otro agente ahora** |
| `claude-hooks/pre-tool-guard.js` | texto del aviso AG-01 (nombra `--agente`) | **fase 1B: otro agente ahora** |
| `core/instalacion/agentes-nativos.js` | solo si el spike T9 confirma hooks por agente (Copilot) | nadie |
| `scripts/emular-instalacion.mjs` | emula `.fragua/guardian/` y ejecuta la orden registrada | nadie |
| `docs/ANFITRIONES.md`, `docs/hooks.md`, `docs/contrato/evento-herramienta.md`, `docs/GARANTIAS-Y-LIMITES.md`, `SECURITY.md` | texto veraz del §4.2 y §4.4 | fase 4 |
| `CHANGELOG.md` | entrada «Corregido/Añadido» | **no se edita aquí** |

## 7. Pruebas necesarias

Todas con directorios temporales y sin llamar a un modelo (`AGENTS.md`). Las que dependen de la herramienta real **no** están aquí: están en §9.

1. **`tests/guardian-autonomo.test.js`** (nueva, en rojo primero): CA-A01, A02, A04, A05, A06, A07.
2. **Matriz de los 7 anfitriones** en el mismo archivo (o `guardian-autonomo-matriz.test.js`): para `claude`, `cursor`, `copilot`, `gemini`, `codex`, `windsurf`, `opencode` se instala en un proyecto temporal, se extrae la orden **del archivo de hooks que se escribió** (JSON de cada herramienta; para opencode, el plugin importado con dobles) y se ejecuta con `PATH` recortado, con un evento en la forma de esa herramienta, en estos casos: benigno (0); escritura de `.env` (2); `rm -rf` (2); escritura en `.fragua/guardian/` (2); evento con JSON ilegible (2); con guardián corrupto (2). El mismo conjunto de eventos con el mismo veredicto en los siete es el CA-A03. Un **control negativo** por caso (la misma prueba contra una orden con una ruta equivocada debe dar «no arrancó») evita aprobar una prueba que ejecuta algo distinto de lo que dice.
3. **Instalación local real**: `npm pack` del paquete, `npm i <tarball>` en un proyecto temporal sin `-g`, `npx fragua init --con-hooks --integracion codex`, y ejecución de la orden registrada con `PATH` sin `node_modules/.bin`. Es la reproducción del hallazgo original; hoy `tests/instalacion-con-hooks.test.js` no la cubre `[D]`.
4. **Identidad**: CA-A10 con las guardas de 1A (`npm install` bloqueado para `revisor` por `--agente`, por variable y por ambas en conflicto).
5. **No regresión de Claude**: CA-A11 comparando el árbol `.claude/` generado antes y después (instantánea por hash) y las pruebas existentes sin cambios.
6. **Compatibilidad**: CA-A12 con las pruebas existentes.
7. **Plantillas**: ampliar `tests/hooks-anfitrion.test.js` para que ninguna plantilla nueva contenga `fragua guardian` y toda apunte a `.fragua/guardian/`, y mantener «toda plantilla apunta a una ruta crítica».
8. **`scripts/emular-instalacion.mjs`**: que la emulación incluya la carpeta del evaluador y ejecute la orden registrada.
9. **Revisión sin debilitar** (por el cambio de regla de conflicto): `tests/agent-enforcement.test.js` y las que usan `FORGE_AGENTE`/`CLAUDE_AGENT_NAME` (ver el plan MVP, fase 1).

## 8. Riesgos

| Riesgo | Efecto | Mitigación |
|---|---|---|
| El directorio de trabajo del hook no es la raíz (`[NV]`) | con anclaje `relativo`, `node` no encuentra el script: falla abierto en Gemini, Codex y Windsurf (salvo envoltorio) | modo `absoluto`; envoltorio `|| exit 2`; paso manual §9; `doctor` lo dice |
| El envoltorio `||` no lo interpreta el intérprete que usa la herramienta (`[NV]`) | la orden falla de forma distinta | spike por herramienta; la plantilla es una función pura, cambiar de forma es local |
| `node` no está en el `PATH` del hook | el guardián no arranca | `doctor`; aviso al instalar; no hay arreglo desde Fragua |
| Copia versionada en git que queda vieja | guardián con reglas antiguas en el equipo | sello + `doctor`; `update` documentado en la guía del equipo; decisión D1 |
| El cambio de 1B (otro agente) añade módulos a `shared/` | la copia queda incompleta | lista derivada + CA-A04 |
| La comprobación de hashes en cada llamada cuesta tiempo (`[NV]`) | latencia en cada herramienta | medir; reducir a los dos archivos críticos |
| Un cambio en `hooks-anfitrion.js` rompe el archivo de hooks de quien ya instaló | un hook que no arranca | migración solo si el contenido coincide exacto; `ordenLegada` reconocida; `fragua guardian evaluar` sigue existiendo |
| Doble evaluación si una herramienta lee los hooks de Claude además de los suyos | registros duplicados | detectar `CLAUDE_PROJECT_DIR` en `entrada.js`; confirmar en real |
| Se interpreta «autónomo» como «impuesto» | falsa sensación de seguridad (Principio XI) | docs: las tres que fallan abiertas siguen «consultivas» |
| Windows: rutas con espacios y `~1`, comillas | el guardián con rutas cortas ya dio un fallo grave (informe §1.2) | la ruta del proyecto se resuelve con `realpath` en `entrada.js`; pruebas con carpeta con espacios y `ñ` |

## 9. Qué NO se puede probar sin la herramienta real

Ninguno de estos puntos se puede cerrar con pruebas automáticas; cada uno es un **paso manual por herramienta** (fase F5 del plan agnóstico), que el dueño decide cuándo hacer:

1. el **directorio de trabajo** con que cada herramienta lanza el hook, y si define una variable con la raíz del proyecto;
2. el **intérprete** que ejecuta la cadena de la orden (¿`bash`, `cmd`, PowerShell, `exec` directo?) y, por tanto, si `|| exit 2` funciona;
3. que `node` esté en el `PATH` del hook en una instalación de escritorio;
4. la semántica real de **fallo** (script ausente, `node` ausente, tiempo agotado) frente a lo que dice la documentación;
5. que Codex pida confianza y aprobación del hook, que Windsurf corra el hook fuera del modo restringido y qué ocurre cuando no;
6. la forma exacta del evento de cada herramienta (sobre todo `tool_input` de Windsurf y el `shell` de opencode, ya marcados «sin confirmar» en el código);
7. que el plugin de opencode se cargue como ESM, con `import.meta.url`, y que un `throw` bloquee;
8. si algún evento o entorno trae el nombre del agente, y si los hooks por agente existen (Copilot, Kiro);
9. la doble evaluación en Cursor y Copilot cuando coexisten con una instalación de Claude.

## 10. Desglose en tareas

Esfuerzo: S = menos de media sesión, M = una sesión, L = más de una. «Fase previa» es la fase del plan MVP (`C:\Users\usuario\.claude\plans\hidden-conjuring-raven.md`) que debe estar **fusionada** antes de empezar. Estado de la rama de partida (`tmp/f6b`, desde `tmp/unificar`): ya contiene las fases 1A (reglas), 2A, 2B, 2C y 3 `[V]` (`git log`); **no** están 1B, 2D (no comprobado), 4 ni 5.

| Id | Tarea | Archivos | Depende de | Esfuerzo | Fase previa |
|---|---|---|---|---|---|
| T1 | Aprobar spec y ADR-39; decidir D1 a D5 (§11) | este documento | — | S (dueño) | — |
| T2 | Pruebas en rojo: matriz de 7 anfitriones, CA-A01/A02/A04/A05/A06, instalación local real | `tests/guardian-autonomo.test.js` | T1 | M | F0 |
| T3 | Extraer la lógica común a `claude-hooks/guardian-anfitrion.js` y hacer que `cli/comandos/guardian.js` la use, sin cambiar comportamiento | `claude-hooks/guardian-anfitrion.js`, `claude-hooks/shared/hooks-anfitrion.js`, `cli/comandos/guardian.js` | T2 | M | **1B fusionada** (evita tocar el mismo hook) |
| T4 | Módulo de copia, lista derivada, sello y verificación | `core/instalacion/guardian-autonomo.js` | T3 | M | 1B |
| T5 | Punto de entrada `entrada.js` con comprobación de sello y `--agente` | `claude-hooks/guardian-entrada.js` | T3, T4 | M | 1B |
| T6 | Plantillas nuevas (orden, envoltorio, anclaje, plugin de opencode) y `ordenLegada` | `core/instalacion/hooks-anfitrion.js`, `tests/hooks-anfitrion.test.js` | T5 | M | 2A (ya) |
| T7 | `init`/`update`: copiar, atomicidad, migración, quitar el aviso del `PATH` | `cli/comandos/instalar.js` | T4, T6 | L | 2A (ya) y 2B/2C (ya) |
| T8 | Ruta crítica `.fragua/guardian/` y su prueba | `core/evidencia/guardian-reglas.js`, `tests/hooks-anfitrion.test.js` | T4 | S | 1A (ya) |
| T9 | **Spike** de hooks por agente y de directorio de trabajo, con la documentación (sin herramienta real): Copilot y Kiro | spike nuevo en `.sdd/especificaciones/2026-11-29-guardian-autonomo/spikes/` | — | M | — |
| T10 | Identidad: regla de conflicto restrictiva, aviso AG-01, `--agente` y su prueba | `claude-hooks/shared/entorno.js`, `claude-hooks/pre-tool-guard.js` | T5, T9 | M | **1B fusionada** (toca el hook) |
| T11 | `doctor`: estados del sello, ejecución de la orden, `node` en el `PATH` | `cli/comandos/doctor.js` | T4, T6 | M | **2D fusionada** |
| T12 | (opcional) Fusionar la clave `hooks` de `.gemini/settings.json` ajeno | `core/instalacion/fusionar-settings.js`, `instalar.js` | T7 | M | 2A (ya) |
| T13 | Emulación y prueba de no regresión de Claude | `scripts/emular-instalacion.mjs`, pruebas | T7 | S | — |
| T14 | Documentación veraz (ANFITRIONES, hooks, contrato, GARANTIAS, SECURITY, textos de `init`) | `docs/*`, `SECURITY.md` | T7, T10, T11 | M | **4 fusionada** (mismos archivos) |
| T15 | Pasos manuales por herramienta (§9) | guía de prueba | T7 | L (dueño, herramienta real) | — |

Orden recomendado: T1 → T2 → T3 → T4 → T5 → T6 → T8 → T7 → T13 → T11 → T10 → T14, con T9 en paralelo desde el principio y T12 y T15 al final. Cada paso es un commit pequeño con las pruebas verdes; T3 y T13 son las barreras de no regresión.

## 11. Decisiones que quedan del dueño

- **D1.** ¿Se versiona `.fragua/guardian/` en git? (propuesta: sí).
- **D2.** Nombre y ubicación de la carpeta (`.fragua/guardian/` propuesto; alternativa: dentro de `.sdd/`, descartada por la restricción de que un modelo no escribe ahí y por mezclar artefactos con código ejecutable).
- **D3.** Modo de anclaje por defecto (`relativo` propuesto) y si el envoltorio `|| exit 2` se activa por defecto en Gemini, Codex y Windsurf aun sin confirmar el intérprete.
- **D4.** Si la regla de conflicto de identidad pasa a «la más restrictiva» (cambia una regla vigente de `entorno.js`).
- **D5.** Si un guardián vieja-pero-íntegra solo avisa (propuesta) o llega a bloquear a partir de una antigüedad.
- **D6.** Cuándo hacer las pruebas manuales por herramienta (§9); sin ellas ninguna fila de `docs/ANFITRIONES.md` puede decir «probado».
- **D7.** Aceptar o rechazar ADR-39 y esta especificación.
