# Configuración

> Tipo: Referencia
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: cada clave, con el módulo que la lee

Referencia de `.sdd/sdd.config.yaml`, el archivo de configuración de cada proyecto, y de lo que el entorno del usuario puede decidir por encima de él. Cada clave documentada existe en `configuracion-ejemplo/sdd.config.yaml` o en un lector del código (se indica cuál). Estado del proyecto: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md). Variables de entorno y opciones de la CLI: [referencia-cli.md](referencia-cli.md).

## Cómo se lee el archivo

`fragua init` copia `configuracion-ejemplo/sdd.config.yaml` a `.sdd/sdd.config.yaml` si no existe (no lo sobrescribe). **No hay un analizador YAML completo**: cada parte del código lee las secciones que le interesan con expresiones regulares por líneas. Consecuencias que el código impone:

- Las claves leídas por el ciclo (`modo`, `motor`, `sandbox`, `presupuesto`, `revision`, `modelos`, `precios`, `perfiles`, `integraciones`, `puertas`, `humo`) son **claves escalares de un nivel, con exactamente 2 espacios de sangría**. Una clave conocida con otra sangría lanza un error en vez de ignorarse (`core/ciclo/config.js`, `leerSeccion`).
- La sección `llm:` debe escribirse como bloque, no `llm: { cache: false }`; una sangría de un espacio o con tabulación lanza un error (`core/llm-providers/index.js`).
- **La forma del archivo no cambia lo que se lee** (`core/config-proyecto.js`): da igual el final de línea (LF, CRLF o solo CR), la marca de orden de bytes, UTF-16 con marca o las comillas en el nombre de una sección.
- **Lo que podría esconder una sección o una clave detiene la orden**, con la línea y lo que hay que escribir. Entre otras: una sección escrita entre llaves, con ancla, con referencia o con una fusión (`<<:`); su nombre con otras mayúsculas o con caracteres invisibles; el de una sección que protege (`sandbox`, `modo`, `protecciones`, `puertas`, `presupuesto`, `revision`) con tilde o con guiones, o en el singular o el plural equivocado cuando abre un bloque (`revisiones:`, `modos:`, `puerta:`); `revision:` metida dentro de otra sección o escrita como `revision.modo:`; repetida; sangrada o metida dentro de otra; una línea suelta, o una clave con su valor metida en mitad de una sección. En `motor`, `sandbox` y `presupuesto` también una clave que no existe, repetida, sin valor o con un número que no se entiende; `sandbox.requerido` solo admite `true` o `false`. (Los límites del contenedor siguen como estaban: un tamaño de `memoria` no válido, o un límite en cero o negativo, avisa y usa el valor por defecto.)
- Un archivo que existe y no se puede leer, o un `.sdd/sdd.config.yml` (o `.yaml.txt`) en su lugar, **no equivale a no tener configuración**: la orden se detiene.
- Límite: no es un validador de YAML. Una sección con el nombre mal escrito de otra manera (por ejemplo `sandox:` o `revison:`) es para Fragua una sección distinta y no se avisa.
- Un valor con dos puntos (por ejemplo `qwen2.5-coder:7b`) va entre comillas.
- `fragua config get|set` solo maneja claves de uno o dos niveles (`perfil`, `sesion.modo`); no llega a `agentes.arquitecto.modelo` (tres niveles).

### Qué lee cada clave

No todas las claves del archivo de ejemplo tienen un lector en código. Las tablas siguientes marcan cada clave con una de estas etiquetas:

| Etiqueta | Significado |
|---|---|
| **código** | La lee y la valida código del repositorio (se indica el módulo) |
| **hook** | La lee un hook de `guardian/` |
| **prompt** | La lee el texto de un comando (`commands/*.md`), es decir, la aplica el modelo que sigue ese comando, no código determinista |
| **declarativa** | Ningún archivo del repositorio la lee (búsqueda en `cli/`, `core/`, `guardian/`, `commands/`, `agents/`, `skills/`, `utils/`, `ui/`). Existe como convención del archivo de ejemplo; cambiarla no tiene efecto comprobable |

## Quién manda sobre quién

Un archivo del proyecto puede venir de un repositorio ajeno, así que lo que protege al usuario (gasto, recursos, destinos, credenciales) no puede decidirlo ese archivo. Reglas que el código aplica:

| Asunto | Reglas | Dónde |
|---|---|---|
| Tope de gasto | `FRAGUA_BUDGET_USD` (o `FORGE_BUDGET_USD`) manda sobre `presupuesto.tope_usd`. Sin la variable, el archivo puede **bajar** el tope pero no subirlo por encima de 2,00 USD: lo que pase de ahí se ignora con un aviso. Ampliar durante una ejecución: `fragua resume --decision continuar --presupuesto-extra <USD>`, solo la persona, en su terminal y con código | `core/ciclo/config.js` |
| Precios | Para un modelo de la tabla incluida vale el **mayor** entre el precio del proyecto y el de la tabla. Los dos de caché tampoco bajan de los de la tabla. Un modelo que no está en la tabla se cobra al precio más alto conocido: su precio del proyecto solo cuenta si sube el gasto, salvo que el usuario lo nombre en `FRAGUA_PRECIOS_PROPIOS` (o, para precio 0, en `FRAGUA_PRECIOS_CERO`) | `core/ciclo/config.js` (`limitarPreciosDelProyecto`) |
| Recursos del contenedor | `FRAGUA_SANDBOX_CPUS`, `_MEMORIA`, `_PIDS`, `_TIMEOUT_S`, `_SALIDA_MAX_BYTES` mandan sobre `sandbox.*` y no tienen techo. El proyecto sí lo tiene: 4 CPU, 4096 MB, 1024 procesos, 1800 s y 16 MiB de salida; lo que pase se recorta con un aviso | `core/ciclo/config.js` (`TECHOS_SANDBOX`) |
| Mecanismo de aislamiento | `sandbox.runtime` distinto de `runc` (o vacío, el de Docker por defecto) exige que el usuario lo autorice en `FRAGUA_RUNTIMES_PERMITIDOS`; si no, el ciclo no empieza (código de salida 4). Un valor que Docker pudiera leer como opción se rechaza | `core/sandbox/politica.js` |
| Modo de ejecución | solo existe el ciclo verificado. `motor.modo: clasico` o `--motor clasico` se retiraron: salen con 7 sin ejecutar nada | `core/engine-cli.js` |
| Motor, nivel máximo e implementador | `FRAGUA_MOTOR_GRAFO`, `FRAGUA_NIVEL_MAXIMO` y `FRAGUA_IMPLEMENTADOR` sustituyen a `motor.grafo`, `motor.nivel_maximo` y `motor.implementador` | `core/ciclo/config.js` |
| Proveedor de modelos | `FRAGUA_LLM_PROVIDER` manda sobre `llm.provider`. Las credenciales (`api_key`, `api_version`) del archivo se ignoran: solo valen en el entorno. Un `llm.base_url` solo se acepta si es una dirección de la propia máquina que el usuario pidió o un host que el usuario permite (`FRAGUA_LLM_HOSTS`); `OPENAI_BASE_URL` u `OLLAMA_BASE_URL` del entorno mandan sobre el archivo | `core/llm-providers/index.js` |
| Perfiles de agente por rol | Dos capas: el entorno del usuario (`FRAGUA_PERFIL_<ROL>_<CAMPO>`) y el proyecto (sección `perfiles:`). El proyecto **solo puede apretar** (menos herramientas, menos pasos); lo que intente ampliar se ignora y se anota | `core/ciclo/perfiles.js` |
| Integraciones externas | El archivo declara proveedor, modo y destinos; el token va en una variable de entorno cuyo nombre declara el archivo. El usuario puede reducir el modo y limitar hosts, destinos y escritura con `FRAGUA_INTEGRACIONES*` | `core/integraciones/config.js` |
| Puertas de calidad | La sección `puertas:` solo añade exigencias; sus topes de tiempo y salida solo pueden bajar. El usuario fija el techo con `FRAGUA_PUERTAS_*` | `core/puertas/config.js` |
| Rutas protegidas | `protecciones.no_tocar_archivos` la leen el ciclo, `fragua verificar` (al medir por mutación o comparar con una referencia), la publicación en integraciones y la medición de archivos por MCP (`leerRutasProtegidas`): si la lista está declarada y no se puede leer entera, la orden para en vez de dejar rutas sin proteger | `core/ciclo/config.js` |

Resumen: **entorno del usuario > orden de la CLI > archivo del proyecto** para todo lo que afecta a gasto, recursos, credenciales y destinos. El detalle de las garantías está en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y [MIGRACION-5.0.md](MIGRACION-5.0.md).

## Perfil de instalación y preset lean por defecto

Esta sección explica lo que `fragua init` hace sin opciones (ADR-24, `.sdd/arquitectura/ADR-24-perfil-esencial-y-preset-lean-por-defecto.md`, estado «propuesta, pendiente de aceptación formal del dueño»).

**Perfil de instalación.** Decide qué comandos recibe la instalación (`core/instalacion/perfiles.js`):

| Perfil | Comandos | Cómo se pide |
|---|---|---|
| `esencial` (lo que recibe la ruta `guiado`, más el diseño) | 6: `forge`, `sdd.especificar`, `sdd.planificar`, `sdd.tareas`, `sdd.implementar`, `sdd.estado`; los agentes activos (6) y las 7 skills que esos comandos usan; configuración corta | sin opciones |
| `completo` | todos los de `commands/` (38), los 18 agentes, las 42 skills y la configuración completa | `--ruta tecnico` |

La ruta `guiado`, la de por defecto, suma al perfil esencial el diseño: la orden `/sdd.diseñar`, los roles de diseño y sus skills (`core/instalacion/perfiles.js`). `--perfil` sigue funcionando como alias.

