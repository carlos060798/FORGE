# Primeros pasos con Fragua

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> Tipo: Tutorial
> Última revisión: 2026-12-30 (requisitos, instalación, «Lo que añade la 5.0.0-beta.4» y datos, contra el código). El 2026-12-06 se ejecutaron en Windows 11 con Node 24.20, en carpetas temporales nuevas, las órdenes de terminal que no llaman a un modelo: `fragua init`, `fragua doctor`, `fragua status`, `fragua aprobar spec` (sin especificación) y `fragua run` (sin proveedor). **No se ejecutó** el recorrido del apartado 3 dentro de Claude Code ni de Codex CLI, ni ninguna llamada a un modelo: lo que se dice de él sale del código y de la ayuda de la orden.

> El archivo se llama `PRIMEROS-15-MINUTOS.md` por su objetivo, **no por una medición**: es un tiempo estimado, no medido. Nadie ha medido cuánto tarda este recorrido.

> Para una persona sola, que ya usa una herramienta de código en terminal y sabe leer una salida de pruebas, en Windows 10 u 11 (la única plataforma admitida en esta versión; Linux es **experimental** y macOS está **sin probar**: ver [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md); idioma: solo español). Herramientas objetivo: **Claude Code y Codex CLI**; las demás son experimentales o no se han probado en una sesión real ([USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md)). **Ninguna, tampoco estas dos, está probada de extremo a extremo con un modelo.** Es una **beta pública experimental**; estado real del proyecto: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

**Dónde se escribe cada orden.** Cada paso lo dice: **TERMINAL** (PowerShell o el Símbolo del sistema) o **CHAT de la herramienta** (Claude Code o Codex CLI abiertos en la carpeta del proyecto). Las órdenes `/sdd.*` no funcionan en la terminal, y `fragua aprobar spec` no funciona en el chat.

## 0. Qué necesitas

| Requisito | Cómo comprobarlo | Si falta |
|---|---|---|
| Node ≥ 20 | `node --version` | https://nodejs.org (LTS) |
| Docker Desktop (**opcional**) | `docker version` | https://www.docker.com/products/docker-desktop/ . Hace falta si la especificación dice `pruebas_en: docker` o no declara el campo. El comando `/sdd.especificar` propone `pruebas_en: equipo` si no eliges, y entonces las pruebas corren en tu equipo, sin aislamiento y con tus permisos |
| Clave de Anthropic en el entorno (el único proveedor probado con llamadas reales; con OpenAI, Gemini u Ollama, solo contra servidores falsos, hace falta la clave de ese proveedor) | `echo $env:ANTHROPIC_API_KEY` (PowerShell) | El ciclo llama al modelo con esta clave: es un gasto **aparte de tu suscripción** a Claude Code o a Codex CLI. Solo para esa ventana: `$env:ANTHROPIC_API_KEY = "..."`. Persistente en Windows: `setx ANTHROPIC_API_KEY "..."` y abre una terminal nueva (la actual no la ve). Nunca va en archivos del proyecto. Sin ningún proveedor elegido (ni clave ni `llm.provider`), `fragua run` y `fragua resume` salen con el código 12; con el proveedor fijado pero sin su clave, con el 6. En los dos casos, sin llamar a ningún modelo |
| Tope de gasto en la consola del proveedor | Panel de límites de tu cuenta de Anthropic | Ponlo **tú**: el tope de Fragua (2 USD por sesión) es una estimación propia que se detiene sola, no contrastada con ninguna factura; no es el límite real de la tuya, aunque vale para todas las llamadas del ciclo (G-11 en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md)) |
| Claude Code o Codex CLI | `claude --version` o `codex --version` | https://claude.com/claude-code . Con Codex CLI, instala con `fragua init --integracion codex` |
| Un proyecto en JavaScript/TypeScript, Python o Go | `package.json`, `pyproject.toml` o `go.mod` | Son los lenguajes que el ciclo verificado sabe probar |

