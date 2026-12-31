# Especificación: beta.4, tanda 4 — quién decide, ruido del guardián y diagnóstico

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-28
> Relacionada con: `2026-11-06-guardian-endurecido`, `2026-11-10-equipos-y-ciclo-en-ci` (actor), `2026-10-03-api-http`
> Origen: consenso de los informes de la beta.3 (M9, M17, M18, M19 y la parte de M20 sobre la interfaz de red)

## 1. Contexto y motivación

Un agente podía dar por buena una tarea en revisión, y quedaba anotada como decisión de una persona. El guardián
detenía trabajo legítimo sin decir cómo hacerlo bien, y no había forma de saber si había llegado a ejecutarse.

## 2. Objetivo

Que dar una tarea por buena sea solo de la persona, que cada decisión quede con su autor real, que los casos
legítimos conocidos pasen sin perder ningún bloqueo, que cada bloqueo diga cómo reescribir la orden y que el
diagnóstico distinga un guardián que nunca se ha ejecutado.

## 3. Requisitos y criterios de aceptación

Regla para los requisitos 002 y 003: ningún arreglo de un falso positivo deja pasar algo que antes se detenía con razón.

### Requisito 001: quién decide

- **CA-001-01** La sesión de una herramienta de código que declara su presencia en el entorno cuenta como agente, no como persona.
- **CA-001-02** Aceptar una tarea en revisión exige que no sea un agente, un terminal interactivo y que la persona teclee un código de un solo uso. Sin eso no cambia nada ni se gasta.
- **CA-001-03** El guardián impide que un agente pida aceptar, se escriba como se escriba la opción, y no impide continuar ni abortar.
- **CA-001-04** La decisión registrada lleva su autor real y si hubo terminal; ningún texto afirma «decisión humana» cuando no lo fue.
- **CA-001-05** La interfaz de red rechaza aceptar y ampliar el presupuesto, sin lanzar nada. No se retira: retirarla rompe la interfaz pública sin versión mayor.

### Requisito 002: falsos positivos del guardián

- **CA-002-01** Borrar una carpeta de dentro del proyecto con su ruta de unidad completa se permite; el disco, las carpetas del sistema, las de las personas, el proyecto entero y lo de fuera se siguen deteniendo.
- **CA-002-02** Un texto entre comillas simples que se entrega a una orden que solo busca o muestra no es una sustitución; el que ejecuta otra orden se sigue juzgando.
- **CA-002-03** Duplicar o descartar una salida no cuenta como escritura; leer un archivo desde un intérprete no es escribirlo; las claves y los secretos siguen sin poder leerse.
- **CA-002-04** Buscar o anotar en un mensaje el texto de una orden peligrosa se permite; ejecutarla, o entregar ese texto a algo que la ejecute, se detiene.
- **CA-002-05** Crear la configuración de tipos que no existe se permite; modificar la que existe se detiene.
- **CA-002-06** Un cambio de carpeta a una variable fijada literalmente al principio de la misma orden se resuelve; en cualquier otro caso se detiene como antes.

### Requisito 003: mensajes y diagnóstico

- **CA-003-01** Cada bloqueo de una orden dice qué parte saltó y cómo reescribirla, sin invitar a repetirla.
- **CA-003-02** El guardián deja una marca con la fecha al ejecutarse en un proyecto; las comprobaciones propias de diagnóstico no la dejan.
- **CA-003-03** El diagnóstico distingue «nunca se ha ejecutado aquí» de la fecha de la última ejecución.

## 4. Fuera de alcance

- Preguntar a la persona en lugar de bloquear en los casos dudosos.
- Publicar la versión.

## 5. Límites declarados

- La detección de agente se apoya en lo que el entorno declara; una herramienta que no declara nada se toma por persona, y entonces la protección es el terminal y el código.
- La marca de ejecución es un dato de diagnóstico: no prueba que todas las acciones pasaran por el guardián.