El perfil se guarda en `.sdd/sdd.config.yaml`, sección `instalacion`:

| Clave | Valores | Quién la lee |
|---|---|---|
| `instalacion.integracion` | una o varias de `claude`, `codex`, `gemini`, `antigravity`, `copilot`, `cursor`, `windsurf`, `opencode`, `kiro`, `zed`, `goose`, `agents`, `generica` | código (`cli/comandos/instalar.js`); la escribe `init` cuando se pidió integración o perfil, o la detectó por las carpetas |
| `instalacion.integraciones` | varias herramientas, separadas por comas | código (`cli/comandos/instalar.js`) |
| `instalacion.perfil` | `esencial`, `completo` | código (`cli/comandos/instalar.js`) |
| `instalacion.con_hooks`, `instalacion.sin_hooks`, `instalacion.con_mcp` | `true` | código; recuerdan si pediste registrar los ganchos o el servidor MCP, o no registrar los ganchos, para que `fragua update` lo respete |
| `instalacion.tipo` | `pagina` | código; la escribe `init` cuando eliges una página sencilla. Mientras no exista `.sdd/estado.json`, `status` y `doctor` muestran los pasos de una página. Para dejar de usarla, borra la línea |
| `instalacion.carpeta_skills` | ruta | código; solo con la integración `generica` (la guardada en el proyecto solo vale dentro del proyecto) |

Orden de precedencia: opción de la línea de comandos > configuración guardada > por defecto. `fragua update` no borra nada ya instalado y refresca también los agentes y skills que ya estaban fuera del perfil; un agente que actives (`activo: true`) se instala al ejecutarlo (`doctor` avisa si falta); si la instalación ya tiene comandos fuera del perfil esencial y nadie fija un perfil, actualiza todos. Los comandos de la CLI (`aprobar`, `verificar`, `doctor`) no dependen del perfil.

**Preset de agentes `lean` por defecto.** El bloque `agentes:` de `configuracion-ejemplo/sdd.config.yaml` (completa) y de `sdd.config.esencial.yaml` (la que escribe el perfil esencial: los mismos valores, sin las secciones `control_versiones`, `figma`, `mapeos` y `compresion`) es el de `presets/lean.yaml`: seis agentes activos, todos con `modelo: medio` (nivel neutral; los archivos de `presets/` conservan los alias `opus`, `sonnet`, `haiku`): `arquitecto`, `disenador-api`, `asesor-datos`, `desarrollador-backend`, `desarrollador-frontend` y `tester`. Los demás aparecen con `activo: false`. Para otro conjunto: `fragua init --preset startup|enterprise`, o cambia `activo` a mano. Consecuencia declarada en el ADR: con lean no hay revisor ni crítico activos; la revisión la hace la persona.

Limitación importante: ver la sección `agentes` más abajo. El valor `activo` lo lee la instalación (`core/instalacion/perfiles.js`): un agente con `activo: true` se instala. No está verificado que el pipeline lo aplique de otra forma; `modelo` describe una intención de configuración.

## Referencia por sección

Columna «Defecto»: el valor del archivo de ejemplo, o el del código si es distinto (se indica).

### Raíz

| Clave | Valores | Defecto | Lectura |
|---|---|---|---|
| `idioma` | texto libre | `español` | declarativa |
| `ruta` | `guiado` \| `tecnico` | `guiado` | código (`core/ruta-del-proyecto.js`): decide los textos y los pasos que propone Fragua; la leen también varios comandos. La escriben `init` y `update`; se cambia con `fragua config set ruta tecnico` |
| `perfil` | `guiado` \| `experto` | — | nombre anterior de `ruta` (`experto` es `tecnico`). Se sigue leyendo; si están las dos, manda `ruta` |

`ruta` (y su nombre anterior, `perfil`) no es el perfil de instalación ni los perfiles de agente.

### `llm`

Proveedor de modelos para el motor (`core/llm-providers/index.js`). Un solo nivel, 2 o más espacios.

