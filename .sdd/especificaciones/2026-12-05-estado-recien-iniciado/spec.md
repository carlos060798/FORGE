# Especificación: pedir el estado de un proyecto recién iniciado no manda volver a iniciarlo

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: auditoría de entrega sobre `b043b23`, hallazgo E-09.
> Relacionada con: spec `2026-11-30-camino-ligero-accesible`, RF-002

## 1. Contexto y motivación

Iniciar un proyecto no crea todavía el archivo de estado: nace con la primera especificación. Quien pide volcar el estado justo después de iniciar recibe la indicación de iniciar, que ya hizo.

## 2. Objetivo

La indicación dice el paso que de verdad falta.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** En un proyecto iniciado y sin estado, volcar el estado dice que se crea con la primera especificación y cómo empezarla, y no manda iniciar.
- **CA-001-02** Fuera de un proyecto iniciado, sigue mandando iniciar.
- **CA-001-03** El código de salida no cambia en ninguno de los dos casos.
