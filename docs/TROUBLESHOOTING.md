# Resolución de problemas

> Tipo: Guía
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4 (códigos de salida, órdenes nuevas, guardián y pausas). El 2026-12-06 se buscaron en el código (`cli/`, `core/`, `guardian/`) los mensajes entre comillas, y los de la tabla rápida y del apartado «Instalar, actualizar y quitar» se vieron además en la terminal (Windows 11, Node 24.20, carpetas temporales nuevas). Lo que exige Docker, un modelo o una sesión de la herramienta **no se ejecutó** en ninguna de las dos revisiones.

> **Fragua es experimental**: una beta pública experimental. Herramientas objetivo: Claude Code y Codex CLI en Windows; las demás son experimentales o no se han probado en una sesión real.

Organizada por síntoma, causa y arreglo. Los mensajes entre comillas se buscaron en el código; cada uno indica su origen. Lo que depende del comportamiento del modelo no se cita como mensaje fijo. En la ruta guiada, la beta.4 dice qué pasó, por qué y qué hacer; si aquí se cita un texto técnico que no ves, repite la orden con `--detalle`.

**Dónde se ejecuta cada cosa:** las órdenes `fragua …` van en la **TERMINAL**; las órdenes `/sdd.*` y `/forge` (en Codex CLI, `$sdd-*` y `$forge`) van en el **CHAT de la herramienta**.

Otras guías, para no duplicar:

- Recuperación de escenarios de proyecto (deploy fallido, cambio de idea): [QUE-PASA-SI-FALLA.md](QUE-PASA-SI-FALLA.md).
- Defectos y límites abiertos del ciclo: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
- Opciones y códigos de salida de cada subcomando: [referencia-cli.md](referencia-cli.md).
- Qué está probado y qué no: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

**Primer paso ante cualquier duda:** en la TERMINAL, `fragua doctor` (diagnostica Node, Docker, hooks, configuración y proveedor; sale con 0 aunque encuentre problemas, y con 1 si añades `--estricto`; si hay una clave en tu entorno hace una llamada mínima real al modelo) y `fragua status` (paso del pipeline). Tu salida variará.

## La aprobación dice que hay criterios con una forma que no se reconoce