## 1. Instalar

**Dónde:** TERMINAL. Todas las vías, la verificación y sus límites: [INSTALAR.md](INSTALAR.md).

> **En Windows, antes de copiar órdenes:** con la configuración que trae Windows, PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` donde dice `npm` y `fragua.cmd` donde dice `fragua`, o usa el **Símbolo del sistema** (búscalo como `cmd` en el menú Inicio). No hace falta cambiar la seguridad de tu equipo.

En npm está la `5.0.0-beta.3`, del 2026-12-28. Solo si `npm view fragua version` responde con un número y `npm view fragua repository.url` nombra `carlos060798/FORGE`, instala con `npm install -g fragua@beta`. Si responde `E404`, no está publicado.

Desde el repositorio se instala la versión de la rama que descargues. Si `fragua --version` responde `5.0.0-beta.1`, no la uses: tiene un [problema de seguridad](../SECURITY.md#carpetas-ajenas). Línea por línea:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd <tu-proyecto>
fragua init
```

**En Windows:** los comandos de esta página están escritos para PowerShell. Si tu carpeta tiene espacios o letras como la ñ (por ejemplo `C:\Users\Ana María\mis proyectos`), pon la ruta entre comillas: `cd "C:\Users\Ana María\mis proyectos"`; se comprobó que `init`, `doctor`, `status`, `config` y `comprobar-sitio` funcionan en una carpeta temporal con espacio y ñ en el nombre. Por defecto el asistente propone correr las pruebas en tu propio equipo, **sin aislamiento**: el código que escribe el modelo se ejecuta con tus permisos; para aislarlo, elige `pruebas_en: docker`. Si eliges `pruebas_en: docker`, Docker Desktop debe estar en modo de contenedores **Linux** (el modo por defecto). Si prefieres Git Bash, los mismos comandos valen, con `export` en lugar de `$env:` para las variables. Rutas de más de 260 caracteres: no verificado.

¿Quieres ver antes el recorrido, sin clave ni gasto? En la carpeta que clonaste: `npm run demostracion` (sin modelo real; el ciclo necesita Docker). [Qué enseña](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto).

Si no eres técnico y lo que quieres es una página web sencilla, existe un camino más corto que no necesita Docker ni clave: [CAMINO-LIGERO.md](CAMINO-LIGERO.md).

`fragua init` pregunta primero si quieres una página sencilla o un programa: para este recorrido, un programa (pulsar Intro vale).

**Qué deberías ver** tras `fragua init`: una pantalla corta que empieza por «✓ Fragua instalado para …», lo que quede por comprobar o hacer, y tu hoja de ruta. Con `fragua init --detalle` (o `--ruta tecnico`) sale todo: hooks del guardián, skills, comandos, agentes, servidor MCP declarado, `.sdd/` y `AGENTS.md`, con dos avisos que no son un fallo: que `fragua` debe estar en el PATH para el servidor MCP y que su aprobación está pendiente en la herramienta. Tu salida variará.

`fragua init` sin opciones instala la ruta **guiada**. Su base es el **perfil esencial**: seis comandos, los seis agentes activos de su configuración y las siete skills que esos comandos usan, con una configuración corta, sin las secciones del perfil completo; los agentes son los del preset *lean*, todos en nivel medio. La ruta guiada añade encima el diseño (`/sdd.diseñar`, sus roles y sus skills). Para todo (38 comandos, 18 agentes, 42 skills y la configuración completa): `fragua init --ruta tecnico`. Para más exigencia: `--modo mvp` o `--modo producto` (antes, `--preset startup` y `--preset enterprise`).

**`mvp` (`startup`) y `producto` (`enterprise`) nacen con requisitos sin cumplir:** exigen declarar una puerta de seguridad (`puertas.seguridad`, en `.sdd/sdd.config.yaml`) y probar en contenedor (Docker). Hasta declarar la puerta, `fragua run` y `fragua verificar` no dan nada por bueno, y `producto` aún no está soportado del todo. Para empezar, quédate con el valor por defecto.

