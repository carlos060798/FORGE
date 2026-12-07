# Fragua explicado sin jerga

> Tipo: Explicación
> Última revisión: 2026-12-06
> Para personas que dirigen, compran, enseñan o deciden sobre software y no programan.

**Antes de seguir:** esta página explica qué es Fragua; **no es una guía para construir algo sin ayuda**. Fragua es una beta experimental pensada para quien ya usa Claude Code o Codex CLI en una terminal, en Windows 10 u 11, y sabe leer el resultado de unas pruebas. Con las demás herramientas es experimental o no se ha probado en una sesión real. Si no programas, necesitas a alguien que la maneje por ti.

## El problema en una frase

Los asistentes de inteligencia artificial escriben código muy rápido, pero **ellos mismos deciden si quedó bien**, lo ejecutan **en tu propio ordenador** y pueden **gastar más de lo previsto** mientras lo intentan.

## Qué hace Fragua

Lo que sigue describe cómo está hecho y lo que comprueban sus pruebas automáticas, casi todas sin un modelo real. Imagina una obra con cuatro reglas:

1. **Primero se firma el plano.** Antes de construir hay una descripción escrita en lenguaje claro, con frases del tipo «dado esto, cuando pase esto, entonces debe ocurrir esto». La apruebas tú tecleando un código en tu ordenador y queda anotado quién, cuándo y qué versión. Quien maneja el ordenador puede forzar el avance sin firma: para saber si algo se aprobó, mira tu firma en el registro.
2. **Quien inspecciona no es quien construye.** Un ayudante escribe las comprobaciones que el programa debe superar y otro distinto lo construye. Las reglas del recorrido **no dejan al constructor cambiar las comprobaciones**.
3. **Se elige dónde se inspecciona.** Al aprobar la descripción queda elegido: en tu propio ordenador (lo que propone el asistente si no eliges, **sin aislamiento**: lo construido se ejecuta con tus permisos) o en una sala cerrada, un espacio aislado sin internet y con límites de memoria y tiempo, que necesita un programa más (Docker). Si se eligió la sala cerrada y no está disponible, Fragua **se detiene**.
4. **El veredicto lo da un resultado, no una opinión.** Las comprobaciones pasan o no pasan, y eso decide el siguiente paso, no lo que la inteligencia artificial diga de sí misma.

Además:

- **Hay un tope de gasto** (2 dólares por sesión si nadie lo cambia). Cerca del tope usa un modelo más barato; al llegar, se detiene y pregunta. La cifra es una estimación propia que **no se ha comparado todavía con una factura real**, y no cubre las tareas que no son de código: pon además un límite en la cuenta de tu proveedor. Ese gasto se paga aparte de la suscripción de la herramienta.
- **Un guardián vigila las órdenes** del asistente donde la herramienta lo permite: intenta frenar borrados masivos o lecturas de contraseñas. Es una red de seguridad, no un límite ni una garantía: se puede esquivar y todavía no se le ha visto bloquear dentro de una sesión real de ninguna herramienta.
- **Queda un registro** en archivos que se pueden revisar: qué pasó, cuánto se gastó y qué se aprobó.

## Qué no hace

- **No garantiza que el programa sea correcto.** Solo dice que superó las comprobaciones escritas. Si las comprobaciones son flojas, el resultado es flojo.
- **No elimina los errores de la inteligencia artificial.** Intenta que un error no pase sin que una comprobación lo atrape o una persona lo revise.
- **No sirve para construir algo sin saber nada técnico y sin ayuda.** El recorrido completo exige instalar programas, tener una cuenta de pago en un proveedor de inteligencia artificial y leer resultados en una ventana de órdenes. Para una página web sencilla hay un [camino más corto](QUIERO-CREAR-ALGO.md), pero no se ha probado con personas y la instalación pide ayuda de alguien que maneje la terminal.
- **No está probado de principio a fin con un modelo real** en ninguna herramienta, tampoco en Claude Code.

## Cómo saber qué se comprobó de una entrega

Después de una verificación guardada, quien maneja el ordenador puede generar un **informe de entrega** en español corriente (`fragua verificar --informe-entrega`). Dice el resultado, qué se comprobó, **qué no se comprobó** y cuánto vale. Sale de los datos guardados, no de la opinión de una inteligencia artificial. No dice que lo entregado haga lo que pediste, y todavía no se ha probado con lectores que no programan. Si falta la aprobación de lo pedido, o la comprobación no pasó, el informe sale igual, pero la orden termina avisando de que el trabajo no se puede dar por entregado.

## Dónde está hoy

| Pregunta | Respuesta |
|---|---|
| ¿Se puede instalar ya? | Sí, copiando el proyecto. Es una beta pública experimental; publicarla como paquete que se instala con una sola orden es un paso aparte que puede no haberse dado |
| ¿Con qué herramientas? | Las herramientas objetivo de esta beta son Claude Code y Codex CLI, en Windows 10 u 11. Las demás son experimentales o no se han probado en una sesión real |
| ¿Está probado? | Con pruebas automáticas, en Windows 11. Con un modelo real solo constan ejecuciones sueltas en tareas pequeñas, casi todas con el proveedor Anthropic y anteriores a esta versión: no son una medición. En Linux es experimental; en Mac no se ha probado |
| ¿Cuánta gente lo usa? | No consta ningún usuario externo. Lo mantiene una persona, y la mayor parte del código y de los textos se escribió con asistentes de inteligencia artificial, sin revisión independiente |
| ¿Sirve para un equipo? | No tiene funciones de equipo todavía |
| ¿Sirve para cumplir una norma legal? | Tiene piezas útiles (aprobación, registro), pero ningún auditor lo ha evaluado y no es asesoría legal |
| ¿Qué lenguajes de programación cubre la sala cerrada? | JavaScript o TypeScript, Python y Go |

## La idea central

La idea de Fragua es **probar y juzgar** el resultado con comprobaciones, en aislamiento si se elige, sin que la inteligencia artificial participe en el veredicto. Si eso mejora lo que entrega un modelo real no está medido: no hay tasa de éxito, tiempos ni ahorro.

## Qué pedir a tu equipo técnico antes de adoptarlo

1. Que te enseñe una tarea completa y el registro donde queda tu aprobación.
2. Que compare el gasto calculado con la factura del proveedor.
3. Que te diga qué lenguajes y sistemas usa tu proyecto y si están cubiertos.
4. Que no te prometa «cero errores» ni un porcentaje de ahorro: no hay mediciones de eso.
5. Que te diga qué herramienta usa. Fuera de Claude Code y Codex CLI en Windows, lo que diga Fragua está menos comprobado todavía.