| Clave | Valores | Defecto | Lectura |
|---|---|---|---|
| `llm.provider` | `anthropic`, `openai`, `ollama`, `gemini`, `stub`; experimentales, con la suscripción de la persona y su permiso: `suscripcion-claude`, `suscripcion-codex`; alias: `claude`, `gpt`, `codex`, `azure`, `github-models`, `cursor` (OpenAI), `local`, `deepseek`, `llama` (Ollama), `google` (Gemini; **sin probar con la API real**, clave en `GEMINI_API_KEY` o `GOOGLE_API_KEY`, servidor en `GEMINI_BASE_URL`), `test` (stub), o una URL `http(s)` de Ollama. **Un nombre que no se reconoce es un error**: la orden se detiene y lista los válidos, no cae en Anthropic (desde el 2026-11-24; antes avisaba y seguía con Anthropic, que recibía el código y los prompts) | **ninguno** (desde el 2026-12-02): sin `FRAGUA_LLM_PROVIDER`, sin `llm.provider` y sin credencial de ningún proveedor, el motor se detiene con el código 12 y dice las tres formas de elegirlo; no cae en Anthropic. La detección por credenciales sigue el orden Anthropic, OpenAI, Ollama y, al final, Gemini | código (`crearProvider`); `FRAGUA_LLM_PROVIDER` manda |
| `llm.model` | texto | `medio` | se lee con la sección, pero ningún proveedor la consulta (búsqueda en `core/llm-providers/`): el nivel de cada agente sale de la cabecera `nivel:` de `agents/*.md` y la sección `modelos` dice qué modelo es cada nivel. Trátala como declarativa |
| `llm.cache` | `true` \| `false` | `true` | código (`cacheActiva` en `anthropic-provider.js`); solo Anthropic. Otro valor lanza un error |
| `llm.base_url` | URL | no está en el ejemplo | código; sujeta a las reglas de «Quién manda» |
| `llm.timeout_s` | número de 1 a 3600 | 120 s en el código; 600 s con la suscripción | código (`leerTimeoutLlmMs`); no está en el ejemplo |
| `llm.api_key`, `llm.api_version` | — | — | se **ignoran** con un aviso: las credenciales solo valen en el entorno |

### `agentes`

Un bloque por agente (18 en el ejemplo: `arquitecto`, `architecture-designer`, `product-designer`, `director-de-arte`, `disenador-de-producto`, `redactor-de-interfaz`, `critico-visual`, `disenador-api`, `asesor-datos`, `desarrollador-backend`, `desarrollador-frontend`, `operaciones`, `tester`, `revisor`, `critico`, `seguridad`, `documentador`, `investigador`).

| Clave | Valores | Lectura |
|---|---|---|
| `agentes.<nombre>.activo` | `true` \| `false` | la lee la instalación: un agente con `true` se instala con `fragua init` o `fragua update` (`core/instalacion/perfiles.js`). `fragua config validate` y `fragua doctor` solo comprueban que exista la clave `agentes:` (`cli/comandos/config.js`, `cli/comandos/doctor.js`) |
| `agentes.<nombre>.modelo` | `alto` \| `medio` \| `economico` (alias `opus` \| `sonnet` \| `haiku`) | ningún código lo aplica a la ejecución: el nivel real de cada agente sale de la cabecera `nivel:` de `agents/<nombre>.md` (`core/agent-registry.js`). Ejemplo de la diferencia: `agents/arquitecto.md` declara `nivel: alto` y el ejemplo de configuración `medio`. `fragua doctor` acepta los dos juegos de nombres; `fragua config validate` acepta los tres niveles, sus alias o un modelo de la tabla de precios de un proveedor, y sobre la configuración que instala `init` dice «válido» y sale con 0 (comprobado el 2026-12-05) |
| `agentes.<nombre>.descripcion` | texto | declarativa |
| `agentes.<nombre>.timeout_ms` | entero (ms) | el ejemplo ya no la ofrece. `core/agent-registry.js` usa `definition.timeout_ms`, pero la definición se construye solo con las cabeceras de `agents/*.md` (`name`, `description`, `nivel`, `herramientas`, `goal`, `backstory`), así que **esta clave del archivo de configuración no se lee** |

Para cambiar el tiempo de las llamadas al modelo, la clave con lector es `llm.timeout_s`.

### `rutas`

Todas **declarativas**: `raiz_sdd`, `constitucion`, `estado_global`, `especificaciones`, `cambios`, `arquitectura`, `dominio`, `indice`, `snapshot`. Los valores del ejemplo (`.sdd`, `.sdd/estado.json`, `.sdd/especificaciones`, `.sdd/arquitectura`, …) son los que el código usa fijos; cambiarlos en el archivo no mueve nada.

### `comportamiento`

| Clave | Valores | Defecto | Lectura |
|---|---|---|---|
| `deteccion_tamano_automatica` | booleano | `true` | declarativa |
| `ruta_rapida_micro` | booleano | `true` | declarativa |
| `marcador_clarificacion` | texto (3 caracteres o más) | `[NECESITA_ACLARACION]` | `fragua aprobar` (`core/aclaraciones.js`): una marca propia se **suma** a la de fábrica, no la sustituye; con alguna pendiente no se aprueba la spec |
| `marcador_pendiente`, `marcador_decidir` | texto | `[PENDIENTE]`, `[POR_DECIDIR]` | declarativa |
| `numeracion_especificaciones` | `fecha` \| `secuencial` \| `ambos` | `fecha` | prompt (`/sdd.especificar`) |
| `requerir_aprobacion_plan` | booleano | `true` | prompt (`/sdd.planificar`, solo con perfil `experto`) |
| `requerir_aprobacion_tareas` | booleano | `false` | declarativa |
| `versionado_constitucion` | booleano | `true` | declarativa |