## 2. Comprobar el entorno

**Dónde:** TERMINAL, en la carpeta del proyecto.

```bash
fragua doctor
```

**Qué deberías ver:** una lista por apartados con `✓` y `⚠`, una línea «Diagnóstico OK — sin problemas críticos» o «N problema(s) detectado(s). Revisa arriba.» y la sección final «Siguiente paso»: `/forge` en la ruta guiada, o el camino de cinco comandos en la técnica. Tu salida variará. Lo que importa: Node, la clave, Docker y «Siguiente paso». Si Docker está instalado pero cerrado, el diagnóstico te lo dice y te pide abrir Docker Desktop.

Tres límites: sale con código 0 aunque encuentre problemas (`--estricto` sale con 1); **si hay una clave en tu entorno hace una llamada mínima real al modelo**, que es un gasto pequeño; y comprueba el guardián con eventos simulados, no que tu herramienta lo cargue.

## 3. El camino de cinco comandos

**Dos maneras.** La ruta guiada, la que instala `fragua init`, empieza por `/forge`: el asistente prepara contigo la especificación, el plan y las tareas, y firmas todo junto, una sola vez. Lo que sigue es la vía técnica (`fragua init --ruta tecnico`): cada paso lo llevas tú y firmas dos veces, la especificación y, después, el plan y las tareas.

**Dónde:** CHAT de la herramienta, salvo las aprobaciones y `fragua resume`, que van en la TERMINAL (la columna «Qué haces tú» lo dice). Abre Claude Code dentro del proyecto y escribe, en este orden. En Codex CLI las mismas órdenes son skills: `$sdd-especificar`, `$sdd-planificar`, `$sdd-tareas`, `$sdd-implementar` y `$sdd-estado` ([USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md)).

**A partir del paso 4 se gasta dinero** de tu clave de API.

| Paso | Comando | Qué pasa | Qué haces tú |
|---|---|---|---|
| 1 | `/sdd.especificar "una idea en una frase"` | Escribe una especificación en `.sdd/especificaciones/<fecha-id>/spec.md`: qué y por qué, sin tecnología. Si no hay constitución (el perfil esencial no trae `/sdd.constitucion`), crea una **provisional** en `.sdd/memoria/constitucion.md`, marcada «BORRADOR — sin ratificar»: no es una ratificación | **La lees y la apruebas** desde una terminal real: `fragua aprobar spec`. Te pide teclear un código que ves en pantalla. Sin esto no se puede planificar. Ratificar la constitución es cosa tuya, más adelante (`/sdd.constitucion`, perfil completo) |
| 2 | `/sdd.planificar` | Plan técnico a partir de la spec aprobada | Lo revisas. Si no te gusta, lo dices y se rehace |
| 3 | `/sdd.tareas` | Lista de tareas pequeñas, cada una con sus criterios | Nada, salvo quitar lo que no quieras |
| 4 | `/sdd.implementar` | **El ciclo:** un agente escribe pruebas que fallan y otro escribe el código sin poder tocar las pruebas. Corren donde dice la especificación: en tu equipo (`pruebas_en: equipo`, sin aislamiento) o en un contenedor Docker sin red (`pruebas_en: docker`, o si no declara el campo). Decide el código de salida de las pruebas, no el modelo | **Antes** vuelves a ejecutar `fragua aprobar spec` en tu terminal: tu firma cubre también el plan y las tareas, con Docker o en tu equipo. Después esperas. El ciclo se **pausa** y te pregunta cuando no puede seguir solo: dependencia nueva, cambio de configuración, demasiadas iteraciones, tope de gasto |
| 5 | `/sdd.estado` | Dónde va el proyecto, qué tarea está en revisión y por qué | Decides: `fragua resume` para continuar o corregir a mano |

