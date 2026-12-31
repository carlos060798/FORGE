# Runtime

> Tipo: Referencia
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: respuestas del guardián, rutas del panel, procesos del motor y variables de proveedores. El registro de los hooks en cada herramienta se revisó el 2026-12-02

Qué hace cada pieza que se ejecuta como proceso: los hooks (descritos con los eventos de Claude Code), las herramientas de consulta, el panel de observación y los procesos del motor (`fragua run`, `fragua mcp`, `fragua api`). Para el inventario y los `settings.json` véase [hooks.md](hooks.md); para el diseño, [architecture.md](architecture.md); para el estado real del proyecto, [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

---

## Visión general

```mermaid
flowchart TD
    CC["Claude Code"]

    subgraph PRE["PreToolUse"]
        PTG["pre-tool-guard.js"]
    end

    subgraph POST["PostToolUse"]
        AM["agent-memory.js"]
        PWC["post-write-conventions.js"]
        CM["context-manager.js<br/>(fragua init y plugin)"]
        AI["ast-indexer.js<br/>(settings de este repositorio)"]
    end

    subgraph CONSULTA["Herramientas de consulta (no son hooks)"]
        QM["query-memory.js"]
        AQ["ast-query.js"]
    end

    MR["model-registry.js<br/>(módulo)"]
    SDD[".sdd/"]

    CC -->|"antes de cada herramienta"| PTG
    CC -->|"tras Write o Edit"| AM
    CC -->|"tras Write o Edit"| PWC
    CC -->|"tras cualquier herramienta"| CM
    CC -->|"tras Write o Edit"| AI
    AM --> MR
    AM --> SDD
    CM --> SDD
    AI --> SDD
    QM --> SDD
    AQ --> SDD
```

Cada ejecución de un hook es un proceso de Node independiente: arranca, lee el evento JSON de la entrada estándar, hace su trabajo y termina. No hay servidor. El estado se comunica solo a través de archivos de `.sdd/`.

Los hooks conectan Fragua con la herramienta de código: Claude Code los registra solos (la plantilla de `fragua init` o, si instalas el plugin, su `hooks/hooks.json`); en las demás herramientas con hook se registran con `--con-hooks` y ejecutan la copia de `.fragua/guardian/` ([hooks.md](hooks.md#los-hooks-en-otras-herramientas)). El motor (`fragua run`) no los usa; véase [Procesos del motor](#procesos-del-motor).

---

## pre-tool-guard.js

Hook `PreToolUse`, sin filtro de herramienta. Recibe en la entrada estándar el evento con `tool_name` y `tool_input`, y decide con el código de salida: `0` permite, `2` bloquea y muestra el motivo al agente. **Falla cerrado**: un evento ilegible, un módulo que no carga o un error interno terminan con `2`.

La lista completa de lo que bloquea está en [hooks.md](hooks.md#qué-bloquea-el-guardián). Aquí, el orden en que evalúa:

```mermaid
flowchart TD
    E["Evento"] --> V{"¿JSON válido?"}
    V -->|no| B["exit 2"]
    V -->|sí| N["Lee el nivel de ejecución<br/>(.sdd/execution-level.json)"]
    N --> T{"¿Herramienta?"}
    T -->|"Write, Edit, MultiEdit, NotebookEdit"| W["Rutas críticas, secretos, 8.3,<br/>configuración protegida, ADR,<br/>agente de solo lectura,<br/>Edit sobre archivo inexistente,<br/>contenido con aspecto de secreto"]
    T -->|"Read, NotebookRead"| R["¿Archivo de secretos?"]
    T -->|"Bash, PowerShell"| S["Nivel sandbox: bloquea.<br/>Agente de solo lectura que escribe: bloquea.<br/>Análisis por argumentos.<br/>Expresiones regulares de segunda línea.<br/>Secretos en el comando.<br/>Advertencias sin bloqueo."]
    T -->|otra| P["exit 0"]
    W -->|"violación"| B
    R -->|"sí"| B
    S -->|"violación"| B
    W -->|"nada"| P
    R -->|"no"| P
    S -->|"nada"| P
```

Detalles que se pasan por alto:

- **Preguntar en vez de bloquear:** si la orden borra datos, sube, publica o despliega, decide una persona. En Claude Code, con un modo de permisos que pregunta, el guardián sale con `0` y contesta `permissionDecision: "ask"`; en cualquier otro caso bloquea con `2`.
- **Dos mensajes distintos en la misma situación:** la mayoría de bloqueos pasan por la función `bloquear`, que además escribe en `.sdd/observabilidad/dlq.jsonl`; los de violación de ADR, agente de solo lectura en escritura, `Edit` sobre archivo inexistente, contenido con aspecto de secreto y las expresiones regulares de segunda línea salen directamente con `2` sin esa cola.
- **Auditoría:** si `CLAUDE_AGENT_NAME` está definida, cada escritura y cada comando se anotan en `.sdd/observabilidad/agent-tool-audit.jsonl`, con el comando recortado a 120 caracteres y los secretos tapados.
- **`forge.config.json`:** dos opciones de `guardrails` —`write_safety` (por defecto activa; avisa al sobrescribir con `Write`) y `verify_local_imports` (por defecto desactivada; avisa de importaciones relativas que no existen)— solo avisan, no bloquean.
- **`FRAGUA_EDITAR_GUARDIAN=1`** (o `FORGE_EDITAR_GUARDIAN=1`) levanta únicamente la protección de las rutas críticas del guardián (véase [hooks.md](hooks.md#variable-fragua_editar_guardian-o-forge_editar_guardian)).

---

## agent-memory.js

Hook `PostToolUse` sobre `Write|Edit` (el código también acepta `MultiEdit`). Se ejecuta para todos los agentes y, para los de un grupo concreto, guarda memoria. Comprobado en [agent-memory.js](../guardian/agent-memory.js):

| Qué | Para quién | Dónde |
|---|---|---|
| Línea de consumo: `ts`, `agente`, `tool`, `archivo`, `bytes`, `tokens_est`, `provider`, `effort_level` | Todos | `.sdd/observabilidad/consumo.jsonl` |
| Línea de mutación: `ts`, `agente`, `archivo`, `tool`, `tipo` (`partial` para `Edit`, `full` en el resto) | Todos | `.sdd/observabilidad/mutaciones.jsonl` |
| Comentarios `ADR: {...}` del contenido escrito | Todos | `.sdd/arquitectura/ADRs.jsonl`, `.sdd/memoria/compartida/decisiones-clave.md` y el almacén de decisiones |
| Aviso si `MEMORY.md` del usuario supera 150 líneas | Todos | Salida de error |
| Entrada de memoria del agente e índice invertido | Nueve agentes: `arquitecto`, `asesor-datos`, `disenador-api`, `critico`, `desarrollador-backend`, `desarrollador-frontend`, `tester`, `documentador`, `operaciones` | `.sdd/memoria/indice.jsonl` y `memoria.db` o `agente-<nombre>.md` |

Notas:

- Sin `CLAUDE_AGENT_NAME`, el agente se registra como `main` en el consumo y no se guarda memoria por agente. (Una versión anterior de este documento decía que se registraba como «desconocido»; ese es el nombre del archivo cuando el evento no trae ruta.)
- `tokens_est` es `ceil(bytes / 3,5)` del contenido escrito, no un consumo real del modelo.
- El comentario `ADR:` se reconoce con `//`, `/* */`, `#`, `--`, `<!--` o `REM` seguido de `ADR:` y un objeto JSON **sin llaves anidadas** (la expresión regular corta en la primera `}`) que tenga el campo `decision` como texto. Los campos que aprovecha son `decision`, `context`, `alternatives` y `status`. El hook **no** crea archivos `ADR-NN-slug.md`.
- Los registros `.jsonl` rotan al superar `consumo_max_mb` (10 por defecto): se conservan hasta tres copias.

### Backend de memoria

Lo decide [guardian/shared/config.js](../guardian/shared/config.js):

| Condición | Backend |
|---|---|
| Sin declarar, o `indice` | Solo `.sdd/memoria/indice.jsonl`, que se escribe siempre y es lo que leen las consultas y el ciclo |
| `sqlite` en `memoria.backend` de `.sdd/sdd.config.yaml` (Node 22.5 o superior) | Además, una copia en `.sdd/memoria/memoria.db`; ninguna orden de Fragua la lee |
| `markdown` | Además, una copia en `.sdd/memoria/agente-<nombre>.md` |

Si se pide SQLite y no está disponible, cae a Markdown y lo avisa. Con Markdown, al superar `umbral_bytes` (40 000 por defecto) se comprime el archivo: se conserva una entrada por archivo y el original queda en `agente-<nombre>.original.md`. Con SQLite, cuando un agente acumula más de 10 entradas sobre el mismo archivo se conservan las 5 más recientes. El hook no invoca ninguna skill de compactación.

---

## post-write-conventions.js

Hook `PostToolUse` sobre `Write|Edit` (en otras herramientas, `entrada.js --convenciones` tras escribir o editar, con el mismo traductor de eventos; fuera de Claude Code el código `2` pasa a `0` y el aviso va por stderr y, en Codex y Gemini, como `additionalContext`). Solo mira archivos de código (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.py`, `.rs`, `.go`, `.java`, `.kt`, `.cs`, `.rb`, `.php`, `.swift`, `.cpp`, `.c`, `.h`) de más de 9 caracteres. Reúne convenciones de cuatro fuentes y valida el archivo contra ellas.

| Fuente | Qué extrae |
|---|---|
| `.sdd/memoria/constitucion.md` | Longitud máxima de función; cobertura mínima; patrones prohibidos escritos como `NUNCA`, `PROHIBIDO` o `NO USAR` seguidos de un fragmento entre comillas invertidas |
| `.sdd/sdd.config.yaml` | `longitud_funcion_maxima` y `cobertura_tests_minima` |
| Configuración de ESLint, si existe | Estilo de comillas y de punto y coma |
| Hasta tres archivos del mismo tipo en `src`, `lib`, `app`, `pkg`, `internal` | Sangría (tabulaciones o espacios, 2 o 4) y comillas dominantes |

Qué valida realmente y con qué gravedad:

| Comprobación | Resultado |
|---|---|
| Un patrón prohibido de la constitución aparece en el archivo | Error: el hook sale con código `2` |
| Sangría opuesta a la del proyecto en más de 3 líneas | Error: código `2` |
| Comillas opuestas en más de 5 líneas (JS y TS) | Advertencia: código `0` |
| Función más larga que `longitud_funcion_maxima` | Advertencia: código `0` |

La cobertura mínima y el estilo de punto y coma se leen pero **no se validan**; tampoco se leen `longitud_archivo_maxima` ni `permitir_codigo_comentado`, que una versión anterior de este documento atribuía al hook.

**El código `2` no revierte la escritura**: el hook corre después de que el archivo se haya escrito. Lo que hace es devolver el mensaje al agente para que lo corrija. Que la herramienta interprete el código `2` de un evento posterior de otra manera: no verificado más allá de lo que fija `tests/hooks-contract.test.js`.

---

## context-manager.js

Hook `PostToolUse` sin filtro de herramienta, registrado por la plantilla de `fragua init` y por el plugin (no por el `settings.json` de este repositorio). Actúa cuando el evento trae recuentos de tokens de uso (no verificado que Claude Code los incluya en este evento): los acumula en `.sdd/observabilidad/budget-state.json`, añade una línea al ledger (`consumo.jsonl`, con `costo_usd` calculado con la tabla neutral `guardian/shared/precios-guardian.js`, generada de `core/precios.js` por `scripts/generar-precios-guardian.mjs` y comprobada por una prueba; un modelo que el evento no dice o sin precio se valora al más caro conocido), mantiene un resumen progresivo en `context-summary.md` y compara el gasto acumulado con dos umbrales (`BUDGET_WARN_USD`, 0,50; `BUDGET_BLOCK_USD`, 1,00). Al superar el segundo termina con código `2`. También avisa cuando el resultado de `Read`, `Bash`, `WebFetch` o `WebSearch` supera `TOOL_MAX_BYTES` (50 000). Las variables llevan prefijo `FRAGUA_` o `FORGE_` ([hooks.md](hooks.md#otras-variables-de-entorno-que-leen-los-hooks)).

Sus precios salen de la misma lista que usa el motor ([core/precios.js](../core/precios.js)), copiada a `guardian/shared/precios-guardian.js` porque el hook se instala en proyectos que no tienen `core/`. Siguen siendo dos contabilidades distintas (el hook estima por el uso que trae el evento; el motor lleva su propio libro de costos).

**Otras herramientas.** Con `entrada.js --contexto` lo ejecutan las herramientas con evento posterior documentado (Codex, Gemini, Copilot, Windsurf): el evento se traduce al contrato v2 (`respuesta` es la salida de la herramienta; `modelo`, si la herramienta lo dice). Fuera de Claude Code **nunca sale con 2** (en Gemini y Codex un 2 posterior reemplaza el resultado de la herramienta): el aviso va por stderr y, en Codex y Gemini, también como `hookSpecificOutput.additionalContext` (según la documentación, sin probar en la herramienta). Antigravity y Cursor no lo reciben: el evento posterior de Antigravity no trae la salida de la herramienta, y el de Cursor (`afterFileEdit`) solo cubre ediciones de archivo.

---

## model-registry.js

Módulo, no hook. Lo importa `agent-memory.js` para rellenar `provider` y `effort_level` del ledger, y **solo para eso**: es observabilidad, no decide ninguna llamada a un modelo ([model-registry.js](../guardian/model-registry.js); spec `2026-12-03-hooks-y-guardian-neutrales`, D8). Dado un agente, devuelve `{ provider, tier }`:

| Nivel (`effort_level`) | Agentes |
|---|---|
| `alto` | `arquitecto`, `critico`, `revisor`, `seguridad`, `asesor-datos`, `product-designer` |
| `medio` | el resto (también `main` y sin agente) |
| `economico` | ninguno por ahora (el nivel existe: `NIVELES`) |

El nivel de cada agente es el `nivel:` de su definición en `agents/*.md` (una prueba lo comprueba). `provider` se escribe `null`: el guardián no sabe qué proveedor llama al modelo, y ya no supone Anthropic ni prefiere a ninguno (antes tenía una tabla de ids por proveedor y una lista de agentes «siempre Anthropic» que solo etiquetaba el ledger).

**Alcance:** no determina qué modelo llama el motor: `fragua run` usa [core/llm-providers/](../core/llm-providers/) y `llm:` / `modelos:` de la configuración. Con Anthropic, los niveles `alto`, `medio` y `economico` resuelven por defecto a `claude-opus-5-5`, `claude-sonnet-5-5` y `claude-haiku-5-5` (`fragua doctor` muestra el modelo de cada nivel por proveedor).

---

## query-memory.js, ast-indexer.js y ast-query.js

Herramientas de consulta del paquete. Desde cualquier herramienta de código y sin saber dónde está el paquete se invocan por la CLI: `fragua memoria consultar …` (`query-memory.js`), `fragua indice indexar …` (`ast-indexer.js`) y `fragua indice consultar …` (`ast-query.js`); reciben los mismos argumentos que el script y trabajan sobre el directorio actual (spec `2026-12-02-skills-conformes`). Dentro de este repositorio también se pueden ejecutar con `node guardian/<archivo>.js`.

**`query-memory.js`** lee `.sdd/memoria/indice.jsonl` sin cargar los archivos de memoria. Opciones: `--agente`, `--ultimas N`, `--buscar`, `--archivo`, `--stats`. Funciona con el índice JSONL, que existe con cualquier backend.

```bash
fragua memoria consultar --agente arquitecto --buscar "auth"
```

**`ast-indexer.js`** construye `.sdd/arquitectura/ast-index.jsonl` (se sobrescribe entero en cada ejecución) con símbolos de archivos `.js`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.jsx`. Usa `acorn` y, para TypeScript, elimina las anotaciones de tipo antes de analizar; el TypeScript avanzado que no se analiza queda en la cuenta de «omitidos». Se puede invocar sobre un archivo, un directorio (`--dir`) o todo el proyecto. En este repositorio también se dispara como hook tras `Write|Edit`.

**`ast-query.js`** consulta ese índice: `--archivo <ruta> --tipo exports|imports`, `--buscar <nombre>` y `--stats`. La versión anterior de este documento mostraba opciones (`--pattern`, `--type function`, `--import`) que no existen.

```bash
fragua indice consultar --archivo "src/auth.ts" --tipo exports
fragua indice consultar --buscar "login"
```

El comando `/sdd.mapear` y las skills de indexación los usan como apoyo; no están registrados como hooks automáticos ni en la plantilla de `fragua init` ni en el plugin.

---

## El panel (`ui/server.js`)

Panel de observación de solo lectura sobre `.sdd/`. Se abre con `fragua ui` (el puerto es 3001 por defecto; `--port N` lo cambia; `--no-open` evita abrir el navegador). Se arranca siempre el panel del paquete instalado: una copia en `.forge-ui/` dentro del proyecto (la que dejaban versiones anteriores de `fragua init --ui`) no se ejecuta.

Seguridad, comprobada en [ui/server.js](../ui/server.js) y en `tests/ui-panel-seguro.test.js` y `tests/ui-servidor-host.test.js`:

- Solo escucha en `127.0.0.1`. **No tiene autenticación:** cualquier proceso o cuenta del mismo equipo que pueda conectarse puede leer lo que muestra.
- Atiende únicamente si la cabecera `Host` es `127.0.0.1:<puerto>` o `localhost:<puerto>`, y rechaza una cabecera `Origin` que no sea la propia (protección contra páginas ajenas y contra reasignación de DNS). Solo admite `GET`.
- Los archivos estáticos solo salen de `ui/src/`, también si hay un enlace de por medio. La página lleva su estilo dentro y no pide nada fuera del paquete (`tests/instalacion-panel.test.js`).
- Cada respuesta declara su tipo (`nosniff`) y lleva una política de carga: la página solo ejecuta y pide lo que entrega el propio panel y no puede incrustarse en otra. No admite programas escritos dentro del HTML; los estilos sí.
- Lo que se lee del proyecto se escribe en la página como texto, con un escapado compartido (`ui/src/texto.js`).
- Una dirección que no se entiende recibe un 400 y un fallo propio al responder, un 500; el panel sigue en marcha.
- Se cierra tras 30 minutos sin peticiones.

Una versión anterior de este documento afirmaba «sin autenticación necesaria (solo loopback)» y no mencionaba la comprobación de `Host` y `Origin`.

| Ruta | Contenido |
|---|---|
| `GET /` | Panel HTML |
| `GET /src/*` | Los módulos de `ui/src/` |
| `GET /cambio` | En qué punto está el cambio y el siguiente paso, con la forma del contrato `estado-cambio` |
| `GET /estado` | `.sdd/estado.json` |
| `GET /tareas` | Las tareas de la sesión del ciclo; sin sesión, `.sdd/estado-tareas.json` o `{ "tareas": [] }` |
| `GET /verificar` | El resultado de las pruebas de la sesión del ciclo; sin sesión, `.sdd/verificacion.json` o `null` |
| `GET /consumo` | Últimas líneas de `consumo.jsonl` |
| `GET /eventlog` | Últimas 50 líneas de `.sdd/events.jsonl` |
| `GET /actividad` | Últimas 50 entradas de consumo en formato legible |
| `GET /agentes` | Agentes con actividad en los últimos 60 segundos |
| `GET /agente/:nombre` | Las últimas entradas de su memoria (hasta 20) y sus últimas 5 actividades. `frontmatter` es siempre `null`: las definiciones de agentes no se leen |
| `GET /events` | Flujo de eventos por SSE (estado y últimas 20 entradas del registro al conectar) |

---

## Procesos del motor

Tres procesos que **no son hooks** y no necesitan una herramienta de código. Se describen en sus documentos; aquí solo lo que los distingue en tiempo de ejecución.

| Proceso | Qué hace | Documento |
|---|---|---|
| `fragua run` / `fragua resume` | Ejecuta el ciclo verificado. Códigos de salida principales: `0` completado, `1` fallo, `3` revisión humana pendiente, `4` aislamiento (Docker) no disponible, `6` falta la clave del proveedor, `12` ningún proveedor, `15` falta el paquete opcional del proveedor, `17` lo firmado cambió (la tabla completa, en [referencia-cli.md](referencia-cli.md)). Sin decisión en una revisión pendiente, no se gasta nada | [ciclo-verificado.md](ciclo-verificado.md) |
| `fragua mcp` | Servidor MCP por entrada y salida estándar (perfiles `completo`, `verificacion` o `guardian`) o, solo `verificacion`, por HTTP | [servidor-mcp.md](servidor-mcp.md), [mcp-verificar.md](mcp-verificar.md) |
| `fragua api` | API HTTP local en `127.0.0.1` con token; escribe en una línea JSON la URL y el token | [api-http.md](api-http.md) |

**Plataforma:** el motor con Docker se ha medido solo en Windows 11 con Node ≥ 20 y Docker Desktop en modo de contenedores Linux; Windows 10 está admitido (ADR-43, propuesta), sin ninguna medición en él. En Linux es experimental y en macOS está sin probar.

El aislamiento exige Docker; probar en el equipo (`pruebas_en: equipo`) usa `core/sandbox/runner-local.js` y no aísla. Las imágenes base están fijadas por resumen criptográfico para `javascript`, `typescript` (`node:22-alpine`), `python` (`python:3.12-slim`) y `go` (`golang:1.23-alpine`) en [core/sandbox/preparar-imagen.js](../core/sandbox/preparar-imagen.js). Los demás lenguajes no se admiten. Docker real está probado solo en Windows con Docker Desktop; en Linux no se ha medido ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

---

## Variables de entorno

Las variables propias de FORGE se pueden escribir con prefijo `FRAGUA_` (nuevo) o `FORGE_` (antiguo). Si las dos existen con valores distintos, no se elige ninguna: en las de seguridad prevalece la opción restrictiva, en las demás el motor lanza un error que nombra ambas ([core/entorno.js](../core/entorno.js)).

| Variable | Quién la lee | Efecto |
|---|---|---|
| `CLAUDE_AGENT_NAME` | `pre-tool-guard`, `agent-memory` | Agente activo (solo la define Claude Code; fuera, `FRAGUA_AGENTE`). También cuenta el agente que nombra el evento de la herramienta (`agent_type`, si lo manda; no visto en una sesión real); sin identidad, las guardas por agente se desactivan |
| `FRAGUA_LLM_PROVIDER` / `FORGE_LLM_PROVIDER` | `core/llm-providers` | Fuerza proveedor: `anthropic`, `openai`, `ollama`, `gemini`, `stub`, los experimentales `suscripcion-claude` y `suscripcion-codex`, y sus alias |
| `ANTHROPIC_API_KEY` (`CLAUDE_API_KEY`), `OPENAI_API_KEY`, `GEMINI_API_KEY` (`GOOGLE_API_KEY`), `OLLAMA_BASE_URL`, `OPENAI_BASE_URL`, `GEMINI_BASE_URL` | `core/llm-providers` | Credenciales y destinos. Solo valen desde el entorno del usuario |
| `FRAGUA_LLM_HOSTS` / `FORGE_LLM_HOSTS` | `core/llm-providers` | Servidores de modelo permitidos además de los oficiales |
| `FRAGUA_UI_PORT` / `FORGE_UI_PORT` | `ui/server.js` | Puerto del panel si se arranca directamente; `fragua ui --port` lo fija en la orden |
| `FRAGUA_MCP_PERFIL` / `FORGE_MCP_PERFIL` | `core/mcp` | Perfil del servidor MCP |
| `FRAGUA_DESTINOS_PERMITIDOS` / `FORGE_DESTINOS_PERMITIDOS` | `core/ciclo` | Destinos de red que el usuario permite al agente |
| `FRAGUA_PERFIL_<ROL>_<CAMPO>` | `core/ciclo/perfiles.js` | Perfil de capacidades por rol (`planner`, `qa`, `coder`) |
| `FRAGUA_EDITAR_GUARDIAN` / `FORGE_EDITAR_GUARDIAN` | `pre-tool-guard` | Levanta la protección de las rutas críticas del guardián; si las dos discrepan, no |
| `FORGE_TEST_DOCKER=1` | pruebas | Activa las pruebas que necesitan Docker real |
| `SDD_AUTO=1` | `commands/sdd.implementar.md` | Lo lee el texto del comando (confirmaciones); no lo lee el código de `cli/` ni de `core/` |

Los umbrales del hook `context-manager` están en [hooks.md](hooks.md#otras-variables-de-entorno-que-leen-los-hooks). La lista de variables del ciclo y de la configuración está en [configuration.md](configuration.md).

---

## Ciclo de vida de una sesión dentro de Claude Code

```mermaid
sequenceDiagram
    participant U as Persona
    participant CC as Claude Code
    participant PTG as pre-tool-guard
    participant T as Herramienta
    participant AM as agent-memory
    participant PWC as post-write-conventions

    U->>CC: /sdd.implementar
    CC->>CC: carga el comando y lee .sdd/estado.json
    loop cada llamada a una herramienta
        CC->>PTG: PreToolUse
        PTG-->>CC: 0 permite (o pregunta a la persona), 2 bloquea
        CC->>T: ejecuta (si no se bloqueó)
        T-->>CC: resultado
        CC->>AM: PostToolUse (Write o Edit)
        CC->>PWC: PostToolUse (Write o Edit)
        PWC-->>CC: 0, o 2 con el mensaje de la violación
    end
    CC->>U: resultado
```

Es el flujo de la superficie Claude Code. `fragua run` sigue otro camino —el grafo de [mapa-de-modulos.md](mapa-de-modulos.md#core-el-ciclo-verificado)— y no pasa por estos hooks.