Las claves `flujo_minimo`, `requiere_analizar` y `requiere_verificar` aparecen en los presets pero no en el ejemplo ni tienen lector.

La aprobación de la spec no depende de esta sección: `fragua aprobar spec` y la máquina de estados la exigen (ver [referencia-cli.md](referencia-cli.md)).

### `control_versiones`

`sistema` (`git`), `crear_ramas` (`false`), `hacer_commits` (`false`): **declarativas**. El propio ejemplo dice que sirven para que hooks personalizados del usuario lean la preferencia.

### `calidad`

| Clave | Defecto | Lectura |
|---|---|---|
| `cobertura_tests_minima` | `80` | El hook (`guardian/post-write-conventions.js`) la lee, pero **ningún código la aplica**: hoy no impide ni avisa de nada. Para exigir un umbral, usa una puerta (`puertas.cobertura`) |
| `longitud_funcion_maxima` | `50` | Hook (mismo archivo): **solo avisa** al escribir una función más larga; no bloquea |
| `permitir_warnings_lint`, `permitir_codigo_comentado`, `longitud_archivo_maxima` | `false`, `false`, `400` | declarativas |

Para exigir comprobaciones en el ciclo existe la sección `puertas:` (más abajo), que es la que sí ejecuta código.

### `protecciones`

| Clave | Lectura |
|---|---|
| `no_tocar_archivos` | código (`leerRutasProtegidas` en `core/ciclo/config.js`, usado por `core/engine-cli.js` como rutas vetadas del ciclo) y el hook de ejemplo `configuracion-ejemplo/hooks-ejemplo/guardia-seguridad.sh`, que hay que copiar a `.sdd/hooks/` para activarlo |
| `comandos_prohibidos`, `requerir_confirmacion`, `ramas_protegidas` | declarativas: ningún archivo del repositorio las lee |

### `figma`

`enabled` (`false`), `file_key`, `archivos`, `auto_analizar_sistema_diseño`, `auto_mapear_si_file_key`, `bloquear_si_tokens_sin_mapear`: **declarativas**. Fragua no las lee: el servidor experimental que las acompañaba se retiró el 2026-12-04.

### `mapeos`

`enabled`, `modo_actualizacion` (`perezoso`), `validacion_perezosa`, `lenguajes`, `ignorar`: **declarativas**. `fragua init --preset` conserva este bloque; `/sdd.configurar` también.

### `memoria`

| Clave | Valores | Defecto | Lectura |
|---|---|---|---|
| `umbral_bytes` | entero | 50000 en el ejemplo; el código usa 40000 si falta (`forge.config.json`) | hook (`guardian/shared/config.js`); `fragua config validate` exige > 0 |
| `backend` | `indice` \| `sqlite` \| `markdown` | `indice`, también sin la clave: solo `.sdd/memoria/indice.jsonl`. `sqlite` y `markdown` escriben además una copia que las consultas de Fragua no leen; `markdown`, con Claude Code, también en su carpeta personal | hook |
| `recuperacion_por_defecto` | entero | `10` | **sin efecto**: se lee y nada la usa |
| `consumo_max_mb` | entero | 10 en el código; no está en el ejemplo | hook (rotación de `consumo.jsonl`) |

Los hooks leen estas claves con una expresión que exige sangría (`^[ \t]+clave:`), por eso deben ir dentro de `memoria:`.

### `sesion`

| Clave | Valores | Defecto | Lectura |
|---|---|---|---|
| `modo` | `normal` \| `rapido` \| `prototipo` | `normal` | prompt: lo leen `/sdd.especificar` y `/sdd.planificar`. Se cambia con `fragua config set sesion.modo` (`/sdd.modo` está retirada) |
| `omitir_pasos` | lista | `[]` | declarativa |

### `compresion`

`enabled`, `modo_salida_usuario`, `modo_agentes_internos`, `comprimir_plugin`, `preservar_terminos`, `patrones_protegidos`: **declarativas**. La compresión de prosa se hace con `/sdd.comprimir`, que no lee estas claves.

### `motor`

Motor del ciclo verificado (`core/ciclo/config.js`, todas **código**). Varias claves validan y lanzan un error si el valor no es válido (`max_iteraciones`, `sin_progreso`, `mutacion*`, `turnos_*`, `grafo`, `nivel_maximo`, `embeddings`, `modo`); en las numéricas restantes un valor que no es un número también detiene la ejecución.

