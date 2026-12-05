# Referencia de la CLI

> Tipo: Referencia
> Última revisión: 2026-11-10 contra el commit 7683f83
> `init`, `update`, `doctor`, `dispatch`, `probar-modelo`, `run` y `ruta-paquete` se revisaron el 2026-12-02 (spec `2026-12-02-salidas-y-textos-instalados-honestos`).

Referencia de la línea de comandos de Fragua. La fuente de verdad es el despacho de `cli/index.js` y el código de cada comando (`cli/comandos/*.js`, `cli/*.js`, `core/engine-cli.js`); lo que imprime `fragua help` es un resumen y no lista todos los subcomandos. Estado del proyecto (pre-beta, `5.0.0-beta.1` sin publicar): [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## Órdenes y nombres

El paquete (`package.json`, `bin`) instala una sola orden, `fragua`, que arranca `cli/index.js`. Las órdenes `forge` y `sdd-es` se retiraron en la 5.0.0 (spec `2026-12-06-solo-la-orden-fragua`): quien las use en guiones debe cambiarlas por `fragua`. La instrucción `/forge` dentro de la herramienta de código no cambia.

**Instalación:** el paquete `fragua` no está publicado en npm (no verificado; ver [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Las órdenes de esta referencia suponen `fragua` instalado desde el repositorio (`npm install -g .` dentro del clon) o, sin instalar, `node <ruta-al-clon>/cli/index.js <orden>`. Por eso no se usa `npx`.

```text
fragua <subcomando> [opciones]
```

## Convenciones

- Los subcomandos se despachan con un `switch` en `cli/index.js`. Cada uno tiene su propio analizador de argumentos: **no todos aceptan `--opcion=valor` y `--opcion valor`**. Se indica en cada caso.
- Una orden sin argumentos, `help`, `ayuda`, `--help` y `-h` muestran la ayuda y salen con 0.
- Un subcomando desconocido imprime `Comando desconocido: '<x>'. Usa '<orden> --help'.` y sale con 1.
- Los subcomandos marcados «no está en la ayuda» existen en el despacho de `cli/index.js` pero `fragua help` no los lista.

## Códigos de salida

No hay una tabla única: cada subcomando fija los suyos. Los de `run`, `resume` y `verificar` comparten estos valores (`SALIDA` en `core/engine-cli.js`; `CODIGOS` en `core/verificar/resultado.js`):

| Código | Significado |
|---|---|
| 0 | completado / pasa |
| 1 | fallo (también uso incorrecto en la mayoría de subcomandos) |
| 2 | uso incorrecto o no ejecutado, solo en `integraciones`, `mantenimiento` y `probar-modelo` (ver cada uno) |
| 3 | revisión humana pendiente (`run`, `resume`) |
| 4 | aislamiento no disponible (Docker ausente, parado o sin el mecanismo `sandbox.runtime` pedido) (`run`, `resume`, `verificar`) |
| 5 | sin ejecutor para el lenguaje del proyecto: no se ejecutó nada. En `run` y `resume`, solo con `--motor clasico` (Java, Ruby, PHP, C#, Dart o sin manifiesto). En `verificar`, veredicto `no_verificable` («NO VERIFICABLE»): no hay un lenguaje que se pueda verificar en aislamiento (hoy JavaScript/TypeScript, Python y Go); el motivo dice qué se detectó y qué manifiesto añadir, y no es «tus pruebas fallan» (`verificar`) |
| 6 | falta la clave del proveedor de modelos elegido; no se llamó a ningún modelo (`run`, `resume`). Para probar sin modelo real: `--proveedor stub` o `FRAGUA_LLM_PROVIDER=stub` en tu entorno |
| 7 | configuración del modo de riesgo no válida, incluida la persona escrita en el repositorio (`run`, `resume`; `CODIGOS_SALIDA_MODO` en `core/modos/tabla.js`) |
| 8 | riesgo no declarado: hay señales que exigen declarar el modo (`run`, `resume`) |
| 9 | bajada de modo sin aprobar con `fragua aprobar modo` (`run`, `resume`) |
| 10 | el modo exige un nivel de modelo para `qa` mayor que `motor.nivel_maximo` (`run`, `resume`) |
| 11 | con `motor.implementador: turnos`, el proveedor no admite herramientas (`run`, `resume`). Código aún fuera de la tabla `SALIDA`: pendiente de decisión del dueño sobre el CA-006-02 de ADR-21; `/sdd.implementar` lo trata hoy como fallo |
| 12 | ningún proveedor de modelos configurado (ni elegido ni deducible de las credenciales) (`run`, `resume`) |
| 15 | el proveedor elegido necesita un paquete opcional que no está instalado; el mensaje dice cómo instalarlo; no se llamó a ningún modelo ni se creó estado (`run`, `resume`). Hasta el 2026-12-03 este caso salía con 12 (spec `2026-12-06-codigo-propio-sin-el-paquete-del-proveedor`, borrador). 13 y 14 se dejan libres porque Node los usa para sus propios fallos |

Desde la spec `runner-falla-cerrado`, el 5 de `run` y `resume` es «sin runner». No se confunde con el código 5 que devuelve `pytest` cuando no encuentra ninguna prueba: el ciclo verificado lo interpreta como «sin pruebas» (`core/ciclo/router.js`, `core/verificar/index.js`) y no se propaga como código del proceso.

Salvo lo indicado, un subcomando que termina sin error sale con 0, incluso si lo que diagnostica es un problema (`doctor`, `config validate`).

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
| `BUDGET_WARN_USD`, `BUDGET_BLOCK_USD` | `guardian/context-manager.js` | Umbrales del hook de contexto (aviso a 0,50 y bloqueo de agentes opus a 1,00 por defecto) |
| `TOOL_MAX_BYTES`, `LEDGER_MAX_BYTES` | `guardian/context-manager.js` | Tamaño máximo de un resultado de herramienta antes de truncarlo (50 000) y del libro de consumo antes de rotarlo (5 000 000) |
| `LLM_PROVIDER` | `core/llm-providers/index.js` | Proveedor de modelos; manda sobre `llm.provider` del proyecto. Valores reconocidos en el código: `anthropic`/`claude`, `openai`/`gpt`/`codex`/`azure`/`github-models`/`cursor`, `ollama`/`local`/`deepseek`/`llama`, `gemini`/`google`, `stub`/`test`, o una URL `http...` (se trata como servidor Ollama); uno desconocido es un error que detiene la orden (`ErrorProveedorDesconocido`) |
| `EDITAR_GUARDIAN` | `guardian/pre-tool-guard.js` | Con valor `1`, permite editar los archivos del guardián y lo que él protege; la fija una persona, nunca un agente. Si los dos prefijos discrepan, no permite |
| `LLM_HOSTS` | `core/llm-providers/index.js` | Hosts adicionales a los que el usuario permite dirigir llamadas al modelo (lista separada por comas); sin esto, un `llm.base_url` remoto del proyecto se ignora |
| `MOTOR_GRAFO` | `core/ciclo/config.js` | Sustituye a `motor.grafo` |
| `NIVEL_MAXIMO` | `core/ciclo/config.js` | Sustituye a `motor.nivel_maximo` |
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
| `OLLAMA_HOST` | `core/recuperacion/embeddings.js` | Servidor de Ollama para `motor.embeddings: ollama` (por defecto `http://127.0.0.1:11434`) |
| `GEMINI_API_KEY` | `core/llm-providers/` | Clave de Gemini (va la última en el orden de credenciales). `GOOGLE_API_KEY` no cuenta: es la variable genérica de Google y no elige Gemini sola |
| `CLAUDE_AGENT_NAME`, `CLAUDE_SESSION_ID` | hooks, `doctor`, `decisions add` | Las pone Claude Code; sirven para detectar que se ejecuta dentro de él y para atribuir una decisión a un agente |

## Subcomandos

Un encabezado de tercer nivel por subcomando (o grupo de alias). Una prueba comprueba que coinciden con los `case` de `cli/index.js` (`tests/referencia-cli.test.js`).

### `init`

Instala Fragua en el proyecto actual para una o varias herramientas de código o, con `--global`, en sus carpetas personales.

```text
fragua init [--global] [--preset lean|startup|enterprise] [--ui]
            [--template api-rest|cli-tool|saas-mvp] [--guided]
            [--modo personal|mvp|producto|plataforma] [--persona guiado|individual|experto|equipo]
            [--integracion <clave[,clave]>] [--perfil esencial|completo] [--carpeta-skills <ruta>]
            [--con-hooks | --sin-hooks] [--con-mcp]
```

| Opción | Efecto |
|---|---|
| `--global`, `-g` | Instala en las carpetas personales que declara el perfil de cada herramienta, en vez del proyecto: `claude`, `codex`, `gemini` y `antigravity`. Las demás salen con error y el motivo. En global no se escribe `AGENTS.md`, el guardián solo se registra para `claude` y la declaración MCP no se escribe (se imprime el fragmento) |
| `--preset <nombre>` | Alias antiguo que sigue funcionando (el nombre nuevo del nivel de exigencia es `--modo`: `lean` es `personal`, `startup` es `mvp`, `enterprise` es `producto`). Aplica `presets/<nombre>.yaml` a `.sdd/sdd.config.yaml` (conserva los bloques `rutas`, `protecciones`, `figma`, `mapeos`, `memoria`, `compresion` y `control_versiones`). Un nombre desconocido avisa y no aplica nada |
| `--modo <riesgo>` | Escribe `modo.riesgo` en `.sdd/sdd.config.yaml`. Solo sube: por debajo de lo declarado, de lo registrado o del preset pedido sale con 9; por debajo de lo que exigen las señales del proyecto ([DETECTORES-DE-RIESGO.md](DETECTORES-DE-RIESGO.md)), con 8; un valor no válido o `prototipo` (aún no se ofrece), con 7. En ninguno de esos casos se escribe nada. `producto` y `plataforma` se aceptan y avisan «modo no soportado: puertas parciales» |
| `--persona <x>` | Guarda tu persona en el estado de tu usuario (nunca en el repositorio) y, sin `--perfil`, fija la instalación: `guiado` e `individual` el perfil esencial; `experto` y `equipo` (sin funciones de equipo todavía) el completo. Nunca cambia las exigencias |
| `--template <nombre>` | Aplica `presets/templates/<nombre>/` (IR, spec y configuración de partida). Su configuración se aplica encima de la del perfil elegido, o de la que el proyecto ya tuviera: lo que la plantilla no nombra se conserva. Uno de `api-rest`, `cli-tool`, `saas-mvp`; otro valor aborta con error |
| `--ui` | Copia el dashboard a `.forge-ui/` |
| `--guided` | Asistente interactivo, una respuesta por línea (teclado o tubería): seis preguntas de riesgo y una sobre si programas, modo recomendado y confirmación (nunca ofrece uno menor), perfil de conducción, nivel de modelo neutral alto/medio/economico y modo de sesión. Sin respuesta completa sale con 1 y no escribe nada; tres respuestas no válidas, igual. Escribe `modo:`, `.sdd/selector-modo.json` y la persona en el estado de tu usuario. Probado con tubería; en una consola de teclado real, no verificado |
| `--integracion <clave[,clave]>` | Herramientas de destino, una o varias separadas por comas: `claude`, `codex`, `gemini`, `antigravity`, `copilot`, `cursor`, `windsurf`, `opencode`, `kiro`, `zed`, `goose`, `agents` (carpeta común) y `generica`. La instalación acumula con lo ya instalado. Sin la opción: lo guardado en el proyecto; si no, las herramientas cuyas carpetas ya existan; sin ninguna señal, `claude` |
| `--perfil <nombre>` | Perfil de instalación: `esencial` (por defecto, 6 comandos) o `completo` (todos). En `init` equivale a `--persona individual` o `experto` para lo instalado, pero no guarda la persona. Ver [configuration.md](configuration.md#perfil-de-instalación-y-preset-lean-por-defecto) |
| `--carpeta-skills <ruta>` | Solo con `--integracion generica`: carpeta de destino de las skills |
| `--con-hooks` | Registra el guardián (y, donde la herramienta tiene un evento posterior, memoria, contexto y convenciones) en sus hooks: `codex`, `gemini`, `antigravity`, `copilot`, `cursor`, `windsurf` y `opencode` (`claude` lo registra sin pedirlo). Un archivo de hooks que ya existe se fusiona sin quitar nada; si no se puede interpretar, se deja intacto y se dice. `update` lo recuerda |
| `--con-mcp` | Declara el servidor MCP de Fragua en la herramienta cuyo formato está confirmado (`claude`, `codex`, `gemini`, `antigravity`, `kiro`), fusionando sin pisar y sin escribir secretos; para las demás imprime el fragmento. Si lo que se ejecuta es el paquete instalado solo en el proyecto (`node_modules/fragua`), declara `node node_modules/fragua/cli/index.js` (ruta relativa; que cada herramienta lance el servidor desde la raíz del proyecto no está verificado); si no, la orden `fragua`. `update` lo recuerda. La aprobación en la herramienta la hace una persona |
| `--sin-hooks` | Desactiva lo anterior en `update` (no borra el archivo ya escrito) |

Acepta `--opcion valor` y `--opcion=valor`. Una clave de integración, perfil o carpeta inválidos paran la ejecución antes de escribir nada. Si algo no se pudo escribir, sale con 1 y dice qué faltó. A `.sdd/docs/` se copia solo la documentación de usuario (lista en `core/instalacion/documentos-usuario.js`), con sus enlaces resueltos dentro de la copia. Qué está probado en cada herramienta real: [ANFITRIONES.md](ANFITRIONES.md).

```bash
fragua init --preset lean
```

### `update`

Vuelve a copiar el núcleo (comandos, agentes, skills, hooks) sin tocar `.sdd/` ni los ajustes del usuario.

```text
fragua update [--global] [--integracion <clave[,clave]>] [--perfil esencial|completo] [--carpeta-skills <ruta>]
              [--con-hooks | --sin-hooks] [--con-mcp]
```

Nunca borra comandos ya instalados; si quedan restos de lo que Fragua dejó de instalar ([MIGRACION-5.0.md](MIGRACION-5.0.md), sección 8), los lista para que decidas (con `--global`, los de tus carpetas personales). Si ni la línea de comandos ni la configuración fijan un perfil y la instalación existente ya tiene comandos fuera del perfil esencial, se actualizan todos. Sale con 1 si no existe la carpeta de destino.

```bash
fragua update --perfil completo
```

`update` no cambia el modo ni la persona: con `--modo` o `--persona` sale con 1 y dice la orden de `init`.

### `doctor`

Diagnostica la instalación: integridad del plugin, instalación en el proyecto, `sdd.config.yaml`, integración y perfil instalados, hooks de `settings.json`, `CLAUDE.md`, `estado.json`, MCP, dashboard, aislamiento del ciclo verificado, integraciones externas y proveedor de modelos. Con `.sdd/`, comprueba que la orden `fragua` se encuentra y, si algo instalado la llama y no está, lo cuenta como problema y dice cómo resolverlo sin instalar nada global. Con `.sdd/`, dice el modo de riesgo y tu persona y, si el proyecto declara un modo o se pide con `--siguiente-modo`, lista para el modo siguiente cada puerta como `[existe]` o `[falta]` (informativo: no cuenta como problema). Lista también los restos retirados que sigan en el proyecto (no cuentan como problema ni se borran). Termina con un apartado «Siguiente paso».

```text
fragua doctor [--integraciones-red] [--estricto] [--siguiente-modo]
```

`--estricto` hace que `doctor` salga con 1 si encuentra problemas (por defecto sale con 0 aunque diagnostique alguno). `--integraciones-red` (no está en la ayuda) añade la comprobación de red de las integraciones. El proveedor activo es el fijado (`FRAGUA_LLM_PROVIDER` o `llm.provider`) y, si no, el que sugieren las credenciales, en el [orden declarado](#orden-de-credenciales); sin ninguna no se supone ninguno. El «Siguiente paso» y las órdenes de los servicios MCP opcionales se escriben como las invoca cada herramienta instalada. Con la clave de ese proveedor definida hace una llamada mínima (`max_tokens` 32) al modelo para comprobar la conexión (`cli/comandos/doctor.js`, apartado «Ping al LLM»). Valida cada `modelo:` de `sdd.config.yaml` (un nivel, un alias o un modelo de la tabla de precios de cualquier proveedor; `embeddings_modelo` no cuenta). Si la instalación registró hooks para otra herramienta, comprueba el archivo de hooks, la copia de `.fragua/guardian/`, que `node` esté en el `PATH` y que la orden registrada responda desde la raíz y desde una subcarpeta (con una orden antigua, que `fragua` esté en el `PATH`); y fuera de Claude Code avisa de que las guardias de agentes de solo lectura no corren. Informa de los problemas en pantalla pero **no fija un código de salida distinto de 0** por ellos.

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

- `show` sin sección imprime el archivo; con ella, solo esa sección. Sin `.sdd/sdd.config.yaml` sale con 1.
- `get` y `set` admiten claves de uno o dos niveles (`perfil`, `sesion.modo`). `get` de una clave inexistente avisa y sale con 0; `set` de una inexistente sale con 1. `set` no crea claves y no escribe a través de enlaces.
- `validate` comprueba que existan `agentes:`, `comportamiento:`, `rutas:` y `memoria:`, que `memoria.umbral_bytes` sea mayor que 0 y que los `modelo:` sean un nivel (`alto`, `medio`, `economico`, o sus alias `opus`, `sonnet`, `haiku`) o un modelo de la tabla de precios de un proveedor (la misma comprobación que `fragua doctor`). Informa pero sale con 0 aunque encuentre errores. **No** valida las secciones `motor`, `sandbox`, `presupuesto` ni `integraciones`; esas las validan al leerse (`fragua status`, `fragua doctor`, `fragua run`).
- Otro subcomando imprime el uso y sale con 0.

```bash
fragua config set sesion.modo rapido
```

### `ui`

Arranca el dashboard local.

```text
fragua ui [--port N] [--no-open]
```

Busca `.forge-ui/server.js` en el proyecto y, si no, `ui/server.js` del paquete; si no hay ninguno, sale con 1. Escucha en `127.0.0.1`, puerto 3001 por defecto, y se cierra tras 30 minutos sin peticiones. Solo atiende peticiones `GET`. Acepta `--port N` y `--port=N`. Rutas: ver [api-reference.md](api-reference.md#servidor-del-panel).

```bash
fragua ui --port 3005 --no-open
```

### `logs`

Muestra las últimas entradas de `.sdd/observabilidad/consumo.jsonl` con sus totales.

```text
fragua logs [--last N]
```

`--last N` (por defecto 20; acepta `--last=N`). Si el archivo no existe o no tiene entradas válidas, lo avisa y sale con 0.

```bash
fragua logs --last 5
```

### `export`

Exporta `.sdd/` a un formato portable.

```text
fragua export [--format=speckit|openspec] [--out=<dir>]
```

Solo acepta la forma `--opcion=valor`. Por defecto `--format=speckit` y la salida va a `<format>-export/`. `speckit` escribe `spec.md`, `plan.md`, `tasks.md`, `README.md` y, si hay ADR, `decisions.md`; `openspec` escribe `openspec.json`. Un formato desconocido sale con 1.

```bash
fragua export --format=openspec --out=./export
```

### `import`

Importa artefactos portables a `.sdd/`.

```text
fragua import --from=speckit --dir=<dir> [--merge]
fragua import --from=openspec --file=<archivo.json> [--merge]
```

Solo acepta la forma `--opcion=valor`. Sin `--from`, sin `--dir`/`--file` según el formato, o con un formato desconocido, sale con 1. Con `--merge` no sobrescribe lo que ya exista.

```bash
fragua import --from=speckit --dir=./speckit-export --merge
```

### `status`

Estado del pipeline y de las transiciones disponibles; muestra además, si existen, el estado del ciclo, las señales de mantenimiento, la matriz de criterios de la spec activa, las integraciones activas y el mecanismo de aislamiento que usará el ciclo.

```text
fragua status
```

Lee `.sdd/estado.json`. Los pasos del pipeline son `idea`, `discovery`, `ir`, `design`, `spec`, `plan`, `tasks`, `code`, `done` (`cli/runner.js`).

```bash
fragua status
```

### `step`

Avanza el pipeline al paso indicado, sin modelo.

```text
fragua step <paso> [--force --motivo "<texto>"]
```

Aplica las condiciones previas de la máquina de estados; si no se cumplen, sale con 1. `--force` omite esas condiciones y exige `--motivo` de al menos 10 caracteres (`MIN_MOTIVO`); deja un evento firmado `pipeline_step_forzado` en el registro de eventos. Un paso desconocido o la ausencia de paso salen con 1. Si ya estás en ese paso, no hace nada.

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

Verifica las precondiciones del paso actual del pipeline. Sale con 0 si se cumplen y con 1 si no, listándolas.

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
fragua reset --force
```

Sin `--force` sale con 1. **Escribe** `.sdd/estado.json`.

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
fragua aprobar spec
fragua aprobar delegacion <carpeta>/<archivo>.md
fragua aprobar modo <riesgo> --motivo "<por qué>"
```

Exige un **terminal interactivo real** y que la persona teclee un código de un solo uso; no existe opción para saltarlo. `spec` y `delegacion` no admiten opciones y `modo` solo `--motivo` (una opción desconocida sale con 1). `spec` aprueba la spec activa y habilita la planificación; `delegacion` registra que tú aprobaste un archivo de `.sdd/especificaciones/` marcado `aprobado_por_delegacion`. Deja el registro en `.sdd/aprobaciones.jsonl` con quién, cuándo, qué y el hash del archivo. Con el mismo usuario del sistema operativo no hay separación criptográfica total (límite declarado en `core/aprobaciones-identidad.js`). **Escribe** `.sdd/aprobaciones.jsonl` y `.sdd/estado.json`. `modo` registra que tú apruebas **bajar** el modo de riesgo del proyecto (subirlo no necesita aprobación): exige `--motivo` de al menos 10 caracteres, no baja por debajo de lo que exigen las señales del proyecto y sale con 1 si no es una bajada; solo registra la aprobación: `modo.riesgo` lo cambias tú después en `sdd.config.yaml`. Sin objetivo válido imprime el uso y sale con 0.

```bash
fragua aprobar spec
```

### `integraciones`

Integraciones externas con GitHub, GitLab y Jira. Todo lo que escribe en una plataforma queda pendiente hasta una aprobación explícita con huella. Ver [INTEGRACIONES.md](INTEGRACIONES.md).

```text
fragua integraciones leer <proveedor> <referencia>
fragua integraciones publicar <tarea> --proveedor <p> --referencia <r> [--tipo comentario|propuesta] [--base <rama>]
fragua integraciones pendientes
fragua integraciones vista <id> [--archivos]
fragua integraciones aprobar <id> --huella <hex>
fragua integraciones rechazar <id> [--motivo <texto>]
fragua integraciones estado
fragua integraciones doctor [--red]
fragua integraciones apagar | encender
```

Opción común: `--cwd <ruta>`. Proveedores: `github`, `gitlab`, `jira`; referencias de ejemplo: `org/repo#7`, `grupo/proyecto#7`, `ABC-7`. `aprobar` exige `--huella` (completa o de al menos 12 caracteres), que sale de `vista`. Códigos: 0 bien, 1 rechazo o fallo, 2 uso incorrecto. No está en el texto de `fragua help`.

```bash
fragua integraciones estado
```

### `verificar`

Veredicto de las pruebas del proyecto en un contenedor aislado, **sin llamar a ningún modelo**. No existe opción para ejecutar sin aislamiento.

```text
fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json] [--registrar] [--rojo-desde <ref>]
                 [--mutacion (--archivos <a,b> | --desde <ref>) [--mutacion-minima <0..1>]]
fragua verificar --comprobar-evidencia [--cwd <dir>] [--json]
fragua verificar --comprobar-aprobaciones [--cwd <dir>] [--json]
fragua verificar --criterios [--exigir-cobertura-de-criterios] [--cwd <dir>] [--json]
fragua verificar --informe-entrega [--guardar] [--cwd <dir>] [--json]
```

Acepta `--opcion valor` y `--opcion=valor`. Un argumento que no empiece por `--` o una opción desconocida salen con 1. La ayuda de `fragua help` solo muestra `--cwd`, `--comando` y `--json`; el resto (`--registrar`, `--mutacion`, `--archivos`, `--desde`, `--mutacion-minima`, `--comprobar-evidencia`, `--comprobar-aprobaciones`, `--criterios`, `--exigir-cobertura-de-criterios`, `--informe-entrega`, `--guardar`) no está en la ayuda.

- `--mutacion` exige `--archivos` o `--desde`: no se muta el proyecto entero. `--mutacion-minima` es un número de 0 a 1 y con él una puntuación por debajo del mínimo (o no concluyente) da código 1.
- `--registrar` anota el resultado en la cadena de evidencia.
- `--rojo-desde <ref>` (spec `2026-12-04-verificar-rojo-verde`, borrador) comprueba rojo→verde en la misma orden y el mismo aislamiento: tras pasar las pruebas sobre el código actual, las ejecuta otra vez sobre una copia temporal en la que el código de producción cambiado desde `<ref>` vuelve a su versión y el nuevo se quita (las pruebas, manifiestos y configuración no se revierten; los archivos borrados desde `<ref>` no se restauran). Debe **fallar**; si pasan también, o no hay código de producción cambiado, el veredicto es fallo (1). Solo con este rojo comprobado, contenedor y sin rebajas, `--registrar` registra el nivel `G2`; sin la opción el techo es `G1`. No se combina con los modos de solo lectura.
- `--comprobar-evidencia`, `--comprobar-aprobaciones` y `--criterios` son de solo lectura y no se combinan con `--registrar`, `--mutacion`, `--comando`, `--archivos`, `--desde` ni `--mutacion-minima`.
- `--informe-entrega` (spec `2026-12-05-informe-de-entrega-llano`, borrador) escribe en español llano qué dice la última verificación registrada: resultado, qué se comprobó, qué no y el nivel de garantía. Solo lee la evidencia (no ejecuta pruebas ni llama a modelos) y no se combina con las demás opciones salvo `--cwd`, `--json` y `--guardar` (que lo deja en `.sdd/entregas/` sin sobrescribir un archivo distinto). El código de salida dice si lo registrado permite entregar (tabla de abajo; spec `2026-12-06-informe-de-entrega-no-sale-bien-sin-aprobacion`, borrador). El informe sale y se guarda igual aunque el código no sea 0, y los motivos van a la salida de errores; con `--json`, en `codigoSalida` e `impedimentos`. Ver [cadena-de-evidencia.md](cadena-de-evidencia.md#informe-de-entrega).
- `--criterios` muestra la matriz de criterios de aceptación de la spec activa; con `--exigir-cobertura-de-criterios`, un criterio sin tarea o sin prueba da código 1.

| Orden | Código y cuándo |
|---|---|
| `fragua verificar --informe-entrega` | 0: informe generado, la verificación pasó, el registro trae una aprobación comprobable de la especificación y no se hizo con el proveedor de pruebas |
| `fragua verificar --informe-entrega` | 1: no permite entregar (fallo, ninguna prueba ejecutada, registro contradictorio, sin aprobación comprobable o proveedor de pruebas), o no se generó (cadena rota o sin verificaciones) o no se pudo guardar |
| `fragua verificar --informe-entrega` | 4: aquella verificación no se pudo completar porque falló el entorno donde se comprueba |

Códigos de las demás formas: 0 pasa, 1 falla, cero pruebas, rojo→verde no comprobado o uso incorrecto, 4 sin Docker o error de infraestructura, 5 no verificable (sin lenguaje cubierto; no se ejecutó nada). Ver [ciclo-verificado.md](ciclo-verificado.md) y [cadena-de-evidencia.md](cadena-de-evidencia.md).

```bash
fragua verificar --cwd . --comando "npm test" --json
```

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
- **Qué no comprueba:** cómo se ve el sitio, si los textos son correctos, si tienes derecho a usar las imágenes. Eso son casillas de revisión humana en `.sdd/sitio/pruebas-manuales.json`. Cada respuesta guarda quién, cuándo y la huella del contenido revisado, y **caduca** si el sitio cambia. `--marcar` necesita un terminal real (un agente no responde por la persona) y el informe la llama «confirmada por la persona (sin firma)», nunca «verificada».
- **Nivel `manual-local`:** el informe nunca se presenta como aislado, dice «sin aprobación verificable» y no entra en la cadena de evidencia de `verificar`. Con `--registrar` se guarda en `.sdd/sitio/informes/` con la huella de su contenido (no es una firma).
- **Falla cerrado:** si se superan los topes (2000 archivos, 2 MB por archivo de texto, 200 MB en total) o un archivo no se puede leer, la comprobación es incompleta y no da éxito.
- Si el sitio tiene scripts propios, el informe avisa de que el navegador los ejecutará al abrirlo y que esa ejecución no está aislada por Fragua.
- `--marcar` exige un terminal real. `--declarar` no lo exige: sirve para dejar la respuesta de una persona que trabaja en el chat del asistente. Queda como «declarada por la persona en el chat (sin comprobar, sin firma)», con el texto literal, atada al contenido del sitio, y **nunca** cuenta como confirmada ni como revisada. `--exigir-revision` sale con 1 si hay casillas solo declaradas, salvo con `--aceptar-declaradas` y solo si todas están declaradas. Ver [CAMINO-LIGERO.md](CAMINO-LIGERO.md). El asistente solo debe usarla tras preguntar a la persona casilla por casilla: nada del código lo impide, solo las instrucciones (propuesta pendiente de aceptación del dueño, ADR-45).
- `--copia` guarda una copia del sitio en `.sdd/sitio/copias/` antes de un cambio, sin credenciales ni archivos con aspecto de secreto (lo omitido se dice).

Códigos: 0 pasa, 1 falla (errores, comprobación incompleta o, con `--exigir-revision`, revisión humana pendiente), 2 uso incorrecto o no se pudo ejecutar (opción desconocida, carpeta inexistente o fuera del proyecto, marcar sin terminal). No hay opción de publicar ni de borrar. No verificado: que una persona sin formación técnica entienda el informe y marque las casillas con criterio.

```bash
fragua comprobar-sitio mi-sitio --registrar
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

Con `--escribir` deja un borrador de idea por señal en `.sdd/mantenimiento/ideas/`. No despliega ni corrige. Códigos: 0 sin señales, 1 con señales, 2 si no se puede leer el registro de eventos.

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

Las opciones `--port`, `--host`, `--host-permitido` y `--origen-permitido` solo valen con `--transporte http`; exponerlo fuera de la máquina exige un secreto de 32 caracteres o más en `FRAGUA_MCP_TOKEN` y un proxy TLS delante ([DESPLIEGUE.md](DESPLIEGUE.md)). El perfil `guardian` expone solo `guardian_evaluar`, que es consultivo. El perfil `completo` expone `ejecutar_pruebas`, `leer_archivo` y `escribir_archivo`; `verificacion` expone solo `verificar`, sin lectura, escritura ni gasto. Acepta `--opcion valor` y `--opcion=valor`; cualquier otro argumento no arranca el servidor y sale con 1. Si no se pasa `--perfil`, se usa `FRAGUA_MCP_PERFIL`. Ver [servidor-mcp.md](servidor-mcp.md) y [mcp-verificar.md](mcp-verificar.md). **Arranca un servidor.**

```json
{"mcpServers":{"forge":{"command":"fragua","args":["mcp"]}}}
```

### `guardian`

`fragua guardian evaluar` lee un evento de herramienta (JSON, contrato en [contrato/evento-herramienta.md](contrato/evento-herramienta.md)) por la entrada estándar y ejecuta el mismo guardián que el hook de Claude Code. Código de salida `0` permite, `2` bloquea (también si el evento no es JSON o está vacío, si `--anfitrion` no se reconoce o si no puede evaluar: falla cerrado) y `1` solo por subcomando desconocido. **Con `--anfitrion antigravity` el bloqueo es otro**: Antigravity registra y ignora un código distinto de 0, así que se imprime `{"decision":"deny","reason":"…"}` por la salida estándar y se sale con `0` (y `{"decision":"allow"}` y `0` para permitir); ver [el contrato](contrato/evento-herramienta.md). Solo es «impuesto» si la herramienta que lo llama puede bloquear con ese código; si no, es consultivo. La identidad del agente sale de `FRAGUA_AGENTE` o `FORGE_AGENTE`, con `CLAUDE_AGENT_NAME` de respaldo.

### `indice`

`fragua indice indexar [archivo...|--dir <carpeta>]` construye el índice de símbolos del proyecto actual y `fragua indice consultar [--archivo <ruta> --tipo exports|imports | --buscar <texto> | --stats]` lo consulta. Ejecuta los scripts del paquete sobre el directorio de trabajo, así que la skill `indexar-proyecto` funciona igual en cualquier herramienta. El indexado necesita `acorn`, una dependencia del paquete: por eso no forma parte de la copia autónoma del guardián. Sin índice, `consultar` avisa por la salida de errores y sale con `0`; sin subcomando o con otro, imprime el uso y sale con `1`.

### `memoria`

`fragua memoria registrar` lee un evento de herramienta por la entrada estándar y lo registra en la memoria de agentes, con la misma lógica que el hook de Claude Code. Códigos de salida como en `guardian`. `fragua memoria consultar --agente <nombre> [--ultimas N | --buscar <texto> | --archivo <ruta> | --stats]` lee esa memoria desde la CLI, sin depender de ninguna herramienta.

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
fragua run [--cwd <ruta>] [--tasks <json|archivo>] [--motor clasico|ciclo] [--force]
           [--parallel-threshold N] [--stop-on-failure false]
```

- Por defecto el motor es `ciclo` (desde 5.0.0): cada tarea de código se corrige hasta que sus pruebas pasan. Dónde corren lo dice la especificación aprobada: `pruebas_en: equipo` (sin aislamiento) o `pruebas_en: docker`; sin el campo, Docker sin red, y sin Docker sale con 4.
- `--motor clasico` ejecuta las pruebas **en tu equipo, sin aislamiento**. Un `motor.modo: clasico` en `sdd.config.yaml` por sí solo no basta: hay que pedirlo en la orden.
- El ciclo solo se ejecuta en la etapa `code` (o avanza solo desde `tasks`); con `--force` se salta esa comprobación.
- `--tasks` acepta un archivo JSON o el JSON en línea. Sin él lee las tareas de `.sdd/estado-tareas.json` o de la spec activa.
- `--parallel-threshold` (por defecto 3) y `--stop-on-failure` (por defecto verdadero) no están en la ayuda. `--cwd` tampoco.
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
              [--iteraciones-extra N] [--presupuesto-extra USD] [--motor clasico|ciclo] [--force]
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

Muestra la ayuda. También se activa con `ayuda`, `--help`, `-h` o sin argumentos.

```bash
fragua help
```

## Lo que la CLI no hace

- `init` es el único subcomando que instala; no hay un subcomando para desinstalar.
- `status` y `validate` de `core/engine-cli.js` existen pero no se despachan desde `cli/index.js`: se llega a ellos con `node core/engine-cli.js status|validate` (no verificado en esta revisión).
