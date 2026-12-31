# Migración de 4.2.0 a 5.0.0

> Estado: **la 5.0.0 final no existe.** Lo disponible son las betas: la primera en npm fue la `5.0.0-beta.1` (2026-12-07) y la última publicada es la `5.0.0-beta.3` (2026-12-28); la `5.0.0-beta.4`, la que describe esta copia, está preparada y sin publicar. En npm, `forja-mvp` es el paquete anterior (4.2.0 en `latest`, consultado el 2026-10-10): no contiene esta versión ni sus correcciones.
> Cabecera y nombre de las órdenes puestos al día para la beta (2026-12-05; la cabecera anterior describía la rama `feature/motor-agentico` en el commit `82815b4`).
> La 4.3.0 tampoco se publicó: quien actualiza desde 4.2.0 recibe de una vez sus cambios y los de 5.0.0. Aquí están juntos.
> Cada punto se comprobó en el código o en una prueba el 2026-10-10; la última columna dice dónde. Lo que no se pudo comprobar está marcado. Lo añadido el 2026-10-12 (punto 7.13 y las integraciones externas) se leyó en el código y en los commits, sin una migración real. **Esas comprobaciones no se han repetido enteras sobre la beta.** El 2026-12-30 se releyó en el código de la `5.0.0-beta.4` lo que toca al motor clásico (retirado), los requisitos de `fragua run` y las dependencias de Python.

Este documento lista lo que cambia **sin que toques tu configuración**. Lo nuevo que solo actúa si lo activas (implementador por turnos, `mutacion: exigir`, servidor MCP, API HTTP, memoria semántica) está en el [CHANGELOG](../CHANGELOG.md) y en [ciclo-verificado.md](ciclo-verificado.md).

## La orden de terminal es solo `fragua`

La 5.0.0 instala una única orden, `fragua`. Las órdenes `forge` y `sdd-es` se retiran: cambia en tus guiones, tareas programadas y flujos de integración continua `forge <orden>` por `fragua <orden>`. No cambian la instrucción `/forge` dentro de la herramienta de código, las variables `FORGE_*` ni el contenido de `.sdd/`. Donde esta guía diga que las órdenes antiguas siguen funcionando, vale este apartado.

## Cambios incompatibles aceptados para la beta (2026-12-03)

El dueño aceptó en conversación estos cambios (decisiones D5, D6, D7, D8 y D15 del plan de cierre). Las especificaciones siguen en borrador. Los códigos y órdenes nuevos de la rama de desarrollo no existían en 4.2.0: la columna «A quién afecta» lo dice cuando es así.

| # | Cambio incompatible | A quién afecta | Qué hacer | Dónde se comprueba |
|---|---|---|---|---|
| I.1 | **`fragua verificar` sale con 5** y veredicto `no_verificable` cuando no hay un lenguaje que se pueda verificar en aislamiento. Antes, en la rama de desarrollo, salía con 1 y veredicto `falla` | Guiones y flujos que comprueben exactamente el 1 o el texto `falla` | Trata el 5 aparte: no se ejecutó nada | spec `2026-12-04-verificar-sin-lenguaje`; `tests/verificar-sin-lenguaje.test.js` |
| I.2 | **Se retira la orden `/sdd.optimizar-memoria`** | Quien la usara | `/sdd.comprimir aplicar` (ver 8.1) | spec `2026-12-04-limpieza-del-repositorio` |
| I.3 | **Se retira la skill `compresion-tokens`** | Quien la pidiera por su nombre | Ver 8.2 | la misma spec |
| I.4 | **Falta el paquete opcional del proveedor: `fragua run` y `fragua resume` salen con 15.** El 12 vuelve a significar solo «ningún proveedor configurado» | Quien automatizara con la rama de desarrollo, donde el mismo caso salía con 12. 4.2.0 no tenía estos códigos | Trata el 15 aparte: instala el paquete que nombra el mensaje o elige otro proveedor | spec `2026-12-06-codigo-propio-sin-el-paquete-del-proveedor`; `tests/sdk-anthropic-opcional.test.js` |
| I.5 | **`fragua verificar --informe-entrega` ya no sale con 0 por generar el informe.** 0 solo si la verificación pasó, hay aprobación comprobable de la especificación y no se usó el proveedor de pruebas; 4 si falló el entorno; 1 en el resto. El informe sale y se guarda igual | Quien usara el código como «informe generado» (orden nueva respecto a 4.2.0) | Lee `resultado` e `impedimentos` con `--json`, o la salida de errores | spec `2026-12-06-informe-de-entrega-no-sale-bien-sin-aprobacion`; `tests/informe-entrega.test.js` |
| I.6 | **`fragua resume --decision` sale con 1 cuando no hay nada que decidir** (sin registro de una ejecución anterior o con todas las tareas completadas). Antes salía con 0 | Automatizaciones que lanzan la decisión sin comprobar si hay algo pendiente | Lanza `fragua resume` sin `--decision`, que sigue saliendo con 0 en esos casos | spec `2026-12-06-decision-sin-nada-que-decidir`; `tests/resume-decision-sin-nada.test.js` |

