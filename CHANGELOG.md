# Changelog

Todos los cambios notables de FORGE se documentan aquí.
Formato: [Keep a Changelog](https://keepachangelog.com/es/1.0.0/).

---

## [Unreleased]

### Añadido

- **Tope duro común (spec 2026-11-27-tope-duro-comun, aprobada por delegación del dueño; pendiente de ratificar).** Un solo libro de costos con parada dura, `core/libro-costos.js` (extraído de `core/ciclo/presupuesto.js`, que lo reexporta; las funciones de precio pasan a `core/precio-llamada.js` y `session-budget.js` las reexporta). **Cambia el comportamiento:** el motor clásico (`--motor clasico`) ya no gasta sin parada: con el tope alcanzado no inicia la siguiente llamada, deja la tarea en revisión por `presupuesto` y sale con el código 3; el gasto se guarda sellado en `.sdd/gasto-clasico.json` y `forge resume` parte de él (`--presupuesto-extra` lo amplía). `SessionBudget` valora con el proveedor del evento, tiene tope (2,00 USD por defecto, nunca 0 ni ilimitado) y `puedeLlamar()`. Un tope inválido en el libro cuenta como agotado. Sin probar contra la API de un proveedor real.
- **CI: los fallos de Windows se ven sin iniciar sesión.** `scripts/pruebas.mjs` copia el informe a `FRAGUA_PRUEBAS_REGISTRO` si está definida, y el job `test-windows` publica en una anotación los nombres de las pruebas que fallan (los registros de un job exigen sesión; las anotaciones son públicas). El job de Windows falló en el primer run de `desarrollo` y ya fallaba en `main` (2026-11-11); en un Windows 11 local, con `CI=true`, la suite pasa completa (4554/0), así que la causa es del runner y está sin diagnosticar.
- **Pruebas en Linux desde Windows.** `scripts/probar-en-linux.mjs` (`npm run probar:linux`) ejecuta `npm ci && npm test` sobre una copia de lo commiteado en un contenedor `node:20|22` (Docker Desktop) o en una distro de WSL2; sale con código 2 y un mensaje claro si falta Docker o la distro. Guía: `docs/PRUEBAS-EN-LINUX.md`. La CI de GitHub también se dispara ahora con `push` y `pull_request` a `desarrollo`. Sin probar de verdad contra Docker ni WSL (en el equipo del autor Docker Desktop estaba apagado y no hay distro); no hay ninguna pasada de la suite en Linux.
- **Gemini en las pruebas independientes y en `doctor`.** `scripts/pruebas-independientes.mjs` acepta `--proveedor gemini` (clave `GEMINI_API_KEY`). `fragua doctor` distingue clave rechazada (401), límite de uso (429) y error 5xx también con Gemini y OpenAI (sus errores HTTP ahora llevan `status`), y si el ping a un modelo que razona se corta por el tope de tokens lo explica como límite del ping y no como fallo de la clave.
- **Proveedor Gemini (spec 2026-10-13 HU-007, ADR-27 en propuesta; borrador, sin ratificar por el dueño).** `GeminiProvider` (`core/llm-providers/gemini-provider.js`): `complete` y `conversar` con herramientas por HTTP directo a `generateContent`, con `fetch` y sin SDK ni dependencias nuevas. Nombres `gemini` y `google`; clave en `GEMINI_API_KEY` o `GOOGLE_API_KEY`, servidor en `GEMINI_BASE_URL`. Ids propios por llamada de herramienta cuando la API no los trae, firma de pensamiento (`thoughtSignature`) devuelta en su parte, nombres de herramienta adaptados a los caracteres admitidos, caché separada de la entrada y razonamiento contado como salida. Niveles `alto`, `medio` y `economico` → `gemini-3.1-pro-preview`, `gemini-3.6-flash`, `gemini-3.1-flash-lite`; precios en `core/precios.js` (revisados el 2026-11-26, con fuente). Pasa la batería común contra un servidor falso. **Sin probar con la API real** (sin confirmar: el encabezado `x-goog-api-key`, `parametersJsonSchema` y que los modelos por defecto respondan). **Cambia el comportamiento**: con `GEMINI_API_KEY` y ninguna otra señal de proveedor, la detección elige `gemini` en vez del respaldo `anthropic` (va después de Anthropic, OpenAI y Ollama). `gemini` ya no es un nombre desconocido; `ErrorProveedorDesconocido` sigue valiendo para el resto. `scripts/pruebas-independientes.mjs` todavía no acepta `--proveedor gemini`.
- **Skills solo de Claude Code (spec 2026-11-10, CA-004-05/06).** Fuera de Claude Code ya no se instalan `indexar-proyecto`, `compresion-tokens`, `cache-audit`, `effort-router` ni `sdd-crear-agente` (dependen de scripts de `claude-hooks/` o del esfuerzo de Claude) y los identificadores `claude-opus-4-8` del texto pasan a niveles neutrales. El resumen del instalador las nombra. Claude Code no cambia. Sin ratificar por el dueño.
- **Proveedor no fijado (spec 2026-11-12, borrador).** El asistente guiado de `init --guided` ofrece los niveles neutrales alto, medio y economico y ahora aplica su elección (antes no se escribía nunca); `doctor` acepta cualquier modelo con precio en las tablas y los niveles neutrales; `probar-modelo` funciona con solo `OPENAI_API_KEY` u Ollama; el último recurso de `session-budget` pasa a ser el precio más caro conocido (un modelo desconocido adelanta el aviso de gasto, que no es un tope).
- **Roles `rol-*`.** Con `--integracion` distinta de `claude`, `init` instala cada uno de los 14 agentes como una skill `rol-<agente>` (nivel neutral `alto`/`medio`/`economico` en `metadata`), porque esas herramientas no tienen los subagentes de Claude Code.
- **Adaptación de comandos y skills a otras herramientas.** Al instalar en una integración que no es Claude Code, las órdenes `/sdd.x` se reescriben a la forma de invocar de esa herramienta, se quita `allowed-tools` y «Claude Code» del texto, y se antepone una nota con las equivalencias de `Task`, `TodoWrite`, `/effort` y los hooks. Módulo nuevo: `core/instalacion/adaptar-anfitrion.js`. Las fuentes de `commands/`, `agents/` y `skills/` y lo que recibe Claude Code no cambian.
- **Guardián en otras herramientas.** `fragua guardian evaluar --anfitrion cursor|copilot|gemini|codex` traduce el evento de cada herramienta al contrato y aplica el mismo guardián. `forge init --integracion <x> --con-hooks` registra la orden en el hook de esa herramienta (nunca pisa un archivo existente). Nueva clave de integración `codex`. Sin probar en una instalación real; Gemini y Codex fallan abiertos.
- **Agentes nativos.** `init --integracion <x>` instala los 14 agentes en el formato de Copilot, Cursor, Codex, opencode y Kiro, y 6 en el de Gemini, además de los roles `rol-*`. La lista de herramientas traducida nunca es más permisiva que la original. Sin probar en las herramientas reales.
- **`update` recuerda los hooks.** `init --con-hooks` guarda `con_hooks: true`; `update` lo reaplica sin pisar archivos ajenos y `--sin-hooks` lo desactiva.
- **Zed y Goose** (claves `zed` y `goose`, carpeta `.agents/skills` confirmada en doc). **Gemini** recibe los 14 agentes nativos. Los agentes de solo lectura, salvo `revisor` e `investigador`, pierden el shell en los formatos nativos.
- **Motor sin sesgo de proveedor:** `run` y `resume` resuelven la clave por el proveedor configurado; el modelo de respaldo sale del proveedor. Con Anthropic nada cambia.
- **Instalador fuera de Claude Code:** el mensaje final dice qué hooks se registraron, `.claudeignore` solo se crea con `claude`, y `Task(`, `TodoWrite` y `/effort` se reescriben a pseudocódigo neutral en las skills adaptadas. Las rutas `.claude/` de `cache-audit` y `deploy-vercel` se reescriben a la carpeta de cada herramienta.
- **`npm run emular`** (`scripts/emular-instalacion.mjs`): instala en cada herramienta sobre un proyecto JavaScript y otro Python y ejecuta los hooks reales.
- **El guardián ya no deja pasar herramientas con nombre desconocido.** En `fragua guardian evaluar --anfitrion <x>`, una herramienta que no está en la tabla del anfitrión se clasifica por su entrada: con orden se evalúa como terminal, con ruta y contenido como escritura, con ruta como lectura (`clasificarDesconocida` en `core/instalacion/hooks-anfitrion.js`, ADR-26). La auditoría del 2026-11-11 vio pasar `shell rm -rf /` y `write_file .env` en Codex; ahora se bloquean. Solo pasa lo que no trae ni orden ni ruta (búsquedas, web, MCP). **Cambia el comportamiento**: una herramienta de otra forma que antes pasaba puede bloquearse ahora si su orden o ruta cae en una regla.
- **`doctor` comprueba `fragua` en el PATH** cuando la instalación guardó `con_hooks` en una herramienta que no es Claude Code: sin la orden, Cursor bloquea todo y Codex, Gemini y Windsurf dejan pasar todo sin avisar.
- **Guardián en Windsurf y opencode.** `--con-hooks` crea `.devin/hooks.v1.json` (falla abierto, solo terminal) y un plugin `.opencode/plugins/fragua-guardian.js` (falla cerrado, cobertura parcial). Kiro sin adaptador: documentación insuficiente.
- **Una sola lista de agentes de solo lectura** (`AGENTES_SOLO_LECTURA` en `core/evidencia/guardian-reglas.js`), usada por el guardián y por los agentes nativos; `disenador-api` ya no declara `Write`.
- **Memoria de agentes por hooks.** `fragua memoria registrar --anfitrion <x>` y el evento posterior en el mismo archivo que crea `--con-hooks`. No bloquea nunca (código 0).
- **Guardián consultivo por MCP.** Perfil `guardian` de `fragua mcp` con la herramienta `guardian_evaluar`. `verificacion` y `completo` no cambian.
- **Documentación.** `docs/USO-EN-OTRAS-HERRAMIENTAS.md` y `docs/ANFITRIONES.md` (qué recibe cada herramienta; reemplaza a `RELACION-CON-CLAUDE-CODE.md`) y `docs/PLAN-AGNOSTICO.md`.

### Añadido (equipos, fase 1: identidad del actor)

- **`quien` en los registros.** Nuevo `core/actor.js`: `actorActual()` devuelve `{ tipo: 'persona'|'agente'|'ci', id }` según el entorno (`FRAGUA_AGENTE`/`FORGE_AGENTE`, `GITHUB_ACTIONS`/`CI`, o el usuario del sistema). `EventLog.append`, `LibroDeGasto.anotar` y la decisión de revisión humana (`ciclo:revision_decidida` y el estado de la revisión) lo anotan. **Es lo que el entorno declara, no una identidad verificada**: no sustituye a la firma de las aprobaciones ni decide permisos. Las líneas antiguas sin `quien` se siguen leyendo igual. **Contrato público:** `evento.schema.json` pasa a 1.1 con `quien` como campo opcional (cambio compatible; copia congelada en `tests/fixtures/contrato/v1.1/`). La CI se detecta solo con `CI`, sin leer variables de GitHub; el identificador de la ejecución llegará con `run --ci`. Una línea del libro de gasto gana el campo `quien`: lo lee igual el código de Fragua, pero un lector externo que compare la forma exacta de `gasto.jsonl` debe tolerarlo. Spec `2026-11-10-equipos-y-ciclo-en-ci` (borrador, sin aprobar): esto es solo el primer paso; firma SSH, aprobaciones versionadas y ciclo en CI siguen sin implementar.

### Corregido

- **Guardián: un `~1` en la carpeta del proyecto ya no bloquea todas sus escrituras.** La regla de nombres cortos 8.3 miraba la ruta absoluta completa, así que un proyecto bajo `C:UsersUSUARI~1…` (usuario de más de 8 caracteres, o la carpeta temporal del runner de GitHub) tenía bloqueado cada `Write`. Ahora solo se mira la parte dentro del proyecto; fuera del proyecto se sigue mirando la ruta completa, y un nombre corto dentro (`TSCONF~1.JSO`) sigue bloqueado. Lo destapó el runner de Windows de la CI, donde 7 pruebas fallaban desde antes de esta rama.
- **Un nombre de proveedor que no se reconoce detiene la orden en vez de caer en Anthropic.** `llm.provider: opnai`, o `FRAGUA_LLM_PROVIDER=gemini` (Gemini no está soportado como proveedor), avisaba por consola «Usando anthropic» y seguía: si había una clave de Anthropic, recibía el código y los prompts de quien había elegido otro proveedor, contra la regla «NO degradar en silencio». Ahora `crearProvider` lanza un `ErrorProveedorDesconocido` que lista los válidos (`anthropic`, `openai`, `ollama`, `stub`, sus alias o una URL de Ollama) y dice cómo corregirlo; `fragua run` y `fragua resume` lo comprueban antes de nada (salida 1, sin volcado de pila y antes del aviso de Docker) y `fragua doctor` lo muestra. **Cambia el comportamiento** para quien tuviera un nombre mal escrito y no lo supiera: sin ninguna señal de proveedor, Anthropic sigue siendo el respaldo. Probado con el motor clásico, `doctor` y la comprobación previa; **no con el ciclo verificado sobre Docker real**. Hallazgo del informe de agnosticismo del 2026-11-24 (MEDIO-4).
- **Fuentes de la tabla de integraciones releídas.** `developers.openai.com/codex/skills` redirige (308) a `learn.chatgpt.com/docs/build-skills` y `docs.windsurf.com` (307) a `docs.devin.ai`; la tabla cita ya las páginas vigentes con la fecha del 2026-11-24. De Codex se confirmó la carpeta `.agents/skills`, la invocación `$nombre` o `/skills` y que solo `name` y `description` son obligatorios. De Windsurf **no se pudo confirmar** la sintaxis `@nombre` que Fragua genera: la página vigente documenta `/nombre` y describe «Devin Desktop», no Cascade; queda marcada como no confirmada hasta la prueba manual.
- **El `AGENTS.md` de un proyecto instalado para otra herramienta explica el flujo en ella.** Antes era la plantilla mínima con la jerga de Claude Code (en Codex decía «`/sdd.constitucion`») y sin una palabra sobre cómo empezar. Ahora, con `--integracion <clave>` distinta de `claude`, las órdenes `/sdd.x` pasan a la sintaxis de la herramienta y se añade un bloque «Flujo Fragua en esta herramienta» con cómo se empieza, los roles `rol-*`, la aprobación (`fragua aprobar spec`) y la verificación, y con lo que **no** está activo: el guardián (no instalado, registrado en el archivo de hooks o sin adaptador), las guardias de agentes de solo lectura, la memoria por agente y que la instalación no está probada en esa herramienta. Con Claude Code el archivo no cambia. Hallazgo del informe de agnosticismo del 2026-11-24 (BAJO-1 / H10).
- **Las skills instaladas fuera de Claude Code ya no llevan `model:`.** El estándar abierto de skills (agentskills.io) solo define `name`, `description`, `license`, `compatibility`, `metadata` y, experimental, `allowed-tools`; el nombre de un modelo de Claude no es un campo del estándar, otras herramientas lo ignoran y la API de Skills de Claude lo rechaza. 14 de las 31 skills propias lo llevaban y llegaban así a Codex, Cursor, Copilot y demás; ahora se quita al instalar, igual que `allowed-tools`. **Las fuentes y lo que recibe Claude Code no cambian.** `validarSkill` gana un modo estricto (campos del estándar, `compatibility` de hasta 500 caracteres, `metadata` solo con texto) y `avisosDeSkill` avisa de los cuerpos de más de 500 líneas; el emulador (`npm run emular`) valida lo realmente instalado en modo estricto. El lint que existía solo recorría `skills-generadas/`, no las 31 skills propias, que eran las que llevaban `model:`; la prueba nueva cubre las dos, y los 14 roles. Hallazgo menor que sale a la luz: 4 skills de comandos pasan de 500 líneas (`sdd-implementar` 678, `sdd-planificar` 547, `sdd-compliance` 517, `sdd-constitucion` 507); es una recomendación del estándar y queda como límite documentado.
- **Documentos que contradecían al código (informe de agnosticismo, §3).** `ESTADO-ACTUAL.md` decía «no hay Docker aquí» y «la CI en Linux nunca ha corrido», lo contrario de su propia sección de Docker real en Windows y de la CI; `limitations.md` daba 4 herramientas con hooks (son 6, y aclara cuáles no tienen adaptador) y decía «Gemini no está soportado» sin distinguir proveedor de modelo de herramienta de código; `ANFITRIONES.md` decía «sin Claude Code en el texto» cuando la nota de anfitrión lo nombra, y explica que `.mcp.json` es del plugin de Claude Code y no se instala en otras herramientas; `instalar.sh` e `instalar.ps1` dicen que `--global` solo vale para Claude Code.
- **`fragua doctor` ya no supone Anthropic ni Claude Code.** (1) El proveedor por defecto sale de la misma detección que el motor (el fijado, y si no la clave de Anthropic, la de OpenAI o `OLLAMA_BASE_URL`): quien solo tenía `OPENAI_API_KEY` recibía «ANTHROPIC_API_KEY no está definida» y un problema. (2) Se quitó una segunda comprobación del `modelo:` contra `opus|sonnet|haiku`, que en una instalación nueva avisaba de «modelo desconocido "nomic-embed-text"» (cazaba la clave `embeddings_modelo`) y habría marcado como error los niveles neutrales y los modelos de OpenAI; ahora solo cuenta la clave exacta `modelo:` y se valida con los niveles y las tablas de precios. (3) Con hooks registrados para otra herramienta, comprueba que el archivo de hooks exista y lleve la orden del guardián, además de `fragua` en el PATH. (4) Fuera de Claude Code ya no manda «actualiza Claude Code» por `CLAUDE_AGENT_NAME`: dice que las guardias de agentes de solo lectura no corren. Hallazgos del informe de agnosticismo del 2026-11-24.
- **`init` y la ayuda no hablan de Claude Code para otras herramientas.** El rótulo pasa a «Fragua — Desarrollo guiado por especificaciones»; con Codex, Cursor, etc. la línea «Modo» nombra la herramienta (antes mostraba una carpeta `.claude` que no se crea) y no se avisa de que la CLI de Claude falta en el PATH; la ayuda explica el flujo para Claude Code y para otras herramientas.
- **El agente ya no puede reescribir el archivo que registra su propio guardián en otras herramientas.** Un `Write` a `.codex/hooks.json`, `.cursor/hooks.json`, `.github/hooks/fragua-guardian.json`, `.gemini/settings*`, `.devin/hooks*` o `.opencode/plugins/fragua-guardian*` salía con 0, mientras `.claude/settings.json` ya se protegía; un agente podía apagar su guardián. Ahora esas rutas son críticas (`esRutaCriticaDelGuardian`, rutas exactas, no carpetas: `.codex/agents/*.toml` o `.github/workflows/` siguen editables) y una prueba comprueba que toda plantilla de `--con-hooks` apunta a una ruta protegida. Además, los `..` de una ruta se resuelven antes de compararla. **Cambia el comportamiento también en Claude Code** (la regla es compartida): el dueño las edita a mano o con `FORGE_EDITAR_GUARDIAN=1`. Hallazgo del informe de agnosticismo del 2026-11-24.
- **El guardián fuera de Claude Code ya no deja pasar una orden en lista ni un nombre heredado de Object.** Una orden de terminal que llegaba como lista (`["bash", "-lc", "rm -rf /"]`, forma habitual de un shell) pasaba sin evaluar, también con nombres que el guardián conoce (`Bash`, `run_shell_command`, `bash`); ahora se une en un texto y se evalúa. Un nombre de herramienta como `toString` o `constructor` devolvía una función de `Object`, `tool_name` desaparecía del evento y el guardián dejaba pasar `rm -rf /`; ahora solo cuentan las claves propias de la tabla. En una herramienta que no se reconoce, la orden o la ruta se buscan hasta dos niveles más adentro (`{ action: { command: [...] } }`). Hallado en la revisión del 2026-11-24 del ADR-26; el hueco de la lista y el de los nombres heredados existían antes de él.
- **El guardián falla cerrado en todos los casos.** `fragua guardian evaluar` devolvía 1 ante un evento que no es JSON (sin `--anfitrion`) y ante un anfitrión desconocido, y la mayoría de herramientas interpretan 1 como «dejar pasar»; ahora ambos casos devuelven 2 y `traducirEvento` lanza error ante un anfitrión desconocido en vez de evaluarlo sin reglas. Contrato actualizado en `docs/contrato/evento-herramienta.md`. Spec `2026-11-11-guardian-fuera-de-claude-code` (CA-001-03, CA-002-03).
- **La CLI ya no recomienda `npx forge` ni `npx sdd-es`.** Son paquetes ajenos en npm; 53 menciones en la ayuda, los mensajes de error, los instaladores y `package.json` pasan a `fragua`. La orden `forge` sigue existiendo.
- **Calidad de la documentación (texto y enlaces, sin cambios de código).** `npx forge` y `npx sdd-es` pasan a `npx fragua` en `docs/` y en la plantilla de incidencias; se corrigen seis anclas rotas; `.sdd/INDICE.md` recupera las columnas Plan, Tareas y Verif según lo que hay en disco, se ordena por fecha y pierde una línea en blanco que partía la tabla; una ruta citada que no existe (`core/evaluator-optimizer.js`) queda marcada como no verificada.

### Límites

- Ninguna herramienta distinta de Claude Code está probada en real. El guardián y la memoria en otras herramientas son opcionales (`--con-hooks`) y no se han probado en una herramienta real.

---

## [5.0.0-beta.1] — Sin publicar

> **Esta es una beta.** Se publica con la etiqueta de npm `beta` (`npm publish --tag beta`) y `latest` no se mueve: quien instale `fragua` sin más no la recibe. El contenido de abajo es el de 5.0.0, que sigue siendo la base de esta beta.

> **Suite en Linux (2026-10-31):** la suite completa se ejecutó en `node:22-alpine` y `node:24-alpine` (con git): 4043 pasan, 0 fallan. En Node 22 se cancelaban 51 pruebas de `proveedores-conformidad` porque el cliente falso de Anthropic esperaba solo un `AbortSignal.timeout`, que no mantiene vivo el proceso; corregido en el doble de prueba, sin cambios en el código de producción. Sin git la imagen Alpine falla 6 pruebas de `verificar --desde`: es un requisito del entorno, no un defecto.

> **Endurecimientos menores (2026-10-17):** (H-4) el entorno del usuario (`OPENAI_BASE_URL`, `OLLAMA_BASE_URL`) manda sobre el `llm.base_url` del proyecto y un loopback fijado por el proyecto ya no recibe la clave de un proveedor remoto salvo que lo nombres en `FRAGUA_LLM_HOSTS`; (H-5) la carpeta de estado existente debe ser tuya y sin permisos de grupo/otros en POSIX (en Windows solo se comprueba que no sea enlace o unión); la API local limita `presupuestoExtra` a 5 USD por llamada y 20 USD por sesión (`FRAGUA_API_PRESUPUESTO_EXTRA_MAX` / `_TOTAL`); `fragua doctor` y la ayuda dicen Fragua y `doctor` muestra el perfil MCP y sus límites.

> **Seguridad (2026-10-17):** el archivo de configuración de un proyecto ya no puede subir el tope de gasto, bajar los precios ni pedir recursos del contenedor por encima de un techo; el tope ampliado va firmado con la clave local del usuario. Si tenías estos valores en el archivo de tu proyecto, define las variables `FRAGUA_BUDGET_USD`, `FRAGUA_PRECIOS_CERO` o `FRAGUA_SANDBOX_*` en tu entorno. Ver `docs/PROBLEMAS-CONOCIDOS.md`.

> **Seguridad (2026-10-13):** `.sdd/sdd.config.yaml` del proyecto ya no puede fijar `llm.api_key` ni un `llm.base_url` ajeno; antes un repositorio ajeno podía recibir la clave del usuario. Ver `docs/PROBLEMAS-CONOCIDOS.md`.

> **Nombre:** el producto pasa a llamarse **Fragua** (decisión del 2026-10-13). El paquete de npm es `fragua` y la orden principal es `fragua`; `forge` y `sdd-es` siguen funcionando, igual que las variables `FORGE_*` junto a `FRAGUA_*`. Nombres de comandos `sdd.*`, carpetas y skills no cambian. Ver `.sdd/especificaciones/2026-10-13-renombrar-a-fragua/`.

### Plan MVP para el desarrollador individual (2026-11-09)

- **Aprobaciones.** Pasar de `spec` a `plan` exige el registro firmado de `fragua aprobar spec` con el hash vigente de la spec, no solo el booleano de `estado.json`; el guardián protege `.sdd/aprobaciones.jsonl` (spec `2026-11-06-aprobaciones-con-identidad`, CA-006 y CA-007).
- **Pruebas.** `npm test` pasa por `scripts/pruebas.mjs` y respeta `tests/cuarentena.txt`: una prueba inestable se aparta solo con incidencia, fecha y motivo, caduca a los 30 días y hay tope de 5; `npm run test:cuarentena` la sigue ejecutando (ADR-23). `__tests__/` se elimina: sus tres archivos no probaban código del proyecto.
- **CI.** Jobs nuevos: `test-windows` (suite completa en `windows-latest`, Node 22) y `cuarentena` (no bloqueante). El estado real de la CI de `main` (en rojo, nunca verde en Linux) queda escrito en `docs/ESTADO-ACTUAL.md`.
- **Instalación (rama `fase-2-puerta-de-entrada`, ADR-24).** `fragua init` sin opciones instala el perfil `esencial` (seis comandos) y la configuración de ejemplo activa exactamente los agentes del preset lean, en sonnet. Antes instalaba los 39 comandos y un conjunto de agentes que contradecía la documentación. Para todo: `--perfil completo`. Las instalaciones existentes no cambian: `update` detecta los comandos que ya tenía la instalación y los sigue actualizando todos.
- **`fragua doctor`.** Distingue Docker no instalado de instalado pero no arrancado (en Windows: «abre Docker Desktop») y termina con «Siguiente paso»: el camino de cinco comandos y qué hacer sin Docker.
- **Catálogo.** `deploy-vercel` es alias de `vercel-deploy`; `sdd.optimizar` y `sdd.optimizar-memoria` son alias de `sdd.comprimir` (como ya lo era `compact`). No se borra ningún comando, agente ni skill, pero tres pasan a ser alias cortos y por tanto pierden su texto largo (unas 440 líneas en total); las cifras 14/39/31 no cambian. Los archivos de las instalaciones antiguas se actualizan con `forge update`.
- **Documentación.** `docs/PRIMEROS-15-MINUTOS.md` (una página, de la instalación a la primera tarea verificada); `PLAN-DE-CIERRE.md` y `PLAN-FLUJO-AI-NATIVO.md` pasan a `docs/archivo/planes/`.

### Flujo nativo de IA (2026-10-27)

- **Seguridad.** El guardián (`pre-tool-guard`) bloquea escribir o editar la configuración de tipos, linter, seguridad y cobertura (`tsconfig*`, `biome`, `ruff`, `mypy`, `semgrep`, `codecov`…). Los hooks instalados llevan una copia autónoma de la lista (`shared/protegidos.js`).
- **Nuevo.** `forge mantenimiento [--escribir] [--json]`: señales del registro de eventos (fallos repetidos, verificaciones fallidas seguidas, regresiones) y borradores de idea en `.sdd/mantenimiento/ideas/`. No despliega ni corrige.
- **Nuevo.** `forge status` muestra indicadores del flujo (éxito al primer intento, reintentos y tiempo medio por tarea) y avisa de las señales de mantenimiento.
- **Calidad.** `REVIEW.md`; job de CI `evidencia` (criterios y cadena de evidencia, sin Docker ni modelo); tabla de evals del guardián en `tests/evals/` dentro de `npm test`; workflow manual `evals-modelo-real.yml`. Ver `.sdd/especificaciones/2026-10-27-flujo-nativo-de-ia/`.

### Criterios sin prueba, `no_cambiar` y `fragua esquema` (2026-10-24)

- **Nuevo.** `fragua verificar --criterios [--exigir-cobertura-de-criterios] [--json]`: matriz criterio de aceptación → pruebas, solo lectura y sin modelo. El agente de pruebas recibe los criterios de su tarea y la instrucción de citarlos. Ver `docs/puertas-de-calidad.md`.
- **Nuevo.** `no_cambiar` en una tarea: pruebas existentes que deben pasar antes (línea base verde) y después del cambio (regresión como puerta); el implementador no puede modificarlas. Motivo de revisión nuevo `regresion` y evento `ciclo:regresion`.
- **Nuevo.** `fragua esquema [nombre]`: lista y muestra los esquemas del contrato público.
- **Contrato.** `tarea`, `tarea-entrada` y `tarea-sdd` pasan a 1.1 (campo opcional `no_cambiar`); `estado-ciclo` pasa a 1.2 (motivo `regresion` y campo opcional `regresion`). Cada `$id` vigente tiene ya su copia congelada en `tests/fixtures/contrato/` y la suite lo exige. Un estado con otra `schemaVersion` se rechaza diciendo qué versión entiende el lector.
- **Revisión independiente (2026-10-25).** Cuatro revisiones de solo lectura, sin hallazgos altos de seguridad. Corregido: el agente de pruebas ya no puede reescribir lo declarado en `no_cambiar`; un archivo declarado sin ninguna prueba reconocible se rechaza; la matriz de criterios lee también `.sdd/estado-tareas.json`, acota su coste y no pasa en vacío con `--exigir`; congelación de esquemas.
- **Pruebas.** Los servidores falsos de integraciones cierran la conexión en cada petición: bajo carga la suite fallaba de forma intermitente con «fetch failed».
- **Nuevo.** `fragua status` resume los criterios de la spec activa (con prueba citada, sin prueba, sin tarea) y apunta a `verificar --criterios`.
- **No hecho.** `no_cambiar` con Docker real.
- **Segunda tanda de revisiones (2026-10-25).** Seis revisiones más. Corregido: la matriz se acota a las `pruebas` que declara la tarea; la API HTTP acepta `no_cambiar` y `cubre_cas`; `__snapshots__`, `__fixtures__`, `testdata` y `.snap` son inmutables como las pruebas; `fragua mcp` rechaza argumentos desconocidos y acepta `--perfil=x`; un perfil MCP no se salta por enlaces; la mutación aborta si el proyecto planta un enlace; `precios:` del proyecto no puede contaminar `Object.prototype` ni fijar un precio casi cero; la clave de Anthropic no viaja a otro proveedor; la salida acotada no lleva secuencias de terminal; `verificar` por MCP avisa de que `salida` es dato no confiable.
- **Control de salida (revisión nº 3).** `echo` ya no exime una línea que ejecuta algo; se detecta el host sin esquema tras `curl`/`wget`/`Invoke-WebRequest`; el userinfo con ``, `#` o `?` no esconde el host; las líneas enormes no bloquean el proceso; un `/*` dentro de una cadena multilínea no esconde código; un segundo bloque de clave privada se detecta; más formatos de secreto (PGP, Slack, PyPI, Docker…); el resumen de pruebas verdadero es el último, no el primero.
- **Nuevo.** Los patrones prohibidos de un ADR aceptado (`.sdd/arquitectura`) se hacen cumplir en el motor con cualquier modelo (motivo `adr_prohibido`); antes solo los aplicaba el hook de Claude Code. Garantía G55.
- **Pendiente** (hallazgos medios y bajos sin corregir): MCP (auditoría y cupos solo en `verificar`; rutas absolutas en mensajes; escritura de `.sdd/motor`); integraciones (la aprobación no muestra el contenido; rutas de CI sin excluir; pendientes sin caducidad); perfiles (coder sin `editar` en modo bloque; `perfiles:` con sangría se ignora en silencio); gasto (la tabla no distingue las tarifas por tramo de contexto largo: duplicar por encima de 200k tokens se probó y se descartó porque cambia el significado de «precio por millón» en las pruebas de precios, así que el gasto de una llamada de contexto muy largo puede quedar por debajo de lo cobrado; una llamada cancelada solo cuenta la entrada, por diseño: la salida no se puede estimar; sin reserva de peor caso; orquestador clásico sin tope duro); `verificar` sin modelo (enlaces en manifiestos, detección de «cero pruebas», `--comprobar-evidencia` con cadenas sin firma); control de salida (esquema-relativo `//host`, clientes de red de otros lenguajes, archivos ejecutables sin extensión, dependencias por repositorio, hosts no ASCII, IPv6 mapeado).

### Puertas de calidad declarables en `fragua verificar` (spec `2026-10-14-puertas-de-calidad-y-evidencia`, fase B1, 2026-10-17)

- **Nuevo.** Una sección `puertas:` en `.sdd/sdd.config.yaml` declara `tipos`, `linter`, `seguridad` y `cobertura` (un comando cada una). Corren en el mismo contenedor sin red, en serie, solo si las pruebas pasan; cualquier puerta que no pase (fallo, tiempo, herramienta ausente 127, fallo del aislamiento) impide el éxito y el resultado la nombra. Sin la sección, nada cambia. Ver `docs/puertas-de-calidad.md`.
- **Solo se aprieta.** Una clave desconocida es un error con su línea; no hay clave que quite o afloje una garantía fija; los topes de tiempo y salida salen del entorno con techo y el proyecto solo los baja; el comando no pasa por un intérprete (ni `&&`, `|`, `;`, `sh -c`); no hay `--sin-puertas`.
- **Contrato.** `resultado-verificar` 1.2: bloque opcional `puertas` y `evidencia.puertas` (`formato` sigue en 1). Las puertas entran en el hash del informe registrado.
- **No hecho.** Integración con el ciclo (nodo, enrutador, evento), cableado de la configuración protegida y medición con Docker real.

### Revisión independiente nº 1 de la defensa: control de salida y MCP (2026-10-17)

- **Seguridad.** El control de salida decide qué es un comentario **por lenguaje** (antes cualquier línea que empezara por `;`, `%`, `--` o `*` se saltaba, y `;fetch("https://evil.com")` pasaba); mira más vías de red (`sendBeacon`, `new Image().src`, `exec`/`spawn` de `curl`/`wget`, `import("https://…")`, `url(…)`, SVG) y trata `.html` como código; y un host que sólo estaba en un comentario del archivo anterior ya no queda pre-autorizado (H-2, H-3, H-4).
- **Cambio visible.** `leer_archivo` y `ejecutar_pruebas` (servidor MCP) devuelven el texto del proyecto dentro de un bloque `<<<forge-dato:…>>>`, y `leer_archivo` redacta los formatos de secreto conocidos (H-5). El perfil `verificacion` no cambia.
- **Corregido.** Un `proyecto.lock` plantado por el repositorio ya no deja el servidor «ocupado», un «ocupado» no gasta cupo y el contador de cupos tiene candado propio (H-7, H-8). Pendientes: H-9 (`COM¹`), H-10 y H-11; el secreto partido o codificado queda documentado como límite (H-6).

### Proveedores agnósticos: precios, caché y kit de pruebas (spec `2026-10-13-proveedores-agnosticos`, 2026-10-17)

- **Precios de OpenAI.** La tabla incluida pasa de 2 a 16 modelos (`gpt-4o`, `gpt-4.1`, `gpt-5.4`, `gpt-5.5`, `gpt-5.6-*`, `gpt-6*`), copiados de https://developers.openai.com/api/docs/pricing el 2026-10-17 (nivel Standard, hasta 272K de entrada; por encima hay tarifa mayor que no se contempla). Quedan fuera los modelos «-pro», `o1`/`o3` y los que no se confirmó que sirvan por la API de chat. Un modelo ausente sigue contándose al precio más caro conocido.
- **Caché de OpenAI.** El precio de «Cached input» de cada modelo se usa para los tokens cacheados (dentro de `prompt_tokens`, ya separados); sin precio propio se cobra al de entrada, nunca por debajo. Ollama sin precio declarado sigue contando al más caro; declarado a cero, cuenta cero.
- **Kit de pruebas independientes.** `scripts/pruebas-independientes.mjs` acepta `--proveedor anthropic|openai|ollama|stub` y `--modelo-alto|medio|economico`, y registra proveedor y modelos en `informe.json` e `informe.md`. Humo sigue siendo stub, sin gasto ni claves; el modo real exige la clave del proveedor elegido en el entorno (nunca en la línea de comandos). **No se ejecutó con un modelo real**: sigue sin probarse con un segundo proveedor real (F6.2, del dueño).

### Defensa frente a inyección y fuga (spec `2026-10-14-defensa-inyeccion-y-fuga`, 2026-10-17)

- **Seguridad.** El texto del proyecto que llega al modelo (archivos, nombres, manifiestos, salida de las pruebas, descripción de la tarea, plan) va entre marcadores `<<<forge-dato:ID inicio·fin>>>` como dato sin autoridad; el identificador se deriva del contenido (sha256), así que reanudar un ciclo no cambia el prompt ni repite llamadas pagadas. `listar`, `buscar` y la cabecera semántica filtran los nombres de archivo con las mismas reglas que el contenido.
- **Cambio visible.** Lo que el agente escribe se revisa por contenido: un **secreto** se rechaza (no se redacta) y un **destino de red nuevo** en código, scripts o configuración detiene el trabajo para revisión humana. La documentación y los comentarios no se bloquean. Para destinos legítimos del proyecto, declara `FORGE_DESTINOS_PERMITIDOS` (dominios o `*.dominio`) en tu entorno. La primera vez que se despliega, un nodo cortado a mitad se paga una vez más (cambia la clave del diario).
- **Límites.** No se midió el efecto con un modelo real (spike S0.4 sin ejecutar) ni se ha hecho revisión independiente. Ver `docs/GARANTIAS-Y-LIMITES.md`.

### Novedades de la oleada del 2026-10-14

- **Verificar.** Comprobación del trabajo del ciclo con pruebas y mutación (`core/verificar/`); el motivo se redacta y la carpeta temporal se crea con modo 0700.
- **Instalación agnóstica.** `forge init` y `forge update` aceptan `--integracion`, `--perfil` y `--carpeta-skills` para instalar las skills en Claude Code, Cursor, Copilot, Gemini CLI, Windsurf, opencode, Kiro, `.agents/skills` o una carpeta a elegir. `forge doctor` informa de la integración y el perfil instalados. La carpeta de skills de `claude` se confirmó en la documentación oficial el 2026-10-14. Límite: los perfiles no borran comandos ya instalados.
- **Nombres y variables.** Las variables se leen por un único punto (`core/entorno.js`): ningún par `FRAGUA_*`/`FORGE_*` con valores distintos amplía un permiso, y un proyecto no puede fijar ninguna de las dos formas desde `.env`, `.claude/settings.json` ni `sdd.config.yaml`. El texto de comandos, skills y agentes dice Fragua.
- **Seguridad.** El destino del modelo (`llm.base_url`) y la carpeta de skills (`instalacion.carpeta_skills`) de un archivo de proyecto ya no pueden dirigir la clave ni la escritura fuera de lo autorizado por el usuario; el tope de gasto se lee del entorno del usuario y un conflicto entre nombres falla cerrado.
- **Catálogo y validador.** `skills-generadas/` se regenera con `node scripts/generar-skills.mjs` y una prueba comprueba que no diverge de `commands/`.

### Guía de migración desde 4.2.0

> La lista completa de lo que cambia sin tocar la configuración, con cómo desactivar cada cosa, está en [docs/MIGRACION-5.0.md](docs/MIGRACION-5.0.md). Los límites conocidos, en [docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md).

**Cambios que rompen compatibilidad:**

1. **`forge run` y `forge resume` usan por defecto el ciclo verificado** (`motor.modo: ciclo`). Ejecuta el código generado en un contenedor Docker sin red y exige Docker en marcha; sin él sale con código 4 y no ejecuta nada. Solo corre en la etapa `code` (desde `tasks` avanza solo) y con proyectos JavaScript/TypeScript, Python o Go.
2. **Node ≥20** (antes ≥18). El CI prueba 20 y 22. `instalar.sh`, `instalar.ps1` y `forge doctor` lo comprueban.
3. **`@anthropic-ai/sdk` pasa a `dependencies`.** Antes, sin el SDK instalado, el proveedor de Anthropic devolvía en silencio un texto de relleno.

**Cómo seguir como en 4.x:** `forge run --motor clasico`, o `motor.modo: clasico` en `sdd.config.yaml`. El modo clásico **ejecuta las pruebas en tu equipo, sin aislamiento**, igual que en 4.2.0, con los cambios del saneamiento descritos abajo.

**LangGraph.js se retira** (ADR-18): el ciclo usa un único motor propio, sin dependencias. `motor.grafo: langgraph` en una configuración antigua sigue funcionando, con un aviso. Lo que estaba pausado se reanuda: los puntos de guardado no cambian.

**Éxito sospechoso más difícil de esquivar:** además de buscar `process.exit` al cargar un archivo, el ciclo compara cuántas pruebas escribió el agente de pruebas con cuántas informa el ejecutor (node:test, jest, unittest, pytest, mocha); si informa menos, pide revisión humana aunque el corte esté escondido.

**Diferido a propósito** (ADR-18): Java, Rust y monorepos, y LanceDB.

**Probado con un modelo de pago el 2026-10-09 y el 2026-10-10** en 24 ejecuciones de tareas pequeñas de JavaScript, Python y Go (`.sdd/especificaciones/2026-10-09-validacion-modelo-real/evidencia-2026-10-09.md`). **Sigue sin probarse en Linux con Docker real:** no publicar sin el job `aislamiento` de CI.

**Modelos y precios configurables, con lista fechada** (ADR-19):

- La lista de precios pasa a `core/precios.js`, con la fecha de su última revisión (2026-10-09) y la página oficial de la que se copió. `forge status` y `forge doctor` muestran esa fecha.
- **Cambia el gasto calculado.** La lista anterior no coincidía con la tarifa oficial: `claude-opus-4-8` se cobraba a 15/75 USD por millón de tokens y cuesta 5/25; `claude-haiku-4-5-20251001` se cobraba a 0,80/4 (el precio de Haiku 3.5) y cuesta 1/5. `claude-sonnet-4-6` no cambia (3/15). Se añaden los modelos vigentes (Fable 5.1, Opus 5.5, Sonnet 5.5, Haiku 5.5 y anteriores aún activos). Los niveles por defecto (`opus`, `sonnet`, `haiku`) siguen apuntando a los mismos identificadores.
- Un modelo sin precio se cobra al más alto conocido, que ahora es 10/50 (antes 15/75), y deja en el registro un evento `ciclo:precio_desconocido` con su nombre.
- Secciones nuevas en `sdd.config.yaml`: `modelos:` (identificador de cada nivel) y `precios:` (`<identificador>_entrada` y `<identificador>_salida`, en USD por millón de tokens). Lo indicado manda sobre la lista incluida. Un precio no numérico, negativo o sin su pareja, o un nivel desconocido, impide empezar con un mensaje que nombra la clave.
- El lector de configuración acepta claves con guiones y puntos, y claves entre comillas.
- Los precios de OpenAI de la lista siguen sin contrastar con su tarifa oficial.

**Correcciones nacidas de esas ejecuciones:**

- Un proyecto Python que declara `pytest` en `requirements*.txt`, `setup.cfg`, `tox.ini` o tiene `conftest.py` se prueba con pytest. Antes solo se miraban `pytest.ini` y `pyproject.toml`, se elegía `unittest discover` y no se encontraba ninguna prueba.
- Si el ejecutor de Python termina sin encontrar pruebas (código 5), el ciclo pide revisión con la explicación y no gasta iteraciones ni llama al implementador. Antes consumía las cinco.
- Los agentes de pruebas e implementación reciben una sección «Proyecto» con el tipo de módulos, el script de pruebas y los nombres de las dependencias. Antes el agente de pruebas podía escribir `require` en un proyecto de módulos ES y ninguna implementación pasaba.
- Al corregir, el implementador recibe su versión anterior además del fallo. Antes corregía a ciegas.
- Los contratos piden al implementador no devolver las pruebas y al agente de pruebas no escribir la implementación (se rechazaban igual, pero se pagaban).
- Nuevo `motor.nivel_maximo` (`opus` | `sonnet` | `haiku`, o `FORGE_NIVEL_MAXIMO`): limita el nivel de modelo de todos los agentes sin editarlos. Por defecto `opus`, que no limita nada.
- Detección de «sin progreso» (hallazgo H8): si las últimas 3 ejecuciones fallan con la misma salida (sin contar duraciones, marcas de tiempo ni direcciones de memoria), la tarea se pausa con el motivo nuevo `sin_progreso` en lugar de repetir hasta el tope de iteraciones. `continuar` hace que el agente de pruebas las reescriba, y recibe las pruebas anteriores y la salida que se repitió; si ya no quedan iteraciones hay que añadirlas con `--iteraciones-extra`. Nuevo `motor.sin_progreso` (entero ≥ 0, por defecto 3; 0 lo desactiva). **Cambia cuándo se pide revisión**: una tarea que antes llegaba a la quinta ejecución puede pausarse en la tercera. Una ejecución sin salida no cuenta. Probado con respuestas guionizadas (`tests/ciclo-sin-progreso.test.js`), no con un modelo real.

**Implementador por turnos con herramientas, opcional** (spec `2026-10-09-implementador-con-herramientas`, ADR-21):

- Nuevo `motor.implementador: bloque | turnos` (o `FORGE_IMPLEMENTADOR`). Por defecto `bloque`: **sin configurarlo, nada cambia**. Con `turnos`, el implementador trabaja por pasos con cinco acciones (`leer_archivo`, `listar`, `buscar`, `editar`, `ejecutar_pruebas`) en lugar de devolver cada archivo completo.
- Mismas reglas que el modo de bloque, con el mismo código: lo vetado no se lee ni se escribe, las pruebas no se tocan, y un cambio en dependencias o configuración no se aplica y pide revisión. La suite de confinamiento se recorre también a través de `editar` y `leer_archivo`.
- Topes nuevos: `motor.turnos_max` (30 respuestas del modelo por intento) y `motor.turnos_pruebas_max` (5 ejecuciones de pruebas por intento). Cada turno cuenta para el tope de gasto. Un turno no es una iteración, y el éxito lo sigue decidiendo la ejecución final de pruebas.
- Reanudable: cada turno y el resultado de cada acción se anotan en el diario; tras un corte, los turnos ya respondidos no se pagan otra vez ni repiten sus acciones.
- El modo se fija por tarea la primera vez que el implementador trabaja en ella: lo pausado en un modo se reanuda en ese modo aunque cambie la configuración.
- Contrato de proveedor: método opcional `conversar` y propiedad `admiteHerramientas`. **Solo Anthropic lo implementa**; con OpenAI u Ollama el ciclo deja el evento `ciclo:implementador_sin_herramientas` y usa el modo de bloque. El proveedor de pruebas (`stub`) admite un guion de conversación.
- Eventos nuevos: `ciclo:turno`, `ciclo:herramienta`, `ciclo:lectura_rechazada`, `ciclo:turnos_agotados`, `ciclo:implementador_sin_herramientas`. `forge status` muestra turnos y gasto de las tareas que trabajan por turnos.
- El estado guardado de cada tarea lleva un campo nuevo, `implementador`. Los puntos de guardado anteriores siguen siendo válidos.
- **Probado con un modelo real en una sola tarea.** En un archivo de 1812 líneas hizo un cambio que el modo de bloque no pudo hacer, con un 83 % menos de tokens de salida. Usa la caché de prompts: en esa tarea el gasto bajó de 0,21 a 0,09 USD. No hay más evidencia que esa (`.sdd/especificaciones/2026-10-09-validacion-modelo-real/evidencia-2026-10-09.md`, rondas 6 a 8).
**Pruebas confiables** (spec `2026-10-09-pruebas-confiables`, ADR-20):

- **Rojo obligatorio. Cambia cuándo se pide revisión.** Si las pruebas recién escritas pasan sin que exista la implementación, el agente de pruebas las reescribe una vez sabiendo por qué (la llamada cuenta para el tope de gasto); si vuelven a pasar, la tarea se pausa con el motivo nuevo `pruebas_no_fallan` y no se llama al implementador. Antes solo quedaba un aviso. Una tarea con `"parte_de_codigo_existente": true` queda exenta, y la exención se anota en el registro. Un fallo de Docker en esa comprobación pausa por `infraestructura` y `continuar` la repite sin volver a pagar las pruebas (antes se ignoraba y se seguía).
- **Medición de las pruebas por mutación propia**, sin dependencias nuevas y sin llamar a ningún modelo (`core/ciclo/mutacion.js`). Tras un pase se hacen hasta 10 cambios pequeños en los archivos que escribió el implementador (invertir una comparación, cambiar una constante, negar una condición, sustituir un valor devuelto), de uno en uno y sobre una copia, y se ejecutan las pruebas contra cada uno en el contenedor de siempre. El proyecto real no se modifica. JavaScript se analiza con `acorn`; Python, Go y TypeScript con tipos, con patrones de texto conservadores.
- Nuevo `motor.mutacion`: `no` | `informar` (por defecto) | `exigir`, con `motor.mutacion_minima` (0.6), `motor.mutacion_max` (10) y `motor.mutacion_timeout_s` (300). Con `informar`, la puntuación queda en el registro (`ciclo:mutante`, `ciclo:mutacion`) y en `forge status`, y nunca cambia el resultado. Con `exigir`, bajo el mínimo el agente de pruebas refuerza las pruebas una vez con la lista de cambios no detectados y, si no basta, la tarea se pausa con el motivo nuevo `pruebas_debiles`. Un valor no válido en cualquiera de las cuatro claves impide empezar.
- **Cada tarea que termina bien tarda más con el valor por defecto**: una ejecución de las pruebas por cambio probado. Medido en un proyecto JavaScript mínimo con Docker Desktop en Windows: entre 40 y 67 segundos para 9 cambios. `motor.mutacion: no` lo desactiva.
- Exigen revisión humana, además de los que ya lo hacían: `jest.setup.*`, `vitest.workspace.*`, `karma.conf.*` y cualquier archivo dentro de `__mocks__/`. La regla de `__mocks__/` se aplica también al agente de pruebas.
- Nodos nuevos del grafo: `mutacion` y `refuerzo`. Campos nuevos en el estado guardado: `rojo` y `mutacion`, opcionales; los puntos de guardado anteriores siguen siendo válidos.
- Límites: los cambios que no alteran el comportamiento cuentan como no detectados. Probado con respuestas guionizadas y con Docker real en un proyecto mínimo, **no con un modelo real**. Detalle en `docs/ciclo-verificado.md`.
- **Correcciones de la revisión independiente de la fase 7** (hallazgos H-02 a H-09; H-01 ya estaba corregido):
  - **La puntuación ya no se infla.** Un cambio que no compila (Go, Python, TypeScript), uno que impide cargar el módulo (un archivo con «cables trampa», por ejemplo) y uno que mata el contenedor (137, 139) son *no concluyentes*: quedan fuera del denominador y los sustituye una reserva. Solo cuenta como detectado el fallo de una prueba concreta o un tiempo agotado de las pruebas. La muestra se reparte por archivo. Medido con Docker real en el ejemplo de la revisión (Go con `switch`, `byte = 255` y un `if`, pruebas sin aserciones): antes 2/6 = 33 %, ahora 0/4 con 2 descartados por no compilar.
  - **`exigir` no pasa con una medición vacía o casi vacía. Cambia cuándo se pide revisión.** Con menos de `motor.mutacion_min_concluyentes` (3, clave nueva) cambios concluyentes, sin nada que alterar, cortada por el entorno o con puntuación nula por tiempo, la tarea se pausa con `pruebas_debiles` (o `infraestructura`) y un detalle claro; antes terminaba en éxito. Con `informar` no cambia nada.
  - **Línea base.** La copia sin alterar se ejecuta una vez antes de alterar; si no pasa, no se mide. Cuesta una ejecución más de las pruebas por medición.
  - **Copia privada y barrido.** La copia temporal de la medición usa permisos 0700 y vive en una carpeta marcada; al empezar se barren las `forge-mutacion-*` antiguas (más de 6 horas) que dejó un proceso cortado. El reloj de la medición arranca cuando la copia está lista.
  - `forge status` muestra cuántas tareas están exentas del rojo obligatorio, con su identificador (el registro ya anotaba cada exención aplicada). Muestra también los cambios descartados.
  - `medirMutacion` valida las rutas por sí misma (rutas con `..`, absolutas o vetadas se descartan) y las líneas `antes`/`despues` se redactan antes de ir al registro, a la revisión y al prompt del agente de pruebas.
  - El avance guardado de una medición con el formato anterior no se reutiliza (se mide de nuevo).
**Puesta al día** (spec `2026-10-09-puesta-al-dia`, FASE 9 de `docs/archivo/planes/PLAN-CIERRE-BRECHAS.md`):

- **Caché de prompts con Anthropic.** El prompt de sistema (instrucciones del agente y contrato de salida) se marca como reutilizable; las llamadas siguientes de la misma tarea lo pagan reducido. **Cambia el gasto calculado**: el libro de gasto anota y cobra por separado la entrada a precio normal, lo guardado (1,25 veces la entrada) y lo reutilizado, con los precios por modelo de `core/precios.js`. Una tarea de una sola llamada paga algo más por la parte fija. `llm.cache: false` lo desactiva y deja la petición como antes. Precios de caché propios, opcionales: `<identificador>_cache_escritura` y `<identificador>_cache_lectura` en `precios:`. Los demás proveedores no cambian. **El ahorro real no está medido** (hace falta un modelo de pago): `docs/ciclo-verificado.md` dice cómo medirlo.
- El prompt de sistema de los agentes pone ahora el contrato de salida antes que el estado: lo que cambia va al final. Solo afecta al modo clásico, que es el único que envía el estado.
- **Servidor MCP: revisión 2026-07-28 del protocolo**, la vigente, que elimina el saludo `initialize`. `forge mcp` atiende a la vez a los clientes con saludo y a los que no lo usan (`server/discover`, versión en cada petición, error `-32022` si no se admite). Se acepta además `2025-11-25`. Las tres revisiones anteriores siguen funcionando igual. **No probado con el cliente oficial en la revisión nueva.** Informe con las fuentes: `.sdd/especificaciones/2026-10-09-puesta-al-dia/spikes/mcp-revision-vigente.md`.
- **`AGENTS.md`.** El repositorio tiene el suyo. `forge init` crea uno en el proyecto a partir de su constitución (o de una plantilla mínima si aún no la tiene). Si ya existe, no lo toca y deja la propuesta en `.sdd/AGENTS.propuesto.md`.
- **`sandbox.runtime`**: mecanismo de aislamiento de Docker para las pruebas del ciclo. Si se indica y Docker no lo tiene, el ciclo no empieza y sale con el código 4; nunca usa el de por defecto en su lugar. `forge status` lo muestra y `forge doctor` comprueba además que Docker lo conoce. **Probado solo con `runc`** y con un nombre inexistente.

**Correcciones de la revisión independiente de la fase 9** (`.sdd/especificaciones/2026-10-09-puesta-al-dia/revision-independiente.md`):

- **`forge init` no escribe a través de enlaces simbólicos ni uniones** (H-01, alta). Todo lo que `init` crea o actualiza (`AGENTS.md`, `.sdd/AGENTS.propuesto.md`, `CLAUDE.md`, `.claudeignore`, `.sdd/**`, `.claude/**`, `.forge-ui`) pasa por `core/escritura-segura.js`: ningún componente de la ruta puede ser un enlace (tampoco colgante), la ruta resuelta queda dentro del proyecto y un archivo nuevo se crea con `O_EXCL`. Si el destino es un enlace, se informa y no se escribe. **Cambia el comportamiento**: un `CLAUDE.md` que sea un enlace a otro archivo ya no se actualiza (antes se escribía a través del enlace); se deja intacto y se avisa.
- **`sandbox.runtime` exige autorización del usuario** (H-05). Cualquier valor distinto de `runc` debe estar en la variable `FORGE_RUNTIMES_PERMITIDOS` (lista separada por comas); si no, el ciclo, `forge doctor` y `ejecutar_pruebas` del servidor MCP lo rechazan y el CLI sale con el código 4. **Cambia el comportamiento**: quien ya usaba `runtime: runsc` debe definir la variable.
- **El tope de gasto ya no se burla con NaN, negativos ni decimales** en tokens de entrada y salida (H-03): son consumo no informado y llevan la tarea a revisión. El libro de gasto nunca resta. El acumulador del modo clásico también (H-06), y respeta `precios:` si se le dan.
- **El limpiador de secretos cubre más formatos** (H-02): AWS `ASIA…` y clave secreta sin `=`, webhooks de Slack, `ya29.`, `SG.`, `hf_`, `rk_live_`, Twilio `SK…`, `AccountKey=`, y tokens partidos con caracteres invisibles. El de rutas: `c:\users`, `C:\\Users`, `/mnt/c/Users`, `/c/Users`, `/root`, UNC, y nombres con espacios.
- **`AGENTS.md` no deja que el contenido copiado rompa su estructura** (H-04): bloques de código y comentarios HTML sin cerrar se cierran, no se admiten títulos de nivel 1 copiados, y `name` y `scripts.test` son una sola línea dentro de una valla más larga que cualquier racha de acentos graves. Sigue heredando la confianza de la constitución: instrucciones en prosa pasan tal cual.
- `llm:` con sangría de 1 espacio, tabulación o estilo `{}` se rechaza con un error claro en vez de ignorar `cache: false` (H-07). `initialize` con versión desconocida responde `2025-06-18` otra vez (H-11). `subscriptions/listen`: tope de 64 y sin ids repetidos (H-10). Decisión sobre peticiones sin `_meta` documentada (H-08).
- Abiertos y documentados: la cancelación MCP no detiene la herramienta (H-09), `supported` de `-32022` (H-12), el recargo de Haiku 5.5 con más de 100 000 tokens y las escrituras de caché de 1 hora (H-13).

**Robustez del gasto** (H13, N-06, N-11 y H-10 de la fase 8):

- **Tiempo máximo por intento, no por llamada (H13).** Cada intento de una llamada al modelo tiene su propio límite y su propia señal de cancelación; antes un solo temporizador cubría todos los reintentos y, tras cancelar, los reintentos eran inútiles. Una cancelación por tiempo se reintenta **una sola vez** (tiempo total acotado a dos intentos) y **cada intento cancelado se cobra en el libro** como estimación de su entrada (`estimado`, evento `ciclo:llamada_abortada`, con `intentosCancelados`). El tiempo crece con el tamaño de la petición (un segundo por cada 1000 caracteres sobre 30 000, tope el triple). Nueva clave `llm.timeout_s` (1 a 3600, por defecto 120) en `sdd.config.yaml`; un valor no válido es un error claro.
- **Estimación de tokens (N-11).** `estimarTokens` cuenta el texto no ASCII (CJK, emoji, acentos) por la mitad de sus bytes UTF-8 y el ASCII a tres caracteres por token; antes todo a tres caracteres y el CJK se subcontaba hasta cuatro veces. El ASCII se deja en tres caracteres por token a propósito: el código y el JSON rondan ese valor y un tope que se queda corto es peor que uno que se pasa.
- **Consumo no informado o inválido (N-06).** Una respuesta sin datos de consumo válidos se anota en el libro con una estimación de entrada y salida (`estimado: true`, evento `ciclo:consumo_estimado`) y el tarea sigue pausada por infraestructura; así el tope acaba mordiendo y los `continuar` seguidos no pagan sin fin. Un proveedor local sigue contando cero.
- **Una llamada cortada con la petición en vuelo (H-10).** La intención de llamar se anota antes de llamar; si el proceso muere con la llamada en vuelo, al reanudar se anota una estimación de su entrada (evento `ciclo:llamada_huerfana`). No evita pagar dos veces: lo hace visible y contado.

**Correcciones de la tercera revisión independiente** (`.sdd/especificaciones/2026-10-09-validacion-modelo-real/revision-independiente-3.md`, 2026-10-11; veredicto: aprobada con observaciones):

- **La intención del diario ya no da por aplicada una edición que no se aplicó** (N-01, alta): lleva la huella de después, y solo se da por hecha una acción si el archivo coincide con ella.
- **El limpiador de secretos de `leer_archivo` y `buscar` redacta solo por formato de secreto** (N-03, alta), no por el nombre de la clave: `auth: true`, `max_tokens: 4096` o `const token = jwt.sign(…)` ya no se corrompen.
- **`forge update --global`, `init --global --template` e `init --global --ui` vuelven a escribir** (N-04, alta): cada destino con su raíz, y sin éxito si faltó algo. `init` escribe con un temporal y `rename` (N-05), no lee a través de enlaces (N-07), inicializa un proyecto abierto por una unión (N-08), no acaba con una traza ante destinos raros (N-13) y sigue una unión de `~/.claude/commands` solo en lo global, por decisión explícita y avisándolo (N-14). **Cambio de comportamiento:** `init` sale con código 1 cuando se niega a escribir a través de un enlace.
- La medición por mutación usa salidas reales capturadas de node:test, pytest, unittest, jest, vitest y Go (58 capturas) en lugar de patrones escritos de memoria (N-09), se limita a las líneas que la tarea cambió (H11) y el barrido de copias de procesos muertos comprueba la marca y el pid (N-12).
- Una llamada cancelada por tiempo anota una estimación de su entrada (H12). La comprobación de tipos pasa de 36 errores a 0, y `forge config set` y `forge aprobar` escriben por el módulo de escritura segura.
- **Siguen abiertos:** N-02 (las funciones trampa que el código llama inflan la puntuación de mutación, así que `motor.mutacion: exigir` no es una garantía), N-06 (un consumo inválido paga una llamada con el libro en cero), N-10 (`initialize` con una versión desconocida responde `2025-06-18`) y N-11 (la estimación de una llamada cancelada subcuenta el texto no ASCII). Ver [docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md).

**Integraciones externas con GitHub, GitLab y Jira Cloud, opcionales y en construcción** (spec `2026-10-11-integraciones-externas`, ADR-22; guía: [docs/integraciones-externas.md](docs/integraciones-externas.md)):

- **Qué son.** Un módulo (`core/integraciones/`) para que una tarea pueda nacer de una incidencia o ticket y su resultado pueda volver como comentario o como solicitud de cambio en borrador. Tres adaptadores REST sin dependencias nuevas, con tres operaciones fijas (leer, comentar, proponer) y la comprobación de alcance del token donde la plataforma lo permite.
- **Apagadas por defecto.** Sin la sección `integraciones:` en `sdd.config.yaml`, o con todo en `apagado`, no se abre ninguna conexión, no se lee ninguna variable de entorno de tokens y ni `forge run`, ni `forge resume`, ni el modo clásico, ni el servidor MCP, ni la API HTTP cambian. **No hay nada que migrar** (ver [docs/MIGRACION-5.0.md](docs/MIGRACION-5.0.md)).
- **Modos por proveedor.** `apagado` (por defecto), `solo_lectura`, `comentar` y `proponer` (rama `forge/…` y solicitud en borrador; en Jira equivale a `comentar`). Configuración con **claves planas** (`github_modo`, `github_token_env`, `github_destinos`, `gitlab_host`, `jira_sitio`, `topes_operaciones_por_sesion`…), lista cerrada de destinos y el **nombre** de la variable de entorno del token, nunca el token: un valor que parezca un token impide empezar.
- **El texto de la plataforma es dato, no instrucción**: se entrega delimitado, acotado, redactado y sin autoridad sobre reglas, topes ni herramientas. Ningún modelo recibe una herramienta de red, una credencial ni una URL que pueda seguir. Auditoría (`integracion:*`, sin contenido ni credenciales), tope de operaciones por sesión y por proveedor, e interruptor (`FORGE_INTEGRACIONES=apagado`).
- **Lo que NO hacen:** no fusionan, aprueban, cierran, asignan, cambian de estado ni borran nada; no escriben en ramas existentes; no siguen enlaces ni descargan adjuntos; no admiten Jira Data Center, Bitbucket ni otras; no reciben eventos; no son un cliente MCP; no detectan inyección de instrucciones (la defensa es estructural); y **no demuestran** el alcance del token en GitHub ni en Jira, porque ninguna de las dos APIs lo informa.
- **Estado.** Hechos: la configuración, la capa de confianza, el cliente HTTP, la auditoría y los tres adaptadores, probados contra servidores HTTP simulados (52 textos hostiles en `tests/fixtures/integraciones/hostiles.json`). **En construcción:** la cola de pendientes con vista previa y aprobación, la publicación desde el estado del ciclo, el comando `forge integraciones`, las comprobaciones de `forge doctor` y la revisión independiente. **Ninguna integración se ha ejecutado contra una plataforma real**, y hoy ningún comando de la línea de comandos las usa.

Lo que sigue es el contenido de las 4.3.0 que no se llegó a publicar.

## [4.3.0] — No publicada

Dos trabajos, cada uno con su spec en `.sdd/especificaciones/`: el saneamiento previo (`2026-10-03-saneamiento`) y el Ciclo Verificado (`2026-10-03-ciclo-verificado`). Ver `docs/archivo/planes/PLAN-MOTOR-AGENTICO.md`.

### Memoria semántica — `motor.recuperador: semantico` (spec `2026-10-04-memoria-semantica`)

El ciclo puede añadir al contexto los trozos del repositorio más parecidos a la tarea. Índice de vectores propio en un archivo (`.sdd/indice/`), **sin dependencias nuevas** (ADR-14; LanceDB queda como alternativa futura). Guía: `docs/memoria-semantica.md`.

- Dos embedders: `hash` (local, sin red, **léxico, no semántico**) y `ollama` (servidor local; probado solo con un servidor simulado)
- Incremental, respeta el tope de bytes y las rutas vetadas; si la búsqueda falla, el ciclo sigue y lo anota
- Autoevaluada, sin revisión independiente

### Ciclo verificado

`forge run` corrige cada tarea de código hasta que sus pruebas pasan, en un contenedor Docker sin red, con tope de gasto y revisión humana. **Es el modo por defecto desde 5.0.0** (en 4.3.0 era opt-in con `--motor ciclo`). Guía y límites: `docs/ciclo-verificado.md`.

Probado con respuestas guionizadas y con Docker real en Windows, en proyectos JavaScript y Python; la suite también pasa en Node 18 y 20 dentro de contenedores. **No probado con un proveedor de modelos de pago.**

- `forge run --motor clasico|ciclo [--force]` y `forge resume --decision continuar|aceptar|abortar [--iteraciones-extra N] [--presupuesto-extra USD] [--tarea ID]`
- Códigos de salida: 0 completado, 1 fallo o no se puede empezar, 3 revisión humana pendiente, 4 Docker no disponible
- `forge status` muestra la sesión, el gasto y la situación de cada tarea
- Un motor propio para el grafo, sin dependencias (en 4.3.0 había además un LangGraph.js opcional, retirado en 5.0.0). `motor.grafo: auto | propio`
- Aislamiento con la CLI de Docker, sin dependencias nuevas: sin red, sin privilegios, límites de recursos, copia desechable sin secretos, imagen con las dependencias preparada por huella de manifiesto
- Gasto por sesión sumado llamada a llamada; degradación de modelo (`escalon` o `local` a Ollama) y parada dura
- Reanudación sin repetir llamadas pagadas cuando el corte cae dentro de un paso (queda una ventana de milisegundos en el nodo `coder`, entre escribir y guardar, documentada); un solo ciclo por proyecto
- Una persona decide cuando se alcanza un tope, falla el entorno, se propone cambiar dependencias o configuración ejecutable, o un agente no devuelve el formato pedido
- `core/orchestrator.js`: en modo ciclo las tareas de código van en secuencia y una tarea en revisión detiene la ejecución; una abortada queda como omitida
- Job `aislamiento` en CI (sin ejecutar todavía: nada está commiteado)

### Servidor MCP — `forge mcp` (spec `2026-10-03-herramientas-mcp`)

Servidor del protocolo MCP por entrada y salida estándar, **sin dependencias nuevas** (el SDK oficial trae 17 directas; ADR-12), para que otro agente use el aislamiento y las reglas de escritura del ciclo verificado. Guía y límites: `docs/servidor-mcp.md`.

- Tres herramientas: `ejecutar_pruebas` (en el entorno aislado, sin argumentos: no acepta comandos), `leer_archivo` y `escribir_archivo` (con las mismas reglas de rutas que el ciclo, una sola implementación; dependencias y configuración ejecutable exigen revisión humana)
- Versiones del protocolo 2024-11-05, 2025-03-26 y 2025-06-18
- Comprobado con el cliente oficial del SDK y con Docker real en Windows. **No probado con Claude Code ni con otros clientes**
- Comparte el candado de proyecto con el ciclo: no pueden ejecutar a la vez

### API HTTP local — `forge api` (spec `2026-10-03-api-http`)

API para que un programa del mismo equipo lance el ciclo verificado, consulte el estado y decida las revisiones. **Servidor aparte del panel** (ADR-13): el panel responde a cualquier origen y no sirve para operaciones que escriben. Sin dependencias nuevas. Guía y límites: `docs/api-http.md`.

- Solo `127.0.0.1`; secreto aleatorio en cada petición; rechaza `Origin` y `Host` ajeno; sin CORS
- Siempre ejecuta el ciclo verificado (el modo no se elige); una ejecución a la vez; cuerpos de hasta 64 KB con validación estricta
- Rutas: `GET /v1/estado`, `POST /v1/ejecuciones`, `GET /v1/ejecuciones/<id>`, `POST /v1/decisiones`
- Autoevaluada y probada con Docker real en Windows. Tuvo una verificación independiente de sus criterios (aprobada con observaciones: 11 de 14 criterios sin reservas) y una revisión de seguridad independiente (cuarta ronda, con observaciones), ambas anteriores a las correcciones que se listan en «Corregido tras la tercera ronda…», que no han tenido revisión propia

### Seguridad

Las dos revisiones independientes de seguridad y verificación (2026-10-03) **rechazaron** la primera versión del ciclo. Se corrigieron antes de publicar, así que ninguno de estos fallos estuvo nunca en una versión. Detalle y riesgos residuales: `.sdd/especificaciones/2026-10-03-ciclo-verificado/revision-seguridad.md`.

- Un agente podía escribir `sub/.git/config` con un comando y `git status` lo ejecutaba en el equipo: el veto de `.git` solo cubría la raíz. Ahora se veta por segmento a cualquier profundidad (también `.claude`, `.ssh`, `node_modules`, `secrets`…)
- Variantes de mayúsculas (`.GIT/config`) y nombres que Windows resuelve a otro archivo (`.git./config`, `a.js::$DATA`, `GIT~1`) saltaban los vetos
- Enlaces simbólicos, también rotos, permitían escribir fuera del proyecto o dentro de `.git`
- Archivos que otras herramientas ejecutan solas (hooks, CI, `conftest.py`, `jest.config.js`…) y más manifiestos de dependencias exigen ahora revisión humana
- Secretos (`.npmrc`, claves SSH, `*.tfstate`…) llegaban al proveedor de modelos y a la copia de trabajo; hay una sola lista de rutas vetadas para escribir, leer y copiar
- El modo clásico ejecutaba en el equipo, sin aislamiento, el código que había dejado una sesión del ciclo; ahora se niega
- Un `sesion.json` o un punto de guardado ajeno podía hacer borrar carpetas fuera de `.sdd/motor`
- **Sigue abierto**: un `process.exit(0)` en el código del implementador puede falsear un éxito (mitigado: la salida de pruebas sin evidencia, o un `process.exit` al comienzo de línea, piden revisión humana; no se detecta si está indentado o dentro de una función), y no hay cuota de disco para la copia de trabajo

### Corregido tras la tercera ronda de revisiones independientes

- `redactar` ya no se cuelga con una línea de 1 MiB en la salida de las pruebas (ReDoS)
- Una sesión nueva ya no desactiva la guarda que impide ejecutar en tu equipo, en modo clásico, código que dejó un modelo
- Más credenciales vetadas por nombre (`.pgpass`, `.vault-token`, `kubeconfig`, `auth.json`, `*token*.json`…); un enlace de directorio ya no sirve para leer lo vetado
- El respaldo valida su manifiesto; la copia de trabajo tiene nombre único; LangGraph ya no puede enviar el estado a LangSmith
- Una respuesta de modelo ya pagada no se paga de nuevo si cruzó el umbral de degradación o agotó el tope
- El candado entre procesos resiste a tres procesos sobre un huérfano y a doce procesos compitiendo sin él (una lectura que falla de forma transitoria en Windows, `ENOENT`/`EPERM`/`EBUSY`, ya no se toma por un candado dañado); abortar una tarea sale con código 0
- `forge probar-modelo`: prueba mínima del ciclo con un modelo real y un tope de gasto bajo (0,50 USD por defecto); resume formato, iteraciones y coste. Sin clave se niega. Probado con el proveedor de pruebas; **no se ha ejecutado con un modelo real**
- Verificación independiente de la API y del MCP (aprobadas con observaciones): la API rechaza `Host` repetido y URL absoluta, mata ejecuciones colgadas (2 h), exige entero en `iteracionesExtra`, secreto de 16+ caracteres, no pasa el secreto al hijo y acota las ejecuciones guardadas
- Huecos menores: más nombres de credenciales y carpetas vetadas (`*.env`, `wp-config*.php`, `*.sqlite`, `.gnupg/`, `.m2/`…), el MCP ya no acumula en memoria una línea enorme, y la API limita a 64 las conexiones simultáneas
- **Go en el sandbox**: `go test ./...` aislado, con módulos descargados al preparar la imagen y la biblioteca estándar ya compilada (la primera ejecución tarda ~90 s). `go.mod`/`go.sum` exigen revisión humana y `*_test.go` cuenta como prueba. El comando de pruebas respeta comillas; un operador de shell (`&&`, `|`, `;`) es un error claro. Probado con Docker real en Windows; no en Linux
- Decisiones: ADR-01 aceptada (LangGraph.js sigue opcional) y ADR-15 (no hay cliente MCP en los nodos). Los 16 ADR quedan aceptados por delegación del dueño
- La guarda de escritura lee los ADR aceptados de `.sdd/arquitectura/`, solo los términos de su sección `## Patrones prohibidos` (ADR-16, cierra CA-004-01 de saneamiento)
- Éxito sospechoso: un código de salida 0 ya no basta. Sin una prueba pasada en la salida del ejecutor, o con `process.exit`/`sys.exit` al cargarse en lo que escribió el implementador, la tarea se pausa (`exito_sospechoso`) para que decidas. Mitigación, no cierre: ver `docs/ciclo-verificado.md`
- Cuarta revisión independiente (API, MCP y correcciones): la lista `no_tocar_archivos` ya no se ignora en silencio con listas en línea, BOM o comentarios (y falla si no se entiende); la API rechaza ids de tarea con guion inicial (inyección de flags) y rutas absolutas; el respaldo y el barrido de copias no siguen enlaces ni tocan rutas vetadas; menos coste en `glob` y `redactar`
- `protecciones.no_tocar_archivos` de `sdd.config.yaml` ahora se aplica en el ciclo, y `core/glob.js` no lanza con patrones mal formados
- Se avisa de las copias de trabajo que no se pueden borrar y se barren al arrancar; más patrones de secretos redactados (`PASS=`, `pwd=`, valores entre comillas)

### Corregido

Saneamiento previo (`2026-10-03-saneamiento`):

- `forge status | step | validate | reset` fallaban con "dist/core/ no encontrado": `cli/runner.js` carga ahora el núcleo desde `core/`
- `forge init` no copiaba `claude-hooks/shared/config.js` ni los wrappers `.sh`; los hooks instalados fallaban al importar
- `agent-memory.js` nunca cargaba `model-registry.js` (variable mal escrita y ruta sin `file://` en Windows)
- `safeFiles` aceptaba rutas de carpetas vecinas con el mismo prefijo (`/proy-malo` frente a `/proy`)
- El orquestador y el circuit breaker usaban `process.cwd()` en lugar del `--cwd` indicado
- `utils/adr-parser.js` no arrancaba: usaba `require` en un paquete ESM, dependía de `glob` sin declararlo y un comentario cerraba el bloque antes de tiempo
- `utils/episodic-memory.js` calculaba el directorio de salida partiendo por `/`, lo que fallaba en Windows
- `package.json` listaba `dist/` en `files[]` aunque no existe
- `forge run` y `forge resume` leen las tareas de la spec activa en el formato que genera `/sdd.tareas` (`core/tareas.js`)

### Cambios de comportamiento en el modo clásico

Activar o no el ciclo no cambia nada, pero el saneamiento sí cambió el modo clásico respecto a 4.2.0 (lista completa en `docs/ciclo-verificado.md`): lee también las tareas de la spec activa; un flag sin valor ya no se come al siguiente; los errores salen con mensaje y código 1, no con traza; un `motor.modo` inválido en `sdd.config.yaml` hace fallar también el modo clásico; los agentes leen la configuración del proyecto indicado con `--cwd`; la etapa se entiende también si la escribieron los comandos `/sdd.*`; y `forge run` clásico se niega a ejecutar sobre una sesión del ciclo sin terminar.

### Añadido

- `.sdd/` del propio repositorio: constitución, specs, plan, tareas, análisis, verificación, revisión de seguridad y ADR-01 a ADR-11

### Tests

- 1443 de 1450 (7 saltados) pasando / 0 fallos en Windows sin Docker; con `FORGE_TEST_DOCKER=1` y el cliente oficial de MCP, 1466 de 1469 (3 saltados) pasando / 0 fallos, incluidas las correcciones de la revisión independiente (antes de empezar: 975 de 1014). Las cifras de Node 18/20/22 de abajo son anteriores a las últimas correcciones
- Node 18: 1266 de 1274 pasan, 8 saltados (los que necesitan Docker); Node 20 y 22 también, con LangGraph instalado
- 38 tests escribían en `/tmp` fijo; ahora usan el directorio temporal del sistema

---

## [4.2.0] — 2026-06-27

### Añadido
- Motor LLM agnóstico (`core/llm-providers/`): Anthropic, OpenAI (+ Azure/GitHub Models/Cursor), Ollama, Stub — auto-detectado por variable de entorno o configuración
- Hooks multi-lenguaje: `pre-tool-guard.sh`, `agent-memory.sh`, `post-write-conventions.sh` — permiten usar FORGE en proyectos Python, Go, Rust, PHP sin `"type":"module"`
- Guard `spec → plan` requiere aprobación humana explícita (`spec_aprobado: true`)
- Comando `forge aprobar spec` — escribe `spec_aprobado: true` en estado; idempotente
- SSE en tiempo real en dashboard (`/events`): emite estado, consumo y eventlog; fallback polling si EventSource no disponible
- Endpoint `GET /eventlog` — últimas 50 entradas de `events.jsonl`
- Memoria compartida entre agentes: `.sdd/memoria/compartida/decisiones-clave.md`
- `forge doctor` con diagnóstico real del LLM: ping, latencia, validación JSON, modelo, SQLite
- `forge run` y `forge resume` expuestos en CLI principal (delegaban a `engine-cli.js` sin exportar)
- Fix bug silencioso: `await` faltante en `_runTests()` del orchestrator

### Tests
- 998 pasando / 0 fallos
- 16 tests nuevos: orchestrator-runner (3), state-machine-aprobacion (9), cli-run (4)
- 24 tests E2E: `tests/e2e/pipeline-flow.test.js` — pipeline completo sin LLM

---

## [4.0.0] — 2026-06-22

### Añadido
- Motor ejecutable completo en `core/` — JS puro con JSDoc, sin compilación TypeScript
- State machine formal (`core/state-machine.js`) con 8 transiciones y guards
- Orchestrator con topological sort de tareas y retry automático (`core/orchestrator.js`)
- Circuit breaker por agente: sandbox / local / confirmado (`core/execution-context.js`)
- Event log append-only (`core/event-log.js`) — registro de todos los eventos del pipeline
- Session budget con precios reales por modelo (`core/session-budget.js`)
- Quality gate automático: tests → lint → criterios de aceptación (`core/quality-gate.js`)
- Stack detector para 18 lenguajes y frameworks (`core/stack-detector.js`)
- Runners para Node.js, Python, Go, Rust (`core/runners/`)
- Decision store SQLite + TF-IDF con búsqueda semántica (`core/decisions/`)
- IR-to-spec mapper: convierte IR + ProductDesign → spec (`core/ir-to-spec-mapper.js`)
- Adaptadores: ClaudeCodeAdapter, SpecKitAdapter (`core/adapters/`)
- Dashboard UI con servidor Node (`ui/server.js`) en localhost:3001
- Agente `architecture-designer` (14 agentes totales)
- Tests E2E del AST indexer: 18 tests, `limpiarTypeScript()` exportada

### Migración
- `core/` migrado de TypeScript a JS puro con JSDoc — no se necesita `npm run build` ni `dist/`

---

## [3.x] — 2026-06 (histórico resumido)

- Pipeline SDD completo: 39 comandos (`commands/`), 30+ skills (`skills/`)
- 13 agentes especializados con enforcement a nivel hook
- `pre-tool-guard.js`: 9 categorías de bloqueo, detección de secrets, ADR violations
- `agent-memory.js`: memoria persistente con SQLite (Node ≥22.5) o Markdown
- Context manager con presupuesto USD (`FORGE_BUDGET_WARN_USD`, `FORGE_BUDGET_BLOCK_USD`)
- Export/import de artefactos portables (formatos: speckit, openspec)
- `forge decisions` con búsqueda semántica TF-IDF
- Dashboard de observabilidad (`consumo.jsonl`, `mutaciones.jsonl`, `agent-tool-audit.jsonl`)
- Presets: lean, startup, enterprise
- Templates: api-rest, cli-tool, saas-mvp
- Integración MCP: Vercel, GitHub (beta)
- Modo guiado y modo experto
