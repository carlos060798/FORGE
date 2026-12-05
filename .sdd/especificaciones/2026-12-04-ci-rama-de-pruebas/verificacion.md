# Verificación: la integración continua cubre la rama de pruebas

> Fecha: 2026-12-02. Escrita por quien implementó; **no es una revisión independiente**.
> Pruebas: `tests/ci-rama-de-pruebas.test.js` y `tests/consistencia-cifras.test.js`.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho en la forma del archivo | Prueba sobre el texto. Que se dispare en GitHub, sin comprobar: nada se ha subido |
| CA-001-02 | Hecho en la forma del archivo | Prueba |
| CA-001-03 | Hecho en la forma del archivo | Prueba. La subida real, sin comprobar |
| CA-001-04 | Hecho en la forma del archivo | Prueba. El trabajo de evals no se ha lanzado nunca |

Los flujos pasan `actionlint` 1.7.7 salvo un aviso informativo anterior (`ci.yml`, palabra sin comillas a propósito en la lista de archivos con Docker).

## Reproducción en Linux

Suite completa sin Docker en un contenedor `node:22`, sobre `c43bb6d`: 6117 pruebas, 4 fallos, 25 saltadas. Detalle y estado de cada fallo en `docs/PRUEBAS-EN-LINUX.md`. Uno era una prueba anticuada y se corrigió; dos quedan abiertos (barras invertidas en la barrera; candado bajo carga) y uno depende de que haya Docker.

Con `node:20` (Node 20.20.2), sobre `ca2e6d0`: 6172 pruebas, 4 fallos (dos filas de índice de specs sin integrar, barras invertidas y CA-D05), 31 saltadas. Es la primera vez que la suite se mide con Node 20.

Las pruebas nuevas de esta jornada (`verificar-en-ci`, `evals/arnes-evals`) pasaron en ese contenedor (36 de 36), y `pruebas-sin-residuos` en `node:22-alpine` (10 de 10).

## Sin hacer o sin comprobar

- Ninguna ejecución en GitHub Actions.
- Pruebas con Docker real en Linux.
