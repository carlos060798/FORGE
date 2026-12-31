# Especificación: un aviso grave no puede contar como éxito

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: brecha 1 de la comparación con otras herramientas del 2026-12-29 y el consenso crítico del mismo día.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

La comprobación de un cambio respondía «demostrado» y terminaba bien aunque el cambio borrara o saltara la prueba que lo detenía, aunque ninguna prueba ejecutara parte del código nuevo o aunque las pruebas notaran uno de cada cinco errores puestos a propósito. El aviso solo cambiaba el título. Quien decide por el código de salida (la integración continua, un guion, un asistente) veía un éxito. El banco de casos propio daba por bueno ese resultado.

## 2. Criterios de aceptación

- **CA-001-01** Con una prueba borrada, una prueba saltada, código cambiado que ninguna prueba ejecuta, menos de la mitad de los errores puestos a propósito detectados o una prueba que no comprueba nada, la comprobación responde «no concluyente» y termina con un código distinto de 0.
- **CA-001-02** El resultado es el mismo en pantalla, en la salida para máquinas, al registrarlo, en el informe de entrega y en todo lo que consume esos datos. La regla se decide sobre códigos, nunca sobre el texto de los avisos.
- **CA-001-03** Un cambio correcto sigue terminando en 0: renombrar, mover o juntar pruebas conservando lo que comprueban no es borrarlas, y una marca de salto condicionada que aquí no se cumple no es saltarlas.
- **CA-001-04** Con muestras pequeñas vale la misma cuenta: uno de uno y uno de dos bastan; uno de tres, no. Lo que no se pudo medir no cuenta a favor ni en contra y se dice.
- **CA-001-05** Cambiar lo que espera una prueba antigua sale como aviso visible y no impide el éxito.
- **CA-001-06** Una persona puede aceptar los avisos graves de un caso legítimo con una opción explícita y un motivo. Quién, cuándo y el motivo quedan en el resultado y en el registro, y la garantía baja de nivel.
- **CA-001-07** Un agente, la integración continua o una orden sin terminal no pueden aceptar, y lo saben antes de que se ejecute nada. Aceptar no salva unas pruebas que fallan ni un cambio sin demostrar.

## 3. Decisiones que toma este borrador

- **No hay un veredicto nuevo.** El resultado pasa a ser un fallo con su motivo propio. Quien ya trata como fallo lo que no es «pasa» no puede dejarlo en verde por no conocer un valor nuevo.
- **Menos de la mitad, sin mínimo de muestra.** Exigir más errores de los que se pueden poner bloquearía las funciones cortas, que solo admiten uno o dos. Con uno de dos hay un solo error sin notar, que se enseña; con uno de tres ya son dos distintos.
- **Cuenta lo que note cualquier prueba del proyecto.** Un arreglo que además retoca código ya vigilado no necesita que su prueba nueva lo vigile también. Para demostrar el cambio, en cambio, solo cuentan las pruebas que fallan sin él.
- **Los valores fijos fuera de una función no cuentan.** Una prueba buena no suele vigilarlos. Salen aparte.
- **No poder medir.** Si se intentó y no salió, no hay éxito, como antes. Si no había nada que medir o el programa de pruebas no dice qué líneas ejecuta, se dice y no se bloquea: bloquearlo dejaría fuera a proyectos sanos por una carencia de la herramienta.
- **Cambiar lo que espera una prueba no bloquea.** Medido sobre el historial de este repositorio (335 cambios con código y pruebas): 182 modifican una prueba antigua sin quitar nada, de los 195 que tocan alguna. Bloquear más de la mitad de los cambios enseñaría a aceptar sin mirar.
- **Borrar y saltar sí bloquea, y tiene un coste.** En ese mismo historial, 43 cambios quitan alguna prueba y 39 añaden alguna marca de salto; juntos, 74 de 335. Los ejemplos vistos de pruebas quitadas son en su mayoría retiradas o reescrituras reales, que es lo que una persona debe confirmar. Las marcas de salto son casi todas condicionadas y solo cuentan si la prueba no corre: no se midió cuántas de esas 39 quedarían.

## 4. Fuera de alcance

- Que el código haga lo que la persona pidió.
- Impedir que un programa que imite un terminal y borre las señales de su entorno acepte: es el mismo límite que ya tiene aceptar una tarea.
- Aceptar desde la integración continua. Decide quien une el cambio.
- Medir las líneas ejecutadas en más programas de pruebas.
