# Verificación: Documentación veraz (parte 4A)

> Estado: parcial. Esta rama (4A) solo cubre los criterios de seguridad y la prueba; 4B y 4C van en sus ramas.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-V01 «falla cerrado» acotado | Hecho | `README.md`, `docs/hooks.md` (Protocolo), `SECURITY.md`, `docs/GARANTIAS-Y-LIMITES.md`, `docs/SEGURIDAD-PARA-NOTECNICOS.md`; contrastado con `claude-hooks/pre-tool-guard.js` (`fallarCerrado`, «evento sin herramienta») |
| CA-V02 límites abiertos | Hecho | `docs/hooks.md` «Límites que siguen abiertos»; los cuatro `test.todo` de `tests/guardian-limites.test.js`. `cat .en*` y `Glob`/`WebSearch`/`mcp__*` figuran como límites sin prueba propia |
| CA-V03 anfitriones, `PATH`, `CLAUDE_AGENT_NAME`, Docker | Hecho | `docs/hooks.md`, `SECURITY.md`, `docs/GARANTIAS-Y-LIMITES.md`, `docs/SEGURIDAD-PARA-NOTECNICOS.md`. El comportamiento de Gemini, Codex y Windsurf (falla abierto) es el declarado por su documentación, **no verificado en ejecución** |
| CA-V04 qué bloquea hoy y `init` fusiona | Hecho | `docs/hooks.md`; contrastado con CHANGELOG fases 1A, 1B y 2 |
| CA-V05 lenguaje para no técnicos | Hecho | `docs/SEGURIDAD-PARA-NOTECNICOS.md` |
| CA-V06 a CA-V09 (4B) | No es de esta rama | — |
| CA-V10, CA-V11 (4C) | No es de esta rama | — |
| CA-V12 prueba de patrones prohibidos | Hecho, en rojo hasta fusionar 4B y 4C | `tests/docs-sin-afirmaciones-retiradas.test.js`: las dos pruebas de la prueba pasan; la del recorrido de documentos falla mientras queden `npx forge`/`npx fragua`/`presupuesto.tope_usd` en los archivos de 4B |

No verificado: que el registro anclado a `$CLAUDE_PROJECT_DIR` funcione en cada anfitrión; el comportamiento real de las otras seis herramientas.
