# Especificación: hooks y guardián neutrales (entrega 4 y adaptador de hook de Antigravity de la entrega 3)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-03
> Relacionada con: spec `2026-12-03-enrutador-de-anfitriones` y ADR-48 (propuesta; el perfil declara cómo bloquea cada herramienta); spec `2026-11-29-guardian-autonomo` (copia sellada `.fragua/guardian/`); spec `2026-12-02-contrato-guardian-v2` (vocabulario neutral); spec `2026-12-02-modelos-vigentes`; spike `2026-12-03-transversalidad/spikes/convenciones-anfitriones.md` (§5 Antigravity)
> Fuentes leídas el 2026-12-03: https://antigravity.google/docs/hooks (esquema, nombres de herramienta y argumentos), https://geminicli.com/docs/hooks/reference/ (salida de `AfterTool`), https://learn.chatgpt.com/docs/hooks (salida de `PostToolUse` de Codex). Lo que esas páginas no dicen va marcado «sin confirmar»; nada de esto se ha probado en la herramienta real (Antigravity y Cursor no están instalados en la máquina de desarrollo).

## 1. Contexto y motivación

1. **Un solo contrato de bloqueo no basta.** El guardián y su copia autónoma (`entrada.js`) bloquean con código de salida 2. Antigravity, según el spike, registra y **ignora** un código distinto de 0 (falla abierto): para bloquear hay que imprimir `{"decision":"deny","reason":"…"}` por la salida estándar y salir con 0. La página de hooks de Antigravity leída el 2026-12-03 define el JSON de salida pero **no menciona el código de salida**; el diseño es correcto en las dos lecturas (con el JSON y salida 0 se bloquea tanto si el código se ignora como si no). Hoy ese camino de bloqueo (también «copia dañada», «argumento desconocido», «JSON inválido» y «error inesperado») sale con 2 o con 1.
2. **La configuración de hooks se escribe «solo si no existe».** Gemini (`.gemini/settings.json` ya existe cuando se escribe `mcpServers` y `context.fileName`), Codex, Antigravity, Copilot, Cursor y Windsurf pueden tener ya su archivo; el instalador se niega o lo salta y el guardián queda sin registrar.
3. **Dos hooks posteriores son de Claude Code.** `context-manager.js` y `post-write-conventions.js` solo se registran en `.claude-plugin/.claude/settings.json` y leen el evento nativo de Claude (`tool_name` `Write`/`Edit`/`MultiEdit`).
4. **El guardián fija modelos y precios de Claude.** `guardian/model-registry.js` (tabla de ids por proveedor y «Anthropic siempre es el respaldo garantizado») y `guardian/context-manager.js` (precios por modelo de Claude, y `claude-sonnet-5-5` como modelo por defecto) contradicen «NO fijar un proveedor de modelos en ningún módulo». `core/session-budget.js` busca primero en la tabla de Anthropic. `proveedorPorCredenciales` prefiere Anthropic, luego OpenAI, Ollama y Gemini, sin decirlo.

### Hechos de Antigravity usados (https://antigravity.google/docs/hooks, 2026-12-03)

