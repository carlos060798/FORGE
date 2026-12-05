# Fragua explicado sin jerga

> Tipo: Explicación
> Última revisión: 2026-12-03
> Para personas que dirigen, compran, enseñan o deciden sobre software y no programan.

## El problema en una frase

Los asistentes de inteligencia artificial escriben código muy rápido, pero **ellos mismos deciden si quedó bien**, lo ejecutan **en tu propio ordenador** y pueden **gastar sin límite** mientras lo intentan.

## Qué hace Fragua

Imagina una obra con cuatro reglas:

1. **Primero se firma el plano.** Antes de construir hay una descripción escrita en lenguaje claro, con frases del tipo «dado esto, cuando pase esto, entonces debe ocurrir esto». La apruebas tú tecleando un código en tu ordenador y queda anotado quién, cuándo y qué versión. Quien maneja el ordenador puede forzar el avance sin firma: para saber si algo se aprobó, mira tu firma en el registro.
2. **Quien inspecciona no es quien construye.** Un ayudante escribe las comprobaciones que el programa debe superar y otro distinto lo construye. El constructor **no puede cambiar las comprobaciones**.
3. **La inspección se hace en una sala cerrada.** Lo construido se prueba en un espacio aislado, sin internet, sin permisos y con límites de memoria y tiempo. Si esa sala no está disponible, Fragua **se detiene**. Existe una forma antigua de trabajar sin sala cerrada, que solo se activa si alguien la pide expresamente.
4. **El veredicto lo da un resultado, no una opinión.** Las comprobaciones pasan o no pasan, y eso decide el siguiente paso, no lo que la inteligencia artificial diga de sí misma.

Además:

- **Hay un tope de gasto** (2 dólares por sesión si nadie lo cambia). Cerca del tope usa un modelo más barato; al llegar, se detiene y pregunta. La cifra que calcula **no se ha comparado todavía con una factura real**.
- **Un guardián vigila las órdenes** del asistente donde la herramienta lo permite: intenta frenar borrados masivos o lecturas de contraseñas. Es una red de seguridad, no una garantía.
- **Queda un registro** en archivos que se pueden revisar: qué pasó, cuánto se gastó y qué se aprobó.

## Qué no hace

- **No garantiza que el programa sea correcto.** Garantiza que superó las comprobaciones escritas. Si las comprobaciones son flojas, el resultado es flojo.
- **No elimina los errores de la inteligencia artificial.** Intenta que un error no pase sin que una comprobación lo atrape o una persona lo revise.
- **No es todavía «sin saber nada técnico».** El recorrido completo exige instalar programas, tener una cuenta de pago en un proveedor de inteligencia artificial y leer resultados en una ventana de órdenes. Para una página web sencilla hay un [camino más corto](QUIERO-CREAR-ALGO.md).

## Cómo saber qué se comprobó de una entrega

Después de una verificación guardada, quien maneja el ordenador puede generar un **informe de entrega** en español corriente (`fragua verificar --informe-entrega`). Dice el resultado, qué se comprobó, **qué no se comprobó** y cuánto vale. Sale de los datos guardados, no de la opinión de una inteligencia artificial. No dice que lo entregado haga lo que pediste, y todavía no se ha probado con lectores que no programan. Si falta la aprobación de lo pedido, o la comprobación no pasó, el informe sale igual, pero la orden termina avisando de que el trabajo no se puede dar por entregado.

## Dónde está hoy

| Pregunta | Respuesta |
|---|---|
| ¿Se puede instalar ya? | Sí, copiando el proyecto. No está publicado para instalarse con una sola orden |
| ¿Está probado? | En Windows, con el proveedor Anthropic y en tareas pequeñas. En Linux es experimental; en Mac no se ha probado |
| ¿Cuánta gente lo usa? | No consta ningún usuario externo. Lo mantiene una persona |
| ¿Sirve para un equipo? | No tiene funciones de equipo todavía |
| ¿Sirve para cumplir una norma legal? | Tiene piezas útiles (aprobación, registro), pero ningún auditor lo ha evaluado y no es asesoría legal |
| ¿Qué lenguajes de programación cubre la sala cerrada? | JavaScript o TypeScript, Python y Go |

## Por qué importa

Otras herramientas ayudan a **escribir** descripciones y planes. La idea propia de Fragua es **probar y juzgar** el resultado en aislamiento, sin que la inteligencia artificial participe en el veredicto.

## Qué pedir a tu equipo técnico antes de adoptarlo

1. Que te enseñe una tarea completa y el registro donde queda tu aprobación.
2. Que compare el gasto calculado con la factura del proveedor.
3. Que te diga qué lenguajes y sistemas usa tu proyecto y si están cubiertos.
4. Que no te prometa «cero errores» ni un porcentaje de ahorro: no hay mediciones de eso.
