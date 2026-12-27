# Flujos de uso

<!-- Plantilla de la skill diagramas. Un flujo por tarea de la persona. Cada flujo: diagrama Mermaid + versión en texto.
     Cuatro finales obligatorios: exito, error, vacio, cancelacion. Si uno no aplica: «no-aplica: <final> — <motivo>».
     Cada final cita un criterio C-NN de la especificación. -->

## Tarea 1: <verbo + objeto>

```mermaid
flowchart TD
  inicio([Abre la app]) --> ver[Ve su turno]
  ver --> decide{¿Confirma?}
  decide -- sí --> guarda[Guarda la confirmación]
  guarda --> exito([exito: turno confirmado · C-01])
  guarda -- falla la red --> error([error: no se envió, el turno no cambia · C-02])
  decide -- no --> cancelacion([cancelacion: vuelve sin cambios · C-03])
  inicio -- sin turnos --> vacio([vacio: explica cómo pedir turno · C-04])
```

En texto:
1. La persona abre la app y ve su turno.
2. Si confirma, se guarda: **exito** (C-01). Si falla la red: **error**, el turno no cambia y puede reintentar (C-02).
3. Si no confirma: **cancelacion**, vuelve sin cambios (C-03).
4. Si no tiene turnos: **vacio**, se explica cómo pedir uno (C-04).

## Tarea 2: <verbo + objeto>

no-aplica: cancelacion — la tarea es solo de lectura.