**Qué deberías ver:** depende del modelo, así que no hay una salida fija que enseñar. Lo que sí es fijo: tras el paso 1 existe `.sdd/especificaciones/<fecha-id>/spec.md`; `fragua aprobar spec` enseña un resumen en lenguaje claro de lo que vas a firmar (en la técnica o con `--detalle`, el texto exacto y su SHA-256) y quién aprueba, y pide teclear un código; cuando el ciclo se pausa, la terminal dice «N tarea(s) esperan tu decisión:» y sale con código 3. Tu salida variará.

Para retomar en otra sesión: `/sdd.implementar continuar`. Para ver el estado desde la terminal: `fragua status` (recién instalado dice «Paso 1 de 5 — Idea» y «Siguiente paso: /forge» en la ruta guiada y «Siguiente paso: /sdd.especificar» en la técnica).

## 4. Si falla, y las pausas

Una pausa no es un fallo: el ciclo se detiene cuando no puede seguir solo, y mientras no decidas no se gasta nada. Los textos entre comillas son los de la ruta técnica; en la guiada, la terminal te dice qué pasó, por qué y qué hacer, y añadiendo `--detalle` a la orden sale también el texto técnico (`core/lenguaje-claro.js`, `core/engine-cli.js`, `core/llm-providers/errores.js`, `core/state-machine.js`, `cli/comandos/aprobar.js`).

| Síntoma | Causa | Arreglo |
|---|---|---|
| `fragua run` o `fragua resume` salen con código **12**: «No hay proveedor de modelos configurado ni credencial: no se llamó a ninguno y Fragua no elige por ti.» | No hay ni clave ni `llm.provider` | Define la clave en tu entorno, o `fragua config set llm.provider <anthropic\|openai\|ollama\|gemini>` |
| Salen con código **6**: «Falta la clave del proveedor de modelos "anthropic": ANTHROPIC_API_KEY no está definida. No se llamó a ningún modelo.» | El proveedor está fijado, pero falta su clave | Define la clave en tu entorno (apartado 0) y abre una terminal nueva si usaste `setx` |
| Salen con código **4**: «El ciclo verificado no ejecuta código generado fuera del entorno aislado.» y «Arranca Docker y vuelve a intentarlo.» | La especificación pide Docker (o no dice nada) y Docker no responde | Abre Docker Desktop. O pon `pruebas_en: equipo` en la cabecera de la especificación y apruébala de nuevo (`fragua aprobar spec`): las pruebas correrán en tu equipo, sin aislamiento |
| «⚠ Todavía no hay ninguna spec que aprobar: falta .sdd/estado.json.» | Ejecutaste `fragua aprobar spec` antes de escribir la especificación | Escribe antes `/forge` en el chat (`/sdd.especificar` en la vía técnica) |
| «Aprobar exige un terminal interactivo real (…)» | Lanzaste la aprobación desde el chat o desde un guion | Ejecútala tú en una terminal: no hay opción que lo salte |
| «La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec» | Falta tu aprobación, o la especificación cambió después de aprobarla | `fragua aprobar spec` en la terminal |
| Código **3** y «N tarea(s) esperan tu decisión:» con «el implementador propone cambiar las dependencias del proyecto» | El modelo quiso añadir un paquete. No se aplica solo | Añádelo tú si lo quieres y `fragua resume --decision continuar` |
| … con «se alcanzó el máximo de ejecuciones sin que las pruebas pasen» o «las pruebas fallan igual varias veces seguidas: puede que estén rotas (mira el detalle)» | Las pruebas siguen en rojo tras varios intentos | Mira la salida en `.sdd/motor/`; a veces la especificación era ambigua: corrígela y vuelve. `--iteraciones-extra N` da más intentos |
| … con «se alcanzó el tope de gasto de la sesión» | La siguiente llamada ya no cabe en el límite de la sesión (2 USD por defecto) o en el cupo de hoy de tu suscripción. Lo hecho está guardado | `fragua resume --decision continuar --presupuesto-extra <USD>`, en tu terminal y con un código (con la suscripción, espera a mañana y ejecuta `fragua resume --decision continuar`), o define `FRAGUA_BUDGET_USD` en tu entorno para las sesiones nuevas. `presupuesto.tope_usd` en `.sdd/sdd.config.yaml` solo sirve para **bajar** el tope: por encima de 2 USD el motor lo ignora y avisa |
| … con «el entorno de ejecución o el proveedor de modelos falló» | Falló Docker o la llamada al proveedor | `fragua doctor` y revisa la clave |
| Escribes `/sdd.especificar` en la terminal y no pasa nada | Es una orden del chat de la herramienta | Escríbela en Claude Code (en Codex CLI, `$sdd-especificar`) |
| La herramienta no ofrece las órdenes `/sdd.*` | No se abrió en la carpeta donde ejecutaste `fragua init`, o no recargó | Ábrela en la raíz del proyecto y reinicia la sesión; `fragua doctor` dice qué hay instalado |

