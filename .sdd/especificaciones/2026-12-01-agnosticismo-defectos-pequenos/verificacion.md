# Verificación: Defectos pequeños de agnosticismo

> **Estado: verificación sin aprobar.** La spec sigue en borrador: la aprobación es del dueño y ningún agente la marca.
> Fecha: 2026-12-01. Rama de trabajo: `tmp/f7d`. Pruebas: `tests/agnosticismo-defectos-pequenos.test.js` (13 pruebas, en rojo antes del código en un commit aparte).

## Criterio a criterio

| Criterio | Estado | Cómo se comprobó |
|---|---|---|
| CA-001-01 `fragua mapear-ir` escribe `.sdd/spec-draft.json` igual que `mapIRToSpec` | **Verificado** | Prueba que ejecuta el CLI en una carpeta temporal y compara con `mapIRToSpec` (igualdad profunda). |
| CA-001-02 códigos de salida y `--help` | **Verificado** | Sin `product-design.json` sale con 1 y lo nombra; opción desconocida sale con 2; `--help` muestra el uso. |
| CA-001-03 solo escribe `.sdd/spec-draft.json` | **Verificado** | La prueba compara el árbol antes y después. No se midió la red: el módulo no importa nada de red (lectura del código). |
| CA-001-04 `/sdd.construir` no invoca un `core/` ausente | **Verificado en texto** | Instalación limpia de `claude` y de `gemini` (perfil completo): el paso 1 usa `node "$MAPPER"` solo tras comprobar `[ -f "$MAPPER" ]` y la raíz del plugin, y si no, `fragua mapear-ir`. No se ejecutó el paso completo con un modelo ni en otra herramienta. |
| CA-002-01 ninguna skill, comando o rol adaptado promete el hook de memoria | **Verificado** | Se midió la salida de gemini (carpeta `.gemini/`) tras el cambio; la comparación antes/después de toda la carpeta `.gemini/` mostró exactamente tres skills cambiadas por la regla (`adr-indexer`, `memory-compactor`, `observabilidad-consumo`) más `sdd-construir` (cambio de P-01). Las otras 10 herramientas usan el mismo catálogo, pero solo se midió gemini. |
| CA-002-02 la salida para Claude no cambia | **Parcial** | La regla solo se aplica al instalar en las otras 11 herramientas, y `tests/adaptacion-garantias.test.js` (CA-N04: lo instalado para Claude es idéntico, por huella, al paquete) pasa. **El fuente de `sdd.construir`, `sdd.constitucion` y `sdd.comprimir` sí cambió, a propósito, y por tanto también lo que recibe Claude** (el cambio es de texto y no altera lo que hace en Claude). No se comparó una huella de la instalación de Claude antes y después. |
| CA-002-03 los residuos bajan y ninguno sube | **Verificado** | `RESIDUOS_CONOCIDOS`: `adr-indexer` 2→1, `memory-compactor` 2→1, `observabilidad-consumo` desaparece, y `sdd.construir` pierde `.claude/`; el trinquete exige actualizarlos y la prueba pasa. `sdd.comprimir` sigue en 5 (los cambios nombran `AGENTS.md` o `CLAUDE.md` juntos, no bajan la cifra). |
| CA-003-01 `/sdd.constitucion` y `$1` | **Verificado en texto** | El comando dice qué hacer si el argumento llega vacío o sin sustituir y el script usa `${1:-}`. La cifra de residuo `$1` no subió (el texto menciona `$1` una sola vez). No se probó en una herramienta que no sustituya `$1`. |
| CA-003-02 `/sdd.comprimir` | **Verificado en texto** | Presenta `AGENTS.md` o `CLAUDE.md` como archivos de instrucciones. Los dos ejemplos de la orden siguen usando `CLAUDE.md`. |
| CA-004-01 Gemini en `RELACION-CON-CLAUDE-CODE.md` | **Verificado** | La línea de proveedores lo lista; también en `ESTADO-ACTUAL.md`. |
| CA-004-02 `ESTADO-ACTUAL.md` y `PRUEBAS-INDEPENDIENTES.md` coinciden | **Parcial** | Se reconciliaron: ambos registran Anthropic y Gemini con llamadas reales (según los registros del 2026-10-25, transcritos a mano) y OpenAI propiamente dicho y Ollama solo con servidores falsos. **No se pudo repetir ninguna llamada real aquí** y el texto lo dice («no verificado aquí»). El proveedor nativo `gemini` sigue sin probar con la API real (lo registrado fue por el endpoint compatible). |
| CA-004-03 «12 herramientas» | **Verificado** | `ESTADO-ACTUAL.md` dice «10 herramientas y 2 carpetas comunes (`generica` y `agents`)». |
| CA-004-04 T-1 resuelto | **Verificado** | `PROBLEMAS-CONOCIDOS.md` T-1 figura como resuelto el 2026-11-29 con la evidencia (código 11, `ErrorSinHerramientas`, `tests/turnos-multiproveedor.test.js`). |
| CA-005-01 plantillas de incidencias | **Verificado** | `bug_report.md` pide «Herramienta de código y versión» y `agent_proposal.md` ya no dice «tools de Claude Code». `fallo.md` no pedía la versión de Claude Code. |

