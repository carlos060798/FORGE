# Verificación: probar lo que se publica, y no callar lo que no protege

> **Autoevaluación de Claude, sin revisión independiente.** La especificación está en borrador y sin aprobar; ninguna persona ha revisado este cambio. 2026-12-05, Windows 11, Node 24.20.0.

## Criterios y cómo se comprobaron

| Criterio | Cómo | Resultado |
|---|---|---|
| CA-001-01 | `tests/copia-publica-probada.test.js` ejecuta `release-safety` dentro de una copia generada; la omisión usa `motivoDeOmision`, que ya tenía sus pruebas en `tests/copia-publica.test.js` | Pasa. Fuera de una copia marcada la entrada se sigue exigiendo |
| CA-001-02 | La misma prueba, con un repositorio pequeño: la sonda comprueba dentro de la copia que lo no publicable no está, que está la marca, que `bin/orden` conserva el permiso de ejecución (100755 en el índice) y que las dependencias se encuentran; después, que el origen no cambia, que la carpeta temporal queda vacía y que el borrado no sigue el enlace a las dependencias | Pasa. **El permiso se mira en el índice de git:** en Windows no hay bit de ejecución en el disco |
| CA-001-03 | La misma prueba ejecuta 15 archivos de prueba que miran qué archivos hay (lista fija en el propio archivo) dentro de una copia de `HEAD` | Pasa; tarda unos 70 s y por eso está en `tests/lentos.txt`. Prueba **lo confirmado**: un cambio sin confirmar no entra |
| CA-001-04 | La misma prueba lee `RELEASE-CHECKLIST.md`: `npm run probar:copia` aparece antes del primer `git push` de la secuencia | Pasa. Es una búsqueda de texto |
| CA-002-01 | `tests/avisos-que-faltaban.test.js`: cuatro formas de pedir el modo clásico (orden, orden con `--force`, archivo, ambos) y `resume`; sale con 7, sin marca de pruebas ejecutadas en el equipo y sin llamadas al modelo | Pasa |
| CA-002-02 | Misma prueba: con `informar` corre y lo dice; sin sección o con `modo: no` no aparece nada de revisión | Pasa |
| CA-003-01 | Misma prueba, con un `claude` de mentira que solo responde a `--version`: 2.1.100 dice que no protege; 2.1.200 conserva el aviso anterior | Pasa. Con la versión sin saber, el texto no cambia |
| CA-003-02 | Misma prueba, sobre `leerConfigTelemetria` y `crearTelemetria`: `on`, `yes`, `2` y `verdadero` avisan; vacío, `0`, `no`, `false`, `off` y el SDK desactivado no | Pasa |

## Lo que se ejecutó sobre la copia pública

- **Antes de corregir** (copia `91e1c03`, generada de `c99422e` con `--padre origin/main`, extraída con git en una carpeta aparte y con permisos de ejecución): `npm run test:rapido` dentro de ella, 6408 pruebas, 6362 pasan, **4 fallan**, 36 omitidas, 6 pendientes, 1661 s. Fallos: las dos entradas de `files[]` de `release-safety` (propias de la copia) y otras dos que **también fallaban en la rama de desarrollo**: `solo-la-orden-fragua` (el patrón del nombre antiguo casaba con `/sdd-especificar`; ya corregido en `trabajo/beta-cierre`) y `un-solo-nombre` (un literal del guardián). Ninguna otra prueba dependía de lo no publicable.
- **Después de corregir** (copia generada de `612ba26`, con `node scripts/probar-copia.mjs --padre origin/main -- node scripts/pruebas.mjs rapido`): 6431 pruebas, 6387 pasan, **0 fallan**, 38 omitidas (las dos más son las entradas de `files[]` que la copia no lleva), 6 pendientes, 1274 s. Además, dentro de otra copia de ese mismo commit, 15 archivos lentos de instalación y publicación (`instalacion-*`, `hook-instalado`, `init-plantillas`, `higiene-ejecutable`, `contrato-publico`, `puesta-al-dia-revision`, `restos-retirados`, `pruebas-por-fases`, `skills-guiones-seguros`, `doctor-instalacion`, `escritura-global` y esta misma): 406 pruebas, 402 pasan, 0 fallan, 4 omitidas, 353 s. Los commits posteriores solo tocan este archivo. **No se ejecutó la lista completa de pruebas lentas** dentro de la copia.

## Límites

- La prueba incluida en la suite solo ejecuta una lista de archivos y de lo confirmado. La comprobación completa es `npm run probar:copia`, que hay que ejecutar a mano (tarda lo de la suite) y no está en la integración continua: el repositorio público solo recibe copias.
- Las dependencias de la copia son las del repositorio de trabajo (enlazadas); una instalación limpia con `--instalar` no se ejecutó.
- La integración continua de GitHub no se ha ejecutado sobre la copia.
- El modo clásico sigue sin revisar: lo que cambia es que ya no se salta en silencio.
- El aviso de versión de Claude Code se probó con un `claude` falso: ninguna sesión real.