Para decidir una pausa: `fragua resume` lista lo pendiente sin gastar; `fragua resume --decision continuar|aceptar|abortar` lo decide (`abortar` restaura los archivos). Todos los motivos de pausa y más síntomas: [TROUBLESHOOTING.md](TROUBLESHOOTING.md). (`aceptar` solo puede hacerlo la persona, en su terminal y tecleando un código).

## 5. Coste

**Antes de firmar y antes de construir** ves una estimación: cuántas llamadas al modelo, cuál es tu tope y, con la suscripción, si cabe en lo que queda hoy. Sale de lo que gastaron tareas ya terminadas, no es un precio, y si no hay datos lo dice. `fragua run --detalle` y `fragua aprobar spec --detalle` explican de dónde sale.

**No hay un coste por tarea que anunciar:** lo ejecutado con un modelo real fueron pruebas sueltas, con el gasto calculado por Fragua y nunca contrastado con una factura. Lo que sí hay es un tope por sesión de 2 USD, calculado sobre una estimación propia; el ciclo se para solo al llegar (subirlo: `FRAGUA_BUDGET_USD` o `--presupuesto-extra`; ver la tabla de pausas). El gasto que Fragua calcula queda en `.sdd/motor/<sesión>/gasto.jsonl`. **Advertencia honesta:** la cifra calculada no se ha contrastado con una factura real todavía ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

### Construir con tu suscripción (experimental)

En vez de una clave puedes usar el plan de Claude Code o de Codex: `fragua config set llm.provider suscripcion-claude` (o `suscripcion-codex`), ejecutado por ti en tu terminal; te pedirá un código. No se mide en dinero; el tope es de 60 llamadas y 600.000 tokens **por proyecto y día**, que solo subes tú en tu terminal con `fragua config set suscripcion.llamadas_dia <N>` (o `suscripcion.tokens_dia`), tecleando un código; `FRAGUA_BUDGET_CALLS` y `FRAGUA_BUDGET_TOKENS` solo lo bajan. Las instrucciones y fragmentos de tu código van al proveedor a través de su programa. Las condiciones de cada proveedor sobre este uso no están aclaradas, y con Codex no se ha construido ningún proyecto ([límites](PROBLEMAS-CONOCIDOS.md)).

## Lo que añade la 5.0.0-beta.4

La 5.0.0-beta.3 de npm no tiene estas opciones; mira la tuya con `fragua --version`.