La forma es `CA-001-01`. Renumera la especificación y las tareas: ejemplo en [ACTUALIZAR.md](ACTUALIZAR.md#de-la-beta3-a-la-beta4-los-criterios-llevan-dos-números).

## Tabla rápida por código de salida

Códigos de `fragua run` y `fragua resume` salvo que se diga otra cosa. La lista completa está en [referencia-cli.md](referencia-cli.md).

| Síntoma | Causa | Arreglo |
|---|---|---|
| Código **1** y «✗ Comando desconocido: '<x>'.» | Orden mal escrita | Escribe la que te propone debajo. Todas las órdenes: `fragua --help` |
| Código **2** en `fragua guardian evaluar` y «Fragua evitó esta acción (…)» | El guardián bloquea el evento que le pasaste. No es un error de la orden | Nada: es el resultado |
| Código **2** en `fragua comprobar-sitio` | No se pudo ejecutar o se usó mal (por ejemplo «No existe la carpeta del sitio: <carpeta>») | Corrige la carpeta o la opción |
| Código **3** y «N tarea(s) esperan tu decisión:» | El ciclo pide revisión humana | Apartado «El ciclo se pausa» |
| Código **4** y «El ciclo verificado no ejecuta código generado fuera del entorno aislado.» | Docker no responde y la especificación lo pide | Apartado «Docker» |
| Código **5** y «NO VERIFICABLE» en `fragua verificar` | El lenguaje del proyecto no se puede verificar (hoy JavaScript o TypeScript, Python y Go) | Lee el motivo: dice qué se detectó y qué manifiesto añadir. Con otro lenguaje, ejecuta tú sus pruebas |
| Código **6** y «Falta la clave del proveedor de modelos "<proveedor>": <VARIABLE> no está definida. No se llamó a ningún modelo.» | Proveedor elegido, sin su clave | Apartado «Sin clave del proveedor» |
| Código **7** y «✗ fragua init no conoce «<opción>». No se ha escrito nada.» | Opción de `init` mal escrita | `fragua init --help` |
| Código **11** | `motor.implementador: turnos` con un proveedor que no admite herramientas | Quita esa clave de `.sdd/sdd.config.yaml` o elige otro proveedor |
| Código **12** y «No hay proveedor de modelos configurado ni credencial: no se llamó a ninguno y Fragua no elige por ti.» | Ni clave ni `llm.provider` | `fragua config set llm.provider <nombre>`, o define la clave en tu entorno. Si elegiste tu suscripción, falta tu permiso en este equipo: el mensaje da la orden |
| Código **15** | El proveedor elegido necesita un paquete que no está instalado | El mensaje dice cómo instalarlo |
| Código **16** | Hay otra verificación del mismo proyecto en marcha | Espera y repite |
| Código **17** | Cambió algo de lo que firmaste | Apartado «No se construye nada» |

---

## Instalar, actualizar y quitar

Páginas completas: [INSTALAR.md](INSTALAR.md), [ACTUALIZAR.md](ACTUALIZAR.md) y [DESINSTALAR.md](DESINSTALAR.md).

| Síntoma | Causa | Arreglo |
|---|---|---|
| PowerShell: «la ejecución de scripts está deshabilitada en este sistema» | PowerShell intenta el guion `.ps1` de npm | Escribe `fragua.cmd` y `npm.cmd`, o usa el Símbolo del sistema. No hace falta cambiar la seguridad de tu equipo |
| `fragua` no se reconoce en la terminal | La terminal es anterior a la instalación, o la carpeta global de npm no está en su PATH | Abre otra terminal; si sigue, `node <ruta de FORGE>/cli/index.js <orden>` |
| `doctor`: «La orden «fragua» no se encuentra: ninguna carpeta de tu PATH (…) la tiene. N órdenes y skills instaladas la llaman por ese nombre y fallarán; tampoco arrancará el servidor MCP declarado en <archivo>.» | La orden no está en el PATH. El guardián no la necesita | Instálala; el propio aviso da las órdenes con la ruta de tu paquete |
| `doctor`: «MCP: la orden «fragua» (…) se encuentra (…). Es un .cmd: sin probar que tu herramienta lo lance» | En Windows la orden global es un `.cmd`. No es un fallo: es un límite no verificado | Si el servidor MCP no arranca en tu herramienta, decláralo con `node` y la ruta de `cli/index.js` |
| «✗ Integración desconocida: "<x>". Las válidas son: claude, codex, …» | Clave de `--integracion` mal escrita | Usa una de la lista |
| «⚠ Ya existe y no es de Fragua, no se pisa: <ruta>» | Había un archivo tuyo con ese nombre | Muévelo y repite, si quieres la versión de Fragua |
| «✗ No existe <carpeta>. Ejecuta 'fragua init' primero.» en `update` | El proyecto no tiene instalación, o no estás en su raíz | Ve a la raíz, o `fragua init` |
| Tras `fragua update` desapareció un cambio tuyo en un comando, agente o skill de Fragua | `update` sobrescribe sin avisar lo que Fragua instaló (observado el 2026-12-06) | Recupéralo de Git; guarda tus cambios con otro nombre de archivo |
| `desinstalar`: un archivo aparece en «Dejaría» con «distinto de lo que escribe esta versión de Fragua: lo cambiaste o es de otra versión» | Lo cambiaste, o lo instaló otra versión | `fragua update` y repite, o bórralo a mano |
| «✗ fragua desinstalar no conoce «<opción>». No se ha cambiado nada.» | Una opción distinta de `--confirmar` | La única opción es `--confirmar` |

---

## `fragua comprobar` no da el cambio por demostrado

Todas estas respuestas salen con código 1. La línea «Motivo:» dice cuál es, y `--detalle` enseña cada garantía con SÍ o NO.

| Síntoma | Causa | Arreglo |
|---|---|---|
| «NO DEMOSTRADO» | Las pruebas también pasan sin tu cambio, o no notan ningún error puesto a propósito | Añade una prueba que falle sin el cambio |
| «NO CONCLUYENTE: las pruebas pasan, pero hay avisos graves» (beta.4) | Se borraron o saltaron pruebas, ninguna ejecuta parte de lo cambiado o notan menos de la mitad de los errores | Corrígelo. Si es correcto así, acéptalo tú en tu terminal: `fragua comprobar --aceptar-avisos "<por qué>"` |
| «NO CONCLUYENTE», y el motivo habla de las versiones de tu archivo de bloqueo | No se pudieron instalar esas versiones (beta.4) | Qué archivos se admiten: [C-13](PROBLEMAS-CONOCIDOS.md#c-13--qué-proyectos-no-cubre-abierto) |
| «NO CUMPLE LO ACORDADO» | El código no da el resultado de un ejemplo de `fragua ejemplos` (beta.4), aunque las pruebas pasen | Corrige el código. Si lo que cambió es el acuerdo, cámbialo y fírmalo tú |
| «NO CONCLUYENTE», y el motivo dice que cambiaron ejemplos firmados | Alguien tocó `.sdd/ejemplos/` después de tu firma | Mira qué cambió y, si es correcto, `fragua ejemplos firmar` |

---

## Copias y puntos guardados (beta.4)

| Síntoma | Causa | Arreglo |
|---|---|---|
| `fragua run --copia` sale con 1 sin construir | El proyecto no está en Git, no tiene ningún commit o tiene submódulos | Haz un primer commit, o construye en tu carpeta con `--sin-copia` |
| `fragua copia traer` no cambia nada y nombra archivos | Tú y Fragua cambiasteis el mismo archivo | Decide qué versión vale en cada uno y repite, o `fragua copia descartar` |
| `fragua versiones guardar` sale con 1 | No había ningún archivo que guardar, o todos quedaron fuera (claves, dependencias, más de 25 MB) | Lee el aviso: no se ha creado ninguna versión |

---

## Docker

### `run`, `resume` o `verificar` terminan con código de salida 4

- **Causa:** la especificación pide aislamiento (o no declara `pruebas_en`) y no se encuentra Docker, o `sandbox.runtime` pide un mecanismo de aislamiento que Docker no tiene (`core/engine-cli.js`, tras `comprobarEntorno`). Imprime «El ciclo verificado no ejecuta código generado fuera del entorno aislado.» y «Arranca Docker y vuelve a intentarlo.». Salida sin Docker: `pruebas_en: equipo` en la cabecera de la especificación y `fragua aprobar spec` (sin aislamiento).
- **Arreglo:** ejecuta `fragua doctor`; distingue tres casos (`core/sandbox/diagnostico.js`):
  - **No instalado:** instala Docker Desktop (Windows/macOS) o Docker Engine (Linux).
  - **Instalado, no arrancado:** abre Docker Desktop y espera a «Engine running», o en Linux arranca el demonio (por ejemplo `sudo systemctl start docker`).
  - **Sin permisos:** en Windows, añade tu usuario al grupo «docker-users» (como administrador) y reinicia sesión; en Linux, `sudo usermod -aG docker $USER` y reinicia sesión.
  - Si el motivo es `sandbox.runtime`, instala ese mecanismo en Docker o quita la clave de `.sdd/sdd.config.yaml`.
- **Solo para juzgar un cambio ya hecho:** `fragua comprobar --sin-aislar`, en tu terminal. Corre en tu equipo con tus permisos ([qué supone](referencia-cli.md#comprobar)).
- **Alternativa con menos protección:** pon `pruebas_en: equipo` en la cabecera de la especificación y apruébala (`fragua aprobar spec`): las pruebas corren en tu equipo, **sin aislamiento**.
- **Límite:** Docker real solo se ha probado en Windows; Linux y macOS, no verificado (ver [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

### `doctor` no clasifica el fallo de Docker

`clasificarFalloDocker` devuelve `otro` si el texto de error no encaja en los tres casos anteriores (por ejemplo, tiempo agotado). El mensaje es entonces «Sin Docker el ciclo verificado no empieza (código de salida 4)…». Ejecuta `docker version` a mano para ver el error original.

---

## El ciclo se pausa (código de salida 3)

- **Síntoma:** `run` o `resume` imprime «N tarea(s) esperan tu decisión:» y sale con 3.
- **Causa:** el ciclo pide revisión humana. En la ruta guiada se explican en lenguaje claro; el código de la tabla sale con `fragua resume --detalle`, en la ruta técnica y en el registro. Los motivos (`core/lenguaje-claro.js`; la decisión se toma en `core/ciclo/router.js` y `core/ciclo/nodos.js`):

| Motivo | Significado | Sugerencia (orientativa) |
|---|---|---|
| `iteraciones` | máximo de ejecuciones sin que pasen las pruebas | `--iteraciones-extra N` o revisar la tarea |
| `presupuesto` | tope de gasto de la sesión alcanzado | ver «Tope de gasto» |
| `infraestructura` | falló el entorno de ejecución o el proveedor de modelos | revisar Docker (`doctor`) y la clave |
| `sin_progreso` | las pruebas fallan igual varias veces: pueden estar rotas | revisar las pruebas a mano |
| `exito_sospechoso` | pasan, pero hay señales de que no demuestran nada | leer el detalle impreso |
| `pruebas_no_fallan` | las pruebas nuevas pasan sin implementación | reescribir las pruebas |
| `pruebas_debiles` | pasan, pero detectan pocos cambios deliberados | reforzar las pruebas |
| `dependencias` | el implementador propone cambiar dependencias | decidir a mano |
| `salida_invalida` | un agente no devolvió una salida utilizable | leer el detalle |
| `perfil`, `puerta`, `regresion` | perfil de rol no resoluble, puerta de calidad o pruebas `no_cambiar` fallan | leer el detalle impreso |
| `revision_incompleta` | la revisión automática exigida (`revision.modo: exigir`) no se completó | leer la causa; `continuar` la repite, `aceptar` la omite |

- **Arreglo:** mientras no decidas, no se gasta nada. Elige con `fragua resume --decision continuar|aceptar|abortar` (`aceptar` solo lo ejecuta la persona, con código; `continuar` admite `--iteraciones-extra N` y, solo de la persona y con código, `--presupuesto-extra USD`; `abortar` restaura los archivos). Aviso: `aceptar` antes de implementar cierra la tarea sin código (C-8 en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md)).
- A veces el detalle empieza por un código que dice más que el motivo: `FALTA-CONTEXTO` y `NOTA-CONTRADICE` (abajo), `NO-PUEDO` (el agente dice que no puede), `ALCANCE-FUERA` (quiso tocar archivos no declarados), `AGENTE-SIN-ESCRITURA` (la tarea está asignada a quien no escribe archivos) o `ARCHIVO-NO-CABE`. Cada uno trae qué hacer (`core/lenguaje-claro.js`).
- **No verificado:** la columna «Sugerencia» es una recomendación de esta guía; el código solo fija el texto de la causa.

### Se cortó a medias

- **Síntoma:** `fragua run` sale con **3** y dice que una tarea se cortó a medias.
- **Causa:** el proceso anterior no terminó (equipo apagado, terminal cerrada).
- **Arreglo:** `fragua resume` sigue donde se quedó. `fragua resume --decision abortar` devuelve los archivos a como estaban antes de la tarea, también lo que editaras tú en ellos.
- Si dice que otra sesión está trabajando, hay otra terminal con Fragua abierta: espera a que termine.

### Falta un dato

- **Síntoma:** la tarea se para con `FALTA-CONTEXTO`.
- **Arreglo:** `fragua resume --nota "<dato>"` en tu terminal (máximo 1000 caracteres, sin claves). Si el dato cambia lo que firmaste, edita la especificación y vuelve a `fragua aprobar spec`. Si no lo haces y el agente avisa de que contradice lo firmado, la tarea se para con `NOTA-CONTRADICE` y la nota se retira.

### Tope de gasto

- **Síntoma:** motivo `presupuesto`: «se alcanzó el tope de gasto de la sesión».
- **Causa:** la siguiente llamada podía costar más de lo que quedaba del tope, así que no se hizo. El tope es el de la sesión: 2,00 USD por defecto, o el valor de `FRAGUA_BUDGET_USD` si lo definiste en tu entorno ([referencia-cli.md](referencia-cli.md#run)). El archivo del proyecto (`presupuesto.tope_usd`) solo puede **bajar** el tope; si pide más de 2,00 USD, el motor lo ignora y avisa (`core/ciclo/config.js`).
- **Arreglo:** `fragua resume --decision continuar --presupuesto-extra <USD>` en tu terminal, con un código, para ampliar esa decisión (un agente no puede), o define `FRAGUA_BUDGET_USD` en tu entorno para subir el tope de las sesiones nuevas. Cambiar `presupuesto.tope_usd` con `fragua config set` no sube el tope por encima de 2,00 USD. Si el proveedor no devuelve datos de consumo, se anota una estimación por lo alto (`core/ciclo/index.js`), así que el tope puede cortar antes del gasto real. Con la suscripción el tope es del día: lo hecho queda guardado y sigues mañana con `fragua resume --decision continuar`.

### Sin clave del proveedor

- **Síntoma:** `fragua run` y `fragua resume` terminan con el código **6** y el mensaje «Falta la clave del proveedor de modelos "anthropic": ANTHROPIC_API_KEY no está definida. No se llamó a ningún modelo.» (`ErrorClaveAusente`, `core/llm-providers/errores.js`; la puerta es `exigirProveedor` en `core/engine-cli.js`). Ya no hay un «modo stub» silencioso: el stub solo se usa si lo pides con `--proveedor stub` o `FRAGUA_LLM_PROVIDER=stub`, y entonces avisa con un banner.
- **Arreglo:** define la clave en el entorno y revisa con `fragua doctor`. En PowerShell, solo para esa ventana: `$env:ANTHROPIC_API_KEY = "..."`; de forma persistente en Windows: `setx ANTHROPIC_API_KEY "..."` (solo lo ven las terminales que abras **después**; cierra y abre otra). La clave no va en archivos del proyecto. Pon además un tope de gasto en la consola del proveedor: el tope de Fragua es una estimación propia, no la factura.
- **Alcance:** el código 6 es de `run` y `resume`. Comprobado en el código; no se ha ejecutado de extremo a extremo contra el proveedor real en esta revisión.

---

## No deja pasar a `code` o a `done`

- **Síntoma:** «Todavía no se puede pasar a ese paso» (ruta guiada) o «Guard bloqueó la transición: No hay ninguna prueba en rojo registrada…», «…El contenido del proyecto cambió después de la verificación en verde…» o «…Quedan N tarea(s) abiertas…» (`core/evidencia/etapas.js`).
- **Causa:** falta la evidencia de lo ejecutado, o dejó de valer porque cambiaron los archivos, la especificación, la orden de pruebas o las puertas.
- **Arreglo:** lo que diga el mensaje: `fragua verificar --registrar` (exige Docker) o completar las tareas con `fragua run`. Sin Docker, después de tocar archivos a mano solo queda `fragua step <paso> --force --motivo "escribe aquí el motivo"`, que queda firmado y visible en `fragua status`.

---

## La spec no avanza a plan

- **Síntoma:** «La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec» (`core/state-machine.js`), o «La spec no tiene una aprobación registrada y vigente en .sdd/aprobaciones.jsonl…» (`core/aprobaciones-identidad.js`).
- **Causa:** falta la aprobación humana, o la spec cambió después de aprobarse (la aprobación guarda el hash del archivo).
- **Arreglo:** ejecuta `fragua aprobar spec` en una **terminal interactiva real** y teclea el código de un solo uso que muestra. No tiene opciones para saltarlo: `spec` solo admite `--tasks <archivo>` (`cli/comandos/aprobar.js`). Desde un script o desde el chat de Claude Code no funciona, por diseño. `fragua step <paso> --force --motivo "escribe aquí el motivo"` existe en la CLI pero sortea la comprobación: úsalo solo si sabes por qué.

---

## «No se construye nada. Cambió desde que firmaste»

- **Síntoma:** `fragua run`, `fragua resume` o `fragua step done` se detienen con una lista de lo que cambió.
- **Causa:** la firma cubre la especificación, el plan, las tareas, la constitución, el diseño, el proveedor de modelos, el tope de gasto, la configuración y el aislamiento (`core/aprobacion-firma.js`). Cambió algo de eso, o el plan o las tareas se crearon después de firmar.
- **Arreglo:** revisa lo que lista el mensaje y, si lo quieres así, escribe en tu terminal la orden que muestra (`fragua aprobar spec`, con `--tasks <archivo>` si firmaste uno). Si dice que el proveedor firmado era «ninguno», fija `llm.provider` en `.sdd/sdd.config.yaml` antes de firmar.

---

## Con las pruebas en tu equipo: «no se ejecuta nada. Cambió desde que aprobaste»

- **Síntoma:** `fragua run` o `fragua resume` terminan con «pruebas_en: equipo: no se ejecuta nada…» y una lista de lo que cambió, o con «Tu aprobación es del formato anterior».
- **Causa:** la aprobación cubre también la configuración que lee el motor, la orden y los guiones de prueba y las tareas (`core/aprobacion-ejecucion.js`; ADR-66, en propuesta). Cambió algo de eso, las tareas se crearon después de aprobar, vienen de un archivo que no aprobaste, o la aprobación es de una versión anterior.
- **Arreglo:** revisa lo que lista el mensaje y, si lo quieres así, ejecuta `fragua aprobar spec` (con `--tasks <archivo>` si las tareas vienen de un archivo aparte) en tu terminal.

---

## Node, instalación y hooks

### Node menor que 20

- **Síntoma de `doctor`:** «Node X es < 20. Actualiza Node.» (`cli/comandos/doctor.js`). `package.json` exige `>=20.0.0`.
- **Guardián de hooks:** si no hay Node >= 20, `guardian/pre-tool-guard.sh` **bloquea** la acción en vez de dejarla pasar: «[pre-tool-guard] BLOQUEADO: no hay Node >= 20 (o falta pre-tool-guard.js junto a este script).».
- **Arreglo:** instala Node 20 o superior. La memoria se guarda en `.sdd/memoria/indice.jsonl` con cualquier versión; solo si pides `memoria.backend: sqlite` y Node es < 22.5 se usa markdown en su lugar. Con Node < 22.5 el almacén de decisiones pierde la búsqueda semántica (aviso de `doctor`).

### Nombre del paquete y del comando

El binario se llama `fragua` (`package.json`, `bin`). En npm está la 5.0.0-beta.3, desde el 2026-12-28; la 5.0.0-beta.4 del repositorio está preparada y sin publicar (`npm view fragua version` dice qué versión hay; ver [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Si `fragua --version` responde `5.0.0-beta.1`, no la uses: tiene un [problema de seguridad](../SECURITY.md#carpetas-ajenas). Estas guías no dependen de `npx`: instálalo con `npm install -g fragua@beta`, o desde el clon con `npm install -g .`, o ejecuta `node <ruta-al-clon>/cli/index.js <orden>`; las guías escriben `fragua`. Detalle de nombres: [referencia-cli.md](referencia-cli.md#órdenes-y-nombres). Un subcomando mal escrito da «Comando desconocido: '<x>'.», propone la orden parecida o tu siguiente paso, y sale con 1.

### Los comandos `/sdd.*` no hacen nada en la terminal

Son instrucciones para la herramienta de código (archivos de `commands/`; en Claude Code, comandos; en las demás, su variante), no comandos de shell. Escríbelos en el chat de la herramienta. Para la terminal, usa los subcomandos de `fragua` ([referencia-cli.md](referencia-cli.md)).

### Los hooks no bloquean nada

- **Causa posible:** los hooks no están registrados en el archivo de configuración de la herramienta (en Claude Code, `.claude/settings.json`; los registra `init`/`update`) o la herramienta no recargó la configuración.
- **Arreglo:** `fragua update` re-copia el núcleo sin tocar `.sdd/` ni tus ajustes; comprueba con `doctor` y reinicia la sesión de la herramienta.
- **No verificado:** que cada versión de la herramienta ejecute los hooks igual en todas las plataformas.

---

## Bloqueos del guardián (`pre-tool-guard`)

Mensajes que produce `guardian/pre-tool-guard.js`. Un bloqueo sale con código 2 y la herramienta muestra el texto. El guardián es una red de seguridad, no un límite: reconoce unas formas de pedir algo peligroso y otras no, y **solo se le ha visto bloquear en Claude Code sin interfaz**, no en una sesión interactiva ni en otra herramienta; lo demás se comprobó con eventos simulados (`fragua guardian probar --anfitrion <claude|codex|antigravity|opencode>`).

| Síntoma (extracto del mensaje) | Causa | Arreglo |
|---|---|---|
| «Fragua evitó esta acción (…)» + «Comando bloqueado» | comando de la lista prohibida (análisis por argv) | si estás seguro, ejecútalo tú en tu terminal |
| «Fragua detuvo esta acción: borra datos, no se puede deshacer y lo decide una persona.» | la orden borra una base de datos, un volumen o algo parecido (beta.4) | lee «Se perdería:» y «Cómo seguir:»; si de verdad hay que borrarlo, ejecútala tú en tu terminal |
| «el agente "X" solo puede leer…» | un agente de solo lectura intentó escribir, con la herramienta o por la shell | usa un agente con permiso de escritura; el rol se cambia en la configuración |
| «contiene secretos y un agente no lo lee» | lectura de `.env` u otro archivo de secretos | usa `.env.example` |
| «es parte del guardián (hooks, registro de hooks, nivel de ejecución o .git)» | un agente intentó modificar los controles | edítalo a mano si es intencional |
| «escritura fuera del proyecto bloqueada» / «CircuitBreaker activo» | nivel `sandbox` tras fallos consecutivos | resuelve los errores antes de continuar |
| «Violación de ADR: …» | el contenido contiene un patrón que un ADR prohíbe | revisa `.sdd/arquitectura/` |
| «el archivo "…" no existe» (Edit) | edición de un archivo inexistente | usa Write para crearlo |
| «incluye una contraseña o clave secreta» | el contenido a escribir parece una credencial | usa variables de entorno |
| «el guardián no pudo leer el evento…» | JSON ilegible: el guardián bloquea | reintenta; si persiste, ejecuta `doctor` |

Las advertencias (por ejemplo `git merge`, `DELETE … WHERE`) no bloquean. Subir, publicar, desplegar y borrar datos piden tu decisión: si se bloquea, lee qué se perdería, haz una copia si hace falta y ejecuta tú la orden en tu terminal.

---

## Pruebas del propio repositorio

- **`npm test` falla de forma intermitente en una máquina lenta:** algunas pruebas dependen de tiempo y disco; el estado y la cuarentena están en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- **`SyntaxError: Cannot use import statement …` o `require is not defined`:** el proyecto es ESM (`"type": "module"`); un archivo usa `require()`. Es un error de Node, no de Fragua.
- **Una prueba de consistencia falla por un comando, agente o skill sin registrar:** el archivo existe pero no está en `.claude-plugin/plugin.json`. Añádelo al array correspondiente; el mensaje exacto lo da la prueba (`tests/`).

---

## Memoria y contexto

- **La memoria de un agente crece mucho:** el índice `.sdd/memoria/indice.jsonl` se poda solo (90 días, 2000 entradas, 1 MiB). Si pediste la copia en Markdown (`memoria.backend: markdown`), el hook la comprime al superar `umbral_bytes` (`guardian/agent-memory.js`, valor por defecto en `guardian/shared/config.js`). Existe `/sdd.comprimir` (`commands/sdd.comprimir.md`). La clave exacta de `sdd.config.yaml` para el umbral: no verificada en esta revisión.
- **La herramienta no tiene contexto del proyecto:** comprueba que la sesión se abrió en la raíz del proyecto y que existe `.sdd/estado.json` (`fragua state`). Si no existe, el proyecto no está inicializado (`fragua init`).

---

## Si nada de esto explica el problema

Reúne la salida de `fragua doctor` y `fragua status`, el mensaje exacto y el comando que lo provocó, y compáralo con [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) antes de abrir una incidencia. No pegues claves ni datos privados: [SUPPORT.md](../SUPPORT.md).

## Próximos pasos

1. Recuperar un proyecto tras un cambio mal hecho: [QUE-PASA-SI-FALLA.md](QUE-PASA-SI-FALLA.md).
2. Códigos de salida y opciones de cada orden: [referencia-cli.md](referencia-cli.md).
3. Defectos abiertos: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
4. Qué comprueba el ciclo y qué no: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

## Histórico: qué se quitó respecto a la versión de junio

> Estado: nota histórica, sin revisar el 2026-12-06. Lo vigente es todo lo de arriba.

Mensajes que no existen en el código: `IR validation failed: missing required field 'product.name'`, `Error: spec.md not found for spec ID`, `ConstitutionViolation`, `Task bloqueada: decisión arquitectónica…`, `Verificación fallida: CA-[N] no cubierto`, `Hook bloqueó la operación…`, `Hook bloqueó Write…`. También las entradas sobre `npx forge-sdd` (nombre de paquete incorrecto), `fragua ui` solo con `--ui` y «Cannot find module 'sdd-es'», y la ruta `.sdd/observabilidad/hooks.log`, no comprobadas.
