# Verificación: las dependencias que se prueban son las del proyecto

Autoevaluación del 2026-12-30 en Windows 11 con Docker Desktop. Sin revisión independiente y sin modelo. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 a 03 | Sí, `tests/gestores-bloqueo.test.js` | |
| CA-001-04 y 05 | Sí, con Docker falso | La prueba de CA-001-04 se escribió junto con el arreglo: no se la vio fallar antes |
| CA-002-01 | Sí, `tests/gestores-node.test.js`, `tests/gestores-python.test.js` y, con Docker real, `tests/gestores-docker.test.js` | Los resultados con Docker, abajo |
| CA-002-02 | Sí | Cambia solo el archivo de bloqueo y cambia la imagen |
| CA-002-03 | Parcial | pnpm, Yarn, Bun y npm rechazan un bloqueo que no concuerda; en uv y Poetry **no se detecta** |
| CA-003-01 a 03 | Sí | Se mira lo que entra en la construcción y las órdenes. Con Bun se comprobó además, a mano, que el guion de una dependencia de confianza se ejecuta sin `--ignore-scripts` y no con él |
| CA-003-04 | Sí, `tests/monorepos.test.js` | Mismos argumentos de Docker que antes |
| CA-004-01 a 05 | Sí, `tests/monorepos.test.js` | Con Docker real, dos paquetes a la vez que se usan entre sí |

## Docker real

2026-12-30, Docker 29.7.2, `FORGE_TEST_DOCKER=1 node --test tests/gestores-docker.test.js`, un gestor cada vez: pnpm, Yarn 1, Yarn 4, Bun, uv, Poetry y repositorios con dos paquetes de npm, pnpm, Yarn 1, Yarn 4 y Bun. Los 11 pasan: 22 casos, con el cambio bueno demostrado y el malo no. Cada proyecto lleva además una prueba que falla si la versión instalada no es la bloqueada.

El 2026-12-29, con el equipo saturado, el caso bueno de pnpm agotó los 15 minutos del banco y el de Yarn 4 salió «resultado inestable»; repetidos con el equipo libre, pasan. Un equipo muy cargado puede dar ese «no» a un cambio bueno.

## Avisos graves en varios paquetes

Unido con los avisos graves el 2026-12-30, `tests/monorepos.test.js`: un aviso grave en cualquier paquete impide el éxito del conjunto, y la aceptación de una persona se pide una sola vez con todos a la vista. Cuatro de estas pruebas se vieron fallar antes del arreglo. Mover una prueba de un paquete a otro no tiene prueba propia.

## Sin comprobar

- Linux y macOS, integración continua, y procesadores ARM (la descarga de Bun para ARM no se ha ejecutado).
- El formato 6 de pnpm (pnpm 8) y Yarn 3 con el recorrido entero.
- `fragua run` con un modelo en un proyecto de estos.
- Repositorios reales o grandes: los proyectos de prueba son mínimos.
- La suite completa.