La retirada de las órdenes de terminal `forge` y `sdd-es` también es incompatible: está en el apartado anterior.

## Lo primero: ya no se puede volver al modo de 4.2.0

El motor clásico **se retiró** (ADR-92). `--motor clasico`, `motor.modo: clasico` en `.sdd/sdd.config.yaml` y `--parallel-threshold` salen con el código 7 sin ejecutar nada, y `--force` no lo cambia (`core/engine-cli.js`, función `prepararCiclo`; `tests/e2-12-motor-retirado.test.js`). Si los tienes en un guion o en la configuración, quítalos. Dejaron de funcionar en la `5.0.0-beta.3`.

Si lo que buscabas era **trabajar sin Docker**, pon `pruebas_en: equipo` en la cabecera de la especificación y apruébala con `fragua aprobar spec`. Es el mismo ciclo, pero las pruebas corren **en tu equipo, sin aislamiento**. No evita las secciones 2 y 3, solo la exigencia de Docker (1.2) y la imagen (5.5).

**Atención a la sangría.** En las secciones `motor:`, `sandbox:`, `presupuesto:`, `modelos:` y `precios:` cada clave lleva **exactamente dos espacios**. Con cuatro espacios, con uno o con una tabulación, la orden se detiene y nombra la clave y la línea (`core/ciclo/config.js`, función `leerSeccion`; `tests/config-sangria.test.js`). La sección `llm:` es distinta: ver el punto 6.1.

## 1. Requisitos que cambian

| # | Cambio | A quién afecta | Cómo evitarlo | Dónde se comprueba |
|---|---|---|---|---|
| 1.1 | **Node ≥20** (antes ≥18). `instalar.sh`, `instalar.ps1` y `fragua doctor` lo comprueban | A quien use Node 18 | No se puede: actualiza Node | `package.json` (`engines`), `cli/comandos/doctor.js` (comprobación de Node) |
| 1.2 | **`fragua run` y `fragua resume` exigen Docker en marcha salvo que la especificación aprobada diga `pruebas_en: equipo`.** Sin él salen con el código 4 y no ejecutan nada | A todos los que usen `fragua run` | `pruebas_en: equipo` en la especificación aprobada, sin aislamiento | `core/engine-cli.js` (`prepararCiclo`); `tests/ciclo-hallazgos.test.js` («sin --motor el ciclo es el modo por defecto…») |
| 1.3 | **`@anthropic-ai/sdk` pasa a ser dependencia** y se instala con el paquete. Las dependencias de ejecución son dos, `@anthropic-ai/sdk` y `acorn`: `@sqlite.org/sqlite-wasm`, que ningún módulo usaba, se retiró el 2026-12-02 (ADR-33, en propuesta). **Desde el 2026-12-04 el cliente del proveedor es dependencia opcional** (spec 2026-12-04-sdk-anthropic-opcional, borrador): se instala por defecto, pero el paquete funciona sin él con otros proveedores | A quien audite dependencias | No se puede | `package.json` |
| 1.4 | LangGraph.js ya no existe. `motor.grafo: langgraph` se acepta con un aviso y usa el motor propio | A quien lo configuró en una versión de desarrollo | Quita la clave | `core/ciclo/motores/index.js` |

