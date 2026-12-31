# Problemas conocidos

> Fecha: **2026-12-30**. Las entradas sin fecha se escribieron para la 5.0.0-beta.1 (2026-12-06); lo hallado en la beta.3 y la beta.4 está al principio. La publicada en npm es la 5.0.0-beta.3 (2026-12-28); la 5.0.0-beta.4, la de este repositorio, está preparada y sin publicar.
> Revisada el 2026-12-05 contra el árbol que parte del commit `c99422e`. Donde dice «comprobado» o «leído» el 2026-12-05 se miró de nuevo en el código; lo demás conserva su evidencia y su fecha y **no se ha repetido**. Una corrección que entre después puede dejar atrás alguna entrada.
> El 2026-12-06 se añadieron límites que ya estaban en el código y no constaban aquí; cada uno dice qué archivo se leyó ese día. No cambió ningún comportamiento.
> Las cifras de pruebas, con su commit, están en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md). Lo corregido se marca como corregido o pasa a la sección 10.
> Solo hay límites documentados o comprobados. Si algo no aparece aquí, no quiere decir que funcione: quiere decir que nadie lo ha mirado.

Cada entrada dice **qué pasa**, **a quién afecta**, **cómo evitarlo hoy** y **dónde está la evidencia**. El estado va en el título: *abierto* (sin corregir), *mitigado* (reducido, no cerrado) o *sin comprobar* (nadie lo ha ejecutado).

Abreviaturas de la evidencia (rutas del repositorio; el paquete de npm no incluye `.sdd/`):

| Sigla | Documento |
|---|---|
| GUÍA | `docs/ciclo-verificado.md`, sección «Límites conocidos» salvo que se indique otra |
| EVID | `.sdd/especificaciones/2026-10-09-validacion-modelo-real/evidencia-2026-10-09.md` |
| REV-1, REV-2 | `revision-independiente.md` y `revision-independiente-2.md` de esa misma carpeta |
| PC-V, PC-R | `verificacion.md` y `revision-independiente.md` de `.sdd/especificaciones/2026-10-09-pruebas-confiables/` |
| IH-V, IH-R | lo mismo, de `2026-10-09-implementador-con-herramientas/` |
| PD-V, PD-R | lo mismo, de `2026-10-09-puesta-al-dia/` |
| REV-3 | `revision-independiente-3.md` de `2026-10-09-validacion-modelo-real/` (tercera revisión, 2026-10-11): hallazgos N-01 a N-14 |
| INT-V, INT-S | `verificacion.md` y `spikes/` de `.sdd/especificaciones/2026-10-11-integraciones-externas/` |
| PLAN | `archivo/planes/PLAN-CIERRE-BRECHAS.md`, secciones «Estado de ejecución» y «Pendiente para las próximas sesiones» |

## Hallado en las pruebas de la beta.3 y la beta.4 (2026-12-29)

Lo que sigue **no está corregido** en la 5.0.0-beta.4:

- **Constitución sin rellenar.** Con la plantilla intacta, parte de su texto (reglas que nadie escribió, títulos vacíos) sigue llegando a los agentes. Rellénala antes de construir; `fragua status` avisa de las líneas pendientes.
- **El guardián aún bloquea órdenes legítimas**, entre ellas: cambiar de carpeta con una variable y después escribir (`cd $HOME/proy && mkdir -p dist`), un bucle que entra y sale de carpetas, `echo {} > tsconfig.json` cuando el archivo no existe, o citar una orden peligrosa dentro de un texto que se escribe en un archivo.
- **El guardián no bloquea `fragua aprobar`, ni bajar el modo de riesgo, lanzados por un agente.** Lo que los frena es la propia orden: se niega si el entorno dice que la lanza un agente o la integración continua, y además exige un terminal interactivo y un código. Un agente que no deje señal en el entorno y maneje un terminal simulado podría pasar.
- **`/sdd.verificar`** ejecuta las pruebas en tu equipo y no viene en el perfil esencial; **`/sdd.estado`** lee un archivo de tareas que puede estar atrasado. El dato bueno es `fragua status`.
- **Codex.** Las variables con las que Fragua reconoce a Codex como agente no se han comprobado en una sesión real, y el ciclo completo con `fragua run` sobre Codex no se ha medido.
- **Rutas muy profundas con Docker Desktop en Windows.** El contenedor no lee una carpeta montada a más de 16 niveles de la raíz del disco. Fragua hace entonces la copia de trabajo en la carpeta temporal; si tampoco sirve, `fragua run` se detiene antes de llamar al modelo y pide mover el proyecto.
- **Dos Fragua en el equipo.** Si hay una global de otra versión, se usa sin avisar fuera de la carpeta donde instalaste la local, y `doctor` no compara versiones.
- **Lenguaje sin verificación.** En `init` el aviso sale al final del resumen.

Límites de lo que añade la 5.0.0-beta.4 (por diseño o sin comprobar):

- **El guardián y los borrados de datos.** Detiene las órdenes conocidas que borran datos (volúmenes, tablas, repositorios, recursos de la nube). No ve lo que borra un programa o un guion (`node borrar.js`), un archivo de SQL pasado por su nombre (`psql -f`) ni nada en una herramienta sin hooks. No se ha visto en una sesión real.
- **Estimación del gasto.** Cuenta llamadas; no es un precio. Sin tareas anteriores, dice que no hay datos.
- **`fragua ejemplos`.** Funciones y programas en JavaScript, TypeScript y Python; no Go. Solo cubre los datos que escribiste. La firma se comprueba en el equipo de quien firmó: en otro, o en la integración continua, solo consta que el ejemplo ya estaba en la referencia.
- **`fragua defecto`.** Impide cerrar sin una prueba que falle antes, no corregir antes de tenerla. No sabe si esa prueba mide justo ese fallo: lo miras tú al firmar.
- **`fragua vigente`.** No comprueba que el código siga cumpliendo cada requisito. Donde está el registro de firmas, un cierre cuya firma no consta en él queda fuera. Donde no está (otro equipo, integración continua), entra y la terminal lo avisa: `.sdd/VIGENTE.md` no prueba que alguien lo firmara. Los posibles choques salen de comparar palabras: puede equivocarse o no ver alguno.
- **`fragua run --copia`.** La copia no lleva lo que no está en un commit, ni las claves, ni lo que Git ignora. Los archivos de Git LFS quedan sin descargar.
- **`fragua versiones`.** Conserva 30 versiones y 500 MB como mucho. No guarda claves, bases de datos, dependencias ni archivos de más de 25 MB.
- **`fragua pedido --probar`.** Necesita Chrome, Edge o Chromium. Los pasos los escribe el agente de pruebas, y no se ha visto con un modelo real.
- **`comprobar-sitio --responder`.** Anota lo que la persona dice; no comprueba que lo haya mirado. Ninguna persona ajena al proyecto lo ha usado.
- **Errores no notados.** Son un aviso en `fragua run`: la tarea termina bien aunque queden (P-1). `fragua comprobar` sí se niega si se notan menos de la mitad.
- **`--comprobar-al-terminar`.** No se ha visto en una sesión real de Claude Code ni de Codex.
- **`fragua preparar-publicacion`.** Los pasos de cada servicio salen de su documentación y no se han seguido.

## Antes de nada

1. **Docker real solo está medido en un equipo con Windows 11** (Docker Desktop). En Linux, sus pruebas pasan en la integración continua (2026-12-31), pero nadie lo ha usado en su equipo. En macOS solo ha pasado la suite automática, sin Docker (A-1, PL-1).
2. **El gasto que muestra Fragua nunca se ha comparado con una factura** (G-1).
3. **Las pruebas que pasan no demuestran que el código sea correcto.** Con el valor por defecto, unas pruebas que no comprueban resultados terminan en éxito (P-1), y un implementador puede falsear un pase (C-2). Revisa el diff y ejecuta las pruebas tú.
4. **Ningún modelo real se ha medido con la beta.** La evidencia con un modelo real es anterior: ejecuciones sueltas en tareas pequeñas, casi todas con Anthropic (24 en dos días, 2026-10-09 y 10; EVID, rondas 1 a 8) y dos con Gemini por la vía compatible con OpenAI, transcritas a mano ([PRUEBAS-INDEPENDIENTES.md](PRUEBAS-INDEPENDIENTES.md)).
5. **No hay revisión humana independiente de la beta.** Lo añadido el 2026-12-04 y 05 tiene especificaciones en borrador, autoevaluaciones y revisiones por agentes. Las integraciones externas (sección 9) no se han ejecutado contra ninguna plataforma real.

---

## Fuera de Claude Code (anfitriones, revisado el 2026-12-05)

Problemática vigente de usar Fragua desde otra herramienta de código. El detalle, con su evidencia, está en [limitations.md](limitations.md) («Fuera de Claude Code»), [ANFITRIONES.md](ANFITRIONES.md) y [COMPATIBILIDAD.md](COMPATIBILIDAD.md). Todo está *abierto*:

- **Sin probar con un modelo:** ninguna herramienta se ha probado de extremo a extremo. Con Codex CLI 0.172.0 y Gemini CLI 0.71.1 se comprobó sin modelo que descubren lo instalado; con Antigravity, Cursor, GitHub Copilot, Windsurf, opencode, Kiro, Zed y Goose, nada en la herramienta. Lo de opencode, Copilot, Cursor, Windsurf (hoy Devin), Kiro, Zed y Goose sigue su documentación leída el 2026-12-05; parte de los formatos de las demás sale de resúmenes de su documentación.
- **Hooks que fallan abiertos:** Codex, Gemini CLI, Antigravity y Windsurf dejan pasar la acción si `node` no arranca, el hook agota su tiempo o la herramienta lo apaga.
- **Cobertura parcial:** el guardián evalúa terminal, lectura y escritura cuando reconoce el evento. En Windsurf solo la terminal tiene claves de entrada documentadas (en las herramientas de archivo la ruta se busca por heurística, probada con eventos construidos) y no se sabe con qué intérprete lanza el hook en Windows: si fuera PowerShell, el bloqueo se perdería. La extensión de opencode se comprobó contra un doble de sus cargadores publicados, no con la herramienta: si no carga o se desactiva, la sesión sigue sin guardián.
- **Sin guardián en Kiro, Zed y Goose:** Kiro y Goose documentan hooks, pero Fragua no tiene adaptador; en Zed no se registra ninguno.
- **`Bash` en agentes de solo lectura:** los agentes nativos lo conservan; fuera de Claude Code nada impide escribir por la terminal sin hook.
- **Requisitos:** Node ≥ 20 en el `PATH` de la herramienta para cualquier hook. La orden `fragua` no la necesita el hook, pero sí algunas skills y la declaración MCP.
- **Sin subagentes** (Windsurf, Zed, Goose, carpeta común y genérica): un rol se ejecuta en la misma conversación y lo paralelo pasa a secuencial.

### AN-1 · Qué pasa si el hook falla es un dato de sí o no en el perfil (abierto)