| Quieres… | TERMINAL |
|---|---|
| Que construya sin tocar tu carpeta | `fragua run --copia`; después `fragua copia`, `fragua copia traer` o `fragua copia descartar` |
| Dar un dato que falta sin abortar la tarea | `fragua resume --nota "<dato>"` |
| Volver a un punto anterior | `fragua versiones` y `fragua volver <número>` |
| Ver lo que pediste frente a lo comprobado | `fragua pedido` |
| Fijar un resultado antes del cambio | `fragua ejemplos anadir` |
| Arreglar un fallo sin plan ni tareas | `fragua defecto nuevo "<qué pasa>"` |
| Ver qué requisitos rigen hoy | `fragua vigente` |
| Saber si tus pruebas demuestran un cambio, sin Docker | `fragua comprobar --sin-aislar` (en tu equipo, con tus permisos) |
| Que lo compruebe cada vez que tu asistente dice que ha terminado | `fragua update --comprobar-al-terminar` (sin ver en una sesión real) |

Al terminar una tarea, la terminal dice además cuántos errores puestos a propósito **no notaron** tus pruebas, y en qué línea. Es un aviso: la tarea cuenta como hecha.

## 6. Datos: qué escribe Fragua, a dónde va y cómo se borra

Fragua es un programa que se ejecuta en tu equipo, no un servicio: no hay una cuenta de Fragua ni un servidor de Fragua que reciba tus datos. Lo que sigue se comprobó leyendo el código de esta versión; no lo ha revisado nadie independiente.

**Qué sale de tu equipo.**

- **Las llamadas al modelo.** Las instrucciones y los fragmentos de tu código que el ciclo incluye en ellas van al proveedor que tú configures (Anthropic, OpenAI o uno compatible, Gemini, u Ollama en la dirección que le indiques), con tu clave o con tu suscripción. Qué hace ese proveedor con ellos lo dicen sus condiciones, no Fragua.
- **Tu herramienta de código** (Claude Code u otra) envía a su fabricante lo que ella decida: Fragua no lo controla.
- **Solo si lo activas tú:** las integraciones con GitHub, GitLab y Jira (`fragua integraciones`) y la exportación de trazas (`FRAGUA_OTEL` en tu entorno; sin esa variable no se exporta nada).

**Qué queda escrito con datos tuyos.** La tercera columna dice si `fragua init` añade la ruta a `.gitignore` (solo lo hace en un repositorio de Git).

