# Especificación: la prueba de modelo vuelve a funcionar con la puerta de aprobación

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: suite completa con el aislamiento real sobre `c43bb6d` (2026-12-02): 6 pruebas en rojo con el motivo «No se puede leer la spec para comprobar su aprobación»
> Relacionada con: spec `aprobacion-verificable-en-todos-los-caminos`

## 1. Contexto y motivación

Desde que ejecutar el ciclo exige la aprobación registrada de la spec, la orden que prueba el ciclo con un modelo real dejó de funcionar: prepara un proyecto desechable en la etapa de construcción, sin spec, y el ciclo lo rechaza antes de llamar a nada. Nadie lo vio porque su prueba solo corre con el aislamiento real, que los barridos habituales saltan.

Es un defecto del producto, no de la puerta: la puerta hace lo que debe. Las otras cinco pruebas en rojo con el mismo motivo son defectos de las pruebas (montan a mano un proyecto en construcción sin aprobar) y se corrigen dejándoles la aprobación legítima de prueba.

## 2. Objetivo

Que la prueba de modelo se pueda ejecutar otra vez, sin cambiar la puerta de aprobación y sin que ninguna orden apruebe una spec por su cuenta.

## 3. Decisiones

- **D1. La puerta no se toca.**
- **D2. La prueba de modelo no fabrica una aprobación.** Su proyecto desechable no tiene una spec del usuario que aprobar. Usa la omisión explícita que la ejecución ya ofrece, que avisa y deja un evento registrado en ese proyecto desechable. Alternativa descartada: que la orden firme una aprobación propia, porque sería una orden aprobando por su cuenta. **Decisión propuesta, pendiente de ratificar por el dueño.**
- **D3. El informe de la prueba dice que la aprobación se omitió**, para que nadie lo tome por una ejecución normal.

## 4. Criterios de aceptación

- **CA-001** Con el proveedor de pruebas y el aislamiento real, la prueba de modelo termina con el resultado que corresponde a una salida inválida (revisión pendiente), no con el rechazo de la puerta.
- **CA-002** El texto del informe dice que la ejecución se hizo sin comprobar la aprobación de una spec, porque el proyecto es desechable.
- **CA-003** Una ejecución normal sobre un proyecto en construcción sin spec aprobada sigue rechazándose.

## 5. Fuera de alcance

Cambiar qué etapas exigen aprobación; probar con un modelo de pago.
