# Preguntas frecuentes

> Tipo: Explicación
> Última revisión: 2026-12-30 (para quién es, Docker, gasto y las preguntas de la 5.0.0-beta.4); antes, 2026-12-06 (las preguntas de instalar, actualizar, quitar y datos, contra el código y con las órdenes ejecutadas en Windows 11; el resto, 2026-12-03)
> Respuestas cortas con enlace al documento que manda. Los términos, en [GLOSARIO.md](GLOSARIO.md); los fallos concretos, en [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

> **Fragua es experimental**: una beta pública experimental hecha por una sola persona. No es para producción ni para equipos que necesiten garantías.

## ¿Para quién es y con qué herramientas?

Para dos públicos que aceptan que es una beta: quien programa y ya usa una herramienta de código en terminal, y quien no programa y quiere una página web sencilla con ayuda para instalar. No se ha probado con personas de ninguno de los dos. Las herramientas objetivo son **Claude Code y Codex CLI**, con Windows 10 u 11 como referencia. Las demás (Gemini CLI, Antigravity, Cursor, Copilot, Windsurf, opencode, Kiro, Zed, Goose y la genérica) son experimentales o no se han probado en una sesión real. Ninguna, tampoco las dos objetivo, está probada de extremo a extremo con un modelo ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

## ¿Cómo se instala, se actualiza y se quita?

- Instalar: [INSTALAR.md](INSTALAR.md). En npm está la 5.0.0-beta.3 (`npm install -g fragua@beta`); la beta.4, desde el repositorio. Si tienes la 5.0.0-beta.1, cámbiala: tiene un [problema de seguridad](../SECURITY.md#carpetas-ajenas).
- Actualizar, y qué cambia en la beta.4: [ACTUALIZAR.md](ACTUALIZAR.md). `fragua update` no descarga nada: vuelve a copiar al proyecto lo que trae el paquete instalado, y sobrescribe sin avisar los archivos de Fragua que hayas editado.
- Quitar: [DESINSTALAR.md](DESINSTALAR.md). `fragua desinstalar` enseña qué quitaría y `--confirmar` lo hace; no toca `.sdd/`. Verificado solo en Windows.

## ¿Qué datos míos guarda y a dónde van?

No hay un servidor de Fragua. No envía telemetría por su cuenta; existe una exportación de trazas que solo se activa con `FRAGUA_OTEL` en tu entorno. Lo que sale de tu equipo son las llamadas al proveedor de modelos que tú configures, con tu clave o tu suscripción, y lo que envíe tu herramienta de código. En `.sdd/` quedan registros con tu nombre, tu correo de Git y tu usuario del sistema; `.sdd/verificaciones/` no se excluye de Git. Detalle y cómo se borra: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).

## ¿Hace falta tener `fragua` en el PATH?

Sí, para algo más que la terminal: parte de las órdenes y skills instaladas la llaman por su nombre y el servidor MCP declarado es `fragua mcp`. `fragua doctor` dice cuántas fallarían sin ella. El guardián no la necesita. En Windows la orden global es un `.cmd`; que cada herramienta lo lance no está verificado ([INSTALAR.md](INSTALAR.md)).

## ¿Reduce las alucinaciones?

No las detecta. Busca que un error en el código lo atrape una prueba escrita por otro rol (no lo asegura: depende de lo que cubran esas pruebas), mide en parte si las pruebas son capaces de atraparlo (mutación) y te pide revisar cuando no puede decidir. Es contención, no detección.

## ¿Puedo usarlo sin Docker?

Sí, si lo eliges tú. Docker es opcional: si la especificación que apruebas dice `pruebas_en: equipo`, las pruebas del ciclo corren en tu equipo, sin aislamiento; con `pruebas_en: docker` o sin el campo hace falta Docker, y sin él sale con código 4. `fragua comprobar` usa Docker; con `--sin-aislar` (beta.4) corre en tu equipo, con tus permisos y con red, y lo confirmas tú cada vez con un código. `fragua verificar` exige Docker. `aislado-so` (bubblewrap en Linux, sandbox-exec en macOS) está escrito, pero nunca se ha ejecutado en Linux ni en macOS ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Para una página web estática existe el [camino ligero](CAMINO-LIGERO.md), que no ejecuta nada.

## ¿Puedo verlo funcionar sin clave ni gasto?

Sí: `node scripts/demostracion.mjs`, desde una copia del proyecto. Las respuestas son fijas, así que enseña el recorrido, no la calidad de ningún modelo. Necesita Docker para el ciclo.

## ¿Funciona con OpenAI, Ollama o Gemini?

El código está y pasa la misma batería de conformidad contra servidores falsos. Solo Anthropic se ha probado con llamadas reales. Fragua no elige proveedor por ti: sin ninguna señal, se detiene ([configuration.md](configuration.md)).

## ¿Funciona en Cursor, Codex, Copilot u otras herramientas?

`fragua init --integracion <clave>` genera la instalación de cada una. Codex CLI es, con Claude Code, herramienta objetivo de esta beta; las demás son experimentales. Ninguna está probada de extremo a extremo con un modelo; con dos se comprobó sin modelo que descubren lo instalado ([ANFITRIONES.md](ANFITRIONES.md)). El motor (`run`, `verificar`, servidor de herramientas) no depende de la herramienta.

## ¿Cuánto cuesta una tarea?

No hay un coste por tarea que anunciar. Antes de firmar y de construir, la beta.4 te enseña una estimación: llamadas previstas, tope y, con la suscripción, si cabe hoy. No es un precio, y si no hay datos lo dice. El tope por defecto es 2 USD por sesión, calculado sobre una estimación propia. Las ejecuciones registradas con modelo real fueron pruebas sueltas, y **el gasto calculado no se ha comparado con una factura**. Con clave de API se paga aparte de la suscripción de tu herramienta; con la suscripción (experimental) gasta el cupo de tu plan. Pon además un límite en la cuenta del proveedor.

## ¿Tengo que hacer una especificación para todo?

No. Las tres salidas cortas son de la terminal y no usan ningún modelo:

- **Un cambio que ya tienes:** `fragua comprobar` dice si tus pruebas lo demuestran.
- **Un fallo pequeño:** `fragua defecto` (beta.4), con un documento corto, una prueba que lo reproduce y tu firma. Si el cambio crece, propone la ruta normal.
- **Una página web sencilla:** `fragua comprobar-sitio`, y `--responder` (beta.4) para lo que solo puede mirar una persona.

## ¿Cómo sé que hace lo que pedí y no solo que pasan las pruebas?

Del todo, solo mirándolo tú. Ayudan tres cosas de la beta.4: `fragua ejemplos` fija y firma un resultado antes del cambio, y lo rechaza si no sale; `fragua pedido` dice qué criterio está comprobado y cuál no; y al terminar ves qué errores puestos a propósito no notaron tus pruebas.

## ¿Construye encima de mi trabajo?

Con `fragua run`, sí, en tu carpeta: guarda antes un punto al que vuelves con `fragua volver`. Con `fragua run --copia` (beta.4) trabaja en una rama propia de Git y tú decides con `fragua copia` si lo traes o lo descartas.

## ¿Sirve en un repositorio con varios paquetes?

Con Node, `fragua comprobar` prueba cada paquete cambiado con sus dependencias (npm, pnpm, Yarn o Bun), sin compilarlos antes. Con Python y Go, no. Qué no admite: [C-13](PROBLEMAS-CONOCIDOS.md#c-13--qué-proyectos-no-cubre-abierto).

## ¿Puedo aprobar la especificación desde el chat?

No. `fragua aprobar spec` exige un terminal interactivo y teclear un código. El avance se puede forzar con una orden expresa, que no es una aprobación.

## ¿Qué pasa si el modelo intenta leer mi archivo de secretos?

En el ciclo, la lectura se veta y queda anotada. En la conversación con tu herramienta, el guardián reconoce algunas formas de leerlo, no todas, y solo se le ha visto bloquear en Claude Code sin interfaz, no en una sesión interactiva ni en otra herramienta: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md). La contención real es no dar el secreto al agente.

## ¿Qué diferencia hay entre `fragua verificar` y `/sdd.verificar`?

La orden es código determinista: ejecuta las pruebas aisladas sin modelo. La segunda es una petición a un agente para que contraste el código con los criterios de la especificación; su resultado es un juicio de modelo.

## ¿Qué diferencia hay entre la medición por mutación y la habilidad `mutation-detector`?

La medición altera el código y ejecuta las pruebas (`core/ciclo/mutacion.js`). La habilidad agrupa los cambios de archivos que anotó el hook de memoria.

## ¿Por qué está en español?

Es un principio de la constitución del proyecto: identidad del producto y lengua de sus usuarios. Los documentos de entrada tienen traducción al inglés, sin revisar por una persona; hay una propuesta de hacerlos bilingües sin aprobar.

## ¿Es seguro ejecutarlo sobre un repositorio que no conozco?

No. El diseño reduce el riesgo (el archivo del proyecto no manda sobre el tope de gasto ni sobre el guardián, las pruebas pueden ir aisladas en Docker, el estado va sellado), pero no es recomendable: el núcleo del sistema es compartido con el contenedor y preparar las dependencias usa red.