| Qué | Dato de la persona que contiene | ¿`fragua init` lo excluye de Git? | Cómo se borra |
|---|---|---|---|
| `.sdd/aprobaciones.jsonl` | Correo y nombre de tu configuración de Git (`user.email`, `user.name`), tu usuario del sistema y la fecha de cada aprobación | Sí | Borra el archivo entero y vuelve a aprobar. No quites líneas sueltas: van encadenadas y firmadas con tu clave local, y con el registro roto Fragua no añade aprobaciones encima |
| `.sdd/verificaciones/` | Cada registro lleva un bloque `aprobador` con el correo, el nombre y el usuario del sistema de quien aprobó la especificación, y la fecha | **No.** Si versionas `.sdd/`, viaja al repositorio | Para que no viaje, añade `.sdd/verificaciones/` a tu `.gitignore` antes de confirmar. Borrar la carpeta quita los registros de evidencia. Lo que ya esté en el historial de Git sigue ahí |
| `.sdd/events.jsonl` | Tu usuario del sistema en cada evento que anota una persona | Sí | Borra el archivo |
| `.sdd/motor/` | Estado de cada sesión del ciclo y su libro de gasto (`gasto.jsonl`), que anota tu usuario del sistema | Sí | Borra la carpeta (pierdes las sesiones a medias) |
| `.sdd/memoria/indice.jsonl` y `.sdd/memoria/memoria.db*` | Memoria de máquina: qué archivo tocó qué tarea y resúmenes de cambios. No tiene un campo de identidad; el texto puede llevar lo que haya en tus tareas | Sí | Borra los archivos |
| `.sdd/memoria/agente-*.md` | Notas por agente: fecha, archivo y resumen del cambio | No | Borra los archivos |
| `.sdd/observabilidad/` | Registros de consumo y de archivos modificados: fecha, agente, herramienta y archivo | Sí | Borra la carpeta |
| `.sdd/indice/` | Índice semántico de tu código: posiciones y vectores, sin campo de identidad | Sí | Borra la carpeta |
| `.sdd/versiones/` (beta.4) | Copias de los archivos de tu proyecto, para `fragua volver`. No guarda los que reconoce como claves | Sí (la carpeta se excluye sola) | Borra la carpeta (pierdes los puntos a los que volver) |
| `.sdd/sitio/` | Solo si usas `fragua comprobar-sitio` y guardas algo: informes, copias y tus respuestas, con el nombre y lo que escribas | No | Borra la carpeta |
| `.sdd/historial/` y `.sdd/VIGENTE.md` | Lo que escribiste en las especificaciones y defectos ya cerrados | No | Borra la carpeta y el archivo: Fragua deja de saber qué se cerró |
| Copia de `fragua run --copia` (beta.4), en la carpeta de datos de tu usuario | Los archivos de tu proyecto que están en Git, sin claves | No aplica: está fuera del proyecto | `fragua copia descartar`; las sueltas, `fragua copia limpiar` |
| Memoria global de Claude Code: `memory/agente-<agente>.md` dentro de la carpeta que Claude Code guarda para tu proyecto en tu carpeta personal (`.claude/projects/`) | Fecha, nombre de archivo y hasta 120 caracteres del resumen de cada cambio. Solo con Claude Code y solo si esa carpeta ya existe: Fragua no la crea | No aplica: está fuera del proyecto | A mano |
| Clave local de aprobaciones, en la carpeta de datos de tu usuario (en Windows, `%LOCALAPPDATA%\fragua\integraciones\`), fuera del proyecto | Una clave aleatoria; no lleva datos tuyos | No aplica | A mano. Sin ella dejan de poder comprobarse las aprobaciones ya registradas |

`fragua desinstalar` no toca `.sdd/` ni tu carpeta personal, y **no existe una orden que purgue estos datos**: se borran a mano, como dice la tabla. Cómo se quita lo demás: [apartado 5 de la guía de equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto). La versión completa de este aviso, con la exportación de trazas y lo que queda fuera del proyecto: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).

## 7. Para quitarlo

**Dónde:** TERMINAL, en tu proyecto:

```bash
fragua desinstalar              # en tu proyecto: solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)
```

`fragua desinstalar` borra del proyecto solo lo que reconoce como escrito por esta versión de Fragua; un archivo que cambiaste se deja y se lista. **No quita:** la carpeta `.sdd/` (especificaciones, decisiones y registros con tus datos), la instalación global (es la tercera línea), el plugin de Claude Code si lo instalaste como plugin (se quita desde Claude Code), la clave local de aprobaciones ni la clave de API de tu entorno. Verificado solo en Windows. Detalle: [DESINSTALAR.md](DESINSTALAR.md) y el [apartado 5 de la guía de equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto); qué datos quedan y cómo se borran: el apartado 6 de esta página.

## 8. Próximos pasos

1. Todos los comandos: `fragua update --ruta tecnico` y `/forge ayuda` ([ACTUALIZAR.md](ACTUALIZAR.md)).
2. Si algo falla: [TROUBLESHOOTING.md](TROUBLESHOOTING.md) y [QUE-PASA-SI-FALLA.md](QUE-PASA-SI-FALLA.md).
3. Configuración completa: [configuration.md](configuration.md).
4. Cuenta qué te pasó: [SUPPORT.md](../SUPPORT.md).

Límites: qué comprueba el ciclo y qué no, en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md); defectos abiertos, en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).

> **Tiempo medido:** pendiente. Ninguna persona ha medido este recorrido en una carpeta limpia de Windows; cuando se mida, se anotará aquí el tiempo de reloj y quién lo midió (provisional, pendiente de la persona titular).
