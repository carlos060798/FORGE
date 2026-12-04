# Especificación: decidir cuando no hay nada que decidir no termina bien

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: decisión D15 del plan de cierre; el dueño aceptó la recomendación en conversación el 2026-12-03: «corregir».

## 1. Contexto y motivación

Al pedir que se reanude el trabajo dando una decisión, si no había registro de una ejecución anterior o todas las tareas estaban terminadas, la orden lo comentaba y terminaba con 0. Un automatismo creía que su decisión se había aplicado.

## 2. Objetivo

Una decisión que no se puede aplicar nunca termina como éxito.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Con una decisión y sin registro de una ejecución anterior, la orden termina con 1 y dice que la decisión no se aplica.
- **CA-001-02** Con una decisión y todas las tareas terminadas, lo mismo.
- **CA-001-03** Vale para cualquier decisión, también si se escribe sin valor.
- **CA-001-04** Sin decisión, esos dos casos siguen terminando con 0.
- **CA-001-05** La referencia de la orden lo dice.

## 4. Fuera de alcance

El caso con tareas pendientes y ninguna esperando decisión, que ya terminaba con 1.

## 5. Compatibilidad

Cambio incompatible dentro de la versión mayor en preparación.
