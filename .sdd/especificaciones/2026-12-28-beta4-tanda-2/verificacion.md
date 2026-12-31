# Verificación: cerrar el ciclo y no perder lo ya hecho

> La especificación sigue en borrador: nada de esto la aprueba.

| Criterio | Prueba | Estado |
|----------|--------|--------|
| CA-001-01 | `tests/beta4-cerrar-ciclo.test.js` | Hecho, con proveedor de pruebas y Docker falso |
| CA-001-02 | `tests/beta4-cerrar-ciclo.test.js` | Hecho. No se comprobó con un modelo real que repetir una tarea ya construida termine sin pausa: sus pruebas pueden pasar desde el principio y quedar en revisión |
| CA-001-03 | `tests/beta4-cerrar-ciclo.test.js` | Hecho en `fragua status`; `status --json`, el panel y la herramienta `estado` no llevan el avance (no se cambió el contrato público) |
| CA-001-04 | `tests/beta4-cerrar-ciclo.test.js` | Hecho |
| CA-001-05 | `tests/beta4-ordenes-al-pie-de-la-letra.test.js` | Hecho sobre los bloques de terminal; no se probó con un asistente real |
| CA-001-06 | `tests/beta4-instalacion-y-diagnostico.test.js` | Hecho para `init --modo`. Los requisitos que el modo exige declarar (puertas) se siguen avisando |
| CA-001-07 | `tests/beta4-instalacion-y-diagnostico.test.js` | Hecho |

La suite completa no se ejecutó en esta tanda: solo archivos sueltos y las dos comprobaciones de tipos.