| Clave | Valores | Defecto | Efecto |
|---|---|---|---|
| `modo` | `ciclo` | `ciclo` | corrige cada tarea hasta que sus pruebas pasan, en Docker sin red. `clasico` se retiró: `config set` lo rechaza, `config validate` lo señala y `run` sale con 7 |
| `grafo` | `auto` \| `propio` (también se acepta `langgraph`, retirado en 5.0.0, que solo avisa) | `auto` | `FRAGUA_MOTOR_GRAFO` manda |
| `recuperador` | `archivos` \| `semantico` | `archivos` | fuente de contexto de los agentes |
| `embeddings` | `hash` \| `ollama` | `hash` | con `semantico`; `hash` es local y léxico |
| `embeddings_modelo` | texto | `nomic-embed-text` | modelo de Ollama |
| `trabajar_en` | `carpeta` \| `copia` | `carpeta` | dónde construye `run`: en tu carpeta o en una copia de Git en una rama propia; `--copia` y `--sin-copia` mandan |
| `nivel_maximo` | `alto` \| `medio` \| `economico` (o sus alias `opus`, `sonnet`, `haiku`) | `opus` | nivel más alto que puede usar un agente; `FRAGUA_NIVEL_MAXIMO` manda |
| `max_iteraciones` | entero | `5` | ejecuciones fallidas antes de pedir revisión humana |
| `sin_progreso` | entero ≥ 0 | `3` | fallos seguidos con la misma salida antes de pedir revisión; `0` lo desactiva |
| `mutacion` | `no` \| `informar` \| `exigir` | `informar` | medición de mutación tras un pase |
| `mutacion_minima` | 0 a 1 | `0.6` | con `exigir` |
| `mutacion_max` | entero ≥ 10 | `10` | alteraciones por tarea; el proyecto solo puede subirlo |
| `mutacion_timeout_s` | entero ≥ 300 | `300` | tiempo máximo de la medición por tarea; el proyecto solo puede subirlo |
| `mutacion_max_archivos` | entero ≥ 5 | `5` | no está en el ejemplo; el proyecto solo puede subirlo |
| `mutacion_min_concluyentes` | entero ≥ 3 | `3` | no está en el ejemplo; con `exigir`; el proyecto solo puede subirlo |
| `contexto_max_bytes` | entero | `65536` | tope del contexto entregado a cada agente |
| `implementador` | `bloque` \| `turnos` | `bloque` | `turnos` (ADR-21) lee, busca y edita por pasos; funciona con cualquier proveedor que declare herramientas (anthropic, openai, ollama, gemini); solo Anthropic está probado con un modelo real, los otros tres contra un servidor falso, sin probar con el modelo real. Con `turnos` y un proveedor que no las admita, la orden se detiene (código de salida 11 antes de empezar, o revisión por infraestructura si el servidor las rechaza), sin pasar a `bloque` ni a otro proveedor. `FRAGUA_IMPLEMENTADOR` manda |
| `turnos_max` | entero 1 a 200 | `30` | con `turnos` |
| `turnos_pruebas_max` | entero 0 a 200 | `5` | con `turnos` |
| `compactacion` | `si` \| `no` | `si` | con `turnos`: cuando el historial pasa del umbral se resumen los turnos antiguos con una llamada sin herramientas (nivel haiku, con el techo y el tope de gasto). Si el resumen falla o no hay presupuesto, no se compacta. Sin probar con un modelo real (ADR-77, propuesta) |
| `compactacion_umbral_bytes` | entero ≥ 1024 | `196608` | bytes del historial; el proyecto solo puede bajarlo |
| `compactacion_conservar_turnos` | entero ≥ 1 | `4` | turnos recientes que se conservan sin resumir |
| `memoria_en_prompt` | `si` \| `no` | `si` | con `turnos`: el primer mensaje lleva lo que `.sdd/memoria/indice.jsonl` dice de los archivos de la tarea (vigente, ≤ 90 días), como dato no confiable. En modo `bloque` no se añade. Con `si`, al cerrar una tarea con éxito `fragua run` añade al índice una entrada por archivo tocado (`origen: ciclo`) con un resumen de nivel haiku, dentro del tope de gasto |
| `memoria_max_bytes` | entero ≥ 0 | `4096` | tope de esa memoria; el proyecto solo puede bajarlo; `0` la quita |

### `sandbox`

Contenedor del ciclo (todas **código**, con los techos de «Quién manda»).

| Clave | Defecto | Techo del proyecto | Variable del usuario |
|---|---|---|---|
| `cpus` | `1` | 4 | `FRAGUA_SANDBOX_CPUS` |
| `memoria` | `512m` | 4096 MB | `FRAGUA_SANDBOX_MEMORIA` |
| `pids` | `256` | 1024 | `FRAGUA_SANDBOX_PIDS` |
| `timeout_s` | `120` | 1800 | `FRAGUA_SANDBOX_TIMEOUT_S` |
| `salida_max_bytes` | `1048576` | 16 MiB | `FRAGUA_SANDBOX_SALIDA_MAX_BYTES` |
| `runtime` | vacío (el de Docker) | ver «Quién manda» | `FRAGUA_RUNTIMES_PERMITIDOS` autoriza |
| `requerido` | sin definir | `true` o `false` | `true` impide que una especificación elija probar en el equipo (`pruebas_en: equipo`) |