- Archivo `.agents/hooks.json` (espacio de trabajo), `~/.gemini/config/hooks.json` (global) o `hooks.json` de plugin. Primer nivel: **nombre del hook**; cada uno con `enabled` (por defecto `true`) y los eventos `SessionStart`, `PreToolUse`, `PostToolUse`, `PreInvocation`, `PostInvocation`, `Stop`. En `PreToolUse` y `PostToolUse`: lista de `{"matcher":"…","hooks":[{"type":"command","command":"…","timeout":30}]}` (`timeout` en segundos, 30 por defecto).
- Matcher: `""` o `"*"` todas las herramientas; nombre exacto; `a|b` (expresión regular). Compara el nombre verbatim; los nombres retirados (`view_file`, `write_to_file`, `replace_file_content`) no se reescriben.
- Entrada por la entrada estándar (JSON): `toolCall.id`, `toolCall.name`, `toolCall.args`, `stepIdx`, `hookEventName`, `conversationId`, `workspacePaths`, `cwd` (el directorio de trabajo del agente, **no** el del proceso del hook; el del proceso del hook no está documentado), `transcriptPath`, `modelName`, `lastUserInput`. En `PostToolUse` añade `error` opcional y **no trae la salida de la herramienta**.
- Salida de `PreToolUse` (JSON por la salida estándar): `decision` (obligatorio: `allow`, `auto_approve`, `deny`, `ask`, `force_ask`, `deny_unless_prior_grant`), `reason`, `overwrite`, `permissionOverrides`. Salida de `PostToolUse`: `{}`. No hay `additionalContext`: el contexto se añade con `injectSteps` en otros eventos.
- Herramientas y argumentos documentados: `read_file` (`Path`, `StartLine`, `EndLine`, `ByteOffset`), `write_file` (`Path`, `Content`, `Overwrite`, `Append`), `edit_file` (`Path`, `Target`, `Replacement`), `run_command` (`CommandLine`, `WaitMsBeforeAsync`, `IsDaemon`, `BypassSandbox`…), `search_web` (`query`, `domain`), `call_mcp_tool` (`ServerName`, `ToolName`, `Arguments`), `list_resources`, `read_resource` (`ServerName`, `Uri`), `invoke_subagent` (`Subagents[]`), `define_subagent`, `send_message`, `manage_subagents`, `manage_task`, `schedule`, `ask_question`, `generate_image`. **No hay herramientas de búsqueda por contenido ni por nombre ni de listado de carpetas** documentadas.
- **No confirmado**: qué ocurre con un código de salida distinto de 0, con un tiempo agotado o con una salida que no es JSON; cómo se combinan las decisiones de varios hooks; el directorio de trabajo del proceso del hook; si existen herramientas de lectura distintas de `read_file` (p. ej. de listado) con otros nombres.

## 2. Objetivo

Que todo bloqueo del guardián salga con la forma que la herramienta que lo lanzó entiende (declarada una sola vez, en el perfil), que Antigravity quede protegido con la misma regla que las demás herramientas, que la configuración de hooks se pueda fusionar sin pisar lo que la persona ya tenía, que la memoria, el contexto y las convenciones funcionen en toda herramienta que tenga un evento posterior documentado, y que ni el guardián ni el motor prefieran en silencio a un proveedor de modelos.

## 3. Decisiones