## 2. El ciclo verificado es el único modo

Nada de esta sección se evita cambiando de motor: el clásico se retiró.

| # | Cambio | A quién afecta | Cómo ajustarlo sin salir del ciclo | Dónde se comprueba |
|---|---|---|---|---|
| 2.1 | Cada tarea de código se corrige hasta que sus pruebas pasan, en un contenedor Docker sin red (o en tu equipo, si la especificación aprobada dice `pruebas_en: equipo`), en lugar de ejecutarse una sola vez | A todos | — | `core/ciclo/config.js` (`modo: 'ciclo'`) |
| 2.2 | **Solo JavaScript/TypeScript, Python y Go.** Con otro lenguaje no empieza (código 1) y lo explica | Proyectos en Java, Rust, C#, Ruby, PHP… | No hay alternativa dentro del ciclo | `core/sandbox/preparar-imagen.js` (`comprobarProyecto`) |
| 2.3 | **Solo en la etapa `code`.** Desde `tasks` avanza solo; en cualquier otra etapa no empieza | Quien lanzaba `fragua run` en otra etapa | `--force` | `core/engine-cli.js` (`prepararCiclo`) |
| 2.4 | **Tope de gasto de 2,00 USD por sesión**, con cambio a un modelo más barato al llegar a 1,50 USD. Al llegar al tope no se inicia ninguna llamada más y la tarea espera tu decisión | Sesiones largas o con modelos caros | `presupuesto.tope_usd` y `presupuesto.umbral_degradacion_usd`, o la variable `FORGE_BUDGET_USD` | `core/ciclo/config.js` (`presupuesto`) |
| 2.5 | **Códigos de salida nuevos:** 3 (hay tareas que esperan tu decisión), 4 (Docker no disponible) y 7 (la configuración pide algo que no se admite, como el motor clásico) | Scripts y CI que solo distinguen 0 y 1 | Trata el 3, el 4 y el 7 aparte | `core/engine-cli.js` (`SALIDA`) |
| 2.6 | Como mucho 5 ejecuciones de pruebas por tarea; después, la tarea se pausa (`iteraciones`) | Tareas difíciles | `motor.max_iteraciones`, o `fragua resume --decision continuar --iteraciones-extra N` | `core/ciclo/config.js` |
| 2.7 | Las tareas de código se ejecutan de una en una, y una tarea en revisión detiene la ejecución | Quien contaba con paralelismo | — | `CHANGELOG.md` (4.3.0); no lo comprobé de nuevo en el código |
| 2.8 | Un solo ciclo a la vez por proyecto: el segundo se rechaza mientras el primero siga en marcha | Quien lance dos `fragua run` | — | `core/ciclo/candado.js` |
| 2.9 | Los agentes ya no pueden escribir donde quieran: lo vetado (`.git`, `.sdd`, secretos…) se rechaza, y un cambio en dependencias o en configuración que otras herramientas ejecutan solas (`package.json`, `requirements*.txt`, `.github/`, `conftest.py`, `*.config.js`, `jest.setup.*`, `__mocks__/`, `Makefile`, `Dockerfile`, `AGENTS.md`…) **no se aplica y pausa la tarea** (`dependencias`) | Tareas que necesitan añadir una dependencia o tocar configuración | Hazlo tú y continúa, o decide en la pausa | `core/ciclo/protocolo-archivos.js`; `tests/ciclo-protocolo.test.js` |
| 2.10 | `protecciones.no_tocar_archivos` de `sdd.config.yaml` se aplica de verdad: esas rutas ni se leen ni se escriben. Si la lista no se entiende, el ciclo no empieza | Quien tenga esa sección con un formato que no sea `- "patrón"` o `["a", "b"]` | Corrige el formato | `core/ciclo/config.js` (`leerRutasProtegidas`) |

## 3. Cuándo te pide una decisión (y antes no)

En todos los casos `fragua run` termina con el código 3 y `fragua resume` muestra el motivo sin gastar nada.