## Pruebas ejecutadas

- 401 pruebas, 0 fallos, en estos archivos: `agnosticismo-defectos-pequenos`, `adaptacion-garantias`, `construcciones-claude`, `instalacion-equivalencia`, `instalacion-skills-comandos`, `skills-solo-claude`, `agentes-nativos`, `comandos-estado-json`, `camino-ligero-comandos`, `camino-ligero-accesible`, `consistencia-cifras`, `sitio-docs`, `docs-sin-afirmaciones-retiradas`, `alcance-plataforma`, `contrato-publico`, `cli-ayuda`, `release-safety`, `windows-primero`.
- No se corrió la suite completa.

## Hecho sin una prueba nueva

- `fragua mapear-ir` aparece en la ayuda general y en `docs/referencia-cli.md`.
- Se regeneraron solo tres skills de `skills-generadas/` (`sdd-construir`, `sdd-constitucion`, `sdd-comprimir`); el resto, que cambiaba solo por finales de línea, se revirtió.

## Decisiones y límites declarados

- **P-06 (`.sdd/docs/` sin adaptar): no se corrige.** La instalación copia `docs/` tal cual (`copyMd`, sin pasar por `adaptar`). Adaptar «Claude Code» a «tu herramienta de código» volvería falsos documentos que hablan de Claude Code como una herramienta concreta (`ANFITRIONES.md`, `RELACION-CON-CLAUDE-CODE.md`, `GLOSARIO.md`); no es barato ni seguro. Queda como límite: esa carpeta nombra «Claude Code» en 41 de 52 documentos, y algunos citan el hook `agent-memory.js` como capacidad de Claude Code, lo cual es cierto en ese contexto.
- **Listas de «9 de 12 claves»:** el barrido D5 lo mencionaba; busqué en `docs/` y el README listas de herramientas con `grep` y no hallé una afirmación equivocada: las listas de Cursor, Copilot, Gemini, Codex y Windsurf son de las herramientas **con hook**, y las de «Codex, Cursor, Copilot, Gemini y otras» son ejemplos. No se cambió nada por este punto.
- **Discrepancia anotada, no tocada (es del dueño):** la constitución dice «ningún módulo fija un proveedor», pero `core/llm-providers/index.js:199` elige `anthropic` cuando no hay proveedor ni credenciales. Es una decisión suya (ADR si se quiere quitar el respaldo).
- **Efecto secundario aceptado:** en `adr-indexer` la frase de captura automática se sustituye por una línea que, en esa skill, deja huérfana la lista numerada que sigue; en `observabilidad-consumo` la línea sustituida deja de ser un ítem de lista. Esas skills dependen del hook de Claude Code y fuera de él no funcionan solas: el texto ya no promete que sí.
- **No verificado:** que otra herramienta ejecute `fragua mapear-ir` o lea las instrucciones nuevas (ninguna está probada), ni el paso 1 completo con datos reales.

## Para el CHANGELOG

- **Defectos pequeños de agnosticismo (spec `2026-12-01-agnosticismo-defectos-pequenos`, borrador).** Nueva orden `fragua mapear-ir` (convierte `.sdd/ir.json` y `.sdd/product-design.json` en `.sdd/spec-draft.json`, sin red ni modelo): `/sdd.construir` la usa cuando el mapper del plugin no está, porque una instalación de proyecto no contiene `core/` y antes fallaba. La regla de adaptación del hook de memoria reconoce «Hook» con cualquier mayúscula y líneas sin punto final: `adr-indexer`, `memory-compactor` y `observabilidad-consumo` ya no prometen en otras herramientas un hook que no existe. `/sdd.constitucion` dice qué hacer si el argumento llega vacío o sin sustituir; `/sdd.comprimir` habla del archivo de instrucciones del proyecto (`AGENTS.md` o `CLAUDE.md`). `RELACION-CON-CLAUDE-CODE.md` lista a Gemini; `ESTADO-ACTUAL.md` y `PRUEBAS-INDEPENDIENTES.md` se reconcilian sobre qué proveedor se probó con llamadas reales (transcrito a mano, no repetido: no verificado) y cuenta «10 herramientas y 2 carpetas comunes»; `PROBLEMAS-CONOCIDOS.md` T-1 pasa a resuelto (falla cerrado con código 11). Las plantillas de incidencias piden «herramienta de código y versión». Límite: `.sdd/docs/` se copia sin adaptar. No verificado en ninguna herramienta distinta de Claude Code.
