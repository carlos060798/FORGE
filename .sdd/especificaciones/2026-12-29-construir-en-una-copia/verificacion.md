# Verificación: construir en una copia de trabajo

Autoevaluación del 2026-12-30 en Windows 11. Sin revisión independiente y sin modelos reales (proveedor de pruebas). La especificación está sin aprobar.

Las pruebas usan Git y procesos de verdad, con un Docker falso. Todas están en `tests/copia-de-trabajo.test.js`.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí | Completa, matada a mitad y retomada. Se compara el contenido de cada archivo, la rama y el índice |
| CA-001-02 | Sí | |
| CA-001-03 | Sí | |
| CA-002-01 | Sí | La orden no se tecleó en una terminal real |
| CA-002-02 | Sí | |
| CA-002-03 | Sí | El fallo a mitad se provoca en la segunda escritura. No se cortó la luz |
| CA-002-04 | Sí | |
| CA-002-05 | Sí | |
| CA-003-01 | Sí | Un espía anota cada acceso al `.sdd` de la copia durante una construcción completa: ninguno |
| CA-003-02 | Sí | |
| CA-003-03 | Sí | El tope compartido entre procesos es el de siempre (`tests/gasto-reservado.test.js`): el libro de gasto no cambia de sitio |
| CA-003-04 | Sí | |
| CA-003-05 | Sí | |
| CA-003-06 | Sí | |
| CA-003-07 | Sí | `fragua comprobar` sobre la copia se ejecutó además una vez a mano con Docker real: DEMOSTRADO, y `fragua copia` lo reconoció |
| CA-004-01 | Sí | |
| CA-004-02 | Sí | |
| CA-004-03 | Sí | En Windows, con una unión de carpetas |
| CA-004-04 | Sí | |
| CA-004-05 | Sí | El guardián se evalúa sin herramienta real |
| CA-005-01 | Sí | |
| CA-005-02 | Sí | |
| CA-005-03 | Sí | |

Sin comprobar: Linux y macOS, Git LFS, un repositorio muy grande, una construcción completa en la copia con Docker real y con un modelo real.