| # | Cambio | A quién afecta | Cómo desactivarlo | Dónde se comprueba |
|---|---|---|---|---|
| 3.1 | **Rojo obligatorio.** Si las pruebas recién escritas pasan sin que exista la implementación, el agente de pruebas las reescribe una vez (una llamada más, que cuenta para el tope). Si vuelven a pasar, la tarea se pausa con `pruebas_no_fallan` y no se llama al implementador | Tareas sobre código que ya existe: refactors, pruebas para código heredado | **No hay interruptor global.** Por tarea: `"parte_de_codigo_existente": true` en su definición (`.sdd/estado-tareas.json`, el `.estado-tareas.json` de la spec o el archivo de `--tasks`) | `core/ciclo/nodos.js` (nodo `qa`); `tests/ciclo-rojo-obligatorio.test.js` |
| 3.2 | **Sin progreso.** Tres ejecuciones fallidas seguidas con la misma salida pausan la tarea (`sin_progreso`) en la tercera, no en la quinta | Tareas que repiten el mismo fallo | `motor.sin_progreso: 0` | `core/ciclo/config.js`; `tests/ciclo-sin-progreso.test.js` |
| 3.3 | **Éxito sospechoso.** Un código de salida 0 no basta: sin ninguna prueba pasada en la salida, con menos pruebas informadas que escritas, o con `process.exit`/`sys.exit` al cargarse el código, la tarea se pausa (`exito_sospechoso`) | Ejecutores de pruebas cuya salida Fragua no sabe contar | No se desactiva. `fragua resume --decision aceptar` | `core/ciclo/sospecha.js`; `tests/sospecha-conteo.test.js` |
| 3.4 | **Python sin pruebas encontradas** (código de salida 5 al escribirlas): se pausa con la explicación, sin gastar iteraciones | Proyectos Python que acaban en `unittest discover` | Declara `pytest` (ver 4.1) | `core/ciclo/nodos.js` (`sinPruebasEjecutadas`) |
| 3.5 | Una respuesta de un proveedor de pago **sin datos de consumo**, o con tokens que no sean enteros mayores o iguales que cero, es un error y lleva a revisión. Antes un NaN o un negativo dejaban el tope sin efecto | Proveedores compatibles o intermediarios que no informan bien del consumo | No se desactiva | `core/libro-costos.js`; `tests/puesta-al-dia-revision.test.js` |
| 3.6 | Un agente que no devuelve el formato pedido, tras un reintento, pausa la tarea (`salida_invalida`) | Modelos que cortan la respuesta: en modo de bloque, un archivo muy largo no cabe en la salida | `motor.implementador: turnos` (opcional, solo Anthropic) | `evidencia-2026-10-09.md`, ejecución 18 |

## 4. Proyectos Python

| # | Cambio | A quién afecta | Cómo evitarlo | Dónde se comprueba |
|---|---|---|---|---|
| 4.1 | **pytest tiene que estar en `requirements.txt`** (o en `uv.lock` o `poetry.lock`, desde la beta.4). El contenedor solo instala lo que declara ese archivo. Si el proyecto se prueba con pytest (por `pytest.ini`, `conftest.py`, `setup.cfg`, `tox.ini`, `pyproject.toml` u otro archivo de requisitos) y `requirements.txt` no lo instala, **el ciclo no empieza** y dice qué añadir. Vale una línea `pytest` o un plugin que lo trae (`pytest-cov`, `pytest-django`…); `pytest-runner` no | Proyectos con pytest solo en `requirements-dev.txt` o en `pyproject.toml` | Añade `pytest` a `requirements.txt` | `core/pytest-deteccion.js`; `tests/validacion-modelo-real.test.js`; `evidencia-2026-10-09.md`, ejecución 14 |
| 4.2 | **Las dependencias solo se leen de `requirements.txt`** (desde la beta.4, también de `uv.lock` y `poetry.lock`). Un proyecto que las declara solo en `pyproject.toml` se rechaza antes de empezar | Proyectos con `pyproject.toml` y sin ninguno de esos archivos | Añade un `requirements.txt`, `uv.lock` o `poetry.lock` | `core/sandbox/preparar-imagen.js` (`comprobarProyecto`) |
| 4.3 | La detección de pytest lee líneas reales, no subcadenas: se detectan más proyectos que en 4.2.0 (antes solo `pytest.ini` y `pyproject.toml`) | Proyectos que en 4.2.0 se probaban con `unittest discover` | — | `core/pytest-deteccion.js` (`usaPytest`) |

