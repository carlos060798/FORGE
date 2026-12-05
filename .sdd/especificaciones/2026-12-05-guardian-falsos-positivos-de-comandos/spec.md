# Spec: los bloques de las órdenes no chocan con el guardián

- Estado: borrador
- Fecha: 2026-12-05
- Origen: `2026-12-04-guardian-cierre-de-seguridad/verificacion.md`, sección «Falsos positivos medidos» (los 2 que quedaban).

## Problema

Dos bloques de terminal de las órdenes de la metodología los detiene el guardián aunque no hacen nada prohibido:

1. La comprobación de una app recién creada cambia de carpeta con una variable y después escribe con ruta relativa. La regla del cambio de carpeta que no se puede resolver lo detiene (con razón: no sabe dónde escribe).
2. La creación del paquete de exportación: su programa lee la etapa del estado y escribe otros archivos. La regla que reserva los campos de aprobación lo detiene (con razón: dentro de un programa no distingue leer de escribir).

## Decisión

Se cambian los bloques, no las reglas. Ninguna protección se debilita.

## Requisitos

- **CA-001**: ningún bloque de terminal de esas dos órdenes, en la fuente y en lo generado, lo detiene el guardián.
- **CA-002**: el programa que crea el paquete no nombra los campos de aprobación; la etapa la lee el paso de detección, que no escribe nada, y la decisión llega al programa como un dato de entrada.
- **CA-003**: lo que el guardián detenía lo sigue deteniendo: un cambio de carpeta no resoluble seguido de una escritura relativa, y un programa o una redirección que escriben los campos de aprobación en el estado, también con rutas que dan rodeos.
- **CA-004**: el paquete sigue llevando las piezas de construcción cuando hay spec activa o el flujo terminó.
