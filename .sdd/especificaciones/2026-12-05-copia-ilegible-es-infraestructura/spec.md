# Especificación: una copia de trabajo que el entorno aislado no puede leer es un fallo de infraestructura

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: segunda auditoría independiente, hallazgo E-03 (media)

## 1. Contexto

Con el proyecto en una ruta profunda, el entorno aislado de algunos equipos no puede leer la copia de trabajo montada (error de entrada/salida al abrir sus archivos con el usuario sin privilegios). Las pruebas fallan por eso, y el resultado se presentaba como «las pruebas no pasan»: un veredicto falso sobre el código y, en el ciclo, iteraciones gastadas que ninguna versión del código arregla.

## 2. Decisiones

- **D1.** Cuando las pruebas fallan, una sonda corre en un entorno con el mismo aislamiento (mismo usuario sin privilegios, sin red, mismos límites, misma copia montada) y solo lee los archivos de la raíz de la copia. Si esa lectura falla, el resultado es un fallo de infraestructura con un mensaje que nombra la causa probable (ruta demasiado profunda) y qué hacer.
- **D2.** La decisión depende solo del código de salida de la sonda (uno reservado para «no se pudo leer»). Si la sonda no se puede ejecutar o devuelve otro código, el resultado de las pruebas se conserva tal cual: la sonda nunca convierte un fallo de infraestructura en éxito ni un fallo real de pruebas en otra cosa que no sea infraestructura demostrada.
- **D3.** El aislamiento no se degrada: la sonda no corre como administrador, no tiene red y no escribe.
- **D4.** Cuando las pruebas pasan no se ejecuta la sonda (no cuesta nada en el camino feliz).

## 3. Criterios de aceptación

- **CA-001** Pruebas que fallan y sonda que no puede leer la copia: el resultado es fallo de infraestructura, con el mensaje de la causa; el ciclo lo clasifica como infraestructura, no como fallo de pruebas.
- **CA-002** Pruebas que fallan y sonda que lee bien: el resultado es el fallo de las pruebas, sin cambios.
- **CA-003** Pruebas que pasan: no hay sonda.
- **CA-004** La sonda usa el mismo aislamiento (usuario sin privilegios, sin red, solo lectura, mismos límites) que la ejecución de las pruebas.
- **CA-005** Sonda que no arranca o devuelve otro código: se conserva el resultado de las pruebas.
