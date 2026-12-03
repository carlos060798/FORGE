# Especificación: el asistente guiado lee las respuestas en cualquier sistema

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: brecha C-01 del plan maestro del 2026-12-02; specs `2026-11-27-asistente-guiado-multiplataforma` (de la que toma los criterios) y `2026-11-27-modos-de-riesgo-y-persona` (CA-009-04)

## 1. Contexto y motivación

La instalación guiada es la puerta de entrada de quien no programa y hoy no funciona en Windows: no lee lo que la persona escribe, contesta por ella la primera opción de cada pregunta sin decirlo y, además, una de las respuestas no llega a la configuración.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** Cada pregunta lee su propia línea de la entrada, en cualquier sistema operativo, con teclado o con una tubería. Varias líneas seguidas contestan varias preguntas en orden.
- **CA-001-02** Una respuesta vacía toma la opción por defecto que la pregunta muestra. Una respuesta no válida se vuelve a preguntar; a la tercera, el asistente termina con error sin escribir nada en el proyecto.
- **CA-001-03** Si la entrada se cierra antes de la última pregunta (sin terminal, tubería vacía o a medias), termina con error, dice cómo instalar sin preguntas y no escribe nada ni completa respuestas.
- **CA-001-04** La instalación sin asistente no lee la entrada.
- **CA-002-01** El asistente hace seis preguntas de riesgo en lenguaje llano y una séptima, opcional, sobre si la persona programa. La séptima no cambia el modo recomendado.
- **CA-002-02** «No sé» produce exactamente la misma recomendación que «sí».
- **CA-002-03** Si lo usa alguien más, o hay datos de personas, pagos, cuentas o borrado de datos que importan, la recomendación es al menos «MVP serio»; en caso contrario, «herramienta personal». Nunca recomienda un boceto ni los niveles que Fragua no cubre; cuando las respuestas apuntan más arriba, lo dice y dice qué hacer fuera de Fragua.
- **CA-002-04** La recomendación se explica en una frase que nombra sus causas, y es determinista: sin modelo, red ni claves.
- **CA-003-01** La persona confirma la recomendación o elige otro nivel igual o mayor; no se ofrece ninguno menor. Un proyecto que ya declaraba un nivel mayor no baja.
- **CA-003-02** El nivel elegido queda en la configuración del proyecto; las respuestas de opción cerrada quedan registradas en el proyecto; la respuesta sobre programar queda solo en el estado del usuario.
- **CA-003-03** Las tres preguntas anteriores (perfil de trabajo, equilibrio calidad y coste, modo de sesión) siguen, después de las de riesgo, y cada una deja su elección en la configuración sin dañar la sección del modo.

## 3. Fuera de alcance

Detectores nuevos; traducción de las preguntas; asistente gráfico; probar con personas.

## 4. Decisiones tomadas por delegación (pendientes de ratificar)

1. La opción por defecto de cada pregunta de riesgo es la que más protege («no sé» donde existe); aceptar todo con Enter recomienda «MVP serio».
2. Responder «sí, a diario» a la séptima pregunta fija la persona «experto», que instala todas las órdenes; la propia opción lo dice.
3. La pregunta sobre cómo trabajar escribe ahora la clave de perfil de la configuración. Antes escribía una clave que no existe y la respuesta se perdía.