## 5. Tiempo y gasto

| # | Cambio | A quién afecta | Cómo desactivarlo | Dónde se comprueba |
|---|---|---|---|---|
| 5.1 | **Medición de las pruebas por mutación, en modo `informar`.** Tras cada pase se ejecutan las pruebas una vez más sin cambios y luego una vez por cada cambio pequeño en el código (10 como mucho, más los que sustituyen a los no concluyentes), con un tope de 300 s. **No llama a ningún modelo ni cambia el resultado de la tarea; cuesta tiempo.** Medido solo en un proyecto JavaScript mínimo con Docker Desktop en Windows: entre 40 y 67 s para 9 cambios. Esa medición es de octubre: desde la beta.4 todas las ejecuciones usan un solo contenedor, y con 10 cambios en un proyecto Node mínimo, en Windows, se pasó de unos 77 s a unos 28 s ([CHANGELOG](../CHANGELOG.md)). En un proyecto real cada cambio cuesta lo que tarde su suite; no está medido | Todas las tareas que terminan bien | `motor.mutacion: no` | `core/ciclo/config.js` (`mutacion: 'informar'`); `pruebas-confiables/verificacion.md` («Tiempo de la medición») |
| 5.2 | **Caché de prompts activa con Anthropic.** La petición lleva `cache_control` en el prompt de sistema. El gasto calculado separa entrada normal, guardada (1,25 veces el precio de entrada) y reutilizada. Una tarea de una sola llamada paga algo más por la parte fija. Los demás proveedores no cambian | Quien use el proveedor de Anthropic | `llm.cache: false` | `core/llm-providers/anthropic-provider.js`; `tests/cache-prompts.test.js` |
| 5.3 | **Cambia el gasto calculado.** La lista de precios se rehízo el 2026-10-09 con la tarifa publicada: `claude-opus-4-8` pasa de 15/75 a 5/25 USD por millón y `claude-haiku-4-5-20251001` de 0,80/4 a 1/5. Un modelo sin precio se cobra al más caro de la lista, ahora 10/50 (antes 15/75) | Quien compare gasto entre versiones o use un modelo que no esté en la lista | Fija tus precios en `precios:` | `core/precios.js` |
| 5.4 | Un `precios:` o un `modelos:` mal escrito (precio no numérico, negativo, sin su pareja; nivel desconocido) impide empezar | Quien añada esas secciones | Corrige la clave que nombra el mensaje | `core/ciclo/config.js` (`leerPrecios`, `leerModelos`) |
| 5.5 | La primera ejecución de un proyecto con dependencias prepara una imagen de Docker **con red**. En Go tarda alrededor de 90 s | Primera ejecución de cada proyecto | — | `docs/ciclo-verificado.md` («Requisitos»); no lo medí |
| 5.6 | (Histórico: solo afectaba al modo clásico, ya retirado) El prompt de sistema pone el contrato de salida antes que el estado. El contenido es el mismo; cambia el orden | Quien compare respuestas entre versiones | No se desactiva | `puesta-al-dia/verificacion.md` («Compatibilidad») |
| 5.7 | **Cambia el comportamiento y el coste (spec `2026-12-02-modelos-vigentes`, borrador).** Con Anthropic, `alto`/`opus`, `medio`/`sonnet` y `economico`/`haiku` resuelven ahora a `claude-opus-5-5`, `claude-sonnet-5-5` y `claude-haiku-5-5` (antes `claude-opus-4-8`, `claude-sonnet-4-6` y `claude-haiku-4-5-20251001`). El precio por token publicado baja en los tres niveles, pero **no se midió** cuántos tokens gasta cada modelo nuevo en el ciclo ni si rinde igual. Haiku 5.5 cobra cinco veces más por encima de 100 000 tokens de entrada y Fragua no lo contempla | Quien use Anthropic sin fijar `modelos:` | Fija los anteriores: `modelos:` con `alto: claude-opus-4-8`, `medio: claude-sonnet-4-6` y `economico: claude-haiku-4-5-20251001` (siguen en la lista de precios) | `core/llm-providers/anthropic-provider.js`; `tests/modelos-vigentes.test.js`; `fragua doctor` |

