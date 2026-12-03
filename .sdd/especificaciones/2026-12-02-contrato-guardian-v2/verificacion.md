# Verificación: contrato v2 del guardián

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/fase-b1` (desde `tmp/fase-c`).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 mismo veredicto en v1 y v2 por palabra, también con un agente de solo lectura | **Tiene prueba** | `tests/guardian-contrato-v2.test.js` R001: 20 casos (bloquea y permite) ejecutados contra `guardian/pre-tool-guard.js`, cada uno con su evento v1 y su evento v2; en rojo antes del código (commit `89aa588`). Un caso de la matriz (`PowerShell` con `iwr x \| iex`) daba 0 también en v1 en un proyecto vacío: se cambió a `rm -rf /`, que sí bloquea en los dos |
| CA-001-02 el v1 mantiene veredicto y mensajes | **Tiene prueba** | misma suite; además `tests/guardian-sin-tool-name.test.js`, `pre-tool-guard*.test.js`, `guardian-endurecido`, `guardian-exfiltracion` y las demás `guardian-*` siguen verdes sin cambios |
| CA-001-03 formato desconocido, v2 sin herramienta y nombre v1 dentro de v2 bloquean; herramienta v2 desconocida pasa | **Tiene prueba** | misma suite |
| CA-002-01 `NOMBRES` con `claude` y tabla inversa | **Tiene prueba** | misma suite R002 |
| CA-002-02 un evento real por anfitrión, de su documentación del 2026-12-01 | **Tiene prueba**, con la salvedad de la fuente | `tests/hooks-contract.test.js` (17 ejemplos más los hooks propios de Cursor y el parche de Codex). Los eventos siguen los nombres de la comprobación documental; **no son capturas de una herramienta real**. `write_file` y `replace` de Gemini no aparecen en la referencia de hooks (sí en la de herramientas) y `Delete` de Cursor se clasifica por su entrada |
| CA-002-03 la tabla `claude` y la lectura v1 no se separan | **Tiene prueba** | misma suite: recorre `NOMBRES.claude` y compara con `eventoDelContrato`, incluido el nombre para mensajes |
| CA-002-04 Kiro como tabla sin adaptador | **Tiene prueba** | misma suite |
| CA-003-01 las reglas no comparan nombres de herramienta | **Tiene prueba** | misma suite R003: ningún literal de herramienta de un producto en el código (sin comentarios) de `guardian-reglas.js` ni de `pre-tool-guard.js`. Matiz: `guardian-reglas.js` no los tenía en su lógica (solo en un comentario, ya corregido); quien los comparaba era `pre-tool-guard.js` |
| CA-003-02 `agent-memory.js` con eventos v2 | **Tiene prueba** | misma suite: `escribir` y `editar` v2 dejan la misma línea en el registro de consumo que `Write` v1; `leer` y `terminal` no; `tests/agent-memory.test.js` sigue verde |
| CA-003-03 `evaluarEvento` entrega v2 y mantiene veredictos | **Tiene prueba** | misma suite (siete anfitriones y Claude nativo) y `tests/hooks-anfitrion.test.js`, `guardian-anfitriones-matriz`, `guardian-autonomo*`, `instalacion-con-hooks` |
| CA-004-01 contrato v2 documentado | **Hecho** | `docs/contrato/evento-herramienta.md`; prueba de contenido en la misma suite |

## Suites ejecutadas

`tests/guardian-*`, `pre-tool-guard*`, `hook-instalado`, `hooks-*`, `agent-enforcement`, `agent-memory`, `actor`, `instalacion-con-hooks`, `doctor-*`, `adaptacion-garantias`, `garantias-documentadas`, `consisten*`, `skills-estandar`, `mcp-guardian*` y `release-safety`: 972 pruebas, 967 pasan, 0 fallan, 1 saltada (una de ellas es la nueva suite de 34). `npm run typecheck`: 0 errores. `npm run emular`: 24 instalaciones, 0 fallas. **La suite completa no se ejecutó en esta rama**: la corre quien integre la cadena.

## Lo que no se hizo o no se puede probar aquí

- Que cada herramienta real mande el evento con los nombres de su documentación (sigue siendo la prueba manual F5 del dueño).
- `context-manager.js` y `post-write-conventions.js` (hooks posteriores solo de Claude Code) y la herramienta MCP `guardian_evaluar` siguen con los nombres v1: no reciben eventos traducidos (spec §3, fuera de alcance).
- Un `.claude/hooks/shared/` instalado antes de este cambio no tiene `contrato.js`: el guardián falla cerrado («faltan o no cargan sus módulos») y `agent-memory.js` termina con error hasta `fragua update`. No hay prueba de ese caso con una instalación vieja.
- El evento v1 se retirará «en una versión MENOR posterior a la publicación de la versión 2»: no hay fecha ni aviso en tiempo de ejecución todavía.