Con `requerido: true` el ciclo usa el contenedor aunque la especificación pida el equipo (sin Docker, sale con código 4). El motor clásico, que ejecutaba en el equipo, se retiró: pedirlo sale con 7 sin ejecutar nada, también con `--force`.

### `presupuesto`

| Clave | Valores | Defecto | Efecto |
|---|---|---|---|
| `tope_usd` | número ≥ 0 | `2.00` | al alcanzarlo no se inicia ninguna llamada más. Manda `FRAGUA_BUDGET_USD`; el archivo no puede subirlo de 2,00 |
| `umbral_degradacion_usd` | número | `1.50` | a partir de aquí se usa un modelo más barato; si supera el tope, se baja al tope |
| `degradar_a` | `escalon` \| `local` | `escalon` | `escalon`: opus → sonnet → haiku |
| `sin_precio` | `avisar` \| `rechazar` | `avisar` | qué hacer con un modelo sin precio conocido; no está en el ejemplo |

### `revision`

Paso de revisión y de seguridad del ciclo (`core/revision/config.js`, todas **código**); no está en el ejemplo. Es estricta: una clave desconocida, repetida, sin valor, mal sangrada o con un valor no válido impide empezar. Qué hace y sus límites: [ciclo-verificado.md](ciclo-verificado.md).

| Clave | Valores | Defecto | Efecto |
|---|---|---|---|
| `modo` | `no` \| `informar` \| `exigir` | `no` | revisión del cambio tras un pase; `exigir` pausa si no se completa (nunca por lo que diga) |
| `pasos` | `calidad`, `seguridad` (uno o los dos, en la misma línea) | los dos | qué agentes revisan |
| `nivel` | un nivel de modelo | el de cada agente | modelo de los dos pasos; `motor.nivel_maximo` sigue siendo el techo |
| `tope_usd` | número ≥ 0 | `0.50` | gasto máximo de revisión por tarea, además del tope de la sesión |
| `max_bytes` | entero 1000 a 500000 | `49152` | tamaño máximo del cambio que se envía |
| `max_hallazgos` | entero 1 a 200 | `20` | hallazgos que se guardan por paso |

### `modelos` y `precios`

Opcionales; comentadas en el ejemplo. Sin ellas se usa la lista incluida en `core/precios.js`, cuya fecha de revisión muestran `fragua status` y `fragua doctor`.

- `modelos`: identificador de modelo de cada nivel. Las claves válidas son `alto`, `medio` y `economico`, o sus alias `opus`, `sonnet` y `haiku`; otra lanza un error.
- `precios`: USD por millón de tokens, claves planas `<identificador>_entrada` y `<identificador>_salida` (obligatorias en pareja) y, opcionales, `<identificador>_cache_escritura` y `<identificador>_cache_lectura`. Un precio no numérico, negativo o sin su pareja impide empezar. Reglas de precedencia: «Quién manda».

### `abrir`

Opcional; la lee `fragua abrir` (`core/abrir/como-abrir.js`). No está en el ejemplo: se crea con `fragua config set`.

| Clave | Qué es |
|---|---|
| `orden` | Orden que arranca el programa, una sola y sin `&&` (por ejemplo `npm start`). Manda sobre el plan y package.json |
| `direccion` | Dirección donde contesta, de este equipo (por ejemplo `http://localhost:3000`). Solo si Fragua no la encuentra sola |
| `carpeta` | Carpeta con el `index.html` que se enseña, si no hay orden |

### `modo`

Cuánto se exige según lo que está en juego (`core/modos/lector.js` y `core/modos/tabla.js`, **código**). No está en el ejemplo; la escriben los presets. Es estricta: otra clave, otra sangría o un valor no admitido detiene la orden con el código 7.

| Clave | Valores | Defecto | Efecto |
|---|---|---|---|
| `riesgo` | `prototipo` \| `personal` \| `mvp` \| `producto` \| `plataforma` | `personal` | fija los mínimos que el proyecto no puede bajar. Desde `mvp`: `motor.mutacion` en `exigir` y la puerta `seguridad` obligatoria. `producto` y `plataforma` se aceptan, pero sin todas sus puertas: Fragua lo avisa |
| `datos` | `personales`, `pagos`, `auth`, `borrado`, `publico`, `mensajeria` | ninguno | qué datos toca; `personales`, `pagos`, `auth` y `publico` exigen al menos `mvp` |

### `humo`

Una sola clave, `orden` (`core/ciclo/humo.js`, **código**): la orden que arranca el servidor y usa la pantalla contra él, por ejemplo `node pruebas/humo.mjs`. Hace falta en las tareas que tocan el servidor o la pantalla de un proyecto que tiene los dos; sin ella, la tarea se detiene y pide revisión. Se ejecuta después de las pruebas y decide por su código de salida. No puede ser un intérprete de órdenes (`bash`, `cmd`…). Qué comprueba depende de lo que escribas: una orden que sale con 0 sin mirar nada, pasa.

