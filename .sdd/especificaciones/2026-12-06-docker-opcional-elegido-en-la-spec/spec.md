# Especificación: aislar las pruebas es opcional y se elige al escribir la especificación

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: petición del dueño en conversación el 2026-12-03: el aislamiento es opcional, se escoge al armar la especificación y, si la persona no lo elige, prueba en su entorno normal.
> Contesta las decisiones abiertas de `2026-11-06-aislamiento-opcional`.

## 1. Contexto y motivación

Para construir una tarea hacía falta tener instalado y en marcha el entorno aislado. Quien quería probar Fragua en su equipo sin él se quedaba en la puerta o tenía que usar un modo antiguo, sin pruebas en rojo y pidiéndolo en cada orden.

## 2. Objetivo

La persona decide, al armar la especificación, si las pruebas corren aisladas o en su equipo. Lo que propone Fragua para una especificación nueva es el equipo. Nunca se presenta como aislado lo que no lo fue.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** La especificación nueva lleva la elección a la vista, con «en tu equipo» como valor propuesto, y la orden de especificar la pregunta explicando el riesgo.
- **CA-001-02** Al aprobar, la persona lee dónde correrán las pruebas antes de confirmar.
- **CA-002-01** Con «en tu equipo» y la especificación aprobada, el ciclo completo (pruebas que fallan primero, implementación, veredicto por código de salida) termina sin el entorno aislado instalado, y avisa de que no hay aislamiento.
- **CA-002-02** Las pruebas que corren en el equipo no reciben las credenciales del entorno, respetan el tiempo máximo y se ejecutan sobre una copia del proyecto.
- **CA-003-01** La elección «en tu equipo» solo vale con la aprobación registrada y vigente: si el archivo cambió, o se fuerza la orden sin aprobación, no se ejecuta nada.
- **CA-003-02** El proyecto puede exigir el aislamiento; entonces la elección no lo baja.
- **CA-003-03** Los modos de riesgo que exigen aislamiento lo siguen exigiendo.
- **CA-003-04** Un valor que no se entiende detiene la orden.
- **CA-003-05** Una especificación sin la elección se comporta como antes (aislada), y el mensaje de que falta el aislamiento dice cómo elegir.
- **CA-004-01** Una ejecución en el equipo queda registrada como local, sin imagen de aislamiento, y el estado lo dice.

## 4. Fuera de alcance

La orden de verificación independiente y el servidor de herramientas siguen exigiendo el aislamiento. No se pide confirmación en cada ejecución: la confirmación es la aprobación. Exigir aislamiento en la puerta de integración continua queda en `2026-11-06-aislamiento-opcional`.

## 5. Riesgos

En el equipo, el código que escribe un modelo se ejecuta con los permisos de la persona y puede leer y cambiar sus archivos y usar la red. Quitar las credenciales del entorno reduce el daño, no lo impide.
