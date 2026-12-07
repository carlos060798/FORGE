# Verificación: métricas DORA con datos propios

> Autoevaluación de Claude, sin revisión independiente. Fecha: 2026-12-05.

## Qué se ejecutó

- `tests/metricas-dora.test.js`: en rojo antes de la implementación (8 de 8: no existían los módulos ni la orden) y en verde después.
- El tiempo de entrega se comprobó con un repositorio git temporal de tres commits con fechas fijadas.
- Definiciones contrastadas con <https://dora.dev/guides/dora-metrics/> el 2026-12-05 (la página decía actualizada el 2026-01-05).

## Criterios

| Criterio | Cómo se comprobó |
|---|---|
| CA-001-01, CA-001-02 | la orden en proyectos temporales: solo añade; trece entradas no válidas no escriben nada |
| CA-002-01 a CA-002-06 | cálculo con anotaciones fabricadas y una orden de extremo a extremo |
| CA-002-07 | líneas ilegibles y anotaciones sin sentido añadidas al archivo |
| CA-003-01, CA-003-02 | salida de texto y JSON |

## Límites

- No se ha probado desde una integración continua real ni con un repositorio grande.
- Dos procesos que anoten a la vez con el mismo identificador no se detectan entre sí (los identificadores automáticos son aleatorios).
- Con una copia superficial de git faltan commits y el tiempo de entrega puede quedar «no medido» o contar menos cambios de los que hubo: Fragua no lo distingue.
- La ventana y la mediana son decisiones de Fragua; DORA no fija ninguna.
- No está en el panel ni en `fragua status`.
