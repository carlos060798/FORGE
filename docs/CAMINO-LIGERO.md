# Camino ligero: una página web sencilla, sin código que ejecutar

> **Fragua es experimental.** Es una beta pública experimental. No la uses para nada que no puedas perder.

> Tipo: Tutorial
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4. La orden `fragua comprobar-sitio` se ejecutó ese día en Windows 11, en una carpeta temporal nueva, con una página rota y con una corregida; `--responder` y `--marcar`, no: piden una persona. **No se ha probado** el camino completo con una persona ni con un asistente real en ninguna herramienta.

Esta guía es para ti si quieres una página web sencilla (para tus alumnos, para un negocio, para una presentación) y no quieres ni necesitas entender cómo funciona por dentro.

> **Estado honesto.** Hay cosas que funcionan y están probadas en un equipo con Windows, y cosas que **no están probadas con personas reales**. Más abajo está todo lo que no garantiza.

## Antes de empezar: qué necesitas

- **Windows.** Es el único sistema en el que esto se ha probado. En Linux es experimental, y macOS no se ha probado.
- **Un asistente de código** con su cuenta: Claude Code o Codex CLI, que son los dos para los que está pensada esta versión. Con otros es experimental; qué escribir en cada uno para empezar: [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta). Este camino no se ha probado con una persona ni con un modelo en ninguna herramienta.
- **Instalar Fragua.** La versión publicada es la 5.0.0-beta.3: `npm install -g fragua@beta`. Lo marcado con **(beta.4)** llega con la siguiente, preparada y sin publicar. No uses la 5.0.0-beta.1, que tiene un [problema de seguridad](../SECURITY.md#carpetas-ajenas). Fechas: la 5.0.0-beta.1 está en npm desde el 2026-12-07 (la 5.0.0-beta.3 desde el 2026-12-28; la 5.0.0-beta.4 aún no). Otras formas, también con doble clic: [INSTALAR.md](INSTALAR.md). Esto es lo más difícil para una persona sin experiencia, y por eso al principio conviene hacerlo con alguien que sepa.
- **No hacen falta** clave de ningún modelo ni Docker. Tu asistente sí puede ser de pago; eso depende de su empresa.

**Dónde se escribe cada cosa.** Cada paso lo dice. **CHAT** es la ventana de tu asistente, donde escribes con tus palabras. **TERMINAL** es la ventana de órdenes (PowerShell). Lo que es de una no funciona en la otra.

## Qué es

Fragua te ayuda, a través de tu asistente de código, a crear una carpeta con tu página (un archivo `index.html`, sus estilos y sus imágenes). En este camino **no se instala ni se ejecuta ningún programa de tu página**: es solo texto y la abre el navegador de tu equipo, como cualquier página que guardas en el escritorio.

Después, una orden llamada `fragua comprobar-sitio` **lee** la carpeta y te dice dos cosas separadas:

1. **Lo que comprobó el código:** que la página tiene lo básico, que los enlaces llevan a archivos que existen, que las imágenes no pesan demasiado y que no hay contraseñas o claves escritas dentro. También te avisa si un formulario manda lo que escribe la gente a otra empresa.
2. **Lo que tienes que mirar tú:** si se ve bien en un móvil, si los textos están bien, si tienes derecho a usar las imágenes. Eso el código no lo puede mirar.

Los archivos que la instalación de Fragua deja en la carpeta (por ejemplo `.claude/`, `.sdd/` o `AGENTS.md`) no cuentan como parte de tu página, y el informe los lista bajo **«No se contó como parte de tu sitio»**. En los de la instalación se buscan igualmente contraseñas y claves; dentro de `.sdd/`, del historial y de las dependencias no se mira. Si tu página usa algo de una carpeta de la herramienta, esa carpeta se revisa entera y el informe te avisa. Si subes la carpeta entera a internet, todo eso también se sube: sube solo tu página y sus archivos.

## Paso a paso

### 1. Pídele a tu asistente la página

**Dónde:** CHAT de tu asistente, abierto dentro de la carpeta de tu página.

Empieza con la palabra de inicio de tu herramienta (`/forge` en Claude Code, `$forge` en Codex CLI) y di, por ejemplo: «Quiero una página para mis alumnos con los horarios y un enlace a cada tarea».

**Qué deberías ver:** el asistente te dice si esto se hace por el camino ligero, te hace preguntas y escribe los archivos. Lo que responde depende del asistente: tu salida variará. La instalación por defecto basta: si le falta alguna orden, sus instrucciones le dicen cómo seguir sin ella.

Para verla en tu navegador, en la TERMINAL: `fragua abrir` **(beta.4)**, o doble clic en `index.html`. Cuando algo te guste, `fragua versiones guardar "Con fotos"` guarda un punto y `fragua volver 1` lo recupera **(beta.4)**.

### 2. Pide la comprobación

**Dónde:** CHAT (dile «Comprueba el sitio») o TERMINAL, en la carpeta de la página:

```bash
fragua comprobar-sitio
```

**Qué deberías ver:** un informe con estos apartados, en este orden: «COMPROBADO AUTOMÁTICAMENTE» con una línea «Resultado: PASA» o «Resultado: FALLA», «NO SE CONTÓ COMO PARTE DE TU SITIO», «REVISADO POR LA PERSONA», «PENDIENTE» con seis casillas, y una última línea «Estado: …». Tu salida variará según lo que tenga tu página.

Si dice **FALLA**, cada error trae una línea **«Cómo arreglarlo»** en palabras sencillas. Pídele al asistente que lo corrija y vuelve a comprobar.

### 3. Responde las casillas

Son preguntas como «Abrí el sitio en un móvil y se ve bien». Tienes estas formas:

- **Dónde: TERMINAL.** `fragua comprobar-sitio --responder` **(beta.4)**. Te enseña cada cosa y cómo mirarla, y te pregunta si la has comprobado («sí», «no» o «no lo sé») y qué viste («bien», «mal: qué falla» o «no lo sé»). Al final repasa tus respuestas y pide **un solo código**: «Para confirmar que eres una persona y has revisado esto, teclea el código: …». Escríbelo y pulsa Intro. Si no coincide, o si la página cambió mientras respondías, no se guarda nada y hay que repetir. «No» y «no lo sé» no cuentan como hechas: la casilla sigue pendiente y, cuando vuelvas a escribir la orden, solo te preguntará lo que falte. Tienes que responder tú, en una terminal de verdad (no sirve un agente, un guion ni la integración continua). Es la forma que cuenta como **«confirmada por ti»**. El nombre y lo que escribas quedan guardados en la carpeta `.sdd/sitio/` de tu proyecto.
- **Una sola casilla**, también en la TERMINAL: `fragua comprobar-sitio --marcar <casilla> --si --quien "Tu nombre"` (o `--no`). El nombre de cada casilla sale entre corchetes en el apartado «PENDIENTE», por ejemplo `abre-bien-en-el-movil`. Pide un código cada vez.
- **Dónde: CHAT**, si no usas terminal: tu asistente te preguntará cada casilla, una por una, y anotará lo que tú le digas. Eso queda como **«declarada por ti»**.

**Qué deberías ver:** al volver a comprobar, la casilla pasa de «PENDIENTE» a «REVISADO POR LA PERSONA». Tu salida variará.

### 4. Lee el estado final

**Dónde:** en el mismo informe. Antes de publicar, asegúrate de que no queda ninguna casilla pendiente y de que entiendes qué significa cada estado (abajo). `fragua preparar-publicacion` **(beta.4)** deja aparte una carpeta con solo tu página y te dice los pasos para subirla; no publica nada.

## Qué significan las palabras del informe

- **Sin aprobación verificable.** Nadie ha firmado ni aprobado esta página. El informe te dice lo que se comprobó, no que alguien la dé por buena.
- **Comprobado automáticamente.** Lo leyó el código con reglas fijas. No usa inteligencia artificial para decidir. Es una comprobación básica: no valida estándares.
- **Pendiente de revisión humana.** Lo automático pasa, pero falta que una persona mire lo que el código no puede mirar. No es un error.
- **Confirmada por ti (sin firma).** Respondiste tú, en una terminal. Tampoco es una firma: es tu respuesta guardada junto con la huella de lo que revisaste.
- **Declarada por ti en el chat (sin comprobar, sin firma).** Se lo dijiste a tu asistente y él lo anotó. **El programa no puede saber quién escribió esa respuesta:** vale tanto como la honestidad de quien la anotó. Por eso nunca cuenta como «lista» ni como una revisión comprobada. Si no estás de acuerdo con lo que quedó anotado, dilo y se corrige.
- **Caducada.** Cambiaste la página después de responder. Hay que volver a mirarla, porque lo que revisaste ya no es lo mismo.
- **Pendiente.** Todavía no has respondido esa casilla.

## Lo que NO garantiza

Esta guía no garantiza nada de lo siguiente, y el informe tampoco:

- **No garantiza que tu página esté perfecta.** La comprobación es básica, no es un examen oficial de calidad.
- **No garantiza que se vea bien en tu móvil ni en tu navegador.** Eso lo tienes que abrir y mirar tú.
- **No garantiza que alguien haya aprobado tu página.** Todos los informes dicen **«sin aprobación verificable»**: ninguna persona los firma ni los aprueba.
- **No publica tu página ni la borra.** Esas dos cosas las haces tú; si le pides ayuda al asistente, que te pida permiso antes depende de cómo esté configurada tu herramienta, no de Fragua.
- **No protege tus datos si tú los escribes en la página.** Si hay nombres de menores, fotos o datos personales, las casillas de revisión te lo preguntan, pero la decisión es tuya.

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| «Resultado: FALLA» y «Estado: CON ERRORES: corrige los errores antes de publicar.» | La página tiene un error que el código sabe ver | Lee la línea «Cómo arreglarlo» de cada error. Si no la entiendes, pídele al asistente que te la explique con un ejemplo |
| «Falta la página de inicio (index.html) en la carpeta del sitio.» | La orden se ejecutó en una carpeta que no es la de tu página, o la página tiene otro nombre | Ve a la carpeta de la página, o di cuál es: `fragua comprobar-sitio <carpeta>` |
| «No existe la carpeta del sitio: <carpeta>» | El nombre de la carpeta está mal escrito | Corrígelo |
| «Esto lo responde una persona en un terminal real, y (…) No se guardó nada.» | La casilla se intentó responder o marcar desde el asistente, desde un guion o en integración continua | Hazlo tú en la TERMINAL, o usa la forma del CHAT del paso 3 |
| «El código no coincide o no hubo respuesta (cambia en cada intento). No se guardó nada.» | Se tecleó mal el código o no se escribió nada | Repite la orden y teclea el código nuevo |
| La orden `fragua` no existe en tu equipo | Fragua no está instalada o la terminal no la encuentra | Pide ayuda para la instalación: [INSTALAR.md](INSTALAR.md) |
| PowerShell dice que la ejecución de scripts está deshabilitada | Windows no deja a PowerShell abrir esa orden tal cual | Escribe `fragua.cmd` en lugar de `fragua` |
| No tienes terminal | — | Usa la forma del CHAT del paso 3 |

La orden sale con código 0 si lo automático pasa, 1 si falla y 2 si no se pudo ejecutar o se usó mal.

Si sigues atascado, esta guía no puede sustituir a una persona que te acompañe: el camino ligero está pensado para quien trabaja con ayuda al principio.

## Otro recorrido corto: el cambio pequeño

Si es un fallo suelto, hay uno más corto todavía: `fragua defecto` **(beta.4)**, con un documento, una prueba que lo reproduce y tu firma. Si es un cambio que ya está hecho, `fragua comprobar` dice si las pruebas lo demuestran.

Para un cambio acotado en un proyecto con código (una corrección, un campo más, un texto), Fragua puede proponer el recorrido «cambio pequeño» y tú decides. Se escribe una especificación corta con la línea `Recorrido: cambio pequeño`, un plan de pocas líneas y las tareas; se omiten la idea por separado y los documentos de diseño que no cambien. Lo confirmas al firmar: si la línea se pone o se quita, hay que firmar otra vez. No se ha probado con personas. Escribir menos documentos es una instrucción al asistente: ningún código lo hace ni lo comprueba.

Conserva:

- La firma de la persona sobre la especificación, el plan y las tareas antes de construir.
- Cada prueba falla antes del cambio y pasa después.
- El mismo tope de gasto.
- El guardián con las mismas reglas.
- El informe sigue diciendo lo que no se comprobó.

## Próximos pasos

1. Qué hace Fragua por dentro y qué no: [PARA-NO-TECNICOS.md](PARA-NO-TECNICOS.md).
2. Qué queda escrito en tu equipo y cómo se borra: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).
3. Quitar Fragua: [DESINSTALAR.md](DESINSTALAR.md).

Límites: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).
