# Changelog

Todos los cambios notables de FORGE se documentan aquí.
Formato: [Keep a Changelog](https://keepachangelog.com/es/1.0.0/).

---

## [Unreleased]

## [5.0.0-beta.4] — 2026-12-31

Documentación (2026-12-31), sin cambios en las órdenes:

- El sitio web estrena portada y tres páginas, en español e inglés: por qué Fragua, cómo funciona en cinco diagramas y comparación con otros marcos.
- `docs/QUE-ES-FRAGUA.md` incluye esa comparación, con lo que Fragua pierde; `docs/architecture.md`, la arquitectura en cuatro diagramas.

Corregido tras la evaluación completa del 2026-12-30:

- `fragua aprobar` se niega si el entorno dice que la lanza un agente o la integración continua, aunque haya terminal. Las demás firmas ya lo hacían.
- `fragua vigente` deja fuera un cierre cuya firma no consta en el registro de este equipo, y el guardián no deja a un asistente escribir en `.sdd/historial/`.
- `fragua doctor | head`, o cualquier orden cuya salida se corta antes de tiempo, ya no termina con un error `EPIPE`: acaba con su propio código de salida.
- **Cambia un código de salida:** `fragua versiones guardar` termina con 1 y un aviso si no hay ningún archivo que guardar, y no crea una versión vacía; si deja alguno fuera, avisa en vez de marcarlo con ✓.
- `fragua` y `fragua status` proponen `fragua init`, y no `/forge`, donde solo se han usado órdenes sueltas (`ejemplos`, `defecto`, `versiones`).
- `fragua comprobar` enseña su propio uso ante una opción mal escrita y no anuncia Docker si no va a ejecutar nada. Con `--detalle` ya no pide repetir con `--detalle`.
- `npm run test:verbose` vuelve a funcionar.
- **Seguridad:** al construir con `--copia`, un filtro de Git declarado por un repositorio ajeno podía llegar a ejecutarse si un archivo se guardaba en el mismo instante que el índice. Ya no.
- En Windows, si la carpeta de Fragua se nombra con un nombre corto (`RUNNER~1`), al traer o descartar una copia ya no queda su rama.
- El instalador de doble clic ya no se para al comprobar la huella cuando se abre desde PowerShell 7.
- El instalador de doble clic reconoce tu carpeta personal y las de Windows aunque vengan con su nombre corto (`NOMBRE~1`), y no prepara un proyecto en ellas.
- `fragua pedido --probar` espera hasta 45 segundos a que arranque el navegador, y no 15: en un equipo lento podía darse por vencido.
- `fragua init` con tres cosas que decir o más pone cada aviso en una línea: la pantalla sigue cabiendo en 15.

Ejemplos que una persona acuerda antes del cambio (especificación `2026-12-29-ejemplos-acordados` y ADR-103, en borrador):

- Orden nueva `fragua ejemplos [anadir|firmar] [--json]`: guardas qué tiene que salir con unos datos («`descuento(100)` da 90») en `.sdd/ejemplos/` y lo firmas en tu terminal. Vale para funciones y programas en JavaScript, TypeScript y Python.
- **Cambio de comportamiento.** Si el proyecto tiene ejemplos, `comprobar`, `verificar` y `run` los ejecutan después de las pruebas. Un cambio que no cumple uno se rechaza aunque sus pruebas pasen. Tampoco sale bien si no se pudo comprobar o si uno firmado cambió. Cuesta una ejecución más, o dos con referencia. Sin ejemplos no se ejecuta nada nuevo.
- El resultado dice «probado con un ejemplo previo» (y si la firma se pudo comprobar) o «probado por el autor»: en pantalla, en `--json`, en el registro, en el informe de entrega y en `fragua pedido`. «Previo» se comprueba con la firma y con el código que había al firmar.
- Contrato público `resultado-verificar` 1.11: campo opcional `ejemplos`, motivos `ejemplo_incumplido`, `ejemplo_sin_resultado` y `ejemplos_cambiados`, y aviso grave `ejemplos_cambiados`. `verificar --garantias` gana una fila (`ejemplo_previo`), y `pedido --json`, el campo opcional `ejemplos`.
- En la integración continua se ejecutan los que vienen en el repositorio y se mira si ya estaban en la referencia. La firma no se puede comprobar allí, y se dice.
- El guardián impide a un asistente escribir en `.sdd/ejemplos/` y usar `fragua ejemplos anadir` o `firmar`. En `fragua run`, quien programa nunca ve la salida acordada.

Documentación para probar esta versión. No cambia ninguna orden:

- `docs/QUE-ES-FRAGUA.md` empieza por el problema que ataca y lo que queda sin resolver, con un diagrama de quién decide en cada punto. `docs/architecture.md` abre con cuatro diagramas: contexto, ciclo de una tarea, escritura controlada y `comprobar`.
- `docs/ESTADO-ACTUAL.md` recoge la primera integración continua en verde sobre la beta.4: Linux, Windows y Docker real.
- `docs/ACTUALIZAR.md` explica qué trae la beta.4, qué cambia y sus límites, y `docs/PROBAR-EN-5-MINUTOS.md` trae tres tareas para quien no programa y tres para quien programa.
- Las guías de primeros pasos, las preguntas frecuentes, los casos de uso, el glosario, el catálogo y los problemas conocidos nombran las opciones de esta versión y sus límites. Las preguntas frecuentes ya no dicen que exista el modo clásico, retirado en la 5.0.0.

Una portada con dos entradas (especificación `2026-12-29-portada-dos-publicos`, en borrador). No cambia ninguna orden:

- `README.md` y `README.en.md` empiezan por «No programo» y «Programo»: qué se puede hacer hoy, qué hace falta, qué puede costar y qué no se garantiza. Son un tercio más cortos; el detalle está en `docs/`, enlazado.
- Dicen qué versión da cada vía de instalación y qué opciones no tiene la 5.0.0-beta.3.
- El recorrido completo sin modelo pasa de la portada a `docs/PROBAR-EN-5-MINUTOS.md`. Dos ejemplos nuevos con su salida real: `fragua pedido --probar` y `fragua comprobar`.
- Corregido en `docs/`: una llamada que no cabe en el tope no se hace, `fragua volver` existe, y al guardián se le ha visto bloquear en sesiones sin ventana.

Entender lo que se firma y por qué se paró, y responder las casillas de una página de una vez (especificación `2026-12-29-hablar-claro-y-casillas`, en borrador):

- **Cambia lo que ves en la ruta guiada:** `fragua aprobar spec` enseña un resumen en lenguaje claro (qué se construye, qué no, qué toca en tu equipo, cuánto puede gastar y qué queda sin comprobar), calculado de los archivos y sin modelo. Escribiendo `texto`, o con la opción nueva `--detalle`, sale el texto exacto. La firma y su registro no cambian.
- **Cambia lo que ves en la ruta guiada:** `run`, `resume`, `step`, `reset` y `status` dicen qué pasó, por qué y qué hacer, sin códigos internos y sin proponer `--force`. `verificar`, con `ruta: guiado` escrita, dice el nivel de garantía en palabras. Un guion que lea esos textos debe añadir `--detalle` o usar `ruta: tecnico`: sale el texto de antes. No cambian los códigos de salida, `--json`, el registro ni la ruta técnica.
- Una sola opción `--detalle` en `aprobar spec`, `run`, `resume` y `status`: los textos técnicos, de dónde sale la estimación del gasto y todas las líneas que las pruebas no vigilan. El resumen de la firma incluye la estimación.
- Si al construir cambia el plan, la constitución o el diseño después de firmar, `fragua status`, `fragua` y `fragua step` proponen volver a firmar y dicen qué cambió. Antes proponían seguir construyendo, y se paraba en el mismo sitio. El contrato `estado-cambio` no cambia.
- Una tarea asignada a un agente que no escribe archivos se pausa con el detalle `AGENTE-SIN-ESCRITURA: …`; el motivo sigue siendo `salida_invalida`.
- Opción nueva `fragua comprobar-sitio --responder`: enseña cada comprobación y cómo hacerla, pregunta si la hiciste y qué viste, y pide un solo código al final. «No» y «no lo sé» valen y no cuentan como hechas. Se guarda todo o nada, y caduca si la página cambia.
- **Cambia la conducta:** `--marcar` se niega también cuando la orden la ejecuta un agente con un terminal, y sale con 1 como antes sin él. `--marcar` y `--declarar` siguen igual en lo demás.
- `comprobar-sitio --json` puede traer dos campos nuevos por casilla: `visto` (lo que contó la persona) y `dicho` (`no_hecha` o `no_se`, con la casilla pendiente).
Arreglar un fallo sin papeleo y saber qué hace hoy el sistema (especificación `2026-12-30-defectos-y-lo-vigente`, en borrador; ADR-102 en propuesta):

- Orden nueva `fragua defecto`: un documento corto, una prueba que reproduce el fallo y una firma, sin plan ni tareas. Solo se cierra si la prueba falla sin el arreglo y pasa con él, con el mismo examen y los mismos avisos graves que `fragua comprobar`. Un asistente puede dejarlo listo; la firma es tuya. Si el cambio crece, lo dice y propone la ruta normal.
- Orden nueva `fragua vigente`: escribe en `.sdd/VIGENTE.md` lo que rige hoy, por áreas y con su origen, solo con especificaciones cerradas y firmadas. Enseña los conflictos y no elige. `--comprobar` sale con 1 si no está al día.
- `fragua step done` actualiza ese archivo al cerrar. Si no puede, lo dice y el cierre vale igual.
- Los cierres de `.sdd/historial/` llevan el texto de la especificación (campo nuevo `documento`). Compatible.
- `/forge` propone la ruta corta para un fallo concreto y `/sdd.especificar` lee lo que rige antes de escribir.

Un resultado sin Docker, y comprobar cuando el asistente termina (especificaciones `2026-12-29-resultado-sin-docker` y `2026-12-29-comprobar-al-terminar`, en borrador; ADR-101 en propuesta):

- Opción nueva `fragua comprobar --sin-aislar`: el mismo examen sin Docker, en tu equipo y sobre una copia temporal. Corre con tus permisos y con red, así que la eliges tú cada vez, en tu terminal y con un código; un agente solo puede si la especificación aprobada ya dice `pruebas_en: equipo`. El título dice «SIN AISLAR» y la garantía de aislamiento sale NO. Nunca se activa sola: sin la opción, sigue saliendo 4, y ahora el mensaje la menciona.
- Opción nueva `fragua update --comprobar-al-terminar` (y en `init`), apagada por defecto: cuando Claude Code o Codex dicen que han terminado, Fragua comprueba el cambio y se lo devuelve si falla o no está demostrado, tres veces seguidas como mucho. La activa una persona, un repositorio ajeno no puede. `--sin-comprobar-al-terminar` la quita. Falta verla en una sesión real.
- Contrato: `resultado-verificar` 1.11 añade el campo opcional `sinAislar` y los motivos `sin_aislar_exige_persona` y `aislamiento_exigido`. Compatible.

Lo que pediste frente a lo que se comprobó (especificación `2026-12-29-lo-pedido-frente-a-lo-comprobado`, en borrador):

- Orden nueva `fragua pedido [--probar] [--detalle] [--json] [--cwd <carpeta>]`: una fila por criterio, con tus palabras y un estado: comprobado (y con qué), no cumple, míralo tú o sin comprobar. Un criterio sin prueba nunca sale comprobado. Sale con 1 si algo no cumple.
- `--probar` usa la aplicación en el Chrome, Edge o Chromium ya instalado, sin ventana y sin dependencias nuevas. Una aplicación que dice «Guardado» y pierde el dato al volver a abrirla sale «no cumple», con captura. Un programa solo se arranca si confirmas la orden, como en `fragua abrir`.
- El navegador usa un perfil temporal que se borra, sin puerto de control y sin salir de tu equipo. Las capturas se quedan en la carpeta de datos de tu usuario y pueden enseñar datos.
- Archivos nuevos `tests/navegador/<criterio>.json`, con siete pasos posibles. Los escribe el agente de pruebas en las tareas con criterios `[pantalla]`; quien programa no puede.
- `fragua run` y `fragua resume` enseñan la lista al terminar bien, y `fragua verificar` una línea con el recuento. No cambian sus códigos de salida ni el JSON de `verificar`.
- **Cambio de comportamiento.** `fragua verificar --informe-entrega` incluye la lista (campo nuevo `pedido` en `--json`) y sale con 1 si un criterio no se cumple al probarlo en el navegador. Como la lista habla de lo que hay ahora, un informe ya guardado de la misma verificación puede no coincidir: no se sobrescribe y se dice.
Medir las pruebas tarda menos (especificación `2026-12-29-un-contenedor-por-medicion`, en borrador):

- La medición de las pruebas (`fragua run`, `fragua verificar --mutacion`) y `fragua comprobar` usan un contenedor para todas sus ejecuciones, en vez de uno por cada error puesto a propósito. Medido en Windows: 10 errores en un proyecto Node mínimo pasan de unos 77 s a unos 28 s. Con el equipo muy cargado la mejora es menor.
- Los límites de red, memoria, procesos y tiempo son los mismos. Entre un error y otro la copia vuelve a ser tu código y se comprueba que no queda nada de la anterior; si queda algo, si las pruebas se cuelgan o si agotan la memoria, se abre otro contenedor.
- No ganan velocidad las pruebas que abren conexiones de red dentro del contenedor: dejan puertos ocupados y cada ejecución necesita uno nuevo.
- Si Fragua muere de golpe durante una medición, el contenedor desaparece solo.
- No cambia ninguna orden, código de salida, JSON ni opción de configuración.
Saber el gasto antes y que el tope valga para todo (especificación `2026-12-29-gasto-antes-y-con-tope`, en borrador):

- `fragua aprobar spec` y `fragua run` enseñan una estimación antes de firmar y de gastar: llamadas previstas, tope y, con la suscripción, si cabe en lo que queda hoy. Si no cabe, proponen repartirlo sin cambiar el tope. Opción nueva `--detalle` en las dos. Sin datos lo dicen; no inventan un importe.
- **Cambio de comportamiento.** El tope se comprueba antes de cada llamada con lo máximo que puede costar: la que no cabe entera no se hace y la tarea se pausa con código 3. Antes se podía pasar por una llamada, así que un tope muy ajustado se detiene ahora un poco antes. Vale también para los segundos intentos, y para dos procesos a la vez.
- **Cambio de comportamiento.** `fragua resume --presupuesto-extra` exige una terminal y un código de la persona. Desde un guion o un agente sale con 1 y no cambia nada. En automático, fija antes `FRAGUA_BUDGET_USD`.
- Con la suscripción: si el proveedor no dice cuánto gastó, o su programa falla, se cuenta una estimación en vez de cero; llegar al tope del día a mitad se dice como tope, no como un fallo; y una sesión que agotó el cupo ayer se puede retomar hoy.
- La llamada de prueba de `fragua doctor` cuenta en el tope de la sesión en curso. Un agente no puede pedir a `fragua probar-modelo` más de 0,50 USD.
- Evento nuevo `ciclo:llamada_no_cabe`. Los códigos de salida y el JSON no cambian.
Retomar tras un corte, enseñar lo que las pruebas no notan y aportar un dato (especificación `2026-12-29-retomar-y-aportar-datos`, en borrador):

- Si el equipo se apaga o la orden se corta a medias, `status`, `doctor` y `fragua` proponen `fragua resume` y dicen el motivo verdadero. Antes proponían construir otra vez, sobre archivos a medias.
- **Cambia lo que ya usabas:** `fragua run` ya no abre otra sesión sobre una cortada. Sale con 3, sin llamar a ningún modelo, y te da las dos salidas: `fragua resume` o `fragua resume --decision abortar`. Un guion que repita `run` tras un corte debe usar `resume`. Con otra sesión viva en el proyecto sale con 1, como antes.
- `fragua resume --decision abortar` vale también para una tarea cortada y devuelve los archivos a como estaban antes de empezarla, aunque la tocaran varias sesiones. No pisa lo que otra tarea cambió después y dice cuáles dejó; lo que tú editaras a mano en los archivos de esa tarea sí se deshace. Sirve para salir de un proyecto que ya estaba atascado.
- Una sesión viva en otra terminal ya no se confunde con una cortada, tampoco si el sistema da el mismo número a otro programa.
- `run`, `resume`, `status` y la entrega dicen cuántos errores puestos a propósito no notaron tus pruebas, y en qué archivo y línea. `--detalle` enseña cada cambio. Es un aviso: el modo por defecto no cambia.
- Opción nueva `fragua resume --nota "<dato>"`: da un dato que falta y sigue, sin abortar, firmar ni repetir lo hecho. Solo la escribe la persona, en su terminal y con un código; el guardián se la bloquea a los agentes. Máximo 1000 caracteres y cinco notas por tarea; si parece llevar una clave, no se guarda. No cambia lo firmado: si lo contradice, se para y te pide firmar de nuevo.
- Contratos: `estado-ciclo` 1.5 añade el campo opcional `notas`; `estado-cambio` 1.3 añade a `siguiente.accion` los valores `esperar`, `retomar` y `restaurar`. Una versión anterior de Fragua no debe retomar una tarea con notas.

Construir en una copia, sin tocar tu carpeta (especificación `2026-12-29-construir-en-una-copia`, en borrador; ADR-100, en propuesta):

- Opción nueva `fragua run --copia`: construye en una copia de trabajo de Git, en una rama propia, y tú puedes seguir editando. Siempre así: `fragua config set motor.trabajar_en copia`; `--sin-copia` lo salta una vez. El comportamiento por defecto no cambia.
- Orden nueva `fragua copia`: enseña qué cambió. `fragua copia traer` lo pone en tu carpeta sin hacer commits y, si tú y Fragua habéis cambiado el mismo archivo, lo dice y no toca nada. `fragua copia descartar` la borra con un código, y `fragua copia limpiar` borra las que ya no usa ningún proyecto. Solo las ejecuta una persona. Salen con 0 o con 1.
- Las tareas, el gasto, las firmas y la evidencia siguen en tu proyecto: `status` y `resume` se usan allí. No se copian claves ni lo que Git ignora. Sin Git, sin commits o con submódulos se dice y no se construye.
- Contratos: `estado-cambio` 1.3 añade a `siguiente.accion` el valor `traer_copia`. Sin una copia abierta, ninguna salida cambia.

Volver atrás y publicar limpio (especificación `2026-12-29-volver-y-publicar`, en borrador):

- Orden nueva `fragua versiones`: lista los puntos guardados, con fecha y descripción; `fragua versiones guardar "…"` añade uno. Funciona con y sin Git y no guarda claves, dependencias ni bases de datos.
- Orden nueva `fragua volver <número>`: enseña qué cambiará, guarda lo que tienes ahora y pide el código de la persona. Si se corta, la siguiente orden de Fragua deja los archivos como estaban. También recupera las copias de `comprobar-sitio --copia`. No toca Git ni `.sdd`.
- `fragua run` guarda un punto antes de construir y, como `resume`, otro al terminar cada tarea.
- Orden nueva `fragua preparar-publicacion`: carpeta limpia fuera del código y los pasos para Netlify, Cloudflare Pages, Railway o Render. Se niega si hay una clave o un error. No publica.
- Son órdenes nuevas: ninguna existente cambia sus opciones, sus códigos de salida ni su JSON. `comprobar-sitio --copia` escribe además una nota en `.sdd/sitio/notas-de-copias/`.

Arreglos de macOS y de integración continua:

- En macOS, `github-connect` y `vercel-deploy` ya no se paran con «unbound variable» al avisar de una visibilidad, un nombre o un secreto (Bash 3.2 unía la variable con la comilla «»»).
- En macOS, `/sdd.modo` y `/sdd.configurar` cambian la configuración (`sed -i` exige allí un sufijo).
- Las pruebas sobre quién decide valen también dentro de integración continua.

Las dependencias que se prueban son las del proyecto (especificación `2026-12-29-gestores-y-monorepos`, en borrador):

- `fragua comprobar`, `verificar` y `run` avisan cuando no pueden instalar las versiones de un archivo de bloqueo. En ese caso `comprobar` ya no dice «DEMOSTRADO»: sale con 1 y el motivo `bloqueo_no_respetado` (cambio de comportamiento).
- `npm-shrinkwrap.json` se respeta igual que `package-lock.json`.
- Se instalan las versiones de `pnpm-lock.yaml` (formatos 6 y 9), de `yarn.lock` (Yarn 1 y moderno) y de `bun.lock` con su propio gestor, fijado por versión y huella. No entran en la preparación `.npmrc`, `.yarnrc.yml`, `.pnpmfile.cjs`, `bunfig.toml`, complementos ni guiones.
- Un proyecto de Python con `uv.lock` o `poetry.lock` (formato 2) se comprueba con sus versiones, sin crear `requirements.txt`: pip instala solo paquetes ya construidos y comprueba cada huella. El proyecto no se construye. Si están los dos, `uv.lock` o `poetry.lock` manda sobre `requirements.txt` (cambio de comportamiento).
- `fragua comprobar` en un repositorio con varios paquetes de Node (`workspaces` o `pnpm-workspace.yaml`) prueba cada paquete cambiado con sus dependencias y sus pruebas; solo dice «DEMOSTRADO» si lo está cada uno, y nombra los que no se probaron. También se puede lanzar desde la carpeta de un paquete. El formato del resultado (`--json`) no cambia: el detalle por paquete va en `avisos` y `motivo`.
- Un repositorio de pnpm con varios paquetes y sin `pnpm-lock.yaml` se detiene y dice qué hacer. Una preparación de dependencias que no acaba en 10 minutos lo dice.
- Los avisos graves de cualquier paquete cuentan para el conjunto, y una persona los acepta todos a la vez. `fragua run` y `fragua doctor` dicen antes de empezar si las dependencias no se pueden preparar.

Instalar en Windows con doble clic (especificación `2026-12-29-instalador-doble-clic`, en borrador):

- Carpeta nueva `instalador/`: «Instalar Fragua» comprueba Node.js, instala Fragua para tu usuario sin permisos de administrador, prepara la carpeta del proyecto y deja un acceso en el escritorio. «Desinstalar Fragua» lo quita. No cambia la política de ejecución, el PATH ni el registro.
- Instala la 5.0.0-beta.3, la publicada, y solo si su huella es la esperada; o el `.tgz` que esté al lado con su `.sha256`. Node.js no se instala sin tu confirmación.
- No está firmado, y Windows avisa. No se ha probado en un Windows recién instalado ni con personas que no usen la terminal. No va en el paquete de npm ni tiene equivalente para macOS o Linux.

La integración continua y el servidor MCP comprueban si las pruebas demuestran el cambio (especificación `2026-12-29-veredicto-que-demuestra`, en borrador). **Sin ejecutar en GitHub ni en GitLab.**

- El flujo de GitHub y la plantilla de GitLab ejecutan `fragua comprobar` contra la base de la solicitud y dan su mismo veredicto y código: una prueba vacía queda en rojo.
- **Cambia lo que ya usabas:** con el mismo flujo, una solicitud cuyas pruebas pasan sin demostrar el cambio, o que solo toca configuración, ahora queda en rojo. `demostrar: false` conserva lo anterior. Fuera de una solicitud de cambio, o con el historial recortado, no aprueba y dice qué falta.
- Una solicitud que solo toca documentación, según una lista cerrada, sale con el veredicto nuevo `no_aplicable` y código 0 si las pruebas pasan. No cuenta como demostrado. `fragua comprobar` y el servidor MCP no cambian.
- Las salidas `veredicto` y `codigo` pueden traer también `no_verificable` (5) y `ocupado` (16), que antes salían como `infraestructura`.
- La herramienta MCP `verificar` admite `demostrar_cambio: true`. Sin él, responde como antes. No acepta referencias: la base la elige Fragua como en `fragua comprobar`.

Ver lo construido y avisar antes de gastar (especificación `2026-12-29-abrir-y-avisar-antes`, en borrador):

- Orden nueva `fragua abrir [--no-navegador] [--port N] [--cwd <carpeta>]`: enseña en el navegador lo construido. Una página la sirve Fragua solo en `127.0.0.1`, sin ejecutar nada y sin entregar `.sdd`, `.git`, `.env`, claves ni nada de fuera de su carpeta. Un programa se arranca con la orden que declara el proyecto (`abrir.orden` en la configuración, «Cómo se abre» en el plan, o `start`/`dev` de package.json), solo si la persona la confirma con un código en su terminal. Ctrl+C lo cierra todo.
- `fragua run` y `fragua resume`, al terminar bien, nombran esa orden si en el proyecto hay algo que abrir.
- Un proyecto dentro de muchas carpetas ya se construye y verifica con Docker en Windows. La causa era el número de niveles (más de 16 hasta la copia de trabajo), no la longitud de la ruta: en ese caso la copia se hace en la carpeta temporal.
- `fragua run` y `fragua resume` comprueban que Docker lee la carpeta antes de llamar al modelo; si no, salen con 4 y cero llamadas. `fragua doctor` hace la misma comprobación si el proyecto usa Docker.
- `fragua resume` sin `--decision` enseña la tarea en pausa aunque falte el proveedor, y sale con 3 (antes, con 12, 6, 11 o 15 según lo que faltara). Sin nada en pausa, o con `--decision continuar`, los códigos no cambian. Un nombre de proveedor que no existe se dice primero y sale con 1.
- Claves de configuración nuevas y opcionales: `abrir.orden`, `abrir.direccion` y `abrir.carpeta`.

Una sola puerta de entrada y mensajes para quien no programa (especificación `2026-12-29-una-sola-puerta-de-entrada`, en borrador):

- En la ruta guiada, `init`, `doctor`, `status`, `fragua` sin argumentos, `aprobar spec` y los documentos de inicio dan la misma primera orden (`/forge`) y el mismo número de firmas (una). La técnica conserva `/sdd.especificar`, sus pasos y sus dos firmas. No cambia ninguna puerta.
- **Cambio visible:** en la ruta guiada, `fragua init` enseña una pantalla de 15 líneas como mucho, sin contar las preguntas. El detalle de antes sale con `fragua init --detalle`, con la ruta técnica y siempre que la instalación no termine bien. Un guion que lea ese texto debe añadir `--detalle`; los códigos de salida no cambian.
- `fragua status --detalle`: en la ruta guiada, el aislamiento por defecto solo sale con esa opción.
- Una orden desconocida propone la que hace lo que se quería, la más parecida o el siguiente paso real. Sigue saliendo con 1.
- `init` y `doctor` ya no ponen `✓` a lo que falta, se omite o no se ha comprobado.
- `aprobar spec` avisa antes de firmar, en la ruta guiada, si faltan el plan o las tareas: habría que firmar otra vez.
El guardián protege tus datos (especificación `2026-12-29-guardian-borrado-de-datos`, en borrador):

- **Cambio de comportamiento.** Las órdenes conocidas que borran datos sin vuelta atrás las decides tú: Claude Code te pregunta y, donde no se puede preguntar, se bloquean (código 2). Antes pasaban con 0. Son, entre otras: volúmenes de Docker (`docker volume rm`, `docker compose down -v`), repositorios (`gh repo delete`), recursos de la nube, peticiones `DELETE` a un servidor ajeno, bases de datos (`dropdb`, `prisma migrate reset`, `redis-cli FLUSHALL`), `DROP TABLE`, `TRUNCATE`, `DELETE FROM` sin una condición, `git stash drop` y `git clean -f`.
- El mensaje dice qué se perdería y cómo seguir sin perderlo.
- Borrar filas con una condición solo avisa. Buscar esas palabras en el código ya no da un aviso, y escribir `DROP TABLE` o `TRUNCATE` en una migración o en un documento, tampoco. `DROP DATABASE` y `DROP SCHEMA` se siguen bloqueando como antes.
- Es una red de seguridad frente a errores del asistente, no una garantía: haz copias de tus datos.

Órdenes con eñe (especificación `2026-12-29-nombres-unicode-al-instalar`, en borrador):

- `/sdd.diseñar` se instala también cuando el nombre llega del paquete con la eñe en dos caracteres, como puede pasar en macOS; `update` no la duplica y `desinstalar` la reconoce.
- `init` y `update` cuentan el diseño que quedó en el disco. Si falta una pieza, la nombran en vez de decir que está.
Un aviso grave ya no cuenta como éxito (especificación `2026-12-29-aviso-grave-no-es-exito`, en borrador):

- **Cambio incompatible.** `fragua comprobar`, y `fragua verificar` con `--rojo-desde` o `--mutacion --desde`, terminan con 1 y `NO CONCLUYENTE` si el cambio borró o saltó una prueba, si ninguna ejecuta parte de lo que cambió, si notan menos de la mitad de los errores puestos a propósito o si la prueba no comprueba nada. Antes terminaban con 0 y un aviso. Vale igual en `--json`, con `--registrar`, por MCP y en la integración continua.
- Opción nueva `--aceptar-avisos "<por qué>"`: una persona da por bueno un caso legítimo, en su terminal y con un código. El motivo queda en el resultado, en el registro y en el informe de entrega. Un agente o la integración continua no pueden.
- Cambiar lo que espera una prueba antigua, quitarle comprobaciones o regenerar instantáneas sigue siendo un aviso que no bloquea.
- `resultado-verificar.schema.json` pasa a 1.10: `avisosGraves`, `aceptacion` y, en la medida, `valoresFijos`, `sinEjecutar` y `porOtra`. El contrato es preliminar hasta la 5.0.0.
- Un archivo de pruebas movido, una prueba renombrada o dos juntas en una ya no salen como borradas, y borrar una ayuda de `tests/` se dice aparte.
- `npm run banco:comprobar`: los casos de prueba borrada y prueba saltada esperan ahora un 1 (daban por bueno el 0), y hay tres casos nuevos.

Antes de empezar se dice lo que va a parar (especificación `2026-12-29-beta4-cierre`, en borrador):

- Con la suscripción elegida y sin tu permiso en este equipo, `fragua status`, `fragua doctor` y `fragua aprobar spec` lo dicen con la orden exacta. La autorización no cambia.
- En un proyecto Java, Ruby, PHP, Rust, C# y otros sin verificación, `init`, `doctor` y `status` lo dicen.
- Un proyecto Python con `pyproject.toml` sin ninguna dependencia ya no exige `requirements.txt`.
- La skill de crítica de diseño y el diagrama de la plantilla de especificación pasan `fragua diseno comprobar`.
- Guía nueva de casos de uso en `docs/CASOS-DE-USO.md`.

No gastar a ciegas (especificación `2026-12-28-beta4-tanda-1`, en borrador):

- Los criterios que no tienen la forma `CA-001-01` detienen la aprobación, la ejecución y la reanudación antes de llamar a ningún modelo.
- Una variable de autor (`AUTHOR_NAME`) ya no se toma por autenticación.
- Sin forma de probar detectada, la orden de pruebas propuesta falla en vez de salir bien, también en Windows.
- Los huecos sin rellenar de la constitución ya no llegan a los agentes.
- El motivo de una pausa conserva su principio, es el mismo al retomar y dice qué recibió el agente.
- Un proyecto con criterios de dos niveles (`CA-001`) que antes arrancaba ahora se detiene: hay que renumerarlos a `CA-001-01` y volver a aprobar.
- `fragua status` avisa de las líneas de la constitución que siguen como en la plantilla.

Además (especificaciones `2026-12-28-beta4-tanda-2`, `-tanda-3` y `-tanda-4`, en borrador):

- Al volver a firmar, `fragua aprobar spec` lista las tareas terminadas y pregunta cuáles siguen valiendo; las cambiadas o descartadas las repite `fragua run`.
- `fragua status` muestra las tareas terminadas y por qué no se puede cerrar.
- `fragua resume --decision abortar` funciona sin firma ni proveedor vigentes.
- Las órdenes de planificar, tareas e implementar se pueden seguir bloque a bloque.
- `fragua init --modo` ya no nace avisando de su propia configuración, y `doctor` dice el perfil MCP declarado.
- `seccion_plan` admite varias secciones, y `run` avisa antes de la primera llamada de lo que una tarea consume y no va a recibir.
- `fragua run --ver-contexto` enseña lo que recibirán los agentes, sin modelo ni proveedor.
- Con la suscripción: 600 s por defecto, sin reintento tras agotarlos y lo cortado cuenta en el tope del día. El error de tiempo nombra `llm.timeout_s`.
- La comprobación de que las pruebas fallan sin implementación ejecuta solo las pruebas nuevas cuando se puede acotar.
- `aceptar` solo lo puede ejecutar la persona, en su terminal y con un código; un agente puede continuar o abortar, y queda registrado quién lo hizo.
- La API HTTP rechaza `aceptar` y `presupuestoExtra` (cambio de comportamiento).
- El guardián deja de bloquear rutas `C:\` del proyecto, texto entre comillas, lecturas con un intérprete y la creación de un `tsconfig.json` nuevo. Los proyectos instalados lo reciben con `fragua update`.
- Los bloqueos explican cómo reescribir la orden, y `doctor` avisa si el guardián nunca se ha ejecutado en el proyecto.

Corregido tras la revisión del 2026-12-29:

- El guardián ya no trata como dato un texto entre comillas simples que otra parte de la orden puede capturar y ejecutar (`bash <(echo …)`, `x=$(…); eval`, `printf -v`).
- El rojo solo se limita a las pruebas nuevas si la suite completa también las ejecutaría; con opciones que llevan valor o descubrimiento propio, ejecuta toda la suite.
- Una fila de trazabilidad o un rango ya no cuentan como criterio mal escrito; un archivo auxiliar en C o Rust no cambia el lenguaje de un proyecto admitido.
- Codex cuenta como agente; el consejo ante `git push --force` ya no habla de borrar carpetas.
- El motivo de una pausa conserva su principio; un criterio `[pantalla]` cuenta como pantalla.
- Documentación: se retiran la guía «desde cero», el recorrido de la API REST con salidas ilustrativas, `examples.md` (fundido en los casos de uso), una redirección y tres planes viejos.

## [5.0.0-beta.3] — 2026-12-28

> **Beta pública experimental**, publicada en npm el 2026-12-28. La primera publicación fue `fragua@5.0.0-beta.1`, el 2026-12-07. Qué versión entrega `fragua` sin etiqueta se consulta con `npm view fragua dist-tags`. Su base es el contenido preparado como 5.0.0; los cambios posteriores van primero.

#### Fragua 2.0 (sin aprobar; 2026-12-08 y 2026-12-09)

Nada de esto se ha probado con un modelo real, en una sesión real de ninguna herramienta ni en Linux.

##### Un «sí» que se sostiene (2026-12-26)

Al comprobar un cambio (`comprobar --desde` y también `verificar --rojo-desde`), bastaba con que algo fallara sin él. Ahora:

- Las **mismas** pruebas tienen que fallar dos veces sin el cambio y pasar tres con él.
- Se ponen hasta cinco errores a propósito en las líneas cambiadas, y esas pruebas tienen que notar alguno. Si solo cambiaste valores fijos y no los nota, el «sí» lleva un aviso.
- Cuesta más que antes. Dos ejecuciones de tus pruebas si también pasan sin el cambio; en los demás casos, normalmente de cinco a once, y alguna más si varios errores no sirven para medir.

**Órdenes que terminaban en 0 y ahora terminan en 1** (también en integración continua):

| Caso | `motivoCodigo` |
|---|---|
| Todas las pruebas saltadas, con o sin `--desde` | `todas_saltadas` |
| Los archivos de pruebas no contienen ninguna, con o sin `--desde` | `archivos_sin_pruebas` |
| El código cierra el proceso antes de que corran las pruebas, con o sin `--desde` | `pruebas_cortadas` |
| La prueba nueva está vacía o solo mira que la función existe | `errores_no_detectados`, `sin_comprobaciones` o `no_medido` |
| Los errores puestos a propósito rompen la prueba sin que falle una comprobación, nadie ejecuta lo cambiado o no dio tiempo | `no_medido` |
| El resultado cambia de una ejecución a otra | `resultado_inestable` |
| El código solo cambia en comentarios o espacios, o solo cambian ayudas de las pruebas | `no_aplicable` |
| A la vez cambió la configuración o un enlace simbólico | `cambio_sin_reponer` |
| No se sabe leer qué pruebas fallaron (un ejecutor que no sea node --test, jest, vitest, pytest, unittest o go test) | `salida_no_reconocida` |

El código de salida sigue siendo 1 y el veredicto `falla` (o `sin_pruebas`); el título dice «NO DEMOSTRADO» o «NO CONCLUYENTE». Un «sí» con aviso sale con 0 y `motivoCodigo` `solo_constantes` o `sin_errores_que_medir`.

##### `fragua comprobar` responde en doce líneas (2026-12-26)

- **Sin `--desde` ahora compara**, y por eso puede terminar en 1 donde antes terminaba en 0: con el último commit si hay cambios sin confirmar; si no, con el punto en que la rama se separó de la principal; en la principal, con el commit anterior. Sin git o sin nada con lo que comparar sigue terminando en 0 y la primera línea dice que no se comprobó el cambio. `fragua verificar` no cambia: solo compara si se lo pides.
- Enseña la respuesta, el motivo, contra qué se comparó y qué hacer. La tabla de garantías y la salida de las pruebas pasan a `--detalle`. **Si lees el texto desde un programa, cambia**; `--json` trae lo mismo que antes, más `rojoVerde` cuando se compara.
- **Cuatro «sí» que no lo eran**, encontrados al revisar: archivos de git-lfs o con la marca `$Id$` que parecían cambiados sin estarlo; una prueba vacía añadida a un archivo que ya tenía otras (ahora se ejecuta también la versión anterior entera, y lo que ya pasaba no cuenta); un archivo en otra codificación, donde cualquier error puesto parecía detectado; y un archivo de datos nuevo como única causa del fallo, que ahora sale con aviso.
- **Un «sí» dice más de lo que no sabe.** Sale con aviso si ninguna prueba ejecuta parte de lo que cambiaste (con archivo y línea), si lo único que notan es que se deje de devolver un valor, si algún archivo no se pudo medir, o si no contienen ninguna comprobación y el fallo puede venir de un `assert` del propio código.
- **Un repositorio que git no puede leer** (de otro usuario, estropeado o con un formato que no admite) ya no se trata como «sin git»: sale 1 con el error de git.
- Una prueba `todo` que falla ya no da «no concluyente». Con `--mutacion-minima` sin alcanzar, `rojoVerde.comprobado` es `false`.
- Avisa por la salida de errores de que puede tardar varios minutos (no con `--json`).
- Los nombres de pruebas y archivos, y los mensajes de error, ya no pueden meter controles de terminal en la pantalla.
- El banco de cambios sembrados pasa de 9 a 25 casos, con jest, vitest, pytest y go test de verdad.

##### Carpetas ajenas: lo que la beta.2 dejó abierto (2026-12-26)

- **Cierra los tres huecos bajos que conserva la 5.0.0-beta.2.** Si tu `PATH` ya nombraba una carpeta del proyecto ajeno, la beta.2 aún podía tomar un programa de ella con un repositorio dentro de otro, con un proyecto abierto por un enlace o unión, y en algunas órdenes con `--cwd`.
- La construcción con tu suscripción busca el programa de tu herramienta con el mismo criterio que los demás: nunca en `node_modules/.bin`, en el repositorio que contiene al proyecto ni a través de un enlace hacia él.
- El permiso para subir una rama lanza `git` por su ruta completa, fuera del proyecto, y sin descargar objetos que falten. Llega a los proyectos con el guardián copiado al ejecutar `fragua update`.

##### Contrato 1.9 (2026-12-26)

- El esquema de `verificar --json` declara `rojoVerde`: el código ya lo emitía y un validador estricto rechazaba la salida.
- **Un error antes de verificar ya no deja el JSON vacío.** Con `--json`, una opción mal escrita, una referencia que no existe o una configuración ilegible salen con la forma del contrato y su `motivoCodigo`: `uso_invalido`, `referencia_invalida`, `estado_ilegible` o `configuracion_ilegible`. Si las pruebas también pasan sin el cambio, `rojo_no_demostrado`; `rojoVerde` dice además cuántas veces se repitió, qué pruebas lo demuestran y qué pasó con los errores puestos a propósito. El código de salida sigue siendo 1. Con el estado o la configuración ilegibles, el objeto `{ ok, motivo }` de antes se sustituye por el del contrato.
- `status --json` 1.2: se declara la acción `comprobar_sitio`.
##### Publicar lo pide la persona (2026-12-26)

- En Claude Code, el asistente ya no puede lanzar por su cuenta `/sdd.desplegar`, `/sdd.release`, `/sdd.canary` ni la skill `vercel-deploy` (`disable-model-invocation`): las escribes tú. En las demás herramientas es una instrucción, no un bloqueo.
- Esas órdenes, y el alias `deploy-vercel`, ya no traen la terminal (`Bash`) autorizada de antemano: tu herramienta puede pedirte permiso para cada orden.
- `/forge`, `/sdd`, `/sdd.crear-app`, `/sdd.crear-mcp`, `/sdd.qa` y `/sdd.verificar` te dicen qué escribir para publicar en vez de empezar ellas.
- Límite: no impide que el asistente ejecute la orden de publicación de un servicio en la terminal durante otra tarea, si tú o tu configuración se lo permiten. No se ha visto en una sesión real.

##### Correcciones del segundo consenso (2026-12-25)

- **Seguridad.** Un repositorio preparado (clon parcial al que le falta un objeto) podía hacer que Git lanzara en tu equipo el programa que dijera su configuración al usar `comprobar --desde`, `verificar` con una referencia o con `--registrar`, o `dora registrar`. Ahora Git no busca objetos fuera ni usa ningún transporte.
- **Rojo falso.** Al comprobar que las pruebas fallan sin el cambio, los archivos de código borrados o movidos no se reponían: las pruebas fallaban porque faltaba un archivo y salía «SÍ». Ahora se reponen, y si no se puede (más de 4 MB, más de 200 archivos), el rojo no se ejecuta y no se da por demostrado.
- `comprobar` avisa también de pruebas marcadas con `only`, de pruebas que ya existían y se modificaron, de instantáneas regeneradas, de archivos de prueba borrados en otros lenguajes, de un rojo que solo falla porque el código anterior no carga y de una orden que termina bien sin que se vea ninguna prueba. No cambian el veredicto; en el último caso, la garantía de que las pruebas pasan sale con NO.
- `fragua init` recuerda que elegiste una página: `status` y `doctor` muestran sus pasos y no piden proveedor.
- `fragua doctor` en una carpeta sin instalar termina en `fragua init`, y nombra la suscripción de Claude Code o Codex entre las formas de construir. Los textos de `comprobar` dicen `--desde`.

##### Primeros pasos sin callejones (2026-12-24)

- Con una persona delante, `fragua init` pregunta primero si quieres una página sencilla o un programa. Para una página no pide proveedor ni firma y enseña tres pasos. Sin terminal no cambia.
- Tras `fragua aprobar spec` se dice el paso que toca según lo que ya está escrito, y en la ruta guiada `fragua status` prepara el plan y las tareas antes de pedir la firma.
- `fragua init --guided` ya no pregunta por calidad y costo: son 8 preguntas. El nivel se cambia en `.sdd/sdd.config.yaml`.
- Una prueba comprueba que ninguna orden que Fragua sugiere deje de existir.

##### Estabilidad (2026-12-24)

- `fragua verificar --revision-estatica` ya no ejecuta los filtros que traiga la configuración de Git del repositorio que revisa: antes buscaba lo cambiado con `git diff`. Los archivos de más de 4 MB salen como «no comprobado».
- Sin Docker, `fragua comprobar` pide repetir `fragua comprobar`, no `fragua verificar`.
- El guardián ya no tarda minutos con un programa largo escrito en una sola orden: 72 KB se juzgan en menos de 1 s. Decide lo mismo que antes (GU-11).
- `fragua doctor` cuenta como problema que falte el guardián en una instalación por defecto de Codex, Antigravity u opencode, salvo con `--sin-hooks` (AN-3).
- La pausa por «ninguna prueba válida» dice qué se rechazó, por qué y qué hacer (SU-5).

##### Comprobar un cambio que ya existe (2026-12-24)

Con Docker real, en Windows 11, acertó en los ocho cambios sembrados de `npm run banco:comprobar` (2026-12-25, Docker 29.7.2). Son casos pequeños en JavaScript: no miden cuántos errores reales detecta.

- `fragua comprobar --desde <ref>` comprueba en una sola orden que las pruebas pasan con el cambio y fallan sin él. Con `--mutacion`, la misma referencia sirve para las dos cosas.
- Con una referencia, `comprobar` y `verificar` avisan si el cambio borró archivos de prueba, saltó pruebas o quitó pruebas o comprobaciones. Es un aviso: no cambia el veredicto ni el código. Sale también sin Docker.
- En Windows, un archivo que solo difiere en los finales de línea ya no cuenta como cambio. Antes, con `core.autocrlf`, contaban todos, y con más de 200 el rojo→verde fallaba sin motivo.
- El título de un resultado con código 1 distingue si las pruebas fallan, si no se ejecutó ninguna, si falló una puerta o si pasan sin quedar demostrado lo pedido. Los veredictos y los códigos son los mismos.
- `scripts/banco-comprobar.mjs`: ocho cambios sembrados con resultado conocido, para saber si la orden acierta.

##### Identidad del agente y tareas pendientes (2026-12-23, especificación en borrador)

- El guardián y la memoria usan también el agente que nombra el evento de la herramienta (`agent_type`). Solo puede añadir límites. No se ha visto en una sesión real.
- `run` y `resume` se detienen ante dependencias en círculo o inexistentes, no inician una tarea cuya previa no se completó y ya no salen con éxito si queda alguna sin iniciar por eso. Si abortas tú una tarea, la salida nombra las que quedaron sin iniciar, y no es un éxito si otra falló.
- `resume` cuenta y ejecuta las tareas que nunca empezaron, salvo que haya una esperando tu decisión. No retoma las de una especificación anterior, ni da por hecha una tarea nueva porque la anterior tuviera otra con el mismo identificador, ni las que ya no están en la lista de la que salieron. Con `--decision abortar` no inicia ninguna otra. Cada tarea se retoma con su propia definición; si falta, se nombra y la salida no es un éxito. Decidir sobre una tarea que quedó en revisión en una sesión anterior se rechaza sin cambiar nada (antes la siguiente llamada la relanzaba).
- `resume` decide qué hace con cada tarea en un solo sitio y nombra toda la que no ejecuta, con su motivo. Con una tarea esperando tu decisión relanza lo que falló o se cortó, pero no empieza nada nuevo. Una decisión que no se puede aplicar se dice, sale con 1 y la tarea sigue en revisión.
- `run --tasks` ejecuta lo que se le pide aunque otra lista tenga cerrada una tarea con el mismo nombre, y rechaza una lista vacía (antes ejecutaba la del proyecto).
- `fragua step done` no cierra con tareas de `--tasks` en revisión ni, si no hay lista de tareas, con otras fallidas, cortadas o sin empezar.
- Las plantillas de proyecto dejan de pedir copias de la memoria en markdown.
- La memoria del proyecto llega al implementador también en modo bloque (antes solo por turnos), y se fija al planificar para que reanudar no pague dos veces. El contrato `estado-ciclo` pasa a 1.4 (campo opcional e interno `memoria`).
- La memoria se guarda por defecto solo en `.sdd/memoria/indice.jsonl`, con la ruta del proyecto. **Cambia la conducta:** `memoria.db` y `agente-*.md` ya solo se escriben si pides `memoria.backend: sqlite` o `markdown`; los que ya existan no se borran. La copia en la carpeta personal de Claude Code tampoco se escribe ya salvo con `markdown`.
- `fragua mantenimiento` cuenta como fallo las pausas repetidas de una tarea (menos las de presupuesto) y deja de contar como regresión una comprobación en verde.
- `gasto.jsonl` anota agente, proveedor y modelo de cada llamada, y `fragua logs` suma el gasto por agente y modelo.
- Retirados `utils/episodic-memory.js` y `utils/hybrid-indexer.js`, que ninguna orden usaba. Una prueba impide ciclos de importación y módulos sin uso nuevos.
- El agente `critico` ya no intenta escribir en la memoria compartida: es de solo lectura y propone el bloque en su respuesta. `investigador` ya no pide órdenes que el guardián le bloquea (intérpretes y linters).

##### Barrido de órdenes, ganchos y configuración (2026-12-24)

- **Cambia la conducta:** `logs`, `ui`, `status`, `update` y `mantenimiento` salen con 1 ante una opción que no conocen (antes la ignoraban), y `logs --last` exige un entero mayor que 0. Una orden mal escrita sugiere la más parecida.
- **Cambia la conducta:** `config set` rechaza un valor que después detendría `run` y deja el archivo como estaba; `motor.max_iteraciones` tiene que ser un entero mayor que 0; `motor.modo: clasico` lo señalan `config set` y `config validate`, no solo `run`.
- El guardián detiene que un programa de una línea borre, mueva o copie la carpeta `.claude` o `.sdd` entera, y deja de tomar por secreto una asignación vacía como `echo "TOKEN=" >> .env.example`.
- Los ganchos de memoria, contexto y convenciones de Claude Code funcionan también desde una subcarpeta. `fragua update` pasa a la forma nueva los que escribió una versión anterior. No se ha visto en una sesión real.
- El registro de consumo nombra al agente del evento y cuenta los tokens de caché.
- `fragua doctor` ya no anota como bloqueo real su propia comprobación del guardián.
- `fragua verificar` con una configuración que no se puede leer da el motivo en una línea, también con `--json`, en vez de una traza.
- `fragua logs` ordena juntas las dos fuentes, con fecha, rutas del proyecto y cuatro decimales.
- `fragua mantenimiento` deja de contar las regresiones de una tarea que ya acabó bien, y no repite un borrador sin novedades.
- El panel enseña la memoria de cada agente desde el índice.

##### Antes de actualizar: lo que cambia la conducta

- **Un solo modo de ejecución.** El motor clásico (`--motor clasico`, `motor.modo: clasico`) y `--parallel-threshold` se retiraron: pedirlos sale con código 7 y no ejecuta nada (ADR-92). Para probar sin Docker, `pruebas_en: equipo` en la especificación aprobada.
- **Subir, publicar y desplegar** los decide una persona: el guardián ya no solo avisa.
- **`fragua run` se detiene** antes de llamar a un modelo si un criterio no tiene tarea, si una tarea consume algo que ninguna anterior provee o si un dato está mal escrito (`--force` lo omite y queda registrado).
- **El implementador no escribe fuera** de los `archivos` que declare su tarea.
- **Hay una sola ruta**, `guiado` (por defecto) o `tecnico`; la instalación guiada trae el diseño y ya no trae las skills de despliegue.
- **`fragua export`** escribe la especificación y el plan tal como están y falla si no hay qué exportar o la carpeta ya está ocupada.
- Tras actualizar, ejecuta `fragua update` en cada proyecto para renovar la copia del guardián.

##### Regresiones y pantallas sin revisar (2026-12-23)

- **Cambia la conducta:** `fragua import` no fija la etapa que trae el archivo sin que una persona la confirme en su terminal con un código, y sin etapa en el archivo conserva la que tenía el proyecto. Si el archivo trae otra etapa y no se fija (sin terminal, en integración continua, con un código erróneo o con una etapa desconocida), importa lo demás, lo dice y **sale con 1** (E1-12).
- `fragua verificar` avisa «pantalla sin revisar» cuando la especificación activa tiene pantalla. La persona la marca con `--pantalla-vista` (terminal y código). No cambia el veredicto, el código de salida ni el JSON (E5-08, en parte).
- `fragua verificar --pantalla-vista --capturas a.png,b.png` admite dos capturas hechas por la persona (PNG o JPEG, de anchos distintos). La marca firmada guarda su huella y su ancho, y `verificar` avisa si faltan o cambian. Fragua no las toma ni comprueba qué muestran: la captura automática sigue pendiente de ADR-90.
- `fragua verificar --help` lista `--criterios` y `--exigir-cobertura-de-criterios`.
- Un `.sdd/estado.json` ilegible ya no hace desaparecer la decisión de tecnología ni se toma por vacío en la matriz de criterios, los traspasos, la firma o la cobertura: se dice (E1-08).
- **Cambia la conducta:** `fragua medidas` y `fragua verificar --comprobar-aprobaciones`, con un estado ilegible, lo dicen y salen con 1 (antes salían con 0), también con `--json` (E1-08).
- En modo por turnos, el mismo rechazo de escritura dos veces seguidas detiene la tarea sin pagar otro turno (E2-01).
- La medición por mutación altera también los `<script>` en línea de un HTML; los que no puede analizar se dicen y no cuentan como probados (E5-07).
- La constitución, «crear app» y el agente de arquitectura eligen tecnología con la skill `eleccion-tecnologia`; ya no proponen una pila por defecto; «crear app» ya no pregunta por su cuenta quién la usa: lo pregunta la skill, y solo en guiado. La constitución tampoco lo repite, y ni «crear app» ni el agente de arquitectura proponen un alojamiento por defecto (E4-02).
- Los ADR 81, 86, 90, 91, 92, 94 y 95 vuelven a «propuesta»: no hubo aceptación humana. Nuevo ADR-99 (cómo se marca una tarea de pantalla), en propuesta.
- **Cambia la conducta:** `fragua run` y `verificar --rojo-desde` ya no toman por rojo un `npm test` sin script de pruebas (o con el de `npm init`): `run` se detiene, dice por qué y no llama al implementador; `verificar` anota que no hay rojo comprobado y sigue (E2-03).
- **Cambia la conducta:** `requirements.txt` ya no admite `--index-url`, `--extra-index-url`, `--find-links`, `--trusted-host`, `--pre`, `-e` ni `--no-binary`, tampoco en su forma corta, ni `--only-binary :none:`; se dice el motivo. Quien use un índice de paquetes propio no puede preparar la imagen (E2-05).
- **Cambia la conducta:** `fragua comprobar-sitio --marcar` pide terminal real, fuera de integración continua, y un código tecleado; sin ellos no marca y sale con 1 (E1-12).
- **Cambia la conducta:** `fragua` sin argumentos sale con 1 si `.sdd/estado.json` no se puede leer (E1-08).
- La configuración de ejemplo dice qué claves no aplica ningún código; entre ellas, `agentes.*.modelo` y `sesion.modo`. Esta última solo la leen los textos de algunas órdenes del asistente y no cambia ninguna comprobación de `fragua run` (J-04, en parte).
- La constitución ya no propone un proveedor para publicar ni pide claves: pregunta si quieres publicar y remite a `/sdd.desplegar`.
- La regla de subida y bajada de herramientas está en `MAINTAINERS.md`, como propuesta (E6-07).
- El permiso de subir (ADR-94) tiene sus límites escritos en los documentos de garantías y su prueba en la puerta.
- El inicio corto presenta primero la ruta guiada (`/forge`) y aparte la técnica.
- Regla interna I1: un cambio que no altera el árbol sintáctico pasa sin tocar `tests/`; lo demás pide una dispensa firmada por la persona en `tests/i1-dispensas.json`.

##### Integración de la beta.3 (2026-12-09 a 2026-12-14)

**Motor y firma**

- **Cambiado:** una sola firma. `fragua aprobar spec` cubre ahora también el plan, la constitución, los archivos de diseño, el proveedor de modelos, el tope de gasto y el aislamiento (ADR-93). Si algo de eso, las tareas o la configuración cambian, `run` y `resume` no construyen, **también con Docker**, dicen la orden para volver a firmar y **salen con código 17**. Hay que firmar de nuevo cuando ya existen el plan y las tareas. `fragua step done` se niega si esos documentos cambiaron después de la firma o de la verificación, y cada cierre queda archivado en `.sdd/historial/`. Con bocetos en `.sdd/diseno/pantallas/`, no se firma un diseño sin trazabilidad.
- El motivo de un rechazo llega al reintento, y el mismo rechazo dos veces seguidas detiene la tarea (E2-01).
- Un archivo que no se envió entero no se pide entero: la tarea se pausa con `ARCHIVO-NO-CABE` (E2-03).
- El plan citado, los criterios completos, lo que una tarea provee y consume, la constitución resumida y la orden de pruebas llegan a los roles que los usan; si faltan o no caben, la tarea se pausa con un código, sin gastar en el modelo. Las tareas de pantalla reciben un resumen del diseño.
- **Cambia la conducta:** una tarea que declara archivos o `Pantalla:` y junta servidor y pantalla se pausa con `HUMO-SIN-ORDEN` hasta declarar `humo:` / `orden:` en `.sdd/sdd.config.yaml`. `no_cambiar` funciona en proyectos Go y en Python con `unittest`.
- La medición por mutación altera también la unión entre pantalla y lógica: enganches, texto pintado y manejadores JSX (E5-07).
- Python y Go dicen lenguaje, marco y datos a los tres roles, y la decisión de tecnología manda sobre lo que se adivine (E4-05).
- **Paso preparar (E4-04, ADR-98):** con la tecnología decidida y la carpeta sin manifiesto, `fragua run` crea el mínimo, sin dependencias y sin modelo.

**Decisiones de la persona**

- `fragua permitir subir --rama "agente/*"`: permiso estrecho y con caducidad para que el asistente suba ramas de trabajo (ADR-94). Publicar y desplegar no tienen excepción.
- El guardián bloquea desde el agente `fragua desinstalar`, `fragua permitir`, `fragua config set suscripcion.*`, fijar `FRAGUA_BUDGET_USD` y pasar `--presupuesto-extra`.
- **Guardián, solo lectura:** un agente de solo lectura usa en `git log`, `show` y `diff` solo las opciones de lectura conocidas. Los bloqueos de una copia dañada o del plugin que no carga quedan en el registro. Corregido: si al hook le faltaba un módulo, no bloqueaba.
- `fragua desinstalar --confirmar` lo ejecuta una persona en un terminal real y teclea un código; desde un asistente, una tubería o integración continua sale con 1 y no borra nada.
- `fragua update` añade el diseño a instalaciones anteriores sin ruta guardada, una vez y diciéndolo (ADR-95). `fragua doctor` muestra un resumen de una pantalla (`--detalle` enseña todo), dice cuándo una herramienta no tiene guardián y avisa si estás en una subcarpeta del repositorio.
- `fragua init` anota `ruta: guiado` en la configuración cuando instala el diseño, para que el primer `fragua update` no lo anuncie como recién añadido.
- El paquete incluye `licencias/Apache-2.0.txt`. Nuevo `MAINTAINERS.md` con el estado de cada área.

**Modos y diseño**

- `decision-tecnica.yaml` entra en la firma; `run` se detiene con `TEC-DECISION-CHOCA` o `TEC-DECISION-ILEGIBLE` (ADR-97). La firma avisa cuando el lenguaje elegido no tiene una construcción completa registrada.
- `product-designer` pasa a llamarse `disenador-de-producto`.
- **Contrato 1.8:** la evidencia anota `anfitrion` y `ejecutor`; el informe de entrega dice quién participó y si lo verificado sigue vigente, y con `--informe-entrega` sale con 1 si la especificación cambió.
- Recorrido «cambio pequeño», declarado en la especificación firmada: menos documentos y las mismas comprobaciones.
- Skill nueva `eleccion-tecnologia`. Los alias `elegir-direccion` y `critica-diseno` salen del perfil de diseño.
- Orden nueva `fragua medidas`: cifras desde los registros locales, sin enviar nada. `comprobar-sitio` avisa (`foto_sin_credito`) de fotos sin crédito. Los colores de las paletas de trabajo pasan el contraste 4,5 y hay un `base.css` de partida.

**Otros**

- Imagen de Docker para Python: `requirements.txt` ya no admite `-r`, `-c`, `-e`, direcciones git o sdist, rutas locales ni opciones fuera de la lista cerrada.
- MCP: `escribir_archivo` (implementación) solo escribe en los `archivos` de las tareas abiertas cuando todas los declaran; con el estado ilegible, rechaza.
- Un ciclo de más de 6 horas ya no pierde el candado. La cuenta diaria de la suscripción no se pisa entre ejecuciones simultáneas. Retirado `core/runners/`.
- El índice de código ya no se borra entero al indexar un archivo o una carpeta.

##### Guardián y seguridad

- **Tres huecos cerrados.** Subir cambios (`git push`), publicar y desplegar: en Claude Code, con un modo que pregunta, la herramienta te pide la decisión; en los demás modos y en las demás herramientas con hook se bloquea y tienes que ejecutar tú la orden. Reconoce una lista de órdenes habituales, no cualquier forma de publicar. El agente ya no lee los archivos de credenciales y claves de nombre habitual (las plantillas y los certificados públicos sí). Los bloqueos quedan en el registro, sin guardar secretos.
- Lista de comprobaciones del estándar de seguridad agéntica (S1–S13, I1–I8) como pruebas, y su mapa en `docs/SEGURIDAD-AGENTICA.md`; lo que no se cumple queda como pendiente a la vista.

**Fragua 2.0, guardián, MCP e instalación (2026-12-08; fichas E1-04 a E1-07, sin aprobar):**
- **Solo lectura (E1-04):** cada orden de lectura admite solo sus opciones conocidas; una opción desconocida o una larga abreviada se rechaza (`sort -uo`, `sort --out=`, `tree -ofile`, `date -us`, `rg -z`). `find` pasa a lista blanca de primarias. Un agente de solo lectura que use una opción rara verá un bloqueo nuevo.
- **Rutas del estado (E1-05):** `.sdd/estado.json.` y `.sdd/estado.json::$DATA` se tratan como `.sdd/estado.json`.
- **MCP (E1-06):** los campos de un objeto se validan con sus tamaños (`guardian_evaluar` rechaza 3 MB); un `tools/call` sin `id` ya no ejecuta nada; por stdio con saludo `initialize`, `notifications/cancelled` corta la herramienta y la petición cancelada no recibe respuesta (antes la respuesta llegaba igual).
- **Instalación (E1-07):** un gancho propio con un nombre parecido (`my-pre-tool-guard-lint.js`) ya no se toma por el guardián: el guardián se añade igualmente. Un gancho ajeno que ejecute otro `entrada.js` (`node tools/entrada.js`) ya no se sobrescribe; solo se reconoce el de `.fragua/guardian/`. Si `--con-hooks` no puede registrar el guardián, `fragua init` sale con 1.

##### Motor, tareas y gasto

- **Datos de tarea (E3-01, E3-03).** Cada tarea puede declarar en `.estado-tareas.json` sus `archivos`, la `seccion_plan` que cita, qué `provee` y qué `consume`; `/sdd.tareas` produce esos campos. Sin ellos nada cambia. La aprobación de la especificación los cubre. Las listas que no declaran `cubre_cas` solo reciben un aviso.
- **Alcance por tarea (D2-08).** Si una tarea declara `archivos`, escribir fuera de ellos la pausa con `ALCANCE-FUERA`.
- **El agente puede decir «falta contexto» o «no puedo» (E2-02):** la tarea se pausa con `FALTA-CONTEXTO` o `NO-PUEDO`, sin reintentar.
- **Gasto a la vista (E2-15, J-05).** `fragua run` y `resume` imprimen una línea por tarea y, en cada pausa, el gasto acumulado y el porcentaje del tope.
- En el ciclo, una alteración que agota el tiempo ya no cuenta como detectada. Un estado ilegible se dice como tal en `verificar`, `status` y las constancias. El control de destinos mira también las líneas que empiezan por `;` en `go.mod` y `go.work`.

**Fragua 2.0, carril de dinero y configuración (E1-01, E1-02):** el proyecto solo puede endurecer. **Cambia la conducta:** los precios de caché de un modelo de la tabla no bajan de los de la tabla; un modelo fuera de la tabla se cobra al más caro conocido y su precio del proyecto solo cuenta si sube el gasto, salvo que lo nombres en `FRAGUA_PRECIOS_PROPIOS`; `mutacion_max`, `mutacion_max_archivos`, `mutacion_min_concluyentes` y `mutacion_timeout_s` solo se pueden subir (bajarlos se ignora con aviso); quitar o cambiar `puertas:` después de aprobar la especificación impide cerrar (`done`) hasta volver a aprobar. Con el ciclo verificado, las tareas que no son de código también se anotan en el libro de gasto de la sesión y las para el mismo tope.

**Fragua 2.0, topes de la suscripción (E1-12, ADR-81):** **cambia la conducta:** `FRAGUA_BUDGET_CALLS` y `FRAGUA_BUDGET_TOKENS` ya solo pueden **bajar** el tope diario de la suscripción; subirlo se hace en tu terminal con `fragua config set suscripcion.llamadas_dia <N>` (o `suscripcion.tokens_dia`) tecleando un código, y queda guardado fuera del proyecto. Sin terminal, la orden sale con 1 y lo dice.

**Fragua 2.0, suscripción (E1-16, experimental):** el programa de la suscripción tiene un tiempo máximo propio por llamada (15 min; en Windows se detiene su árbol de procesos) y recibe además las variables de Windows y Linux que necesita para hallar su sesión (adenda de ADR-80).

**Fragua 2.0, motor y varios (2026-12-08; carril L4: E1-09, E1-11, AY-07, AY-08 y AY-09; sin aprobar):**
- **Reintentos (AY-09):** una llamada al modelo se reintenta por el estado HTTP del error (408, 429, 5xx) o por el código de red (`ECONNRESET`, `ENOTFOUND`…), no por palabras del mensaje. **Cambia cuántas veces se reintenta:** un 429 cuyo texto no dice «429» ahora se reintenta, y un error cuyo texto cita «503» sin serlo ya no. Ollama pone ya el estado en el error, y OpenAI y Gemini conservan el código de red al ocultar la clave en el mensaje.
- **Paso a plan sin aprobar (AY-07):** `fragua step plan` rechazado por una guarda ya no propone `--force --motivo` como salida; dice solo qué hacer (`fragua aprobar spec`). `--force --motivo` sigue existiendo y está en la ayuda. Cambia el ejemplo de `README.md`, `README.en.md` y `docs-site/assets/data.js`.
- **Tareas de agentes que no escriben (E1-09, P11):** con el ciclo verificado, una tarea asignada a un agente que no escribe código (`arquitecto`, `disenador-api`, `asesor-datos`…) ya no se manda al modelo ni sale «completada»: queda en revisión (motivo `salida_invalida`) y `fragua run` se detiene ahí. **Cambia la conducta** de listas antiguas que tengan esas tareas: hay que reasignarlas. `/sdd.tareas` deja de proponer esos agentes para el motor.
- **Correcciones directas (E1-11, parte):** `fragua logs` muestra también el gasto que anota el motor (`.sdd/motor/*/gasto.jsonl`); `fragua config validate` con errores, `config get` de una clave que no existe y un subcomando desconocido salen con 1 (antes, 0); `--help` de una orden interna ya no la ejecuta y el de `config`, `guardian`, `dora` e `import` muestra todas sus formas; `fragua doctor` ya no imprime trozos de la clave, dice «declarado» (no «disponible») de un MCP y, sin proveedor, no dice «Diagnóstico OK»; el guardián lee Prettier por clave (`{"useTabs":false,"singleQuote":true}` ya no exige tabulaciones) y se retira de `agent-memory` la carga muerta del almacén de decisiones.
- **Aislamiento por sistema operativo (AY-08):** `sandbox.runtime: aislado-so` se declara «sin probar: no usar». `fragua run` y `fragua verificar` lo avisan al usarlo y `fragua doctor` ya no lo marca con ✓; no se bloquea a quien ya lo eligió. Lo dice también `docs/GARANTIAS-Y-LIMITES.md`.

##### Veredicto, evidencia, contrato y exportación

- **Exportación (J-06, E2-08).** `fragua export` escribe `spec.md` y `plan.md` tal como están; el resumen del producto pasa a `producto.md`. Falla sin escribir nada si no hay qué exportar, si el plan es de otra especificación, si un JSON está roto o si la carpeta ya tiene esos archivos. El JSON propio se llama `fragua-export.json` y ya no lleva `openspec_version`; `openspec.json` se sigue escribiendo como alias durante una versión. `fragua import` lee también lo exportado antes y dice lo que no restaura.
- **Veredicto (E2-04).** `fragua verificar` añade qué no comprobó y quién escribió las pruebas (`--autor-pruebas` para declararlo). Con `--mutacion`, un cambio que agota el tiempo ya no cuenta como detectado (**cambia la puntuación**) y «0 variantes» se avisa.
- **Garantías (E2-10).** `fragua verificar --garantias` y `fragua comprobar` listan cada garantía con SÍ o NO. `verificar --revision-estatica` revisa con reglas fijas los archivos cambiados, y `verificar` añade al final la cobertura de la especificación (informativa: no cambia el veredicto).
- **Contrato 1.7:** `resultado-verificar` gana `noComprobado`, `autorPruebas`, `garantias` y `mutacion.tiempoAgotado`.

**Fragua 2.0, evidencia, estado y contrato (2026-12-08; fichas E1-03, E1-08 y E1-10 del plan 2.0; condiciones P3, P9, P12 y P13):**
- **Cadena de evidencia (E1-03):** una cadena rota (informes borrados o sustituidos) ya no vuelve a salir `firmada` al registrar otra verificación encima, ni aunque se borren todos los informes. El primer informe registrado sobre la ruptura lleva dentro del sello un bloque `evidencia.ruptura`, y la cabeza guardada en el estado del usuario conserva una marca firmada `rota`. `--comprobar-evidencia` da el nivel nuevo `con_ruptura` (sale con 0: lo registrado después está encadenado) y el informe de entrega lo dice. Una cabeza solo desfasada (escritura interrumpida, ningún informe falta) se llama ahora `desfasada` en lugar de `truncada` y no deja marca. Una cabeza ilegible sin ningún informe es error (antes, «vacía»). Un `SELLO.json` del guardián que no cubre ningún archivo es `modificada`, no `al-dia`. **Cambia la conducta visible:** una cadena que ya tuviera un informe con `omitidos.cadenaPrevia` sale `con_ruptura`.
- **Estado ilegible (E1-08):** `.sdd/estado.json` roto, con un valor suelto, una lista o `null` detiene `status`, `step`, `reset`, `state`, `aprobar`, `export` y el motor (salida 1) y el archivo queda intacto: escribir encima de un estado ilegible se niega. Antes `status`/`step` lo tomaban como vacío y la siguiente escritura lo pisaba, y `export` lo exportaba vacío. Con marca de orden de bytes (BOM) se lee bien. Todas leen por `leerEstadoProyecto`/`leerEstadoDeRuta` de `core/state-store.js`. El panel responde a `/estado` con 500 y `{ error }` en lugar de `{}`.
- **Contrato 1.6 (E1-10):** `resultado-verificar` sube a 1.6 y `veredicto` a 1.2. Nuevo veredicto `ocupado` con código de salida **16** cuando otra verificación del mismo proyecto está en curso (antes `infraestructura`, 4: **incompatible**; cabe porque el contrato es preliminar hasta 5.0.0). No se registra. Campo opcional `motivoCodigo` (lista abierta; hoy `verificacion_en_curso`). El esquema ata cada veredicto a su código con `allOf`/`if`/`then`, y el validador propio (`core/contrato/validar.js`) entiende `allOf`, `anyOf`, `oneOf`, `not`, `if`, `then` y `else`. El número 16 está pendiente de confirmación del dueño.

##### Estado, panel y ayuda

- `fragua` sin argumentos dice dónde estás y un solo siguiente paso, y quién lo da. `fragua --help` es corta y depende de la ruta; la completa es `fragua ayuda --todo`.
- `fragua status` dice «Paso N de 5»; `--json` imprime el contrato `estado-cambio` 1.0 (E2-06).
- Ruta única `guiado` o `tecnico` (`fragua config set ruta ...`): cambia palabras, ayuda y piezas instaladas, no garantías.
- MCP: `verificar` devuelve además `structuredContent`; el perfil `completo` suma la herramienta de solo lectura `estado` (E2-07, ADR-86).
- Panel: vista «Pasos» sin porcentajes, con aprobación, última constancia y siguiente paso; tema claro y oscuro; solo lee bajo `.sdd/`; el detalle de un agente ya no muestra la cabecera de su definición.

##### Instalación

**Fragua 2.0, la primera instalación (O2-NUE; sin aprobar):** **cambia la conducta:** hay un solo eje, la **ruta** (`guiado`, la de por defecto, o `tecnico`), en `init`, `update`, `doctor`, el asistente, la ayuda y `diseno comprobar`. La ruta guiada instala siempre las piezas de diseño (antes solo con `--persona guiado`), así que una instalación nueva trae 11 agentes y no 6, y `update` las añade a una instalación anterior sin ruta guardada. `--ruta tecnico` instala el perfil completo; `--persona`, `--preset` y `--perfil` siguen funcionando como alias ocultos. El asistente hace una pregunta menos y ya no escribe `sesion.modo`; `/sdd.modo` y `/compact` quedan como retirados. Se publican `fragua comprobar`, `fragua diseno pagina` y `fragua verificar --revision-estatica` (solo lectura), y `verificar` añade al final la cobertura de la especificación (informativa: no cambia el veredicto). `desinstalar` quita la línea `@AGENTS.md` que Fragua puso en un archivo de instrucciones ajeno cuando no queda `AGENTS.md`; si queda, lo dice. El paquete incluye `CREDITOS-TERCEROS.md`.

- Instalar el paquete, quitarlo y repetir no toca la configuración ajena (E2-13). El paquete incluye `CREDITOS-TERCEROS.md`.

**Fragua 2.0, textos y salidas que dicen lo que pasa (E1-11, segunda parte):** **cambia la conducta:** `fragua doctor` rechaza opciones que no conoce (salida 1), anuncia la llamada real de prueba al modelo, la anota en el libro de gasto (`.sdd/motor/diagnostico/`) y permite quitarla con `--sin-ping`; el tamaño de `CLAUDE.md` ya no se cuenta como problema. `init --sin-hooks` se recuerda en las actualizaciones siguientes y la salida ya no dice que instaló hooks que no registró. `guardian` acepta `--anfitrion=<x>`. Los simulacros de `guardian probar` se anotan en `dlq-simulacros.jsonl`, no en el registro de bloqueos. La herramienta `buscar` del motor oculta los formatos de credencial en sus resultados. Mensajes de presupuesto, comandos y agentes corregidos donde prometían algo que no pasa.

##### Diseño

- `comprobar-sitio`, si el proyecto tiene un `DESIGN.md` con tokens, añade avisos (contraste, paleta, zoom, nombres de controles, encabezados, estado solo por color, movimiento, créditos de fuentes, rasgos de plantilla) y dice «N de M; K para revisión humana». Sin ese archivo responde igual que antes.
- «diseno comprobar» compara la paleta con las bases y entre direcciones (aviso); «todo» valida además `DESIGN.md` y el formulario técnico del brief. Las cinco bases de `design-systems/` pasan a formato `DESIGN.md` con tema oscuro y se añaden tres gramáticas. `AGENTS.md` generado remite a `DESIGN.md` antes de tocar pantallas.
- El revisor gana especialidades y la sección «Simplificar». ADR-90 (navegador para comprobar pantallas) queda propuesto: no hay navegador en esta versión.

**Fragua 2.0, comprobador de diseño:** **cambia la conducta:** «diseno comprobar» mide el contraste de cada texto de las direcciones y las pantallas (heredado, en otra regla o por defecto del navegador; lo que no se puede saber queda «sin comprobar»), avisa de textos de relleno en la propia pantalla (también en inglés dentro de una página en otro idioma), no toma el marco de un teléfono dibujado por una tarjeta y, en «todo», comprueba la trazabilidad entre flujos, criterios `[pantalla]` y bocetos. El aviso de paleta parecida exige ahora acento y fondo cercanos a la vez (ADR-91 propuesto).

**Fragua 2.0, carril de diseño D2 (2026-12-08; fichas D2-B1 a D2-B7 del estudio de diseño, sin aprobar):**
- **Orden nueva `fragua diseno comprobar <direcciones|pantallas|microtexto|todo>`:** comprueba sin modelo, sin red y sin ejecutar nada los archivos de `.sdd/diseno/` (ficha de dirección, contraste de los pares legibles, composición y ejes distintos, rasgos de plantilla, estados vacío y error, microtexto, recursos de red, movimiento sin alternativa reducida). En la ruta fácil una dirección con fallos de ficha, contraste, plantilla, estados, red o movimiento no se presenta como buena: «regenerar» y, tras 2 intentos, «no supera». El desborde a 360 y 390 px sale «sin comprobar» (no hay navegador). Solo lee; no cambia ninguna orden existente.

**Fragua 2.0, departamento de diseño, carril D1 (2026-12-08; consenso3 340 y 330, fichas D1-B1 a D1-B8 y parte de D1-01 a D1-13; sin aprobar):**
- **Agentes:** nuevos `director-de-arte`, `redactor-de-interfaz` y `critico-visual`; `disenador-de-producto` sustituye a `product-designer`, que queda como alias hasta la versión mayor. Son 18 agentes. `desarrollador-frontend` lee `DESIGN.md`, el boceto y `microtexto.md` antes de escribir pantalla.
- **Skills nuevas (41 en total):** `entrevista-de-diseno`, `referencias-visuales`, `marca-desde-cero`, `direccion-de-arte`, `presentar-diseno`, `microtexto`, `critica-con-ojo-externo`, `interfaz-base` (estándar comprobable de UI/UX), `web-moderna` (texto propio con atribución), `diagramas` (Mermaid con versión en texto) y `design-md`. `elegir-direccion` y `critica-diseno` quedan como alias; `wireframe-mvp` dibuja cada pantalla a 360 y 1280 px con vacío y error.
- **`/sdd.diseñar`** encadena el departamento (entrevista → flujos → direcciones → crítica externa → presentar → pantallas → textos → DESIGN.md) y escribe en `.sdd/diseno/`; los proyectos con `.sdd/diseño/` se siguen leyendo. **Cambia la conducta visible**: ya no puntúa el diseño de 1 a 5.
- **Instalación:** la persona `guiado` recibe además `/sdd.diseñar`, los agentes y las skills de diseño en todos los anfitriones; el perfil esencial no cambia.
- **Plantillas:** `plantillas/diseno/` (brief, referencias, ficha de dirección, flujos, pantallas, boceto, microtexto, decisión, página para enseñar); `DESIGN.md` pasa a frontmatter con tokens, pares de contraste y diez secciones; especificación y plan piden diagramas cuando aplica.
- Las skills nombran la orden «diseno comprobar» de la CLI fragua y dan además la revisión manual.

##### DevOps mínimo (J-08)

- **Despliegue opcional.** La instalación por defecto ya no trae skills de despliegue (`fragua update --ruta tecnico` las añade; actualizar no borra las que ya tienes). `vercel-deploy` es la guía de despliegue y reversión para cualquier destino, con guion solo para Vercel.
- **`deploy-vercel` retirada** como skill propia; queda como alias hasta la próxima versión mayor.
- La plantilla del plan incluye el contrato de despliegue y `/sdd.desplegar` lo lee.
- Todas las skills se validan contra el formato Agent Skills en las pruebas.

##### Documentos y adopción

- Las portadas abren con «Empieza aquí»: cinco pasos y tabla de modos. Ya no se promete que alguien que no programa pueda usarlo sin ayuda.
- Nuevos `scripts/demostracion-rojo-verde.mjs` (necesita Docker; solo probado con un doble) y `scripts/medir-primer-verde.mjs` (sin ninguna medición real todavía).
- Receta para comprobar con `fragua verificar` un proyecto hecho con otro método.
- Las pruebas apartan el estado del usuario y fijan sus variables (J-03).

##### Cambios «aplicables ya»

**Fragua 2.0, cambios «aplicables ya» (2026-12-08; fichas AY-01 a AY-05, AY-10 y AY-11; spec `2026-12-08-fragua-2-aplicables-ya`, en borrador y sin aprobar: se aplicaron antes de aprobarla y el dueño decide si se conservan):**
- **Contrato (AY-01):** `resultado-verificar` sube a 1.5 y `veredicto` a 1.1 para admitir `no_verificable` con el código 5. No cambia ninguna conducta: **se documenta una incompatibilidad ya publicada** (desde la beta.1 `fragua verificar` ya emitía `no_verificable` y salía con 5, cuando el esquema solo admitía cuatro veredictos y los códigos 0, 1 y 4). Copias congeladas nuevas en `tests/fixtures/contrato/v1.5/` y `v1.1/`.
- **`fragua aprobar` (AY-02):** un `.sdd/estado.json` que no es un objeto (valor suelto, lista o nulo) sale con 1 y un aviso, en vez de un error sin tratar; el aviso ya no invita a borrar el archivo.
- **`fragua decisions` (AY-03):** carga solo el módulo del paquete; ya no ejecuta un `core/decisions/` que traiga el proyecto.
- **Servidor MCP, perfil `completo` (AY-04):** `leer_archivo` y `escribir_archivo` aplican `protecciones.no_tocar_archivos` de `.sdd/sdd.config.yaml` con el mismo lector que `verificar`. **Cambia la conducta:** una ruta protegida ya no se lee ni se escribe por MCP, y si esa lista no se puede leer el servidor no lee ni escribe nada hasta que se corrija.
- **Textos de exportación (AY-05):** `fragua export`, `fragua import`, el adaptador `speckit` y la documentación dejan de prometer compatibilidad con Spec Kit u OpenSpec: es un formato propio, no conforme. Cambian los mensajes de las dos órdenes y el `README.md` que escribe la exportación; los valores `speckit` y `openspec` de las opciones y los nombres de archivo no cambian.
- **`fragua ui` (AY-10):** valida `--port` (entero de 0 a 65535; 0 elige uno libre) y sale con 1 si no vale; anuncia `http://127.0.0.1:<puerto real>` cuando ya escucha (antes, `localhost` y el puerto pedido); si no puede abrir el navegador avisa en vez de caerse.
- **Detector de éxito sospechoso (AY-11):** una línea que empieza por un nombre como `quitarEspacios(` o `exitoso` ya no se toma por una salida forzada.

## [5.0.0-beta.2] — Preparada, solo seguridad

Solo seguridad y pruebas sobre la beta.1. Conviene actualizar.

#### Seguridad

- Fragua ya no ejecuta programas que vengan con la carpeta en la que trabajas. `git`, `docker`, `node` y los demás se buscan por su ruta completa en las carpetas del `PATH` que están fuera del proyecto y del repositorio que lo contiene, y nunca en `node_modules/.bin`.
- git ya no descarga por su cuenta objetos que falten en el repositorio.
- `fragua decisions` y las órdenes del recorrido cargan solo el código del paquete instalado, nunca el de una carpeta `core/` o `dist/core/` del proyecto.
- **Límite que queda en Windows:** el lanzador que crea npm. Qué hacer: [SECURITY.md](SECURITY.md#carpetas-ajenas).

#### Cambia

- Si tu `git`, `docker` o `node` están solo dentro del proyecto o de su repositorio (por ejemplo, un gestor de entornos por carpeta), Fragua dirá que no los encuentra. Instálalos fuera o ponlos en otra carpeta del `PATH`.
- En Windows, con `pruebas_en: equipo`, la orden de pruebas ya no encuentra por su nombre suelto un `.cmd` o `.exe` de la carpeta del proyecto: escríbelo con `.\`.

#### Pruebas

- Tres pruebas dejan de fallar en la integración continua de Windows y Linux: el panel instalado, las rutas temporales cortas de Windows y las carpetas con «ñ» en Node 22. La última solo la puede confirmar GitHub.

## [5.0.0-beta.1] — Identificada en `main` (`6933c7cd`); publicada en npm el 2026-12-07

#### Entradas anteriores de la beta


> **Cierre de textos de la beta (2026-12-06; fichas F-01 a F-15 del plan de cierre):** solo texto, configuración de paquete y pruebas; no cambia el comportamiento del producto. Se corrigen las referencias archivo:línea de `docs/GARANTIAS-Y-LIMITES.md`; Codex y Antigravity dejan de describirse como «fallan cerrados» (la herramienta deja pasar si el hook falla y es la orden de Fragua la que lo convierte en bloqueo); se declaran el guardián plantado en una subcarpeta, lo que el tope de gasto no cubre en modo ciclo, seis límites que antes solo decía el código y los límites de la aprobación; `SECURITY.md` ya no dice que el análisis interno «no se publica»; `docs/cadena-de-evidencia.md` describe bien el bloque `aprobador`; «feature complete» y «estable» salen del vocabulario de versión (la forma es «preliminar» hasta 5.0.0); se define la delegación de aprobaciones, el estado de los ADR (nacen en «propuesta») y la lista única de comprobaciones de publicación; se añade `NOTICE` por el contenido de `craft/` adoptado de un proyecto con licencia Apache-2.0; la guía desde cero pasa a «guía histórica» y la orden `fragua guardian` aparece en la ayuda de la CLI. La cifra de la suite en Linux de abajo se midió el 2026-10-31, no sobre este commit.

> **Portada y guías de entrada (2026-12-06; fichas F-16 a F-25, F-27 parcial, F-28, F-32 y F-33):** una sola frase de finalidad en README, guía rápida y los tres manifiestos, sin «local-first»; `/forge` y la portada dejan de prometer «sin escribir código» y «una app funcional»; el coste (clave de API aparte, tope estimado) y los datos que Fragua escribe aparecen en la primera pantalla y en `docs/PRIMEROS-15-MINUTOS.md`; `fragua desinstalar` y lo que no quita se explican en el README y las cinco guías; el índice abre con «Empieza aquí»; se declara la autoría con asistentes de IA y que el sitio de documentación no se anuncia; hay una plantilla de verificación con vocabulario cerrado y una línea sobre la licencia de Docker Desktop. Dos agentes de trabajo de `.claude/agents/` dejan de ir a la copia pública. Verificación de la desinstalación en `.sdd/especificaciones/2026-12-06-quitar-fragua-del-proyecto/verificacion.md`. Siguen pendientes de la persona titular: identidad pública de los manifiestos, la revisión de los dos permisos que quedan en `.claude/settings.json` (los dos de `forge-sdd` ya se quitaron), la ratificación del corte del candidato y la publicación.

> **Pasada completa y corte del candidato (2026-12-06; fichas F-28 y T-15 en parte, T-04):** la suite completa (`node scripts/pruebas.mjs todo`) se ejecutó una vez sobre `c709142b` en Windows 11 con Node 24.20, sin Docker: 8249 pruebas, 8199 pasan, 0 fallan, 44 saltadas, 6 por hacer, en 54 minutos; una segunda pasada sobre `9a20e846` dio 8250 pruebas, 8200 pasan, 0 fallan, 44 saltadas, 6 por hacer, en 37 minutos. No son las tres pasadas seguidas sobre un mismo commit ni la corrida con Docker real que pide el plan de cierre, y no se ha medido en Linux ni en macOS. `c709142b` queda como corte **provisional** del candidato, fijado por un agente a la espera de que la persona titular lo ratifique (T-04): los commits posteriores solo tocan texto de documentos (`docs/ESTADO-ACTUAL.md`, `verificacion.md` de quitar Fragua y este registro). No es una revisión independiente.

> **Correcciones del tercer consenso (2026-12-06; fichas N-S01 a N-S06, N-P01 a N-P07, N-R01 a N-R09, F-27 en parte, F-35 b):** solo texto, configuración de manifiestos y una prueba. Se corrige lo que el cierre dejó falso (`docs/guia-desde-cero/02-estructura.md` ya no dice que `.claude/settings.json` mencione `forge-sdd`), `SECURITY.md` y los dos README dicen que no se recomienda para uso en una empresa y que la primera publicación es manual, sin procedencia comprobable y con commits sin firma verificable, la frase de autoría con IA dice «la mayor parte» (1238 de 1318 commits llevan coautoría de un asistente; **pendiente del visto bueno de la persona titular, T-11**), cuatro documentos remiten a GU-8 donde describen el localizador del guardián, la tabla de ejemplo de `/sdd.compliance` ya no marca ✅ ni «OK» por requisito, `RELEASE-CHECKLIST.md` dice que B2 y B5 no se cumplen y que la brecha la decide la persona titular, y las cabeceras de `craft/` y `NOTICE` dicen que la comparación la hizo un asistente sin revisión humana. Las decisiones que cerró un agente (X-01, T-04, T-07, T-09, T-10, T-17, T-18) quedan marcadas como provisionales en cada archivo y listadas en `docs/ESTADO-ACTUAL.md`. Se quita el correo personal de `.claude-plugin/plugin.json` y `marketplace.json` (sigue en los autores de los commits ya hechos, T-03). `docs/referencia-cli.md` y `docs/mapa-de-modulos.md` se contrastan con el código; `getting-started.md`, `introduction.md` y `limitations.md` no se reducen (pruebas existentes los exigen) y llevan cabecera de estado. No cambia código del guardián ni del instalador. No es una revisión independiente.

> **Reescritura honesta de la documentación (2026-12-06):** solo texto, sitio de documentación y variantes regeneradas de un comando; no cambia código. La documentación se reorganiza con la forma de las de Spec Kit, OpenSpec y BMAD-METHOD (tabla «Elige tu camino», requisitos antes del primer comando, cada paso con dónde se ejecuta, «tu salida variará», tabla Síntoma / Causa / Arreglo, actualizar con qué se actualiza y qué queda a salvo) y se acota el alcance: herramientas objetivo Claude Code y Codex CLI en Windows (**alcance provisional, pendiente de la persona titular**); el resto, experimental o sin probar. Documentos nuevos: `docs/INSTALAR.md`, `ACTUALIZAR.md`, `DESINSTALAR.md`, `DATOS-Y-PRIVACIDAD.md` y `SOPORTE-POR-HERRAMIENTA.md`. Se quitan comparaciones con otras herramientas por nombre, tiempos y cifras sin medida, y promesas como «impide» o «garantiza»; el guardián se describe como red de seguridad. Se corrige que, sin `pruebas_en` en la especificación, el ciclo exige Docker y sale con código 4 si no está, y que el código del modelo corre con tus permisos si eliges el equipo. `fragua update` sobrescribe sin avisar un comando de Fragua editado a mano, y `fragua doctor` con una clave en el entorno hace una llamada real al modelo: ambos quedan escritos. Tres revisores independientes revisaron el resultado; lo que no se pudo comprobar (órdenes ejecutadas de verdad, línea a línea de los capítulos 2, 4 y 6 de la guía desde cero) sigue como «no verificado». Los enlaces del sitio a `blob/main` esperan a que exista una etiqueta de versión.

> **Tercera pasada completa (2026-12-07):** `node scripts/pruebas.mjs todo` sobre `6117700a` (con la documentación reescrita), Windows 11, Node 24.20, sin Docker: 8250 pruebas, 8200 pasan, 0 fallan, 0 canceladas, 44 saltadas, 6 por hacer, en 73 minutos. Son tres pasadas sobre tres commits distintos, no tres seguidas sobre uno; no hay medición en Linux ni con Docker real.

> **Correo de contacto en los manifiestos (2026-12-07; T-02):** la persona titular decidió usar el correo asociado a su cuenta de GitHub como contacto del autor en `.claude-plugin/plugin.json` y `.claude-plugin/marketplace.json`, donde ya estaba antes del 2026-12-06. Solo cambian esos dos manifiestos; el nombre, las URLs del repositorio y el resto no cambian. Sigue vigente que los commits ya publicados llevan ese mismo correo en sus autores (T-03).

> **Suite en Linux (2026-10-31):** la suite completa se ejecutó en `node:22-alpine` y `node:24-alpine` (con git): 4043 pasan, 0 fallan. En Node 22 se cancelaban 51 pruebas de `proveedores-conformidad` porque el cliente falso de Anthropic esperaba solo un `AbortSignal.timeout`, que no mantiene vivo el proceso; corregido en el doble de prueba, sin cambios en el código de producción. Sin git la imagen Alpine falla 6 pruebas de `verificar --desde`: es un requisito del entorno, no un defecto.

> **Endurecimientos menores (2026-10-17):** (H-4) el entorno del usuario (`OPENAI_BASE_URL`, `OLLAMA_BASE_URL`) manda sobre el `llm.base_url` del proyecto y un loopback fijado por el proyecto ya no recibe la clave de un proveedor remoto salvo que lo nombres en `FRAGUA_LLM_HOSTS`; (H-5) la carpeta de estado existente debe ser tuya y sin permisos de grupo/otros en POSIX (en Windows solo se comprueba que no sea enlace o unión); la API local limita `presupuestoExtra` a 5 USD por llamada y 20 USD por sesión (`FRAGUA_API_PRESUPUESTO_EXTRA_MAX` / `_TOTAL`); `fragua doctor` y la ayuda dicen Fragua y `doctor` muestra el perfil MCP y sus límites.

> **Seguridad (2026-10-17):** el archivo de configuración de un proyecto ya no puede subir el tope de gasto, bajar los precios ni pedir recursos del contenedor por encima de un techo; el tope ampliado va firmado con la clave local del usuario. Si tenías estos valores en el archivo de tu proyecto, define las variables `FRAGUA_BUDGET_USD`, `FRAGUA_PRECIOS_CERO` o `FRAGUA_SANDBOX_*` en tu entorno. Ver `docs/PROBLEMAS-CONOCIDOS.md`.

> **Seguridad (2026-10-13):** `.sdd/sdd.config.yaml` del proyecto ya no puede fijar `llm.api_key` ni un `llm.base_url` ajeno; antes un repositorio ajeno podía recibir la clave del usuario. Ver `docs/PROBLEMAS-CONOCIDOS.md`.

> **Nombre:** el producto pasa a llamarse **Fragua** (decisión del 2026-10-13). El paquete de npm es `fragua` y la orden principal es `fragua`; `forge` y `sdd-es` fueron alias al principio y **ya no existen** (retirados en esta misma beta: `bin` solo declara `fragua`), las variables `FORGE_*` se siguen leyendo junto a `FRAGUA_*`. Nombres de comandos `sdd.*`, carpetas y skills no cambian. Ver `.sdd/especificaciones/2026-10-13-renombrar-a-fragua/`.

### Beta pública experimental (2026-12-05; spec `2026-12-05-textos-de-la-beta-publica` en borrador y sin aprobar)

La 5.0.0-beta.1 pasa de ir dirigida a un grupo reducido a ser una **beta pública experimental** (decisión del dueño del 2026-12-04): cualquiera puede descargarla, probarla y opinar. Esto sustituye lo que entradas anteriores dicen sobre a quién va la beta. **Nada se ha publicado en npm** al escribir esta entrada.

**Qué trae el conjunto de la beta** (el detalle y los límites, en las entradas siguientes):

- Seguridad: la configuración del proyecto ya no se ignora por su forma, el guardián juzga mejor lo que la terminal va a ejecutar y el panel local vuelve a funcionar y a mostrar como texto lo que lee. Un agente ya no baja la protección sin una persona en las formas que se reconocen, y la API local no lanza en tu equipo tareas que lleguen en una petición.
- **Cambio incompatible al probar en tu equipo:** tu aprobación cubre también la configuración, las órdenes de prueba y las tareas. Hay que volver a ejecutar `fragua aprobar spec` cuando ya existen las tareas, y también si la aprobación es de una versión anterior.
- Primer uso: registro del guardián de Claude Code sin intérprete de órdenes, `step code` y `step done` con evidencia, pruebas en tu equipo que encuentran las dependencias y diagnóstico más claro.
- Herramientas e integraciones: servidor MCP por HTTP conforme a la revisión 2026-07-28; extensión de opencode y archivos de servidores de herramientas contrastados con su documentación, sin ejecutar las herramientas; GitLab, tokens de Jira limitados e historias como incidencias de GitHub, solo probados con dobles.
- Método: no se aprueba con aclaraciones pendientes; revisión del ciclo y trazas OpenTelemetry apagadas de serie; métricas DORA solo con datos anotados; guía Scrum/Kanban.
- Publicación: flujos de publicación con procedencia y de análisis, escritos y sin ejecutar; copia pública sin informes internos.

**Sin probar o sin hacer:** ningún modelo real medido, Linux y macOS, integraciones con cuentas reales, una sesión real de Claude Code con el guardián nuevo y una revisión independiente.

**Textos:**

- Portadas (español e inglés), puertas de entrada, guías de inicio, soporte, seguridad, contribución, estado actual, lista previa, hoja de ruta, sitio de documentación y descripciones del paquete y del plugin dicen beta pública experimental.
- Cómo instalar vale antes y después de publicar: se pregunta al registro (`npm view fragua version` y `npm view fragua repository.url`) y, si responde `E404`, se instala desde el repositorio.
- Las portadas y la guía corta enseñan salida copiada de la terminal, y una prueba repite cada orden y la compara.
- Nuevas: [docs/PLAN-DE-MEJORAS.md](docs/PLAN-DE-MEJORAS.md), [docs/PROBAR-EN-5-MINUTOS.md](docs/PROBAR-EN-5-MINUTOS.md), borradores de anuncio en `docs/anuncio/` (sin publicar) y la plantilla de incidencia «Review de la beta».
- Corregidas afirmaciones que el código no cumple en el sitio de documentación (alias de la orden, modelo de los agentes, comportamiento del guardián sin Node) y en las páginas para no técnicos (dónde corren las pruebas).

### Cuatro herramientas, contexto, memoria y medición (2026-12-05; spec `2026-12-06-agnosticismo-y-contexto-medible` en borrador y sin aprobar)

Sin probar con ninguna herramienta real ni con ningún modelo real. Qué tiene prueba, en su `verificacion.md`.

- **Cambio de comportamiento:** `fragua init` registra el guardián y el servidor MCP sin pedirlo en Claude Code, Codex, Antigravity y opencode (`--sin-hooks` lo evita).
- Guardián: en Codex y Antigravity, un error, una respuesta vacía o más de 20 segundos del guardián bloquean; si la herramienta no llega a lanzar el programa, la acción sigue pasando. Orden nueva `fragua guardian probar --anfitrion <claude|codex|antigravity|opencode>`: solo ejecuta el hook que escribe Fragua (uno ajeno no se ejecuta y sale con 1), exige que `echo hola` pase y, en opencode, solo cuenta como bloqueo la excepción del guardián. `FRAGUA_GUARDIAN_LIMITE_MS` solo admite un entero positivo: un valor raro dejaba pasar la acción en Codex y Antigravity. Se protege la memoria que escribe la máquina (`.sdd/memoria/indice.jsonl` y `memoria.db`), también con comodines, copias a la carpeta y `sqlite3`; el ciclo no la escribe a través de un enlace y la consulta descarta las entradas con fecha futura. Corregido: registrar el hook con `--agente` podía anular la restricción de un agente de solo lectura. Nombre neutral `FRAGUA_AGENTE` en todos los puntos que leen el agente. Más nombres de herramienta de terminal y escritura de Codex.
- opencode: memoria, contexto y convenciones tras cada herramienta; `fragua doctor` avisa si `opencode.json` excluye la extensión del guardián.
- Implementador por turnos: el historial se resume al pasar de un tamaño, sin pagar dos veces al reanudar y sin perder nada si el resumen falla (ADR-77, en propuesta); la memoria del proyecto que toca la tarea entra en el primer mensaje; herramienta `leer_skill`; `fragua run` deja una entrada de memoria por archivo tocado al terminar con éxito (determinista, sin llamar a un modelo: ver la sección de la auditoría, más abajo). Las tres primeras gastan alguna llamada o algunos tokens de más. `motor.compactacion: no` apaga el resumen del historial y `motor.memoria_en_prompt: no` apaga la memoria en el prompt; la herramienta `leer_skill` no se apaga con esas dos claves: depende solo del perfil de herramientas del rol.
- `fragua status` muestra compactaciones y tasa de acierto de caché. Corregido: al proveedor Anthropic se le enviaba una lista de herramientas vacía.
- Medición: `evals/medir.mjs` e `evals/informe.mjs` (pass@1, pass^k, tokens, coste, caché). Con el proveedor de pruebas solo prueba el arnés.
- Aislamiento `aislado-so`: bubblewrap en Linux y sandbox-exec en macOS (ADR-78, en propuesta). No soportado en Windows, sin límites de recursos, no llega a G2. **Nunca ejecutado en Linux ni en macOS.**
- Documentos: [mapa de riesgos agénticos](docs/SEGURIDAD-AGENTICA.md) y guion de pruebas del dueño (`PRUEBAS-DEL-DUENO.md`, documento interno, no publicado). La skill `memory-compactor` describe lo que de verdad hace.
- Integración continua, sin ejecutar en GitHub ni en GitLab: búsqueda de secretos en la historia con gitleaks, revisión de solicitudes con un modelo a petición y un borrador de `.gitlab-ci.yml`.

### Auditoría del 2026-12-05: correcciones de textos, paquete y contrato (2026-12-06)

Tanda de cambios del plan de la auditoría (ola 0 y primeras de la ola 1). Sin probar con ninguna herramienta real ni con ningún modelo real; las especificaciones y los ADR citados siguen sin aprobar.

- **Cambiado:** la memoria que deja `fragua run` al cerrar una tarea con éxito es determinista («tocado por la tarea <id>: <descripción>»): ya no llama a un modelo ni gasta (ADR-77, decisión 5). Límite: la entrada no describe el cambio del archivo.
- **Corregido:** el contrato del implementador por turnos nombra sus seis herramientas, incluida `leer_skill`, construidas desde el perfil (antes decía cinco «y ninguna otra»).
- **Corregido:** opencode: `revisor` e `investigador` ya no tienen terminal en sus subagentes; todo agente de solo lectura lleva deny de edición y de terminal en las dos formas de permiso (v1 y v2); `revisor` informa «pruebas no ejecutadas». En las demás herramientas conservan la terminal. Que opencode respete ese deny no se ha probado en la herramienta real.
- **Corregido (seguridad):** `fragua doctor` compara con el paquete y prueba la copia `.fragua/guardian/` también en la instalación por defecto de Codex, Antigravity y opencode y en las hechas por versiones anteriores (antes solo con `con_hooks` guardado y decía «si registras sus hooks» con la copia alterada). La copia del guardián ya no depende del fin de línea que ponga Git: `init` y `update` añaden a `.gitattributes` (solo en repositorios, sin tocar tus líneas) `-text` para las copias, y `probar`, `doctor` y el hook dicen la causa cuando solo difiere el fin de línea; la comprobación sigue siendo byte a byte. `fragua desinstalar` quita solo esas líneas. La poda del índice de memoria y el hook de memoria ya no escriben a través de una unión o un enlace en `.sdd` ni de un archivo con varios enlaces (el hook deja un aviso en `stderr`).
- **Corregido (seguridad):** todo lo que escriben los hooks del guardián y de la memoria dentro de `.sdd/` (ledger, ADR y memoria compartida, mutaciones, notas `agente-*.md`, `memoria.db`, índice, presupuesto y resumen de `context-manager.js`, auditoría de agentes y cola de fallos de `pre-tool-guard.js`, `ast-index.jsonl`) pasa por `guardian/shared/escritura-confinada.js`: se mira cada tramo con `lstat` y no se escribe si hay una unión o un enlace en el camino ni si el archivo tiene más de un enlace; el hook sigue y deja un aviso en `stderr` (la auditoría y la cola de fallos lo omiten sin decir nada). No cubre: la lectura a través de un enlace, la memoria global de Claude Code (`~/.claude/projects/…`, ya acotada a la carpeta que la herramienta creó) ni la carrera entre la comprobación y la escritura.
- **Corregido:** `fragua desinstalar` conserva el formato compacto de un JSON de una línea (también `init` al fusionarlo) y avisa una sola vez de cada unión.
- **Cambiado (referencia de pruebas):** en `tests/fixtures/doctor-claude/referencia.json` solo cambia el escenario `otra-herramienta-instalada` (Codex por defecto, `win32`): las líneas del estado de la copia del guardián sustituyen a «si registras sus hooks…». Los escenarios de Claude no cambian.
- **Añadido:** `fragua guardian probar --anfitrion opencode` ejercita también la interfaz 2 de la extensión y exige el mismo veredicto que la 1 (sigue siendo simulación).
- **Corregido (textos):** una sola frase sobre el fallo del guardián en Codex y Antigravity en el mensaje de `init`, `SECURITY.md`, `README.md`, `docs/hooks.md` y `docs/ANFITRIONES.md`: la herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar `node`, la acción pasa (C0-07).
- **Corregido (textos):** `docs/SEGURIDAD-AGENTICA.md` (seis herramientas; `acorn` es dependencia obligatoria), la nota de nombre y la línea de `leer_skill` de este registro, el estado de la CI de Linux en `docs/limitations.md` y `docs/roadmap.md`, `docs/referencia-cli.md` (códigos de salida, `guardian`), `docs/configuration.md`, `docs/GLOSARIO.md` y las cifras de comandos; `docs/FORGE-5.0-GUIA.md` pasa a guía histórica (C0-08, C1-02).
- **Corregido (textos):** una sola frase sobre Docker opcional en cinco documentos (C1-01) y el tutorial de la API REST avisa de que necesita `--perfil completo` y nombra `fragua aprobar spec` (C1-05).
- **Declarado:** `verificacion.md` de `2026-12-06-agnosticismo-y-contexto-medible` baja CA-002-02 a «a medias» y lista las desviaciones (OTel sin colector real, sin revisión de cierre, sin cifras de la suite sobre el commit final, fase 0 sin implementar, `fallaAbierto`, `medir.mjs` no ejercita el ciclo, la memoria del ciclo ya no la resume un modelo); `docs/PRUEBAS-DEL-DUENO.md` explica `--eventos` (C0-09).
- **Paquete:** el paquete de npm y la copia pública ya no llevan los documentos de trabajo internos (`docs/anuncio/`, `docs/investigacion/`, `PRUEBAS-DEL-DUENO`, `LISTA-PREVIA-BETA`, `PRUEBA-MANUAL-F5`, `PLAN-AGNOSTICO`, `ADECUACION-DEL-CATALOGO`, `PUBLICO-OBJETIVO`, `MERCADO-CLASIFICACION`) (C0-10, decisión D8 del dueño); `docs/guia-desde-cero/` sigue dentro. `.claude-plugin/.claude/settings.json` **sí viaja**: es la plantilla de hooks que el instalador lee del paquete para Claude Code (`hooks.plantillaPaquete`), y una prueba lo exige para todo perfil que la declare.
- **Prueba:** `tests/textos-verdad-docs.test.js` y `tests/coherencia-docs-codigo.test.js` contrastan frases y cifras de los documentos con el código.
- **Añadido:** `fragua desinstalar [--confirmar]` quita Fragua de un proyecto en dos pasos (primero enseña, luego borra solo lo que reconoce como suyo) y nunca toca `.sdd/`. Límites: lo instalado con `--global` no se toca; los archivos de una versión anterior se dejan y se listan (consejo: `fragua update` antes); no quita una sola herramienta de varias; tarda unos 15 s (cifra de su autor).
- **Cambiado:** `fragua init` añade a `.gitignore` los archivos locales de cada persona (aprobaciones, memoria de máquina, estado del motor, registros de eventos y consumo, índice semántico) sin tocar tus líneas, en repositorios de Git (C1-06). `fragua config set llm.provider` rechaza un proveedor desconocido y `config validate` lo marca como error. Sin Docker, `fragua verificar` dice la causa y qué hacer; sin proveedor, el error es de dos líneas en español. `fragua doctor` comprueba que la orden del servidor MCP declarado se resuelve (también como `.cmd` en Windows; no se ha probado que la herramienta lo lance).
- **Seguridad:** `fragua guardian probar` y `fragua doctor` ya no ejecutan el script del guardián del proyecto si no es, byte a byte, el que instala esta versión (ni con el sello rehecho); una copia anterior sale con 1 y pide `fragua update`. El guardián bloquea `cp`, `mv` e `install` con `-t`/`--target-directory` hacia las carpetas del guardián y de la memoria, y `rename` (util-linux y perl; sin probar en un Linux real) sobre rutas críticas. La memoria de máquina también se protege de `duckdb`, `litecli`, `sqlite-utils`, `usql`, `datasette` (también con la ruta como URL: `sqlite:`, `sqlite3://`, `sq:`, `file:`, con parámetros `?mode=…` o `%2E`; antes pasaba), de `.restore`/`.open`/`ATTACH` de `sqlite3` y de programas en línea de `python`, `node` y `ruby` que la abren con una biblioteca de bases de datos. Límite: no se ven rutas armadas con variables ni guiones aparte. La memoria del ciclo no escribe a través de un enlace duro. La prueba `guardian-falla-cerrado-envuelto` ya no es inestable bajo carga.
- **Añadido:** `evals/medir.mjs --ciclo` ejecuta el ciclo verificado por intento y mide el historial máximo y las compactaciones; el ciclo anota `ciclo:historial` por turno. Con el proveedor de pruebas corre sin claves ni Docker y **no mide ningún modelo**; la ruta con proveedor real y entorno aislado no se ha ejecutado. Omite las tareas de rol `qa`.
- **Corregido:** los resúmenes de compactaciones sucesivas ya no se acumulan en el primer mensaje: solo queda el último, que integra el anterior.
- **Cambiado:** `.sdd/memoria/indice.jsonl` tiene un techo de 2000 entradas y 1 MiB, caduca lo vencido y lo de más de 90 días y conserva la entrada más reciente de cada archivo; la poda corre en el hook de memoria y en el ciclo y sustituye la rotación `.1`/`.2`/`.3` del índice.
- **Cambiado:** la instalación, `fragua doctor` y la prueba del guardián (`fragua guardian probar`) leen del perfil de cada herramienta lo que es suyo: el archivo de configuración y la plantilla de hooks, su carpeta propia, las versiones mínimas, las señales de entorno, la identidad del agente y las rutas antiguas de MCP. Para Claude Code, lo que se instala y los textos no cambian.
- **Añadido:** el perfil acepta datos opcionales (`hooks.plantillaPaquete`, `hooks.versionMinima`, `senalesDeEntorno` y `senalesEnHooks`, `identidadAgente`, `mcp.rutasAntiguas`) y `validarPerfil` los comprueba en los 13 perfiles.
- **Corregido:** una variable de entorno de Claude Code ya no apaga el aviso «falta la orden» de otra herramienta. Codex no tiene `ejecutable` en su perfil: su aviso solo se comprueba con perfiles de prueba.
- **Pruebas:** la instalación y el diagnóstico para Claude Code se comparan con una referencia guardada antes de los cambios (árbol y bytes en cualquier plataforma; el texto de salida, solo con la referencia de Windows). Una carraca impide que suban las líneas de `cli/` y `core/` que nombran a una herramienta a mano (de 56 a 11).
- **Límites:** el interior de `guardian/` (`CLAUDE_AGENT_NAME` como canal interno, la memoria global de Claude) no se tocó; el valor por defecto sigue siendo `claude`; las versiones 2.1.139 y 2.1.295 de Claude Code se pasaron al perfil tal como estaban y no se probaron contra la herramienta real; el límite de 4.000 caracteres de `.claude/CLAUDE.md` sigue escrito a mano.

### Documentos al día con la beta (2026-12-05; spec `2026-12-05-documentos-al-dia-de-la-beta` en borrador y sin aprobar)

La revisión final por agentes halló documentos que describían una versión anterior o decían algo que el programa no hace. Cambian textos, la palabra de estado de dos decisiones y pruebas de documentos; el programa no cambia.

- **Problemas conocidos**, repasados entrada por entrada: dicen que describen la beta; la instalación es el paquete `fragua` o `npm install -g .` desde el repositorio, y el paquete anterior no contiene la beta ni sus correcciones; qué archivos de servidores de herramientas deja editar y cuáles protege el guardián; las entradas corregidas están marcadas y las mediciones llevan su commit.
- **Estado y lista de publicación:** las pasadas completas sobre `f6e56c4` en Windows y en un contenedor Linux; los criterios de salida de la beta figuran como no cumplidos o sin comprobar. La fase de calidad y plataformas **no se ha hecho** en lo principal.
- **Plataforma:** ninguna medición se atribuye a Windows 10; Windows 10 sigue admitido, sin medición.
- **Migración, introducción, plan e inventario de agentes** al día. ADR-72 y ADR-73 usan `propuesta`; siguen sin aceptar.

### Campos del estado protegidos (2026-12-05; spec `2026-12-05-guardian-campos-del-estado` en borrador y sin aprobar)

Tras la segunda especificación, el estado lleva `spec_del_ciclo` y `ciclo_desde`, y un agente podía escribirlos o quitarlos. El guardián ahora los protege, y a `avances_forzados`, igual que a `spec_aprobado` y `pipeline_step`. `plan_aprobado` y `product_design_aprobado` se protegen frente a la edición directa; los programas en línea de `/sdd.planificar` y `/sdd.diseñar confirmar`, `fragua step` y `fragua aprobar` siguen funcionando. Lo que queda sin cubrir está en `docs/PROBLEMAS-CONOCIDOS.md` (GU-7) y en `docs/hooks.md`.

### Cuarta ronda del guardián (2026-12-05; spec `2026-12-05-guardian-cuarta-ronda` en borrador y sin aprobar)

Corrige lo que una revisión independiente halló en la tercera ronda. Lo que queda sin cubrir está en `docs/PROBLEMAS-CONOCIDOS.md` (GU-1, GU-4 y GU-6) y en `docs/hooks.md`.

- **Corregido:** borrar lo que entrega un grupo de órdenes y añadir a la fuerza «todo» nombrado con comodines, variables o rutas especiales habían dejado de detenerse.
- **Corregido:** una copia a otro equipo que excluye un archivo de secretos o indica la clave de conexión se detenía.
- Se cierran variantes de las formas de la tercera ronda al entregar texto a una terminal, leer o enviar un archivo de secretos, quitar el apagado de las integraciones y recibir una orden como texto con `npx` o `npm exec`.
- **Cambio de comportamiento:** borrar desde PowerShell lo que entrega un grupo entre paréntesis se detiene también cuando es un solo recorrido, como antes de la tercera ronda.
### El panel, el nombre y quien no programa (2026-12-05; spec `2026-12-05-panel-marca-y-guiado` en borrador y sin aprobar)

Correcciones de una revisión de producto hecha por un agente.

- **El panel enseña el ciclo:** `fragua ui` muestra las tareas de la sesión actual y en qué quedó cada una. La verificación dice que las pruebas pasaron solo si todas terminaron en verde; deja de afirmar que la aplicación funciona como se pidió y que los fallos se corrigen solos. No se ha visto en un navegador.
- **Nombre:** el panel, los mensajes del guardián, el aviso de presupuesto de sesión y el `AGENTS.md` generado dicen Fragua. Quedan textos con el nombre anterior (documentos exportados, resúmenes de integraciones, memorias de agentes).
- **Cambio de comportamiento:** en `fragua init --guided`, contestar que no se programa marca la forma guiada.
- **Cambio de comportamiento:** la instalación y la ayuda proponen `/sdd.especificar` como primera orden, la misma que la portada y `doctor`.
- El `AGENTS.md` de la plantilla dice que `/sdd.constitucion` viene con el perfil completo y que la constitución se puede escribir a mano; la guía corta usa `fragua.cmd` en su bloque de PowerShell y dice cómo obtener la versión instalada; queda una sola plantilla de fallos.

### Tercera ronda del guardián (2026-12-05; spec `2026-12-05-guardian-tercera-ronda` en borrador y sin aprobar)

Lo que queda sin cubrir está en `docs/PROBLEMAS-CONOCIDOS.md` (GU-1, GU-4, GU-5, GU-6 y C-18) y en `docs/hooks.md`.

- En PowerShell se juzgan las órdenes en la cabecera de un recorrido, las lanzadas como error y las que `Start-Process` recibe sin nombrar sus argumentos; también la orden que `npx` o `npm exec` reciben como texto.
- Se detiene forzar un paso cuando el ejecutor nombra el paquete aparte.
- Se cierran otras formas de entregar texto literal a una terminal, de leer o enviar un archivo de secretos y de poner o quitar las variables de las integraciones.
- **Cambio de comportamiento:** una sección de revisión escrita bajo `motor:`, o dentro de otra sección con un modo de revisión, detiene la orden y dice dónde escribirla; antes la revisión quedaba desactivada sin aviso.
- Vuelve a permitirse añadir a la fuerza una carpeta concreta al control de versiones.

### Linux medido y un primer trabajo de macOS (2026-12-05; spec `2026-12-05-linux-en-verde` en borrador y sin aprobar)

- `npm run probar:linux` ejecuta las pruebas con el usuario sin privilegios de la imagen, como la integración continua; con `--con-docker-real` siguen corriendo como administrador del contenedor.
- La integración continua gana el trabajo `test-macos`, que no bloquea. **No se ha ejecutado**: macOS sigue sin probar.
- La suite completa se midió en un contenedor Linux: no apareció ningún fallo propio de Linux (cifras en `docs/PRUEBAS-EN-LINUX.md`). Se pusieron al día tres pruebas que fallaban en cualquier sistema.
- El cierre de procesos al probar en tu equipo se comprobó en Linux y ganó dos pruebas. Límite medido: un proceso que se puso en otro grupo y perdió a su padre sigue vivo, y matar `fragua` de golpe no cierra nada.

### Segunda ronda del guardián (2026-12-05; spec `2026-12-05-guardian-segunda-ronda` en borrador y sin aprobar)

El guardián sigue siendo una red de seguridad que lee texto. Lo que queda sin cubrir está en `docs/PROBLEMAS-CONOCIDOS.md` (GU-1, GU-4, GU-5 y C-18) y en `docs/hooks.md`. Los proyectos instalados reciben las reglas con `fragua update`.

- En PowerShell, las órdenes que van detrás de una asignación o dentro de un bloque se juzgan como las demás; también las listas de rutas entre comillas, el borrado desde un recorrido amplio, la importación de datos desde secretos y el formateo o vaciado de discos.
- Se cierran otras formas de enviar un secreto como cuerpo de una petición, de entregar una orden a otra terminal, de leer un secreto, de escribir sobre lo protegido y de borrar o mover lo que no se debe.
- **Cambio de comportamiento:** desde la herramienta de un agente se detienen `git checkout .` y `git restore .` del proyecto entero, y añadir a la fuerza todo al control de versiones.
- **Cambio de comportamiento:** desde la herramienta de un agente no se aprueban publicaciones externas, no se enciende ni se quita el interruptor, no se conceden permisos con variables puestas en la orden y no se cambia la sección `integraciones:`.
- **Cambio de comportamiento:** desde la herramienta de un agente no se ejecuta `step`, `reset`, `run` ni `resume` con `--force`; forzar lo pide la persona en su terminal. Las órdenes de Fragua no cambian, y la integración continua y la demostración tampoco. Sustituye, donde el guardián actúa, lo que la entrada siguiente declara sobre forzar.
- En los adaptadores de otras herramientas, un evento con varias rutas distintas se juzga con todas.
- Dejan de detenerse órdenes normales: buscar un texto parecido a un nombre de secreto, copiar plantillas de ejemplo, leer lo que lista una búsqueda por una extensión inofensiva y limpiar carpetas que se regeneran.

### Segunda ronda sobre la configuración y lo forzado (2026-12-05; spec `2026-12-05-segunda-ronda-configuracion-y-forzados` en borrador y sin aprobar)

- **Cambio de comportamiento:** la sección `revision:` escrita con otra mayúscula, con tilde, en plural, como `revision.modo:` o dentro de otra sección detiene la orden y dice qué escribir; antes la revisión quedaba desactivada sin aviso. Lo mismo con los nombres casi iguales (tilde, guiones, o singular y plural cuando abren un bloque) de `sandbox`, `modo`, `protecciones`, `puertas` y `presupuesto`.
- **Cambio de comportamiento:** con `sandbox.requerido: true`, `fragua run` y `fragua resume` no usan el modo clásico: salen con 7 sin ejecutar nada, también con `--force`, y no lo proponen como salida.
- **Cambio de comportamiento:** `fragua reset --force` que cambia de etapa queda como paso forzado firmado y a la vista en `status`, admite `--motivo` y ya no borra lo forzado antes.
- El filtro de las pruebas en tu equipo quita además frases de paso, `*_PASS`, más direcciones y cadenas de conexión de bases de datos, `KUBECONFIG`, `NETRC`, `PGPASSFILE` y `GIT_ASKPASS`. Sigue siendo incompleto.
- Declarado: forzar un paso, reiniciar y ejecutar con `--force` no exigen una persona; los puede pedir un agente.
- La documentación de la API local describe el panel como es: no abre CORS y rechaza orígenes ajenos.
### El recorrido de quien llega nuevo (2026-12-05; spec `2026-12-05-recorrido-de-usuario-nuevo` en borrador y sin aprobar)

- Las guías de entrada avisan, antes de las órdenes, de que PowerShell puede negarse a ejecutar `npm` y `fragua` en Windows, y dan `npm.cmd`, `fragua.cmd` o el Símbolo del sistema.
- Las órdenes con `--motivo` que los mensajes proponen copiar traen un motivo que cumple el mínimo.
- `fragua init --template` deja la especificación de la plantilla registrada, en borrador y sin aprobar, y el cierre dice qué hacer; si el proyecto ya tenía estado, no lo toca y lo dice. Las tres plantillas declaran `pruebas_en: equipo`, o `docker` si el modo exige contenedor.
- `fragua config set` crea dentro de su sección las claves conocidas que faltaban, no crea las desconocidas, no escribe credenciales y conserva el comentario de la línea; `config get` muestra el valor sin comillas ni comentario. Si la configuración no se puede leer, `fragua run` y `fragua resume` dicen dónde, en vez de «no hay proveedor».
- **Cambio de comportamiento:** `fragua init` sale con 7, sin escribir nada, ante una opción o un argumento que no conoce.
- Instalar con `--preset startup` o `enterprise` dice al terminar qué requisitos quedan sin cumplir, y las guías lo advierten.
- **Cambio de comportamiento:** `fragua doctor` avisa de la falta de proveedor de modelos, pero solo la cuenta como problema con `--estricto` o si el motor ya ejecutó tareas.
- `fragua status` no presenta carpetas vacías como artefactos. La guía de primeros pasos distingue los códigos 12 y 6; la portada dice qué hace falta para reproducir el ciclo sin modelo.
- `package-lock.json` lleva el nombre actual del paquete; este registro tiene un solo bloque para la versión sin publicar; corregidos los enlaces rotos de `docs/archivo/FABRICA.md`.

### La protección no se baja sin una persona (2026-12-05; spec en borrador y sin aprobar)

Spec `2026-12-05-proteccion-que-no-se-baja`, ADR-66 en propuesta. Lo que queda sin cubrir está en `docs/GARANTIAS-Y-LIMITES.md`.

- **Cambio de comportamiento:** un agente ya no cambia las secciones `sandbox:` y `modo:` de `.sdd/sdd.config.yaml` ni toca la carpeta de estado de tu usuario; el resto de la configuración se sigue editando. Las órdenes de `sdd.configurar` y `sdd.constitucion` se ajustan.
- **Cambio incompatible:** al aprobar la especificación se firma también la huella de la configuración que lee el motor (incluida `revision:`), de la orden y los guiones de prueba y de las tareas, y se enseña un resumen. Con `pruebas_en: equipo`, si algo de eso cambia no se ejecuta nada y se dice qué. Hay que aprobar de nuevo cuando ya existen las tareas; las de un archivo aparte, con `fragua aprobar spec --tasks <archivo>`.
- **Cambio incompatible:** las aprobaciones ya registradas siguen valiendo para el flujo, pero no para ejecutar en el equipo: hay que volver a aprobar. El registro pasa a la versión 2; una versión anterior de Fragua dará esas líneas por no válidas.
- La API HTTP local responde 403 a las tareas que llegan en la petición cuando las pruebas correrían en tu equipo o no se puede saber dónde.
- `fragua verificar --comprobar-evidencia` dice cuándo no comprobó ningún informe; `--exigir-informes` lo convierte en fallo.

### La copia pública se prueba tal como se recibe, y avisos que faltaban (2026-12-05; spec `2026-12-05-copia-publica-probada-y-avisos-completos` en borrador y sin aprobar)

- La copia pública fallaba su propia suite: una comprobación de `package.json` exigía carpetas de informes que la copia ya no lleva. Ahora se omite allí diciendo por qué, y solo en una copia marcada.
- `npm run probar:copia` genera la copia, la extrae como la recibiría quien la descarga y ejecuta dentro la suite completa (o la orden que le pases tras `--`); no envía nada ni deja restos. La secuencia de publicación lo pide antes de enviar la copia, y la suite ejecuta las comprobaciones que miran qué archivos hay dentro de una copia de lo confirmado.
- Con `revision.modo: exigir`, `fragua run` y `fragua resume` ya no corren en modo clásico (que no revisa): salen con 7 sin ejecutar nada. Con `informar` corren y avisan de que no se revisa.
- `fragua init` con Claude Code anterior a 2.1.139 dice que el guardián no protege. Un `FRAGUA_OTEL` con un valor que no se reconoce lo dice al terminar la orden, y la exportación sigue apagada.

### Publicación con procedencia y comprobaciones (2026-12-05; spec en borrador y sin aprobar; ADR-68 en propuesta)

- Nuevo flujo `publicar.yml`, solo manual y sobre la etiqueta de la versión: comprueba, prueba, empaqueta con sumas y lista de componentes, y publica con procedencia desde un entorno protegido, sin token guardado. **No se ha ejecutado**; la primera publicación la hace el dueño desde su equipo, sin procedencia.
- Análisis de código (CodeQL) y revisión de dependencias en solicitudes de cambio; las copias del repositorio en los flujos ya no guardan la credencial.
- `npm run typecheck:estricto`: los errores de tipado estricto de `core/` no pueden subir respecto de la línea base versionada; la integración continua lo comprueba.
- El paquete declara dónde reportar fallos y se publica como `beta` pública. La primera publicación marcará además `latest`.
- La lista de publicación se corrige y da la secuencia del dueño.
- Los informes y análisis internos quedan fuera de la próxima copia pública; se quitan rutas de carpetas personales de artefactos y pruebas.
### Servidor MCP por HTTP conforme a la revisión 2026-07-28 del protocolo (2026-12-05; spec en borrador y sin aprobar)

- En la revisión sin estado, las cabeceras obligatorias se contrastan con el cuerpo y los rechazos usan el código y el estado HTTP que pide la especificación; un método inexistente es `404`.
- `subscriptions/listen` responde con un flujo de eventos que queda abierto, con un máximo de 64 por servidor.
- Si el cliente se desconecta, la petición se cancela y `verificar` detiene su trabajo. Con las revisiones con saludo no cambia.
- **Cambio de comportamiento:** un cliente de la revisión sin estado que no envíe `MCP-Protocol-Version`, `Mcp-Method` y, al llamar a una herramienta, `Mcp-Name` recibe `400`.
- Lo que se cubre y lo que no está en `docs/servidor-mcp.md`. Sigue sin TLS propio ni OAuth.
### De la idea a las tareas siguiendo las órdenes (2026-12-04; spec `2026-12-04-recorrido-por-comandos-sin-atascos` en borrador y sin aprobar)

- `fragua step tasks` busca el `plan.md` de la especificación activa y lo anota; antes pedía un dato del estado que ninguna orden registraba. **Cambio de comportamiento:** sin plan escrito no avanza, aunque el estado declare uno.
- `sdd.planificar` pasa la etapa a `plan` con `fragua step plan` y `sdd.tareas` a `tasks` con `fragua step tasks`; ninguna orden manda ya escribir la etapa a mano.
- `forge`, `sdd.especificar`, `sdd.planificar` y `sdd.construir` dicen que la especificación la aprueba la persona con `fragua aprobar spec`.
- **Cambio de comportamiento:** `sdd.diseñar` deja el diseño pendiente; se anota como aprobado solo con `/sdd.diseñar confirmar`, que pide la persona. Es una confirmación en la conversación, sin firma.
- `sdd.interpretar confirmar` anota la idea aunque el proyecto no tuviera estado, y `sdd.especificar` fusiona sus campos en el estado en vez de reescribirlo.

### Empezar otra especificación después de la primera (2026-12-05; spec `2026-12-04-segunda-especificacion` en borrador y sin aprobar; ADR-79 en propuesta)

- Desde `plan`, `tasks`, `code` o `done`, con otra especificación activa, `fragua step plan` vuelve a planificar con las mismas condiciones que la primera vez (su aprobación firmada y vigente). Antes respondía «transición inválida» y proponía forzar lo que no se podía forzar, y tras `fragua reset` solo se volvía por descubrimiento, IR y diseño.
- **Cambio de comportamiento:** la etapa pertenece a una especificación (`spec_del_ciclo`). Mientras la activa sea otra, `fragua step` a cualquier otro paso, `fragua run` y `fragua resume` se niegan y dicen cómo empezar la nueva; `status` y `validate` lo muestran. Con la misma especificación, volver a planificar solo con `--force --motivo`.
- **Cambio de comportamiento:** al empezar el ciclo nuevo se retiran `plan_activo`, `plan_aprobado` y `tareas_generadas`, y no cuentan la evidencia anterior, lo que el motor anotó ni las tareas cerradas con la anterior (los identificadores se repiten entre especificaciones: `T001` de la primera ya no da por hecha la de la segunda). Con `ciclo_desde` anotado y una lista de tareas propia, esa es la que se ejecuta; las tareas de la lista común que la propia no trae solo impiden cerrar si nada las cerró.
- **Cambio de comportamiento:** `fragua reset` sigue dejando la etapa en `idea`, pero ahora quita `fase_actual` y `spec_del_ciclo` y, si se había planificado, retira el plan y abre un ciclo nuevo; lo que anota después `/sdd.especificar` (o `/sdd.descubrir`) vuelve a contar y la etapa pasa a `spec` (o `discovery`) sin pasar por la IR y el diseño. `/sdd.especificar` también retira `spec_activa` y `spec_draft_path`, que ganaban sobre la especificación nueva.
- Un rechazo de `fragua step` solo propone `--force` cuando lo que lo detuvo es una condición; con `fragua status` en `done` dice cómo empezar otra especificación.
- Límites: `spec_del_ciclo` y `ciclo_desde` los puede quitar quien escriba `.sdd/estado.json` y el guardián no los protege; la lista común `.sdd/estado-tareas.json` no distingue especificaciones; el proyecto tiene una sola etapa.

### Pasos con evidencia y pruebas en el equipo (2026-12-04; spec en borrador y sin aprobar)

- **Cambio de comportamiento:** `fragua step code` exige una prueba en rojo registrada y `fragua step done` exige las tareas cerradas y una verificación en verde del contenido actual. La dejan `fragua verificar --registrar` y el ciclo de `fragua run`; sin evidencia solo queda `--force --motivo`, que ahora además se anota en el estado y `status` lo muestra.
- `fragua validate` informa de la evidencia que falta, y una etapa `code` o `done` que solo anotó una orden del asistente se confirma con la misma evidencia.
- Probando en el equipo, las pruebas encuentran las dependencias de subcarpetas y el entorno propio del proyecto (`.venv`, `venv`), y en Windows los programas con puntos en el nombre.
- Al interrumpir o terminar `fragua` mientras corren las pruebas en el equipo, se cierran sus procesos; una prueba cortada no cuenta como fallo ni como éxito.
### Instalación que bloquea de verdad y primer uso (2026-12-04; spec en borrador y sin aprobar; ADR-67 en propuesta)

- **Cambio de comportamiento:** `fragua init` registra el guardián de Claude Code sin intérprete de órdenes (`command` + `args`, `onFailure: "block"`). La orden anterior solo la entendía un intérprete de tipo Unix: con Windows PowerShell no llegaba a ejecutar el guardián.
- Un guardián ausente o dañado bloquea desde lo registrado. Que bloquee también cuando falta `node` o vence su tiempo exige Claude Code 2.1.295 o posterior según su documentación; antes de la 2.1.139 el registro nuevo no sirve. Sin probar en una sesión real.
- `fragua init` y `fragua update` pasan a la forma nueva solo lo que escribió Fragua, guardando antes `settings.json.copia-previa`; sin copia no se cambia nada. Quien ya tenía una instalación debe ejecutar `fragua update`.
- `fragua init` rechaza con código 7, antes de escribir nada, un `--preset` o `--template` que no existe o que llega sin valor.
- `fragua status`, `fragua state` y `fragua validate` ya no crean archivos ni carpetas.
- `fragua doctor`: dice si el guardián registrado es el anterior y qué versión de Claude Code hace falta; la falta de Docker solo cuenta cuando algo pide pruebas aisladas; donde el modo exige aislamiento ya no ofrece probar en el equipo; sin proveedor elegido no muestra tablas de modelos; y desaparecen líneas que se contradecían o hablaban de la propia suite.
- Ya no se avisa de que se ignora un valor de `motor` que el proyecto no escribió.
- `fragua init --ui` ya no copia nada (el panel viene con el paquete: `fragua ui`), el diagnóstico deja de anunciar la copia antigua y la página del panel ya no pide una hoja de estilos que el paquete no lleva.
### Guía de uso con Scrum y Kanban (2026-12-05; spec en borrador y sin aprobar)

- `docs/guia-scrum-kanban.md` dice dónde encaja Fragua en esos procesos y qué no hace (no tiene tablero, sprints, estimaciones ni límites de trabajo en curso). No se ha probado con un equipo real.

### Trazas OpenTelemetry (2026-12-05; spec en borrador y sin aprobar, ADR-76 en propuesta)

- Con `FRAGUA_OTEL=1` en tu entorno, `fragua run` y `fragua resume` envían al terminar una traza OTLP/HTTP (JSON) a tu colector. **Apagado de serie**, sin dependencias nuevas.
- Salen pasos, tiempos, códigos, modelos y consumo; no salen prompts, código, rutas, errores ni hallazgos. Los atributos `gen_ai.*` siguen unas convenciones todavía en desarrollo.
- En las pruebas que el ciclo corre en tu equipo ya no entran las variables de cabeceras del colector.
- Probado con un receptor local, no con un colector real.

### Métricas DORA solo con datos anotados (2026-12-05; spec en borrador y sin aprobar, ADR-75 en propuesta)

- `fragua dora registrar | fallo | recuperado` anota despliegues en `.sdd/despliegues.jsonl`, y `fragua dora [--json]` calcula las cinco métricas con ellos y con las fechas de confirmación de git.
- Una métrica sin dato dice «no medido» y por qué; nunca cero ni una estimación. Los datos son declarados: Fragua no comprueba que los despliegues ocurrieran.

### Revisión y seguridad como paso del ciclo (2026-12-05; spec en borrador y sin aprobar, ADR-74 en propuesta)

- Con una sección `revision:` en `sdd.config.yaml` (`modo: informar | exigir`), tras el pase de las pruebas los agentes `revisor` y `seguridad` leen el cambio de la tarea. **Desactivado de serie:** sin la sección, `fragua run` hace las mismas llamadas que antes.
- La revisión es consultiva: lo que digan los hallazgos no cambia el resultado. Con `exigir`, una revisión que no se completa pausa la tarea (motivo nuevo `revision_incompleta`).
- La respuesta se valida contra un esquema, el cambio se envía redactado y sin herramientas, y hay un tope de gasto por tarea (`revision.tope_usd`) además del de la sesión.
- **Contrato.** `estado-ciclo` pasa a 1.3 (motivo `revision_incompleta`, campo opcional `revisionAutomatica`).
- No probado con un modelo real.

### Una especificación con aclaraciones pendientes no se aprueba (2026-12-05; spec en borrador y sin aprobar)

- **Cambio de comportamiento:** `fragua aprobar spec` (y `aprobar delegacion` sobre un `spec.md`) se detiene si quedan marcas `[NECESITA_ACLARACION]` y lista cada una con su línea (spec `2026-12-05-aclaraciones-pendientes-no-se-aprueban`).
- Una marca citada como ejemplo en código no cuenta. `comportamiento.marcador_clarificacion` añade una marca propia. Las aprobaciones ya registradas no cambian.
### Integraciones de la beta 3: GitLab, Jira e historias como incidencias (2026-12-05; spec en borrador y sin aprobar)

- Veredicto de Fragua en solicitudes de fusión de GitLab: plantilla incluible `templates/veredicto-fragua.yml` ([verificar-en-ci.md](docs/verificar-en-ci.md)). Necesita un ejecutor con privilegios. **No se ha ejecutado en GitLab.**
- Jira admite tokens limitados por permisos con `integraciones.jira_token_tipo: con_ambitos`; sin la clave, nada cambia. **No se ha probado contra una cuenta real.**
- `fragua integraciones historias <especificacion>`: compara las historias con las incidencias de GitHub (solo lee) y, con `--preparar` y `aprobar --huella`, crea las que faltan sin duplicar. No actualiza ni cierra ninguna. **No se ha probado contra una cuenta real.** ADR-72 y ADR-73, propuestos.
- El adaptador de GitLab se repartió en funciones sin cambiar su comportamiento.
### Herramientas de código al día (2026-12-05; spec en borrador y sin aprobar)

Todo sale de documentación y código publicados, leídos el 2026-12-05; **nada se probó con las herramientas instaladas** (fuentes en `docs/COMPATIBILIDAD.md`).

- La extensión del guardián para opencode sigue la interfaz de la versión 2 y la de la 1.18.29 o posterior, falla cerrado y evalúa parches y búsquedas. **Si ya la tenías instalada, ejecuta `fragua update`:** con la forma anterior, la versión vigente de opencode no tiene guardián. `fragua doctor` lo avisa.
- Con `--con-mcp`, Fragua escribe el servidor de herramientas en la forma que documentan opencode, GitHub Copilot, Cursor y Devin; para Zed y Goose muestra el fragmento. En Devin solo se escribe el transporte local.
- **Cambio de comportamiento:** el guardián protege `.cursor/mcp.json`, `.devin/mcp_config.json`, `.devin/mcp_config.local.json` y `.opencode/plugin/`. `.mcp.json` y `opencode.json` siguen editables.
- Perfiles corregidos: Devin invoca las skills con `/<nombre>`; Copilot, Cursor, Devin y opencode leen además `.agents/skills`, que se comparte cuando ya se instala para otra herramienta.
- Los agentes de solo lectura de opencode quedan restringidos también en la versión 1.
- La instalación avisa cuando una herramienta leerá skills repetidas, cuando Zed no leerá `AGENTS.md` o no tendrá guardián, y cuando Devin carga además los hooks de Claude Code.

### Panel de observación (2026-12-04; spec en borrador y sin aprobar)

- `fragua ui` ya no se detiene por una dirección mal formada ni por un archivo del proyecto con contenido inesperado.
- En Windows el panel vuelve a entregar sus propios archivos, y la vista del flujo vuelve a dibujarse.
- Lo que las vistas leen del proyecto se muestra como texto, y las respuestas llevan una política de carga que solo permite los programas del propio panel.
- **Cambio de comportamiento:** `fragua ui` abre siempre el panel del paquete instalado; la copia de `.forge-ui/` dentro del proyecto ya no se ejecuta.
- El panel sigue sin autenticación.
### El guardián juzga lo que la terminal va a ejecutar (2026-12-04; spec en borrador y sin aprobar)

Spec `2026-12-04-guardian-escapes-y-otras-ordenes`. Sigue siendo una red de seguridad, no una barrera; lo que no se puede leer en el texto está en `docs/PROBLEMAS-CONOCIDOS.md` (GU-1 a GU-4).

- La orden se juzga tal como está escrita y sin los escapes de la terminal que la va a ejecutar; las rutas de Windows se siguen leyendo como rutas.
- El borrado en bloque se detiene también cuando el destino se nombra con variables o con rutas de entornos Unix en Windows, cuando es el proyecto entero, con copia en espejo y con las llamadas de .NET que borran carpetas con contenido.
- Una orden que ejecuta otra se juzga como la orden que ejecuta; una entregada codificada se detiene.
- **Cambio de comportamiento:** un agente ya no fija variables de entorno de forma permanente, no cambia la configuración global o del sistema de git y no escribe en los archivos que arrancan la sesión de la persona.
- **Cambio de comportamiento:** las herramientas externas (`mcp__*`) que reciben una orden o rutas se juzgan con las mismas reglas, y no se escribe entera una declaración de servidores con una orden vetada.
### La configuración del proyecto ya no se ignora por su forma (2026-12-04; spec en borrador y sin aprobar)

Spec `2026-12-04-configuracion-que-no-se-ignora`. Lo que se escribe en `.sdd/sdd.config.yaml` para protegerte se cumple, o la orden se detiene y dice qué línea corregir.

- Los finales de línea de cualquier sistema, la marca de orden de bytes, el UTF-16 con marca y las comillas en el nombre de una sección ya no cambian lo que se lee.
- **Cambio incompatible:** detienen la orden las formas que antes dejaban sin leer una sección o una clave: entre llaves, con referencias o fusiones, con otras mayúsculas, repetida, sangrada, o partida por una línea metida en medio. En `motor`, `sandbox` y `presupuesto`, también una clave que no existe, repetida o sin valor, y un valor que no se entiende (un número como `0,10`, o `presupuesto.degradar_a`).
- **Cambio incompatible:** un archivo que existe y no se puede leer, o llamado `sdd.config.yml` o `sdd.config.yaml.txt`, ya no equivale a no tener configuración.
- La lista de rutas protegidas se lee entera o no se sigue: se corrige que una línea en blanco o un patrón sin comillas con corchetes perdieran parte de ella, y publicar, aprobar y medir archivos por MCP ya no continúan sin la lista.
- `fragua config validate` lee el archivo como lo hace la ejecución.
- Corregido que `modo.datos` escrito como dos textos sueltos perdiera el segundo.
- Sin cambios, y dicho en `verificacion.md`: algunas variables con apariencia de dato sensible siguen llegando a las pruebas que corren en tu equipo.

### Correcciones de la revisión previa a publicar (2026-12-04)

- Probar en el equipo exige que la **última** aprobación sea la del contenido actual y que sea la de la especificación activa, no la de un borrador.
- El filtro de variables con credenciales cubre más nombres y las URL con clave; sigue siendo incompleto y se dice.
- Las páginas de entrada ya no prometen un contenedor que no es lo normal.

### Documentación experimental atada a simulaciones (2026-12-03; spec en borrador y sin aprobar)

- Nueva página `docs/QUE-ES-FRAGUA.md`: la idea, lo que hace y lo que no, con simulaciones que corren en la suite (`tests/simulaciones.test.js`).
- Los documentos de entrada y la descripción del paquete dicen que Fragua es experimental.
- Corregido lo que aún daba Docker por obligatorio; `fragua help` nombra `fragua aprobar spec`; `docs/ESTADO-ACTUAL.md` puesto al día.

### Docker es opcional (2026-12-03; spec en borrador y sin aprobar)

- La cabecera de la especificación admite `pruebas_en: equipo | docker`. Las especificaciones nuevas proponen `equipo`, la orden de especificar lo pregunta y `fragua aprobar spec` lo muestra antes de confirmar (spec `2026-12-06-docker-opcional-elegido-en-la-spec`, ADR-65 en propuesta; constitución 1.3.0).
- Con `equipo` y la especificación aprobada, el mismo ciclo corre las pruebas en tu equipo, **sin aislamiento**, sin variables con credenciales. Nunca se presenta como aislado.
- Las especificaciones sin el campo siguen exigiendo Docker. `sandbox.requerido: true` y los modos de riesgo que exigen contenedor mandan sobre la elección.

### Copia pública, paquete y documentos de entrada (2026-12-03; spec en borrador y sin aprobar)

- La copia que se publica pasa sus propias pruebas: `scripts/copia-publica.mjs` y `docs/no-publicables.txt`; los informes internos no se publican (spec `2026-12-06-publicar-sin-enlaces-rotos`).
- El paquete ya no lleva enlaces a archivos que no van dentro (eran 72); incluye los documentos de comunidad y deja de llevar `docs/analisis/` y `AGENTS.md`.
- Documentos de entrada sin insignia de integración continua ni cifras de tiempo y coste sin medir; la beta es cerrada, por invitación, para personas técnicas, sin modelos medidos y con los destinos congelados.
- Declaradas dos vulnerabilidades moderadas de una dependencia del cliente opcional del proveedor (`docs/PROBLEMAS-CONOCIDOS.md`, PL-6).

### Contrato de salida y suite (2026-12-03; specs en borrador y sin aprobar)

- **Cambio incompatible:** si falta el paquete opcional del proveedor, `run` y `resume` salen con **15**; el 12 vuelve a ser solo «ningún proveedor configurado» (spec `2026-12-06-codigo-propio-sin-el-paquete-del-proveedor`). Sustituye a lo que dicen sobre el 12 las entradas anteriores de esta sección.
- **Cambio incompatible:** `verificar --informe-entrega` solo sale con 0 si lo registrado permite entregar; 4 si es un fallo del entorno; 1 en el resto. El informe se genera y se guarda igual (spec `2026-12-06-informe-de-entrega-no-sale-bien-sin-aprobacion`).
- **Cambio incompatible:** `resume --decision` cuando no hay nada que decidir sale con 1 y lo dice (spec `2026-12-06-decision-sin-nada-que-decidir`).
- La suite completa con Docker real se ejecuta en dos fases (los archivos que usan Docker, de uno en uno), calcula la concurrencia también por memoria libre, comprueba que Docker contesta, cuenta contenedores propios que queden y pone un tope por archivo para que un proceso colgado no la detenga sin límite.

### Primer uso del producto (2026-12-03; specs en borrador y sin aprobar)

- `comprobar-sitio` ya no cuenta como parte del sitio lo que instala Fragua; el informe declara lo excluido, sigue buscando secretos ahí y revisa entera una carpeta que la página use (spec `2026-12-06-sitio-sin-archivos-de-la-herramienta`).
- `doctor`: un solo aviso de proveedor, sin el falso «CLAUDE.md local: no encontrado»; los requisitos del modo siguiente salen con el modo declarado o con `--siguiente-modo` (spec `2026-12-06-diagnostico-sin-contradicciones`).
- `init` propone una sola puerta; `init --guided` dice dónde paró; sin color fuera de una terminal ni con `NO_COLOR` (spec `2026-12-06-primeros-pasos-sin-tropiezos`).
- La demostración sin modelo se enlaza desde las portadas y las guías de entrada.

### Decisiones del dueño aplicadas (2026-12-03; spec en borrador y sin aprobar)

- **Cambio incompatible:** el paquete instala una sola orden de terminal, `fragua`. Se retiran `forge` y `sdd-es`; quien las use en guiones debe cambiarlas (spec `2026-12-06-solo-la-orden-fragua`, ADR-64 propuesta). La instrucción `/forge` dentro de la herramienta de código no cambia.
- El titular de la licencia MIT queda igual en todos los archivos: Carlos Danilo Angarita.

### Segunda auditoría: seguridad y aislamiento (2026-12-05; specs en borrador y sin aprobar)

- Guardián (G66): se detienen los lectores cuyo argumento lo pone una sustitución; `find -exec` y `xargs` hacia secretos o hacia `.git` y `.claude`; la raíz empaquetada hacia la red; `/proc/*/environ`; el volcado del entorno desde código y la expansión indirecta; y `git add` de un secreto. Los límites que quedan están declarados.
- Aislamiento: una copia de trabajo que el contenedor no puede leer (rutas profundas con Docker Desktop) se informa como fallo de infraestructura, no como «las pruebas no pasan».

### Hallazgos de las auditorías de entrega y cumplimiento (2026-12-05; specs nuevas en borrador y sin aprobar)

- **Cambia el comportamiento:** `fragua verificar` en un proyecto sin lenguaje reconocido sale con **5** y veredicto `no_verificable`; antes salía con **1** y veredicto `falla`. Quien comprobara exactamente el 1, o el texto `falla`, tiene que contar también el 5 (spec `2026-12-04-verificar-sin-lenguaje`, C-09; por ratificar).
- **Cambia el comportamiento:** `fragua init --template` ya no sustituye la configuración por la de la plantilla: la aplica encima de la del perfil, o de la que el proyecto ya tuviera. Antes, el resultado no pasaba `config validate` ni `doctor --estricto`. Las plantillas piden niveles (`alto`, `medio`, `economico`) en vez de modelos de un proveedor, y los agentes que activan ahora se instalan (spec `2026-12-05-plantillas-de-inicio-validas`).
- `fragua update` y `fragua doctor` listan los restos retirados que siguen instalados. Solo informan: no borran ni cambian nada, ni cuentan como problema (spec `2026-12-05-aviso-de-restos-retirados`).
- La demostración dice al terminar con qué estado de usuario se comprueba la evidencia que deja (spec `2026-12-05-demostracion-evidencia-comprobable`).
- `fragua state` en un proyecto recién iniciado ya no manda ejecutar `fragua init` (spec `2026-12-05-estado-recien-iniciado`).
- Documentos: cifras reales de órdenes y skills en la guía de 15 minutos y en el sitio en inglés; el sitio ya no cuenta el cliente opcional como dependencia obligatoria ni ofrece Figma en la tabla de integraciones; el glosario deja de nombrar dos módulos retirados; la referencia de la CLI corrige `resume --decision` e incluye `aprobar modo`; la traducción de la guía rápida viaja en el paquete.

### Ronda de cierre (2026-12-05; specs `2026-12-05-*`, todas en borrador y sin aprobar)

- Informe de entrega en lenguaje llano: `fragua verificar --informe-entrega [--guardar]` resume la última verificación registrada (resultado, qué se comprobó, qué no y nivel de garantía) a partir de la cadena de evidencia, sin modelo ni red. Solo en español; su código de salida indica que se generó, no que la entrega pasara (brecha C-08, parcial).
- Corregido: los bloques de comprobación de `/sdd.crear-app` y de creación del paquete de `/sdd.exportar` ya no los detiene el guardián. No cambió ninguna regla. Exportar recibe ahora la decisión de incluir las piezas de construcción con `FRAGUA_EXPORTAR_CONSTRUCCION=1`.
- Pruebas en Linux desde Windows: `scripts/probar-en-linux.mjs` ya no desempaqueta la copia con el `tar` del equipo; la monta como archivo de solo lectura y la desempaqueta en el contenedor, con finales de línea de Unix; un desempaquetado fallido sale con 70. La vía WSL, sin probar.
- `/sdd.implementar`: la fila del código 12 cubre también el paquete opcional del proveedor sin instalar.
- Especificaciones retrospectivas de cuatro correcciones sin especificación propia: preparación de la imagen de Go, raíz por marcas del guardián, código 12 sin el paquete opcional y comentarios en la sección `llm:`.

### Limpieza del repositorio (2026-12-04; spec `2026-12-04-limpieza-del-repositorio`, en borrador y sin aprobar)

Todo lo retirado sigue en la historia del repositorio, en `1d63417` y anteriores.

#### Retirado

- **Orden `/sdd.optimizar-memoria`** (alias de `/sdd.comprimir aplicar`) y **skill `compresion-tokens`** (declarada obsoleta desde la 4.1.0). Quedan 38 órdenes y 30 skills. `fragua update` no borra las copias ya instaladas.
- Código que nada ejecutaba: `core/quality-gate.js`, `core/checkpoint.js`, `core/complexity-reader.js`, `utils/ast-compressor.js`, `utils/delta-encoding.js` (con sus dos pruebas, que solo los lanzaban) y `scripts/test-bus.mjs`.
- Restos: el servidor experimental `mcp-figma/` (no se publicaba), `bin/comprimir.sh`, las plantillas `dependencias-mapa.md`, `estructura-mapa.md` e `index-especificaciones.md`, y `plantillas/.claudeignore` (copia de la que se instala).
- Documentos: 21 de `docs/archivo/`, 28 copias de trabajo del plan maestro, tres informes sin dependientes y `docs/FORGE-DOCUMENTACION.html`.

#### Conservado a propósito

- Los documentos que una especificación aprobada, una decisión de arquitectura o la constitución citan, y la auditoría que las evaluaciones declaran como origen.

### Cierre de brechas del plan maestro (2026-12-04; specs `2026-12-04-*`, todas en borrador y sin aprobar)

Integración de las ramas de trabajo del equipo de cierre de brechas. El alcance hecho, lo parcial y lo no verificado de cada punto está en la `verificacion.md` de su spec.

#### Integrado

- **Línea `pendiente/guardian-windows` (G-01):** rutas de Windows en forma Git Bash y UNC, comodines, llaves y variables hacia rutas críticas, herramientas con otro nombre, clasificación de eventos por campos, `FRAGUA_PROYECTO`, raíz del proyecto por marcas y por ubicación del hook, y la orden `fragua mapear-ir`. Las protecciones de las dos líneas se conservan.

#### Seguridad (spec `2026-12-04-guardian-cierre-de-seguridad`)

- Una búsqueda que borra (`find … -delete`, `-exec rm`) sin filtro por nombre desde la raíz del proyecto, desde más arriba o desde la carpeta personal se bloquea (S-01).
- La configuración personal de las herramientas de código (`~/.claude`, `~/.codex`, `~/.gemini`…) y `.codex/rules/`, `.gemini/extensions/` del proyecto no las escribe un agente (S-04). Sin probar dentro de cada herramienta.
- La herramienta de escritura no reemplaza entero un `.sdd/estado.json` que ya guarda la aprobación o la etapa (S-05).
- El hook de memoria ya no crea carpetas en `~/.claude/projects/`: solo escribe en la que Claude Code creó para el proyecto (S-07). Las carpetas que dejaron versiones anteriores no se borran solas.
- Los textos unidos dentro de un intérprete (`'.e'+'nv'`) se reconocen. **La ofuscación no queda cerrada** (S-03): es un límite de un filtro de texto.
- Un comentario dentro de un programa de una línea que escribe ya no se toma por configuración protegida: cinco bloques de los propios comandos se detenían.
- **Límites declarados:** instalar un paquete desde la terminal no se bloquea (S-02); `plan_aprobado` es una marca escribible, sin registro firmado.

#### Producto

- `fragua init --guided` lee las respuestas en cualquier sistema, también en Windows (C-01, spec `2026-12-04-asistente-guiado-en-cualquier-sistema`). Con teclado en una consola real, no verificado.
- `init --modo` y `--persona`, y `doctor` dice qué falta para el modo siguiente; corpus para medir los detectores de riesgo (C-02, spec `2026-12-04-modos-en-init-y-diagnostico`).
- El perfil esencial instala solo los agentes y skills que sus órdenes usan (C-06, spec `2026-12-04-perfil-esencial-solo-lo-que-usa`).
- La orden `fragua` disponible desde el plugin, o un aviso que dice qué hacer (C-07, spec `2026-12-04-la-orden-fragua-disponible`). Dentro de una herramienta real, no verificado.
- Un solo nombre en las salidas y avisos que dicen qué hacer; `doctor` ya no sugiere el nombre antiguo de la variable del proveedor (D-02, spec `2026-12-04-un-solo-nombre-y-avisos-accionables`).
- `fragua probar-modelo` vuelve a funcionar con la puerta de aprobación activa (spec `2026-12-04-prueba-de-modelo-y-puerta-de-aprobacion`; decisión D2 pendiente de ratificar).

#### Verificación y proveedores

- Marca legible en la salida del agente cuando responde el proveedor de pruebas (C-03, spec `2026-12-04-marca-sin-modelo-real`).
- `fragua verificar --rojo-desde <ref>` comprueba rojo y verde en la misma ejecución (C-04, spec `2026-12-04-verificar-rojo-verde`).
- Un proyecto sin lenguaje reconocido se puede verificar con su propia orden de pruebas (C-09, spec `2026-12-04-verificar-sin-lenguaje`).
- El cliente de Anthropic pasa a dependencia opcional y de carga perezosa; los nombres de nivel no cambian (C-10, spec `2026-12-04-sdk-anthropic-opcional`). No verificado que `npm ci --omit=optional` instale sin él.
- El aislamiento sin Docker queda **declarado, no implementado** (C-05, parcial, spec `2026-12-04-aislamiento-so-declarado`).

#### Documentación

- Dos portadas desde la primera página: «quiero crear algo» y «quiero integrarlo en mi equipo» (D-03, spec `2026-12-04-dos-portadas`). Que una persona no técnica llegue al resultado no está verificado.
- La documentación preparada aparte, incorporada y recontada (D-04, spec `2026-12-04-documentacion-oficial-integrada`). Los datos de terceros no se volvieron a comprobar.
- Órdenes de estilo, cobertura y paquete verificable, sin dependencias nuevas y sin bloquear la integración continua (D-06, spec `2026-12-04-higiene-ejecutable`).
- Demostración reproducible del camino completo con el proveedor de pruebas, sin clave y sin gasto (D-07, spec `2026-12-04-demostracion-reproducible`).
- Las descripciones de despliegue, cumplimiento y versión dicen que son instrucciones, no garantías, y la tabla de agentes con memoria coincide con el código (C-12 y C-13, spec `2026-12-04-operaciones-y-memoria-veraces`).
- Traducción de entrada revisada contra el español por un modelo, no por una persona (D-05, spec `2026-12-04-traduccion-al-dia`).

#### Evals, integración continua y pruebas

- Arnés de evals propias de agentes, comandos y skills, con calificadores por código (P-05, spec `2026-12-04-evals-propias`, ADR-62 en propuesta). **Sin ningún modelo real medido.**
- El veredicto de `fragua verificar` como comprobación reutilizable en solicitudes de cambio (spec `2026-12-04-veredicto-en-solicitudes-de-cambio`, ADR-63 en propuesta). **Sin ejecutar en GitHub.**
- Flujo de integración continua para la rama de pruebas (spec `2026-12-04-ci-rama-de-pruebas`). **Sin ejecutar en GitHub.**
- Las pruebas ya no dejan carpetas temporales al terminar ni al interrumpirse (spec `2026-12-04-pruebas-sin-residuos`). Ctrl+C a mano en una consola de Windows, no verificado.
- Ninguna skill generada pasa de 500 líneas y las dependencias entre skills están declaradas (C-11, spec `2026-12-04-skills-compactas`).

#### Corregido al integrar

- `fragua run --force` que ejecuta el ciclo fuera de la etapa `code` avisa y deja el evento firmado; desde una etapa anterior a `plan` no quedaba nada escrito.
- `run` y `resume` se detienen con el código 12 antes de empezar si al proveedor elegido le falta su paquete opcional; antes el error salía a mitad de una tarea.
- La sección `llm:` de la configuración ya no entrega el comentario de final de línea pegado al valor.
- `fragua aprobar` y `fragua guardian` dicen un solo nombre y sus avisos llevan qué hacer.
- La imagen de Go del aislamiento calienta la caché con una prueba de verdad: cada `go test` aislado baja de unos 33 s a unos 2 s, y la medición por mutación de Go deja de agotar su tiempo.
- `fragua guardian evaluar`, cuando halla la raíz del proyecto por sus marcas, evalúa además con la carpeta de trabajo como raíz: un ancestro con marcas ya no deja sin proteger el registro de hooks de la carpeta desde la que se trabaja.
- Fuera de Windows, una ruta con barras invertidas a través de un enlace hacia la configuración del guardián se bloquea.
- El candado entre procesos comprueba, antes de retirar uno huérfano, que la reclamación sigue siendo suya.
- Los guiones de shell van siempre con finales de línea de Unix (`.gitattributes`).
- La emulación de instalación valida el perfil completo.
- **Límites declarados:** las aprobaciones se firman con una clave local y no sirven entre personas; cuatro agentes de solo lectura figuran en la lista de memoria pero no pueden escribir.

#### Pruebas

- Con Docker real, seis pruebas fallaban por montar un proyecto en construcción sin spec aprobada: cinco eran defecto de la prueba y una del producto (`probar-modelo`). Corregidas sin tocar la puerta de aprobación.

### Corregido (2026-12-02; spec `2026-12-02-restos-de-la-auditoria`, borrador)

- **`fragua adapters` y `fragua dispatch` ya no ejecutan código del proyecto actual:** cargaban `core/adapters/` de la carpeta donde se invocaban, también en un repositorio ajeno.
- **`fragua init --global`** ancla los ganchos en la carpeta personal: la orden anterior apuntaba al proyecto y, en uno sin instalación local, habría bloqueado todo. Repetir `init --global` corrige una instalación anterior. **No se probó en una sesión de Claude Code.**
- **`fragua config validate`** acepta los niveles neutrales y los modelos con precio (rechazaba la configuración recién instalada).
- El aviso de clave ausente ya no promete seguir en modo de prueba, y el `AGENTS.md` instalado ya no afirma que se salten rodeos que hoy se bloquean.

### Corregido (2026-12-02; spec `2026-12-02-documentacion-al-dia`, borrador; H12 y la parte documental de H18 de la auditoría del 2026-12-02)

- **La documentación dice lo que el producto hace.** Guía de otras herramientas reescrita (con Antigravity y un camino para quien no programa), y límites, problemas conocidos, seguridad, hooks, runtime, garantías (G60 y G61 nuevas), contrato del evento, referencia de la orden, anfitriones, estado actual, inicio rápido (español e inglés), README (la fila «tres pasadas con 0 fallos» se sustituye por el estado fechado) e inventario regenerado.
- **Pruebas nuevas** para que no vuelva a ocurrir: frases retiradas por falsas, tablas que deben nombrar todas las herramientas de la tabla de perfiles, índice de especificaciones recontado contra las carpetas, índice de la documentación completo y enlaces relativos de la raíz y de `docs/` (sin el archivo histórico).

### Cambiado (2026-12-02; spec `2026-12-02-guardian-correcciones-de-auditoria`, borrador; ADR-49 en propuesta; H01, H02, H06, H07 y parte de H17)

- **El plugin de Claude Code trae los hooks** (`hooks/hooks.json`): guardián, memoria, contexto y convenciones. El guardián del plugin no se calla ante el registro por proyecto; los posteriores sí, para no contar dos veces. Validado con `claude plugin validate`; sin probar en una sesión.
- **El agente ya no puede reescribir lo que decide qué se ejecuta en las demás herramientas**: `.codex/config.toml` (a cualquier profundidad), `.agents/mcp_config.json`, los ajustes de Copilot y Devin que apagan hooks y las carpetas de agentes, comandos, skills y hooks de cada perfil. También se evalúan `>&`, `curl -o`, `wget -O`, `-OutFile`, `Tee-Object` y el destino de `*** Move to:`.
- **La orden registrada fuera de Claude Code localiza el guardián** desde cualquier subcarpeta; en Codex el bloqueo va como JSON `deny` (en Windows se perdía el código 2). `fragua update` migra la orden y renueva la copia del guardián. Codex y Gemini CLI piden volver a aprobar el hook.
- **`.sdd/estado.json` no se reemplaza entero desde la terminal**, tampoco con una redirección.
- `FRAGUA_EDITAR_GUARDIAN=1` equivale a `FORGE_EDITAR_GUARDIAN=1`.

### Corregido (2026-12-02; spec `2026-12-02-skills-y-comandos-que-no-danan`, borrador; H03, H05, H10, H11, H14, H15 y H16)

- **Los guiones de publicación ya no pisan el proyecto.** `vercel-deploy` reemplazaba `.sdd/estado.json` y `github-connect` reemplazaba `.sdd/sdd.config.yaml`, creaba el repositorio público por defecto, hacía `git add -A` y tragaba errores. **Cambia el comportamiento:** ambos muestran primero qué publicarían (código 3) y solo publican con confirmación; el repositorio es privado salvo petición expresa; los archivos se añaden por nombre y los que parecen secretos quedan fuera o detienen; los despliegues se añaden a `.sdd/despliegues.jsonl` y la conexión se anota en `.sdd/github.yaml`. Probado con `gh`, `vercel` y `git push` falsos; **no contra los servicios reales**, y la confirmación no es una aprobación registrada.
- **La instalación por defecto ya no manda a órdenes que no trae sin decirlo:** cada comando del perfil esencial dice qué hacer y cómo instalarlas (`fragua update --perfil completo`), y la puerta de entrada resuelve el sitio sencillo, la idea nueva y la ayuda.
- **La configuración que recibe cada proyecto no propone proveedor** y asigna niveles (`alto`, `medio`, `economico`).
- **`sdd.exportar` crea lo que anuncia:** toma los archivos del paquete instalado, cuenta solo lo copiado y falla si falta algo. Desaparecen `--solo-codigo` y `--zip`, que no estaban implementados.
- **El manifiesto del plugin ya no pide ajustes que nada leía** (`userConfig`).
- **Skills:** retirados 16 documentos sueltos de las dos skills de publicación (resúmenes e índices con rutas locales y datos falsos); sin rutas ni órdenes que no existan en lo instalado; `compatibility` declara dependencias; un apartado que nombra varias herramientas solo lo reciben esas.

### Cambiado (2026-12-02; spec `2026-12-02-salidas-y-textos-instalados-honestos`, borrador; H04, H08, H09 y parte de H15, H17 y H18)

- La orden habla de la herramienta instalada: el «siguiente paso» de `doctor`, `aprobar` y el cierre de `init` escriben los comandos como cada herramienta los invoca; los MCP opcionales se leen del archivo de cada herramienta y dejan de citar órdenes que no existen; «Modo» vuelve a decir la carpeta de Claude Code; el terminal de VS Code ya no cuenta como señal de Claude Code; `probar-modelo` no exige la clave de un proveedor concreto.
- Lo instalado deja de decir que «se escribió para Claude Code»: la nota de anfitrión, `AGENTS.md` y el resumen salen del perfil y de lo que quedó registrado (hooks, agentes nativos). El `AGENTS.md` de Gemini CLI usa `/sdd:<nombre>`.
- La sección de `CLAUDE.md` pasa a `## Fragua` (la antigua se sustituye; lo escrito después se conserva) y ya no anuncia `/forge.explicame`.
- `.sdd/docs/` recibe solo documentos de usuario, con sus enlaces resueltos.
- `forge dispatch` prepara el contexto para la herramienta instalada (adaptador `anfitrion`); `--adapter=speckit` sigue disponible.
- Los guiones `generar-*.mjs` rechazan una opción desconocida sin escribir.
- `npm run emular` vuelve a terminar (se rompía al llegar a Antigravity).
- Corregidas las cuatro pruebas que fallaban en la batería completa; `docs/referencia-cli.md` documenta `ruta-paquete`, `--con-mcp`, Antigravity, la lista de herramientas y la fusión de hooks.

### Añadido (2026-12-02; spec `2026-12-02-mcp-desplegable`, borrador; ADR-50 en propuesta; H13)

- **El MCP por HTTP sirve a los clientes corrientes.** `fragua mcp --transporte http` atiende además las revisiones del protocolo que abren con `initialize`, sin sesión (sin `Mcp-Session-Id`; `GET` y `DELETE` responden 405). La revisión sin estado 2026-07-28 no cambia. Comprobado sin modelo: Gemini CLI 0.71.1 lo marca `Connected` y Codex 0.172.0 lo arranca, lista y llama a `verificar`.
- **Exposición solo explícita.** Nuevas opciones `--host`, `--host-permitido` y `--origen-permitido` (variables `FRAGUA_MCP_HOSTS` y `FRAGUA_MCP_ORIGENES`). Por defecto sigue en `127.0.0.1`. Expuesto (otra interfaz o algún `Host` declarado) exige `FRAGUA_MCP_TOKEN` de 32 caracteres o más y ya no imprime el secreto. El límite de 1 MiB se mide en bytes. Sin TLS propio ni OAuth.
- **Guía de despliegue** (`docs/DESPLIEGUE.md`) y ejemplos en `configuracion-ejemplo/despliegue/` (contenedor sin privilegios, unidad de systemd, variables). En el contenedor de ejemplo `verificar` no funciona (no tiene Docker); la unidad no se probó en un servidor real.

### Cambiado (2026-12-02; specs `2026-12-03-*`, todas en borrador; ADR-48 en propuesta): un solo marco para cualquier herramienta de código

- **Enrutador de anfitriones.** `core/enrutador/perfiles.js` es la única fuente de las diferencias entre herramientas. La fuente neutral usa dos marcadores (`{{argumentos}}`, `{{raiz-paquete}}`) y un generador produce la variante de cada una (campos de cabecera, topes, órdenes, comandos `.toml` de Gemini CLI, comandos de Claude Code en `anfitriones/claude/commands/`). Las puertas `generar-skills --verificar` y `generar-anfitriones --verificar` validan las variantes de los 13 perfiles. Nuevo `fragua ruta-paquete`.
- **Instalador invertido.** Núcleo neutral (`.sdd/`, `.fragua/`) y cada herramienta, Claude Code incluido, como adaptador por perfil, sin ramas por herramienta en el instalador ni en `doctor`. `--integracion` admite varias y acumula; sin ella se detecta por las carpetas del proyecto y, sin señales, se conserva Claude Code. `--global` según el perfil. **Cambios de comportamiento:** un archivo de hooks existente se fusiona (antes se dejaba intacto); `CLAUDE.md` importa `@AGENTS.md`; la primera instalación ya no sobrescribe archivos ajenos en `.claude/`; los comandos instalados por proyecto piden la raíz del paquete a `fragua ruta-paquete`.
- **Antigravity de primera clase** (`.agents/skills`, `.agents/agents`, `.agents/hooks.json`, `.agents/mcp_config.json`): su hook bloquea imprimiendo JSON `deny` y saliendo con 0, porque un código distinto de 0 se ignora. **No probado en la herramienta.**
- **MCP para cada herramienta** (`--con-mcp`): Claude Code, Codex, Gemini CLI, Antigravity y Kiro, con fusión no destructiva y sin secretos en disco; en las demás, un fragmento «sin confirmar».
- **Hooks y guardián neutrales:** contexto y convenciones dejan de ser exclusivos de Claude Code donde hay evento posterior; el guardián no fija modelos ni precios de un proveedor; el orden de credenciales se declara y se avisa.
- **Contenido neutral:** comandos, skills, plantillas y ejemplos sin productos en el camino principal; las 31 skills pasan una auditoría con umbrales.
- **`fragua doctor` informa por herramienta:** skills, comandos, agentes, instrucciones, hook, si falla abierto o cerrado, aprobación pendiente, `node` en su `PATH` y MCP declarado.
- **Probado con herramientas reales, sin modelo:** Codex 0.172.0 descubre las skills, los agentes y los hooks (sin aprobar) y arranca el servidor MCP; Gemini CLI 0.71.1 conecta el MCP, carga las skills sin conflictos tras corregir una duplicación y registra los hooks. Ninguna de las dos estaba autenticada: **no hay prueba con modelo**.

### Cambiado (2026-12-02; spec `2026-12-02-retiro-sqlite-wasm`, borrador; el dueño lo ordenó en el chat de la sesión)

- **Se retira la dependencia `@sqlite.org/sqlite-wasm`.** Ningún archivo de código, prueba ni script la importaba (la memoria con SQLite usa `node:sqlite`, nativo y perezoso, sin cambios) y su `engines.node >=22` superaba el mínimo del proyecto. `package.json` y `package-lock.json` se editaron a mano; el paquete declara ahora dos dependencias de ejecución, `@anthropic-ai/sdk` y `acorn`, como ya decía la constitución. Los documentos vigentes (CONTRIBUTING, SECURITY, mapa de módulos, guía desde cero, migración 5.0, clasificación de mercado y el sitio de documentación) dicen dos; el DOFA, el informe de ciberseguridad y la tabla de problemas conocidos conservan su texto con una nota de superado. El ADR-33 sigue en `propuesta`: pasarlo a `aceptada` es del dueño. **No se ejecutó** una instalación limpia con `npm ci` ni la matriz de la CI con este cambio. Pruebas: `tests/retiro-sqlite-wasm.test.js`.
- **Las traducciones al inglés (`README.en.md`, `QUICK-START.en.md`) abren con el aviso «Machine-assisted translation, not reviewed by a person; the Spanish text prevails».** La traducción la hizo un modelo y no la ha leído ninguna persona; el español manda.

### Corregido (2026-12-02; spec `2026-12-02-validacion-plugin`, borrador)

- **El plugin ya no declara dos veces el servidor MCP de Fragua.** `claude plugin validate .` (Claude Code 2.1.333, que estaba instalado con la extensión de VS Code) pasa con avisos, pero listaba `fragua` dos veces: el `mcpServers` inline de `plugin.json` y el de `.mcp.json`, que el plugin carga siempre y cuya ruta relativa `cli/index.js` no existe en un proyecto ajeno. Ahora `plugin.json` no lleva `mcpServers` y `.mcp.json` es la única declaración, con `${CLAUDE_PLUGIN_ROOT:-.}/cli/index.js … --cwd ${CLAUDE_PROJECT_DIR:-.}` (raíz del plugin cuando está instalado, `.` dentro de este repositorio). Comprobado: el validador lo lista una vez y el servidor responde `tools/list` con esos valores por defecto. **Sin probar** instalado desde un marketplace. Avisos que quedan, sin esconderlos: `CLAUDE.md` en la raíz (archivo de contribuidores, no se carga como contexto), icono ausente (lo pide el directorio de plugins), línea de instalación del README (cuando exista el marketplace publicado) y hosts de red sin declarar (consejo). Prueba: `tests/plugin-manifest.test.js`.

### Cambiado (2026-12-01; spec `2026-12-02-modelos-vigentes`, borrador; decisión 6 del análisis del dueño)

- **Cambia el comportamiento y el coste: los niveles de Anthropic pasan a la generación 5.5.** `alto`/`opus` → `claude-opus-5-5`, `medio`/`sonnet` → `claude-sonnet-5-5`, `economico`/`haiku` → `claude-haiku-5-5` (antes `claude-opus-4-8`, `claude-sonnet-4-6` y `claude-haiku-4-5-20251001`). Un proyecto sin `modelos:` en `sdd.config.yaml` pasa a otro modelo sin tocar nada; lo configurado sigue mandando y los identificadores antiguos siguen en la lista de precios (`docs/MIGRACION-5.0.md`, fila 5.7, dice cómo conservarlos). Precios en USD por millón de entrada / salida: Opus 4 / 20 (antes 5 / 25), Sonnet 2 / 10 (antes 3 / 15), Haiku 0,10 / 0,50 (antes 1 / 5). **No se midió** cuántos tokens gasta cada modelo nuevo en el ciclo ni si rinde igual: el gasto real puede no bajar en la misma proporción. Haiku 5.5 cobra 0,50 / 2,50 por encima de 100 000 tokens de entrada y Fragua no lo contempla (lo dice `core/precios.js`). Contrastado el 2026-12-01 con el resumen del buscador sobre las páginas oficiales de precios y modelos; **la lectura directa de la página queda por hacer**. `REVISADA` pasa al 2026-12-01. Cambian también `guardian/model-registry.js`, los tres `presets/templates/*/sdd.config.yaml`, `docs/runtime.md`, `docs/architecture.md`, la guía desde cero y la skill `effort-router`. La estimación de coste del guardián (`guardian/context-manager.js`) gana precio para los tres y alinea los de la 4.x con `core/precios.js` (tenía 15 / 75 y 0,8 / 4). Pruebas: `tests/modelos-vigentes.test.js`; `tests/higiene-proyecto-abierto.test.js` (CA-005-01) deja de fijar los identificadores antiguos.

### Añadido (2026-12-02; spec `2026-12-02-higiene-proyecto-abierto`, borrador; fase E de la auditoría del 2026-12-01)

- **Documentos de entrada en inglés:** `README.en.md` y `QUICK-START.en.md`, traducciones de los originales (que ahora los enlazan). Manda el español: una diferencia entre lenguas es un defecto (ADR-35, que sigue en propuesta). Una prueba comprueba lo que se puede decidir sin traducir: que existan y se enlacen, que cite las mismas órdenes de terminal, la misma versión y las mismas cifras de componentes, y que conserven los avisos de estado. No se tradujo nada más (ADR, especificaciones, comandos, agentes, skills, mensajes de la CLI). Pruebas: `tests/higiene-proyecto-abierto.test.js`.
- **ADR-46, linter y formateador (propuesta):** Biome como dependencia de desarrollo, primero como `npm run lint` no bloqueante en la CI y bloqueante cuando haya cero avisos; el formateador, al final y en un commit aparte. **No se instaló nada** y la constitución sigue diciendo «sin linter» hasta que el dueño lo acepte.
- **Umbral de cobertura provisional** en `docs/COBERTURA.md` (líneas 80 %, ramas 75 %, funciones 75 %), calculado con la medición del 2026-10-10 menos un margen. No sale de una medición nueva y la CI no lo exige; la orden que lo comprueba con las opciones `--test-coverage-*` de Node se probó solo sobre una prueba suelta.
- **`RELEASE-CHECKLIST.md`:** sección «Publicar con procedencia firmada», marcada como propuesta sin ejecutar: `npm publish --provenance` desde GitHub Actions con `id-token: write`, entorno con revisores y etiqueta firmada. **El flujo no existe** en el repositorio y nada se publicó.

### Cambiado (2026-12-02; spec `2026-12-02-higiene-proyecto-abierto`)

- **`SECURITY.md` publica un plazo:** acuse de recibo de un aviso de seguridad en 14 días naturales (el criterio de la insignia OpenSSF Best Practices). Sigue sin haber plazo de corrección ni acuerdo de nivel de servicio. `SUPPORT.md`, `GOVERNANCE.md` y el README lo citan como la única excepción a «sin plazos». **Es un compromiso de quien mantiene el proyecto: el dueño debe confirmar que puede cumplirlo.**
- **Modelos por nivel: no se cambian.** La propuesta (`claude-opus-5-5`, `claude-sonnet-5-5`, `claude-haiku-5-5` en lugar de `claude-opus-4-8`, `claude-sonnet-4-6`, `claude-haiku-4-5-20251001`) queda en la spec, con precios y la decisión que le toca al dueño: cambiaría el modelo y el coste de quien no declare `modelos:`. Hoy se puede pedir por `modelos:` en `sdd.config.yaml`.

### Cambiado (2026-12-02; spec `2026-12-02-contrato-guardian-v2`, borrador; CA-004-01 y CA-004-02 de `2026-12-01-independencia-del-anfitrion`; decisión D1 del dueño)

- **El guardián decide por un vocabulario de Fragua, no por los nombres de Claude Code.** Contrato v2 del evento de herramienta: `{"formato": 2, "herramienta": "terminal", "modo"?, "entrada": {…}, "respuesta"?}` con siete palabras (`leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar`) y un `modo` opcional que conserva la diferencia que las reglas ya hacían (`buscar` por contenido o por nombre, `editar` un cuaderno o varias veces, `terminal` PowerShell). Las claves de `entrada` no cambian. `guardian/shared/contrato.js` (nuevo, sin importaciones; `init` lo copia a `.claude/hooks/shared/` y `.fragua/guardian/shared/` con los demás de `shared/`) lee el evento v1 o v2; `guardian/pre-tool-guard.js` y `guardian/agent-memory.js` ya no comparan el nombre de la herramienta con literales de un producto. **Claude Code es una tabla más:** `NOMBRES` de `core/instalacion/hooks-anfitrion.js` gana la entrada `claude` (antes «no se traduce»), se exporta, y de ella sale la tabla inversa `nombresNativos(anfitrion, palabra)`; `traducirEventoV2` es la traducción nueva y `fragua guardian evaluar --anfitrion <x>` / `.fragua/guardian/entrada.js` entregan v2 al guardián. Kiro consta como tabla sin adaptador (`NOMBRES_SIN_ADAPTADOR`) y se rechaza. **Compatibilidad:** el evento v1 se sigue aceptando con el mismo veredicto (Claude Code lo manda nativo y los hooks instalados en proyectos viejos también); `traducirEvento` conserva su salida v1. Falla cerrado: `formato` desconocido, v2 sin `herramienta` y un nombre v1 dentro de un evento v2 (`Bash`) se bloquean con un motivo; una `herramienta` v2 desconocida pasa sin reglas, como una v1 desconocida. Un proyecto ya instalado recibe `contrato.js` con `fragua update`; con un `shared/` anterior el guardián falla cerrado y lo dice. `docs/contrato/evento-herramienta.md` pasa a la versión 2 con una columna por herramienta. Pruebas: `tests/guardian-contrato-v2.test.js` (matriz de 20 casos v1/v2, tabla `claude` sin deriva respecto de la lectura v1, memoria, siete anfitriones) y un evento por anfitrión, de su documentación del 2026-12-01, en `tests/hooks-contract.test.js`.
- **Límites que no se tocan:** `Delete` de Cursor se clasifica por su entrada (solo ruta: `leer`, que no protege rutas de escritura) y los MCP y `WebSearch` pasan sin reglas, como antes; `context-manager.js` y `post-write-conventions.js` (hooks posteriores que solo existen en Claude Code) siguen leyendo los nombres nativos; la herramienta MCP `guardian_evaluar` sigue aceptando los nombres v1 de su enumeración.

### Cambiado (2026-12-02; spec `2026-12-02-skills-conformes`, borrador; B6 de `2026-12-01-independencia-del-anfitrion`)

- **Las 31 skills fuente cumplen el estándar abierto sin excepciones.** `allowed-tools` pasa de comas a espacios (`Read Bash`; las skills generadas ya lo hacían) y todas superan `validarSkill` en modo estricto (`tests/skills-conformes.test.js`).
- **Ninguna skill se excluye ya por el anfitrión: `SKILLS_SOLO_CLAUDE` queda vacía.** Las cuatro skills que invocaban scripts por una ruta que no existía en un proyecto instalado (`node guardian/ast-indexer.js`…) usan ahora la CLI neutral: nuevo `fragua indice indexar|consultar` (índice AST) y `fragua memoria consultar` (índice de memoria de agentes), que ejecutan los mismos scripts del paquete sobre el directorio actual. `effort-router` se instala en todas las herramientas con `compatibility: Diseñada para Claude Code…` (que `adaptarSkill` conserva tal cual y que no cuenta como construcción en el baseline). `sdd.crear-agente` genera la cabecera neutral (`nivel`, `herramientas`, `solo_lectura`), deja de registrar el agente en `plugin.json` y regenera `anfitriones/` con `scripts/generar-anfitriones.mjs`; declara por `compatibility` que se usa dentro del repositorio de Fragua. `comandoASkill` pasa `compatibility` del comando a la skill generada. **Cambia lo instalado:** `fragua init` en otras herramientas copia ahora esas cuatro skills (la quinta, `sdd-crear-agente`, solo con `--perfil completo`); la nota de anfitrión ya no dice que haya skills que no se instalan. Enmienda la CA-004-05 de `2026-11-10-metodologia-agnostica`.
- **El adaptador de Claude Code decide por la integración instalada.** `disponible()` es verdadero dentro de Claude Code (`CLAUDE_AGENT_NAME` o `CLAUDE_SESSION_ID`) o si `.sdd/sdd.config.yaml` guarda `instalacion.integracion: claude`; con otra integración es falso aunque exista `.claude/settings.json`; sin sección `instalacion` se conserva el comportamiento anterior.
- Mensajes de `ast-query.js` y del hook `context-manager.js` remiten a `fragua indice indexar` y `fragua memoria consultar`; `docs/runtime.md`, `ANFITRIONES.md`, `limitations.md` y `ESTADO-ACTUAL.md` actualizados; baseline de construcciones recalculado (solo bajó).

### Añadido (2026-12-02; spec `2026-12-02-mcp-http`, borrador; R006 de `2026-12-01-independencia-del-anfitrion`)

> **Superada en parte** por la spec `2026-12-02-mcp-desplegable` (arriba): «solo la revisión sin estado», el `400` ante `initialize` y escuchar únicamente en `127.0.0.1` ya no son ciertos.

- **Servidor MCP desplegable: `fragua mcp --transporte http [--port N]`** sirve el perfil `verificacion` por Streamable HTTP en la revisión sin estado 2026-07-28 (una petición `POST /mcp` por mensaje; sin `GET` ni sesiones), con el mismo `ServidorMcp` de stdio sobre flujos en memoria (`core/mcp/transporte-http.js`, sin dependencias nuevas). Mismo contrato de acceso que `fragua api`: escucha en `127.0.0.1`, imprime una línea JSON `{"url","token"}` al arrancar (`FRAGUA_MCP_TOKEN` lo fija, mínimo 16 caracteres), `401` sin el secreto, `403` con `Origin` o `Host` ajeno, `400` si `Mcp-Method`/`Mcp-Name` no coinciden con el cuerpo o si llega `initialize` o una petición sin el `_meta` de la revisión sin estado, `202` para notificaciones, `405`/`404`/`415`/`413`. Los perfiles `completo` y `guardian` por HTTP no arrancan; `--port` sin `http` tampoco; sin `--transporte` nada cambia (`core/mcp/argumentos.js` devuelve ahora `transporte`). Sin TLS ni OAuth 2.1: `docs/servidor-mcp.md` explica el proxy TLS y deja OAuth como límite declarado. `core/mcp/servidor.js` exporta `herramientasDelPerfil`, `instruccionesDe` y `versionDelPaquete` para que los dos transportes construyan las herramientas una sola vez. Pruebas: `tests/mcp-http.test.js` (cliente mínimo según la especificación; sin probar con el cliente oficial).

### Corregido (2026-12-02; seguimiento de la fuente neutral de agentes y del proveedor sin respaldo)

- **El proveedor de pruebas cobraba 0 con la cabecera neutral de los agentes.** `agents/*.md` declara ahora `nivel: alto|medio|economico` y el `stub` formaba el identificador `stub-alto`, que no coincidía con los precios `stub-opus_*`: el tope de gasto del motor clásico no se alcanzaba nunca con el stub (`tests/tope-duro-comun.test.js`, 3 pruebas en rojo en el barrido completo de la fase B). `resolveModelId` del stub devuelve `stub-opus|sonnet|haiku` para los dos juegos de nombres, como ya hacían los proveedores reales.
- **Seis pruebas seguían dando por hecho el Anthropic implícito** (`doctor-instalacion` CA-D06, `llm-destino-no-confiable`, `proveedor-desconocido`, `puesta-al-dia-revision`, `windows-primero` CA-002-02, `mcp-argumentos`): se adaptaron al comportamiento nuevo (sin señal, `ErrorProveedorNoConfigurado`; el consejo de la variable por plataforma exige un proveedor elegido). El barrido completo de la fase B, lanzado antes de estas correcciones, cerró con 8 fallos por estas dos causas; el resultado del barrido sobre esta rama se anota en `docs/ESTADO-ACTUAL.md` al proponer la fusión.

### Cambiado (2026-12-02; spec `2026-12-01-independencia-del-anfitrion`, CA-004-04)

- **La raíz del proyecto del guardián ya no depende de una sola variable de Claude Code.** `raizDelProyecto` recorre `FUENTES_DE_RAIZ` (`FRAGUA_PROYECTO`, `FORGE_PROYECTO`, `CLAUDE_PROJECT_DIR`, `CURSOR_PROJECT_DIR`), propias primero; sin ninguna, el directorio de trabajo, como antes. La identidad del agente ya seguía ese orden (`FRAGUA_AGENTE`, `FORGE_AGENTE`, `CLAUDE_AGENT_NAME`). Prueba: `tests/raiz-del-proyecto.test.js`.

### Cambiado (2026-12-02; spec `2026-12-01-independencia-del-anfitrion`, R003; decisiones D1 y D3 del dueño)

- **La fuente de los agentes es neutral y Claude Code pasa a ser un destino generado.** `agents/*.md` declara `nivel: alto|medio|economico`, `herramientas: ["leer", "buscar", "terminal"…]` (vocabulario propio: `leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar`; `core/instalacion/vocabulario-herramientas.js`) y `solo_lectura`; deja de llevar `model`, `tools` y `color`. `core/instalacion/generar-anfitrion.js` y `node scripts/generar-anfitriones.mjs` producen `anfitriones/claude/agents/*.md` (versionado; `--verificar` en `prepublishOnly`), **byte a byte igual** a lo que Claude Code recibía (comprobado contra las 14 copias de referencia de `tests/fixtures/anfitriones/claude/agents/`). `plugin.json` y `fragua init` para Claude Code usan los generados; los demás anfitriones se generan al instalar desde la fuente neutral (`agentes-nativos.js`, `agenteARol`). La cabecera antigua se sigue leyendo con aviso. `AGENTES_SOLO_LECTURA` del guardián debe coincidir con `solo_lectura: true` (prueba). Pruebas: `tests/anfitriones-claude.test.js`; `agents`, `catalogo`, `agentes-nativos`, `plugin-manifest`, `consistency` y `adaptacion-garantias` adaptadas.

### Cambiado (2026-12-02; spec `2026-12-01-independencia-del-anfitrion`, R005 y D5; decisiones D4 y D5 del dueño)

- **Sin proveedor configurado, el motor se detiene: ya no cae en Anthropic.** `crearProvider` lanza `ErrorProveedorNoConfigurado` (`code: proveedor_no_configurado`) cuando no hay `FRAGUA_LLM_PROVIDER`, ni `llm.provider` en `.sdd/sdd.config.yaml`, ni credencial de ningún proveedor; `fragua run`/`resume` salen con el código nuevo `12` (`SALIDA.PROVEEDOR_NO_CONFIGURADO`; fila añadida en `commands/sdd.implementar.md`) y el mensaje dice las tres formas de elegirlo, en español e inglés. `fragua doctor` dice «Ningún proveedor configurado» en vez de «anthropic (default)» y lee también `llm.provider` del proyecto, como el motor. **Cambia el comportamiento:** quien dependía del Anthropic implícito debe definir `ANTHROPIC_API_KEY` (se detecta sola) o elegirlo. Con un proveedor elegido y sin su clave, el error sigue siendo `ErrorClaveAusente` (salida 6). Enmienda la CA-001-01 de la spec `2026-11-27-stub-explicito`. Pruebas: `tests/proveedor-no-configurado.test.js`.
- **El `sdd.config.yaml` de ejemplo (el que instala `fragua init`) ya no fija `provider: anthropic`:** la línea pasa a comentario con las tres formas de elegir; un proyecto nuevo usa el proveedor cuya credencial exista.
- **El plugin de Claude Code se llama `fragua`** (antes `forge`): `.claude-plugin/plugin.json` y `marketplace.json`. Los comandos del plugin se ven como `/fragua:sdd.especificar`; el comando `/forge` no cambia de nombre. Nadie lo había instalado desde un marketplace (el paquete no está publicado), así que no hay migración.

### Cambiado (2026-12-02; spec `2026-12-01-independencia-del-anfitrion`, CA-004-03; decisión D2 del dueño)

- **La carpeta del guardián pasa de `claude-hooks/` a `guardian/`.** Contiene lo mismo (hooks de Claude Code, memoria de agentes, convenciones, índice, la lógica común de otros anfitriones y los `shared/`). `claude-hooks/` se conserva como **compatibilidad**: cada archivo es un reexport de una línea hacia `guardian/` y los `.sh` delegan en los nuevos; se retira en una versión MENOR. Lo instalado en un proyecto no cambia de sitio (`.claude/hooks/` en Claude Code, `.fragua/guardian/` en las demás). `.claude/settings.json` del repositorio, `package.json` (`files`), el instalador, `doctor`, `fragua guardian evaluar` y la copia autónoma leen ya de `guardian/`. Rutas críticas del guardián: `guardian/<archivo del paquete>` y `guardian/shared/*` (no la carpeta entera: un proyecto puede tener su propia `guardian/`), además de `claude-hooks/` como antes. Prueba: `tests/guardian-carpeta.test.js`. La documentación vigente nombra `guardian/`; las especificaciones y los informes históricos conservan el nombre con el que se escribieron.

### Seguridad (2026-12-02; spec `2026-12-02-guardian-entorno-y-exfiltracion`, borrador)

- **El guardián cierra las fugas por terminal que encontró la auditoría del 2026-12-01** (reglas puras en `core/evidencia/guardian-reglas.js`, valen para los siete anfitriones con hook; `tests/guardian-exfiltracion.test.js`, 20 pruebas; garantías G56 a G59): mostrar una variable de entorno sensible (`printenv ANTHROPIC_API_KEY`, `echo $env:GITHUB_TOKEN`, `[Environment]::GetEnvironmentVariable('NPM_TOKEN')`) o volcar el entorno hacia la red o un archivo (`env | curl -d @- …`, `printenv > x`); enviar un archivo de secretos como cuerpo de una petición (`curl -d @.env`, `-F x=@.env`, `-T`, `wget --post-file`, `Invoke-WebRequest -InFile`); leerlo con `dd if=`, `hexdump`, `certutil`, `openssl`, `tar`, `zip` o desde el historial de git (`git show HEAD:.env`, `git log -p -- .env`); leer por la terminal lo que `Read` ya rechazaba (`~/.ssh/*`, `~/.aws/credentials`, `.npmrc`, `.netrc`); y reemplazar entero `.sdd/estado.json` (`cp`, `mv`, `rm`, `git checkout --`, `git restore`). **Cambia el comportamiento:** el segmentador anota las tuberías (`entuba`), `()` vacíos de PowerShell ya no cortan la orden, y las claves públicas `~/.ssh/*.pub` dejan de contar como lectura sensible (también para `Read`). Lo que sigue permitido y declarado como límite: usar la clave como argumento de otra orden (`-H "Authorization: Bearer $TOKEN"`), `env`/`printenv` solos, variables con nombres que ninguna lista reconoce, redirecciones a `.sdd/estado.json` que no nombran los campos de aprobación. Medido sobre los 577 bloques de código de `agents/`, `commands/` y `skills/`: 0 falsos positivos tras corregir dos ejemplos que imprimían un token (`skills/github-connect/README.md`, `skills/vercel-deploy/CHECKLIST.md`). Un proyecto ya instalado recibe las reglas con `fragua update`.

### Cambiado (2026-12-01, auditoría externa; spec `2026-12-01-independencia-del-anfitrion`, borrador; ADR-44, propuesta)

- **El manifiesto del plugin de Claude Code sigue la referencia oficial.** `.claude-plugin/plugin.json` declaraba `commands`, `agents` y `skills` como nombres sueltos y `userConfig` con `label` y `type: "select"`; la referencia exige rutas `./…` (en `agents`, archivos `.md`) y opciones estrictas con `title`, `description` y `type` ∈ `string|number|boolean|directory|file`, donde una clave desconocida **impide cargar el plugin**. Ahora: `commands: ["./commands/"]`, `agents` con los 14 archivos, `skills: ["./skills/"]`; la opción `modelo_principal` (que listaba identificadores concretos de Claude) pasa a `nivel_decision` con los niveles neutrales `alto|medio|economico` (ADR-19). Prueba nueva: `tests/plugin-manifest.test.js`; `tests/consistency.test.js` §7 y `tests/release-safety.test.js` §4-5 comprueban la forma nueva. **No validado con `claude plugin validate` ni con una instalación real del plugin.**
- **El paquete ya no declara servidores MCP ajenos.** `.mcp.json` traía `playwright` (descarga con `npx -y`) y `github` (servidor remoto con token). Ahora declara solo el servidor de Fragua (`fragua mcp --perfil verificacion`; en el plugin, anclado a `${CLAUDE_PLUGIN_ROOT}` y con `--cwd ${CLAUDE_PROJECT_DIR}`); los ajenos quedan como ejemplo en `configuracion-ejemplo/mcp-opcionales.json`, y `commands/sdd.qa.md` y `agents/tester.md` remiten a él. Quien usaba `/sdd.qa` con el MCP de Playwright debe copiarlo a su `.mcp.json`.
- **Las skills fuente cumplen el estándar abierto Agent Skills.** Las 14 `skills/*/SKILL.md` que llevaban `model:` (campo fuera del estándar) lo cambian por `metadata.fragua-nivel: alto|medio|economico`. **Cambia el comportamiento en Claude Code:** esas skills ya no fijan modelo y usan el de la sesión (8 fijaban `haiku`, lo que puede subir su gasto). Las skills generadas de comandos se regeneraron.
- Palabras clave de `package.json`: fuera `no-code` y `citizen-developer` (el README dice que todavía no es para quien espera no-code); entra `local-first`.
- Documentación: límites reales del guardián comprobados contra el hook (fugas por terminal con `dd`, `git show`, `curl -d @`, `printenv`, `$env:`, `~/.ssh`, `~/.aws`, `.sdd/estado.json` por redirección), inventario de hooks (10 `.js`), índice de especificaciones completo (66), cifras de la suite del 2026-12-01, README y `marketplace.json` presentan a Fragua como independiente de la herramienta con Claude Code como anfitrión de referencia. Inventario completo de dependencias de Claude Code y plan por fases en la spec.

### Añadido

- **Tope duro común (spec 2026-11-27-tope-duro-comun, aprobada por delegación del dueño; pendiente de ratificar).** Un solo libro de costos con parada dura, `core/libro-costos.js` (extraído de `core/ciclo/presupuesto.js`, que lo reexporta; las funciones de precio pasan a `core/precio-llamada.js` y `session-budget.js` las reexporta). **Cambia el comportamiento:** el motor clásico (`--motor clasico`) ya no gasta sin parada: con el tope alcanzado no inicia la siguiente llamada, deja la tarea en revisión por `presupuesto` y sale con el código 3; el gasto se guarda sellado en `.sdd/gasto-clasico.json` y `forge resume` parte de él (`--presupuesto-extra` lo amplía). `SessionBudget` valora con el proveedor del evento, tiene tope (2,00 USD por defecto, nunca 0 ni ilimitado) y `puedeLlamar()`. Un tope inválido en el libro cuenta como agotado. Sin probar contra la API de un proveedor real.
- **CI: los fallos de Windows se ven sin iniciar sesión.** `scripts/pruebas.mjs` copia el informe a `FRAGUA_PRUEBAS_REGISTRO` si está definida, y el job `test-windows` publica en una anotación los nombres de las pruebas que fallan (los registros de un job exigen sesión; las anotaciones son públicas). El job de Windows falló en el primer run de `desarrollo` y ya fallaba en `main` (2026-11-11); en un Windows 11 local, con `CI=true`, la suite pasa completa (4554/0), así que la causa es del runner y está sin diagnosticar.
- **Pruebas en Linux desde Windows.** `scripts/probar-en-linux.mjs` (`npm run probar:linux`) ejecuta `npm ci && npm test` sobre una copia de lo commiteado en un contenedor `node:20|22` (Docker Desktop) o en una distro de WSL2; sale con código 2 y un mensaje claro si falta Docker o la distro. Guía: `docs/PRUEBAS-EN-LINUX.md`. La CI de GitHub también se dispara ahora con `push` y `pull_request` a `desarrollo`. Sin probar de verdad contra Docker ni WSL (en el equipo del autor Docker Desktop estaba apagado y no hay distro); no hay ninguna pasada de la suite en Linux.
- **Gemini en las pruebas independientes y en `doctor`.** `scripts/pruebas-independientes.mjs` acepta `--proveedor gemini` (clave `GEMINI_API_KEY`). `fragua doctor` distingue clave rechazada (401), límite de uso (429) y error 5xx también con Gemini y OpenAI (sus errores HTTP ahora llevan `status`), y si el ping a un modelo que razona se corta por el tope de tokens lo explica como límite del ping y no como fallo de la clave.
- **Proveedor Gemini (spec 2026-10-13 HU-007, ADR-27 en propuesta; borrador, sin ratificar por el dueño).** `GeminiProvider` (`core/llm-providers/gemini-provider.js`): `complete` y `conversar` con herramientas por HTTP directo a `generateContent`, con `fetch` y sin SDK ni dependencias nuevas. Nombres `gemini` y `google`; clave en `GEMINI_API_KEY` o `GOOGLE_API_KEY`, servidor en `GEMINI_BASE_URL`. Ids propios por llamada de herramienta cuando la API no los trae, firma de pensamiento (`thoughtSignature`) devuelta en su parte, nombres de herramienta adaptados a los caracteres admitidos, caché separada de la entrada y razonamiento contado como salida. Niveles `alto`, `medio` y `economico` → `gemini-3.1-pro-preview`, `gemini-3.6-flash`, `gemini-3.1-flash-lite`; precios en `core/precios.js` (revisados el 2026-11-26, con fuente). Pasa la batería común contra un servidor falso. **Sin probar con la API real** (sin confirmar: el encabezado `x-goog-api-key`, `parametersJsonSchema` y que los modelos por defecto respondan). **Cambia el comportamiento**: con `GEMINI_API_KEY` y ninguna otra señal de proveedor, la detección elige `gemini` en vez del respaldo `anthropic` (va después de Anthropic, OpenAI y Ollama). `gemini` ya no es un nombre desconocido; `ErrorProveedorDesconocido` sigue valiendo para el resto. `scripts/pruebas-independientes.mjs` todavía no acepta `--proveedor gemini`.
- **Skills solo de Claude Code (spec 2026-11-10, CA-004-05/06).** Fuera de Claude Code ya no se instalan `indexar-proyecto`, `compresion-tokens`, `cache-audit`, `effort-router` ni `sdd-crear-agente` (dependen de scripts de `claude-hooks/` o del esfuerzo de Claude) y los identificadores `claude-opus-4-8` del texto pasan a niveles neutrales. El resumen del instalador las nombra. Claude Code no cambia. Sin ratificar por el dueño.
- **Proveedor no fijado (spec 2026-11-12, borrador).** El asistente guiado de `init --guided` ofrece los niveles neutrales alto, medio y economico y ahora aplica su elección (antes no se escribía nunca); `doctor` acepta cualquier modelo con precio en las tablas y los niveles neutrales; `probar-modelo` funciona con solo `OPENAI_API_KEY` u Ollama; el último recurso de `session-budget` pasa a ser el precio más caro conocido (un modelo desconocido adelanta el aviso de gasto, que no es un tope).
- **Roles `rol-*`.** Con `--integracion` distinta de `claude`, `init` instala cada uno de los 14 agentes como una skill `rol-<agente>` (nivel neutral `alto`/`medio`/`economico` en `metadata`), porque esas herramientas no tienen los agentes aparte de Claude Code.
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

- **Guardián endurecido: el hook (fase 1B del plan MVP; criterios CA-G14 a CA-G21).** `claude-hooks/pre-tool-guard.js` adopta las reglas de la fase 1A, y llega a las siete herramientas:
  - **Rutas reales:** las rutas se resuelven con `realpathSync.native` (carpeta existente más cercana) y se comparan con el `realpath` de la raíz del proyecto, de modo que escribir a través de una unión o un enlace hacia `.claude` o `claude-hooks` se bloquea; también los enlaces colgantes. Con nombres 8.3 (`RUNNER~1`) no hay falsos positivos.
  - **Agentes de solo lectura:** el nombre se normaliza (`Revisor`, ` REVISOR `, `forge:revisor` activan la guarda) y la orden de shell pasa por la lista blanca.
  - **Evento sin `tool_name`:** sale con 2 y «evento sin herramienta: bloqueado» (antes pasaba sin analizar nada); el nombre se compara sin mayúsculas ni espacios. Un evento de otra herramienta sin nombre pero con orden o ruta se sigue clasificando; asimetría: sin nombre y con `ls`, Claude Code bloquea y las otras seis permiten.
  - **Secretos y lecturas:** se escanean `edits[].new_string` (`MultiEdit`) y `new_source` (`NotebookEdit`) con la misma lista de patrones que las reglas; `Read`, `Grep` y `Glob` no leen `.aws/credentials`, `.npmrc`, `.netrc`, `id_rsa*` ni `.ssh/*` (un `.npmrc` de proyecto sigue siendo editable por escritura).
  - **`WebFetch`** a `file:`, `localhost`, `127.*`, `[::1]`, `0.0.0.0` y a los metadatos de nube (`169.254.*`, `metadata.google.internal`) se bloquea; no resuelve DNS ni redirecciones y no bloquea redes privadas RFC1918.
  - Si a la copia instalada de `shared/guardian-reglas.js` le faltan funciones nuevas, el hook falla cerrado y pide `fragua update`.
  - **Límites que siguen abiertos y se documentarán en la fase 4:** `WebSearch`, `mcp__*` y un `Glob` sin nombres sensibles no se evalúan; un comodín de shell sobre un archivo secreto (`cat .en*`) sigue pasando.
- **Pruebas que detectan, segunda ronda (spec `2026-12-01-pruebas-que-detectan-2`, borrador).** Cuatro archivos de prueba nuevos cubren lo que el barrido de mutaciones del 2026-12-01 mostró sin vigilar: el estado medio abierto del interruptor de circuito por agente (con reloj simulado), los caminos felices y las salidas de cada paso de la máquina de estados, los enlaces a carpetas del sitio con y sin barra final, `--registrar` y `--exigir-revision` por separado en `comprobar-sitio`, y que la política de destinos de las opciones mande sobre la del entorno. Se comprobaron contra 18 mutantes, todos detectados. No se tocó código. Quedan sin cubrir los mutantes del guardián y no se recalculó el porcentaje global del barrido (68,5 % medido el 2026-12-01).
- **Clasificación de eventos por campos y raíz neutra del proyecto (spec `2026-12-01-clasificacion-eventos-anfitriones`, borrador).** Cierra el hueco del barrido de dependencia: fuera de Claude Code, una herramienta desconocida con `edits[]`, `notebook_path`/`new_source` o `url` se evalúa como `MultiEdit`, `NotebookEdit` o `WebFetch` en vez de pasar como lectura (Cursor `MultiEdit` hacia `.claude/settings.json`, opencode `notebookedit` y Windsurf `browser` con metadatos de nube salían 0). Nueva variable `FRAGUA_PROYECTO` (respaldo `CLAUDE_PROJECT_DIR`); `fragua guardian evaluar` sin variable sube hasta la raíz del proyecto por sus marcas (nunca la carpeta personal ni la temporal) y mide desde ahí; límite: un `.git` o `.sdd` suelto en un ancestro puede desplazar la raíz. La memoria de agentes no lee ni escribe en `~/.claude/projects` cuando la llama otra herramienta. Contrato y `hooks.md` al día con Windsurf y opencode. Abierto: una herramienta desconocida con `edits[]` o `new_source` sin ruta, o con la URL en otro campo, pasa. No verificado en ninguna herramienta distinta de Claude Code.
- **Defectos pequeños de agnosticismo (spec `2026-12-01-agnosticismo-defectos-pequenos`, borrador).** Nueva orden `fragua mapear-ir` (convierte `.sdd/ir.json` y `.sdd/product-design.json` en `.sdd/spec-draft.json`, sin red ni modelo): `/sdd.construir` la usa cuando el mapper del plugin no está, porque una instalación de proyecto no contiene `core/` y antes fallaba. La regla de adaptación del hook de memoria reconoce «Hook» con cualquier mayúscula y líneas sin punto final: `adr-indexer`, `memory-compactor` y `observabilidad-consumo` ya no prometen en otras herramientas un hook que no existe. `/sdd.constitucion` dice qué hacer si el argumento llega vacío o sin sustituir; `/sdd.comprimir` habla del archivo de instrucciones del proyecto (`AGENTS.md` o `CLAUDE.md`). `RELACION-CON-CLAUDE-CODE.md` lista a Gemini; `ESTADO-ACTUAL.md` y `PRUEBAS-INDEPENDIENTES.md` se reconcilian sobre qué proveedor se probó con llamadas reales (transcrito a mano, no repetido: no verificado) y cuenta «10 herramientas y 2 carpetas comunes»; `PROBLEMAS-CONOCIDOS.md` T-1 pasa a resuelto (falla cerrado con código 11). Las plantillas de incidencias piden «herramienta de código y versión». Límite: `.sdd/docs/` se copia sin adaptar. No verificado en ninguna herramienta distinta de Claude Code.
- **Guardián endurecido con prioridad Windows (spec `2026-11-30-guardian-endurecimiento-windows`, borrador).** Cierra los huecos del barrido de ataque del 2026-11-30: las rutas de Windows en forma Git Bash (`/c/Users/…`, `/cygdrive/c/…`) y UNC (`\\localhost\c$\…`, `\\?\UNC\…`) se tratan como el proyecto real; una herramienta con otro nombre (`Monitor`, `Shell`, una nueva) se evalúa como Bash, Write o Read según traiga una orden o una ruta; los comodines, las llaves, las variables y las sustituciones que podrían llegar a una ruta crítica o a un secreto se bloquean (`rm -rf .claude/*`, `$PWD/.claude`, `cat .en*`); `r\m`, `r^d`, `busybox`, `timeout 5`, `{ …; }`, `! …`, `bash <<< '…'`, `Start-Process`, `Invoke-Command`, `iex` y `wmic` ya no esconden el verbo; `wget -O`, `ed`, `vim`, `awk -i inplace`, `sponge`, `cp -r x/. .claude/`, `rsync`, `tar -C`, `unzip -d`, `xcopy` y `robocopy` se reconocen como escritura hacia carpetas críticas; el hook de Claude sin `CLAUDE_PROJECT_DIR` deduce la raíz de dónde está instalado y mide las rutas relativas desde el `cwd` del evento; nuevas lecturas sensibles (`.git-credentials`, `.pgpass`, `.kube/config`, `.docker/config.json`, `.config/gh/hosts.yml`, `.gnupg`, `.azure`, `.config/gcloud`) y patrones de secreto (`github_pat_`, `AIza`, `sk_live_`, `npm_`, JWT, `Bearer`, URL con credenciales, YAML). Medido: 0 falsos positivos en 2076 órdenes de la documentación. Límites abiertos documentados (variable que es toda la ruta, `base64 | sh`, `source`, `git apply`, `find -exec rm` general, `chmod`/`icacls`, secretos partidos). Los proyectos con hooks ya instalados conservan la copia vieja hasta `fragua update`. No verificado en ninguna herramienta distinta de Claude Code.
- **Camino ligero accesible (spec `2026-11-30-camino-ligero-accesible`, ADR-45 en propuesta).** Nueva `comprobar-sitio --declarar`: la persona sin terminal puede dejar su respuesta a una casilla de revisión en el chat del asistente; queda como declaración sin comprobar y sin firma (estado `declarado_en_chat`), nunca como confirmación ni como «lista», atada al contenido y con el texto literal. `--exigir-revision` no la admite salvo con `--aceptar-declaradas`. Cada error del informe trae «Cómo arreglarlo» en español llano. `status` recién instalado, `init` y `doctor` dicen el mismo siguiente paso y citan una guía que existe; `aprobar spec` sin estado sale con 1; nuevo `doctor --estricto`; `init` no avisa de la CLI ausente si hay otra señal de Claude Code. Nueva guía `docs/CAMINO-LIGERO.md`, enlazada desde el README y PRIMEROS-15. Límite: nada del código impide que un asistente use `--declarar` sin preguntar a la persona; solo las instrucciones. No verificado: comprensión por personas reales y que un asistente real respete la regla.
- **Windows primero (spec `2026-11-30-windows-primero`, ADR-43 en propuesta).** `fragua config set` y `config show <sección>` funcionan con archivos de configuración con finales de línea de Windows (CRLF) y los conservan; `doctor` aconseja `$env:` y `setx` en Windows en lugar de `export`. La documentación declara que Windows 10 y 11 es la única plataforma admitida, Linux experimental y macOS sin probar, solo en español, con instrucciones de instalación para Windows, y una prueba (`tests/alcance-plataforma.test.js`) impide afirmar compatibilidad con Linux o macOS sin matizarla. Verificado en Windows 11 con Docker Desktop (aislamiento real, 12 de 12). No verificado: rutas de más de 260 caracteres, Docker apagado de verdad, otras ediciones de Windows, perfiles con tilde y Git Bash con Claude Code real. Pendiente: los mensajes con `export` de `claude-hooks/context-manager.js`.
- **Guardián autónomo, segunda mitad (fase 6; spec `2026-11-29-guardian-autonomo`, borrador, ADR-39 en propuesta).** `init` y `update` copian el guardián a `.fragua/guardian/` en las herramientas con hook distintas de Claude Code y registran una orden que solo necesita `node` (sin `fragua` en el `PATH`); migran la orden vieja `fragua guardian evaluar`; `init` de Claude no cambia. `doctor` distingue los estados de la copia (sellada, vieja pero íntegra, alterada, ausente), ejecuta la orden registrada y comprueba `node` en el `PATH`. **Cambio de una regla vigente, propuesta pendiente del dueño (D4), en su propio commit y revertible:** si cualquiera de las fuentes de identidad (`FRAGUA_AGENTE`, `CLAUDE_AGENT_NAME`, `--agente`) nombra a un agente de solo lectura, rigen sus guardas; el aviso AG-01 nombra `--agente`. Spike con documentación de hooks por agente y directorio de trabajo en Copilot y Kiro. Documentación de límites del guardián autónomo. No verificado en ninguna herramienta distinta de Claude Code.
- **Alcance de esta versión (ADR-43, propuesta).** Esta versión se declara solo en español y solo para Windows; Linux queda experimental y macOS sin probar. La propuesta de que el job de Linux de la CI no bloquee queda pendiente del dueño: no se cambió la CI. La documentación se alineará con este alcance en un cambio posterior.
- **Guardián autónomo, primera mitad (fase 6; spec `2026-11-29-guardian-autonomo`, borrador, ADR-39 en propuesta).** El hook de las otras herramientas ya puede ejecutar una copia del guardián dentro del proyecto (`.fragua/guardian/`) con solo `node`, sin `fragua` en el `PATH`. Hay lista derivada de archivos, copia atómica, sello con sha256, `entrada.js` (`claude-hooks/guardian-entrada.js`) que falla cerrado ante una copia incompleta o alterada (una copia vieja pero íntegra funciona), `--agente`, órdenes con anclaje relativo o absoluto y un plugin de opencode anclado por su ubicación. `.fragua/guardian/` es ruta crítica. La lógica común vive en `claude-hooks/guardian-anfitrion.js` y `fragua guardian evaluar` conserva su comportamiento. `init` de Claude no cambia. **Aún no cableado:** `init`, `update` y `doctor` siguen con la orden `fragua guardian evaluar` (falta T7, T10 y T11). No verificado en ninguna herramienta real.
- **Fuente neutral: garantías de la adaptación (fase 6; spec `2026-11-29-fuente-neutral-comandos`, alternativa (a); ADR-40 en propuesta).** Nuevas pruebas fijan qué garantiza la adaptación a otras herramientas: en las once integraciones que no son Claude Code ninguna skill, comando ni rol conserva `Task(`, `TodoWrite`, `/effort`, ids `claude-*`, «Claude Code» ni cabeceras de Claude; los 24 residuos conocidos (10 de 79 artefactos) quedan declarados con cifra y un trinquete impide que crezcan; el fuente tiene un baseline de construcciones propias de Claude; y `init` para Claude copia `commands/`, `agents/` y `skills/` idénticos, por huella, a los del paquete. Las reglas de `adaptarCuerpo` pasan a un catálogo de datos (`core/instalacion/construcciones-claude.js`) sin cambiar la salida. Corrige dos frases que, tras la sustitución, afirmaban algo falso sobre otra herramienta (`sdd.construir` y `sdd.configurar`). `docs/ANFITRIONES.md` dice qué se garantiza, qué queda y que ninguna herramienta está probada. No hecho: catálogo por archivo (T8 a T10). No verificado: que lo adaptado funcione en una herramienta real.
- **Camino ligero para sitios estáticos, núcleo (fase 5; spec `2026-11-29-camino-ligero-sitio-estatico`, ADR-41 y ADR-42 en propuesta).** Un sitio con `index.html` y sin manifiesto se reconoce como estático. Nueva orden `fragua comprobar-sitio`: lee el sitio sin ejecutarlo, sin red y sin modelo; comprueba estructura básica, enlaces, imágenes y secretos, avisa de formularios y scripts externos y falla cerrado si la lectura es incompleta. El informe tiene nivel `manual-local`, dice «sin aprobación verificable», nunca se presenta como aislado y queda fuera de la cadena de evidencia. Las casillas de revisión humana se atan a la huella del contenido y caducan si el sitio cambia; marcarlas exige un terminal real. `--copia` guarda una copia de seguridad sin credenciales. No hay opción de publicar ni de borrar. No verificado: `forge run` de punta a punta, enlaces del sistema de archivos en esta Windows, umbrales de tamaño (propuestas) y la comprensión de una persona real.
- **Camino ligero: comandos, skills y modos (fase 5).** `/forge` ya no promete «yo me encargo del resto»: dice qué comprueba el sistema y qué tiene que mirar la persona, y enruta un sitio sencillo a `/sdd.crear-app` con la opción sitio estático. `modo-guiado` aclara qué cambia en ese camino. `vercel-deploy` pasa a ser la guía única de despliegue y `deploy-vercel` su alias; piden confirmación explícita antes de publicar o borrar y se detienen ante un error automático o una casilla pendiente (es una instrucción al asistente, no un control del código). `/sdd.modo` deja de reescribir `motor.modo` y de salir siempre con 1; `sesion.modo` se documenta como ajuste de texto sin efecto en el motor (ADR-42, propuesta). No verificado: despliegue real en Vercel y comprensión por una persona real.
- **Documentación de seguridad veraz (fase 4A del plan MVP; spec `2026-11-29-documentacion-veraz`, borrador).** `README.md`, `docs/hooks.md`, `SECURITY.md`, `docs/GARANTIAS-Y-LIMITES.md` y `docs/SEGURIDAD-PARA-NOTECNICOS.md` acotan «falla cerrado» a un evento ilegible, módulos que no cargan y un evento sin `tool_name`, y declaran los límites abiertos del guardián (`cat .en*`, `Glob`, `WebSearch` y `mcp__*` sin evaluar, `x=rm; $x`, `base64 | sh`, rutas construidas en un intérprete, `timeout`, `find -exec`, `CLAUDE.md` y `.mcp.json` escribibles, copias viejas hasta `fragua update`), la dependencia del `PATH`, el fallo abierto de Gemini, Codex y Windsurf (según su documentación, no verificado), la ausencia de guardián en Kiro, Zed y Goose y que sin Docker el código corre en el equipo. Nueva `tests/docs-sin-afirmaciones-retiradas.test.js`, que impide que vuelvan `npx forge`, `npx fragua`, subir el tope con `presupuesto.tope_usd`, `modo stub` y `C-07 abierto` en la documentación vigente.
- **Primeros pasos veraces (fase 4B).** Se retiran `npx fragua` y `npx forge` (el paquete no está publicado) y el servidor MCP se configura con `fragua mcp`. El tope de gasto se documenta como lo lee el código: 2,00 USD por defecto, `FRAGUA_BUDGET_USD` o `resume --presupuesto-extra` para subirlo y `presupuesto.tope_usd` solo para bajarlo. Sin clave, `run` y `resume` salen con 6. Se añaden la clave persistente con `setx`, el tope real en la consola del proveedor y la constitución provisional; `QUE-PASA-SI-FALLA.md` se reescribe sin afirmaciones sobre servicios no verificados; `referencia-cli.md` documenta el código 11. No verificado: `fragua mcp` desde un cliente MCP real en Windows y que el nombre del paquete siga libre en npm.
- **Guía desde cero y DOFA veraces (fase 4C).** Corrige las afirmaciones falsas de la reauditoría: D2 integrado, D13 por fixtures, doce motivos de pausa, cinco saltos con condición, dos caminos al éxito según `motor.mutacion`, tabla de códigos de salida completa, `init --help`, guardián endurecido con sus límites. Se retira el mapa de posicionamiento sin evidencia. El DOFA y el informe general conservan sus hallazgos y añaden «Actualización 2026-11-29». Los diagramas siguen sin renderizarse.
- **Turnos para todos los proveedores (fase 6.2; spec `2026-11-29-turnos-multiproveedor`).** Con `motor.implementador: turnos`, un proveedor que no admite herramientas ya no degrada en silencio: el implementador falla cerrado (`ErrorSinHerramientas`, evento `ciclo:implementador_sin_herramientas`) y `forge run` sale con el código 11 (`SALIDA_SIN_HERRAMIENTAS`, fuera de `SALIDA` hasta que el dueño acepte invertir el CA-006-02 de ADR-21 y `commands/sdd.implementar.md` tenga su fila; mientras tanto el comando lo trata como fallo). Se corrigen `configuration.md` y `QUICK-START.md`.
- **Diseños sin código (fase 6.1).** Especificaciones `2026-11-29-guardian-autonomo` y `2026-11-29-fuente-neutral-comandos`, y ADR-39 y ADR-40 en propuesta, con decisiones D1–D7 y D1–D5 para el dueño. No cambian comportamiento.
- **`doctor` sin falsas alarmas (fase 2D del plan MVP).** Con una integración que no es Claude Code ya no habla de `.claude/commands`, de `settings.json` ni de los hooks de `.claude`; los MCP opcionales ausentes, `CLAUDE_AGENT_NAME` ausente, `.sdd/estado.json` ausente y la comprobación `tests/hooks-contract.test.js` (que un paquete instalado por npm nunca tiene) pasan a información; una instalación limpia de Claude con clave da 0 problemas y ninguna línea ⚠ de ruido. Para las integraciones con hook, avisa de que `fragua guardian evaluar` depende de que `fragua` esté en el `PATH`. Lo accionable (Docker apagado, clave ausente, guardián roto o sin `settings.json` en Claude) sigue contando como problema.
- **Guardián endurecido: reglas (fase 1A del plan MVP; spec `2026-11-29-guardian-endurecimiento`, ADR-38 en propuesta).** En `core/evidencia/guardian-reglas.js`, que llega a las siete herramientas (los proyectos con hooks ya instalados conservan la copia vieja hasta `fragua update`):
  - Un comando de más de `MAX_TEXTO` (ahora 100 000 caracteres) se **bloquea** con un motivo explícito en lugar de recortarse y dejar sin analizar lo que viene después; `evaluarComando` sigue siendo aproximadamente lineal (93 ms con 99 000 caracteres).
  - **Agentes de solo lectura con lista blanca** (`permitidoParaSoloLectura`, `motivoSoloLectura`): solo pasan verbos de lectura y de prueba; instalar paquetes, ejecutar scripts, `curl -o` o `git config` se bloquean. El nombre del agente se normaliza (`normalizarNombreAgente`). Medido con las órdenes reales de `agents/*.md`: 79 de 87 pasan; las 8 que se bloquean son 4 escrituras de memoria de `arquitecto` y `critico` (contradicción previa de esos agentes) y 4 lecturas de `investigador` con `python -c`, `ruff` y `npx eslint`.
  - Nuevas rutas críticas: `.claude/agents`, `.claude/commands`, `.claude/skills` (el dueño las edita con `FORGE_EDITAR_GUARDIAN=1`); `CLAUDE.md` y `.mcp.json` siguen editables. Borrar, mover o enlazar una carpeta que contiene rutas críticas (`rm -rf .claude`, `Rename-Item .claude .claude2`) se bloquea.
  - Lecturas sensibles (`esLecturaSensible`: `.aws/credentials`, `.npmrc`, `.netrc`, `id_rsa*`, `.ssh/*`) separadas de los secretos de escritura; patrones de secretos ampliados (`buscarSecretoEnTexto`); los escapes `\uXXXX` se decodifican antes de buscar `spec_aprobado`.
  - Se bloquean `git config core.hooksPath`, `git -c core.hooksPath=`, `git checkout|restore|reset|rm|mv` sobre rutas críticas y la creación de enlaces (`ln`, `mklink`, `New-Item -ItemType Junction|SymbolicLink|HardLink`) hacia rutas críticas o indeterminadas.
  - Comillas ANSI-C (`$'\x72m'`), el cuerpo de un here-doc con apóstrofo, `eval`, `sh -c` con más de 4 niveles y la barra invertida con salto de línea ya no esquivan el análisis.
  - **Límites que siguen abiertos (`test.todo`, no son garantías):** `x=rm; $x -rf /`, `base64 -d | sh`, una ruta construida dentro de un intérprete (`'.claude/set'+'tings.json'`), `timeout 5 rm -rf /` y `find -exec rm`.
  - Falta adoptar estas funciones en el hook (fase 1B).
- **Pruebas que detectan (fase 3 del plan MVP; spec `2026-11-29-pruebas-que-detectan`).** `tests/garantias-documentadas.test.js` deja de ser vacua: el enlace de cada garantía debe ser el título de un `test()/it()/describe()` real, sin `skip` ni `todo`, con un `assert` en el cuerpo, y G1…Gn deben ser consecutivas (excepciones declaradas en el archivo); tiene su prueba de la prueba con fixtures que deben rechazarse. Nuevas: `limitarNivel` nunca supera el máximo ni sube un nivel inferior (antes invertirlo no lo detectaba nadie; es un control de gasto), `circuit-breaker-niveles`, guards `discovery→ir` y `design→spec` y el umbral de 10 caracteres del motivo de `--force`, informe duplicado por sha256, y asserts reales en las pruebas del candado. Cada una se comprobó mutando el código a mano. `tests/performance.test.js` se reescribió contra el código real con referencia relativa (mediana de repeticiones frente a un control; detecta degradaciones de orden cuadrático, no regresiones pequeñas) y se retiraron las mediciones de reimplementaciones locales. La prueba de enlace simbólico de `validarRuta` no se pudo verificar en esta Windows (se salta): falta Linux o la CI.
- **Instalación y primer paso (fase 2 del plan MVP).**
  - **`init` ya no deja sin guardián a quien tiene un `settings.json`.** Antes avisaba «ya existe — no se sobreescribe», no registraba los hooks y aun así imprimía «✅ FORGE instalado». Ahora `fusionarSettings` (`core/instalacion/fusionar-settings.js`, función pura) añade solo los hooks que faltan, conserva `permissions` y todo lo del usuario y es idempotente; un JSON ilegible no se toca. Si el guardián no queda registrado, `init` imprime «INSTALACIÓN INCOMPLETA», no dice «instalado» y sale con código 3 (constante `CODIGO_SALIDA_INSTALACION_INCOMPLETA`, valor por decidir). La plantilla de `settings.json` deja de copiar los permisos de desarrollo del propio repositorio.
  - **`init --help`, `update --help`, `verificar --help` y `ui --help` muestran su ayuda** en lugar de instalar 161 archivos, dar «Opción desconocida» o arrancar el panel. `fragua ui` arranca en Windows (`pathToFileURL`). `config get` y la instalación guardada se leen con finales de línea CRLF. La configuración MCP impresa ya no usa `npx forge`. `export` lee también `especificacion_activa`.
  - **Un comando propio del usuario ya no convierte `update` en instalación completa** (`perfilYaInstalado` compara con el catálogo).
  - **El primer paso ya no se detiene:** si falta la constitución, `/sdd.especificar` crea una provisional desde la plantilla, marcada «BORRADOR — sin ratificar» y con `[FECHA_RATIFICACION]` sin rellenar (no se ratifica nada). Se eliminan los `cat >> .sdd/estado.json` de `/sdd.planificar` y `/sdd.constitucion`, que dejaban JSON inválido; `/sdd.tareas` escribe `pipeline_step`; `/sdd.constitucion` escribe `constitucion_version` (sin tilde, como el resto del repositorio). `especificacion_activa` y `spec_activa` se leen en `project-memory`, `ui`, el esquema de `estado.json` y los comandos. Se retira de `/sdd.ayuda` la sintaxis `/sdd.implementar T003`.
  - Decisión pendiente del dueño: anclar a `$CLAUDE_PROJECT_DIR` los hooks `agent-memory`, `post-write-conventions` y `context-manager`; se descartó porque `guardian-cierre-c07` (CA-001-05) exige hoy la ruta relativa y no se puede probar sin Claude Code real.
- **Guardián: una ruta de Windows entre comillas dobles ya no lo evade (N1).** `segmentar` quitaba la barra invertida de cualquier `\X` dentro de comillas dobles, de modo que `Set-Content ".claude\settings.json" x`, `echo x > ".claude\settings.json"`, `Get-Content ".\.env"` y `Remove-Item -Recurse -Force "C:\Users"` se leían como rutas inexistentes y pasaban con salida 0 en las siete herramientas. Ahora la barra solo escapa `$`, `` ` ``, `"`, `\` y el salto de línea, como en Bash. Lo encontró un barrido de ataque y se comprobó con controles que sí bloqueaban; 20 pruebas nuevas (`tests/guardian-comillas-barra.test.js`). Los proyectos con hooks ya instalados conservan la copia vieja hasta `fragua update`.
- **Aprobar y avanzar con el estado que dejan los comandos `/sdd.*`.** Los comandos y los agentes escriben `especificacion_activa` en `.sdd/estado.json`; la puerta de aprobación, `fragua aprobar` y la cadena de evidencia leían solo `spec_activa`, así que `aprobar` decía «No hay spec activa» y `step plan`, `run` y `resume` se bloqueaban con «No se puede leer la spec» aunque la spec estuviera aprobada; la única salida era `--force`. Los tres leen ahora los dos nombres con una sola función (`specActivaDeEstado`). `aprobar` remite a `/sdd.especificar` (que sí está en el perfil esencial) en lugar de `/sdd.diseñar`, y sale con código 1 cuando no puede aprobar (antes salía con 0). Lo encontró una auditoría funcional independiente y se reprodujo ejecutándolo.
- **Hooks de Claude Code en proyectos CommonJS.** Los hooks instalados en `.claude/hooks/` son ESM; en un proyecto con `"type": "commonjs"` (lo que escribe `npm init -y`) Node los cargaba como CommonJS y fallaban con «Cannot use import statement outside a module». El guardián falla cerrado, así que justo después de `fragua init` quedaba bloqueada la herramienta. `init` escribe ahora `.claude/hooks/package.json` con `"type": "module"` (el `package.json` del proyecto no se toca). Lo encontró un crítico independiente de reproducibilidad y se comprobó a mano; hasta ahora ninguna prueba instalaba en un proyecto con `package.json`.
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
- **La CLI ya no recomienda `npx forge` ni `npx sdd-es`.** Son paquetes ajenos en npm; 53 menciones en la ayuda, los mensajes de error, los instaladores y `package.json` pasan a `fragua`. La orden `forge` sigue existiendo (retirada después: ver [docs/MIGRACION-5.0.md](docs/MIGRACION-5.0.md)).
- **Calidad de la documentación (texto y enlaces, sin cambios de código).** `npx forge` y `npx sdd-es` pasan a `npx fragua` en `docs/` y en la plantilla de incidencias; se corrigen seis anclas rotas; `.sdd/INDICE.md` recupera las columnas Plan, Tareas y Verif según lo que hay en disco, se ordena por fecha y pierde una línea en blanco que partía la tabla; una ruta citada que no existe (`core/evaluator-optimizer.js`) queda marcada como no verificada.

### Límites

- Ninguna herramienta distinta de Claude Code está probada en real. El guardián y la memoria en otras herramientas son opcionales (`--con-hooks`) y no se han probado en una herramienta real.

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