- **Qué pasa.** El perfil de cada herramienta guarda en `fallaAbierto` solo si un error del hook deja pasar la acción (sí, no o sin confirmar). No puede decir el caso intermedio de Codex y Antigravity, donde la herramienta deja pasar si el hook falla y es la orden de Fragua la que convierte el fallo en bloqueo: su perfil dice «sí» y `fragua doctor` escribe para ellas «falla abierto (la acción continúa)», sin ese matiz. Pasar ese dato a tres estados queda para después de la beta.1.
- **A quién afecta.** A quien lea esa línea de `fragua doctor` en Codex o Antigravity.
- **Cómo evitarlo hoy.** Para Codex y Antigravity (de ellas, solo Codex CLI es herramienta objetivo de esta beta; Antigravity es experimental) vale lo que dice [ANFITRIONES.md](ANFITRIONES.md#herramientas-con-guardián-y-mcp-por-defecto) en «Herramientas con guardián y MCP por defecto», no esa línea.
- **Evidencia.** `core/enrutador/perfiles.js` (campo `fallaAbierto`) y `core/instalacion/diagnostico-anfitrion.js` (línea 127), leídos el 2026-12-06.

### AN-2 · El guardián se registra por defecto en Codex, Antigravity y opencode y nadie lo ha visto bloquear en una sesión real (sin comprobar)

- **Qué pasa.** `fragua init` registra el guardián sin pedirlo en esas tres herramientas (y en Claude Code). Lo comprobado es la orden registrada, con eventos construidos (`fragua guardian probar` y las pruebas); nadie ha visto, dentro de una sesión de la herramienta con un modelo, que cargue el hook, lo ejecute y respete su respuesta. Antigravity y opencode ni siquiera estaban instaladas en la máquina de pruebas.
- **A quién afecta.** A quien use Codex, Antigravity u opencode y cuente con el guardián.
- **Cómo evitarlo hoy.** Trátalo como una ayuda sin confirmar: comprueba tú, en tu herramienta, que una acción prohibida de prueba se detiene, y usa los permisos propios de la herramienta.
- **Evidencia.** `core/instalacion/herramientas-destino.js` (`CON_HOOKS_Y_MCP_POR_DEFECTO`, línea 52), leído el 2026-12-06; [ANFITRIONES.md](ANFITRIONES.md), «Qué está verificado, por herramienta».

### AN-3 · `fragua doctor` no daba por problema un guardián que falta en la instalación por defecto de esas herramientas (corregido el 2026-12-24)

- **Qué pasaba.** En una instalación por defecto de Codex, Antigravity u opencode, si faltaban a la vez el registro y la copia `.fragua/guardian/`, salía como información y `doctor` no contaba ningún problema.
- **Ahora.** Cuenta como problema y dice cómo reponerlo, salvo que se instalara con `--sin-hooks`.
- **Límite.** Un proyecto sin la herramienta guardada en `.sdd/sdd.config.yaml` sigue decidiéndose por lo que hay en disco.
- **Evidencia.** `tests/doctor-guardian-por-defecto.test.js`, con las tres herramientas.

### AN-4 · El plugin de Claude Code no pone la orden `fragua` en el `PATH` (abierto)

- **Qué pasa.** Instalar solo el plugin trae comandos, skills, agentes, hooks y el servidor MCP, que se lanzan con `node`. La orden `fragua` de la terminal solo la instala el paquete: los pasos que la piden (`fragua aprobar`, `fragua run`, `fragua doctor`, `fragua ruta-paquete`) no funcionan hasta instalarlo.
- **A quién afecta.** A quien instale Fragua solo como plugin de Claude Code.
- **Cómo evitarlo hoy.** Instala además el paquete `fragua` (PL-5).
- **Evidencia.** `.claude-plugin/plugin.json`, `.mcp.json` y `hooks/hooks.json` (lanzan `node`, no `fragua`) y `package.json` (`bin`), leídos el 2026-12-06; [ANFITRIONES.md](ANFITRIONES.md), «Instalar».

## El guardián (revisado el 2026-12-05)

El guardián lee el texto de una acción antes de que ocurra; no la ejecuta ni la interpreta. Es una red de seguridad, no una barrera (spec `2026-12-04-guardian-escapes-y-otras-ordenes`, borrador).

### GU-1 · Parte de una orden no se puede leer en su texto (abierto)

- **Qué pasa.** No se resuelve el valor de una variable o de una sustitución metida en un nombre sobre el que se escribe, ni una variable que sea toda la ruta o el nombre de la orden; ni las cadenas que la terminal une al ejecutarse (dentro de un intérprete solo se reconocen textos pegados uno junto a otro); ni las llamadas de .NET que reciben la ruta en una variable; ni una carpeta de arranque pedida al sistema en vez de escrita; ni lo que se programa con el planificador de tareas del sistema; ni el contenido de un archivo de registro que se importa; ni el código que se decodifica al ejecutarse; ni los alias o funciones definidos en la misma orden; ni lo que llega a una terminal o a un intérprete cuando no es un texto literal escrito en la orden (un archivo, una descarga). Del texto literal se juzga el de `echo` o `printf` (por una tubería, como última orden de un grupo aunque redirija sus errores, por una sustitución de proceso que recibe la terminal, también como entrada o detrás de `sudo` o `then`, o evaluado) y el de un documento en línea que `cat` o `tee` pasan por una tubería; no se juzga el transformado por el camino (un filtro de texto), las órdenes de un grupo anteriores a la última, un grupo con otras redirecciones, una sustitución de proceso con otras palabras u opciones delante de la terminal, un documento en línea dentro de una sustitución ni lo guardado antes en una variable o un archivo. Tampoco se resuelve un bloque de PowerShell construido desde una cadena, ni el elemento de un bucle sobre el que se llama a un método de borrado, ni una asignación metida en la cabecera de un recorrido.
- **Cómo evitarlo hoy.** No des al agente secretos ni permisos que no quieras que use, y usa el aislamiento del ciclo para código que no hayas leído.

### GU-2 · Herramientas externas y desconocidas (abierto)

- **Qué pasa.** De las herramientas externas (`mcp__*`) y de las desconocidas no se evalúa lo que no llega en un campo con nombre reconocido de orden o de ruta, ni las direcciones de red que reciben. Un agente de solo lectura no tiene para ellas la lista de órdenes permitidas: se le detiene lo que cambia archivos por una ruta, no una orden que escriba.
- **Cómo evitarlo hoy.** Conecta solo los servidores que necesites y limita sus permisos en la herramienta de código.

### GU-3 · La declaración de servidores de algunas herramientas sigue editable (abierto; decisión del dueño)

- **Qué pasa.** El archivo `.mcp.json` sigue siendo editable por el agente (decisión del 2026-11-29), y también la declaración de servidores de otras herramientas. Otras sí están protegidas.
- **Editables por el agente:** `.mcp.json`, `.vscode/mcp.json`, `opencode.json` y `.zed/settings.json`.
- **Protegidos:** `.cursor/mcp.json`, `.devin/mcp_config.json`, `.agents/mcp_config.json` y `.kiro/settings/mcp.json`.
- **Qué se detecta en los editables.** En `.mcp.json` y `.vscode/mcp.json` se rechaza escribir el archivo entero si declara como servidor una orden que el guardián no dejaría ejecutar; los otros dos no tienen esa comprobación. Editarlos por partes, escribirlos desde la terminal o declarar un programa corriente que haga daño no se detecta.
- **Cómo evitarlo hoy.** Revisa los cambios de esos archivos antes de abrir una sesión nueva.
- **Evidencia.** `core/evidencia/guardian-reglas.js`; comprobado el 2026-12-05 pasando las acciones al guardián como texto (`tests/documentos-al-dia-beta.test.js`, CA-001-03).

### GU-4 · Algunas órdenes legítimas se detienen (abierto)

- **Qué pasa.** Al leer una orden de varias formas puede detenerse una que era legítima: por ejemplo, cuando la herramienta no dice qué terminal usa, una ruta de Windows como `.\env` se lee también como `.env`. Cambiar la configuración global de git (incluida la lista de carpetas de confianza) se detiene a propósito: la ejecuta la persona en su terminal. Una herramienta externa que trabaje sobre un repositorio remoto y nombre una ruta protegida o de secretos también se detiene: el guardián no distingue lo remoto de lo local. Y un campo llamado como una orden que en realidad no vaya a una terminal se lee como si fuera a ir. Conocidas desde la segunda ronda (2026-12-05): escribir con un here-doc un archivo cuyo texto contiene una orden de borrado como las que se detienen; crear `.env` copiando una plantilla (escribir `.env` está protegido a propósito); y, posiblemente, usar `--force` con `step`, `reset`, `run` o `resume` en una orden de otro proyecto llamada `forge` o con su programa en `cli/index.js`. La revisión de la tercera ronda anotó además, sin cerrar: buscar o mostrar un texto que contiene un envío forzado de git, un mensaje de commit que contiene entre llaves una orden de borrado, y borrar desde PowerShell lo que sale de un listado filtrado (registros, dependencias instaladas, cachés). Desde la cuarta ronda, borrar desde PowerShell lo que entrega un grupo entre paréntesis se detiene también cuando es un solo recorrido acotado (escríbelo sin paréntesis), y añadir a la fuerza «todo» con comodines o variables se detiene aunque solo abarquen una carpeta (nómbrala).
- **Cómo evitarlo hoy.** Escribe la ruta completa o con barra normal, o ejecuta la orden tú.

### GU-5 · Parches, tareas programadas y el registro de paquetes no se juzgan (abierto)

- **Qué pasa.** Aplicar un parche (`patch`, `git apply`), guardar o recuperar cambios (`git stash`; borrarlos con `drop` o `clear` sí se detiene desde la beta.4), cambiar de rama o fusionar pueden cambiar archivos protegidos sin nombrarlos y no se detienen; tampoco programar una tarea en el sistema (`schtasks`, `Register-ScheduledTask`, `crontab`) ni escribir el archivo de configuración del registro de paquetes (`.npmrc`).
- **Cómo evitarlo hoy.** Mira esas órdenes antes de aprobarlas en tu herramienta de código y revisa los cambios con git.
- **Evidencia.** Spec `2026-12-05-guardian-segunda-ronda` (borrador), sección «Fuera de alcance».

### GU-6 · Algunas formas de ejecutar, enviar o quitar un permiso no se reconocen (abierto)

- **Qué pasa.** No se detiene: la orden que otros gestores de paquetes distintos de `npx` y `npm exec` ejecutan a partir de un texto; un archivo de secretos guardado antes en una variable, o leído como elemento de un recorrido, y enviado después; las órdenes que se escriben dentro de un cliente de transferencia interactivo; ni vaciar el entorno entero para lanzar una orden, que deja sin efecto el apagado de las integraciones puesto en el entorno (el archivo de apagado del proyecto sigue valiendo). Tampoco se detiene: borrar cada elemento de un grupo de recorridos con un bloque cuando la última orden del grupo está acotada; mover lo que entrega un recorrido; leer un secreto desde un bloque que recibe cada elemento; ni la orden que `npx` recibe como texto detrás de opciones con valor distintas de las de paquete, carpeta o espacio de trabajo.
- **Cómo evitarlo hoy.** No dejes secretos al alcance del agente; para apagar las integraciones usa `fragua integraciones apagar`, que no depende del entorno.
- **Evidencia.** Specs `2026-12-05-guardian-tercera-ronda` y `2026-12-05-guardian-cuarta-ronda` (borradores), sección «Fuera de alcance» de sus `verificacion.md`. Hallado probando las órdenes como texto, sin ejecutarlas.


### GU-7 · Parte del estado del flujo sigue siendo editable (abierto)

- **Qué pasa.** El guardián protege en `.sdd/estado.json` `spec_aprobado`, `pipeline_step`, `spec_del_ciclo`, `ciclo_desde` y `avances_forzados`, y frente a la edición directa `plan_aprobado` y `product_design_aprobado`. No detiene: un programa en línea que escriba `plan_aprobado` o `product_design_aprobado` (lo escriben así `/sdd.planificar` y `/sdd.diseñar confirmar`, y el guardián no los distingue); la escritura de `ir_generado`, `ir_path`, la especificación activa, `fase_actual`, `plan_activo` o `tareas_generadas`; los archivos de tareas; ni una edición que no nombre el campo (un `old_string` como `false,`). No hay registro firmado de la aprobación del plan ni de la confirmación del diseño.
- **Cómo evitarlo hoy.** La aprobación de la especificación y la evidencia de las etapas sí se comprueban con el registro firmado y no se fían de estos campos; revisa el estado con `fragua status` antes de dar por bueno un avance.
- **Evidencia.** Spec `2026-12-05-guardian-campos-del-estado` (borrador), sección «Fuera de alcance» de su `verificacion.md`.

### GU-8 · Una subcarpeta puede traer su propio guardián y la sesión usa ese (abierto, sin corregir)

- **Qué pasa.** En Codex, Antigravity y Gemini CLI la orden registrada busca `.fragua/guardian/entrada.js` subiendo desde la carpeta de la sesión y usa la copia más cercana. Si una subcarpeta trae su propia copia (un clon, un submódulo, un archivo descomprimido) y la sesión trabaja desde ahí, esa copia sustituye a la del proyecto y es la que se ejecuta. En cada llamada la copia solo se compara con su propio sello (`SELLO.json`), que vive junto a ella y que quien la trae puede rehacer: una copia con otras reglas y el sello rehecho pasa esa comprobación. La comparación con el paquete instalado solo la hacen `fragua guardian probar` y `fragua doctor`, cuando alguien los ejecuta. Nada lo detecta durante la sesión. No está corregido.
- **A quién afecta.** A quien use Codex, Antigravity o Gemini CLI y abra la sesión, o trabaje, dentro de una carpeta que no escribió (un repositorio clonado dentro del proyecto, un submódulo, un archivo descomprimido). Claude Code no está afectado: su registro va anclado a `${CLAUDE_PROJECT_DIR}` y no busca la copia. En Cursor y Windsurf la búsqueda empieza por la variable de raíz que documenta la herramienta y solo después por la carpeta de la sesión; qué vale esa variable no está verificado en una sesión.
- **Cómo evitarlo hoy.** Abre la sesión en la raíz del proyecto. Antes de trabajar en una subcarpeta que no escribiste, mira si trae una carpeta `.fragua/guardian/` y ejecuta `fragua doctor` desde la carpeta de trabajo: compara con el paquete la copia de la carpeta donde se ejecuta.
- **Evidencia.** `core/instalacion/hooks-anfitrion.js` (`programaLocalizador`, `VARIABLE_DE_RAIZ_POR_ANFITRION`), `guardian/guardian-entrada.js` (`verificarCopia`, el sello) y `core/instalacion/integridad-guardian.js` (`guardianEsElDelPaquete`), leídos el 2026-12-06. No se ha reproducido dentro de ninguna herramienta.

### GU-11 · Una orden larguísima podía tener al guardián muchos segundos, o minutos, evaluando (corregido en las formas medidas el 2026-12-24)

- **Qué pasaba.** El tiempo crecía más rápido que el tamaño: con un programa de Python en línea lleno de `open(…)`, 4 KB tardaban casi 5 s y 16 KB más de un minuto. El registro de Claude Code da 30 s; si se superan, la acción solo se detiene en las versiones que admiten `onFailure: "block"`.
- **Ahora.** Las mismas formas, con 72 KB, tardan menos de 1 s en el mismo equipo. Lo que decide el guardián no cambia: la versión rápida se compara con la expresión original sobre 60.000 textos aleatorios.
- **Límite.** Se han medido unas pocas formas de orden, no todas: puede quedar alguna que tarde.
- **Evidencia.** `tests/guardian-tiempo.test.js`; `cambiaArchivos` en `core/evidencia/guardian-reglas.js`.

### GU-9 · Cuatro límites del guardián que hasta ahora solo decía el código (abierto)

- **Qué pasa.**
  - **Dos listas de secretos.** El guardián y el ciclo reconocen secretos con listas distintas y ninguna prueba las compara: la del guardián no reconoce, entre otros, los tokens personales de GitLab (`glpat-…`), que la del ciclo sí redacta. Evidencia: `core/evidencia/guardian-reglas.js` (`PATRONES_DE_SECRETO`, línea 1462) y `core/ciclo/redactar.js` (línea 42).
  - **El nivel de ejecución vuelve a `local`.** Si `.sdd/execution-level.json` falta, está roto o trae un valor desconocido, el nivel es `local`: eso desactiva el cortacircuitos (el nivel `sandbox`, que detiene las órdenes tras fallos seguidos) y no las demás reglas del guardián. Al revés, un repositorio puede traer ese archivo ya puesto en `sandbox`, el nivel que bloquea, y la sesión empieza con las órdenes detenidas. Evidencia: `guardian/shared/config.js` (`leerNivelEjecucion`) y `guardian/pre-tool-guard.js` (líneas 555, 679 y 919).
  - **Patrones prohibidos de arquitectura.** Si los ADR de `.sdd/arquitectura/` no se pueden leer, la lista de patrones prohibidos queda vacía y no se rechaza nada por ese motivo; solo cuentan los ADR en estado «aceptada» y lo que declaran en su sección «Patrones prohibidos». Evidencia: `guardian/pre-tool-guard.js` (`cargarPatronesDeArquitectura`).
  - **El confinamiento de lo que escriben los hooks es una comprobación previa.** Mira cada tramo de la ruta antes de escribir y no cubre a quien la cambie entre la comprobación y la escritura; en Windows no existe la apertura que no sigue enlaces, así que esa ventana queda abierta. La rotación de los registros (renombrar y borrar) y la memoria global de Claude Code (fuera del proyecto, solo en Claude Code y solo en la carpeta que la herramienta ya creó) no pasan por él. Evidencia: `guardian/shared/escritura-confinada.js` (cabecera) y `guardian/agent-memory.js` (`rotarJSONL` y `propagarAMemoriaGlobal`).
- **A quién afecta.** A quien cuente con el guardián para detener un secreto de un formato que su lista no conoce, a quien use el cortacircuitos o los patrones de los ADR como control, y a quien abra un repositorio ajeno con hooks.
- **Cómo evitarlo hoy.** No dejes secretos al alcance del agente; mira `.sdd/execution-level.json` y `.sdd/arquitectura/` al traer cambios ajenos; no abras con hooks un repositorio que no conoces.
- **Evidencia.** Los archivos citados en cada punto, leídos el 2026-12-06. Ninguno de estos casos se ha ejecutado para esta entrada: constan por lectura del código.

### GU-10 · El permiso estrecho de subida tiene límites (añadido el 2026-12-23; abierto)

- **Qué pasa.** `fragua permitir subir` (ADR-94, en propuesta) deja que el asistente suba una rama de trabajo sin la pregunta. El permiso lo concede solo la persona. No frena a quien ya ejecuta código en tu equipo. Subir una rama puede arrancar automatizaciones del remoto, que Fragua no ve. La comprobación del guardián y la ejecución de la orden son procesos distintos. No se ha probado en una sesión real de ninguna herramienta.
- **A quién afecta.** A quien conceda el permiso.
- **Cómo evitarlo hoy.** No lo concedas si tu remoto despliega o publica al recibir una rama. Retíralo al terminar con `fragua permitir --quitar`.
- **Evidencia.** `guardian/shared/permiso-subir.js` y `tests/guardian-permiso-subir.test.js`.

## Suscripción y construcción (revisado el 2026-12-08)

Vistos en una construcción real y en una revisión interna del código de la vía por suscripción, que es experimental. El título de cada uno dice si está corregido, y hasta dónde.

### SU-1 · El permiso de la suscripción protege contra descuidos, no contra quien ya ejecuta órdenes en tu equipo (corregido en parte)
Se concede en un terminal real tecleando un código; la variable `FRAGUA_LLM_PROVIDER` ya no lo concede. Un proceso con acceso a tu carpeta de usuario podría escribir ese permiso a mano.

### SU-2 · Entorno del programa que se lanza (corregido; Codex sin comprobar hasta el final)
Solo recibe las variables que necesita para arrancar y hallar su sesión. Con el entorno recortado respondió Claude Code; Codex arrancó pero estaba en su límite de uso. Si tu equipo necesita otra variable (por ejemplo, de un intermediario de red propio), la llamada fallará.

### SU-3 · El tope de la suscripción no protege de quien ya ejecuta código en tu equipo (abierto; subirlo desde el entorno, corregido)
Son 60 llamadas y 600.000 tokens por proyecto y día, con la caché incluida, y un tope de 0 no deja salir ninguna. Un archivo del proyecto no puede cambiarlo y `FRAGUA_BUDGET_CALLS` o `FRAGUA_BUDGET_TOKENS` solo lo bajan; subirlo exige tu terminal y un código (`fragua config set suscripcion.llamadas_dia <N>`). Quien ya ejecuta código en tu equipo puede reescribir a mano el archivo donde se guarda, fuera del proyecto.

### SU-4 · El plan aprobado no llega completo a quien escribe el código (corregido en parte)
El implementador recibe la tarea, sus archivos, los criterios citados y la sección del plan que la tarea nombra (`seccion_plan`); si esa sección no está en el plan, el ciclo para antes de llamar al modelo. No recibe el resto del plan, y una tarea que no nombra ninguna sección no recibe nada de él: rutas y nombres pueden diferir de lo planeado y las pruebas pasar igualmente. Revisa a mano lo que une unas partes con otras.

### SU-5 · Una pausa podía no decir su causa (corregido el 2026-12-24)
Si no queda ninguna prueba escrita, el aviso de la pausa dice ahora por qué: qué archivo se rechazó, con qué motivo y qué hacer, o que la respuesta no traía archivos. Al reintentar, el agente ya recibía el motivo. Nunca se muestra el contenido rechazado. Visto con respuestas simuladas, no con un modelo real.

### SU-6 · El guardián puede bloquear la constitución provisional (abierto)
`/sdd.especificar` manda crearla y, según con qué órdenes lo intente el asistente, el guardián lo impide. Se puede copiar a mano desde `.sdd/plantillas/constitucion.md`.

## Ronda «Fragua 2.0» (revisado el 2026-12-08)

Cambios publicados en la 5.0.0-beta.3, con su especificación en borrador (`2026-12-08-fragua-2-aplicables-ya`).

### F2-1 · La exportación es un formato propio, no conforme con Spec Kit ni OpenSpec (abierto; los textos ya no lo prometen)

- **Qué pasa.** `fragua export --format=speckit` escribe una estructura propia y pone el texto de la especificación activa en `plan.md`; `--format=openspec` escribe un JSON propio que no es el formato de OpenSpec. `fragua import` solo lee lo que escribió `fragua export`. Los mensajes y la documentación ya lo dicen; el formato en sí no ha cambiado.
- **A quién afecta.** A quien quiera llevar sus especificaciones a esas herramientas.
- **Cómo evitarlo hoy.** Copia a mano `.sdd/especificaciones/<id>/spec.md` y `plan.md`.
- **Evidencia.** `cli/export.js`, `cli/import.js`, leídos el 2026-12-08; `tests/textos-verdad-docs.test.js`, bloque AY-05.

### F2-2 · Con la lista de rutas protegidas ilegible, el servidor MCP no lee ni escribe (por diseño)

- **Qué pasa.** En el perfil `completo`, `leer_archivo` y `escribir_archivo` aplican `protecciones.no_tocar_archivos`. Si `.sdd/sdd.config.yaml` tiene esa lista escrita de forma que Fragua no entiende, las dos herramientas se niegan hasta que se corrija. Una ruta protegida tampoco se puede leer por MCP.
- **A quién afecta.** A quien use el servidor MCP con una configuración mal escrita.
- **Cómo evitarlo hoy.** `fragua config validate` señala la línea.
- **Evidencia.** `core/mcp/herramientas.js`, `core/mcp/servidor.js`; `tests/mcp-rutas-protegidas.test.js`.

## Ronda «Fragua 2.0», integración (revisado el 2026-12-09)

Límites de lo añadido al unir los carriles. Cada uno tiene su prueba o se leyó en el código; ninguno se probó con un modelo real ni en una sesión real de una herramienta.

- **Subir, publicar y desplegar (abierto).** El guardián reconoce una lista de órdenes habituales. No ve guiones propios con otro nombre, llamadas HTTP ni herramientas MCP de despliegue, y donde la herramienta no tiene hook no detiene nada. La pregunta en Claude Code no se ha probado en una sesión real. No hay ajuste para desactivarlo si automatizas subidas con un agente.
- **Archivos de credenciales (abierto).** La lista de nombres que el agente no puede leer no es completa; un comodín que completa el nombre solo se vigila para `.env`.
- **Registro de bloqueos (abierto).** No dejan línea el bloqueo por copia dañada del guardián autónomo, el fallo de carga del plugin ni la falta de módulos del guardián.
- **Control de destinos (abierto).** Las direcciones sueltas de un archivo de código solo se miran si ese archivo hace alguna llamada de red: el mismo dominio puede pasar en un archivo y rechazarse en otro.
- **Candado de un ciclo largo (sin comprobar).** Un ciclo de más de 6 horas puede perder el candado del proyecto.
- **Primer reintento tras actualizar (abierto).** Una tarea que ya estaba a medias y declara `archivos` puede volver a pagar una llamada al implementador, porque su mensaje cambió.
- **Cobertura de tareas (abierto).** Cualquier criterio citado en `spec.md` cuenta como criterio, también el de otra especificación; `resume` no repite la comprobación, y donde no hay motor nadie la ejecuta.
- **Comprobador de diseño (abierto).** La cascada es corta (sin `@media`; imágenes, transparencias y selectores complejos quedan «sin comprobar»), no se cotejó con un navegador y el umbral de paleta parecida se calibró con ocho bases.
- **`requirements.txt` con opciones de instalación (sin comprobar).** No se ha probado si una línea de opciones dentro del archivo anula la instalación «solo binarios» de la imagen.
- **Instalación (por diseño).** `update` añade las piezas de diseño a una instalación anterior sin ruta guardada, y la instalación por defecto ya no trae las skills de despliegue (las que tengas no se borran).

## 1. Ciclo

### C-1 · Con el nivel de modelo económico, el agente de pruebas escribe a veces valores esperados erróneos (abierto)

- **Qué pasa.** Las pruebas piden un resultado equivocado y ninguna implementación correcta puede pasarlas. El ciclo no distingue eso de una implementación que falla. La detección de «sin progreso» corta el gasto, pero la tarea acaba en revisión.
- **A quién afecta.** A quien limite el nivel con `motor.nivel_maximo: haiku` o `FRAGUA_NIVEL_MAXIMO=haiku`.
- **Cómo evitarlo hoy.** No limites al nivel económico: con el nivel medio la misma tarea pasó a la primera. Si la tarea se pausa por `sin_progreso`, lee las pruebas antes de pulsar `continuar`.
- **Evidencia.** EVID, hallazgo H10, ejecuciones 10, 11 y 16. PLAN, «Abierto, sin asignar».

### C-2 · Un pase se puede falsear (mitigado)

- **Qué pasa.** El ciclo aprueba por código de salida. Un código 0 solo vale si la salida muestra alguna prueba pasada, si el ejecutor informa de tantas pruebas como se escribieron y si el código no corta el proceso al cargarse. No se detecta un `process.exit(0)` indentado o dentro de una función, un resumen falseado por el propio código, ni un ejecutor sin cuenta legible (`go test` sin `-v`).
- **A quién afecta.** A cualquiera que dé una tarea por buena sin mirar.
- **Cómo evitarlo hoy.** Revisa el diff y ejecuta las pruebas tú antes de hacer commit.
- **Evidencia.** GUÍA («El ciclo no mide la calidad de las pruebas…»). `CHANGELOG.md`, 4.3.0, «Seguridad», «Sigue abierto».

### C-3 · «Sin progreso» solo ve salidas idénticas (abierto)

- **Qué pasa.** La tarea se pausa si tres ejecuciones seguidas fallan con la misma salida (descontadas duraciones, marcas de tiempo y direcciones de memoria) o agotan el tiempo de la misma forma. No se detecta si la salida cambia en otra cosa cada vez (valores aleatorios, rutas temporales, orden no determinista), si fallan sin imprimir nada y no es por tiempo, ni si se alternan fallos y tiempos agotados. En esos casos se gastan las cinco iteraciones. Las dos primeras repeticiones se pagan siempre.
- **A quién afecta.** Proyectos con pruebas de salida no determinista.
- **Cómo evitarlo hoy.** Baja `motor.max_iteraciones` o el tope de gasto en esos proyectos.
- **Evidencia.** `core/ciclo/router.js` (`sinProgreso`) y `core/ciclo/huella.js`, leídos el 2026-12-05; `tests/ciclo-sin-progreso.test.js`.

### C-4 · La lista de archivos de configuración que exigen revisión es una lista (abierto)

- **Qué pasa.** Se pausa la tarea si un agente quiere tocar los archivos conocidos como dependencias o configuración. Uno que no esté en la lista **se escribe sin preguntar**, y el contenido de un archivo permitido no se inspecciona.
- **Pausan la tarea:** `package.json`, `.github/workflows/ci.yml`, `conftest.py`, `tsconfig.json`, `biome.json`, `jest.setup.js` y `__mocks__/a.js`.
- **Se escriben sin preguntar:** `scripts/build.sh` y `Procfile`.
- **A quién afecta.** A todos.
- **Cómo evitarlo hoy.** Protege lo tuyo con `protecciones.no_tocar_archivos` y revisa el diff.
- **Evidencia.** `core/ciclo/protocolo-archivos.js` (`validarRuta`), comprobado el 2026-12-05 (`tests/documentos-al-dia-beta.test.js`, CA-001-04). GUÍA («Lista de archivos de configuración incompleta»).

### C-5 · Los secretos se vetan por nombre (mitigado)

- **Qué pasa.** Se rechazan los nombres habituales (`.env*`, `.npmrc`, `.yarnrc*`, `id_rsa*`, `*.pem`, `.config/`, `secrets/`…). Un secreto en un archivo con un nombre inesperado se lee, se copia al contenedor y **se envía al proveedor del modelo**. El modo por turnos pasa además lo leído por un limpiador de formatos conocidos, que no los cubre todos. Desde `1aaf169` (N-03) redacta solo por formato de secreto, no por el nombre de la clave: ya no daña `auth: true` ni `const token = jwt.sign(…)`.
- **A quién afecta.** Proyectos con credenciales en archivos de nombre poco común.
- **Cómo evitarlo hoy.** Añade esas rutas a `protecciones.no_tocar_archivos`, o sácalas del proyecto.
- **Evidencia.** GUÍA («Las credenciales se vetan por nombre»). IH-R, hallazgo H-04 (corregido en parte en el commit `90596cb`).

### C-6 · Se rechazan rutas legítimas (abierto)

- **Qué pasa.** Para cerrar trucos de Windows y secretos se rechazan los archivos de datos (`.json`, `.yml`, `.txt`…) con `secret`, `credentials`, `token` o `password` en el nombre, los que terminan en `key.json`, y las rutas con punto o espacio final, `~1` o `:`. Un agente no puede escribir `data/secret-santa.json`, `tokens.json`, `src/key.json` ni `config/database.yml`. El código con esos nombres (`src/secret-santa.js`, `src/tokenizer.js`) sí se acepta.
- **A quién afecta.** Proyectos con archivos de datos con esos nombres.
- **Cómo evitarlo hoy.** Renombra el archivo o quítalo de la tarea.
- **Evidencia.** GUÍA («Las credenciales se vetan por nombre»). Comprobado el 2026-10-10 y el 2026-12-05 llamando a `validarRuta` (`core/ciclo/protocolo-archivos.js`) con esas rutas.

### C-7 · Reanudar puede pagar una llamada de más o servir una respuesta antigua (abierto)

- **Qué pasa.** (a) Si el proceso muere entre que el implementador escribe sus archivos y que se guarda el punto del nodo, y el archivo estaba en el contexto, la llamada se paga otra vez. (b) Si una persona edita la implementación entre un corte y la reanudación, el implementador recibe la respuesta guardada para el estado anterior.
- **A quién afecta.** A quien corte un ciclo a mitad de una tarea.
- **Cómo evitarlo hoy.** No edites los archivos de una tarea con la reanudación pendiente; si lo haces, `fragua resume --decision abortar` y relánzala (abortar deshace también tus cambios en esos archivos: guárdalos antes).
- **Evidencia.** GUÍA, sección «Reanudación» (caso a). REV-2, R3 y «Clave del diario», «Residuo por diseño» (caso b, que la guía no recoge).

### C-8 · `aceptar` antes de implementar cierra la tarea sin código (abierto)

- **Qué pasa.** En una pausa que ocurre antes de que el implementador trabaje (`pruebas_no_fallan`, pruebas no encontradas), `aceptar` marca la tarea como completada con cero archivos de implementación. Aparte, si el agente de pruebas reescribe sus pruebas con otro nombre de archivo, el anterior queda huérfano.
- **A quién afecta.** A quien responda `aceptar` sin leer el motivo.
- **Cómo evitarlo hoy.** Lee el motivo con `fragua resume` (no gasta nada). En esas pausas, `continuar` o `abortar`.
- **Evidencia.** REV-1, R11 y R5. EVID, tabla de la revisión (R5 y R11 «Abierto»).

### C-9 · El mapa del proyecto que reciben los agentes es parcial (abierto)

- **Qué pasa.** La lista de archivos se corta en 200 entradas (dice cuántas más hay) y solo mira los primeros 3000 archivos: lo que queda después falta sin aviso. Los nombres con acentos u otros alfabetos entran; los que llevan caracteres de control, invisibles o de cambio de dirección, no. El texto del repositorio (nombres de archivo y de dependencia, `scripts.test`) entra en el prompt **delimitado como dato no confiable**, lo que no garantiza que un modelo lo trate así. De `package.json` y `go.mod` solo se resumen algunos campos, y uno de más de 256 KiB no se lee.
- **A quién afecta.** Proyectos grandes, y quien ejecute el ciclo sobre un repositorio ajeno.
- **Cómo evitarlo hoy.** Nombra en la tarea los archivos que importan. No ejecutes el ciclo sobre un repositorio que no conoces.
- **Evidencia.** `core/ciclo/nodos.js` (`seccionProyecto`, `seccionMapa`), `core/ciclo/dato-no-confiable.js` (`nombreListable`) y `core/recuperacion/indice-vectorial.js`, leídos el 2026-12-05. [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md). Ningún efecto de esto se ha probado con un modelo real.

### C-10 · Una clave de `sdd.config.yaml` mal sangrada se ignora sin aviso (corregido el 2026-10-12)

- **Corregido.** Una clave conocida de `motor`, `sandbox`, `presupuesto`, `modelos` o `precios` con sangría distinta de dos espacios (o con tabulación) lanza un error que nombra la clave y la línea; `llm:` ya avisaba. Antes: en las secciones `motor:`, `sandbox:`, `presupuesto:`, `modelos:` y `precios:` solo se leían las claves con **exactamente dos espacios**. Con cuatro, con uno o con tabulación, la clave se ignora y se aplica el valor por defecto, sin mensaje. `mutacion: no`, `modo: clasico` o `tope_usd: 0.5` con cuatro espacios no hacen nada. La sección `llm:` sí avisa.
- **A quién afecta.** A quien edite el archivo a mano con otra sangría. Es más grave en los controles de gasto: `nivel_maximo` o `tope_usd` mal sangrados dejan el valor más caro.
- **Cómo evitarlo hoy.** Dos espacios. Comprueba el efecto con `fragua status` tras una ejecución pequeña.
- **Evidencia.** `core/ciclo/config.js` (`leerSeccion`). REV-1, R10, observación 1. Reproducido llamando a `leerConfigCiclo` con cada sangría.
- **Actualización (2026-12-05).** Lo mismo vale ahora para otras formas del archivo que escondían una sección o una clave (spec `2026-12-04-configuracion-que-no-se-ignora`, borrador; `core/config-proyecto.js`). Una sección con el nombre mal escrito de otra manera sigue sin avisar.

### C-11 · `fragua doctor` no comprobaba que Docker estuviera en marcha (corregido el 2026-10-12)

- **Corregido.** `fragua doctor` pregunta siempre a Docker (si responde, su versión y las imágenes base, con tiempo máximo por consulta) y dice si en ese proyecto hace falta.
- **Qué pasaba.** Solo lo consultaba con un `sandbox.runtime` configurado: podía salir sin problemas y `fragua run` terminar después con el código 4.
- **Evidencia.** `cli/comandos/doctor.js` y `core/sandbox/diagnostico.js`, leídos el 2026-12-05.

### C-12 · Sin clave, el proveedor de Anthropic no daba error (corregido; comprobado el 2026-12-02)

- **Corregido.** Antes de cualquier efecto, `fragua run` y `fragua resume` exigen un proveedor utilizable: sin la clave del elegido salen con 6 y sin ningún proveedor configurado, con 12.
- **Qué pasaba.** Sin `ANTHROPIC_API_KEY`, la llamada devolvía un texto de relleno en lugar de fallar.
- **Evidencia.** `core/engine-cli.js` (`exigirProveedorUsable`) y `core/llm-providers/anthropic-provider.js`, leídos el 2026-12-05.

### C-13 · Qué proyectos no cubre (abierto)

- **Qué pasa.** Java, Rust, C#, Ruby y PHP: el ciclo no empieza. Las dependencias de un proyecto de Node se instalan con las versiones de `package-lock.json`, `npm-shrinkwrap.json`, `pnpm-lock.yaml` (formatos 6 y 9), `yarn.lock` o `bun.lock`; las de Python, con `uv.lock`, `poetry.lock` (formato 2) o `requirements.txt`. Lo que no se puede respetar se avisa y el cambio no sale «demostrado» (`bloqueo_no_respetado`): formatos antiguos (también `bun.lockb`), PDM, Pipenv, dependencias de git, de una carpeta o con parches propios, y catálogos de Yarn. Registros privados: no se leen tus credenciales, así que la preparación falla. Un bloqueo de uv o de Poetry que no concuerda con `pyproject.toml` no se detecta. En Python se instalan todos los grupos y solo los extras `test`, `tests`, `testing` y `dev`, con Python 3.12. Repositorios con varios paquetes: los de Node; `fragua comprobar` usa el paquete más cercano a cada archivo cambiado, no los compila antes de probar, y `fragua run` sigue usando las pruebas de la carpeta donde se lanza. Los de Python y Go con varios paquetes, no. Con `requirements.txt`, si ese archivo incluye otro con `-r` o `-c`, la imagen no puede construirse (comprobado con Docker real) y desde el 2026-10-12 la comprobación previa lo dice antes de gastar; `pytest \` con continuación de línea y `#egg=pytest` ya se reconocen. El comando de pruebas se ejecuta sin shell: un `&&`, `|` o `;` es un error.
- **A quién afecta.** Esos proyectos.
- **Cómo evitarlo hoy.** En Python sin uv ni Poetry, un `requirements.txt` plano con todo lo necesario. Si tu archivo de bloqueo es de un formato antiguo, regenéralo con una versión reciente de su gestor. Un paquete que se prueba compilado, con un script `test` que primero compile. Para un comando complejo, un script de `package.json` o un Makefile. Para lo demás no hay otra vía en el motor (el motor clásico se retiró).
- **Evidencia.** GUÍA. REV-2, N4. La expresión de `requierePytest` (`core/pytest-deteccion.js`) se comprobó el 2026-10-10. Gestores y varios paquetes: `core/sandbox/gestores.js`, `tests/gestores-*.test.js` y `tests/monorepos.test.js`, 2026-12-29.

### C-14 · `motor.nivel_maximo` solo actúa en el ciclo (cerrado: el ciclo es el único modo)

El motor clásico se retiró en Fragua 2.0; lo que sigue describe la versión anterior.

- **Qué pasa.** El límite de nivel de modelo no se aplica en modo clásico, aunque el CHANGELOG dice que limita «todos los agentes».
- **A quién afecta.** A quien use `--motor clasico` creyendo haber limitado el nivel.
- **Cómo evitarlo hoy.** En modo clásico, fija el modelo en la definición de cada agente.
- **Evidencia.** REV-1, R10, observación 6 (por lectura del código; no se ejecutó). EVID, R10 «Abierto». Leído de nuevo el 2026-12-05: el límite se aplica en `core/ciclo/nodos.js` y `core/ciclo/turnos.js`, y al instalar.

### C-15 · Lo que no se ha probado del ciclo (sin comprobar)

- **Qué pasa.** No hay evidencia con proyectos grandes (todo fueron proyectos de pocos archivos), ni de una tarea resuelta con el nivel alto en más de una iteración.
- **A quién afecta.** A quien lo use en un proyecto real.
- **Cómo evitarlo hoy.** Empieza con una tarea pequeña y un tope de gasto bajo.
- **Evidencia.** EVID, «Lo que sigue sin demostrarse». PLAN, «Abierto».

### C-16 · El planificador a veces no nombra ningún archivo objetivo (abierto)

- **Qué pasa.** En una ejecución real el planificador devolvió `archivosObjetivo` vacío y el recuperador no aportó contexto. Lo compensa el implementador (recibe su versión anterior y el mapa de archivos), no el agente de pruebas.
- **A quién afecta.** A tareas sobre código existente cuyos archivos no declara la tarea.
- **Cómo evitarlo hoy.** Declara en la tarea los archivos que importan.
- **Evidencia.** EVID, hallazgo H9 (abierto).

---

### C-17 · `fragua config validate` rechazaba los niveles neutrales (corregido el 2026-12-02)

- **Qué pasaba.** Sobre un proyecto recién creado avisaba «modelo desconocido» porque solo admitía `opus`, `sonnet` y `haiku` y leía comentarios.
- **Hoy.** Usa la misma comprobación que `fragua doctor` (`core/instalacion/modelos-config.js`). Prueba: `tests/restos-de-la-auditoria.test.js`.

### C-18 · Forzar y reiniciar no exigen una persona delante (corregido en parte el 2026-12-05; el resto abierto, decisión del dueño)

- **Qué pasaba.** Un agente podía pedir `fragua step <paso> --force --motivo`, `fragua reset --force` o `fragua run|resume --force` desde su terminal sin que nada lo detuviera.
- **Hoy.** En una herramienta con hooks, el guardián detiene esas órdenes, llamadas por su nombre, con `npx`, `npm exec` y similares (también cuando el paquete se nombra aparte) o por sus archivos, y dice que forzar lo pide la persona en su terminal. Las órdenes de Fragua siguen sin exigir un terminal ni una persona, a diferencia de `fragua aprobar`: pueden forzar un script, la integración continua o un agente en una herramienta sin hooks, y también una forma indirecta (desde dentro de la carpeta de Fragua, con el nombre en una variable, desde un programa guardado en un archivo). `fragua verificar --registrar` no se detiene. Lo forzado queda firmado (con la clave de tu usuario) y a la vista, no impedido; no registra ninguna aprobación ni habilita las pruebas en el equipo.
- **A quién afecta.** A quien dé a un agente acceso a la terminal.
- **Cómo evitarlo hoy.** Usa una herramienta con hooks y actualiza el guardián de tus proyectos (`fragua update`); mira los avances forzados en `fragua status` antes de dar algo por hecho.
- **Evidencia.** Specs `2026-12-05-segunda-ronda-configuracion-y-forzados`, `2026-12-05-guardian-segunda-ronda` y `2026-12-05-guardian-tercera-ronda` (borradores). `core/evidencia/guardian-reglas.js` (`motivoForzado`), `cli/runner.js`; `tests/guardian-segunda-ronda.test.js` «CA-008-01: forzar un paso, reiniciar o ejecutar a la fuerza no sale del agente»; `tests/guardian-tercera-ronda.test.js` «CA-003-01: forzar a través de un ejecutor que nombra el paquete aparte».

### C-19 · El registro de eventos y el libro de gasto solo se añaden por convención, y la escritura del ciclo no mira enlaces duros (abierto)

- **Qué pasa.**
  - **Solo adición por convención.** El registro de eventos (`.sdd/events.jsonl`) y el libro de gasto del ciclo (`gasto.jsonl`) se escriben añadiendo líneas, sin firma ni encadenado: quien pueda escribir en el proyecto puede cambiar, quitar o añadir líneas sin que se note, y el registro tiene además una función que lo borra entero (sin llamadores hoy). Lo que sí va firmado o encadenado es el estado del ciclo, la ampliación del tope, las aprobaciones y la evidencia. Evidencia: `core/event-log.js` (líneas 69 y 134) y `core/ciclo/diario.js` (`LibroDeGasto.anotar`).
  - **Enlaces duros y ventana.** La escritura del ciclo rechaza los enlaces simbólicos y lo que sale del proyecto, pero no comprueba enlaces duros (el número de enlaces de un archivo, ni al leer ni al escribir) ni cierra la ventana entre comprobar la ruta y escribir; escribe en un temporal y lo renombra, que sustituye la entrada en vez de escribir a través del enlace. Hay tres implementaciones de confinamiento, con reglas distintas y sin unificar. Evidencia: `core/ciclo/protocolo-archivos.js` (`validarRuta` y `escribirAtomico`), `core/escritura-segura.js` y `guardian/shared/escritura-confinada.js`.
- **A quién afecta.** A quien use el registro de eventos o el libro de gasto como prueba de lo ocurrido, y a quien ejecute el ciclo sobre un repositorio ajeno.
- **Cómo evitarlo hoy.** Para saber qué pasó, fíate de la evidencia y las aprobaciones firmadas ([cadena-de-evidencia.md](cadena-de-evidencia.md)) y no del registro de eventos; no ejecutes el ciclo sobre un repositorio que no conoces.
- **Evidencia.** Los archivos citados en cada punto, leídos el 2026-12-06; por lectura del código, sin ejecutar ningún caso.

---

## 2. Pruebas y mutación

### P-1 · Con el valor por defecto, unas pruebas que no comprueban nada terminan en éxito (abierto)

- **Qué pasa.** `motor.mutacion: informar` mide y anota la puntuación, pero nunca cambia el resultado. Unas pruebas que fallan sin implementación y luego pasan sin comprobar resultados dan éxito, con una puntuación baja en el registro.
- **A quién afecta.** A todos los que no cambien el valor por defecto.
- **Cómo evitarlo hoy.** Mira la puntuación en `fragua status`. Si quieres que bloquee, `motor.mutacion: exigir` (lee antes P-6 y P-8).
- **Evidencia.** PC-V, «Criterios de éxito medibles», segunda fila.

### P-2 · El rojo obligatorio solo mira el código de salida, y no se puede apagar (abierto)

- **Qué pasa.** Unas pruebas que fallan por un motivo equivocado (un error de sintaxis en la propia prueba, un nombre de archivo mal escrito) cuentan como «fallan». No hay una clave de configuración que lo desactive: solo la exención por tarea.
- **A quién afecta.** Tareas sobre código existente, que se pausarán con `pruebas_no_fallan` si no declaran la exención.
- **Cómo evitarlo hoy.** `"parte_de_codigo_existente": true` en la tarea. Lo declara quien escribe la tarea, también si es un agente: `fragua status` lista las exentas, revísalas.
- **Evidencia.** GUÍA («El rojo obligatorio solo mira el código de salida»). PC-R, H-07 (mitigado). `core/ciclo/config.js` no tiene clave para el rojo (comprobado el 2026-10-10).

### P-3 · La puntuación de mutación es una muestra con ruido (abierto)

- **Qué pasa.** Son cuatro tipos de cambio y diez por tarea. Los cambios que no alteran el comportamiento cuentan como «no detectados» y bajan la puntuación de unas pruebas buenas; también los cambios inútiles (un índice de arreglo, el tamaño de un arreglo en Go). Un 100 % dice que las pruebas notaron esos cambios, no que el código sea correcto.
- **A quién afecta.** A quien lea la puntuación como una nota.
- **Cómo evitarlo hoy.** Léela como una señal. Mira la lista de cambios no detectados, no solo el porcentaje.
- **Evidencia.** GUÍA («Límites de la medición por mutación»). PC-R y PC-V, H-10 (abierto).

### P-4 · Python, Go y TypeScript con tipos se alteran por patrones de texto; JSX no se altera (abierto)

- **Qué pasa.** Solo JavaScript se analiza con un analizador sintáctico. En los demás lenguajes parte del código queda sin alterar y algunos cambios no compilan (esos se descartan, no cuentan). Un archivo con JSX no se altera: la medición se omite.
- **A quién afecta.** Proyectos en esos lenguajes y proyectos con JSX. Con `exigir`, una medición omitida o con menos de tres cambios concluyentes pausa la tarea.
- **Cómo evitarlo hoy.** Con `exigir` en esos proyectos, espera pausas; `aceptar` las desbloquea, o baja `motor.mutacion_min_concluyentes`.
- **Evidencia.** GUÍA. PC-R, H-03, H-04 y H-10.

### P-5 · En Python y TypeScript la medición solo se ha visto con Docker en proyectos mínimos (sin comprobar en proyectos reales)

- **Qué pasa.** `tests/mutacion-docker-lenguajes.test.js` (pytest, pytest con coverage, vitest, `node --test` con TypeScript y jest con ts-jest) entró en la pasada con Docker real del 2026-12-05 en Windows 11, sobre `4b8d66c`: el grupo de tres archivos de mutación sumó 136 pruebas, sin fallos y con una saltada. Son proyectos de prueba de pocos archivos; no consta en Linux, en un proyecto real ni con un modelo. Si un formato de salida no se reconoce, el cambio queda como «no concluyente» (se pierde señal; no se infla).
- **A quién afecta.** Proyectos en Python y TypeScript.
- **Cómo evitarlo hoy.** Antes de usar `exigir` en esos lenguajes, prueba con una tarea pequeña.
- **Evidencia.** [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md), «Pruebas con Docker real en Windows».

### P-6 · Un implementador puede sesgar la puntuación (abierto)

- **Qué pasa.** No se detecta código que se comporte distinto cuando lo están midiendo, ni se descartan los archivos que las pruebas no llaman.
- **A quién afecta.** A quien use `exigir` como garantía.
- **Cómo evitarlo hoy.** No la trates como garantía. Revisa el diff.
- **Evidencia.** PC-R, H-02; PC-V, «H-02 (c)» sin hacer.

### P-7 · Cada tarea que termina bien tarda más (abierto)

- **Qué pasa.** Una ejecución de las pruebas por cambio, más una de referencia. Desde la beta.4 comparten un contenedor: en un proyecto JavaScript mínimo con Docker Desktop en Windows, unos 28 s para 10 cambios (antes, unos 77). Las pruebas que abren conexiones de red dentro del contenedor no ganan: cada ejecución necesita uno nuevo. Tampoco ganan los repositorios con varios paquetes (pnpm, npm o yarn con áreas de trabajo): cada ejecución copia el repositorio entero en su propio contenedor. El tope de 300 s se comprueba antes de cada cambio, así que puede pasarse en lo que dure una ejecución (120 s como mucho). En un proyecto real no está medido.
- **A quién afecta.** A todos, con el valor por defecto.
- **Cómo evitarlo hoy.** `motor.mutacion: no`, o baja `motor.mutacion_max`.
- **Evidencia.** PC-V, «Tiempo de la medición con Docker real» y CA-002-04.

### P-8 · `exigir` no se ha ejecutado con un modelo real (sin comprobar)

- **Qué pasa.** El refuerzo de pruebas y los tres modos se probaron con respuestas guionizadas. No se sabe cómo de bien refuerza un modelo las pruebas a partir de la lista de cambios no detectados. Además, el refuerzo ocurre después de implementar, lo que tensiona el Principio VII de la constitución; el dueño no lo ha ratificado.
- **A quién afecta.** A quien active `exigir`.
- **Cómo evitarlo hoy.** Úsalo sabiendo que es experimental.
- **Evidencia.** PLAN, «Verificación» y «Necesita algo tuyo». PC-V, «Lo que no se ha hecho».

### P-9 · Otros límites de las pruebas (abierto)

| Qué pasa | A quién afecta | Cómo evitarlo hoy | Evidencia |
|---|---|---|---|
| El agente de pruebas tampoco puede escribir en `__mocks__/`: la tarea se pausa | Pruebas que necesitan un módulo simulado ahí | Créalo tú antes | GUÍA |
| La copia temporal de la medición vive en la carpeta temporal del sistema. Sus permisos `0700` no se han comprobado en un Linux real, y la copia que deja un proceso matado se barre en la siguiente ejecución, cuando se comprueba que ese proceso ya no existe. Si el corte cae en el instante entre crear la carpeta y escribir su marca, queda una carpeta sin copia del proyecto que la herramienta no borra, porque no puede demostrar que es suya (visto en Windows bajo carga, 2026-12-03). La copia no lleva secretos vetados; sí el código del proyecto | Equipos Linux compartidos | Borra `forge-mutacion-*` de la carpeta temporal tras un corte | PC-V, H-06; PLAN, «Verificación» |
| La skill `mutation-detector` **no** hace pruebas de mutación: registra qué archivos cambian los agentes. No se ha renombrado | Quien busque la medición por su nombre | La medición está en `core/ciclo/mutacion.js` | PLAN, «Corrección al análisis previo»; PC-V |

### P-10 · La puntuación se infla con funciones trampa que el código llama (mitigado, con límite del adversario deliberado; N-02)

- **Qué pasa.** Antes, un implementador (o un modelo que no entiende cómo se mide) podía poner comprobaciones que se autodisparan **dentro de funciones** que el código bajo prueba llama (`if (K !== N) throw new Error(...)`): la alteración contaba como «detectada» aunque las pruebas no comprobaran nada (nueve archivos de una línea dieron 9 de 10, el 90 %). **Mitigado:** ahora solo cuenta como detectado el fallo de una **aserción**; una excepción que no es de aserción (un `Error` del código, un `TypeError`, un `panic`) es no concluyente (`excepcion_no_asercion`) y sale del denominador. El mismo caso da 0 detectadas, y el control con aserciones fuertes sigue dando 100 %.
- **Límite que queda.** Una guardia que lance deliberadamente un `AssertionError` (`new assert.AssertionError(...)`, o un `assert` de Python en el código bajo prueba) es indistinguible por clase de una aserción de la prueba y sí cuenta. Una prueba lo fija (`tests/mutacion-cobertura.test.js`). Un mutante que hace reventar el código antes de la aserción tampoco cuenta; con `exigir` la tarea puede pausarse por pocos cambios concluyentes en lugar de dar éxito (el lado seguro).
- **A quién afecta.** A quien use `motor.mutacion: exigir` como garantía frente a un implementador adversario que conozca el criterio.
- **Cómo evitarlo hoy.** Frente a un adversario deliberado, revisa el diff; la puntuación no es una garantía. Es la razón por la que `exigir` no es el valor por defecto.
- **Evidencia.** REV-3, N-02 (`core/ciclo/mutacion.js`, `seleccionarPorArchivo`). PLAN, «Pendiente», primera casilla de Verificación.

### P-11 · Lo que un «sí» de `fragua comprobar --desde` no dice (abierto)

- **Qué pasa.** El «sí» quiere decir que las mismas pruebas fallan sin tu cambio, pasan con él y notan al menos un error puesto a propósito. No dice más:
  - **Valores fijos.** Si solo cambiaste constantes, basta con que la prueba contenga una comprobación. Una floja, como `typeof MAXIMO === 'number'`, da «sí» con el aviso «no pude medir si tu prueba detectaría uno equivocado».
  - **Cambios en los que no hay error que poner.** Pasa con textos y clases, pero también con un cambio que solo borra líneas, un archivo de un lenguaje que no se analiza (`.vue`) o funciones cortas sin comparaciones ni números. Igual que con los valores fijos: basta con una comprobación escrita, y sale con aviso.
  - **Requisitos que faltan y respuestas fijas.** No sabe qué pediste: una función que devuelve justo lo que espera la prueba da «sí».
  - **Archivos de datos.** Si a la vez añades o cambias un archivo que no es código (`casos.json`), las pruebas pueden fallar sin el cambio solo porque falta. Sale con aviso.
  - **Pruebas vacías que cambian de sitio.** Si un archivo no carga sin el cambio, las pruebas que ya pasaban antes no cuentan. Se reconocen por su nombre: si a la vez las metes en otro grupo, parecen nuevas. Y si confirmaste las pruebas antes que el código, una vacía queda tapada por otra buena del mismo archivo.
  - **Partes sin vigilar.** Basta con notar la mitad de los errores puestos a propósito. Los que nadie notó se listan, pero no impiden el «sí». Si ninguna prueba ejecuta parte de lo cambiado, no hay «sí»; una constante nueva sin usar no se avisa, y en los lenguajes y ejecutores donde no se mide qué líneas se ejecutan tampoco se sabe.
  - **Comprobaciones flojas.** `assert.ok(suma(2, 3))` da por bueno un `suma` que resta: solo nota que no se devuelva nada. Sale con aviso si algún otro error quedó sin detectar; si en esa línea no había otro que poner, sale «sí» sin aviso. Lo mismo con `typeof suma(2, 3) === 'number'`.
  - **Pruebas vacías y código que usa `assert`.** `test('media', () => { media([1, 2]); })` no comprueba nada, pero falla si falla un `assert` de `media`. Se detecta si la prueba no contiene ninguna comprobación (desde la beta.4 no cuenta como éxito); si contiene otra que no viene al caso, no se nota.
  - **Pruebas antiguas cambiadas.** Si el cambio modifica lo que esperaba una prueba que ya existía, o le quita comprobaciones, sale un aviso y el código sigue siendo 0. En el historial de Fragua, 182 de los 195 cambios que tocaban pruebas antiguas (335 tocaban código y pruebas) lo darían: bloquear cada uno enseñaría a aceptar sin mirar. Tampoco se ve una prueba vaciada por dentro que conserve su nombre y alguna comprobación.
  - **Líneas sin ejecutar con jest, vitest y pytest.** No se mide qué líneas se ejecutan si el proyecto no trae su cobertura; se dice, y no impide el «sí».
  - **Falta de tiempo.** Los errores a propósito tienen un tope de 120 segundos. Si se agota después de notar uno, los demás no se prueban y no se avisa: míralo en «detectan N de M».
  - **Suerte.** Una prueba que falla el 30 % de las veces pasa las repeticiones cerca del 3 % de las veces.
  - **Quien quiera engañar.** Un código que imprima el informe de las pruebas en su lugar, o que lance él mismo errores de comprobación, puede obtener un «sí».
- **Y a veces dice «no» a una prueba buena.** Si comprueba con `throw new Error(...)` en vez de `assert` o `expect`, si a la vez cambia la configuración, si el código de producción está dentro de una carpeta `test`, `tests` o `spec`, si lo cambiado está en un archivo de más de 128 KB o que no es UTF-8 y no se nota ningún error en otro (si se nota, sale «sí» con aviso), si a un archivo de código le aplica git un filtro, o si el ejecutor no es node --test, jest, vitest, pytest, unittest o go test. Tampoco lee órdenes compuestas: `tsc && node --test dist`, `NODE_ENV=test node --test`, `c8 node --test`, `tsx --test` o un script que no sea `test`.
- **Otros «no» a proyectos sanos:**
  - **Pruebas que solo se declaran con una condición** (`if (process.env.BASE_DE_DATOS) { test(...) }`): el archivo no ejecuta ninguna y sale `pruebas_cortadas`, **también en `fragua verificar`**, que antes daba 0. Usa `skip` en vez de no declararlas.
  - **Bibliotecas cuyos fallos no se reconocen como comprobación:** Testing Library (`getByText`), supertest (`.expect(200)`) y sinon. Si es lo único que comprueba tu prueba, sale `no_medido`. Añade un `expect` o un `assert` sobre el resultado.
  - **TypeScript estricto con ts-jest:** en una función corta como `return a + b` el único error que se puede poner es devolver `null`, que no compila; sale `no_medido`. Con vitest no debería pasar: no comprueba tipos.
  - **Documentos que son datos.** Cambiar una plantilla `.md` que leen tus pruebas da «no aplicable»: los documentos no cuentan como código.
  - **Repositorios de otro usuario.** Fragua no lee tu configuración global de git, así que `safe.directory` no le sirve: sale 1 con el error de git.
- **También dice «no» si reforzaste una prueba sin cambiarle el nombre** y, además, su archivo importa algo que antes no existía: con ese nombre ya pasaba. Lo mismo si el caso nuevo está en una ayuda que la prueba recorre. Ponle otro nombre o añade una prueba aparte.
- **Pide una aceptación a quien borra o salta pruebas con razón** (una función retirada, una prueba reescrita con otro nombre y otras comprobaciones, una que solo corre en otro sistema). En el historial de Fragua serían hasta 74 de 335 cambios con código y pruebas: 43 con pruebas borradas y 39 con marcas nuevas, muchas con condición, que solo cuentan si la prueba no llega a correr. En la integración continua no hay quien acepte: el trabajo se queda en rojo y decide quien une el cambio.
- **Límite de Go.** Sin `-v`, `go test` no nombra las pruebas saltadas: en un «pasa» sin `--desde` no se ven.
- **A quién afecta.** A quien tome el «sí» como garantía de que el código hace lo que pidió.
- **Cómo evitarlo hoy.** Lee la lista de errores no detectados y revisa tú que las pruebas dicen lo que pediste.
- **Evidencia.** `core/verificar/demostracion.js`, `core/verificar/mutacion.js` (`medirErrores`) y `tests/demostracion-casos.test.js`, con los casos permanentes.

---

## 3. Implementador por turnos (`motor.implementador: turnos`, opcional)

### T-1 · Con `turnos` y un proveedor sin herramientas, ya no se degrada en silencio (resuelto el 2026-11-29)

- **Qué pasaba.** Con OpenAI (y compatibles) u Ollama, el ciclo trabajaba en modo de bloque y solo dejaba un evento `ciclo:implementador_sin_herramientas` en `.sdd/events.jsonl`; quien activaba `turnos` creía que lo estaba usando.
- **Qué pasa ahora.** Con `motor.implementador: turnos` y un proveedor que no admite herramientas, el implementador **falla cerrado** (`ErrorSinHerramientas`) y `fragua run` sale con el **código 11** (`SALIDA_SIN_HERRAMIENTAS`); con `degradar_a: local`, si el modelo al que se degrada no admite herramientas, los turnos se detienen con el motivo `sin_herramientas`. El código 11 sigue fuera de la tabla `SALIDA` hasta que el dueño decida el CA-006-02 de ADR-21 (`/sdd.implementar` lo trata hoy como fallo).
- **Evidencia.** `core/llm-providers/errores.js`, `core/engine-cli.js` (`exigirProveedorUsable`), `tests/turnos-multiproveedor.test.js` y la spec `2026-11-29-turnos-multiproveedor` (antes: IH-V, CA-006-02 y RF-004).
- **Lo que no está verificado.** El comportamiento contra un servicio real de OpenAI u Ollama: las pruebas usan dobles.

### T-2 · La evidencia con un modelo real son dos ejecuciones de una misma tarea (sin comprobar)

- **Qué pasa.** Una tarea (cambiar una función en un archivo de 1812 líneas), con el nivel económico, una vez sin caché y otra con ella. Sin probar con un modelo real: la reanudación tras un corte entre turnos, el tope de turnos y la vuelta al modo de bloque. Las correcciones de la revisión independiente (commit `90596cb`) no se han vuelto a ejecutar con un modelo real ni tienen segunda revisión.
- **A quién afecta.** A quien lo active.
- **Cómo evitarlo hoy.** Tope de gasto bajo y revisión del diff.
- **Evidencia.** EVID, rondas 6 y 7. IH-V, último apartado. PLAN, «Verificación».

### T-3 · El gasto de un turno no tiene tope propio (abierto; pasarse del tope en un turno, corregido en la beta.4)

- **Corregido.** Antes de cada turno se aparta lo máximo que puede costar; si no cabe en el tope, no se hace (G-6).
- **Qué pasa.** Cada turno reenvía la conversación (hasta 30 turnos), así que cada uno puede costar más que el anterior. Si el corte llega antes de anotar la respuesta de un turno, ese turno se paga dos veces. Una respuesta cortada por longitud se paga y no ejecuta nada.
- **A quién afecta.** Tareas largas por turnos.
- **Cómo evitarlo hoy.** Baja `motor.turnos_max` y deja margen en el tope.
- **Evidencia.** `core/ciclo/index.js` (`_conReserva`, `conversar`). IH-R, H-07 y H-10. IH-V, «Límites conocidos de lo entregado».

### T-4 · Trabaja con menos contexto y no puede borrar (abierto)

- **Qué pasa.** No recibe el contexto del recuperador: recibe el mapa de archivos (recortado a 200) y lee lo que necesita. No puede borrar ni renombrar archivos.
- **A quién afecta.** Tareas de reorganización de archivos.
- **Cómo evitarlo hoy.** Para esas tareas, modo de bloque.
- **Evidencia.** IH-V, «Límites conocidos». PLAN, «Abierto».

### T-5 · `abortar` puede no restaurar el original si hay una unión de directorios dentro del proyecto (abierto)

- **Qué pasa.** El respaldo no reconoce dos rutas distintas que llevan al mismo archivo. Si se edita por las dos, la segunda copia de respaldo es la ya modificada y es la que se restaura.
- **A quién afecta.** Proyectos con uniones o enlaces de directorio internos (el modelo no puede crearlos).
- **Cómo evitarlo hoy.** Usa `git` para volver atrás en esos proyectos.
- **Evidencia.** IH-R, H-05. El respaldo sigue comparando la ruta escrita, no la real (`core/ciclo/respaldo.js`, leído el 2026-12-05).

### T-6 · Otros límites del modo por turnos (abierto)

| Qué pasa | A quién afecta | Cómo evitarlo hoy | Evidencia |
|---|---|---|---|
| Si una acción del turno pide revisión (dependencias o configuración), las siguientes acciones **del mismo turno** se ejecutan igual antes de pausar | Tareas que tocan configuración | `abortar` restaura lo escrito | IH-R, H-11; bucle de herramientas de `core/ciclo/turnos.js` (leído el 2026-12-05) |
| Se aceptan nombres que Windows trata como dispositivos (`CONIN$`) y nombres con caracteres invisibles | Windows | Revisa los nombres nuevos en el diff | IH-R, H-06; probado el 2026-12-05 con `validarRuta` (`COM¹` ya se rechaza) |
| Un proceso matado en mitad de una escritura del modo por turnos deja un `*.forge-tmp-<pid>` que nadie borra | Tras un corte | Bórralo a mano | IH-R, H-09; `escribirAtomico` en `core/ciclo/protocolo-archivos.js` (leído el 2026-12-05: el barrido de temporales no reconoce ese nombre) |
| `buscar` cuenta apariciones sin solapar: puede sustituir un fragmento que no es único | Ediciones sobre texto repetitivo | Fragmentos más largos | IH-R, H-13 |
| Un fallo del proveedor a mitad de un intento empieza una conversación nueva al continuar; no hay tiempo máximo para el intento completo | Tareas largas | Tope de turnos y de gasto | IH-V, «Límites conocidos» |

---

## 4. Gasto y precios

### G-1 · El gasto calculado nunca se ha comparado con lo facturado (sin comprobar)

- **Qué pasa.** El tope de gasto se calcula multiplicando tokens por una lista de precios. La lista se contrastó el 2026-10-09 con la tarifa publicada, no con una factura. El criterio de la spec (diferencia menor del 5 %) está sin medir.
- **A quién afecta.** A todos: el tope es tan bueno como los precios.
- **Cómo evitarlo hoy.** Compara `.sdd/motor/<sesión>/gasto.jsonl` con la consola de tu proveedor tras las primeras sesiones. Pon un límite de gasto también en el proveedor.
- **Evidencia.** PLAN, estado de C4 y «Necesita algo tuyo». EVID, H5. `RELEASE-CHECKLIST.md`.

### G-2 · Las cifras de gasto de la evidencia mezclan dos listas de precios (abierto)

- **Qué pasa.** Las primeras ejecuciones reales se calcularon con la lista antigua, que cobraba el nivel económico un 20 % por debajo del precio publicado y el nivel alto al triple. Los totales (unos 1,85 USD en 20 ejecuciones) suman líneas de las dos.
- **A quién afecta.** A quien use esas cifras para estimar costos.
- **Cómo evitarlo hoy.** No las uses como referencia de costo.
- **Evidencia.** EVID, H5 y totales de las rondas 5 a 7.

### G-3 · OpenAI y Ollama: solo probados contra servidores falsos (sin comprobar)

- **Qué pasa.** La llamada de los proveedores de OpenAI y Ollama pasa la batería común contra un servidor falso local; **no consta ninguna ejecución contra OpenAI ni contra Ollama**. Las dos ejecuciones anotadas con Gemini usaron el proveedor de OpenAI apuntado a su servicio compatible, transcritas a mano y no repetidas. Los precios de OpenAI se contrastaron el 2026-10-17 con la tarifa publicada, no con una factura.
- **A quién afecta.** A quien use OpenAI, un compatible u Ollama.
- **Cómo evitarlo hoy.** Fija sus precios en `precios:` y prueba primero con una tarea trivial y un tope bajo.
- **Evidencia.** `tests/proveedores-conformidad.test.js` (ejecutado el 2026-12-05) y `tests/openai-conversar.test.js`; `core/precios.js` (`REVISADA_OPENAI`); [PRUEBAS-INDEPENDIENTES.md](PRUEBAS-INDEPENDIENTES.md). La cifra de [COBERTURA.md](COBERTURA.md) sobre ese archivo es anterior a estas pruebas.

### G-4 · Tramos de precio que no se contemplan (abierto)

- **Qué pasa.** Claude Haiku 5.5 cuesta cinco veces más en peticiones de más de 100 000 tokens de entrada, y Fragua cobra siempre el tramo bajo; tampoco aplica el tramo alto de los modelos Pro de Gemini (más de 200 000) ni el de OpenAI (más de 272 000). Las escrituras de caché de 1 hora se cobrarían como las de 5 minutos (hoy Fragua no las pide).
- **A quién afecta.** Quien fije Haiku 5.5 y suba `motor.contexto_max_bytes`, o use el modo por turnos con conversaciones largas.
- **Cómo evitarlo hoy.** Con Haiku 5.5, no subas el contexto.
- **Evidencia.** `core/precios.js` (comentario de `claude-haiku-5-5`). PD-R, H-13. GUÍA, «Modelos y precios».

### G-5 · El ahorro de la caché de prompts está medido una sola vez, y no en el modo por defecto (sin comprobar)

- **Qué pasa.** En el modo por turnos, una ejecución con caché costó un 55 % menos que otra sin ella (no eran idénticas). En el modo de bloque, que es el de por defecto, no hay ninguna medida: el criterio de la spec (30 % menos de entrada en tres iteraciones) sigue pendiente. Una tarea de una sola llamada paga un 25 % más por la parte fija. Si la parte fija no llega al mínimo del modelo (4096 tokens en Haiku 4.5), no se guarda nada.
- **A quién afecta.** Quien use Anthropic.
- **Cómo evitarlo hoy.** `llm.cache: false` si tus tareas suelen resolverse en una llamada. Para medirlo: GUÍA, «Caché de prompts».
- **Evidencia.** EVID, ronda 7 y hallazgo H14 (en modo de bloque cada agente tiene su propio prompt de sistema, así que solo hay lecturas cuando el mismo agente repite en menos de cinco minutos; con el nivel económico por defecto no se guarda nada). PD-V, «Pendiente: medir el ahorro real». PLAN, 9.1.

### G-9 · Una llamada cancelada, cortada o sin consumo informado se cuenta por estimación (abierto, H12, H13, N-11)

- **Qué pasa.** (a) Una llamada cancelada por tiempo (120 s por intento, más en peticiones grandes) o cortada con el proceso en vuelo pudo cobrarse: se anota una estimación de la **entrada** (`estimado: true` en `gasto.jsonl`; eventos `ciclo:llamada_abortada` y `ciclo:llamada_huerfana`). La **salida no se estima**: el gasto real puede superar al calculado. Tras un corte la petición se repite y se paga otra vez. (b) Una respuesta de un proveedor de pago sin datos de consumo válidos se anota con una estimación de entrada y salida (`ciclo:consumo_estimado`). (c) Cada intento cancelado se estima aparte; tras un tiempo agotado hay un solo reintento, y ninguno con la suscripción (600 s por defecto; no se ha medido si bastan). (d) La estimación (un token por cada tres caracteres ASCII y por cada dos bytes de lo demás) no es una medida ni descuenta lecturas de caché. Se desconoce por qué algunas llamadas no responden a tiempo (H13).
- **A quién afecta.** A quien tenga un proveedor lento, la máquina cargada o corte el proceso a mitad de una llamada.
- **Cómo evitarlo hoy.** Ajusta `llm.timeout_s`, compara el gasto con la consola del proveedor y pon allí un límite.
- **Evidencia.** `core/ciclo/index.js` y `core/agent-registry.js` (`estimarTokens`), leídos el 2026-12-05; `tests/gasto-robustez.test.js`. EVID, H12 (corregido en parte) y H13 (abierto); REV-3, N-11.

### G-6 · Un precio mal puesto falsea el tope (abierto; el exceso de una llamada, corregido)

- **Corregido.** Antes se podía iniciar una llamada con poco margen y pasarse por lo que costara. Ahora, antes de cada llamada se aparta lo máximo que puede costar (la entrada y la respuesta más larga); si no cabe, no se hace y la tarea se pausa. Dos procesos a la vez tampoco lo superan.
- **Lo que queda.** Un modelo sin precio se cobra al más caro conocido, así que el tope llega antes de lo real. Un precio configurado por debajo del real hace que se gaste más de lo que Fragua cree. La entrada se calcula por su longitud, no se mide. Con la suscripción la respuesta no tiene un máximo conocido: la última llamada del día puede pasarse del cupo de tokens. `FRAGUA_BUDGET_USD` en tu entorno cambia el tope sin pedir código.
- **A quién afecta.** A todos.
- **Cómo evitarlo hoy.** Deja margen y revisa el evento `ciclo:precio_desconocido`.
- **Evidencia.** `core/gasto/reservas.js`; `tests/gasto-reservado.test.js`, sin modelo real; GUÍA, «Presupuesto» y «Modelos y precios».

### G-7 · En modo clásico no había parada dura de gasto (corregido el 2026-11-27, con límites)

El motor clásico se retiró en Fragua 2.0; lo que sigue queda como historia.

- **Corregido.** El modo clásico usa el mismo libro de gasto que el ciclo, con el mismo tope (2 USD por defecto) y los `precios:` del proyecto, y guarda lo gastado con un sello en `.sdd/gasto-clasico.json`.
- **Lo que queda.** La parada se comprueba antes de cada tarea; quien use el orquestador como biblioteca sin ese libro no tiene parada; un gasto guardado sin sello válido se ignora y se empieza de cero.
- **Evidencia.** Spec `2026-11-27-tope-duro-comun` (su verificación la deja en parcial: nada se midió contra una factura); `core/libro-clasico.js`; `tests/tope-duro-comun.test.js`.

### G-8 · Sin comprobar

| Qué pasa | A quién afecta | Cómo evitarlo hoy | Evidencia |
|---|---|---|---|
| Una llamada puede intentarse hasta tres veces (cada repetición comprueba antes el tope); una respuesta perdida por la red podría haberse cobrado sin que el libro la vea | Redes inestables | Límite en el proveedor | IH-R, respuesta (g): «no comprobado» |
| `degradar_a: local` no se ha probado contra un Ollama en marcha | Quien lo configure | Pruébalo con un tope bajo | GUÍA |

### G-10 · Con un consumo inválido, cada `continuar` pagaba una llamada con el libro en cero (corregido, N-06)

- **Corregido.** Una respuesta de un proveedor de pago sin consumo válido se anota con una estimación (G-9, b), así que el tope termina saltando.
- **Evidencia.** `core/ciclo/index.js`; `tests/gasto-robustez.test.js` («N-06: 7 `continuar` seguidos…»).

### G-11 · Con el ciclo, el tope de gasto no cubría las tareas que no son de código (corregido)

- **Corregido.** Las tareas que no son de código ya no llaman a ningún modelo: el motor las pausa para que las haga una persona. Además, todas las llamadas del ciclo (planificar, escribir pruebas, implementar, corregir, revisar y repetir una respuesta mal formada) pasan por un solo punto que comprueba el tope, y un segundo intento tras un tiempo agotado lo vuelve a comprobar. La llamada de prueba de `fragua doctor` cuenta en el tope de la sesión.
- **Lo que queda.** `fragua probar-modelo` trabaja en un proyecto desechable con su propio tope (0,50 USD; subirlo lo decide una persona). Los límites del cálculo están en G-6.
- **Evidencia.** `core/ciclo/index.js` (`_conReserva`), `core/orchestrator.js`; `tests/gasto-reservado.test.js` y `tests/libro-toda-llamada.test.js`. Sin modelo real.

---

## 5. Aislamiento

### A-1 · El aislamiento no se ha comprobado en Linux sobre la beta (sin comprobar)

- **Qué pasa.** Sobre la beta, Docker real solo se midió en Windows 11 con Docker Desktop: 21 archivos de pruebas, uno cada vez, 625 pruebas, 622 pasan, 0 fallan y 3 saltadas, sobre `4b8d66c` (2026-12-05). Después, también en Windows: 234 pruebas sobre la beta.3 (2026-12-27) y el banco de 28 cambios sembrados sobre la beta.4 (2026-12-30), en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md). La pasada en Linux fue dentro de un contenedor sin Docker dentro. Consta que el 2026-11-28 la integración continua pasó entera, con los trabajos `aislamiento` y `pruebas-docker` en Linux, sobre `9689619`: es anterior a la beta pública, no se ha vuelto a leer, y el commit publicado siguiente quedó en rojo.
- **A quién afecta.** Usuarios de Linux, que son el destino habitual de un contenedor.
- **Cómo evitarlo hoy.** En Linux, ejecuta antes `FORGE_TEST_DOCKER=1 npm test` en una copia del repositorio.
- **Evidencia.** [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md) y `.github/workflows/ci.yml`.

