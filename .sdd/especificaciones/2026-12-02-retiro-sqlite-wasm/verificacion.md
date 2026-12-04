# Verificación: retiro de `@sqlite.org/sqlite-wasm` y aviso de traducción no revisada

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/limpieza` (desde `tmp/integracion`).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 `package.json` con dos dependencias de ejecución | **Tiene prueba** | `tests/retiro-sqlite-wasm.test.js` (R001); en rojo antes del cambio (commit `1f8bb5b`) |
| CA-001-02 `package-lock.json` coincide y no guarda el paquete | **Tiene prueba** | misma suite. El archivo se editó a mano (la entrada de `dependencies` del proyecto raíz y el bloque `node_modules/@sqlite.org/sqlite-wasm`); antes se comprobó que ningún otro paquete del archivo lo exigía |
| CA-001-03 ningún archivo de código nombra `@sqlite.org` | **Tiene prueba** | misma suite, sobre `core/`, `cli/`, `guardian/`, `claude-hooks/` y `scripts/`; además se buscó `sqlite` en todo el árbol: lo que queda es `node:sqlite` nativo (`core/decisions/decision-store.js`, `guardian/agent-memory.js`, `guardian/shared/config.js`), el patrón de archivos `*.sqlite` vetados y el detector de `better-sqlite3` |
| CA-001-04 documentos vigentes sin el paquete y sin «tres dependencias» | **Tiene prueba** | misma suite (cada documento por separado; la nota de migración y el mapa de módulos, con su frase exacta). `docs/archivo/` no se toca: son documentos históricos |
| CA-001-05 documentos con fecha conservan su texto y llevan nota de superado | **Tiene prueba** | misma suite (DOFA, SEGURIDAD-CIBER, PROBLEMAS-CONOCIDOS) |
| CA-001-06 ADR-33 sigue en `propuesta` con la nota de la orden del dueño | **Tiene prueba** | misma suite |
| CA-001-07 la constitución sigue diciendo «dos dependencias» | **Tiene prueba** | misma suite; no se editó |
| CA-002-01 aviso en la primera línea de las dos traducciones | **Tiene prueba** | misma suite; `tests/higiene-proyecto-abierto.test.js` (órdenes, cifras, versión y enlaces) sigue verde |
| CA-002-02 las pruebas de la entrada bilingüe siguen pasando | **Tiene prueba** | `tests/higiene-proyecto-abierto.test.js` |

## Lo que no se hizo ni se probó

- **Instalación limpia con `npm ci` y la matriz de la CI** con el lockfile editado a mano: no se ejecutaron (el worktree comparte `node_modules` con otro y no se debe reinstalar). El lockfile se validó como JSON y por coincidencia con `package.json`; la CI debe confirmarlo.
- **El cambio de estado del ADR-33** y de esta spec: es del dueño.
- **La revisión humana de la traducción**: el aviso lo declara, no lo sustituye.

## Nota del 2026-12-03

CA-001-07 (la constitución sigue diciendo «dos dependencias») queda superado: el dueño aceptó la enmienda 1.2.0 (ADR-61), que quita la cifra. La prueba comprueba ahora el texto enmendado.
