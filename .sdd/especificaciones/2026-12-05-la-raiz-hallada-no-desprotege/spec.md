# Especificación: la raíz hallada por marcas no desprotege la carpeta de trabajo

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> **Retrospectiva: escrita después del código.** La corrección (prueba en `9987e5f`, código en `f1c0157`) se hizo sin especificación propia. Este texto describe lo que ya está hecho; no guió su construcción ni sustituye la aprobación.

## 1. Contexto y motivación

Cuando nadie dice cuál es el proyecto, la orden que evalúa una acción de una herramienta lo busca subiendo desde la carpeta de trabajo hasta la primera carpeta con las marcas de un proyecto. Si la carpeta de trabajo todavía no tiene marcas y cuelga de otra que sí (un repositorio que la contiene, o una carpeta suelta con marcas más arriba), las rutas críticas se medían solo contra la de arriba: escribir el registro de protecciones de la carpeta de trabajo pasaba. Lo destapó la suite completa en un equipo con una carpeta suelta de ese tipo en la zona temporal.

## 2. Objetivo

Hallar el proyecto más arriba nunca deja menos protegida la carpeta desde la que se trabaja.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Sin nada que fije el proyecto, escribir el registro de protecciones de una herramienta en la carpeta de trabajo se detiene aunque el proyecto hallado sea una carpeta superior, tanto si se escribe como archivo como si se hace desde la terminal.
- **CA-001-02** Lo crítico de la carpeta superior sigue detenido desde la subcarpeta.
- **CA-001-03** Una escritura ordinaria en la carpeta de trabajo sigue pasando.
- **CA-001-04** La segunda lectura, la de la carpeta de trabajo, no crea carpetas ni registros en un sitio que no tiene marcas de proyecto.
- **CA-001-05** Basta que una de las dos lecturas detenga la acción. Solo se hace la segunda para la protección, no para la memoria.

## 4. Límites conocidos

- Un bloqueo que solo detecta la segunda lectura no queda anotado en ningún registro (es la consecuencia de CA-001-04).
- La corrección está en la orden que evalúa eventos. Cuando el proyecto ya viene fijado, no hay segunda lectura.
- Una carpeta intermedia, entre la de trabajo y la hallada, que tampoco tenga marcas no se lee como raíz propia.

## 5. Fuera de alcance

Cambiar cómo se busca el proyecto o qué cuenta como marca; las instalaciones de protecciones ya copiadas en un proyecto.