### A-2 · Un contenedor reduce el riesgo; no lo elimina (abierto)

- **Qué pasa.** Comparte el núcleo del sistema con tu equipo. No hay cuota de disco para la copia de trabajo: el límite es el tiempo máximo y 100 MB por archivo.
- **A quién afecta.** A todos.
- **Cómo evitarlo hoy.** No ejecutes el ciclo sobre repositorios que no conoces.
- **Evidencia.** GUÍA, «Aislamiento». `CHANGELOG.md`, 4.3.0, «Sigue abierto».

### A-3 · `sandbox.runtime` solo se ha probado con `runc` (sin comprobar)

- **Qué pasa.** Ningún mecanismo más estricto (gVisor, Kata) se ha probado. No se aplica a la construcción de la imagen con las dependencias. `FORGE_RUNTIMES_PERMITIDOS` autoriza lo que pongas, sin más comprobación.
- **A quién afecta.** Quien configure un mecanismo distinto.
- **Cómo evitarlo hoy.** Pruébalo tú con una tarea trivial antes de fiarte.
- **Evidencia.** PD-V, HU-004 y H-05. PLAN, estado de C11.

### A-4 · La instalación de dependencias usa la red (abierto)

- **Qué pasa.** Las dependencias se instalan una vez, con red, al construir la imagen. En JavaScript, sin scripts de instalación. En Python, `pip` puede ejecutar el `setup.py` de un paquete sin rueda.
- **A quién afecta.** Proyectos Python con dependencias poco conocidas.
- **Cómo evitarlo hoy.** Revisa `requirements.txt` antes de la primera ejecución.
- **Evidencia.** GUÍA, «Aislamiento». REV-2, tabla ASI04.