### Secciones que el ejemplo no trae

Tienen lector en el código y se añaden a mano:

| Sección | Qué es | Referencia |
|---|---|---|
| `perfiles` | Perfil de agente por rol, claves `<rol>_<campo>` con rol en `planner`, `qa`, `coder` y campo en `herramientas`, `rutas_escribir`, `pasos_max`, `pruebas_max`, `contexto_max_bytes`. Solo puede apretar. Una clave desconocida es un error | `core/ciclo/perfiles.js`, [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) |
| `puertas` | Comprobaciones adicionales que corren en el contenedor: `tipos`, `linter`, `seguridad`, `cobertura` (cada una un comando) y topes `timeout_s`, `timeout_total_s`, `salida_max_bytes`. Cualquier otra clave es un error con su línea | [puertas-de-calidad.md](puertas-de-calidad.md) |
| `integraciones` | `github_*`, `gitlab_*`, `jira_*` (`_modo`: `apagado`, `solo_lectura`, `comentar` o `proponer`; `_token_env`, `_destinos`, `_alcance`; `gitlab_host`; `jira_sitio`, `jira_usuario_env`, `jira_token_tipo`: `sin_ambitos` por defecto o `con_ambitos`) y `topes_operaciones_por_sesion` (1 a 1000, 20 por defecto). Con un proveedor activo, `_destinos` y `_token_env` son obligatorias | [INTEGRACIONES.md](INTEGRACIONES.md) |
| `instalacion` | Integración y perfil de instalación; ver arriba | `cli/comandos/instalar.js` |

## `forge.config.json` (raíz del proyecto)

Archivo aparte, de los hooks (`guardian/shared/config.js`, `leerForgeConfig`). Si falta o es inválido se usan los valores por defecto. La plantilla está en `configuracion-ejemplo/forge.config.json`.

| Clave | Defecto | Lectura |
|---|---|---|
| `memoria.umbral_compresion_bytes` | `40000` | hook |
| `memoria.max_archivos_agente` | `3` | **sin efecto** |
| `routing.usar_complexity_ir` | `true` | **sin efecto** |
| `routing.complexity_umbral_opus` | `"high"` | **sin efecto** |
| `guardrails.write_safety` | `true` | `guardian/pre-tool-guard.js` |
| `guardrails.verify_local_imports` | `false` | `guardian/pre-tool-guard.js` |
| `ignore_patterns` | `[]` | **sin efecto** |

Las marcadas «sin efecto» se leen y nada las usa: cambiarlas no hace nada. Se conservan para no romper un archivo ya escrito.

## Presets

`fragua init --preset <nombre>` **reemplaza** `.sdd/sdd.config.yaml` por `presets/<nombre>.yaml` y le añade los bloques `rutas`, `protecciones`, `figma`, `mapeos`, `memoria`, `compresion` y `control_versiones` del archivo anterior. Eso significa que las secciones `motor`, `sandbox`, `presupuesto`, `llm`, `sesion` y `perfil` del archivo anterior **se pierden** y vuelven a sus valores por defecto del código. Los presets definen `preset`, `modo`, `agentes`, `comportamiento` y `calidad`; el `modo` (`personal`, `mvp` o `producto`) fija las puertas de exigencia.

| Preset | Agentes activos | `requerir_aprobacion_plan` | `cobertura_tests_minima` |
|---|---|---|---|
| `lean` | 6 (sonnet) | `false` | 60 |
| `startup` | 13 | `true` | 75 |
| `enterprise` | 14 | `true` (y `requerir_aprobacion_tareas: true`) | 85 |

(Conteo de líneas `activo: true` en cada archivo de `presets/`.)

## Modificar la configuración

```bash
fragua config show agentes          # una sección
fragua config get sesion.modo      # una clave
fragua config set sesion.modo rapido
fragua config validate
```

`config set` cambia el valor de una clave conservando la sangría y el comentario de su línea. Si la clave falta y es una que Fragua conoce (de `llm`, `motor`, `sandbox`, `presupuesto`, `modelos`, `sesion`, `abrir` o `instalacion`), la crea dentro de su sección, o añade la sección si no estaba; las demás no se crean. `llm.api_key` no se escribe: las credenciales van en el entorno. Para fijar el proveedor: `fragua config set llm.provider ollama`. Dentro de Claude Code, `/sdd.configurar` hace lo mismo con más claves y presets. `config validate` comprueba lo descrito en [referencia-cli.md](referencia-cli.md#config), incluidas las secciones que lee la ejecución.

## No verificado

- Si el pipeline aplica `agentes.<nombre>.activo` de algún modo no determinista (por ejemplo, porque un comando le pida al modelo leerlo): no hay referencia en `commands/` más allá de `/sdd.configurar`.
- Los efectos de `forge.config.json` indicados arriba como no verificados.
- Que Claude Code aplique las claves marcadas «prompt» siempre que se ejecuta el comando: depende del modelo.