## 6. Configuración que antes se ignoraba y ahora impide empezar

| # | Cambio | A quién afecta | Cómo evitarlo | Dónde se comprueba |
|---|---|---|---|---|
| 6.1 | **Sangría estricta en `llm:`.** Una clave con un solo espacio o con tabulación, o la sección escrita entre llaves (`llm: { … }`), da un error que nombra la línea. Antes la clave se ignoraba en silencio. Con dos o más espacios se lee bien | Configuraciones con esa sangría | Usa dos espacios o más, sin tabulaciones | `core/llm-providers/index.js` (`leerConfigLlm`); comprobado el 2026-10-10 con 1, 2 y 4 espacios, tabulación y llaves |
| 6.2 | Un `motor.modo`, `motor.grafo` o `motor.embeddings` no válido impide empezar. `motor.modo: clasico` también: sale con 7 | Configuraciones con un valor mal escrito | Corrige el valor | `core/ciclo/config.js` |
| 6.3 | `motor.mutacion`, `motor.sin_progreso`, `motor.implementador`, `motor.nivel_maximo` y los topes numéricos se validan: un valor mal escrito impide empezar, con un mensaje que nombra la clave | Configuraciones nuevas con un error | Corrige el valor | `core/ciclo/config.js` |
| 6.4 | `sandbox.runtime` (clave nueva): cualquier valor distinto de `runc` exige estar en la variable de entorno **`FORGE_RUNTIMES_PERMITIDOS`** (lista separada por comas). Si no, el ciclo, `fragua doctor` y `ejecutar_pruebas` del servidor MCP lo rechazan (código 4) | Solo quien configure `sandbox.runtime` | Define la variable en tu equipo, o quita la clave | `core/sandbox/politica.js` (`runtimePermitido`); `tests/sandbox-runtime.test.js` |
| 6.5 | **Formas del archivo que antes hacían desaparecer una sección o una clave ahora detienen la orden**: sección entre llaves, con ancla o referencia, con otras mayúsculas, repetida, sangrada o partida por una línea metida en medio; en `motor`, `sandbox` y `presupuesto`, clave que no existe, repetida, sin valor o con un número no válido (`tope_usd: 0,10`); `llm.Provider` o `llm.base-url`; archivo ilegible o llamado `sdd.config.yml` | Configuraciones con alguna de esas formas | Corrige la línea que nombra el mensaje (`fragua config validate` las lista) | `core/config-proyecto.js`; `tests/config-proyecto.test.js` |

## 7. `fragua init`, hooks y tareas

