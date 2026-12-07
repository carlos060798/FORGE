# Verificación: una especificación con aclaraciones pendientes no se aprueba

> Autoevaluación de Claude, sin revisión independiente. 2026-12-05. La spec sigue en borrador.
> Probado en Windows con `node --test tests/aclaraciones-pendientes.test.js` (proyectos y estado del usuario temporales).

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | Orden real en un proceso aparte, sin terminal: se detiene antes de pedirlo |
| CA-001-02 | Con prueba | |
| CA-001-03 | Parcial | La spec limpia llega hasta la exigencia de terminal; la aprobación completa en un terminal real no se automatiza |
| CA-001-04 | Con prueba | |
| CA-001-05 | Con prueba | |
| CA-001-06 | Con prueba | |
| CA-001-07 | Con prueba | |
| CA-001-08 | Parcial | Se prueba la función con una huella distinta, no una carrera real |

## Límites

- Evita olvidos, no mala fe: la marca se puede borrar o citar como ejemplo.
- Solo mira Markdown de forma aproximada: bloques con valla y comillas de código en una misma línea. Un bloque sangrado cuenta como texto.
- No revisa aprobaciones registradas antes de este cambio; `run` y `resume` no cambian.
- Las órdenes del asistente (`commands/`) no se cambiaron: siguen recomendando aclarar antes.
- Linux y macOS: sin probar.
