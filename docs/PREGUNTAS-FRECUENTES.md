# Preguntas frecuentes

> Tipo: Explicación
> Última revisión: 2026-12-03
> Respuestas cortas con enlace al documento que manda. Los términos, en [GLOSARIO.md](GLOSARIO.md); los fallos concretos, en [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## ¿Reduce las alucinaciones?

No las detecta. Hace que un error en el código no pase sin que una prueba escrita por otro rol lo atrape, mide en parte si las pruebas son capaces de atraparlo (mutación) y te pide revisar cuando no puede decidir. Es contención, no detección.

## ¿Puedo usarlo sin Docker?

El ciclo aislado no: `fragua run` termina con código 4. El modo clásico ejecuta en tu equipo, sin aislamiento, y solo si lo pides en la orden. Un nivel intermedio sin Docker está especificado y no implementado. Para una página web estática existe el [camino ligero](CAMINO-LIGERO.md), que no ejecuta nada.

## ¿Puedo verlo funcionar sin clave ni gasto?

Sí: `node scripts/demostracion.mjs`, desde una copia del proyecto. Las respuestas son fijas, así que enseña el recorrido, no la calidad de ningún modelo. Necesita Docker para el ciclo.

## ¿Funciona con OpenAI, Ollama o Gemini?

El código está y pasa la misma batería de conformidad contra servidores falsos. Solo Anthropic se ha probado con llamadas reales. Fragua no elige proveedor por ti: sin ninguna señal, se detiene ([configuration.md](configuration.md)).

## ¿Funciona en Cursor, Codex, Copilot u otras herramientas?

`fragua init --integracion <clave>` genera la instalación de cada una. Ninguna está probada de extremo a extremo con un modelo; con dos se comprobó sin modelo que descubren lo instalado ([ANFITRIONES.md](ANFITRIONES.md)). El motor (`run`, `verificar`, servidor de herramientas) no depende de la herramienta.

## ¿Cuánto cuesta una tarea?

El tope por defecto es 2 USD por sesión. Las ejecuciones registradas con modelo real fueron tareas pequeñas y baratas ([PUBLICO-OBJETIVO.md](PUBLICO-OBJETIVO.md)), pero **el gasto calculado no se ha comparado con una factura**. Pon además un límite en la cuenta del proveedor.

## ¿Puedo aprobar la especificación desde el chat?

No. `fragua aprobar spec` exige un terminal interactivo y teclear un código. El avance se puede forzar con una orden expresa, que no es una aprobación.

## ¿Qué pasa si el modelo intenta leer mi archivo de secretos?

En el ciclo, la lectura se veta y queda anotada. En la conversación con tu herramienta, el guardián frena muchas formas de leerlo, no todas: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md). La contención real es no dar el secreto al agente.

## ¿Qué diferencia hay entre `fragua verificar` y `/sdd.verificar`?

La orden es código determinista: ejecuta las pruebas aisladas sin modelo. La segunda es una petición a un agente para que contraste el código con los criterios de la especificación; su resultado es un juicio de modelo.

## ¿Qué diferencia hay entre la medición por mutación y la habilidad `mutation-detector`?

La medición altera el código y ejecuta las pruebas (`core/ciclo/mutacion.js`). La habilidad agrupa los cambios de archivos que anotó el hook de memoria.

## ¿Por qué está en español?

Es un principio de la constitución del proyecto: identidad del producto y lengua de sus usuarios. Los documentos de entrada tienen traducción al inglés, sin revisar por una persona; hay una propuesta de hacerlos bilingües sin aprobar.

## ¿Es seguro ejecutarlo sobre un repositorio que no conozco?

El diseño reduce el riesgo (el archivo del proyecto no manda sobre lo que te protege, las pruebas van aisladas, el estado va sellado), pero no es recomendable: el núcleo del sistema es compartido con el contenedor y preparar las dependencias usa red.
