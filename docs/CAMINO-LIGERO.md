# Camino ligero: una página web sencilla, sin código que ejecutar

Esta guía es para ti si quieres una página web sencilla (para tus alumnos, para un negocio, para una presentación) y no quieres ni necesitas entender cómo funciona por dentro.

> **Estado honesto.** Esto es una versión en desarrollo. Hay cosas que funcionan y están probadas en un equipo con Windows, y cosas que **no están probadas con personas reales**. Más abajo está todo lo que no garantiza.

## Qué es

Fragua te ayuda, a través de tu asistente de código, a crear una carpeta con tu página (un archivo `index.html`, sus estilos y sus imágenes). En este camino **no se instala ni se ejecuta ningún programa**: tu página es solo texto y la abre el navegador de tu equipo, como cualquier página que guardas en el escritorio.

Después, una orden llamada `fragua comprobar-sitio` **lee** la carpeta y te dice dos cosas separadas:

1. **Lo que comprobó el código:** que la página tiene lo básico, que los enlaces llevan a archivos que existen, que las imágenes no pesan demasiado y que no hay contraseñas o claves escritas dentro. También te avisa si un formulario manda lo que escribe la gente a otra empresa.
2. **Lo que tienes que mirar tú:** si se ve bien en un móvil, si los textos están bien, si tienes derecho a usar las imágenes. Eso el código no lo puede mirar.

Los archivos que la instalación de Fragua deja en la carpeta (por ejemplo `.claude/`, `.sdd/` o `AGENTS.md`) no cuentan como parte de tu página, y el informe los lista bajo **«No se contó como parte de tu sitio»**. En los de la instalación se buscan igualmente contraseñas y claves; dentro de `.sdd/`, del historial y de las dependencias no se mira. Si tu página usa algo de una carpeta de la herramienta, esa carpeta se revisa entera y el informe te avisa. Si subes la carpeta entera a internet, todo eso también se sube: sube solo tu página y sus archivos.

## Lo que NO garantiza

Esta guía no garantiza nada de lo siguiente, y el informe tampoco:

- **No garantiza que tu página esté perfecta.** La comprobación es básica, no es un examen oficial de calidad.
- **No garantiza que se vea bien en tu móvil ni en tu navegador.** Eso lo tienes que abrir y mirar tú.
- **No garantiza que alguien haya aprobado tu página.** Todos los informes dicen **«sin aprobación verificable»**: ninguna persona los firma ni los aprueba.
- **No publica tu página ni la borra.** Esas dos cosas las haces tú, y cualquier ayuda que te dé el asistente te pedirá permiso antes.
- **No protege tus datos si tú los escribes en la página.** Si hay nombres de menores, fotos o datos personales, las casillas de revisión te lo preguntan, pero la decisión es tuya.

## Antes de empezar: qué necesitas

- **Windows.** Es el único sistema en el que esto se ha probado. En Linux es experimental, y macOS no se ha probado.
- **Un asistente de código** (por ejemplo, Claude Code, Codex o Gemini CLI) con su cuenta. Qué escribir en cada uno para empezar: [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta). Este camino no se ha probado con una persona ni con un modelo en ninguna herramienta.
- **Instalar Fragua.** Todavía no está publicado como paquete que se instale con una sola orden: hoy se instala desde una copia del repositorio. Esto es lo más difícil para una persona sin experiencia, y por eso al principio conviene hacerlo con alguien que sepa.

## Paso a paso

1. **Pídele a tu asistente la página.** Empieza con la palabra de inicio de tu herramienta (casi siempre `/forge`) y di, por ejemplo: «Quiero una página para mis alumnos con los horarios y un enlace a cada tarea». El asistente te dirá si esto se hace por el camino ligero. La instalación por defecto basta: si le falta alguna orden, sus instrucciones le dicen cómo seguir sin ella.
2. **Pide la comprobación.** Dile: «Comprueba el sitio». El asistente ejecutará `fragua comprobar-sitio`. Lee el informe: si dice **FALLA**, cada error trae una línea **«Cómo arreglarlo»** en palabras sencillas. Pídele al asistente que lo corrija y vuelve a comprobar.
3. **Responde las casillas.** Son preguntas como «¿Abriste el sitio en un móvil y se ve bien?». Tienes dos formas:
   - **Con una terminal** (la ventana negra de comandos): `fragua comprobar-sitio --marcar <casilla> --si --quien "Tu nombre"`. Es la forma que cuenta como **«confirmada por ti»**.
   - **Solo en el chat**, si no usas terminal: tu asistente te preguntará cada casilla, una por una, y anotará lo que tú le digas. Eso queda como **«declarada por ti»**.
4. **Lee el estado final** del informe. Antes de publicar, asegúrate de que no queda ninguna casilla pendiente y de que entiendes qué significa cada estado (abajo).

## Qué significan las palabras del informe

- **Sin aprobación verificable.** Nadie ha firmado ni aprobado esta página. El informe te dice lo que se comprobó, no que alguien la dé por buena.
- **Comprobado automáticamente.** Lo leyó el código con reglas fijas. No usa inteligencia artificial para decidir.
- **Confirmada por ti (sin firma).** Respondiste tú, en una terminal. Tampoco es una firma: es tu respuesta guardada junto con la huella de lo que revisaste.
- **Declarada por ti en el chat (sin comprobar, sin firma).** Se lo dijiste a tu asistente y él lo anotó. **El programa no puede saber quién escribió esa respuesta:** vale tanto como la honestidad de quien la anotó. Por eso nunca cuenta como «lista» ni como una revisión comprobada. Si no estás de acuerdo con lo que quedó anotado, dilo y se corrige.
- **Caducada.** Cambiaste la página después de responder. Hay que volver a mirarla, porque lo que revisaste ya no es lo mismo.
- **Pendiente.** Todavía no has respondido esa casilla.

## Si algo sale mal

- **El informe dice FALLA.** Lee la línea «Cómo arreglarlo» de cada error. Si no la entiendes, pídele al asistente que te la explique con un ejemplo.
- **La orden `fragua` no existe en tu equipo.** Fragua no está instalada o la terminal no la encuentra. Pide ayuda para la instalación.
- **No tienes terminal.** Usa la forma «solo en el chat» del paso 3.

Si sigues atascado, esta guía no puede sustituir a una persona que te acompañe: el camino ligero está pensado para quien trabaja con ayuda al principio.