| # | Cambio | A quién afecta | Cómo evitarlo | Dónde se comprueba |
|---|---|---|---|---|
| 7.1 | **`fragua init` no escribe a través de enlaces simbólicos ni uniones.** Si `CLAUDE.md`, `AGENTS.md`, `.claudeignore`, `.sdd/`, `.claude/` o algo dentro de ellos es un enlace, se avisa y no se escribe | Quien tenga `CLAUDE.md` enlazado a otro archivo: **ya no se actualiza** | Sustituye el enlace por el archivo, o actualízalo a mano | `core/escritura-segura.js`, `cli/index.js`; `tests/puesta-al-dia-revision.test.js` |
| 7.2 | `fragua init` **crea `AGENTS.md`** en el proyecto. Si ya existe no lo toca y deja la propuesta en `.sdd/AGENTS.propuesto.md` | Todos los que ejecuten `fragua init` | Borra el archivo si no lo quieres | `cli/comandos/instalar.js`; `tests/agents-md.test.js` |
| 7.3 | `fragua init` copia también `guardian/shared/config.js` y los envoltorios `.sh` (en 4.2.0 los hooks instalados fallaban al importar) | Todos | — | `tests/saneamiento.test.js` («fragua init instala hooks que cargan») |
| 7.4 | **La guarda de escritura** (hook `pre-tool-guard.js`) bloquea además cualquier escritura cuyo contenido incluya un término de la sección `## Patrones prohibidos` de un ADR **aceptado** de `.sdd/arquitectura/`. Esos términos no se aplican al escribir dentro de `.sdd/` | Proyectos con ADR en `.sdd/arquitectura/` que tengan esa sección | Quita el término de la sección | `guardian/pre-tool-guard.js` (`cargarPatronesDeArquitectura`); `tests/guarda-adr-arquitectura.test.js` |
| 7.5 | El `.mcp.json` del plugin fija `@playwright/mcp@0.0.83` (antes `@latest`) | Quien use ese servidor a través del plugin | Edita tu `.mcp.json` | `.mcp.json` |
| 7.6 | `fragua run` y `fragua resume` leen también las tareas de la spec activa (`.sdd/especificaciones/<id>/.estado-tareas.json`), no solo `.sdd/estado-tareas.json` | Quien tenga tareas en los dos sitios: manda `.sdd/estado-tareas.json` | — | `core/tareas.js`; `tests/saneamiento.test.js` |
| 7.7 | (Histórico: el modo clásico se retiró) El modo clásico se negaba a ejecutar si alguna sesión tiene tareas del ciclo sin terminar (el código de un modelo estaría en tu proyecto y se ejecutaría en tu equipo) | Quien alterne los dos modos | Ya no aplica | `tests/ciclo-hallazgos.test.js` («M4…») |
| 7.8 | `fragua resume` reanuda con el ciclo una tarea que tiene puntos de guardado del ciclo. Pedir el clásico sale con 7 | Quien pidiera el clásico al reanudar | Quita `--motor clasico` | `tests/ciclo-hallazgos.test.js` |
| 7.9 | Un flag sin valor ya no se come al siguiente; un error sale con mensaje y código 1, no con traza; `fragua resume --decision` sin tareas esperando, o `--tarea` sin identificador, se rechazan | Scripts que dependían del comportamiento anterior | — | `docs/ciclo-verificado.md` («Cambios en el modo clásico»); no lo comprobé de nuevo |
| 7.10 | Los agentes leen el `sdd.config.yaml` del proyecto indicado con `--cwd`, y el interruptor de circuito escribe en ese proyecto, no en el directorio actual | Quien use `--cwd` | — | `tests/saneamiento.test.js` («forzarNivel persiste en cwd…») |
| 7.11 | La etapa del proyecto se entiende también si la escribieron los comandos `/sdd.*` (`fase_actual`, `especificacion_activa`) | — | — | `core/state-machine.js`; `tests/saneamiento.test.js` |
| 7.12 | `fragua status`, `step`, `validate` y `reset` vuelven a funcionar (en 4.2.0 fallaban con «dist/core/ no encontrado») | Todos | — | `tests/saneamiento.test.js` («fragua status funciona sin dist/») |
| 7.14 | **`fragua init` sin opciones instala el perfil `esencial`** (seis comandos: `forge`, `sdd.especificar`, `sdd.planificar`, `sdd.tareas`, `sdd.implementar`, `sdd.estado`) y una configuración con los agentes del preset lean en sonnet. Desde 2026-12-04 (ADR-55, propuesta) trae además solo esos seis agentes, las nueve skills que los comandos usan y una configuración corta (ADR-24, 2026-11-09; rama `fase-2-puerta-de-entrada`). En 4.2.0 y en 5.0.0 hasta esa fecha se instalaban los 39 comandos | Instalaciones **nuevas** que esperen todos los comandos en el menú `/`. Las existentes no cambian: `update` no borra nada | `fragua init --perfil completo`, o `fragua config set instalacion.perfil completo && fragua update` | `core/instalacion/perfiles.js`; `tests/instalacion-integraciones.test.js` («F3 — perfiles») |
| 7.13 | **`fragua init` y `fragua update` salen con código 1 y dicen qué faltó** cuando se niegan a escribir (por un enlace, un destino que no es lo esperado o un archivo en uso); ya no imprimen «instalado» o «actualizado» en ese caso. Con `--global`, `~/.claude/commands`, `agents`, `skills` y `hooks` pueden ser una unión que creaste tú (típico: un repositorio de dotfiles) y Fragua escribe en su destino, avisándolo; en un proyecto no se sigue ningún enlace. `init` escribe con un temporal y `rename`, y no lee a través de enlaces | Scripts que den por bueno el código 0 de `init`; quien tenga enlaces en el proyecto | Quita el enlace o copia a mano `commands/`, `agents/`, `skills/` y `guardian/` | `tests/escritura-global.test.js` (N-04, N-05, N-07, N-08, N-13, N-14) |

