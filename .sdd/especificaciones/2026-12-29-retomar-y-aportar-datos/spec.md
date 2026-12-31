# Especificación: retomar tras un corte, enseñar lo que las pruebas no notan y aportar un dato

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: inventario interno de brechas (1, 3 y 5).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

Si el equipo se apagaba a mitad de una tarea, Fragua proponía construir de nuevo. Eso abría otra sesión sobre archivos a medias, que se paraba con un motivo falso, y abortar dejaba los restos. Los errores que las pruebas no detectaban se guardaban sin enseñarse. Y dar un dato que faltaba obligaba a abortar, editar el plan, firmar otra vez y repetir tareas ya hechas.

## 2. Criterios de aceptación

### HU-001 Retomar tras un corte (RF-001)

- **CA-001-01** Tras un corte en cualquier etapa (antes de la primera llamada, con las pruebas escritas, con código a medias, midiendo las pruebas o al cerrar), el estado, el diagnóstico y la orden sin argumentos proponen retomar.
- **CA-001-02** Construir no abre otra sesión sobre una cortada: lo dice, no llama a ningún modelo y no cambia nada hasta que la persona retome o aborte.
- **CA-001-03** El motivo que se enseña es el verdadero: se cortó a medias, y en qué punto.
- **CA-001-04** Abortar deja los archivos como estaban antes de la tarea, también si varias sesiones la tocaron. No pisa lo que otra tarea cambió después, y dice qué archivos dejó.
- **CA-001-05** Una sesión viva en otra terminal no se confunde con una cortada, y nadie la pisa. Si el sistema dio el mismo número a otro proceso, la sesión cuenta como cortada.
- **CA-001-06** Un proyecto que ya estaba en ese bucle, creado con una versión anterior, puede salir de él retomando o abortando.

### HU-002 Enseñar lo que las pruebas no notan (RF-002)

- **CA-002-01** Al terminar la construcción, en el estado y en la entrega se dice cuántos errores puestos a propósito no notaron las pruebas y en qué archivo y línea.
- **CA-002-02** El texto se entiende sin saber programar y dice qué hacer. El cambio exacto sale al pedir detalle.
- **CA-002-03** El modo por defecto sigue informando: no detiene nada ni cambia el resultado.
- **CA-002-04** La entrega distingue lo medido al construir de lo que está en una constancia firmada.

### HU-003 Aportar un dato (RF-003)

- **CA-003-01** La persona da un dato a una tarea en pausa y la tarea sigue, sin abortar, sin firmar otra vez y sin repetir lo hecho.
- **CA-003-02** El agente lo recibe marcado como dato de la persona, y queda en el registro con quién y cuándo.
- **CA-003-03** Un agente, una integración continua o una sesión sin terminal no pueden escribirlo.
- **CA-003-04** No cambia criterios aprobados ni salta puertas. Si contradice lo firmado, se dice, se retira y se pide editar la especificación y firmarla otra vez.
- **CA-003-05** Tiene un tamaño máximo y, si parece llevar una clave, se rechaza sin guardarla ni repetirla.

## 3. Fuera de alcance

- Cambiar el modo por defecto de la medición: lo decide el dueño.
- Detectar sin un modelo que un dato contradice lo firmado cuando lo dice con otras palabras. El motor detecta que se nombre un criterio para cambiarlo; lo demás depende de que el agente lo avise.
- Conservar al abortar lo que la persona editó a mano en los archivos de la tarea: se deshace con ella, como antes.
- Dar un dato a una tarea cortada: primero se retoma.
