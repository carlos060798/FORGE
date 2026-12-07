# Especificación: quien sigue la metodología llega de la idea a las tareas sin editar el estado a mano

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: plan de la beta pública aprobado por el dueño el 2026-12-04 (fase F2, el ciclo).

## 1. Contexto y motivación

Una persona que trabaja con su herramienta y las órdenes de la metodología no podía pasar de planificar a las tareas: la etapa pedía un dato del estado que ninguna orden anotaba. Una orden mandaba además escribir la etapa a mano, cosa que el guardián impide; las órdenes del recorrido no decían qué tiene que aprobar la persona ni cómo, y la de diseño daba el diseño por aprobado sin que nadie lo dijera.

## 2. Objetivo

De la idea a las tareas se llega haciendo solo lo que las órdenes mandan, sin editar el estado a mano y sin que el guardián tenga que detener nada. Las guardas no se debilitan: sin un plan escrito no se pasa a las tareas, y aprobar sigue siendo cosa de la persona.

## 3. Requisitos y criterios de aceptación

### 001. De planificar a las tareas

- **CA-001-01** Se pasa a las tareas cuando la especificación activa tiene su plan escrito; la orden lo encuentra sola y lo deja anotado.
- **CA-001-02** Sin plan, con un plan vacío o hecho solo de títulos y huecos de plantilla, o con una especificación activa que apunta fuera de su carpeta, no se pasa, aunque el estado declare un plan. El rechazo dice qué falta.
- **CA-001-03** La comprobación de precondiciones de la etapa dice lo mismo que el intento de avanzar.
- **CA-001-04** La demostración recorre esa etapa con la orden, sin escribir el estado.

### 002. Las órdenes de la metodología

- **CA-002-01** Ninguna orden ni skill manda escribir la etapa ni la aprobación de la especificación en el estado: la etapa se avanza con la orden de avance.
- **CA-002-02** Las órdenes del recorrido nombran la orden con la que la persona aprueba la especificación y dicen que la ejecuta ella, nunca el asistente.
- **CA-002-03** Lo que las órdenes mandan anotar en el estado se puede anotar también cuando el estado ya guarda la etapa y la aprobación.
- **CA-002-04** Al terminar el diseño queda pendiente de confirmación. Solo la confirmación que pide la persona lo anota como aprobado, y se dice que esa confirmación no es una firma.
- **CA-002-05** Al guardar la idea interpretada queda anotada aunque el proyecto no tuviera estado, con el dónde que necesita la etapa siguiente.

### 003. El recorrido entero

- **CA-003-01** Una prueba recorre de la idea a las tareas en un proyecto temporal ejecutando los bloques que las órdenes mandan, con el guardián juzgando cada orden y cada escritura.

## 4. Fuera de alcance

La aprobación del plan y la confirmación del diseño se siguen dando en la conversación: no se firman. No se juzga la calidad del plan, solo que esté escrito. No cambia qué protege el guardián. Empezar una segunda especificación en un proyecto cuya etapa ya pasó de la planificación no se cambia aquí.

## 5. Riesgos

Un asistente que no obedezca la orden podría anotar una confirmación de diseño que la persona no dio: la puerta firmada sigue siendo la de la especificación. Un plan escrito pero pobre pasa la comprobación.