- **D1. Adaptador de salida por semántica de bloqueo.** Una función pura `adaptarSalida({ anfitrion, cual, codigo, stderr })` → `{ codigo, stdout, stderr }` vive en `core/instalacion/hooks-anfitrion.js` (sin importaciones, se copia a `.fragua/guardian/shared/hooks-anfitrion.js`). La semántica de cada anfitrión (`codigo-2`, `codigo-2-o-json`, `codigo-distinto-de-0`, `excepcion`, `json-deny`) se declara en la tabla `BLOQUEO_POR_ANFITRION` y una prueba la compara con `perfil.hooks.bloqueo` de `core/enrutador/perfiles.js`. Con `json-deny` el bloqueo es `{"decision":"deny","reason":"…"}` por la salida estándar y código 0; con las demás, el comportamiento actual (código 2 y el motivo por stderr).
- **D2. `entrada.js` tiene un mínimo de emergencia.** Como la copia puede estar dañada y por eso no se puede cargar `shared/hooks-anfitrion.js`, `entrada.js` lleva una constante propia con los anfitriones de bloqueo por JSON (hoy `antigravity`). Una prueba la compara con el perfil. Ningún camino de bloqueo de `entrada.js` sale con 1 ni con 2 para esos anfitriones.
- **D3. Antigravity usa el comodín `*` como matcher del guardián** (no la lista `run_command|write_file|edit_file|call_mcp_tool` del borrador del encargo): el guardián también decide lecturas de secretos (`read_file`), delegación (`invoke_subagent`) y cualquier herramienta futura que traiga una orden o una ruta; una herramienta sin ninguna de las dos pasa sin regla, como en las demás herramientas.
- **D4. Traducción de nombres de Antigravity**: `run_command`→`terminal` (orden en `CommandLine`), `write_file`→`escribir` (`Path`, `Content`), `edit_file`→`editar` (`Path`; el texto nuevo, `Replacement`, entra como contenido), `read_file`→`leer` (`Path`), `search_web`→`web`, `invoke_subagent`→`delegar`. `call_mcp_tool` y el resto no tienen palabra del vocabulario: pasan con su nombre y sin regla, salvo que traigan orden o ruta (`clasificarDesconocida`). Nombres de argumento **confirmados** por la página del 2026-12-03; la ausencia de herramientas de búsqueda se marca «sin confirmar».
- **D5. `fusionarHooks(clave, textoPrevio, orden)`** es pura y construye lo que añade a partir de `PLANTILLAS_HOOKS[clave]` (una sola fuente). Reconoce una entrada de Fragua por la orden (`.fragua/guardian/entrada.js`, `guardian evaluar`, `memoria registrar`) y la **actualiza en su sitio** en vez de duplicarla; conserva todo lo demás. `opencode` es un plugin de código: no se fusiona; solo se reemplaza uno que ya sea de Fragua, nunca uno ajeno. Cablearla en `fragua init`/`update` (hoy el instalador se niega si el archivo existe) corresponde a la reescritura de `cli/comandos/instalar.js`, fuera de esta spec.
- **D6. Hooks posteriores neutrales con tres modos de `entrada.js`**: `--memoria` (existente), `--contexto` (`context-manager.js`) y `--convenciones` (`post-write-conventions.js`), con el mismo traductor de eventos y la misma copia. **Nunca bloquean fuera de Claude Code**: en Gemini y en Codex un 2 posterior reemplaza el resultado de la herramienta por el motivo (Gemini: «Uses stderr as the replacement content sent to the agent»; Codex: «replaces the tool result with it»), así que el aviso sale con código 0, por stderr y, solo donde la documentación lo describe (Codex `hookSpecificOutput.additionalContext`, Gemini `hookSpecificOutput.additionalContext`), también como contexto adicional en JSON. Los scripts leen el evento con `eventoDelContrato` (v2 y v1), de modo que el camino de Claude no cambia.
- **D7. Qué herramientas reciben qué hook posterior** (el perfil lo declara en `hooks.posteriores`, vacío donde `eventoDespues` es `null`): Claude, Codex y Gemini: memoria, contexto y convenciones; Copilot (`postToolUse`) y Windsurf (`PostToolUse`): los tres; Antigravity (`PostToolUse`): memoria y convenciones (su evento posterior no trae la salida de la herramienta, así que el contexto no tiene qué medir); Cursor (`afterFileEdit`, solo ediciones de archivo): memoria y convenciones; opencode, Kiro, Zed, Goose: ninguno (`eventoDespues: null`).
- **D8. Los modelos y precios salen del guardián.** Traza del uso real (sección 4, R005): `ANTHROPIC_ONLY_AGENTS` y el respaldo en Anthropic de `model-registry.js` **solo alimentan dos campos del registro de consumo** (`provider`, `effort_level`); ninguna llamada a un modelo se decide ahí. Por tanto se sustituyen por niveles neutrales (`alto`, `medio`, `economico`) y desaparece la preferencia. El guardián no sabe qué proveedor llama al modelo: `provider` se escribe `null`.
- **D9. Precios del guardián**: una tabla neutral, **generada** de `core/precios.js` por `scripts/generar-precios-guardian.mjs` en `guardian/shared/precios-guardian.js` (archivo real, sin importaciones: `.claude/hooks/shared/` y `.fragua/guardian/shared/` no tienen `core/`), y una prueba que falla si la tabla y `core/precios.js` se separan. Un modelo sin precio se valora al precio más caro conocido (como el motor), no al de Sonnet.
- **D10. Orden de credenciales: declarar y avisar, no romper.** `ORDEN_DE_CREDENCIALES` se exporta de `core/llm-providers/index.js`; con más de una credencial y sin proveedor fijado, `crearProvider` avisa por stderr (una vez por proceso) cuál eligió y cómo fijarlo; `fragua doctor` muestra el orden y las credenciales presentes. El resultado de `proveedorPorCredenciales` no cambia: quien tiene una sola clave no nota nada. Cambiar a «exigir elegir» sería una ruptura (propuesta en ADR-49 solo si el dueño la pide).

