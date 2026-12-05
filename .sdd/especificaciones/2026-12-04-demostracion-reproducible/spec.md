# Especificación: demostración reproducible del camino completo (D-07)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: plan maestro del 2026-12-02, brecha D-07; spec `2026-11-27-stub-explicito`; spec `2026-11-27-aprobacion-verificable-en-todos-los-caminos`

## 1. Contexto y motivación

Quien evalúa el producto no tiene forma de ver el camino completo sin una clave de modelo, sin gastar y sin montar a mano un proyecto. Las pruebas automáticas lo recorren, pero no son algo que una persona pueda ejecutar y leer.

## 2. Objetivo

Una sola orden recorre el camino de punta a punta sobre un proyecto desechable, con el proveedor de pruebas, sin clave y sin gasto, y enseña lo que ocurre en cada paso, incluido lo que el producto se niega a hacer.

## 3. Decisiones y límites

- **No hay modelo.** Las respuestas son fijas y la demostración lo dice al empezar y al terminar: el resultado no es evidencia de que un modelo sepa hacer nada.
- **La demostración no aprueba nada.** Primero muestra que sin aprobación no se avanza. Con una persona delante de un terminal, la aprobación la teclea ella con la orden de siempre. Sin terminal, la ejecución se fuerza de forma visible: queda un evento de ejecución forzada y ningún registro de aprobación.
- **Sin aislamiento no se ejecuta código.** Si el entorno aislado no está disponible, la demostración se detiene con el mismo código de salida que el ciclo y lo explica. No hay modo alternativo en el equipo.
- **No toca nada de la persona:** el proyecto y el estado del usuario viven en una carpeta temporal. Si se indica una carpeta, tiene que no existir o estar vacía.
- La sustitución del entorno aislado por un doble solo puede hacerla un programa que importe la demostración (las pruebas); no hay opción de línea de órdenes ni variable de entorno para ello.

## 4. Requisitos y criterios de aceptación

### Requisito 001: el camino completo

- **CA-001-01** Con el entorno aislado disponible, una sola orden instala el producto en un proyecto desechable, diagnostica, presenta una especificación preparada, ejecuta el ciclo hasta que la tarea termina con éxito y termina con código 0.
- **CA-001-02** La salida dice que no hay modelo real, al principio y al final.
- **CA-001-03** Antes de ejecutar, la demostración muestra que el avance a planificación se rechaza sin aprobación.
- **CA-001-04** Sin terminal, no se crea ningún registro de aprobación; la ejecución forzada queda anotada en el registro de eventos.
- **CA-001-05** Con una persona que aprueba, el camino sigue sin forzar nada.

### Requisito 002: límites

- **CA-002-01** Sin entorno aislado, la demostración se detiene con código 4, lo explica y no escribe el código de la tarea.
- **CA-002-02** Una carpeta indicada que ya tiene contenido se rechaza sin modificarla.
- **CA-002-03** El estado del usuario que usa la demostración está en la carpeta temporal, fuera del proyecto y de la carpeta personal.

## 5. Fuera de alcance

Demostrar el camino con un modelo real; demostrar la medición con integraciones externas; grabar un vídeo.
