# Especificación: los primeros pasos no despistan

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: informe de producto del cierre (2026-12-03), mejoras 7, 8 y 9.
> Relacionada con: specs `2026-12-04-asistente-guiado-en-cualquier-sistema` y `2026-12-04-demostracion-reproducible`

## 1. Contexto y motivación

El cierre de la instalación proponía dos formas distintas de empezar. La instalación guiada, cuando la entrada se acababa a medias, no dejaba claro por qué había parado. Fuera de una terminal, el estado y la demostración mostraban códigos de color como texto.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** El mensaje final de la instalación propone una sola forma de pedir la primera tarea en la herramienta.
- **CA-002-01** La instalación guiada dice al empezar cuántas preguntas hace.
- **CA-002-02** Si la entrada se acaba antes de la última, el mensaje dice cuántas respuestas llegaron, en qué pregunta paró y que una respuesta vacía también cuenta como respuesta, una por pregunta.
- **CA-003-01** Cuando la salida no es una terminal, o la persona pide salida sin color con la variable de entorno habitual, ninguna orden de estado ni la demostración escriben códigos de color.

## 3. Fuera de alcance

Cambiar las preguntas del asistente; los pasos que propone el diagnóstico.
