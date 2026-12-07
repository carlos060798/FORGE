# Preguntas frecuentes

> Tipo: Explicación
> Última revisión: 2026-12-06 (las preguntas de instalar, actualizar, quitar y datos, contra el código y con las órdenes ejecutadas en Windows 11; el resto, 2026-12-03)
> Respuestas cortas con enlace al documento que manda. Los términos, en [GLOSARIO.md](GLOSARIO.md); los fallos concretos, en [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

> **Fragua es experimental**: una beta pública experimental hecha por una sola persona. No es para producción ni para equipos que necesiten garantías.

## ¿Para quién es y con qué herramientas?

Para una persona que ya usa una herramienta de código en terminal, sabe leer una salida de pruebas y acepta que es una beta. Las herramientas objetivo son **Claude Code y Codex CLI**, con Windows 10 u 11 como referencia. Las demás (Gemini CLI, Antigravity, Cursor, Copilot, Windsurf, opencode, Kiro, Zed, Goose y la genérica) son experimentales o no se han probado en una sesión real. Ninguna, tampoco las dos objetivo, está probada de extremo a extremo con un modelo ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

## ¿Cómo se instala, se actualiza y se quita?

- Instalar: [INSTALAR.md](INSTALAR.md). Mientras el paquete no esté en npm (`npm view fragua version` responde `E404`), desde el repositorio clonado.
- Actualizar: [ACTUALIZAR.md](ACTUALIZAR.md). `fragua update` no descarga nada: vuelve a copiar al proyecto lo que trae el paquete instalado, y sobrescribe sin avisar los archivos de Fragua que hayas editado.
- Quitar: [DESINSTALAR.md](DESINSTALAR.md). `fragua desinstalar` enseña qué quitaría y `--confirmar` lo hace; no toca `.sdd/`. Verificado solo en Windows.

## ¿Qué datos míos guarda y a dónde van?

No hay un servidor de Fragua. No envía telemetría por su cuenta; existe una exportación de trazas que solo se activa con `FRAGUA_OTEL` en tu entorno. Lo que sale de tu equipo son las llamadas al proveedor de modelos que tú configures, con tu clave, y lo que envíe tu herramienta de código. En `.sdd/` quedan registros con tu nombre, tu correo de Git y tu usuario del sistema; `.sdd/verificaciones/` no se excluye de Git. Detalle y cómo se borra: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).

## ¿Hace falta tener `fragua` en el PATH?

Sí, para algo más que la terminal: parte de las órdenes y skills instaladas la llaman por su nombre y el servidor MCP declarado es `fragua mcp`. `fragua doctor` dice cuántas fallarían sin ella. El guardián no la necesita. En Windows la orden global es un `.cmd`; que cada herramienta lo lance no está verificado ([INSTALAR.md](INSTALAR.md)).

## ¿Reduce las alucinaciones?

No las detecta. Busca que un error en el código lo atrape una prueba escrita por otro rol (no lo asegura: depende de lo que cubran esas pruebas), mide en parte si las pruebas son capaces de atraparlo (mutación) y te pide revisar cuando no puede decidir. Es contención, no detección.

## ¿Puedo usarlo sin Docker?

Sí, si lo eliges tú. Docker es opcional: si la especificación que apruebas dice `pruebas_en: equipo`, las pruebas del ciclo corren en tu equipo, sin aislamiento; con `pruebas_en: docker` o sin el campo hace falta Docker, y sin él sale con código 4. El modo clásico también ejecuta en tu equipo, sin aislamiento, y solo si lo pides en la orden. `aislado-so` (bubblewrap en Linux, sandbox-exec en macOS) está escrito, pero nunca se ha ejecutado en Linux ni en macOS ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Para una página web estática existe el [camino ligero](CAMINO-LIGERO.md), que no ejecuta nada.

## ¿Puedo verlo funcionar sin clave ni gasto?

Sí: `node scripts/demostracion.mjs`, desde una copia del proyecto. Las respuestas son fijas, así que enseña el recorrido, no la calidad de ningún modelo. Necesita Docker para el ciclo.

## ¿Funciona con OpenAI, Ollama o Gemini?

El código está y pasa la misma batería de conformidad contra servidores falsos. Solo Anthropic se ha probado con llamadas reales. Fragua no elige proveedor por ti: sin ninguna señal, se detiene ([configuration.md](configuration.md)).

## ¿Funciona en Cursor, Codex, Copilot u otras herramientas?

`fragua init --integracion <clave>` genera la instalación de cada una. Codex CLI es, con Claude Code, herramienta objetivo de esta beta; las demás son experimentales. Ninguna está probada de extremo a extremo con un modelo; con dos se comprobó sin modelo que descubren lo instalado ([ANFITRIONES.md](ANFITRIONES.md)). El motor (`run`, `verificar`, servidor de herramientas) no depende de la herramienta.

## ¿Cuánto cuesta una tarea?

No hay un coste por tarea que anunciar. El tope por defecto es 2 USD por sesión, calculado sobre una estimación propia. Las ejecuciones registradas con modelo real fueron pruebas sueltas, y **el gasto calculado no se ha comparado con una factura**. El uso con modelo se paga aparte de la suscripción de tu herramienta, con tu clave. Pon además un límite en la cuenta del proveedor.

## ¿Puedo aprobar la especificación desde el chat?

No. `fragua aprobar spec` exige un terminal interactivo y teclear un código. El avance se puede forzar con una orden expresa, que no es una aprobación.

## ¿Qué pasa si el modelo intenta leer mi archivo de secretos?

En el ciclo, la lectura se veta y queda anotada. En la conversación con tu herramienta, el guardián reconoce algunas formas de leerlo, no todas, y ninguna herramienta se ha visto bloquear dentro de una sesión real: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md). La contención real es no dar el secreto al agente.

## ¿Qué diferencia hay entre `fragua verificar` y `/sdd.verificar`?

La orden es código determinista: ejecuta las pruebas aisladas sin modelo. La segunda es una petición a un agente para que contraste el código con los criterios de la especificación; su resultado es un juicio de modelo.

## ¿Qué diferencia hay entre la medición por mutación y la habilidad `mutation-detector`?

La medición altera el código y ejecuta las pruebas (`core/ciclo/mutacion.js`). La habilidad agrupa los cambios de archivos que anotó el hook de memoria.

## ¿Por qué está en español?

Es un principio de la constitución del proyecto: identidad del producto y lengua de sus usuarios. Los documentos de entrada tienen traducción al inglés, sin revisar por una persona; hay una propuesta de hacerlos bilingües sin aprobar.

## ¿Es seguro ejecutarlo sobre un repositorio que no conozco?

No. El diseño reduce el riesgo (el archivo del proyecto no manda sobre el tope de gasto ni sobre el guardián, las pruebas pueden ir aisladas en Docker, el estado va sellado), pero no es recomendable: el núcleo del sistema es compartido con el contenedor y preparar las dependencias usa red.
