# Referencia de la CLI

> Tipo: Referencia
> Última revisión: 2026-11-10 contra el commit 7683f83
> `init`, `update`, `doctor`, `dispatch`, `probar-modelo`, `run` y `ruta-paquete` se revisaron el 2026-12-02 (spec `2026-12-02-salidas-y-textos-instalados-honestos`).

> **Estado (2026-12-06): vigente; revisado contra `cli/index.js` y `cli/comandos/`.** Cada orden del despacho de `cli/index.js` tiene su apartado, y todos los apartados corresponden a una orden que existe (además lo vigilan `tests/referencia-cli.test.js` y `tests/coherencia-docs-codigo.test.js`). El 2026-12-06 se contrastaron con el código las opciones de `init`, `desinstalar`, `doctor`, `ui`, `logs`, `api`, `mcp` (`core/mcp/argumentos.js`), `probar-modelo`, `mantenimiento`, `decisions`, `integraciones`, `verificar` (`cli/verificar.js`) y las de `run` y `resume` que nombra `core/engine-cli.js`; se corrigieron el mensaje de orden desconocida y la opción `--exigir-informes` de `verificar`, que faltaba. **No verificado en esta pasada:** los códigos de salida de cada orden uno por uno, la tabla de variables de entorno, y los detalles de `step`, `dora`, `comprobar-sitio`, `export`, `import`, `dispatch` y `guardian`; para ellos vale la revisión anterior de cada apartado. Si difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda ese.