## 8. Órdenes y skills retiradas

Los puntos 8.1 y 8.2 son **cambios incompatibles** aceptados por el dueño (I.2 e I.3).

| # | Cambio | A quién afecta | Cómo evitarlo | Dónde se comprueba |
|---|---|---|---|---|
| 8.1 | **Se retira la orden `/sdd.optimizar-memoria`**, que era un alias | Quien la tenga en un guion o por costumbre | Usa `/sdd.comprimir aplicar`, que hace lo mismo. `fragua update` no borra la copia ya instalada (`update` y `fragua doctor` la nombran): quítala a mano si no la quieres | spec `2026-12-04-limpieza-del-repositorio` (en borrador) |
| 8.2 | **Se retira la skill `compresion-tokens`**, que ya estaba declarada obsoleta y solo redirigía | Quien la pidiera por su nombre | Para el contexto y el presupuesto, el hook de contexto; para la memoria, `fragua memoria consultar` y `/sdd.comprimir`. La copia ya instalada tampoco se borra sola; `fragua update` y `fragua doctor` la nombran | la misma spec |
| 8.3 | **Salen restos sin uso**: el guion `bin/comprimir.sh`, las plantillas `dependencias-mapa.md`, `estructura-mapa.md` e `index-especificaciones.md`, y el servidor experimental de Figma, que solo estaba en el repositorio | Quien ejecutara el guion o arrancara ese servidor desde una copia del repositorio | Para comprimir, `/sdd.comprimir`; para Figma, el MCP de Figma de tu herramienta. Las plantillas ya copiadas en `.sdd/plantillas/` se quedan donde están; `fragua update` y `fragua doctor` las nombran | la misma spec |

## Lo que no cambia si no lo activas

- El implementador sigue trabajando en modo de bloque (`motor.implementador: bloque`). El modo por turnos es opcional.
- La medición por mutación nunca bloquea una tarea con el valor por defecto. Solo `motor.mutacion: exigir` puede pausarla.
- No se usa ningún mecanismo de aislamiento distinto del de Docker por defecto.
- `fragua mcp` y `fragua api` no arrancan solos.
- **Las integraciones externas con GitHub, GitLab y Jira no cambian nada.** Están apagadas por defecto: sin la sección `integraciones:` en `sdd.config.yaml`, o con todo `apagado`, no se abre ninguna conexión, no se lee ninguna variable de entorno de tokens y `fragua run`, `fragua resume`, el servidor MCP y la API HTTP se comportan igual. No hay nada que migrar ni que desactivar. Además, el subcomando `fragua integraciones` existe (ver [referencia-cli.md](referencia-cli.md#integraciones)) pero solo actúa si activas la sección. Ver [integraciones-externas.md](integraciones-externas.md).

## Comprobar que tu configuración se lee como esperas

1. `fragua doctor`: Node, proveedor, clave, Docker (siempre; distingue no instalado de no arrancado) y, si lo hay, `sandbox.runtime`. Termina con «Siguiente paso» (`cli/comandos/doctor.js`).
2. `fragua status`: sesión, gasto, mecanismo de aislamiento configurado y, tras una ejecución, la puntuación de mutación de cada tarea. Si pusiste `mutacion: no` y aparece una puntuación, la clave no se está leyendo: revisa la sangría.
3. Con una tarea pequeña, `fragua run` y después `fragua resume` sin más: muestra el motivo de cualquier pausa sin gastar.

## Lo que este documento no cubre

- No se ha ejecutado una migración real de un proyecto de 4.2.0 a esta rama. La lista sale de leer el código, las pruebas y el CHANGELOG.
- La comparación se hizo contra lo que el CHANGELOG dice de 4.2.0, no contra el paquete 4.2.0 publicado.
- Los límites conocidos de cada cambio están en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