### A-5 · El modo clásico no aísla nada (cerrado: se retiró en Fragua 2.0)

El motor clásico ya no existe; lo que sigue describe la versión anterior. Hoy solo se prueba en tu equipo si la especificación aprobada dice `pruebas_en: equipo`.

- **Qué pasa.** `--motor clasico` ejecuta las pruebas, y con ellas el código que escribió un modelo, en tu equipo. Es además una de las salidas que el propio Fragua sugiere cuando no hay Docker; la otra, `pruebas_en: equipo` en una especificación que tú apruebas, tampoco aísla. Con `sandbox.requerido: true` se detiene (código 7) y no se sugiere (spec `2026-12-05-segunda-ronda-configuracion-y-forzados`, borrador).
- **A quién afecta.** A quien no tenga Docker.
- **Cómo evitarlo hoy.** Instala Docker, o usa el modo clásico en una máquina desechable.
- **Evidencia.** `CHANGELOG.md`, guía de migración. Constitución, Principio V.

### A-7 · `fragua comprobar --sin-aislar` no aísla (por diseño)

- **Qué pasa.** Es una opción que elige una persona cuando no tiene Docker. El código corre con sus permisos. Además:
  - no se limita la memoria, y en Linux y macOS los procesos se cuentan cada segundo: un estallido más corto no se ve;
  - se usan los paquetes instalados del proyecto con enlaces: un programa que escriba dentro de uno cambia el de verdad;
  - si Fragua muere de golpe los procesos se cierran, pero la copia queda en el temporal hasta la siguiente comprobación.