## 4. Requisitos y criterios de aceptación

### Requisito 001: adaptador de salida por semántica de bloqueo

- **CA-001-01** `BLOQUEO_POR_ANFITRION` cubre `claude` y todo anfitrión de `ANFITRIONES_CON_HOOK`, y coincide con `perfil.hooks.bloqueo` de cada uno.
- **CA-001-02** `adaptarSalida` con `json-deny` y un bloqueo del guardián devuelve código 0, un JSON `{"decision":"deny","reason":…}` en `stdout` (razón con el motivo) y el motivo también en `stderr`; con un permiso devuelve código 0 y `{"decision":"allow"}`; los modos posteriores (`memoria`, `contexto`, `convenciones`) devuelven código 0 y `{}`.
- **CA-001-03** Con cualquier otra semántica, `adaptarSalida` conserva el código y el `stderr` recibidos (2 bloquea) y `stdout` vacío; un hook posterior nunca devuelve 2 (que en Gemini y en Codex reemplazaría el resultado de la herramienta): el 2 pasa a 0; un 1 («uso incorrecto») se conserva, salvo con `json-deny`, donde siempre es 0.
- **CA-001-04** `entrada.js --anfitrion antigravity` con `cat .env`, `rm -rf /`, escritura de `.env`: salida estándar es JSON `deny` y código 0. Con una lectura permitida: código 0 y `allow`.
- **CA-001-05** Para `antigravity`, ningún camino de bloqueo sale con 1 o 2: evento mal formado, JSON vacío, argumento desconocido, `--agente` sin nombre, copia dañada (módulo ausente, sello alterado), error inesperado. Todos imprimen JSON `deny` y salen con 0.
- **CA-001-06** La constante de emergencia de `entrada.js` coincide con `anfitrionesConBloqueo('json-deny')`.
- **CA-001-07** `fragua guardian evaluar --anfitrion antigravity` (la orden legada) imprime la misma salida que `entrada.js`.
- **CA-001-08** Los anfitriones de código 2 conservan el comportamiento de antes: ni el código ni el `stderr` cambian (las pruebas del guardián existentes siguen en verde).

### Requisito 002: hook de Antigravity

- **CA-002-01** `traducirEventoV2('antigravity', …)` traduce `run_command` (orden de `CommandLine`), `write_file` y `edit_file` (`Path`, contenido), `read_file`, `search_web`, `invoke_subagent`, y deja pasar sin regla una herramienta desconocida sin orden ni ruta; un evento sin `toolCall.name` se bloquea («sin herramienta»).
- **CA-002-02** `antigravity` está en `ANFITRIONES_CON_HOOK`, `ANFITRIONES_CON_MEMORIA`, `ANFITRIONES_FALLAN_ABIERTO` y `NOMBRES`; `PLANTILLAS_HOOKS.antigravity` escribe `.agents/hooks.json` con la forma documentada (nombre del hook con `enabled`, `PreToolUse` y `PostToolUse` con `matcher` y `hooks[{type,command,timeout}]`), y la ruta coincide con el perfil.
- **CA-002-03** El archivo de hooks de Antigravity y `.agents/hooks.json` figuran entre las rutas críticas del guardián (un agente no lo reescribe).
- **CA-002-04** La nota autónoma de Antigravity dice que falla abierto, que el bloqueo es por JSON `deny` con código 0, que el envoltorio `|| exit 2` **no aplica** (un código distinto de 0 se ignora) y marca como sin confirmar el directorio de trabajo del hook y el comportamiento del código de salida.
- **CA-002-05** `ordenAutonoma('antigravity', { envoltorio: true })` lanza (el envoltorio solo tiene sentido donde la herramienta falla abierta **y** bloquea con código 2).
- **CA-002-06** La matriz de anfitriones (`tests/guardian-anfitriones-matriz.test.js`) y las demás pruebas que enumeran anfitriones incluyen a Antigravity con eventos de la forma documentada.

### Requisito 003: fusión no destructiva de la configuración de hooks

