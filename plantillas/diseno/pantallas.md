# Pantallas del MVP

<!-- Plantilla de disenador-de-producto y wireframe-mvp. Nombre de pantalla = verbo + objeto. Máximo 7 sin firma de alcance. -->

| Pantalla | Archivo | Tarea de la persona | Criterios |
|---|---|---|---|
| 01 Confirmar turno | `pantallas/01-confirmar-turno.html` | confirmar que irá | C-01, C-02, C-03 |

## 01 Confirmar turno

Jerarquía (lo que la persona necesita saber, en orden): 1 número de turno · 2 hora · 3 estado · 4 acción principal.

| n | Elemento | Hace | Criterio |
|---|---|---|---|
| 1 | Número de turno | dice qué turno tiene | C-01 |
| 2 | Hora | dice cuándo le toca | C-01 |
| 3 | Botón «Confirmar turno» | guarda la confirmación | C-01 |

Estados: vacío (sin turnos) · error (no se guardó) · carga (consultando el turno).