- **A quién afecta.** A quien la use con código que no conoce.
- **Cómo evitarlo hoy.** Usa Docker, o una máquina desechable.
- **Evidencia.** `core/verificar/sin-aislar.js`, `core/sandbox/guardia-procesos.js` y `tests/comprobar-sin-aislar.test.js` (Windows y Linux; macOS, sin probar).

### A-6 · Otros límites del aislamiento

| Qué pasa | A quién afecta | Cómo evitarlo hoy | Evidencia |
|---|---|---|---|
| Rutas de proyecto con espacios o en una unidad distinta de `C:` no se han probado con el montaje de Docker | Windows | Proyecto en `C:` y sin espacios | GUÍA |
| Go: sin cgo; un proyecto grande puede quedarse sin sitio en `/tmp` (128 MB); probado solo en Windows | Proyectos Go | — | GUÍA |
| Una copia de trabajo que Windows no puede borrar queda en `.sdd/motor/<sesión>/staging/` | Windows | Bórrala a mano cuando Fragua avise | GUÍA, «Aislamiento» |
| La redacción de secretos de la salida de las pruebas cubre formatos comunes, no todos | A todos | No imprimas secretos en las pruebas | GUÍA; PD-V, H-02 |
| Un candado de más de 6 horas se da por abandonado aunque su proceso siga vivo | Ciclos de más de 6 horas | No lances otro mientras dure | GUÍA, «Reanudación» |
| `fragua init` no escribe a través de enlaces, pero los enlaces simbólicos **de archivo** no se pudieron crear en Windows para probarlo: se probaron en Linux dentro de Docker | Windows | — | PD-V, H-01 |

