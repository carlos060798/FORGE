# Especificación: contrato v2 del guardián (vocabulario propio de Fragua)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: spec `2026-12-01-independencia-del-anfitrion` (R004: CA-004-01, CA-004-02 y la parte de pruebas de CA-004-03; decisión D1 del dueño: vocabulario neutral); spec `2026-11-10-metodologia-agnostica` (contrato v1); spec `2026-11-29-guardian-autonomo`
> Fuente de los nombres de cada herramienta: comprobación documental del 2026-12-01 (sección 1 de la spec de independencia). Ninguna herramienta se probó en real.

## 1. Contexto y motivación

El contrato del guardián (`docs/contrato/evento-herramienta.md`, versión 1) usa por herencia los nombres de herramienta de Claude Code (`Write`, `Edit`, `MultiEdit`, `NotebookEdit`, `Read`, `Grep`, `Glob`, `Bash`, `PowerShell`, `WebFetch`). Los seis anfitriones con adaptador los traducen a esos nombres; Claude Code, en cambio, «no se traduce»: su evento entra tal cual. Resultado medido: las reglas de `guardian/pre-tool-guard.js` comparan el nombre de la herramienta con literales de un producto (13 comparaciones), y la memoria (`agent-memory.js`) y las convenciones (`post-write-conventions.js`) hacen lo mismo. Mientras sea así, Claude Code es el vocabulario y los demás son traducciones.

La spec de independencia fijó el rumbo (D1): un vocabulario propio y Claude Code como una tabla más. Esta spec lo hace para el guardián y la memoria de agentes.

## 2. Objetivo

Que las reglas del guardián decidan por un vocabulario de Fragua de siete palabras y que cada herramienta, Claude Code incluida, sea una tabla de nombres. El evento v1 se sigue aceptando con el mismo veredicto durante una versión MENOR, para no romper hooks ya instalados.

## 3. Decisiones

- **Vocabulario** (D1): `leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar`. Un subtipo opcional, `modo`, conserva la diferencia que hoy hacen las reglas entre herramientas del mismo grupo: `buscar` con `modo: "contenido"` (lo que Claude Code llama `Grep`: ruta y `glob`) o `modo: "nombre"` (`Glob`: patrón de nombres); `editar` con `modo: "cuaderno"` (`NotebookEdit`) o `"multiple"` (`MultiEdit`); `leer` con `modo: "cuaderno"` (`NotebookRead`); `terminal` con `modo: "powershell"`. Un `modo` que no se reconoce se ignora; sin `modo`, `buscar` se evalúa como contenido (la regla más estricta con las rutas).
- **Evento v2:** `{ "formato": 2, "herramienta": "terminal", "modo"?: "...", "entrada": { … }, "respuesta"?: … }`. Las claves de `entrada` no cambian respecto a v1 (`file_path` o `path`, `content`, `new_string`, `edits`, `command`, `pattern`, `glob`, `url`): solo cambia el nombre de la herramienta. `formato` es obligatorio en v2; un evento con `tool_name` y sin `formato` es v1.
- **Falla cerrado:** un `formato` que no es 1 ni 2, un v2 sin `herramienta` (o con una que no es texto) y un v1 sin `tool_name` se bloquean. Una `herramienta` v2 fuera del vocabulario pasa sin reglas, como pasa hoy una herramienta v1 que no se conoce (MCP, búsqueda en la web), **salvo** que sea un nombre del contrato v1 (`Bash`, `Write`…): ese caso se bloquea con un motivo que dice qué palabra del vocabulario usar, porque dejarlo pasar sería abrir el guardián por un error de traducción.
- **Dónde vive cada cosa:** la lógica común (vocabulario, lectura del evento v1 o v2) va en `guardian/shared/contrato.js`, un módulo sin importaciones que `init` copia a `.claude/hooks/shared/` y a `.fragua/guardian/shared/` junto con los demás de `shared/`. `core/evidencia/guardian-reglas.js` no nombra herramientas de ningún producto. La tabla de cada anfitrión (`NOMBRES` de `core/instalacion/hooks-anfitrion.js`) traduce **a** esas palabras e incluye `claude`; de ella se deriva la tabla inversa (`nombresNativos`).
- **Compatibilidad:** `traducirEvento` (v1) conserva su salida; `traducirEventoV2` es la nueva. `fragua guardian evaluar --anfitrion <x>` pasa a mandar v2 al guardián. Un evento nativo de Claude Code sigue entrando sin traducir y el guardián lo lee como v1 (los hooks instalados en proyectos viejos mandan v1: no se rompen).
- **Kiro:** documentado en la tabla de nombres sin adaptador (`read`, `write`, `shell`, `web`), no aceptado por `traducirEventoV2`: la documentación no dice qué código de salida bloquea (spec de independencia, comprobación del 2026-12-01).
- **Fuera de alcance:** que Windows/opencode/Copilot dejen de pasar por la heurística de ruta (límite ya declarado); los hooks posteriores que solo existen en Claude Code (`context-manager.js`, `post-write-conventions.js`), que no reciben eventos traducidos; la herramienta MCP `guardian_evaluar`, que sigue aceptando los nombres v1 de su enumeración.

