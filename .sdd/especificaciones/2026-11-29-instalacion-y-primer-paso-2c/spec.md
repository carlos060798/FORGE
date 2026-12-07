---
id: 2026-11-29-instalacion-y-primer-paso-2c
titulo: "Primer paso sin constitución, estado.json válido y alias de la spec activa en comandos"
tamano: pequeño
estado: borrador
creada: 2026-11-29
autor: humano
etiquetas: [comandos, estado, primer-paso, fase-2c]
---

# Especificación: Primer paso y estado coherente (Fase 2C)

> **Estado: borrador, sin aprobar.** La aprobación es del dueño del proyecto; ningún agente la marca. Plan: el plan MVP del dueño (fuera del repositorio), Fase 2, subtrabajo 2C.

## 1. Contexto

En el perfil esencial `/sdd.constitucion` no está disponible, pero `/sdd.especificar` aborta si falta la constitución. `sdd.planificar.md` añade con `cat >>` líneas sueltas a `estado.json` y lo deja inválido. `sdd.tareas.md` escribe `fase_actual` en vez de `pipeline_step`. Varios lectores de la spec activa solo conocen un nombre del campo (`spec_activa` o `especificacion_activa`). `sdd.ayuda.md` describe sintaxis y modos que ya no existen.

## 2. Criterios de aceptación

- **CA-I01** Sin `.sdd/memoria/constitucion.md`, `/sdd.especificar` copia `.sdd/plantillas/constitucion.md` con la primera línea «> Estado: BORRADOR — sin ratificar», conserva intacta la marca `[FECHA_RATIFICACION]`, avisa «constitución provisional» y continúa (no sale con error).
- **CA-I02** Ningún comando escribe en `.sdd/estado.json` con `>>`.
- **CA-I03** `/sdd.tareas` registra el paso con `pipeline_step: "tasks"`, no con `fase_actual: "tareas_generadas"`.
- **CA-I04** El resumen de memoria, la vista de pipeline, el esquema y los comandos/skills que leen la spec activa aceptan `spec_activa` y `especificacion_activa`.
- **CA-I05** `/sdd.ayuda` no menciona `/sdd.implementar T003` ni el modo prototipo «sin revisores».
- **CA-I06** Las skills generadas están al día con `commands/`.

## 3. Fuera de alcance

Instalador y settings (2A), CLI/verificar/ui/config/export (2B), doctor (2D). No se ratifica ninguna constitución.
