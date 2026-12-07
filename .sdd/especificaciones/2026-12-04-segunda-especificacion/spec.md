# Especificación: después de la primera especificación se puede empezar otra, con las mismas guardas

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: plan de la beta pública aprobado por el dueño el 2026-12-04 (fase F2, el ciclo). Decisión de diseño: ADR-79 (propuesto).

## 1. Contexto y motivación

Un proyecto que había llegado a las tareas, a la construcción o al cierre con una especificación no podía planificar la siguiente: no existía ningún paso para ello, reiniciar la etapa dejaba el proyecto sin camino y los mensajes proponían forzar algo que no se podía forzar. Además, el motor daba por hechas en la nueva las tareas que se llamaban igual que las de la anterior.

## 2. Objetivo

Quien termina una funcionalidad empieza la siguiente con las mismas órdenes y las mismas exigencias que la primera. Nada de lo conseguido con la anterior sirve para la nueva.

## 3. Requisitos y criterios de aceptación

### 001. Empezar otra especificación

- **CA-001-01** Con la etapa en planificación o posterior y una especificación activa distinta de la que se recorrió, se puede volver a planificar.
- **CA-001-02** Exige lo mismo que la primera vez: la aprobación de la persona registrada y vigente para la especificación nueva.
- **CA-001-03** Con la misma especificación no se puede, salvo por la salida explícita con motivo, y el rechazo dice cómo empezar otra.
- **CA-001-04** Mientras la etapa sea de una especificación y la activa sea otra, no se avanza, ni se lanza el ciclo, y se dice cómo empezar la nueva. El estado y la comprobación de precondiciones lo muestran.

### 002. Lo de la anterior no sirve para la nueva

- **CA-002-01** El plan de la anterior, su aprobación en la conversación y la marca de tareas generadas se retiran del estado.
- **CA-002-02** Ni la aprobación de la especificación anterior ni su evidencia permiten avanzar con la nueva.
- **CA-002-03** Las tareas cerradas con la anterior no cuentan como cerradas en la nueva, ni el motor las da por hechas.

### 003. Reiniciar y los mensajes

- **CA-003-01** Después de reiniciar la etapa, volver a registrar la especificación y aprobarla permite planificar.
- **CA-003-02** Un rechazo no propone forzar lo que no se puede forzar.
- **CA-003-03** Con el trabajo cerrado, el estado dice cómo empezar otra especificación.

### 004. El recorrido entero

- **CA-004-01** Con las órdenes de la metodología se llega a las tareas con una segunda especificación, sin editar el estado a mano.
- **CA-004-02** Una segunda especificación se construye y se cierra con el ciclo verificado después de cerrar la primera.

## 4. Fuera de alcance

Cambiar el texto de una especificación ya recorrida y volver a planificarla sin la salida explícita. Llevar dos especificaciones abiertas a la vez. La lista de tareas común del proyecto no distingue especificaciones. No cambia qué protege el guardián.

## 5. Riesgos

El estado anota a qué especificación pertenece la etapa; quien pueda escribir ese archivo puede quitar la anotación, y entonces se pierde la comprobación de que la etapa es de otra. La evidencia y la aprobación siguen siendo de cada especificación.
