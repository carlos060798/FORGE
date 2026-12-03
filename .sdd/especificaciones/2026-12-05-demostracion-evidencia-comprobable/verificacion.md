# Verificación: la demostración dice cómo comprobar después lo que dejó

> Estado: verificación sin aprobar. La spec sigue en borrador. Escrita por quien implementó; **no es una revisión independiente**.
> Equipo: Windows 11, Node 24.20, Docker Desktop. Rama `trabajo/fix-entrega`, a partir de `b043b23`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 lo dice al terminar | **Tiene prueba** | `tests/demostracion.test.js`, «evidencia CA-001-01» (aislamiento sustituido por un doble) |
| CA-001-02 siguiendo la indicación se comprueba | **Tiene prueba, solo con el aislamiento real** | Mismo archivo, caso «con Docker de verdad», ejecutado con `FORGE_TEST_DOCKER=1` el 2026-12-05: pasa. No corre por defecto |
| CA-001-03 borrando no se indica | **Tiene prueba** | «evidencia CA-001-03» |

## No verificado

- Las dos líneas de ejemplo por terminal no se ejecutan en ninguna prueba (la prueba pasa la variable al proceso).
- `--informe-entrega` sobre el proyecto de la demostración; Linux.
