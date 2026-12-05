# ADR-62: Arnés de evals con calificadores por código de salida

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Aceptada por el dueño en conversación el 2026-12-03 («recomendaciones», sobre el plan de cierre); anotada por Claude.
> Fecha: 2026-12-02
> Spec relacionada: 2026-12-04-evals-propias (brecha P-05)
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

No hay forma de saber si un cambio en las instrucciones de la metodología, o de modelo, mejora o empeora el trabajo. La constitución exige que lo que dirige el flujo salga de códigos de resultado y no del juicio de un modelo (Principio VI), que toda sesión con modelo tenga tope de gasto (Principio VIII) y que el código generado no se ejecute en el equipo anfitrión (Principio V).

## Decisión (propuesta)

1. Las evals viven en `evals/`, fuera del paquete publicado: son una herramienta de quien mantiene el marco. Se lanzan con `npm run evals`; no se añade ningún comando a la interfaz pública.
2. Cada tarea es una carpeta de datos (enunciado, partida, calificador, solución correcta y solución defectuosa). El calificador es un programa y decide por código de salida. No hay calificador con modelo.
3. La unidad es **una llamada al modelo** con el texto de un agente, comando o skill como instrucciones, y la salida se aplica con el mismo protocolo de archivos y las mismas reglas de rutas y contenido que el ciclo verificado. No se recorre el ciclo entero.
4. Los calificadores que ejecutan código van, con la salida de un modelo, dentro del entorno aislado de `forge verificar`. La ejecución directa existe solo para la autocomprobación, con las soluciones del propio repositorio, y no hay opción que la active en una medición.
5. El gasto usa el libro común (`core/libro-costos.js`) y además reserva: no se inicia una llamada cuyo coste máximo estimado (entrada a un token por cada 3 caracteres, salida igual al máximo pedido) no quepa en lo que queda.
6. La línea base es un archivo por versión del marco, proveedor y modelo, con una huella por tarea. Solo la produce una medición completa con un proveedor real. La regresión es una caída de la proporción de aciertos de una tarea mayor que el margen (0,34 por defecto).

## Alternativas consideradas

- **A. Evaluar el ciclo completo (`fragua run`) en cada tarea**: más fiel, pero cada intento cuesta varias llamadas, exige el entorno aislado incluso para las tareas de documentos y mezcla el efecto de las instrucciones con el del router. Puede añadirse como otra clase de tarea.
- **B. Calificar con un modelo**: rechazada (Principio VI) y no repetible.
- **C. Un marco de evals externo**: rechazada (Principio IV).
- **D. Comando `fragua evals`**: rechazada por ahora: amplía la interfaz pública para algo que solo usa quien mantiene el marco.

## Consecuencias

- Una llamada por intento no mide conversaciones, herramientas ni el trabajo entre roles.
- El calificador y el código del intento comparten proceso en las tareas de ejecución: no resiste a un modelo adversario que quiera engañarlo. La protección del equipo es el entorno aislado.
- Con 3 intentos el ruido es alto; el margen por defecto evita alarmas por un solo intento y puede ocultar caídas pequeñas.
- La estimación de entrada puede quedarse corta con textos muy densos; el libro sigue deteniendo la ejecución en la llamada siguiente.
- Los calificadores estáticos juzgan texto con expresiones: miden el fallo concreto que dio origen a la tarea, no la calidad general del documento.

## Cumplimiento de la constitución

Principios IV, V, VI y VIII según lo anterior. Principio XI: no se ha medido ningún modelo real; el resultado de la autocomprobación no es una medida de calidad.
