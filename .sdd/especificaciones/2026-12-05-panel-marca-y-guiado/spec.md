# Especificación: el panel enseña lo que el ciclo hizo y Fragua se llama Fragua donde se lee

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: revisión «Líder de producto» del consejo final de la beta, hecha por un agente independiente.
> Enmienda: en la `2026-12-04-asistente-guiado-en-cualquier-sistema`, solo la opción marcada de la pregunta «¿Cómo prefieres trabajar?» (CA-003-01); y en la CA-001-01 de `2026-12-06-primeros-pasos-sin-tropiezos`, solo cuál es la forma de pedir la primera tarea que se propone (sigue siendo una).

## 1. Contexto y motivación

Quien termina un ciclo con éxito abre el panel y ve que no hay tareas ni verificación. La vista de verificación, cuando tiene datos, promete que la aplicación funciona como se pidió y que los fallos se están corrigiendo solos, y ninguna de las dos cosas se comprueba ni ocurre. El producto se llama Fragua y lo que más se lee sigue diciendo el nombre anterior. Quien contesta que no programa recibe marcado el trabajo de experto y se le ofrece una orden que su instalación no trae. Varios textos de entrada se contradicen o no se pueden repetir.

## 2. Objetivo

Lo que el panel muestra sale de lo que el ciclo anotó y no afirma más que eso; lo que una persona lee dice Fragua; y los textos de entrada proponen cosas que existen y se pueden repetir.

## 3. Requisitos y criterios de aceptación

### El panel enseña el ciclo

- **CA-001-01** Después de un ciclo, el panel lista las tareas de la sesión actual con su situación: sin empezar, sin terminar, esperando una decisión, terminada o abandonada.
- **CA-001-02** La verificación del panel dice que las pruebas pasaron solo si todas las tareas de la sesión terminaron con sus pruebas en verde. Una tarea abandonada se muestra como fallo; una sin terminar, esperando una decisión o aceptada por una persona sin cumplir se muestra como tal, nunca como pasada.
- **CA-001-03** El panel no afirma que la aplicación funciona como se pidió ni que algo se esté corrigiendo solo.
- **CA-001-04** Una sesión que no lleva el sello de la persona no se muestra, igual que en el estado por la terminal.

### Un solo nombre en lo que se lee

- **CA-002-01** El panel (título, cabecera, avisos y estados vacíos) nombra Fragua.
- **CA-002-02** Los mensajes con los que el guardián detiene una acción nombran Fragua, y los ejemplos de las guías coinciden con la salida real.
- **CA-002-03** El archivo de instrucciones para agentes que se genera dice que lo generó Fragua.
- **CA-002-04** No cambia ningún nombre del que dependa un programa o una instalación anterior: variables, rutas, nombres de comandos y las órdenes antiguas que la actualización reconoce.

### Quien no programa

- **CA-003-01** En la instalación guiada, contestar que no se programa deja marcada la forma guiada de trabajar; con las demás respuestas no cambia.
- **CA-003-02** Las opciones de esa pregunta no nombran ninguna orden que la instalación resultante no traiga.

### Textos de entrada

- **CA-004-01** El ejemplo de la portada sobre pasar al plan dice en qué situación del proyecto sale esa respuesta.
- **CA-004-02** La instalación, la portada y el diagnóstico proponen la misma primera orden.
- **CA-004-03** El archivo para agentes que genera la instalación esencial no pide una orden que esa instalación no trae: si la nombra, dice con qué perfil llega y cómo seguir sin ella.
- **CA-004-04** Los bloques de PowerShell de la guía corta se pueden pegar en una terminal que no deja ejecutar guiones.
- **CA-004-05** La guía corta y el formulario de opinión dicen cómo obtener la versión exacta instalada desde el repositorio.
- **CA-004-06** Hay una sola plantilla para reportar un fallo, y quien la enlazaba llega a ella.

## 4. Fuera de alcance

- Que el panel actualice por sí mismo todo lo que pasa dentro de un ciclo en marcha: las vistas de tareas y verificación vuelven a preguntar cada pocos segundos.
- Mostrar en el panel el trabajo hecho sin el ciclo verificado más allá de lo que ya leía.
- Cambiar el nombre anterior en documentos exportados, resúmenes de integraciones, memorias de agentes y registros internos.
- La configuración del repositorio y los datos de contacto de los manifiestos: son decisiones del dueño.
