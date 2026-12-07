# ADR-75: Métricas DORA a partir de un registro declarado de despliegues

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-metricas-dora-con-datos-propios
> Relacionada con: constitución, principio XI (honestidad)
> Autor: Claude, a partir del encargo del plan de la beta pública (falta la aceptación del dueño)

## Contexto

Las cinco métricas DORA miden despliegues. Fragua no despliega ni sabe cuándo se despliega. Con lo que ya registra (tareas, pruebas, gasto) ninguna se puede calcular sin inventar.

## Decisión

1. Un registro propio, `.sdd/despliegues.jsonl`, que solo se añade, alimentado por la persona o su integración continua con `fragua dora`.
2. Las fechas de confirmación salen de git con órdenes que solo leen objetos.
3. Una métrica sin los datos que necesita dice «no medido» con su causa. No hay ceros por defecto, fechas supuestas ni muestras parciales de retrabajo.
4. Los indicadores del ciclo se quedan en `fragua status` y no se llaman DORA.

## Alternativas consideradas

- **Aproximar con lo que hay** (tarea terminada como despliegue, reintentos como fallos). Daría números con apariencia de DORA que miden otra cosa.
- **Deducir despliegues de las etiquetas de git.** Una etiqueta no es un despliegue; sería estimar.
- **Leerlos de GitHub o GitLab.** Es la fuente natural y se puede añadir como alimentador del mismo registro, cuando las integraciones estén probadas con cuentas reales.
- **No hacer nada y dejar todo «no medido».** Honesto, pero la función no serviría.

## Consecuencias

- Hay que anotar los despliegues; sin eso no hay cifras.
- Las cifras valen lo que valga el registro, que no va firmado.
- El tiempo de entrega usa la fecha de confirmación del commit, que cambia si se reescribe la historia.

## Cuándo revisitar

Cuando haya un alimentador desde las integraciones o si cambian las definiciones publicadas por DORA.