- **CA-003-01** `fusionarHooks(clave, null, orden)` devuelve la plantilla de la herramienta y `cambiado: true`.
- **CA-003-02** Con un archivo previo con otras claves y otros hooks (Gemini con `mcpServers` y `context.fileName`; Codex, Windsurf, Antigravity, Cursor y Copilot con hooks propios), el resultado conserva todo lo previo y añade las entradas de Fragua.
- **CA-003-03** Es idempotente: fusionar dos veces da el mismo texto y la segunda devuelve `cambiado: false`.
- **CA-003-04** Una entrada de Fragua previa (orden legada o autónoma, con o sin `--memoria`) se actualiza en su sitio: no queda duplicada y la orden pasa a ser la nueva.
- **CA-003-05** JSON ilegible, o con una forma que no es la esperada (la raíz no es un objeto, `hooks` no es un objeto, un evento que no es lista): `{ cambiado: false, error }` y el texto previo intacto.
- **CA-003-06** `opencode` (plugin): con el archivo ausente devuelve el plugin; con uno de Fragua lo reemplaza; con uno ajeno devuelve `error` y no lo toca.
- **CA-003-07** `fusionarHooks` con una clave que no tiene adaptador lanza o devuelve `error`, nunca un archivo.

### Requisito 004: hooks posteriores neutrales

- **CA-004-01** `entrada.js` admite `--contexto` y `--convenciones`; los tres modos posteriores nunca salen con 2 fuera de Claude Code: con la copia dañada o un evento ilegible avisan por stderr y salen con 0 (un argumento incorrecto sigue siendo 1, salvo en Antigravity, donde todo es 0).
- **CA-004-02** `--convenciones` con un evento de escritura de un archivo de código con un secreto escrito en el texto avisa (stderr con «secreto»/«clave») y sale con 0; con un archivo limpio, silencioso; para Codex y Gemini añade además `hookSpecificOutput.additionalContext` en JSON.
- **CA-004-03** `--contexto` con un resultado de herramienta mayor que el umbral avisa por stderr y sale con 0; acumula consumo solo si el evento trae uso de tokens.
- **CA-004-04** `context-manager.js` y `post-write-conventions.js` leen eventos v1 y v2 con el mismo resultado (el evento nativo de Claude Code sigue dando exit 2 ante un secreto en convenciones y ante presupuesto agotado en contexto: no se rompe el camino de Claude).
- **CA-004-05** `PLANTILLAS_HOOKS` registra los modos posteriores en el evento posterior de cada herramienta según D7, y `perfil.hooks.posteriores` lo declara; donde no hay evento posterior (`eventoDespues: null`) la lista está vacía.
- **CA-004-06** La copia autónoma incluye `context-manager.js` y `post-write-conventions.js` y su sello los cubre.

### Requisito 005: modelos y precios fuera del guardián

- **CA-005-01** `guardian/model-registry.js` no nombra ningún proveedor ni identificador de modelo, no contiene `ANTHROPIC_ONLY_AGENTS` ni «respaldo garantizado»; `resolveForAgent(agente)` devuelve un nivel neutral (`alto`, `medio`, `economico`) y `provider: null`; el registro de consumo escribe `effort_level` con ese nivel y `provider: null`.
- **CA-005-02** `guardian/context-manager.js` no contiene identificadores de modelo ni precios escritos a mano; usa `guardian/shared/precios-guardian.js`.
- **CA-005-03** La tabla de `precios-guardian.js` coincide con `core/precios.js` (todo modelo, ambos sentidos, entrada y salida por token) y es la que `scripts/generar-precios-guardian.mjs --verificar` reproduce.
- **CA-005-04** `context-manager.js` valora un modelo conocido al precio de su tabla (de cualquier proveedor), y un modelo sin precio o sin declarar al precio más caro conocido.
- **CA-005-05** `precioParaModelo` de `core/session-budget.js` no prefiere ningún proveedor: si el identificador está en varias tablas con precios distintos, toma el más caro de ellos; si está en una, ese; si en ninguna, el más caro conocido.
- **CA-005-06** Las rutas de código que prueban que `resolveForAgent` solo alimenta observabilidad están en la sección 6 de esta spec (trazado) y una prueba comprueba que ningún módulo de `core/`, `cli/` ni de `guardian/` distinto de `agent-memory.js` importa `model-registry.js`.

