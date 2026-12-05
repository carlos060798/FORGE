# Especificación: la orden `fragua` disponible, o dicho qué hacer

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: brecha C-07 del plan maestro del 2026-12-02; specs `2026-12-03-antigravity-y-mcp` y `2026-12-02-validacion-plugin`

## 1. Contexto y motivación

Las órdenes, varias instrucciones de apoyo y el servidor de herramientas llaman a `fragua` por su nombre. Quien instala sin poner la orden en las carpetas donde la terminal busca programas descubre el fallo a mitad de una tarea, sin explicación.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** El paquete trae la orden `fragua` en la carpeta que la herramienta que lo carga como complemento añade a su terminal, para sistemas con terminal de Unix y para Windows, sin instalar nada global.
- **CA-002-01** Si la orden no se encuentra y hay algo instalado que la llama, la instalación y el diagnóstico dicen en lenguaje llano qué pasa, cuánto la llama (y qué declaraciones de servidor) y qué hacer: primero sin instalar nada global.
- **CA-002-02** Si se encuentra, no hay aviso y el diagnóstico lo confirma.
- **CA-003-01** Si lo que se ejecuta está instalado solo dentro del proyecto, el servidor de herramientas se declara de forma que no dependa de las carpetas de la terminal y sin rutas de la máquina.
- **CA-003-02** Nunca se declara como servidor un programa del proyecto que no sea el que se está ejecutando.

## 3. Fuera de alcance

Publicar el paquete; cambiar las órdenes ya escritas para que no usen el nombre; modificar las variables de la terminal o instalar algo global; probar en una herramienta real.

## 4. Decisiones tomadas por delegación (pendientes de ratificar)

1. Que falte la orden cuenta como problema en el diagnóstico (el modo estricto sale con error): la orden principal de implementar no funciona sin ella.
