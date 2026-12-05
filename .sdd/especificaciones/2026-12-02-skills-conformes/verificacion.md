# Verificación: skills conformes y sin scripts de Claude Code (B6)

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/fase-b6` (desde `tmp/fase-c`).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 sin comas en `allowed-tools`; validación estricta de las 31 fuentes | **Tiene prueba** | `tests/skills-conformes.test.js` R001; en rojo antes del cambio (commit `8d1856b`) |
| CA-001-02 skills generadas al día | **Tiene prueba** | `node scripts/generar-skills.mjs --verificar` (39 al día); `sdd-crear-agente` regenerada |
| CA-002-01 `SKILLS_SOLO_CLAUDE` vacía y Cursor recibe las cinco | **Tiene prueba** | misma suite; `tests/skills-solo-claude.test.js` reescrita al comportamiento nuevo. `sdd-crear-agente` solo con `--perfil completo` (el esencial no incluye ese comando) |
| CA-002-02 sin `node guardian/` ni `claude-hooks/`; scripts por `fragua …` | **Tiene prueba** | misma suite |
| CA-002-03 `effort-router` declara `compatibility`; la nota de anfitrión no excluye skills | **Tiene prueba** | misma suite, incluida la instalación real en Cursor: la línea `compatibility` se conserva y la skill sigue siendo válida en modo estricto |
| CA-002-04 `sdd.crear-agente` con cabecera neutral, sin `plugin.json`, con `generar-anfitriones.mjs` | **Tiene prueba** (texto) | misma suite comprueba el texto del comando; **no se ejecutó el wizard** con un modelo |
| CA-003-01 `fragua indice indexar|consultar` | **Tiene prueba** | misma suite, con un proyecto temporal real (acorn del paquete) |
| CA-003-02 `fragua memoria consultar` | **Tiene prueba** | misma suite |
| CA-003-03 subcomando desconocido → 1 y el uso; `registrar` intacto | **Tiene prueba** | misma suite; `tests/hooks-anfitrion.test.js` y `tests/guardian-*.test.js` siguen verdes |
| CA-004-01 a CA-004-03 adaptador por integración instalada | **Tiene prueba** | misma suite (con y sin CRLF; dentro y fuera de Claude Code) |
| CA-005-01 documentación | **Hecho** | `ANFITRIONES.md`, `limitations.md`, `ESTADO-ACTUAL.md`, `runtime.md`, nota de anfitrión, CHANGELOG |

## Hallazgos durante la implementación

- Un `compatibility: Diseñada para Claude Code` pasaba por la sustitución «Claude Code» → «tu herramienta de código» al instalar fuera, lo que habría dicho una falsedad. `adaptarSkill` conserva ahora esa línea y el contador de construcciones (`tests/ayudas/medir-construcciones.js`) no la cuenta.
- `effort-router` tenía cuatro «$5, $25, $3…» (precios) que el inventario contaba como argumentos posicionales; se escribieron como «5 USD».
- Los scripts `guardian/*.js` que citaban las skills no resolvían en un proyecto instalado ni con Claude Code (la renombrada `claude-hooks/` tampoco): la CLI `fragua` es el camino común.
- El índice AST necesita `acorn`, dependencia del paquete: por eso `ast-indexer.js` no entra en la copia autónoma del guardián (que solo necesita `node`) y se expone por la CLI.

## Suites ejecutadas

`tests/skills-*.test.js`, `tests/instalacion-*.test.js`, `tests/adaptacion-garantias.test.js`, `tests/construcciones-claude.test.js`, `tests/agents*.test.js`, `tests/agentes-nativos.test.js`, `tests/anfitriones-claude.test.js`, `tests/catalogo.test.js`, `tests/consistency*.test.js`, `tests/plugin-manifest.test.js`, `tests/doctor-*.test.js`, `tests/integraciones-doctor*.test.js`, `tests/hooks-anfitrion.test.js`, `tests/guardian-autonomo-instalacion.test.js`, `tests/sitio-docs.test.js`, `tests/cli-ayuda.test.js`. La suite completa no se ejecutó en esta rama: se corre en el barrido de la cadena antes de proponer la fusión.

## Lo que no se puede probar aquí

Las skills en una herramienta real distinta de Claude Code; `fragua` en el PATH de esa herramienta (las skills lo suponen, como ya hacen los comandos con `fragua run`); el wizard `sdd.crear-agente` de punta a punta.