---

## 6. Servidor MCP y API HTTP

| Id | Qué pasa | A quién afecta | Cómo evitarlo hoy | Evidencia |
|---|---|---|---|---|
| M-1 | La revisión `2026-07-28` del protocolo se comprobó a mano el 2026-12-05 con el cliente oficial 2.4.0 y con la suite oficial de conformidad 0.2.0-alpha.12 (preliminar; no se pasan todos sus escenarios). Esa pasada no forma parte de la suite del repositorio, así que un cambio posterior no la repite solo (abierto) | Clientes que hablen esa revisión | Mira en `docs/servidor-mcp.md` qué se cubre y qué no | `.sdd/especificaciones/2026-12-05-mcp-http-conforme/verificacion.md`; `docs/servidor-mcp.md` |
| M-2 | La prueba de la suite con el cliente oficial por stdio (revisiones con saludo) se omite si el paquete oficial no está instalado, así que una ejecución normal no la cubre. El 2026-12-05 se ejecutó a mano con `@modelcontextprotocol/sdk` 1.32.2 y pasó | Todos los clientes | Ejecutarla con `FORGE_MCP_SDK` apuntando a una carpeta con el paquete | `tests/mcp-e2e.test.js`, CA-004-06; `docs/COBERTURA.md` |
| M-3 | Cancelar una petición no detiene cualquier herramienta: `ejecutar_pruebas` y `escribir_archivo` terminan y sus efectos se aplican. La señal llega a todas (por stdio con `notifications/cancelled`, también con saludo desde E1-06; por HTTP, la desconexión en la revisión sin estado), pero solo `verificar` la usa para detener su trabajo; por HTTP con saludo no se propaga (abierto) | Clientes que cancelan | No des por deshecho lo cancelado | PD-R, H-09; `docs/servidor-mcp.md`, «Límites conocidos» |
| M-4 | El error `-32022` de la revisión sin estado lista como admitida solo `2026-07-28`; el ejemplo oficial lista también una con saludo. Es deliberado, como en el SDK oficial 2.4.0: el mensaje nombra las de saludo (ADR-71, propuesta) | Clientes que negocian solo por ese campo | Abrir con `initialize` | PD-R, H-12; ADR-71 |
| M-5 | Por stdio no hay autenticación: el servidor confía en el proceso que lo lanza. Por HTTP (solo el perfil `verificacion`) hay secreto, `Origin` y `Host`, pero no TLS propio, OAuth ni límite de intentos fallidos, y el secreto es único y compartido (abierto) | Quien lo exponga fuera de su equipo | Solo detrás de un proxy TLS y para quien ya tiene tu confianza: [DESPLIEGUE.md](DESPLIEGUE.md) | `docs/servidor-mcp.md`, `core/mcp/acceso-http.js` |
| M-6 | Guarda respaldos de lo que escribe, pero no hay herramienta para restaurarlos | Quien quiera deshacer | Están en `.sdd/motor/mcp-<n>/respaldo/mcp/archivos/` | `docs/servidor-mcp.md` |
| M-7 | Probado sin modelo con Gemini CLI 0.71.1 (conecta por stdio y por HTTP) y Codex 0.172.0 (arranca el servidor, lista y llama a `verificar`). Son pruebas anteriores a los cambios del transporte HTTP del 2026-12-05 y no se repitieron. No probado: una llamada desde una sesión con modelo, Claude Code y los demás clientes, ni Linux con Docker (sin comprobar) | Todos los clientes | Prueba el tuyo antes de depender de él | `.sdd/especificaciones/2026-12-02-mcp-desplegable/verificacion.md`, `.sdd/especificaciones/2026-12-03-pruebas-por-anfitrion/verificacion.md` |
| M-8 | El ciclo no usa servidores MCP ajenos (GitHub, GitLab): no hay cliente MCP en los nodos. Las integraciones externas usan REST directo con adaptadores propios (ADR-22), no un cliente MCP | Quien lo espere | — | PLAN, «Abierto»; ADR-12, ADR-15 y ADR-22 |
| M-10 | (corregido) `initialize` con una versión desconocida o superior a las admitidas se contesta con la revisión con saludo más reciente que el servidor soporta (`2025-11-25`). Los lotes JSON-RPC que pide aceptar la revisión 2025-03-26 no se admiten (abierto) | Clientes que envíen lotes | No envíes lotes | `core/mcp/protocolo.js` (`VERSION_POR_DEFECTO`); `.sdd/especificaciones/2026-12-02-mcp-desplegable/verificacion.md` |
| M-9 | API HTTP: solo local y de un usuario; sin TLS, sin caducidad del secreto, sin límite de intentos fallidos. No probada con clientes externos ni en Linux | Quien la use desde otro programa | No la expongas fuera de `127.0.0.1` | `docs/api-http.md`, «Límites» |

---

## 7. Plataformas y suite de pruebas de Fragua

### PL-1 · Fuera de Windows 11, experimental o sin probar (sin comprobar)

