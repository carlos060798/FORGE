# ADR-65: El aislamiento de las pruebas se elige en la especificación

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-03
> Spec relacionada: 2026-12-06-docker-opcional-elegido-en-la-spec
> Relacionada con: ADR-02 (aislamiento con contenedor); ADR-47 (aislamiento de sistema operativo, en propuesta); constitución, restricciones
> Autor: Claude, a partir de la petición del dueño en conversación el 2026-12-03 (falta su aceptación formal)

## Contexto

El ciclo exigía el contenedor. El dueño pide que sea opcional, que se escoja al armar la especificación y que lo normal sea probar en el equipo de la persona.

## Decisión

1. La cabecera de `spec.md` admite `pruebas_en: equipo | docker`. La plantilla propone `equipo`. Sin el campo, el comportamiento es el anterior.
2. `equipo` solo se obedece con la aprobación firmada y vigente de esa spec: la decisión queda dentro del hash que firma la persona en su terminal.
3. El ciclo es el mismo; cambia el ejecutor de pruebas (`core/sandbox/runner-local.js`): copia del proyecto dentro de `.sdd/motor/`, sin intérprete de órdenes salvo lo que Windows exige, sin variables con credenciales y con tiempo máximo.
4. `sandbox.requerido: true` y los modos de riesgo que exigen contenedor mandan sobre la elección.
5. Una ejecución local no registra imagen: nunca alcanza el nivel de garantía aislado.

## Alternativas consideradas

- **Usar el motor clásico.** Ya corría en el equipo, pero sin pruebas en rojo, sin separar quién escribe pruebas y código y sin reintentos.
- **Una variable o una opción en la orden.** No se escoge al armar la spec y un agente puede añadirla sin que la persona la lea.
- **Elegirlo en el archivo de configuración.** Puede venir de un repositorio ajeno y no lo firma nadie.

## Consecuencias

- Se puede usar Fragua sin Docker.
- El código generado puede ejecutarse en el equipo. El veredicto baja de nivel y se dice.
- La copia no aísla: una prueba puede escribir fuera de ella.
- `fragua verificar` y el servidor MCP siguen exigiendo Docker.

## Cuándo revisitar

Si se implementa un aislamiento de sistema operativo (ADR-47) o si los errores en equipos reales piden volver a proponer el contenedor.