- **CA-005-07** `ui/server.js` no inventa un proveedor: sin `provider` en la línea del registro, devuelve `null`.

### Requisito 006: orden de credenciales

- **CA-006-01** `ORDEN_DE_CREDENCIALES` se exporta, está congelada y su orden reproduce el de `proveedorPorCredenciales` (Anthropic, OpenAI, Ollama, Gemini).
- **CA-006-02** Con una sola credencial, `proveedorPorCredenciales` y `crearProvider` no cambian ni escriben nada por stderr.
- **CA-006-03** Con varias credenciales y sin proveedor fijado (ni `FORGE_LLM_PROVIDER`/`FRAGUA_LLM_PROVIDER` ni `llm.provider`), `crearProvider` escribe un aviso por stderr (una vez) que nombra el proveedor elegido, las credenciales vistas y cómo fijarlo; con el proveedor fijado no avisa.
- **CA-006-04** `fragua doctor` muestra el orden de credenciales y avisa cuando hay más de una credencial y no se fijó proveedor.

### Requisito 007: coherencia de la copia autónoma

- **CA-007-01** La copia autónoma sigue derivándose sola (`archivosDelGuardian`), solo importa de `node:*` y de `./shared/`, su sello coincide y las pruebas de la copia, del doctor de la copia y del instalador siguen en verde.
- **CA-007-02** `init` para Claude Code no copia a `.claude/hooks/` los módulos solo del autónomo (`SOLO_DEL_AUTONOMO` sigue siendo la lista), y `precios-guardian.js` **sí** llega a `.claude/hooks/shared/` porque `context-manager.js` lo necesita.

## 5. Fuera de alcance

- Cablear `fusionarHooks` y los modos posteriores en `fragua init`/`update` y en `doctor` (reescritura de `cli/comandos/instalar.js` por el arquitecto).
- Probar los hooks en Antigravity, Cursor, Copilot, Windsurf u opencode reales; ninguna garantía de bloqueo en esas herramientas pasa de «según la documentación, sin probar».
- Un hook de Antigravity para `SessionStart`, `PreInvocation`, `PostInvocation` o `Stop`.
- Cambiar el orden de credenciales a «exigir elegir» (se documenta la alternativa; ver D10).
- Hooks de Kiro, Zed y Goose (sin adaptador).

## 6. Trazado de `ANTHROPIC_ONLY_AGENTS` y del respaldo en Anthropic (CA-005-06)

- `guardian/model-registry.js`: `resolveProvider(agente, tier)` es la única función que lee `ANTHROPIC_ONLY_AGENTS`; `resolveForAgent(agente)` la llama y devuelve `{ provider, model, tier }`.
- `resolveForAgent` solo se llama desde `guardian/agent-memory.js`, función `registrarLedger`: `const { provider, tier } = reg.resolveForAgent(agente)`, cuyo resultado se escribe como los campos `provider` y `effort_level` de `.sdd/observabilidad/consumo.jsonl`. `model` no se usa. La carga es dinámica (`import(model-registry.js)`) y, si falla, cae a `{ provider: "anthropic", tier: null }` (otra afirmación fija).
- Ninguna ruta de `core/`, `cli/` ni `guardian/` más allá de `agent-memory.js` importa `model-registry.js` (búsqueda de `model-registry`, `resolveForAgent`, `resolveProvider`, `resolveModel`, `agentToTier` y `getAvailableProviders`). Las llamadas reales a un modelo las hace `core/llm-providers/` con el proveedor y `resolveModelId` de `crearProvider`, que no pasan por el guardián.
- Quienes leen `provider` y `effort_level` del registro: `docs/runtime.md`, `docs/api-reference.md`, `docs/core-concepts.md` (documentación). Consumidores de código: `cli/comandos/logs.js` no los lee; `ui/server.js` (`/actividad`) los reenvía y, si falta `provider`, escribía «anthropic» por su cuenta: otra afirmación fija, que se cambia por `null` (CA-005-07).
- Conclusión: **observabilidad**. Se sustituye por niveles neutrales (D8).
