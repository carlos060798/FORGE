# Verificación: documentación experimental atada a simulaciones

> Autoevaluación de Claude, 2026-12-03. Sin revisión independiente. La spec sigue en borrador.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/simulaciones.test.js` |
| CA-002-01 | Con prueba | La prueba compara los identificadores; que el texto de cada fila sea fiel se revisó a mano |
| CA-003-01 | Con prueba | |

## Límites

- Se corrigieron los pasajes encontrados con búsquedas sobre Docker, órdenes y rutas citadas. No se releyó entera cada una de las páginas: pueden quedar frases antiguas, sobre todo en documentos históricos y de análisis.
- `README.en.md` y `QUICK-START.en.md` son traducciones automáticas; la página nueva no está traducida.
