# Especificación: instrucciones más cortas y menos atadas entre sí

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Brecha: C-11 del plan maestro (2026-12-02)

## 1. Contexto y motivación

Dos de las skills generadas desde los comandos pasan de la longitud recomendada. Una repite dos veces los pasos de presentar y aprobar el plan, con instrucciones distintas, y la otra muestra salidas inventadas como reales y una receta de integración continua que no puede funcionar, porque lanza una orden de agente como si fuera un programa. Además, el comando de planificar da por hecho que existen otras skills sin decir qué hacer si faltan.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** Ninguna skill generada pasa de la longitud recomendada.
- **CA-001-02** En un comando, cada paso numerado aparece una sola vez.
- **CA-001-03** Ningún comando presenta como real una salida que nadie produjo, ni propone lanzar una orden de agente desde una integración continua.
- **CA-002-01** El comando de planificar dice, para cada skill que invoca, qué hacer si no está disponible.
- **CA-003-01** Acortar no quita la aprobación humana del plan, la comprobación de la constitución ni las secciones obligatorias del plan.

## 3. Fuera de alcance

Fundir o retirar skills (cambia la interfaz pública), partir una skill en archivos de referencia, y las dependencias de los demás comandos entre sí y con sus skills.
