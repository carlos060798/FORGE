# Especificación: la integración continua cubre la rama de pruebas

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Brecha: G-02 del plan maestro (2026-12-02)

## 1. Contexto y motivación

La línea que se prepara para la beta vive en una rama de pruebas que la integración continua no mira. Cuando falló en otra rama, el diagnóstico quedó a medias: una versión de la matriz se canceló al fallar la otra y la salida pública cortaba el detalle de los fallos.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** La integración continua se ejecuta al subir a una rama de pruebas y en las solicitudes de cambio hacia ella, y se puede lanzar a mano.
- **CA-001-02** El fallo de una versión de la matriz no cancela las demás.
- **CA-001-03** Cuando la suite falla en cualquiera de los dos sistemas, su salida completa queda descargable.
- **CA-001-04** Medir un modelo con las evals desde la integración continua solo ocurre si una persona lo lanza a mano y lo pide, con un tope de gasto, y su informe queda descargable.

## 3. Fuera de alcance

Subir la rama, exigir comprobaciones en la protección de ramas y corregir los fallos que la primera ejecución saque a la luz.
