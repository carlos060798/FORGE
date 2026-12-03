# Verificación: la copia para probar en el otro sistema es fiel

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20, Docker Desktop 29.7.2. Escrita por quien implementó; **no es una revisión independiente**.
> Pruebas: `tests/probar-en-linux-copia.test.js` y `tests/probar-en-linux.test.js`.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | «conserva los nombres no ASCII, también en rutas largas»; en un contenedor, «las pruebas del contenedor ven el nombre con eñe y ejecutan el .sh» (con `FORGE_TEST_DOCKER=1`) |
| CA-001-02 | Hecho | «deja los .sh y el resto de textos con LF aunque el equipo convierta a CRLF» y la prueba en contenedor |
| CA-001-03 | Hecho | «deja los .sh y el resto de textos con LF aunque el equipo convierta a CRLF» (repositorio sin atributos propios y con la conversión activada) |
| CA-001-04 | Hecho | «monta el archivo en solo lectura y lo extrae allí, con código 70 si falla»; la orden ya no lanza ningún archivador en el anfitrión |
| CA-001-05 | Parcial | Se comprueba la orden construida en las dos vías (la misma prueba y «si no se puede extraer, también sale 70»); no se provocó un archivo dañado |
| CA-001-06 | Hecho | «npm ci && npm test, sin socket de Docker» y la de CA-001-04: el único montaje es el archivo |

## Ejecución real con un subconjunto

Sobre una copia de `bea145a`, contenedor `node:22` (imagen descargada para esto y borrada después):

| Terminal | Orden | Resultado |
|---|---|---|
| PowerShell | `node scripts/probar-en-linux.mjs --archivo tests/instalacion-skills-comandos.test.js` | 9 pruebas, 9 pasan, código 0 |
| Git Bash | `node scripts/probar-en-linux.mjs --archivo tests/probar-en-linux.test.js` | 24 pruebas, 24 pasan, código 0 |
| Git Bash | `FORGE_TEST_DOCKER=1 node --test tests/probar-en-linux-copia.test.js` | 6 pruebas, 6 pasan |

## Sin hacer o sin comprobar

- La suite completa en el contenedor con la orden ya corregida.
- La vía que usa una distribución instalada dentro del equipo: no hay ninguna en este equipo.
- `--con-docker-real` con la copia nueva. El montaje de la carpeta anterior tampoco la hacía visible al motor de contenedores del anfitrión con la ruta de dentro.
- En dos intentos (uno por terminal) la orden dijo que el motor de contenedores no respondía y al repetirla funcionó. La comprobación previa tarda a veces mucho en este equipo (se midió una de 25 s con un límite de 60 s); la causa de esos dos casos no se estableció y no se cambió nada.