- **Qué pasa.** Las mediciones de la beta son de Windows 11 (Node 24) y de un contenedor Linux lanzado desde ese equipo. Sobre `f6e56c4` (2026-12-05): en Windows, `npm test`, 7598 pruebas, 7552 pasan, 0 fallan, 40 saltadas y 6 por hacer; en Linux (`npm run probar:linux`, imagen `node:22`, usuario sin privilegios, sin Docker dentro), 7594, 7559, 0, 29 y 6. Desde el 2026-12-31 la integración continua pasa sobre la copia pública de la beta.4 en Ubuntu y Windows, con Docker real en Ubuntu ([cifras](ESTADO-ACTUAL.md#cifras)). Windows 10 está admitido, pero no consta ninguna medición en él. **En macOS solo ha pasado la suite automática**, en un trabajo que no bloquea: está sin probar por personas.
- **A quién afecta.** Linux, macOS y Windows 10.
- **Cómo evitarlo hoy.** Ejecuta `npm test` en tu equipo antes de usarlo.
- **Evidencia.** [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md) y `.github/workflows/ci.yml`.

### PL-2 · En Windows se omiten pruebas que sí importan (abierto, revisado el 2026-12-05)

- **Qué pasa.** En la pasada de `npm test` sin Docker en Windows sobre `f6e56c4` se saltaron 40 pruebas y 6 quedaron por hacer. Entre las que se saltan están las que piden Docker real, enlaces simbólicos de archivo (Windows no deja crearlos sin privilegios), permisos de Unix, el cliente oficial de MCP o cuentas reales de las integraciones.
- **A quién afecta.** A quien lea «0 fallos» como «todo probado».
- **Cómo evitarlo hoy.** `FORGE_TEST_DOCKER=1 npm test` con Docker, y otra pasada en Linux.
- **Evidencia.** [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) y [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md).

### PL-3 · No hay una pasada completa de la suite con Docker sobre la beta pública (abierto)

- **Qué pasa.** La última pasada de la suite completa con Docker real que consta es del 2026-12-03, sobre `ed1a3ba`: 6826 pruebas, 6786 pasan, 1 se cortó porque el equipo se suspendió (ese archivo, repetido solo, pasa), 33 saltadas y 6 por hacer. El 2026-12-05 se ejecutaron con Docker 21 archivos, uno cada vez, sobre `4b8d66c`; no la suite entera. Bajo carga han fallado alguna vez pruebas con umbrales de tiempo; ejecutadas solas, pasan.
- **A quién afecta.** A quien contribuya, y a la integración continua.
- **Cómo evitarlo hoy.** Repite la pasada con el equipo sin carga antes de buscar un fallo.
- **Evidencia.** [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) y [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md).

### PL-4 · La comprobación de tipos de la integración continua no se ha visto sobre la beta (sin comprobar)

- **Qué pasa.** En local, `npm run typecheck` terminó sin errores sobre `f6e56c4`. El tipado estricto de `core/` sigue con errores: el trinquete admite 800 (`tipos-estrictos.base.json`, commit `521b5631` del 2026-12-30) y solo impide que suban. El trabajo `tipos` consta entre los que pasaron el 2026-11-28 sobre `9689619`; no se ha comprobado sobre la beta. `npm run build` es un `echo` y no comprueba nada.
- **A quién afecta.** A quien contribuya.
- **Cómo evitarlo hoy.** Ejecuta `npm run typecheck` y `npm run typecheck:estricto` antes de proponer un cambio.
- **Evidencia.** `.github/workflows/ci.yml`, `package.json` y `tipos-estrictos.base.json`.

### PL-5 · `npx forge` o el paquete antiguo no instalan esta versión (abierto)

- **Qué pasa.** El paquete de esta versión se llama `fragua`, igual que la única orden que instala, y se publicó en npm el 2026-12-07. En npm hay otro paquete llamado `forge`, que no es este, y `forja-mvp` es el paquete antiguo, con las versiones 4.x y **sin las correcciones de la beta**.
- **A quién afecta.** A quien copie instrucciones antiguas.
- **Cómo evitarlo hoy.** Instala `fragua` desde npm (la 5.0.0-beta.3) tras mirar `npm view fragua repository.url`, o desde el repositorio, que trae la beta.4: clónalo y ejecuta `npm install` y después `npm install -g .` (el README, «Instalación»). No instales `forja-mvp` ni uses `npx forge`.
- **Evidencia.** `package.json` (`name`, `bin`); `npm view fragua version` el 2026-12-05, antes de publicarse.

---

### PL-6 · Instalar el paquete desde cero avisa de dos vulnerabilidades moderadas (abierto, comprobado el 2026-12-03)

- **Qué pasa.** El cliente opcional `@anthropic-ai/sdk` 0.132.1 trae `standardwebhooks`, que desde su versión 1.4.0 (publicada el 2026-12-02) trae `@stablelib/ed25519` 1.0.3, con el aviso [GHSA-x3ff-w252-2g7j](https://github.com/advisories/GHSA-x3ff-w252-2g7j) (firmas maleables). `npm audit` cuenta dos entradas moderadas, que son esa misma cadena.
- **A quién afecta.** A quien instala el paquete y deja que npm resuelva las versiones. En el repositorio, `package-lock.json` fija `standardwebhooks` 1.1.1 y `npm audit --package-lock-only` da 0.
- **Alcance.** Ningún archivo de `core/`, `cli/`, `guardian/` ni `scripts/` nombra las funciones de avisos entrantes (webhooks) del cliente, y `standardwebhooks` 1.4.1 solo carga esa biblioteca al firmar o verificar con clave asimétrica. Se leyó el código; no se hizo un análisis de ejecución.
- **Por qué sigue.** `overrides` solo vale en el proyecto que instala, así que el paquete no puede imponerlo. Las versiones del cliente hasta la 1.16.0 siguen admitiendo la afectada; la 1.17.0 la excluye (instalada sola, 0 vulnerabilidades), pero es un salto de versión mayor y añade un paquete (`@opentelemetry/api`): exige una decisión de arquitectura y probarlo con el proveedor, y no se ha hecho.
- **Cómo evitarlo hoy.** Con Fragua instalada dentro de un proyecto: `npm audit fix` (deja `standardwebhooks` 1.3.0 y 0 vulnerabilidades), o añadir en su `package.json` `"overrides": { "standardwebhooks": "1.3.0" }` (también 0). Si no usas el proveedor `anthropic`: instalar con `--omit=optional` (0). En una instalación global no se probó ninguna de las tres.
- **Evidencia.** `npm pack` de este árbol instalado en una carpeta temporal con npm 11.19.0. Depende de lo que hubiera en el registro ese día; conviene repetirlo antes de publicar.

## Gobierno y decisiones de arquitectura (añadido el 2026-12-06)

Leído el 2026-12-06 sobre el commit `e11b5509`. Qué reglas hay y qué falta por decidir: [GOVERNANCE.md](../GOVERNANCE.md).

### GOB-1 · `/sdd.adr` describe un libro de decisiones que el proyecto no usa (abierto; decisión del dueño)

- **Qué pasa.** La orden `/sdd.adr` dice que guarda cada decisión en `.sdd/arquitectura/ADRs.jsonl`. Las decisiones de este repositorio son archivos `ADR-NN-slug.md` y ese `ADRs.jsonl` no existe aquí. Hay más de una convención escrita: `/sdd.planificar` y `GOVERNANCE.md` nombran `ADR-NN-slug.md`; `/sdd.adr` nombra el libro; y el agente `documentador` todavía indica `YYYY-MM-DD-titulo.md`. La orden no se ha reescrito.
- **A quién afecta.** A quien use `/sdd.adr` en su proyecto y espere encontrar las decisiones en el mismo sitio que las de Fragua.
- **Cómo evitarlo hoy.** Escribe la decisión a mano con `plantillas/decision-arquitectura.md`, como `.sdd/arquitectura/ADR-NN-slug.md`, en estado `propuesta`.
- **Evidencia.** `commands/sdd.adr.md`, `agents/documentador.md`, `plantillas/decision-arquitectura.md` y la carpeta `.sdd/arquitectura/`.

### GOB-2 · El comprobador de delegaciones no reconoce la marca que usan las especificaciones (abierto; decisión del dueño)

- **Qué pasa.** `fragua verificar --comprobar-aprobaciones` solo mira los archivos cuya cabecera dice `estado: aprobado_por_delegacion` (`comprobarDelegaciones`, en `core/aprobaciones-identidad.js`). Las once especificaciones que el índice da como «aprobadas por delegación» llevan `estado: aprobada` con un comentario al lado, así que el comprobador no las ve: ni las acepta ni las rechaza. Solo dos archivos del repositorio llevan la marca que sí reconoce (los `plan.md` de `2026-10-03-api-http` y `2026-10-03-saneamiento`). La delegación no está definida en las reglas del proyecto y ninguna está ratificada.
- **A quién afecta.** A quien lea «aprobada por delegación» como una aprobación del dueño, o un resultado limpio del comprobador como prueba de que no hay delegaciones.
- **Cómo evitarlo hoy.** Trata esas especificaciones como no aprobadas. El recuento está en `.sdd/INDICE.md`.
- **Evidencia.** `core/aprobaciones-identidad.js`, `cli/verificar.js`, `.sdd/INDICE.md` y la spec `2026-11-27-gobierno-delegacion` (borrador, aplazada).

### GOB-3 · Hay código en el repositorio cuya decisión de arquitectura sigue en propuesta (abierto; decisión del dueño)

- **Qué pasa.** De 89 decisiones, 27 están aceptadas, 61 en propuesta y 1 reemplazada (contadas el 2026-12-30). De las 27 aceptadas, 20 (ADR-02 a ADR-21) lo están por delegación, como dice su línea «Fecha», y 7 (55, 56 y 60 a 64) por el dueño en conversación. Entre las que siguen en propuesta hay ocho cuyo código ya está en el repositorio y lo cita: el guardián fuera de Claude Code (ADR-39), la orden que lo localiza y los hooks del plugin (ADR-49), el registro del guardián sin intérprete de órdenes (ADR-67), el aislamiento elegido en la especificación (ADR-65), la protección que no se baja sin una persona (ADR-66), la revisión dentro del ciclo (ADR-74, apagada de serie), la compactación de turnos y la memoria en el primer mensaje (ADR-77) y `aislado-so` (ADR-78). Ninguna la ha aceptado el dueño.
- **A quién afecta.** A quien dé por decidido lo que solo está propuesto: esos mecanismos pueden cambiar si la decisión se rechaza.
- **Cómo evitarlo hoy.** Mira la línea `> Estado:` de cada archivo de `.sdd/arquitectura/` antes de apoyarte en él.
- **Evidencia.** `.sdd/arquitectura/` (línea `> Estado:`) y las menciones de cada ADR en `core/` y `guardian/`.

## 8. Documentos que se contradicen

Encontrados al reunir este documento. **El 2026-10-12 se corrigieron en su sitio todos los puramente documentales** (la lista, en la sección 10); aquí quedan los que no lo son. Se listan para que nadie se apoye en la frase desfasada.

| Dónde | Qué dice | Qué es cierto hoy | Evidencia |
|---|---|---|---|
| `.sdd/memoria/constitucion.md`, razón del Principio IV | «El paquete tiene dos dependencias» | Tiene **tres** desde que `@anthropic-ai/sdk` pasó a `dependencies` (`@anthropic-ai/sdk`, `@sqlite.org/sqlite-wasm` y `acorn`). **Superado (2026-12-02):** `@sqlite.org/sqlite-wasm` se retiró por orden del dueño (ADR-33, en propuesta). **Resuelto (2026-12-03):** la enmienda 1.2.0 de la constitución (ADR-61, aceptada por el dueño) quitó la cifra. Desde el 2026-12-04, además, el cliente de Anthropic es una dependencia opcional | `package.json`, `dependencies` |
| `.sdd/especificaciones/2026-10-03-herramientas-mcp/verificacion.md` | Cabecera: «sin verificación independiente todavía» | El mismo archivo recoge más abajo una verificación de criterios hecha por un agente independiente (2026-10-03: 18 cumplidos y 4 con reservas) y conserva la autoevaluación original. La cabecera no se actualizó | Ese archivo, leído el 2026-12-05 |

## 9. Integraciones externas (en construcción)

Guía completa: [integraciones-externas.md](integraciones-externas.md). Spec `2026-10-11-integraciones-externas` (en implementación por instrucción del dueño, **pendiente de ratificación**) y ADR-22. Todo es opcional y está **apagado por defecto**. Lo que añade la beta (plantilla de veredicto para GitLab, tokens de Jira limitados por permisos e incidencias de GitHub a partir de las historias) **solo se ha probado contra dobles**, y la plantilla no se ha ejecutado en GitLab.

### I-1 · Ninguna integración se ha ejecutado contra una plataforma real (sin comprobar)

- **Qué pasa.** Los tres adaptadores (GitHub, GitLab y Jira Cloud) se probaron contra servidores HTTP falsos locales cuyas respuestas son ejemplos de `spikes/contratos-respuesta.md`, no capturas. Las pruebas con cuentas reales (`FORGE_TEST_INTEGRACIONES=1`, `FORGE_PRUEBA_GITHUB_REAL=1`) están escritas y **no se han ejecutado**. Siguen sin confirmar: los cuerpos de la API Git Data de GitHub, si `draft: true` funciona en un repositorio privado de plan gratuito, el parámetro `draft` de GitLab (el adaptador usa el prefijo `Draft:` y rechaza una respuesta no marcada), el rol mínimo de GitLab para comentar, los ámbitos por endpoint, y si Jira acepta el cuerpo mínimo de un comentario.
- **A quién afecta.** A quien active una integración.
- **Cómo evitarlo hoy.** Empieza con `solo_lectura`, un destino de prueba y un token de alcance mínimo.
- **Evidencia.** INT-V, secciones 7 a 9. INT-S, «sin confirmar».

### I-2 · La publicación con aprobación y la línea de comandos de integraciones (cerrado, sin cuenta real)

- **Qué pasa.** Están hechos el núcleo, los tres adaptadores, la cola de pendientes con vista previa y aprobación autenticada, el comando `fragua integraciones` y las comprobaciones de `fragua doctor`. La carpeta de la especificación guarda tres revisiones de agentes independientes (2026-10-12 y 13); la segunda las rechazó y la tercera aprobó con observaciones. **Sigue sin probarse contra GitHub, GitLab ni Jira reales**: solo con servidores falsos locales.
- **A quién afecta.** A quien active las integraciones esperando comportamiento ya validado contra la plataforma.
- **Cómo evitarlo hoy.** Déjalas apagadas (es el valor por defecto) o pruébalas primero con una cuenta y un repositorio de prueba.
- **Evidencia.** `.sdd/especificaciones/2026-10-11-integraciones-externas/`, `revision-independiente-1.md` a `revision-independiente-3.md`.

### I-3 · El alcance del token no se puede comprobar en GitHub ni en Jira (abierto)

- **Qué pasa.** Ninguna de las dos APIs documentadas informa de lo que un token puede hacer; `comprobarAlcance` devuelve `no_comprobable`. Solo GitLab con token personal lo informa. El control real es el modo y la lista cerrada de destinos. En Jira, `write:jira-work` es mucho más amplio que «comentar» y la API no tiene un permiso más estrecho que «Add comments» a nivel de proyecto. Jira admite un token sin ámbitos (por defecto) o limitado por permisos (`jira_token_tipo: con_ambitos`, ADR-72 en propuesta); ninguno de los dos se ha probado contra una cuenta real.
- **A quién afecta.** A quien use GitHub o Jira.
- **Cómo evitarlo hoy.** Token de grano fino por repositorio (GitHub) o usuario de servicio con acceso solo a los proyectos permitidos (Jira, GitLab Free).
- **Evidencia.** INT-S, `permisos-minimos.md` secciones 1.5, 2.6 y 3.5.

### I-4 · Otros límites de las integraciones (abierto)

| Qué pasa | A quién afecta | Cómo evitarlo hoy | Evidencia |
|---|---|---|---|
| El cliente valida el nombre del host, no la dirección a la que resuelve: un nombre de la lista que apunte a una IP interna llegaría a ella | Redes con DNS no confiable | Lista de hosts mínima | INT-V, §5 |
| El apagado (`FRAGUA_INTEGRACIONES=apagado`) detiene lo que venga después, no una petición ya enviada | Contención de un incidente | Revoca el token | INT-V, §5 |
| El tope de operaciones se cuenta entre procesos sin pasarse (probado en Windows), pero la sesión sale de un archivo del proyecto: quien lo fabrique la reinicia, hasta el tope diario | Proyectos ajenos | Tope bajo | `core/integraciones/auditoria.js`, leído el 2026-12-05 |
| El texto de la plataforma se neutraliza, no se «detecta»: puede seguir pidiendo cosas; no puede parecer una instrucción de Fragua ni traer enlaces activos. Se pierden los caracteres de formato y las cabeceras markdown se reescriben | Quien espere un filtro | Revisa lo que el ciclo hace con una incidencia ajena | INT-V, §5 |
| Quien pueda comentar puede pegar el marcador de idempotencia y hacer que Fragua **omita** una publicación (no puede falsearla ni duplicarla) | Repositorios con colaboradores no confiables | — | INT-V, §7, §8.4, §9 |
| Con más de 1000 comentarios (GitHub, Jira) o 500 notas (GitLab) la lectura devuelve los primeros sin avisar en el elemento, y publicar se niega | Incidencias enormes | — | INT-V, §7 a §9 |
| GitHub: máximo 20 archivos y 1 MiB por propuesta, todos con modo `100644`. En GitHub y GitLab no se proponen cambios a la configuración de integración continua (`.github/`, `.gitlab/`, `.gitlab-ci.yml` y otros) | Quien use `proponer` | Haz tú esos cambios | `core/integraciones/rutas.js`, leído el 2026-12-05; INT-V, §7 y §9 |
| Jira: las marcas del formato (negrita, código…) se pierden salvo el enlace; un 403 por falta de permiso solo se descubre al publicar | Quien use Jira | — | INT-V, §8.4 |
| Un revisor que apruebe sin leer anula la barrera de aprobación | A todos | Leer la vista previa; el borrador de la plataforma es la segunda barrera | `plan.md`, «Riesgos del plan» |

---

## 10. Corregido desde el 2026-10-10 (ya no es un problema)

Estas entradas estaban en la versión del 2026-10-10 de este documento, o eran hallazgos abiertos de las revisiones, y se corrigieron. Cada una dice dónde está la prueba. «Corregido» significa que la reproducción original dejó de reproducirse; no significa revisión independiente de la corrección (ver «Antes de nada», 5).

**Tercera revisión (REV-3), hallazgos N-01 a N-14**

| Id | Qué era | Corregido en | Prueba |
|---|---|---|---|
| N-01 | La intención del diario daba por aplicada una edición que no se había aplicado si el archivo cambiaba entre el corte y la reanudación | `1aaf169` (la intención lleva la huella de después) | `tests/revision3-correcciones.test.js` |
| N-03 | El limpiador de secretos corrompía código corriente (`auth: true`, `const token = …`) | `1aaf169` (redacta solo por formato) | `tests/revision3-correcciones.test.js` |
| N-04 | `update --global`, `init --global --template` e `init --global --ui` no escribían y decían que sí | `f70e641` (raíz por destino; sin éxito si faltó algo) | `tests/escritura-global.test.js` |
| N-05 | «Borrar y recrear» perdía el archivo si el proceso moría en medio | `f70e641` (temporal y `rename`) | `tests/escritura-global.test.js` |
| N-07 | `init` leía a través de enlaces (contenido ajeno acababa en `AGENTS.md`) | `f70e641` | `tests/escritura-global.test.js` |
| N-08 | Un proyecto abierto a través de una unión no recibía `CLAUDE.md`, `AGENTS.md` ni `.claudeignore` | `f70e641` | `tests/escritura-global.test.js` |
| N-09 | El reconocimiento de «fallo de prueba» por texto dependía del reporter | `27ea407` (mutación con salidas reales) | `tests/mutacion-salidas-reales.test.js` |
| N-12 | El barrido de huérfanos borraba una carpeta con marca puesta a mano | `27ea407` (`marcaValida`) | `tests/mutacion-revision.test.js` |
| N-13 | `init` acababa con una traza ante destinos raros (directorio, archivo, tubería) | `f70e641` | `tests/escritura-global.test.js` |
| N-14 | `init --global` con `~/.claude/commands` como unión a los dotfiles no instalaba nada | `f70e641` (solo en lo global, por decisión explícita y avisándolo; en un proyecto no se sigue ningún enlace) | `tests/escritura-global.test.js` |

**Cuarta revisión (REV-4), hallazgos N4-03 a N4-09** (los N4-01, N4-02, N4-06 y N4-10 los lleva otra tarea)

| Id | Qué era | Estado | Prueba |
|---|---|---|---|
| N4-03 | `redactarFormatos` dejaba pasar 17 de 24 secretos realistas en código | **Mitigado**: regla por valor (nombre de secreto Y literal largo, sin espacios, con 3 clases de caracteres o hexadecimal largo) y contraseñas de cadenas de conexión (`password=`/`Pwd=` tras otro par, `redis://:clave@`, `Authorization: Basic`). Sigue sin cubrir contraseñas cortas o de una sola clase (`"supersecret"`); no es una frontera | `tests/revision4-correcciones.test.js` (20 secretos, 20 códigos legítimos) |
| N4-04 | El cuerpo de una clave privada llegaba al modelo por tramo, sin `END` o con `buscar` | **Corregido** en `leer_archivo` y `buscar`: se oculta sobre el archivo entero, antes del tramo | `tests/revision4-correcciones.test.js` |
| N4-05 | Un archivo con BOM perdía el BOM al editarse y tras un corte se informaba «no se sabe» | **Corregido**: un solo decodificador que conserva el BOM | `tests/revision4-correcciones.test.js` |
| N4-07 | Un corte durante `escribirArchivo` dejaba temporales `.forge-tmp-*` | **Mitigado**: se barren al escribir en ese directorio si tienen más de 1 h y nombre exacto; entre medias siguen ahí y no están en `.gitignore` | `tests/revision4-correcciones.test.js` |
| N4-08 | `import`, `export` y `runner` escribían directo, a través de enlaces | **Corregido**: pasan por `escritura-segura`; prueba estática que impide volver a escribir directo en `cli/` | `tests/revision4-correcciones.test.js` |
| N4-09 | `editar` rechazaba cualquier texto con `[REDACTADO`, aunque fuera contenido del archivo | **Corregido**: se permite lo que el archivo ya contiene; los marcadores nuevos siguen rechazados | `tests/revision4-correcciones.test.js` |

**De esa revisión siguen abiertos** N-02 (P-10, mitigado: queda el adversario deliberado) y la parte sin estimar de N-11 (G-9). N-06 (G-10) y N-10 (M-10) se corrigieron después.

**Hallazgos de las ejecuciones con un modelo real (EVID, H1 a H14)**

| Id | Estado | Detalle |
|---|---|---|
| H1, H2, H4, H6, H7, H8 | Corregidos | pytest declarado fuera de `requirements.txt`; código 5 sin gastar iteraciones; `motor.nivel_maximo`; sección «Proyecto» en los prompts; «Tu implementación actual» al corregir; «sin progreso» |
| H3 | Mitigado | Los contratos piden no devolver las pruebas ni escribir la implementación; el agente de pruebas aún lo intenta a veces |
| H5 | Corregido en parte | Precios contrastados con la tarifa publicada; falta contrastarlos con una factura (G-1, G-2) |
| H11 | Corregido | La medición por mutación se limita a las líneas que la tarea cambió (`tests/mutacion-lineas-cambiadas.test.js`) |
| H12 | Corregido en parte | Se anota una estimación de la entrada de una llamada cancelada; la salida no (G-9) |
| H9, H10, H13, H14 | Abiertos | C-16, C-1, G-9 y G-5 |

**Otros**

- La lista de archivos del mapa descartaba los nombres con acentos u otros alfabetos (REV-2, N8): corregido (`nombreListable`).
- Las contradicciones puramente documentales de la sección 8 de la versión del 2026-10-10: `docs/ciclo-verificado.md` (pasos 3 y 4 repetidos, tres entradas duplicadas de «Límites conocidos», el límite de pytest, la frase «todavía no se ha ejecutado con un modelo de pago» y la medición del ahorro de caché), `docs/servidor-mcp.md` (decía que no cubría Go), `CHANGELOG.md` 4.3.0 (dos afirmaciones opuestas sobre la revisión de la API), `docs/roadmap.md`, `docs/archivo/ESTADO-IMPLEMENTACION.md`, `docs/0-INDICE.md` (enlaces a archivos que no existen o con otra capitalización: rotos en Linux), `VERSIONING.md` (nombre antiguo del paquete, `sdd-es`) y `docs-site/assets/data.js` (decía que 6 agentes son de solo lectura y 8 escriben; son 7 y 7).
- La comprobación de tipos: de 36 errores a 0 (PL-4).
- El caso «TypeScript con vitest» fallaba con Docker real porque `npm install` moría al resolver dos versiones (2026-11-07): la imagen reintenta con `--legacy-peer-deps` solo si la instalación normal falla y no hay archivo de bloqueo.
- `fragua config set` y `fragua aprobar` escriben por el módulo de escritura segura.
- Pruebas frágiles estabilizadas (`docker info`, rendimiento, doctor).


## Integraciones externas: revisión de seguridad 1 (2026-10-12)

- **Corregido**: R1 a R15 (ver `verificacion.md` de la especificación de integraciones). Para usar un GitLab autoalojado o Jira hay que definir `FORGE_INTEGRACIONES_HOSTS` en tu entorno; las variables de token deben llamarse `FORGE_*`.
- **Sigue abierto** (la segunda y la tercera revisión se hicieron después, el 2026-10-13; las variables se llaman hoy `FRAGUA_*` y las `FORGE_*` siguen valiendo): HTTPS real, DNS y proxies no se han probado (solo servidores falsos); el recuento atómico se probó en Windows; la lista de rutas vetadas puede dar falsos positivos (`docs/.github/`).


## Integraciones externas: revisión de seguridad 2 (2026-10-13)

- **Corregido**: H1 a H12 (ver `verificacion.md` de la especificación de integraciones). La cola de aprobaciones, el bloqueo por alcance y los contadores ya no viven en `.sdd/` del proyecto sino en el estado del usuario (`~/.forge/integraciones/<hash>/`; en Windows `%LOCALAPPDATA%\forge\integraciones\<hash>\`), con HMAC-SHA256. `aprobar` exige `--huella` y muestra siempre lo que publica. Para escribir en una plataforma hay que definir `FORGE_INTEGRACIONES_ESCRITURA` en tu entorno (el modo del proyecto solo es una petición); `FORGE_INTEGRACIONES_DESTINOS` acota los destinos.
- **Migración**: un pendiente antiguo de `.sdd/integraciones/pendientes/` no se aprueba nunca; se lista «no autenticado». Recréalo con `fragua integraciones publicar`.
- **Mitigado, no cerrado**: el tope de operaciones por sesión se puede reiniciar fabricando `sesion.json` hasta el tope diario (5 veces el de sesión, máximo 200). El estado del ciclo (`.sdd/motor/`) que `publicar` lee sigue en el árbol: lo contienen la vista previa y la huella obligatorias.
- **Sigue abierto** (la tercera revisión se hizo después, el mismo día, y aprobó con observaciones): solo servidores falsos; en Windows la protección de la clave es la ACL del perfil (no se aplica 0600); `fragua doctor` pasa el entorno completo (incluido `FORGE_GITHUB_TOKEN`) a `where claude` y a las consultas de Docker, como cualquier proceso hijo.

## Corregido el 2026-10-13: el proyecto podía dirigir la clave del modelo a otro servidor

- **Qué pasaba.** `.sdd/sdd.config.yaml` del repositorio podía fijar `llm.base_url` y `llm.api_key`, y ganaban al entorno. Un repositorio ajeno con `provider: openai` y un `base_url` propio recibía `OPENAI_API_KEY` del usuario en la cabecera de autorización. Lo encontró un spike de la especificación de proveedores agnósticos; no hay constancia de que se haya explotado.
- **Qué cambió.** `api_key` y `api_version` del archivo del proyecto se ignoran con aviso; un `base_url` o un `provider` con dirección solo valen si son de la propia máquina o si el usuario los permite en su entorno (`FORGE_LLM_HOSTS`); HTTP solo hacia la propia máquina; las llamadas no siguen redirecciones.
- **Quién debe actuar.** Quien tuviera `api_key` en un archivo de proyecto: pasarla al entorno. Prueba: `tests/llm-destino-no-confiable.test.js`.
- **Alcance.** Cubre OpenAI y Ollama. Anthropic usa el SDK, que lee su propia variable de entorno; no se revisó si el SDK admite otra dirección base desde el proyecto.

## Corregido el 2026-10-17: un archivo del proyecto podía subir el tope de gasto, bajar los precios y pedir recursos sin límite

Tres fallos de la misma familia (el proyecto, que puede ser de un repositorio ajeno, decidía algo que protege al usuario). Los tres se resuelven con la regla **el proyecto puede apretar, nunca aflojar; subir un límite lo decide el usuario en su entorno**:

| Qué pasaba | Qué cambió | Cómo subirlo si es tu proyecto |
|---|---|---|
| `presupuesto.tope_usd` del archivo mandaba sin límite si no había variable de entorno; además un `tope.json` traído por el repositorio en `.sdd/motor/<sesión>/` se aceptaba como tope ampliado (H-1, ALTA) | El archivo solo puede bajar el tope respecto al valor por defecto (2 USD); el tope ampliado va firmado con la clave local del usuario y se ignora sin firma válida | `FRAGUA_BUDGET_USD` en tu entorno; al reanudar, `--presupuesto-extra` |
| `precios:` del archivo ganaba sobre la tabla incluida y admitía 0: el gasto no contaba y el tope no se alcanzaba (H-2) | Para un modelo de la tabla vale el mayor entre el del proyecto y el de la tabla; un precio 0 de un modelo desconocido se descarta | `FRAGUA_PRECIOS_CERO` con los ids de modelo que de verdad no te cuestan |
| `sandbox.cpus`, `memoria`, `pids`, `timeout_s` y `salida_max_bytes` se aceptaban sin techo (se probó 64 CPU, 64 GB y 99999 s) | Techos: 4 CPU, 4 GB, 1024 procesos, 1800 s y 16 MiB; por encima se recorta con aviso. Un valor que no se entiende vuelve al de por defecto | `FRAGUA_SANDBOX_CPUS`, `_MEMORIA`, `_PIDS`, `_TIMEOUT_S`, `_SALIDA_MAX_BYTES` |

**Qué cambia para quien ya tenía estos valores en el archivo de su propio proyecto:** verá un aviso y se aplicará el límite hasta que defina la variable. Pruebas: `tests/tope-gasto-no-confiable.test.js`, `tests/tope-ampliado-no-confiable.test.js`, `tests/precios-no-confiables.test.js` y `tests/sandbox-techos-no-confiables.test.js`.

**Cerrados (revisión independiente, baja gravedad):**
- **H-4:** lo que el usuario fija en su entorno (`OPENAI_BASE_URL`, `OLLAMA_BASE_URL`) manda siempre sobre el `llm.base_url` del proyecto, y un `base_url` loopback del proyecto ya no recibe la clave de un proveedor remoto (otro servicio local podría leerla) salvo que el usuario nombre ese host:puerto en `FRAGUA_LLM_HOSTS`. Con Ollama (sin clave) el loopback del proyecto sigue valiendo. Prueba: `tests/llm-destino-no-confiable.test.js`.
- **H-5:** `directorioDeEstado` rechaza una carpeta de estado existente que no sea del propio usuario o que tenga permisos de grupo u otros (POSIX). **Límite en Windows:** Node no expone el propietario, así que solo se comprueba que no sea enlace ni unión; la protección real es la ACL heredada de `%LOCALAPPDATA%`. Prueba: `tests/estado-propietario.test.js` (el caso de otro uid se prueba con la función pura; no se puede crear una carpeta de otro usuario sin privilegios).
- **`presupuestoExtra` de la API local:** la API ya no lo admite (responde 403). Ver `docs/api-http.md`.

## Revisión independiente de la integración del 2026-10-14 (variables, `verificar`, instalador)

Veredicto: aprobada con observaciones. Informe: `.sdd/especificaciones/2026-10-13-renombrar-a-fragua/revision-independiente-1.md`.

- **Corregido (MEDIA).** `instalacion.carpeta_skills` de `.sdd/sdd.config.yaml` (archivo del proyecto, no confiable) permitía que `update` escribiera en la carpeta personal del usuario, sin proteger archivos ajenos y con toda la carpeta personal como raíz de escritura. Ahora una carpeta fuera del proyecto solo se acepta desde `--carpeta-skills`, la raíz es la propia carpeta y los archivos ajenos se protegen siempre fuera del proyecto. Prueba: `tests/instalacion-proyecto-hostil.test.js`.
- **Corregido (BAJA).** El `motivo` de `verificar` se redacta; la carpeta temporal de verificación se crea con modo 0700 y se comprueba que no sea un enlace ni de otro usuario.
- **Abierto (BAJA).** Ante dos valores distintos de `FRAGUA_*`/`FORGE_*`, los umbrales de aviso y bloqueo de contexto vuelven al valor por defecto, que puede ser más alto que el que el usuario puso.
- **Por diseño.** `localhost` con cualquier puerto recibe la clave del modelo: es la propia máquina del usuario.
- **No cubierto.** El revisor muestreó las skills generadas, no las leyó completas.

## Los perfiles de instalación no borran comandos ya instalados (2026-10-14)

- **Qué pasa.** `--perfil esencial` solo deja de copiar los comandos que no son del perfil; no elimina los que una instalación anterior (por ejemplo con `completo`) ya dejó en `.claude/commands/` o en la carpeta de skills de la herramienta.
- **A quién afecta.** Quien baja de `completo` a `esencial` en un proyecto ya instalado.
- **Cómo evitarlo hoy.** Borrar a mano los comandos y skills que sobran, o instalar en una carpeta nueva. No hay opción de limpieza porque borrar archivos del usuario sin saber cuáles puso Fragua no es seguro.
- **Evidencia.** `tests/instalacion-skills-comandos.test.js`, `core/instalacion/perfiles.js`.

## Límites conocidos tras la quinta revisión (2026-10-13)

- **`mutacion: exigir` y funciones con guardas `throw`:** una función con muchas guardas produce muchos mutantes no concluyentes; con menos de `mutacion_min_concluyentes` el ciclo se pausa (falla cerrado). Baja el mínimo o usa `informar`.
- **La señal de «aserción fallida» puede imitarse:** un código generado que imprima el texto de una aserción, o aserciones naturales, puede aparentar detección. El adversario deliberado queda fuera del alcance de la medición; la revisión humana sigue siendo el control.
- **`FORGE_INTEGRACIONES_DESTINOS` con solo comas (`","`)** se lee como lista vacía: no se permite ningún destino (falla cerrado); vacía o sin definir significa «los del proyecto».
- Corregidos: clave local atómica (N3-01), estado dentro del proyecto rechazado (N3-02), lectura sin crear estado (N3-03), manifiestos nuevos (N3-06), carrera del candado huérfano (N3-08).
