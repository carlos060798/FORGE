# Especificación: ejemplos que una persona acuerda antes del cambio

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-30
> Origen: brecha 7 de la comparación con otras herramientas del 2026-12-29.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

La comprobación de un cambio respondía «demostrado» si el código y su prueba se equivocaban igual. Caso reproducido: se pide un descuento del 10 %, el código aplica el 1 % y la prueba espera el 1 %; las pruebas fallan sin el cambio, pasan con él y notan los errores puestos a propósito. Todo lo escribió el mismo autor. Hace falta algo que venga de otra persona y de antes.

## 2. Criterios de aceptación

- **CA-001-01** Una persona guarda un ejemplo (con esta entrada tiene que salir esto) con una orden, contestando preguntas o con opciones, en un archivo que se lee sin saber programar. El archivo no puede llevar código; una clave de más, un valor no admitido o dos ejemplos que se contradicen se rechazan con el motivo.
- **CA-001-02** Un descuento del 1 % donde se acordó el 10 % se rechaza aunque la prueba del propio cambio pase, con un código distinto de 0.
- **CA-001-03** Con un ejemplo firmado antes del cambio, que sin el cambio no se cumplía y ahora sí, el resultado dice «probado con un ejemplo previo». Sin él, «probado por el autor» y por qué. Sale en la pantalla, en la salida para máquinas, en el registro, en el informe de entrega y en la lista de lo pedido.
- **CA-001-04** Solo firma una persona, en un terminal real y tecleando un código. Un agente, la integración continua y una orden sin terminal no pueden, y un archivo del proyecto no puede fabricar la firma.
- **CA-001-05** «Antes» se comprueba comparando el código que había al firmar con el de la referencia. Un ejemplo firmado cuando el cambio ya estaba empezado sale como posterior y no cuenta como previo.
- **CA-001-06** Un ejemplo firmado que se edita o se borra impide el éxito. Uno añadido sin firmar se ejecuta, y si no se cumple impide el éxito, pero no cuenta como previo.
- **CA-001-07** En la integración continua, o en otro equipo, se ejecutan los ejemplos que vienen en el repositorio y se comprueba si ya estaban en la referencia. El resultado dice que ahí no se puede saber si los firmó una persona. Un cambio que edita o borra ejemplos que ya estaban es un aviso grave.
- **CA-001-08** Los ejemplos se ejecutan en el mismo aislamiento que las pruebas. Al contenedor solo va la entrada: lo esperado no sale del equipo de quien comprueba y la comparación se hace fuera.
- **CA-001-09** Cerrar el proceso antes de tiempo, imprimir algo que parezca un resultado, buscar el archivo de ejemplos, no contestar a tiempo o devolver algo que no es un dato sencillo nunca es un éxito.
- **CA-001-10** El motor los comprueba después de las pruebas. Quien programa no puede leerlos ni escribirlos; si uno no se cumple recibe la entrada y lo que dio su código, y nunca la salida acordada.
- **CA-001-11** Funciona con funciones y con programas, en JavaScript, TypeScript y Python.
- **CA-001-12** El contrato público solo gana campos opcionales.

## 3. Decisiones que toma este borrador

- **Un ejemplo tiene que notar el cambio.** Se ejecuta también con el código de antes. Si ya se cumplía, sigue siendo una comprobación (si se rompe, se rechaza), pero no permite decir «probado con un ejemplo previo»: lo nuevo seguiría sin comprobarlo nadie más.
- **La firma vive fuera del proyecto,** en los datos del usuario, igual que la marca de pantalla vista. Guarda la huella de cada ejemplo y la de cada archivo que había. No entra en la firma del plan: se pueden acordar ejemplos sin plan y volver a firmarlos no obliga a aprobar el plan otra vez.
- **Quien programa nunca ve lo esperado, tampoco después de fallar.** Con la salida delante, lo más corto es devolver ese valor para esa entrada. Recibe la descripción que escribió la persona (la regla), la entrada y su resultado. Coste: si la descripción no dice la regla, puede agotar los intentos.
- **En la pantalla de quien comprueba sí sale lo esperado** cuando no se cumple: una persona lo necesita para saber quién se equivoca, el código o el ejemplo.
- **Un ejemplo sin firmar que no se cumple también impide el éxito.** Solo puede empeorar un resultado, nunca mejorarlo.
- **«Previo» exige que el cambio no estuviera empezado,** aunque lo empezado no tenga que ver con el ejemplo: Fragua no sabe qué archivos afectan a cada uno.

## 4. Fuera de alcance

- Go y otros lenguajes. Un ejemplo de uno de ellos se rechaza al guardarlo.
- Efectos: lo que se guarda en una base de datos, en archivos o se envía. Tampoco lo que depende de la hora o del azar.
- Valores que no son datos sencillos (fechas, `Decimal`, objetos propios) y comprobar que algo falla con un error.
- Las pantallas: para eso está `fragua pedido --probar`.
- Impedir que un asistente externo lea los ejemplos del proyecto. El guardián le impide escribirlos; leerlos y responder justo a esas entradas sigue siendo posible.
- Impedir que un programa que imite un terminal y borre las señales de su entorno firme: es el límite que ya tienen las demás firmas.
- Que los ejemplos sean suficientes.