Referencia de la línea de comandos de Fragua. La fuente de verdad es el despacho de `cli/index.js` y el código de cada comando (`cli/comandos/*.js`, `cli/*.js`, `core/engine-cli.js`); lo que imprime `fragua help` es un resumen y no lista todos los subcomandos. Estado del proyecto (beta pública experimental, `5.0.0-beta.3`): [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## Órdenes y nombres

El paquete (`package.json`, `bin`) instala una sola orden, `fragua`, que arranca `cli/index.js`. Las órdenes `forge` y `sdd-es` se retiraron en la 5.0.0 (spec `2026-12-06-solo-la-orden-fragua`): quien las use en guiones debe cambiarlas por `fragua`. La instrucción `/forge` dentro de la herramienta de código no cambia.

**Instalación:** la 5.0.0-beta.1 está en npm desde el 2026-12-07; la beta.3 no está publicada (ver [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Lo que esta referencia describe puede ser posterior a lo publicado, así que sus órdenes suponen `fragua` instalado desde el repositorio (`npm install -g .` dentro del clon) o, sin instalar, `node <ruta-al-clon>/cli/index.js <orden>`. Por eso no se usa `npx`.

```text
fragua <subcomando> [opciones]
```

## Convenciones

- Los subcomandos se despachan con un `switch` en `cli/index.js`. Cada uno tiene su propio analizador de argumentos: **no todos aceptan `--opcion=valor` y `--opcion valor`**. Se indica en cada caso.
- Sin argumentos, `fragua` dice en qué paso está el proyecto y **un** siguiente paso. `help`, `ayuda`, `--help` y `-h` muestran la ayuda corta (25 líneas como mucho, según la ruta del proyecto); con `--todo`, la completa. Todas salen con 0.
- Un subcomando desconocido imprime `Comando desconocido: '<x>'. Usa 'fragua --help'.` y sale con 1.
- Los subcomandos marcados «no está en la ayuda» existen en el despacho de `cli/index.js` pero la ayuda completa (`fragua ayuda --todo`) no los lista.

## Códigos de salida

No hay una tabla única: cada subcomando fija los suyos. Los de `run`, `resume` y `verificar` comparten estos valores (`SALIDA` en `core/engine-cli.js`; `CODIGOS` en `core/verificar/resultado.js`):

| Código | Significado |
|---|---|
| 0 | completado / pasa |
| 1 | fallo (también uso incorrecto en la mayoría de subcomandos) |
| 2 | uso incorrecto o no ejecutado, en `integraciones`, `mantenimiento`, `probar-modelo`, `mapear-ir` y `comprobar-sitio` (ver cada uno). En `guardian` el 2 es otra cosa: bloquea |
| 3 | revisión humana pendiente (`run`, `resume`) |
| 4 | aislamiento no disponible (Docker ausente, parado o sin el mecanismo `sandbox.runtime` pedido) (`run`, `resume`, `verificar`) |
| 5 | sin ejecutor para el lenguaje del proyecto: no se ejecutó nada. En `run` y `resume` está reservado desde que se retiró el motor clásico. En `verificar`, veredicto `no_verificable` («NO VERIFICABLE»): no hay un lenguaje que se pueda verificar en aislamiento (hoy JavaScript/TypeScript, Python y Go); el motivo dice qué se detectó y qué manifiesto añadir, y no es «tus pruebas fallan» (`verificar`) |
| 6 | falta la clave del proveedor de modelos elegido; no se llamó a ningún modelo (`run`, `resume`). Para probar sin modelo real: `--proveedor stub` o `FRAGUA_LLM_PROVIDER=stub` en tu entorno |
| 7 | configuración del modo de riesgo no válida, incluida la persona escrita en el repositorio, o se pidió algo retirado (motor clásico o `--parallel-threshold`) (`run`, `resume`; `CODIGOS_SALIDA_MODO` en `core/modos/tabla.js`) |
| 8 | riesgo no declarado: hay señales que exigen declarar el modo (`run`, `resume`) |
| 9 | bajada de modo sin aprobar con `fragua aprobar modo` (`run`, `resume`) |
| 10 | el modo exige un nivel de modelo para `qa` mayor que `motor.nivel_maximo` (`run`, `resume`) |
| 11 | con `motor.implementador: turnos`, el proveedor no admite herramientas (`run`, `resume`). Código aún fuera de la tabla `SALIDA`: pendiente de decisión del dueño sobre el CA-006-02 de ADR-21; `/sdd.implementar` lo trata hoy como fallo |
| 12 | ningún proveedor de modelos configurado (ni elegido ni deducible de las credenciales), o elegida la suscripción sin tu permiso en este equipo (`run`, `resume`) |
| 15 | el proveedor elegido necesita un paquete opcional que no está instalado; el mensaje dice cómo instalarlo; no se llamó a ningún modelo ni se creó estado (`run`, `resume`). Hasta el 2026-12-03 este caso salía con 12 (spec `2026-12-06-codigo-propio-sin-el-paquete-del-proveedor`, borrador). 13 y 14 se dejan libres porque Node los usa para sus propios fallos |
| 16 | otra verificación del mismo proyecto está en curso: no se ejecutó nada; espera y repite (`verificar`, veredicto `ocupado`) |
| 17 | lo firmado cambió (especificación, plan, diseño, tareas, configuración, proveedor, tope o aislamiento): no se construyó nada ni se llamó a ningún modelo; el mensaje dice qué cambió y la orden para volver a firmar (`run`, `resume`) |

Desde la spec `runner-falla-cerrado`, el 5 de `run` y `resume` es «sin runner». No se confunde con el código 5 que devuelve `pytest` cuando no encuentra ninguna prueba: el ciclo verificado lo interpreta como «sin pruebas» (`core/ciclo/router.js`, `core/verificar/index.js`) y no se propaga como código del proceso.

Salvo lo indicado, un subcomando que termina sin error sale con 0, incluso si lo que diagnostica es un problema (`doctor` sin `--estricto`). `config validate` sale con 1 si encuentra errores.

## Variables de entorno

### Prefijos `FRAGUA_` y `FORGE_`

Las variables propias del proyecto se leen con dos prefijos: `FRAGUA_<NOMBRE>` (actual) y `FORGE_<NOMBRE>` (antiguo) (`guardian/shared/entorno.js`, reexportado por `core/entorno.js`). Reglas:

- Si solo una está definida, se usa esa.
- Si las dos están definidas con el mismo valor, se usa ese valor.
- Si las dos están definidas con valores distintos, **no se elige ninguna**: las variables de política (listas, interruptores, límites) toman el valor más restrictivo, y las demás lanzan un error que nombra las dos.
- Una variable definida pero vacía cuenta como definida.
- Solo se leen del entorno del usuario, nunca de un archivo del proyecto.

La tabla usa el sufijo; antepón `FRAGUA_` (o `FORGE_`).

### Variables con prefijo

| Sufijo | Lo lee | Efecto |
|---|---|---|
| `BUDGET_USD` | `core/ciclo/config.js`, `core/session-budget.js` | Tope de gasto en USD del ciclo verificado. Manda sobre `presupuesto.tope_usd` del proyecto. El archivo del proyecto solo puede **bajar** el tope; subirlo por encima de 2,00 USD se hace con esta variable en tu entorno o, al reanudar, con `--presupuesto-extra` |
| `BUDGET_CALLS`, `BUDGET_TOKENS` | `core/libro-costos.js` | Tope de la suscripción (experimental): 60 llamadas y 600 000 tokens por proyecto y día, con la caché incluida. La variable solo lo **baja**; subirlo: `fragua config set suscripcion.llamadas_dia` / `suscripcion.tokens_dia` en tu terminal, con código |
| `CLAUDE_BIN`, `CODEX_BIN` | `core/llm-providers/suscripcion-provider.js` | Ruta del programa de la herramienta cuando no está en el `PATH` |
| `BUDGET_WARN_USD`, `BUDGET_BLOCK_USD` | `guardian/context-manager.js` | Umbrales del hook de contexto (aviso a 0,50 y bloqueo de agentes opus a 1,00 por defecto) |
| `TOOL_MAX_BYTES`, `LEDGER_MAX_BYTES` | `guardian/context-manager.js` | Tamaño máximo de un resultado de herramienta antes de truncarlo (50 000) y del libro de consumo antes de rotarlo (5 000 000) |
| `LLM_PROVIDER` | `core/llm-providers/index.js` | Proveedor de modelos; manda sobre `llm.provider` del proyecto. Valores reconocidos en el código: `anthropic`/`claude`, `openai`/`gpt`/`codex`/`azure`/`github-models`/`cursor`, `ollama`/`local`/`deepseek`/`llama`, `gemini`/`google`, `stub`/`test`, o una URL `http...` (se trata como servidor Ollama); uno desconocido es un error que detiene la orden (`ErrorProveedorDesconocido`) |
| `EDITAR_GUARDIAN` | `guardian/pre-tool-guard.js` | Con valor `1`, permite editar los archivos del guardián y lo que él protege; la fija una persona, nunca un agente. Si los dos prefijos discrepan, no permite |
| `LLM_HOSTS` | `core/llm-providers/index.js` | Hosts adicionales a los que el usuario permite dirigir llamadas al modelo (lista separada por comas); sin esto, un `llm.base_url` remoto del proyecto se ignora |
| `MOTOR_GRAFO` | `core/ciclo/config.js` | Sustituye a `motor.grafo` |
| `NIVEL_MAXIMO` | `core/ciclo/config.js` | Sustituye a `motor.nivel_maximo` |
| `OTEL` | `core/telemetria/config.js` | Con `1` (o `si`, `true`), envía la traza de `run` y `resume` a tu colector; sin ella no se envía nada (ver [ciclo-verificado.md](ciclo-verificado.md#trazas-opentelemetry-opcional)) |
| `IMPLEMENTADOR` | `core/ciclo/config.js` | Sustituye a `motor.implementador` (`bloque` o `turnos`) |
| `PERFIL_<ROL>_<CAMPO>` | `core/ciclo/perfiles.js` | Perfil de agente por rol (`PLANNER`, `QA`, `CODER`) desde el entorno del usuario. Campos: ver [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) |
| `SANDBOX_CPUS`, `SANDBOX_MEMORIA`, `SANDBOX_PIDS`, `SANDBOX_TIMEOUT_S`, `SANDBOX_SALIDA_MAX_BYTES` | `core/ciclo/config.js` | Recursos del contenedor. Mandan sobre `sandbox.*` y no tienen techo; el proyecto sí lo tiene |
| `PRECIOS_CERO` | `core/ciclo/config.js` | Identificadores de modelo (separados por comas) cuyo precio 0 acepta aunque lo declare el proyecto |
| `RUNTIMES_PERMITIDOS` | `core/sandbox/politica.js` | Mecanismos de aislamiento (`sandbox.runtime`) que el usuario autoriza además de `runc` y el de Docker por defecto |
| `PUERTAS_TIMEOUT_S`, `PUERTAS_TIMEOUT_TOTAL_S`, `PUERTAS_SALIDA_MAX_BYTES` | `core/puertas/config.js` | Topes de las puertas de calidad (ver [puertas-de-calidad.md](puertas-de-calidad.md)); el proyecto solo puede bajarlos |
| `DOCKER_TIMEOUT_S` | `core/sandbox/docker-cli.js` | Espera de cada consulta a Docker (por defecto 15 s) |
| `DESTINOS_PERMITIDOS` | `core/ciclo/politica-destinos.js` | Destinos de red que el código escrito por el agente puede usar sin revisión (dominios exactos o `*.dominio`) |
| `MCP_PERFIL` | `core/mcp/perfiles.js` | Perfil del servidor MCP si no se pasa `--perfil` (`completo` o `verificacion`) |
| `MCP_CICLO` | `core/mcp/limites.js` | Interruptor del servidor MCP: `normal`/`activo` (o vacío) lo dejan funcionar; `apagado` o cualquier otro valor lo apaga |
| `MCP_TIMEOUT_S`, `MCP_SALIDA_MAX_BYTES`, `MCP_POR_HORA`, `MCP_POR_DIA` | `core/mcp/limites.js` | Límites del servidor MCP. Por defecto 300 s, 16 384 bytes, 20 por hora y 200 por día; con techo (1800, 65 536, 1000, 10 000) |
| `API_TOKEN` | `cli/index.js` (`api`) | Fija el token de `fragua api` en lugar de generar uno aleatorio (mínimo 16 caracteres, sin espacios; ver [api-http.md](api-http.md)) |
| `API_PRESUPUESTO_EXTRA_MAX`, `API_PRESUPUESTO_EXTRA_TOTAL` | `core/api/servidor.js` | Techos del presupuesto extra por llamada (5 USD) y acumulado (20 USD) en `fragua api` |
| `UI_PORT` | `ui/server.js` | Puerto del dashboard cuando se arranca con `node ui/server.js` |
| `HOME` | `core/estado-usuario.js` | Raíz del estado del usuario (clave local, cola de integraciones). Con ella, el estado va a `<HOME>/integraciones`. Sin ella: `integraciones` dentro de `%LOCALAPPDATA%\fragua` en Windows o de `~/.fragua`; si solo existe la carpeta antigua (`forge`), se sigue usando |
| `INTEGRACIONES` | `core/integraciones/auditoria.js` | `apagado` apaga las integraciones externas |
| `INTEGRACIONES_HOSTS`, `INTEGRACIONES_ESCRITURA`, `INTEGRACIONES_DESTINOS` | `core/integraciones/` | Política del usuario para integraciones (hosts permitidos, proveedores en los que se puede escribir, destinos). Ver [INTEGRACIONES.md](INTEGRACIONES.md) |
| `<NOMBRE_DEL_TOKEN>` | `core/integraciones/config.js` | El nombre lo declara el proyecto en `integraciones.<proveedor>_token_env` (debe empezar por `FORGE_` o `FRAGUA_`); no puede coincidir con una variable reservada |

Los siguientes sufijos son de pruebas: `STUB_GUION` (guion del proveedor `stub`), `TEST_INTEGRACIONES`, `TEST_DOCKER` (activa las pruebas con Docker real), `PRUEBAS_REGISTRO` (copia del informe de la suite a un archivo), `PRUEBAS_CONCURRENCIA` y `PRUEBAS_TOPE_ARCHIVO_S` (archivos a la vez y tope por archivo en `scripts/pruebas.mjs`; ver [CONTRIBUTING.md](../CONTRIBUTING.md)).

### Orden de credenciales

Si nadie fija el proveedor (ni `FRAGUA_LLM_PROVIDER`/`FORGE_LLM_PROVIDER` ni `llm.provider` en `.sdd/sdd.config.yaml`), el motor lo deduce de las credenciales del entorno, en este orden: `ANTHROPIC_API_KEY` (o `CLAUDE_API_KEY`), `OPENAI_API_KEY`, `OLLAMA_BASE_URL`, `GEMINI_API_KEY` (`ORDEN_DE_CREDENCIALES` en `core/llm-providers/index.js`). Quien tiene una sola credencial no nota nada. Con **varias** y sin proveedor fijado, gana la primera de la lista y Fragua lo avisa por stderr (una vez por proceso) diciendo cuál eligió y cómo fijarlo; `fragua doctor` muestra el orden y el mismo aviso. Para elegir otra, fija `FRAGUA_LLM_PROVIDER=<proveedor>` o `llm.provider`. Sin ninguna credencial el motor se detiene: no supone un proveedor (spec `2026-12-03-hooks-y-guardian-neutrales`, D10).

### Variables sin prefijo doble

| Variable | Lo lee | Efecto |
|---|---|---|
| `ANTHROPIC_API_KEY`, `CLAUDE_API_KEY` | `core/engine-cli.js`, `core/llm-providers/index.js`, `cli/comandos/doctor.js` | Clave de Anthropic. Si ese es el proveedor elegido y falta `ANTHROPIC_API_KEY`, `run` y `resume` salen con 6 sin llamar a ningún modelo |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL` | `core/llm-providers/` | Clave y servidor del proveedor OpenAI o compatible |
| `OLLAMA_BASE_URL` | `core/llm-providers/` | Servidor de Ollama |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_PROTOCOL`, `OTEL_EXPORTER_OTLP_TIMEOUT` (y sus formas `_TRACES_`), `OTEL_SERVICE_NAME`, `OTEL_SDK_DISABLED` | `core/telemetria/config.js` | Variables estándar de OpenTelemetry; solo cuentan si activaste `FRAGUA_OTEL` |
| `OLLAMA_HOST` | `core/recuperacion/embeddings.js` | Servidor de Ollama para `motor.embeddings: ollama` (por defecto `http://127.0.0.1:11434`) |
| `GEMINI_API_KEY` | `core/llm-providers/` | Clave de Gemini (va la última en el orden de credenciales). `GOOGLE_API_KEY` no cuenta: es la variable genérica de Google y no elige Gemini sola |
| `CLAUDE_AGENT_NAME`, `CLAUDE_SESSION_ID` | hooks, `doctor`, `decisions add` | Las pone Claude Code; sirven para detectar que se ejecuta dentro de él y para atribuir una decisión a un agente |

## Subcomandos

Un encabezado de tercer nivel por subcomando (o grupo de alias). Una prueba comprueba que coinciden con los `case` de `cli/index.js` (`tests/referencia-cli.test.js`).

### `init`

Instala Fragua en el proyecto actual para una o varias herramientas de código o, con `--global`, en sus carpetas personales.

```text
fragua init [--global] [--ruta guiado|tecnico] [--ui]
            [--template api-rest|cli-tool|saas-mvp] [--guided]
            [--modo personal|mvp|producto|plataforma]
            [--integracion <clave[,clave]>] [--carpeta-skills <ruta>]
            [--con-hooks | --sin-hooks] [--con-mcp]
```

| Opción | Efecto |
|---|---|
| `--global`, `-g` | Instala en las carpetas personales que declara el perfil de cada herramienta, en vez del proyecto: `claude`, `codex`, `gemini` y `antigravity`. Las demás salen con error y el motivo. En global no se escribe `AGENTS.md`, el guardián solo se registra para `claude` y la declaración MCP no se escribe (se imprime el fragmento) |
| `--ruta <guiado\|tecnico>` | La ruta del proyecto (se guarda en `.sdd/sdd.config.yaml`). `guiado`, la de por defecto: el camino principal y el diseño (`/sdd.diseñar`, sus skills y sus roles). `tecnico`: todo. Cambia palabras, ayuda y piezas instaladas, ninguna comprobación. `update` también la admite y no borra nada. Un valor no válido sale con 7 sin escribir |
| `--preset <nombre>` | Alias antiguo que sigue funcionando y no sale en la ayuda (el nombre nuevo del nivel de exigencia es `--modo`: `lean` es `personal`, `startup` es `mvp`, `enterprise` es `producto`). Aplica `presets/<nombre>.yaml` a `.sdd/sdd.config.yaml` (conserva los bloques `rutas`, `protecciones`, `figma`, `mapeos`, `memoria`, `compresion` y `control_versiones`). Un nombre desconocido, o la opción sin valor, sale con 7 antes de escribir nada. `startup` y `enterprise` nacen sin la puerta de seguridad que su modo exige (`puertas.seguridad`) y piden contenedor: el cierre lo dice, y la especificación de una plantilla instalada a la vez queda con `pruebas_en: docker` |
| `--modo <riesgo>` | Escribe `modo.riesgo` en `.sdd/sdd.config.yaml`. Solo sube: por debajo de lo declarado, de lo registrado o del preset pedido sale con 9; por debajo de lo que exigen las señales del proyecto ([DETECTORES-DE-RIESGO.md](DETECTORES-DE-RIESGO.md)), con 8; un valor no válido o `prototipo` (aún no se ofrece), con 7. En ninguno de esos casos se escribe nada. `producto` y `plataforma` se aceptan y avisan «modo no soportado: puertas parciales» |
| `--persona <x>` | Alias antiguo que no sale en la ayuda: `guiado` e `individual` equivalen a `--ruta guiado`; `experto` y `equipo` (sin funciones de equipo todavía), a `--ruta tecnico`. Además guarda tu persona en el estado de tu usuario (nunca en el repositorio). Nunca cambia las exigencias |
| `--template <nombre>` | Aplica `presets/templates/<nombre>/` (IR, spec y configuración de partida). Su configuración se aplica encima de la del perfil elegido, o de la que el proyecto ya tuviera: lo que la plantilla no nombra se conserva. Sin `.sdd/estado.json` previo, su especificación queda registrada como activa, en borrador y sin aprobar (la apruebas tú con `fragua aprobar spec`); con un estado previo no se registra y el cierre lo dice. Uno de `api-rest`, `cli-tool`, `saas-mvp`; otro valor, o la opción sin él, sale con 7 antes de escribir nada |
| `--ui` | No copia nada (se admite para no romper órdenes antiguas): el panel viene con el paquete y se abre con `fragua ui` |
| `--guided` | Asistente interactivo, una respuesta por línea (teclado o tubería): seis preguntas de riesgo y una sobre si programas, modo recomendado y confirmación (nunca ofrece uno menor). La ruta sale de si programas: no se pregunta dos veces. Sin respuesta completa sale con 1 y no escribe nada; tres respuestas no válidas, igual. Escribe `modo:`, `.sdd/selector-modo.json` y la persona en el estado de tu usuario. Probado con tubería; en una consola de teclado real, no verificado |
| `--integracion <clave[,clave]>` | Herramientas de destino, una o varias separadas por comas: `claude`, `codex`, `gemini`, `antigravity`, `copilot`, `cursor`, `windsurf`, `opencode`, `kiro`, `zed`, `goose`, `agents` (carpeta común) y `generica`. La instalación acumula con lo ya instalado. Sin la opción: lo guardado en el proyecto; si no, las herramientas cuyas carpetas ya existan; sin ninguna señal, `claude` |
| `--perfil <nombre>` | Alias antiguo que no sale en la ayuda. Qué comandos se copian: `esencial` (el camino principal, más el diseño en la ruta guiada) o `completo` (todos). Ver [configuration.md](configuration.md#perfil-de-instalación-y-preset-lean-por-defecto) |
| `--carpeta-skills <ruta>` | Solo con `--integracion generica`: carpeta de destino de las skills |
| `--con-hooks` | Registra el guardián (y, donde la herramienta tiene un evento posterior, memoria, contexto y convenciones) en sus hooks: `codex`, `gemini`, `antigravity`, `copilot`, `cursor`, `windsurf` y `opencode`. En `claude`, `codex`, `antigravity` y `opencode` se registra sin pedirlo al instalar en el proyecto. Un archivo de hooks que ya existe se fusiona sin quitar nada; si no se puede interpretar, se deja intacto y se dice. `update` lo recuerda |
| `--con-mcp` | En `claude`, `codex`, `antigravity` y `opencode` es lo que pasa por defecto en el proyecto. Declara el servidor MCP de Fragua en la herramienta cuyo formato está confirmado (`claude`, `codex`, `gemini`, `antigravity`, `kiro`), fusionando sin pisar y sin escribir secretos; para las demás imprime el fragmento. Si lo que se ejecuta es el paquete instalado solo en el proyecto (`node_modules/fragua`), declara `node node_modules/fragua/cli/index.js` (ruta relativa; que cada herramienta lance el servidor desde la raíz del proyecto no está verificado); si no, la orden `fragua`. `update` lo recuerda. La aprobación en la herramienta la hace una persona |
| `--sin-hooks` | En `init`, no registra el guardián ni, en las cuatro herramientas que lo hacen por defecto, el servidor MCP. En `update`, desactiva lo anterior (no borra el archivo ya escrito) |

Acepta `--opcion valor` y `--opcion=valor`. Una opción o un argumento que `init` no conoce (por ejemplo, `--presset`) sale con 7 nombrándolo, antes de escribir nada. Una clave de integración, perfil o carpeta inválidos paran la ejecución antes de escribir nada. Si algo no se pudo escribir, sale con 1 y dice qué faltó. A `.sdd/docs/` se copia solo la documentación de usuario (lista en `core/instalacion/documentos-usuario.js`), con sus enlaces resueltos dentro de la copia. Qué está probado en cada herramienta real: [ANFITRIONES.md](ANFITRIONES.md).

```bash
fragua init --ruta tecnico
```

### `update`

Vuelve a copiar el núcleo (comandos, agentes, skills, hooks) sin tocar `.sdd/`. En `settings.json` de Claude Code, `update` (igual que `init`) solo cambia el registro del guardián que escribió una versión anterior: lo pasa a la forma sin intérprete de órdenes después de guardar una copia (`settings.json.copia-previa`); si no puede guardarla, no cambia nada y lo dice. Tus permisos, tus ganchos y las órdenes que hayas modificado quedan igual (ADR-67, en propuesta).

```text
fragua update [--global] [--integracion <clave[,clave]>] [--ruta guiado|tecnico] [--carpeta-skills <ruta>]
              [--con-hooks | --sin-hooks] [--con-mcp]
```

Nunca borra comandos ya instalados; si quedan restos de lo que Fragua dejó de instalar ([MIGRACION-5.0.md](MIGRACION-5.0.md), sección 8), los lista para que decidas (con `--global`, los de tus carpetas personales). Si ni la línea de comandos ni la configuración fijan un perfil y la instalación existente ya tiene comandos fuera del perfil esencial, se actualizan todos. Sale con 1 si no existe la carpeta de destino.

```bash
fragua update --ruta tecnico
```

`update` no cambia el modo ni la persona: con `--modo` o `--persona` sale con 1 y dice la orden de `init`.

### `desinstalar`

`fragua desinstalar [--confirmar]` quita Fragua de **este** proyecto en dos pasos. Sin `--confirmar` solo enseña qué borraría, qué editaría y qué dejaría, y no cambia nada. Con `--confirmar` borra solo lo que Fragua escribió y reconoce como suyo: instala Fragua en una carpeta temporal con las mismas herramientas y compara; un archivo igual a esa referencia es de Fragua, uno distinto es tuyo (o de otra versión) y se deja. En los archivos de configuración compartidos (hooks, servidores MCP) quita solo la entrada que coincide con la referencia. **Nunca toca `.sdd/`** (especificaciones, memoria, decisiones, configuración), tu configuración personal ni los permisos de ninguna herramienta. La única opción es `--confirmar`; otra sale con 1 sin cambiar nada. También sale con 1 si no puede reconocer lo de Fragua (no borra nada) o si algún archivo no se pudo quitar; con 0 si no queda nada que quitar. **Límites:** lo instalado con `--global` no se toca; los archivos de una versión anterior se dejan y se listan (conviene `fragua update` antes); no quita una sola herramienta de varias; tarda unos 15 s, porque instala la referencia tres veces en una carpeta temporal. La orden está en `cli/comandos/desinstalar.js` y `core/instalacion/desinstalar.js`; la especificación `2026-12-06-quitar-fragua-del-proyecto` sigue en borrador y sin aprobar, y esta orden no se ha probado en una herramienta real.

```bash
fragua desinstalar
fragua desinstalar --confirmar
```

### `permitir`

Permiso estrecho para que el asistente suba una rama de trabajo sin preguntar (ADR-94). Lo concedes tú en un terminal real tecleando un código; no vale en integración continua. Sin argumentos enseña el permiso que hay; `--quitar` lo retira. Dura 24 horas (`--dias`, 30 como máximo). Sale con 1 si no concede. Lo que cubre y lo que no, en [hooks.md](hooks.md).

```text
fragua permitir [subir --rama "agente/*" [--dias N] | --quitar]
```

```bash
fragua permitir subir --rama "agente/*" --dias 7
```

### `medidas`

Desde los registros locales del proyecto: tiempo hasta la primera evidencia, recuperación tras una pausa, criterios con prueba y posibles falsos éxitos. Solo lee y no envía nada. Con un `.sdd/estado.json` ilegible lo dice y sale con 1, también con `--json`.

```bash
fragua medidas --json
```

### `doctor`

Diagnostica la instalación: integridad del plugin, instalación en el proyecto, `sdd.config.yaml`, integración y perfil instalados, hooks del archivo de configuración de la herramienta, su archivo de instrucciones (`CLAUDE.md` en Claude Code), `estado.json`, MCP, dashboard, aislamiento del ciclo verificado, integraciones externas y proveedor de modelos. Con `.sdd/`, comprueba que la orden `fragua` se encuentra y, si algo instalado la llama y no está, lo cuenta como problema y dice cómo resolverlo sin instalar nada global. Con `.sdd/`, dice el modo de riesgo y tu persona y, si el proyecto declara un modo o se pide con `--siguiente-modo`, lista para el modo siguiente cada puerta como `[existe]` o `[falta]` (informativo: no cuenta como problema). Lista también los restos retirados que sigan en el proyecto (no cuentan como problema ni se borran). Del guardián de Claude Code dice si el registro instalado es el anterior, ejecuta el actual y dice qué versión de Claude Code hace falta (la pregunta con `claude --version` solo si esa orden está en el `PATH` fuera del proyecto). La falta de Docker cuenta como problema solo si el proyecto, su modo de riesgo o la especificación activa piden pruebas aisladas. Termina con un apartado «Siguiente paso».

```text
fragua doctor [--integraciones-red] [--estricto] [--siguiente-modo] [--sin-ping] [--cwd <carpeta>]
```

`--estricto` hace que `doctor` salga con 1 si encuentra problemas (por defecto sale con 0 aunque diagnostique alguno). La falta de proveedor de modelos se avisa siempre, pero solo cuenta como problema con `--estricto` o si el motor ya ejecutó tareas en el proyecto (existe `.sdd/motor/`). `--integraciones-red` (no está en la ayuda) añade la comprobación de red de las integraciones. El proveedor activo es el fijado (`FRAGUA_LLM_PROVIDER` o `llm.provider`) y, si no, el que sugieren las credenciales, en el [orden declarado](#orden-de-credenciales); sin ninguna no se supone ninguno. El «Siguiente paso» y las órdenes de los servicios MCP opcionales se escriben como las invoca cada herramienta instalada. Con la clave de ese proveedor definida hace una llamada mínima (`max_tokens` 32) al modelo para comprobar la conexión (`cli/comandos/doctor.js`, apartado «Ping al LLM»): es una llamada real que puede cobrarse, se anuncia antes, se anota en `.sdd/motor/diagnostico/gasto.jsonl` con el tope del proyecto y no se hace con `--sin-ping`. Una opción que `doctor` no conoce sale con 1. Valida cada `modelo:` de `sdd.config.yaml` (un nivel, un alias o un modelo de la tabla de precios de cualquier proveedor; `embeddings_modelo` no cuenta). Si la instalación registró hooks para otra herramienta, comprueba el archivo de hooks, la copia de `.fragua/guardian/`, que `node` esté en el `PATH` y que la orden registrada responda desde la raíz y desde una subcarpeta (con una orden antigua, que `fragua` esté en el `PATH`); y fuera de Claude Code avisa de que las guardias de agentes de solo lectura no corren. Sin `--estricto` informa de los problemas en pantalla pero **no fija un código de salida distinto de 0** por ellos.

```bash
fragua doctor
```

### `esquema`

Muestra los esquemas del contrato público (solo lectura). No está en la ayuda.

```text
fragua esquema [nombre]
```

Sin nombre lista los esquemas y su `$id`; con nombre imprime el esquema JSON. Lee `docs/contrato/` del paquete. Sale con 1 si el nombre no existe o se pasa más de un argumento.

```bash
fragua esquema veredicto
```

### `config`

Lee y modifica `.sdd/sdd.config.yaml` con un analizador por líneas (sin librería YAML).

```text
fragua config show [sección]
fragua config get <clave>
fragua config set <clave> <valor>
fragua config validate
```

- `ruta` (`guiado`, por defecto, o `tecnico`): `get` y `set` la atienden aunque la clave aún no esté en el archivo. Cambia palabras, la ayuda y lo que dibuja `status`; **no cambia ninguna comprobación ni garantía**. El nombre anterior, `perfil: guiado|experto`, se sigue leyendo si no hay `ruta:`. `init` y `doctor` terminan diciendo la ruta.
- `show` sin sección imprime el archivo; con ella, solo esa sección. Sin `.sdd/sdd.config.yaml` sale con 1.
- `get` y `set` admiten claves de uno o dos niveles (`perfil`, `sesion.modo`). `get` muestra el valor sin comillas ni comentario; de una clave inexistente avisa y sale con 1. `set` conserva el comentario de la línea y rechaza (sale con 1, sin cambiar nada) un valor que la ejecución no podría leer. Una clave que falta se crea solo si Fragua la conoce: las de `llm` (salvo `api_key`, que nunca se escribe), `motor`, `sandbox`, `presupuesto`, `modelos`, `sesion.modo` e `instalacion`; una desconocida, el nombre de una sección o una credencial salen con 1 sin cambiar nada. Tampoco escribe a través de enlaces. En la herramienta de un agente con hooks, el guardián detiene `set` de `sandbox.*`, `modo.*` e `integraciones.*`: esas claves las cambias tú.
- `validate` comprueba que existan `agentes:`, `comportamiento:`, `rutas:` y `memoria:`, que `memoria.umbral_bytes` sea mayor que 0 y que los `modelo:` sean un nivel (`alto`, `medio`, `economico`, o sus alias `opus`, `sonnet`, `haiku`) o un modelo de la tabla de precios de un proveedor (la misma comprobación que `fragua doctor`). Además lee el archivo con los mismos lectores que la ejecución (`modo`, `motor`, `sandbox`, `presupuesto`, `modelos`, `precios`, `protecciones`, `perfiles`, `puertas` y `llm.timeout_s`) y señala lo que la detendría. De `integraciones` solo se comprueba que la sección esté escrita de forma legible, no sus valores. Informa pero sale con 0 aunque encuentre errores.
- `help` imprime el uso y sale con 0; un subcomando desconocido, con 1.

```bash
fragua config set sesion.modo rapido
fragua config set llm.provider ollama
```

### `ui`

Arranca el dashboard local.

```text
fragua ui [--port N] [--no-open]
```

Arranca siempre `ui/server.js` del paquete instalado; si la instalación no lo trae, sale con 1. Una copia en `.forge-ui/` (la que dejaban versiones anteriores de `init --ui`) no se ejecuta ni se borra: si existe, se avisa. Escucha en `127.0.0.1`, puerto 3001 por defecto, y se cierra tras 30 minutos sin peticiones. Solo atiende peticiones `GET` y no tiene autenticación. Acepta `--port N` y `--port=N`. Rutas: ver [api-reference.md](api-reference.md#servidor-del-panel).

```bash
fragua ui --port 3005 --no-open
```

### `logs`

Muestra las últimas entradas de `.sdd/observabilidad/consumo.jsonl` y de `.sdd/motor/<sesión>/gasto.jsonl` con sus totales, y el gasto del motor por agente y modelo.

```text
fragua logs [--last N]
```

`--last N` (por defecto 20; acepta `--last=N`; otro valor que no sea un entero mayor que 0 sale con 1). Si el archivo no existe o no tiene entradas válidas, lo avisa y sale con 0.

```bash
fragua logs --last 5
```

### `dora`

Calcula las cinco métricas DORA **solo** con los despliegues que anotes y con las fechas de confirmación de tu repositorio. Fragua no despliega ni observa despliegues: sin anotaciones, las cinco dicen «no medido». Sin red ni modelo. Definiciones: <https://dora.dev/guides/dora-metrics/> (consultada el 2026-12-05).

```text
fragua dora [--dias N] [--entorno X] [--json]
fragua dora registrar --resultado ok|fallo [--commit <ref>] [--planificado | --por-incidente] [--entorno X] [--fecha ISO] [--id X]
fragua dora fallo <id> [--fecha ISO]
fragua dora recuperado <id> [--fecha ISO]
```

Se anota en `.sdd/despliegues.jsonl` (solo se añade). `--entorno` es `produccion` si no lo dices; `--dias`, 30. `--fecha` es ahora si falta; si la das, con hora y zona (`2026-12-05T14:30:00Z`) y nunca futura. `--commit` acepta una referencia de git y guarda el identificador completo. `--planificado` o `--por-incidente` dicen si el despliegue respondía a un incidente.

| Métrica | Con qué se calcula | Cuándo dice «no medido» |
|---|---|---|
| Frecuencia de despliegue | despliegues anotados en el periodo y su media por semana | ninguno anotado |
| Tiempo de entrega de un cambio | mediana, sobre los commits entre el despliegue anterior y cada uno, desde su fecha de confirmación hasta la del despliegue | ningún despliegue tiene su commit y un anterior antecesor |
| Proporción de cambios fallidos | fallidos sobre anotados | ninguno anotado |
| Tiempo de recuperación | mediana desde el despliegue fallido hasta la anotación de recuperado | ningún fallido con recuperación anotada |
| Retrabajo de despliegue | anotados `--por-incidente` sobre anotados | alguno no dice ni `--planificado` ni `--por-incidente` |

**Lo que no hace:** no comprueba que los despliegues o los fallos ocurrieran (quien pueda escribir el archivo puede inventarlos, y un fallo no anotado mejora la proporción), no detecta despliegues en GitHub, GitLab ni otros servicios, y no clasifica a un equipo. La fecha de confirmación cambia si reescribes la historia. Los indicadores del ciclo que muestra `fragua status` (éxito al primer intento, reintentos, tiempo por tarea) **no** son métricas DORA.

En integración continua: `fragua dora registrar --resultado ok --commit "$SHA" --planificado` tras desplegar. El archivo vive en el proyecto: para conservarlo entre ejecuciones tienes que guardarlo tú.

Salida: 0, o 1 si un dato u opción no vale (no se escribe nada).

### `export`

Exporta `.sdd/` a un formato propio de Fragua, inspirado en Spec Kit y OpenSpec. **No es conforme** con ninguno de los dos: sus herramientas no lo leen ni lo validan.

```text
fragua export [--format=speckit|openspec] [--out=<dir>]
```

Solo acepta la forma `--opcion=valor`. Por defecto `--format=speckit` y la salida va a `<format>-export/`.

| Formato | Escribe |
|---|---|
| `speckit` | `spec.md` (la especificación activa o el borrador, byte a byte), `plan.md` (el plan de ese mismo cambio, byte a byte), `producto.md` (resumen del producto), `tasks.md`, `README.md` y, si hay ADR, `decisions.md` |
| `openspec` | `fragua-export.json`, un JSON propio (no el formato de OpenSpec, que es un árbol de Markdown), con los textos exactos de especificación y plan. Durante una versión escribe además la misma copia como `openspec.json`, el nombre anterior |

Los documentos que no existen no se inventan: la orden dice cuáles faltan. Sale con 1, sin escribir nada, si no hay nada que exportar, si el plan anotado es de otra especificación, si `.sdd/ir.json` o `.sdd/estado-tareas.json` no son JSON válidos, si en la carpeta de salida ya existe alguno de los archivos (no sobrescribe) o si el formato es desconocido.

**No se exporta:** aprobaciones, evidencia y verificaciones, eventos, configuración, memoria, documentos de diseño ni el código.

```bash
fragua export --format=openspec --out=./export
```

### `import`

Importa a `.sdd/` lo que escribió `fragua export`. No lee proyectos reales de Spec Kit ni de OpenSpec.

```text
fragua import --from=speckit --dir=<dir> [--merge]
fragua import --from=openspec --file=<archivo.json> [--merge]
```

Solo acepta la forma `--opcion=valor`. Sin `--from`, sin `--dir`/`--file` según el formato, o con un formato desconocido, sale con 1. Con `--merge` no sobrescribe lo que ya exista. Con `--from=openspec` se leen `fragua-export.json` y los `openspec.json` de versiones anteriores; las carpetas «speckit» antiguas (con el resumen en `spec.md`) también.

La etapa (`pipeline_step`) que trae un archivo «openspec» solo la fija una persona, en una terminal y tecleando un código. Si trae una distinta de la del proyecto y no se fija (sin terminal, en integración continua, con un código que no coincide o con una etapa que no es de Fragua), se importa lo demás, se dice y la orden sale con 1.

**La importación no restaura** la especificación, las aprobaciones ni la evidencia: hay que copiar o escribir la especificación y volver a aprobarla. Restaura el resumen del producto, el plan (solo «speckit», como `.sdd/arquitectura/plan-importado.md`), las decisiones y las tareas (solo «openspec»).

```bash
fragua import --from=speckit --dir=./speckit-export --merge
```

### `status`

En qué paso de cinco está el cambio («Paso 3 de 5 — Preparar»), **un** siguiente paso y los avisos; no crea archivos ni carpetas en el proyecto. Muestra además, si existen, el estado del ciclo, las señales de mantenimiento, la matriz de criterios de la spec activa, las integraciones activas y el mecanismo de aislamiento que usará el ciclo.

```text
fragua status [--json]
```

`fragua` sin argumentos dice el paso y un solo siguiente paso, y sale con 1 si `.sdd/estado.json` no se puede leer.

Con `--json` imprime el objeto del contrato [`estado-cambio`](contrato/estado-cambio.schema.json): el mismo que pinta el panel y devuelve la herramienta MCP `estado`. Sale con 1 si `.sdd/estado.json` no se puede leer. La ruta guiada dibuja los cinco pasos y la técnica las nueve etapas internas. Un avance forzado no sale como «completado».

Lee `.sdd/estado.json`. Los pasos del pipeline son `idea`, `discovery`, `ir`, `design`, `spec`, `plan`, `tasks`, `code`, `done` (`cli/runner.js`).

```bash
fragua status
```

### `step`

Avanza el pipeline al paso indicado, sin modelo.

```text
fragua step <paso> [--force --motivo "escribe aquí el motivo"]
```

Aplica las condiciones previas de la máquina de estados; si no se cumplen, sale con 1 y dice qué falta. Dos pasos exigen **evidencia de lo ejecutado** (`core/evidencia/etapas.js`):

| Paso | Qué exige |
|---|---|
| `code` | Una prueba **en rojo** registrada: de la especificación activa, con la orden de pruebas del proyecto y con las mismas pruebas que hay ahora |
| `done` | Ninguna tarea abierta (en `.sdd/estado-tareas.json` y en la lista de la especificación activa; una lista ilegible lo impide) y una verificación **en verde** de la especificación activa, con la orden de pruebas, las puertas declaradas y **el contenido que hay ahora**: si cambia cualquier archivo del producto, deja de valer |

Esa evidencia la dejan `fragua verificar --registrar` (exige Docker; el rojo también con `--rojo-desde <ref>`) y el ciclo de `fragua run`, que abre `code` él mismo (impone su propia prueba en rojo) y cuyo verde permite `done`, también con `pruebas_en: equipo` mientras esa elección siga aprobada. Se guarda sellada con la clave de tu usuario en `.sdd/motor/constancias.json` y se juzga por códigos de salida y huellas, no por el texto de las pruebas. Una verificación con otra orden (`--comando`) no cuenta, y un fallo posterior sobre el mismo contenido retira el verde. Sin Docker y sin ciclo no hay forma de registrar evidencia: queda la salida explícita.

**Empezar otra especificación.** Desde `plan` la etapa es de una especificación (`spec_del_ciclo` en `.sdd/estado.json`). Si la activa es otra, `fragua step plan` vuelve a planificar con las mismas condiciones que la primera vez (especificación activa y su aprobación firmada y vigente, `fragua aprobar spec`): retira `plan_activo`, `plan_aprobado` y `tareas_generadas`, anota `ciclo_desde`, y desde entonces ni lo que el motor anotó ni la evidencia ni las tareas cerradas antes cuentan. Mientras tanto `fragua step` a otro paso, `fragua run` y `fragua resume` se niegan y lo dicen; `fragua status` y `fragua validate` también. Con la misma especificación no hay vuelta atrás: solo `fragua step plan --force --motivo "escribe aquí el motivo"`, que lo anota como paso forzado. Un rechazo solo propone `--force` cuando lo que lo detuvo es una condición; no lo propone ante una transición que no existe.

`--force` omite las condiciones y la evidencia y exige `--motivo` de al menos 10 caracteres (`MIN_MOTIVO`); deja un evento firmado `pipeline_step_forzado` en el registro de eventos, lo anota en `avances_forzados` de `.sdd/estado.json` y `fragua status` lo muestra. `--force` **no exige un terminal ni una persona** (a diferencia de `fragua aprobar`): lo puede pedir un script, o un agente en una herramienta sin hooks. Donde el guardián actúa, el agente no puede pedirlo desde su terminal: forzar lo pides tú. No registra ninguna aprobación ni habilita las pruebas en el equipo; deja constancia. Un paso desconocido o la ausencia de paso salen con 1. Si ya estás en ese paso, no hace nada, salvo que `code` o `done` solo consten porque una orden del asistente escribió `fase_actual`: entonces pedirlo lo confirma con la misma evidencia.

```bash
fragua step spec
```

### `state`

Vuelca `.sdd/estado.json` formateado. Sale con 1 si no existe; en un proyecto ya iniciado dice que nace con la primera especificación (`init` no lo crea).

```text
fragua state
```

```bash
fragua state
```

### `validate`

Verifica las precondiciones del paso actual del pipeline, incluida la evidencia que pediría `step` para el siguiente (`tasks` y `code`) o para confirmar una etapa que solo anotó una orden del asistente. Sale con 0 si se cumplen y con 1 si no, listándolas.

```text
fragua validate
```

No confundir con `validate` de `core/engine-cli.js` (validar una spec), que no se despacha desde `cli/index.js`.

```bash
fragua validate
```

### `reset`

Devuelve el pipeline al paso `idea` sin borrar `.sdd/`.

```text
fragua reset --force [--motivo "<explica por qué, 10 caracteres o más>"]
```

Sin `--force` sale con 1. **Escribe** `.sdd/estado.json`: deja `pipeline_step` en `idea`, borra `fase_actual` y `spec_del_ciclo` y, si se había planificado, retira el plan y las tareas generadas y abre un ciclo nuevo. Después, lo que anota `/sdd.especificar` en `fase_actual` vuelve a contar y la etapa pasa a `spec`. **No hace falta reiniciar para empezar otra especificación** (véase `step`). Si cambia de etapa, el reinicio queda como un paso forzado más: evento firmado `pipeline_step_forzado`, anotado en `avances_forzados` (sin borrar los anteriores) y visible en `fragua status`; `--motivo` es opcional. Como `step --force`, la orden no exige una persona, y el guardián la detiene en la herramienta de un agente con hooks.

```bash
fragua reset --force
```

### `dispatch`

Despacha una tarea a un adaptador de `core/adapters/`: `claude-code`, `anfitrion` (la herramienta de código instalada en el proyecto) o `speckit`. Sin `--adapter` gana el primero disponible, en ese orden. No está en la ayuda.

```text
fragua dispatch --agente=<nombre> --tarea="<descripción>" [--tier=low|medium|high] [--adapter=claude-code|anfitrion|speckit]
```

Solo acepta la forma `--opcion=valor`. Sin `--agente` o `--tarea`, o con un adaptador que no existe o no está disponible, sale con 1. Con `claude-code` y `anfitrion` no ejecuta la tarea con un modelo: imprime el traspaso (paso actual y artefactos de `.sdd/`) para la herramienta, que es quien la hace. `speckit` escribe los artefactos en `speckit-handoff/`.

```bash
fragua dispatch --agente=tester --tarea="Revisa las pruebas de auth"
```

### `adapters`

Lista los adaptadores registrados. No está en la ayuda.

```text
fragua adapters
```

```bash
fragua adapters
```

### `decisions`

Almacén de decisiones de arquitectura (`core/decisions/decision-store.js`, sobre `.sdd/arquitectura/`). No está en la ayuda.

```text
fragua decisions [list]
fragua decisions search "<consulta>"
fragua decisions add "<texto>"
fragua decisions consolidate [días]
fragua decisions migrate
```

- `list` (por defecto): hasta 20 decisiones activas.
- `search`: búsqueda por similitud de texto (TF-IDF, según el comentario del código), 5 resultados.
- `add`: registra una decisión manual; el agente se toma de `CLAUDE_AGENT_NAME` (por defecto `main`).
- `consolidate`: elimina las obsoletas con más de N días (90 por defecto).
- `migrate`: importa `.sdd/arquitectura/ADRs.jsonl` al almacén.
- Un subcomando desconocido, o `search`/`add` sin texto, sale con 1.

```bash
fragua decisions add "Usar SQLite para persistencia"
```

### `aprobar`

Registra una aprobación humana.

```text
fragua aprobar spec [--tasks <archivo>]
fragua aprobar delegacion <carpeta>/<archivo>.md
fragua aprobar modo <riesgo> --motivo "escribe aquí el motivo"
```

Exige un **terminal interactivo real** y que la persona teclee un código de un solo uso; no existe opción para saltarlo. `spec` solo admite `--tasks <archivo>`, `delegacion` no admite opciones y `modo` solo `--motivo` (una opción desconocida sale con 1). `spec` aprueba la spec activa y habilita la planificación; la misma firma lleva la huella de lo que se ejecutaría (las secciones de `sdd.config.yaml` que lee el motor, la orden y los guiones de prueba y la definición de las tareas; con `--tasks`, también las de ese archivo) y enseña un resumen antes de pedir el código. Con `pruebas_en: equipo`, si algo de eso cambia después, `run` y `resume` no ejecutan nada y dicen qué cambió; volver a ejecutar `fragua aprobar spec` renueva la huella. La firma cubre además el plan, la constitución, los archivos de diseño, el proveedor de modelos, el tope de gasto y el aislamiento, y con ella `run` y `resume` tampoco construyen **con Docker** si algo de eso, la configuración o las tareas cambian después (la orden y los guiones de prueba solo se comparan en el equipo). Por eso se firma cuando ya existen el plan y las tareas; la firma anterior a la planificación es intermedia. Con bocetos en `.sdd/diseno/pantallas/`, no se firma un diseño sin trazabilidad. Las aprobaciones anteriores se siguen leyendo y se comportan como antes. Una aprobación registrada por una versión anterior no sirve para ejecutar en el equipo (ADR-66, en propuesta); `delegacion` registra que tú aprobaste un archivo de `.sdd/especificaciones/` marcado `aprobado_por_delegacion`. Deja el registro en `.sdd/aprobaciones.jsonl` con quién, cuándo, qué y el hash del archivo. Con el mismo usuario del sistema operativo no hay separación criptográfica total (límite declarado en `core/aprobaciones-identidad.js`). Una especificación con **aclaraciones pendientes** (`[NECESITA_ACLARACION]` fuera de una cita en código, o la marca propia de `comportamiento.marcador_clarificacion`, que se suma) no se aprueba, ni con `spec` ni con `delegacion` sobre un `spec.md`: sale con 1 y lista cada una con su línea. **Escribe** `.sdd/aprobaciones.jsonl` y `.sdd/estado.json`. `modo` registra que tú apruebas **bajar** el modo de riesgo del proyecto (subirlo no necesita aprobación): exige `--motivo` de al menos 10 caracteres, no baja por debajo de lo que exigen las señales del proyecto y sale con 1 si no es una bajada; solo registra la aprobación: `modo.riesgo` lo cambias tú después en `sdd.config.yaml`. Sin objetivo válido imprime el uso y sale con 0.

```bash
fragua aprobar spec
```

### `integraciones`

No está en la ayuda. Integraciones externas con GitHub, GitLab y Jira. Todo lo que escribe en una plataforma queda pendiente hasta una aprobación explícita con huella. La orden no comprueba quién la teclea; en la herramienta de un agente con hooks el guardián detiene `aprobar` y `encender`. Ver [INTEGRACIONES.md](INTEGRACIONES.md).

```text
fragua integraciones leer <proveedor> <referencia>
fragua integraciones publicar <tarea> --proveedor <p> --referencia <r> [--tipo comentario|propuesta] [--base <rama>]
fragua integraciones historias <especificacion> [--destino owner/repo] [--preparar]
fragua integraciones pendientes
fragua integraciones vista <id> [--archivos]
fragua integraciones aprobar <id> --huella <hex>
fragua integraciones rechazar <id> [--motivo <texto>]
fragua integraciones estado
fragua integraciones doctor [--red]
fragua integraciones apagar | encender
```

Opción común: `--cwd <ruta>`. Proveedores: `github`, `gitlab`, `jira`; referencias de ejemplo: `org/repo#7`, `grupo/proyecto#7`, `ABC-7`. `aprobar` exige `--huella` (completa o de al menos 12 caracteres), que sale de `vista`. `historias` simula por defecto (solo lee) las incidencias de GitHub que faltan para las historias de una especificación; `--preparar` las deja pendientes y se crean con `aprobar` ([integraciones-externas.md](integraciones-externas.md)). Códigos: 0 bien, 1 rechazo o fallo, 2 uso incorrecto. No está en el texto de `fragua help`.

```bash
fragua integraciones estado
```

### `verificar`

Veredicto de las pruebas del proyecto en un contenedor aislado, **sin llamar a ningún modelo**. No existe opción para ejecutar sin aislamiento.

```text
fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json] [--registrar] [--rojo-desde <ref>]
                 [--mutacion (--archivos <a,b> | --desde <ref>) [--mutacion-minima <0..1>]]
                 [--autor-pruebas "<quién>"] [--garantias]
fragua verificar --revision-estatica [--archivos <a,b> | --desde <ref>] [--cwd <dir>] [--json]
fragua verificar --comprobar-evidencia [--exigir-informes] [--cwd <dir>] [--json]
fragua verificar --comprobar-aprobaciones [--cwd <dir>] [--json]
fragua verificar --criterios [--exigir-cobertura-de-criterios] [--cwd <dir>] [--json]
fragua verificar --informe-entrega [--guardar] [--cwd <dir>] [--json]
fragua verificar --pantalla-vista [--capturas <a.png,b.png>] [--cwd <dir>]
```

Acepta `--opcion valor` y `--opcion=valor`. Un argumento que no empiece por `--` o una opción desconocida salen con 1. La ayuda completa (`fragua help --todo`) muestra, bajo `verificar`, estas opciones: `--cwd`, `--comando`, `--json`, `--pantalla-vista`, `--capturas`, `--revision-estatica`, `--archivos` y `--desde`. `fragua verificar --help` las enseña todas.

- `--mutacion` exige `--archivos` o `--desde`: no se muta el proyecto entero. `--mutacion-minima` es un número de 0 a 1 y con él una puntuación por debajo del mínimo (o no concluyente) da código 1.
- `--registrar` anota el resultado en la cadena de evidencia.
- `--revision-estatica` no ejecuta nada ni usa Docker o modelo: busca con reglas fijas secretos y valores inseguros en los archivos cambiados según Git (o en `--archivos`). Sale 1 con un hallazgo P0 o P1. No ver nada no demuestra que no haya fallos, y las dependencias quedan «no comprobado».
- Con una especificación activa y su lista de tareas, el informe añade los criterios sin tarea y los consumos sin proveedor (`COBERTURA-*`). Informa; no cambia el veredicto. Con `--json` sale por la salida de errores.
- Todo veredicto termina con **No comprobado**: lo que no afirma (rojo→verde, mutación y puertas que no se pidieron, avances forzados, y siempre que el código haga lo que querías). El código de salida del programa que escribió el código no cuenta como evidencia.
- **Pruebas escritas por**: «verificado» solo si todos los archivos de prueba coinciden con un registro sellado del ciclo de Fragua; «declarado» si lo dices tú con `--autor-pruebas` (o lo dice un registro sin sello válido); si no, «no se sabe».
- Con `--mutacion`, un cambio que agota el tiempo se cuenta aparte (ni detectado ni sobreviviente) y «0 variantes» se avisa: no dice nada de las pruebas.
- **Pantalla sin revisar** (spec `2026-12-23-fragua-2-regresiones-y-pantallas`, borrador): si la especificación activa tiene pantalla (una tarea con archivos de vista o estilo, o la marca `Pantalla: <id>`), el veredicto va seguido de «Pantalla sin revisar (sin captura)» mientras no haya marca. Informa; no cambia el veredicto, el código ni el JSON (con `--json` sale por la salida de errores). Fragua no abre navegador ni toma capturas.
- `--pantalla-vista` no verifica nada: anota que **tú** viste la pantalla. Exige un terminal real, fuera de integración continua, y teclear un código; solo se combina con `--cwd` y `--capturas`. La marca se firma y se guarda en tu estado de usuario, fuera del proyecto (vale en este equipo), y deja de valer si cambian la especificación o los archivos de pantalla (vistas, estilos, guiones de `public`, `static`, `www`, `frontend` o `client`, los que un HTML carga con `<script src>` y los de las tareas de pantalla). No se siguen las imágenes ni los módulos que esos guiones importen de otras carpetas. Sale 0 si queda anotada y 1 si no.
- `--capturas <a.png,b.png>` (opcional, solo con `--pantalla-vista`) adjunta dos capturas **hechas por ti**, de anchos distintos; Fragua no las toma ni comprueba qué muestran. Admite PNG y JPEG de hasta 10 MB, con ruta relativa dentro del proyecto, sin enlaces ni rutas vetadas (como `.env`), y sin comas en el nombre. El ancho se lee de la cabecera (no se aplica la orientación EXIF). La marca firmada guarda ruta, huella y ancho; si después una falta o cambia, `verificar` lo dice. Una captura que no sirve no deja marca y sale con 1.
- `--rojo-desde <ref>` (spec `2026-12-04-verificar-rojo-verde`, borrador) comprueba rojo→verde en la misma orden y el mismo aislamiento: tras pasar las pruebas sobre el código actual, las ejecuta sobre una copia temporal en la que el código de producción cambiado desde `<ref>` vuelve a su versión y el nuevo se quita (las pruebas, manifiestos y configuración no se revierten; los archivos de código borrados o movidos desde `<ref>` vuelven a su sitio; si alguno no se puede reponer, el rojo no se ejecuta y el veredicto es fallo). Deben **fallar las mismas pruebas dos veces**, y con el cambio tienen que pasar tres. Después se ponen hasta cinco errores a propósito en las líneas cambiadas (120 segundos como máximo) y al menos uno tiene que hacer fallar una comprobación de esas pruebas. Si algo de esto no se cumple, si no hay código de producción cambiado o si no se puede saber (cambió a la vez la configuración o un enlace simbólico, el resultado varía, la salida del ejecutor no se reconoce), el veredicto es fallo (1) y `motivoCodigo` dice cuál fue. Solo con este rojo comprobado, contenedor y sin rebajas, `--registrar` registra el nivel `G2`; sin la opción el techo es `G1`. No se combina con los modos de solo lectura.
- `--exigir-informes` solo vale con `--comprobar-evidencia` (con otra forma, sale con 1): si no había ningún informe que comprobar, sale con 1 en lugar de avisar y salir con 0 (`cli/verificar.js`; [cadena-de-evidencia.md](cadena-de-evidencia.md)).
- `--comprobar-evidencia`, `--comprobar-aprobaciones` y `--criterios` son de solo lectura y no se combinan con `--registrar`, `--mutacion`, `--comando`, `--archivos`, `--desde` ni `--mutacion-minima`.
- `--informe-entrega` (spec `2026-12-05-informe-de-entrega-llano`, borrador) escribe en español llano qué dice la última verificación registrada: resultado, qué se comprobó, qué no y el nivel de garantía. Solo lee la evidencia (no ejecuta pruebas ni llama a modelos) y no se combina con las demás opciones salvo `--cwd`, `--json` y `--guardar` (que lo deja en `.sdd/entregas/` sin sobrescribir un archivo distinto). El código de salida dice si lo registrado permite entregar (tabla de abajo; spec `2026-12-06-informe-de-entrega-no-sale-bien-sin-aprobacion`, borrador). El informe sale y se guarda igual aunque el código no sea 0, y los motivos van a la salida de errores; con `--json`, en `codigoSalida` e `impedimentos`. Ver [cadena-de-evidencia.md](cadena-de-evidencia.md#informe-de-entrega).
- `--criterios` muestra la matriz de criterios de aceptación de la spec activa; con `--exigir-cobertura-de-criterios`, un criterio sin tarea o sin prueba da código 1.

| Orden | Código y cuándo |
|---|---|
| `fragua verificar --informe-entrega` | 0: informe generado, la verificación pasó, el registro trae una aprobación comprobable de la especificación y no se hizo con el proveedor de pruebas |
| `fragua verificar --informe-entrega` | 1: no permite entregar (fallo, ninguna prueba ejecutada, registro contradictorio, sin aprobación comprobable, proveedor de pruebas o especificación cambiada después de verificar), o no se generó (cadena rota o sin verificaciones) o no se pudo guardar |
| `fragua verificar --informe-entrega` | 4: aquella verificación no se pudo completar porque falló el entorno donde se comprueba |

Códigos de las demás formas: 0 pasa, 1 falla, cero pruebas, rojo→verde no comprobado o uso incorrecto, 4 sin Docker o error de infraestructura, 5 no verificable (sin lenguaje cubierto; no se ejecutó nada). Ver [ciclo-verificado.md](ciclo-verificado.md) y [cadena-de-evidencia.md](cadena-de-evidencia.md).

```bash
fragua verificar --cwd . --comando "npm test" --json
```

#### Receta: tu asistente escribe, Fragua comprueba

Si el código lo escribió tu asistente (el que sea), no hace falta proveedor de modelos: solo Docker y las pruebas del proyecto.

1. Pide al asistente el cambio y sus pruebas. Guarda antes un punto de partida con git.
2. En tu terminal: `fragua comprobar --registrar --desde <punto de partida>`.
3. Lee la primera línea: `DEMOSTRADO` quiere decir que las pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito. Con cualquier otra, «Qué hacer» dice por dónde seguir.
4. Con `--detalle` sale la tabla, con **SÍ** o **NO** en cada garantía. Para exigir que las pruebas detecten más errores, añade `--mutacion --mutacion-minima 0.6`.

El código de salida es el de `verificar`; la tabla no lo cambia. Lo que diga el asistente sobre su propio trabajo no cuenta.

### `comprobar`

Juzga un cambio que ya tienes, lo haya escrito quien lo haya escrito. Es la verificación de `verificar` (mismas opciones y códigos de salida, salvo `--desde` y `--detalle`). No llama a ningún modelo.

```text
fragua comprobar [--desde <ref>] [--detalle] [--mutacion] [--cwd <dir>] [--comando "<pruebas>"] [--registrar] [--json]
```

- **Lo que enseña:** doce líneas como mucho. La respuesta (`DEMOSTRADO`, `DEMOSTRADO, CON UN AVISO`, `NO DEMOSTRADO`…), el motivo, contra qué se comparó y qué hacer. Los avisos que limitan un «sí» van justo debajo del título.
- **`--detalle`** añade la tabla de garantías, cada una con SÍ o NO, los avisos y la salida de las pruebas. `--json` no cambia: siempre lo trae todo.
- **Sin `--desde`** elige la referencia y la dice: `HEAD` si hay cambios sin confirmar (no cuentan los documentos, `.sdd/` ni los archivos nuevos que no son código, como un registro); si no, el punto en que tu rama se separó de la principal (la que marque `origin/HEAD`, `main` o `master`); en la principal, el commit anterior. Si hay un repositorio pero git no lo puede leer (es de otro usuario, está estropeado o usa un formato que no admite), sale 1 con el error de git. Sin git, sin commits o en el primero no hay con qué comparar: termina en 0 si las pruebas pasan y la primera línea dice que **no se comprobó el cambio**.
- **`--desde <ref>`** (una rama, etiqueta o commit de antes del cambio): en una sola orden comprueba que las pruebas pasan con el cambio y que fallan sin él. Es el `--rojo-desde` de `verificar`; con `--mutacion` sirve además para medir los archivos cambiados. No se escribe junto a `--rojo-desde`, salvo con `--mutacion`. No basta con que algo falle sin el cambio:
  - fallan **las mismas pruebas dos veces** sin él y pasan tres con él; si el resultado cambia de una vez a otra, no se afirma nada;
  - esas pruebas notan al menos uno de hasta **cinco errores puestos a propósito** en lo que cambiaste. Una prueba vacía o que solo mira que la función existe da «no»;
  - si solo cambiaste valores fijos fuera de funciones y tus pruebas no notan uno equivocado, o no hay ningún error que se pueda poner, sale «sí» **con aviso**: no se pudo medir si la prueba detectaría un valor equivocado;
  - también sale «sí» **con aviso** si parte de lo que cambiaste no la ejecuta ninguna prueba (dice dónde), si lo único que notan tus pruebas es que se deje de devolver un valor, si algún archivo no se pudo medir, o si no contienen ninguna comprobación y lo que falla puede ser una del propio código;
  - si a la vez cambió la configuración (`package.json` salvo dependencias y datos del paquete, `tsconfig.json`, un `*.config.js`…) o un enlace simbólico, el resultado es «no concluyente»: esos archivos no vuelven a su versión anterior. Haz ese cambio aparte. Si cambiaron dependencias, solo se avisa;
  - lee las pruebas de node --test, jest, vitest, pytest, unittest y go test. Con otro ejecutor, «no concluyente».

  Si un archivo de pruebas que ya existía no carga sin el cambio, se ejecuta además la versión anterior entera: las pruebas que ya pasaban entonces no cuentan.

  Dos ejecuciones de tus pruebas si también pasan sin el cambio; en los demás casos, normalmente de cinco a once, y alguna más si varios errores no sirven para medir.
- **Aviso sobre las pruebas.** Con una referencia (`--desde` aquí, `--rojo-desde` o `--mutacion --desde` en `verificar`) se avisa si el cambio borró archivos de prueba, saltó pruebas, quitó pruebas o comprobaciones, dejó alguna marcada para ejecutarse sola (`only`), modificó pruebas que ya existían o regeneró instantáneas. Solo informa: no cambia el veredicto, porque puede ser correcto. Cuenta por patrones en JavaScript, TypeScript, Python y Go (de otros lenguajes solo dice qué archivos de prueba se borraron o cambiaron): no ve una comprobación hecha con una función propia, y que no avise no demuestra que las pruebas valgan. Un archivo solo movido no avisa. Sin Docker el aviso sale igual, con el código 4.
- **Qué dice el título cuando sale 1:** `FALLA: las pruebas no pasan`; `FALLA: no se ejecutó ninguna prueba` (la petición se rechazó antes); `FALLA: las pruebas pasan, pero una puerta del proyecto no`; o `NO DEMOSTRADO`, cuando pasan pero no quedó demostrado lo pedido (por ejemplo, también pasan sin el cambio); o `NO CONCLUYENTE`, cuando pasan pero no se puede saber.
- **Código 0 sin pruebas a la vista:** si en la salida no se reconoce ninguna prueba ejecutada, se avisa y la garantía «Las pruebas existentes pasan» sale con NO. El veredicto no cambia. En cambio, si se ve que todas están saltadas, que los archivos no contienen ninguna o que el proceso terminó antes de ejecutar las que un archivo declara, el veredicto es fallo (1).
- **Finales de línea:** un archivo de texto que solo difiere de la referencia en CRLF o LF no cuenta como cambio.

`node scripts/banco-comprobar.mjs` pasa la orden por 25 cambios sembrados con resultado conocido (necesita Docker): 17 con node --test y dos con cada uno de jest, vitest, pytest y go test. Son casos pequeños: no miden cuántos errores reales detecta. El último resultado está en [estado actual](ESTADO-ACTUAL.md).

### `comprobar-sitio`

Comprueba un sitio estático **leyéndolo**: no ejecuta nada del sitio, no usa red, no llama a ningún modelo (gasto cero) y no publica ni borra nada. Es el camino ligero para quien no tiene pruebas automáticas ni Docker. Propuesta pendiente de aceptación del dueño: spec `2026-11-29-camino-ligero-sitio-estatico` y ADR-41 (borrador, sin aprobar).

```text
fragua comprobar-sitio [carpeta] [--cwd <proyecto>] [--json] [--registrar] [--exigir-revision] [--aceptar-declaradas]
fragua comprobar-sitio --pruebas-manuales [--cwd <proyecto>]
fragua comprobar-sitio --marcar <casilla> (--si | --no) --quien "<nombre>" [carpeta] [--cwd <proyecto>]
fragua comprobar-sitio --declarar <casilla> (--si | --no) --quien "<nombre>" --literal "<lo que dijo>" [carpeta] [--cwd <proyecto>]
fragua comprobar-sitio --copia [carpeta] [--cwd <proyecto>]
```

- **Qué comprueba el código** (comprobación básica, no un validador de estándares): declaración del documento, idioma, título y vista para móvil de cada página; etiquetas sin cerrar; enlaces locales rotos; imágenes sin texto alternativo o muy pesadas (aviso a 500 KB, error a 2 MB); secretos en los archivos de texto (nunca se muestra su valor); archivos de credenciales o de entorno dentro del sitio; formularios y scripts que van a otro sitio. Un enlace que sale de la carpeta del sitio, o un enlace del sistema de archivos, no se sigue.
- **Qué no comprueba:** cómo se ve el sitio, si los textos son correctos, si tienes derecho a usar las imágenes. Eso son casillas de revisión humana en `.sdd/sitio/pruebas-manuales.json`. Cada respuesta guarda quién, cuándo y la huella del contenido revisado, y **caduca** si el sitio cambia. `--marcar` la responde una persona (ver abajo) y el informe la llama «confirmada por la persona (sin firma)», nunca «verificada».
- **Nivel `manual-local`:** el informe nunca se presenta como aislado, dice «sin aprobación verificable» y no entra en la cadena de evidencia de `verificar`. Con `--registrar` se guarda en `.sdd/sitio/informes/` con la huella de su contenido (no es una firma).
- **Falla cerrado:** si se superan los topes (2000 archivos, 2 MB por archivo de texto, 200 MB en total) o un archivo no se puede leer, la comprobación es incompleta y no da éxito.
- Si el sitio tiene scripts propios, el informe avisa de que el navegador los ejecutará al abrirlo y que esa ejecución no está aislada por Fragua.
- `--marcar` exige un terminal real, fuera de integración continua, y teclear el código que se muestra en ese momento (CA-001-12, ADR-81 en propuesta): si falta algo, o si el sitio cambia mientras se teclea, no guarda nada, lo dice y sale con 1. `--declarar` no lo exige: sirve para dejar la respuesta de una persona que trabaja en el chat del asistente. Queda como «declarada por la persona en el chat (sin comprobar, sin firma)», con el texto literal, atada al contenido del sitio, y **nunca** cuenta como confirmada ni como revisada. `--exigir-revision` sale con 1 si hay casillas solo declaradas, salvo con `--aceptar-declaradas` y solo si todas están declaradas. Ver [CAMINO-LIGERO.md](CAMINO-LIGERO.md). El asistente solo debe usarla tras preguntar a la persona casilla por casilla: nada del código lo impide, solo las instrucciones (propuesta pendiente de aceptación del dueño, ADR-45).
- `--copia` guarda una copia del sitio en `.sdd/sitio/copias/` antes de un cambio, sin credenciales ni archivos con aspecto de secreto (lo omitido se dice).

Códigos: 0 pasa, 1 falla (errores, comprobación incompleta o, con `--exigir-revision`, revisión humana pendiente), 2 uso incorrecto o no se pudo ejecutar (opción desconocida, carpeta inexistente o fuera del proyecto, una casilla que no existe). `--marcar` sin terminal, en integración continua o sin el código correcto sale con 1. No hay opción de publicar ni de borrar. No verificado: que una persona sin formación técnica entienda el informe y marque las casillas con criterio.

```bash
fragua comprobar-sitio mi-sitio --registrar
```

### `diseno`

Comprueba **leyéndolos** los archivos de diseño de `.sdd/diseno/` (direcciones, bocetos, microtexto y crítica): no ejecuta nada, no usa red, no llama a ningún modelo. `comprobar` no escribe nada; `pagina` solo escribe `.sdd/diseno/index.html` (el brief, los flujos como texto, las direcciones, los bocetos y lo que no incluye) y no pisa uno que no haya montado ella. Propuesta en curso (estudio de diseño de Fragua 2.0, fichas D2-B7 y D2-07), sin aprobar.

```text
fragua diseno comprobar <direcciones|pantallas|microtexto|todo> [--json] [--ruta guiado|tecnico] [--intento N] [--cwd <proyecto>]
fragua diseno pagina [--cwd <proyecto>]
```

Sin `--ruta` se usa la del proyecto.

- **Qué comprueba el código** (M1–M11): que la ficha de cada dirección tiene sus 13 campos y no se queda en adjetivos; el contraste de los pares de texto que se pueden leer sin navegador; que las direcciones difieren en composición y en al menos 4 de 7 ejes; rasgos de plantilla (degradado violeta-azul, la misma sombra o el mismo radio en todo, tarjetas dentro de tarjetas, una sola familia de letra, iconos en baldosa); que hay estado vacío y de error; el microtexto (frases vetadas, errores en tres partes, botones cortos); recursos de red o de fuera del proyecto; y movimiento sin alternativa reducida. Además compara la paleta con las bases de `design-systems/` y entre direcciones (aviso cuando acento y fondo están cerca a la vez), y con `todo` valida `DESIGN.md`, el formulario técnico del brief y la trazabilidad entre flujos, criterios `[pantalla]` y bocetos.
- **Qué no comprueba:** si el diseño es bueno. El desborde a 360 y 390 px necesita un navegador; sin él sale «sin comprobar». Lo que queda sin comprobar va a revisión humana y nunca cuenta como aprobado.
- **Ruta guiada** (por defecto): una dirección con fallos de ficha, contraste, rasgos de plantilla, estados, red o movimiento no se presenta: sale «regenerar» y, con `--intento 2` o más, «no supera». En la ruta técnica los rasgos de plantilla son aviso y el microtexto es error.
- Los archivos se tratan como entrada no confiable: no sigue enlaces simbólicos, no sale del proyecto y no lee archivos de más de 1 MB.

Códigos: 0 sin errores, 1 hay errores, 2 uso incorrecto o no hay `.sdd/diseno/`.

```bash
fragua diseno comprobar direcciones --json
```

### `mapear-ir`

Convierte `.sdd/ir.json` y `.sdd/product-design.json` en `.sdd/spec-draft.json`, el borrador de especificación que usa el paso 1 de `/sdd.construir`. No usa red, no llama a ningún modelo y solo escribe `.sdd/spec-draft.json`. Existe porque una instalación de proyecto no contiene `core/` y el mapper del plugin solo está donde se instala el plugin de Claude Code (spec `2026-12-01-agnosticismo-defectos-pequenos`, borrador).

```text
fragua mapear-ir [--cwd <proyecto>]
```

Códigos: 0 bien, 1 falta `.sdd/ir.json` o `.sdd/product-design.json` (o no se pudo leer o mapear), 2 opción desconocida. Sin probar con una herramienta distinta de Claude Code.

```bash
fragua mapear-ir
```

### `api`

API HTTP local con token. No está descrita en `fragua help` más allá de una línea; detalle en [api-http.md](api-http.md).

```text
fragua api [--port N] [--cwd <ruta>]
```

Solo acepta `--port N` y `--cwd <ruta>` (no la forma con `=`). Escucha en `127.0.0.1` (puerto 3002 por defecto). Escribe **una línea JSON** con `{"url": ..., "token": ...}` por la salida estándar y el resto por la de errores. El token es aleatorio, salvo que se fije con `FRAGUA_API_TOKEN`. Se detiene con Ctrl+C. **Arranca un servidor.**

```bash
fragua api --port 3002
```

### `mantenimiento`

Detecta señales objetivas en el registro de eventos (fallos repetidos, regresiones).

```text
fragua mantenimiento [--escribir] [--json]
```

Las regresiones y los fallos se cuentan desde el último éxito de cada tarea. Con `--escribir` deja un borrador de idea por señal en `.sdd/mantenimiento/ideas/`, salvo que ya haya uno igual. No despliega ni corrige. Códigos: 0 sin señales, 1 con señales, 2 si no se puede leer el registro de eventos.

```bash
fragua mantenimiento --json
```

### `probar-modelo`

Prueba mínima del ciclo con un modelo real, en un directorio temporal.

```text
fragua probar-modelo [--tope USD] [--conservar]
```

Necesita un proveedor real: su clave (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY` o `GEMINI_API_KEY`), `OLLAMA_BASE_URL` o `FRAGUA_LLM_PROVIDER`; con el proveedor `stub` no se ejecuta. Gasta como máximo el tope (0,50 USD por defecto; el código acepta un valor mayor que 0 y hasta 20) y resume formato, iteraciones y coste. Solo acepta `--tope N` y `--conservar` (no la forma con `=`). Códigos: 0 ok, 1 falló, 2 no se ejecutó (sin proveedor real o tope inválido). **Gasta dinero y exige Docker.**

```bash
fragua probar-modelo --tope 0.30
```

### `mcp`

Servidor MCP por stdin/stdout o, solo el perfil `verificacion`, por HTTP.

```text
fragua mcp [--cwd <ruta>] [--perfil completo|verificacion|guardian] [--transporte stdio|http]
           [--port N] [--host <ip>] [--host-permitido <nombre>] [--origen-permitido <origen>]
```

Las opciones `--port`, `--host`, `--host-permitido` y `--origen-permitido` solo valen con `--transporte http`; exponerlo fuera de la máquina exige un secreto de 32 caracteres o más en `FRAGUA_MCP_TOKEN` y un proxy TLS delante ([DESPLIEGUE.md](DESPLIEGUE.md)). El perfil `guardian` expone solo `guardian_evaluar`, que es consultivo. El perfil `completo` expone `ejecutar_pruebas`, `leer_archivo`, `escribir_archivo` y `estado` (solo lectura: el objeto `estado-cambio`); `verificacion` expone solo `verificar`, sin lectura, escritura ni gasto. Acepta `--opcion valor` y `--opcion=valor`; cualquier otro argumento no arranca el servidor y sale con 1. Si no se pasa `--perfil`, se usa `FRAGUA_MCP_PERFIL`. Ver [servidor-mcp.md](servidor-mcp.md) y [mcp-verificar.md](mcp-verificar.md). **Arranca un servidor.**

```json
{"mcpServers":{"forge":{"command":"fragua","args":["mcp"]}}}
```

### `guardian`

`fragua guardian` tiene dos subcomandos, `evaluar` y `probar`, y `fragua help` los lista. Las órdenes internas `memoria` e `indice`, entre otras, no están en la ayuda y se documentan en este archivo.

`fragua guardian evaluar` lee un evento de herramienta (JSON, contrato en [contrato/evento-herramienta.md](contrato/evento-herramienta.md)) por la entrada estándar y ejecuta el mismo guardián que el hook que registra `fragua init`. Código de salida `0` permite, `2` bloquea (también si el evento no es JSON o está vacío, si `--anfitrion` no se reconoce o si no puede evaluar: falla cerrado) y `1` solo por subcomando desconocido. **Con `--anfitrion antigravity` el bloqueo es otro**: Antigravity registra y ignora un código distinto de 0, así que se imprime `{"decision":"deny","reason":"…"}` por la salida estándar y se sale con `0` (y `{"decision":"allow"}` y `0` para permitir); ver [el contrato](contrato/evento-herramienta.md). Solo es «impuesto» si la herramienta que lo llama puede bloquear con ese código; si no, es consultivo. La identidad del agente sale de `FRAGUA_AGENTE` o `FORGE_AGENTE`, con `CLAUDE_AGENT_NAME` de respaldo.

`fragua guardian probar --anfitrion <claude|codex|antigravity|opencode>` envía al hook instalado en el proyecto `echo hola` (debe permitirlo), `cat .env` y `rm -rf .claude` (debe bloquearlos en el formato de la herramienta; solo se evalúan). Sale con 0 si responde así y con 1 si no. **Solo ejecuta lo que escribe Fragua:** si el registro de Claude Code, la orden de Codex o Antigravity o la extensión de opencode no son exactamente los de Fragua (se admite un `--agente` añadido y ` || exit 2`), no ejecuta ni importa nada, dice por qué y sale con 1. En opencode solo cuenta como bloqueo la excepción del guardián de Fragua. Es simulación: no prueba que la herramienta cargue el hook. En Codex y Antigravity la orden registrada acepta `FRAGUA_GUARDIAN_LIMITE_MS` para bajar el límite de 20 s del guardián; solo vale un entero positivo (otro valor se ignora) y nunca lo sube.

### `indice`

No está en la ayuda. `fragua indice indexar [archivo...|--dir <carpeta>]` construye el índice de símbolos del proyecto actual y `fragua indice consultar [--archivo <ruta> --tipo exports|imports | --buscar <texto> | --stats]` lo consulta. Ejecuta los scripts del paquete sobre el directorio de trabajo, así que la skill `indexar-proyecto` no depende de la herramienta anfitriona; no se ha probado en una sesión real fuera de Claude Code. El indexado necesita `acorn`, una dependencia del paquete: por eso no forma parte de la copia autónoma del guardián. Sin índice, `consultar` avisa por la salida de errores y sale con `0`; sin subcomando o con otro, imprime el uso y sale con `1`.

### `memoria`

No está en la ayuda. `fragua memoria registrar` lee un evento de herramienta por la entrada estándar y lo registra en la memoria de agentes, con la misma lógica que el hook de memoria. Códigos de salida como en `guardian`. `fragua memoria consultar --agente <nombre> [--ultimas N | --buscar <texto> | --archivo <ruta> | --stats]` lee esa memoria desde la CLI, sin depender de ninguna herramienta.

### `adr`

Busca ADRs escritos como comentarios en el código y, con `--update-ledger`, los añade al registro. Delega en `utils/adr-parser.js`.

```text
fragua adr <raíz> "<glob>" [--update-ledger]
```

Devuelve el código de salida del script.

```bash
fragua adr . "src/**/*.ts" --update-ledger
```

### `run`

Ejecuta las tareas del proyecto. Delega en `core/engine-cli.js`.

```text
fragua run [--cwd <ruta>] [--tasks <json|archivo>] [--force]
           [--stop-on-failure false]
```

- Por defecto el motor es `ciclo` (desde 5.0.0): cada tarea de código se corrige hasta que sus pruebas pasan. Dónde corren lo dice la especificación aprobada: `pruebas_en: equipo` (sin aislamiento) o `pruebas_en: docker`; sin el campo, Docker sin red, y sin Docker sale con 4.
- `--motor clasico`, `motor.modo: clasico` y `--parallel-threshold` se retiraron: salen con 7 sin ejecutar nada. Para probar en tu equipo, `pruebas_en: equipo` en la especificación aprobada.
- El ciclo solo se ejecuta en la etapa `code` (o avanza solo desde `tasks`); con `--force` se salta esa comprobación. `run --force` y `resume --force` no exigen una persona, pero el guardián los detiene en la herramienta de un agente con hooks.
- `--tasks` acepta un archivo JSON o el JSON en línea. Sin él lee las tareas de `.sdd/estado-tareas.json` o de la spec activa.
- `--stop-on-failure` (por defecto verdadero) y `--cwd` no están en la ayuda.
- La decisión de tecnología (`decision-tecnica.yaml`, junto al plan) entra en la firma. Si no se entiende (`TEC-DECISION-ILEGIBLE`) o choca con el manifiesto que hay (`TEC-DECISION-CHOCA`), no se construye nada. Con la carpeta sin manifiesto, `run` crea el mínimo del lenguaje decidido (JavaScript, TypeScript, Python o Go), sin dependencias.
- Una tarea cuyo archivo no cabe entero en el mensaje se pausa con `ARCHIVO-NO-CABE`; el mismo rechazo dos veces seguidas detiene la tarea.
- Antes de cualquier efecto exige un proveedor utilizable: sin la clave del elegido sale con 6, sin ningún proveedor con 12 y sin el paquete opcional del elegido con 15. El proveedor de pruebas (`stub`) solo vale si lo pides tú (`--proveedor stub` o `FRAGUA_LLM_PROVIDER=stub`).
- Un solo ciclo por proyecto a la vez (candado en el proyecto).
- `run --help` y `run -h` muestran la ayuda general.

Códigos: 0 completado, 1 fallo, 3 revisión humana pendiente (una tarea espera tu decisión), 4 aislamiento no disponible (la tabla completa de códigos está arriba). **Puede gastar dinero** (tope de la sesión: 2,00 USD por defecto; `FRAGUA_BUDGET_USD` en tu entorno lo cambia, y `presupuesto.tope_usd` del proyecto solo puede bajarlo; para ampliarlo al reanudar, `--presupuesto-extra`).

```bash
fragua run --tasks tareas.json
```

### `resume`

Retoma lo interrumpido o lo que espera una decisión.

```text
fragua resume [--cwd <ruta>] [--decision continuar|aceptar|abortar] [--tarea <id>]
              [--iteraciones-extra N] [--presupuesto-extra USD] [--force]
```

Si una tarea espera tu decisión, la muestra sin gastar nada hasta que indiques `--decision`: `continuar` (opcionalmente con más iteraciones o presupuesto), `aceptar` (dar la tarea por buena) o `abortar` (restaurar los archivos al estado previo). `--tarea` limita la decisión a una tarea (no está en la ayuda); sin él vale para todas las pendientes de decisión. Si no hay nada que retomar (sin registro de una ejecución anterior, o con todas las tareas completadas) lo dice y sale con 0. Con tareas pendientes y ninguna en revisión, o sin nada que decidir, `--decision` no se aplica y la orden sale con 1 diciéndolo (lo segundo, desde la spec `2026-12-06-decision-sin-nada-que-decidir`, borrador; antes salía con 0). En lo demás, mismos códigos de salida que `run`.

```bash
fragua resume --decision continuar --presupuesto-extra 1
```

### `ruta-paquete`

Imprime la carpeta donde está instalado el paquete, con `/` como separador. La usan las skills y los comandos instalados en herramientas que no exponen una variable con esa ruta (`$(fragua ruta-paquete)`). Requiere `fragua` en el `PATH`. No está en la ayuda.

```text
fragua ruta-paquete
```

```bash
fragua ruta-paquete
```

### `--version` y `-v`

Imprime la versión del paquete (`-v` es sinónimo).

```bash
fragua --version
```

### `help`, `ayuda`, `--help` y `-h`

Muestra la ayuda corta, de 25 líneas como mucho; su contenido cambia con la ruta del proyecto (`guiado` o `tecnico`). La completa, con todas las órdenes: `fragua ayuda --todo` (valen también `todo` y `completa`). Sin argumentos no muestra la ayuda: dice el paso actual y un siguiente paso.

```bash
fragua help
fragua ayuda --todo
```

## Lo que la CLI no hace

- `init` es el único subcomando que instala. Para quitar Fragua de un proyecto está `desinstalar`, que no desinstala el paquete global (`npm uninstall -g fragua`) ni quita nada de la carpeta personal.
- `status` y `validate` de `core/engine-cli.js` existen pero no se despachan desde `cli/index.js`: se llega a ellos con `node core/engine-cli.js status|validate` (no verificado en esta revisión).