## 4. Requisitos y criterios de aceptación

### Requisito 001: el guardián entiende el vocabulario

- **CA-001-01** Para cada palabra del vocabulario, un evento v2 recibe el mismo veredicto (código de salida) que su equivalente v1 en una matriz de casos que bloquean y casos que permiten (`terminal`, `escribir`, `editar`, `leer`, `buscar` con los dos modos, `web`, `delegar`), también para un agente de solo lectura.
- **CA-001-02** El evento v1 (con o sin `"formato": 1`) mantiene su veredicto y los mensajes: `evento sin herramienta: bloqueado`, comparación sin distinguir mayúsculas ni espacios.
- **CA-001-03** `formato` desconocido, v2 sin `herramienta` y v2 con un nombre del contrato v1 se bloquean (código 2) con un motivo que lo dice; una `herramienta` v2 desconocida pasa.

### Requisito 002: una tabla por anfitrión, Claude Code incluido

- **CA-002-01** `NOMBRES` tiene una entrada por anfitrión con adaptador y una `claude`; todos sus valores son palabras del vocabulario (con `modo` opcional) y `nombresNativos(anfitrion, palabra)` devuelve los nombres nativos que la producen.
- **CA-002-02** Un evento real por anfitrión, de su documentación leída el 2026-12-01, se traduce a la palabra esperada: Cursor (`Shell`, `Read`, `Write`, `Grep`, `Delete`, `Task`), Codex (`Bash`, `apply_patch`, `spawn_agent`), Gemini (`read_file`, `run_shell_command`), Copilot, Windsurf y opencode con los nombres de sus tablas. `Delete` no tiene palabra: se clasifica por su entrada como hoy (solo ruta: `leer`, que no protege rutas de escritura; límite declarado) y los MCP sin ruta pasan con su nombre y sin reglas.
- **CA-002-03** La tabla `claude` y la lectura del evento v1 del guardián coinciden: para cada nombre nativo de Claude Code, `NOMBRES.claude` y `eventoDelContrato` dan la misma palabra y el mismo `modo`.
- **CA-002-04** Las categorías de Kiro constan en `NOMBRES_SIN_ADAPTADOR` y `traducirEventoV2("kiro", …)` falla cerrado.

### Requisito 003: las reglas no nombran productos

- **CA-003-01** `core/evidencia/guardian-reglas.js` no compara nombres de herramienta y `guardian/pre-tool-guard.js` ya no compara `toolName` con literales de ninguna herramienta: decide por el vocabulario.
- **CA-003-02** `agent-memory.js` registra la escritura de un evento v2 (`escribir` o `editar`) igual que la de su equivalente v1.
- **CA-003-03** `evaluarEvento` (la entrada de `fragua guardian evaluar` y de `.fragua/guardian/entrada.js`) entrega v2 al guardián para los seis anfitriones y mantiene sus veredictos (las suites `guardian-*`, `hooks-anfitrion` y la matriz de anfitriones siguen pasando).

### Requisito 004: documentación

- **CA-004-01** `docs/contrato/evento-herramienta.md` pasa a la versión 2: define el evento, el vocabulario, `modo`, una tabla con una columna por herramienta (Claude Code incluido) y la compatibilidad con v1.

## 5. Falsos positivos y riesgos

- El cambio no añade reglas: mueve de dónde sale el nombre. El riesgo es de regresión, no de falsos positivos; la matriz de CA-001-01 y las suites del guardián lo cubren.
- Un guardián v2 con `.claude/hooks/shared/` viejo falla cerrado (el hook comprueba que existe `contrato.js` y bloquea con «ejecuta fragua update»), igual que ya hace con las funciones nuevas de `guardian-reglas.js`.
