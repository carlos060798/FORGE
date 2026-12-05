# Verificación: Independencia del anfitrión

> Estado: verificación parcial, sin aprobar. La spec sigue en borrador y ADR-44 en propuesta: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24. Ramas `tmp/auditoria` (fase 1), `tmp/guardian-exfil` (D2) y `tmp/fase-b` (D4, D5).

## Decisiones del dueño (2026-12-01)

| # | Decisión | Elegida | Estado |
|---|---|---|---|
| D1 | Vocabulario neutral de herramientas | `leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar` | **Hecho en los agentes** (R003); pendiente en el contrato del guardián (R004) |
| D2 | Carpeta `claude-hooks/` | Renombrar a `guardian/` con reexports | **Hecho** |
| D3 | Artefactos generados por anfitrión | `anfitriones/<clave>/` versionado | **Hecho para Claude Code** (`anfitriones/claude/agents/`); los demás se generan al instalar |
| D4 | Motor sin proveedor configurado | Detenerse con error claro | **Hecho** |
| D5 | Nombre del plugin | `fragua` | **Hecho** |
| D6 | Servidores MCP ajenos | Fuera del paquete, ejemplo opcional | **Hecho** |

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 rutas `./` del manifiesto, `agents` como archivos `.md` iguales a `agents/` | **Tiene prueba** | `tests/plugin-manifest.test.js` |
| CA-001-02 `userConfig` estricto | **Tiene prueba** | misma suite |
| CA-001-03 sin identificadores de modelo; niveles neutrales | **Tiene prueba** | misma suite |
| CA-001-04 `.mcp.json` solo con el servidor de Fragua; ajenos en `configuracion-ejemplo/mcp-opcionales.json` | **Tiene prueba** | misma suite; `commands/sdd.qa.md` y `agents/tester.md` remiten al ejemplo |
| CA-001-05 pruebas de consistencia adaptadas | **Hecho** | `tests/consistency.test.js` §7, `tests/release-safety.test.js` §4-5 |
| CA-002-01 skills fuente sin `model:` | **Tiene prueba** | `tests/skills-estandar.test.js` (14 con `metadata.fragua-nivel`) |
| CA-002-02 `validarSkill` estricto sobre las fuentes | **Parcial** | solo tras adaptar; `allowed-tools` con comas sigue en las fuentes (fase 2, B6) |
| CA-002-03 pérdida del modelo por skill en Claude Code declarada | **Hecho** | CHANGELOG |
| CA-003-01 fuente neutral (`nivel`, `herramientas`, `solo_lectura`; sin `model`, `tools`, `color`) | **Tiene prueba** | `tests/anfitriones-claude.test.js`, `tests/agents.test.js`, `tests/catalogo.test.js` |
| CA-003-02 generador para Claude Code y artefactos versionados en `anfitriones/claude/agents/` | **Tiene prueba** | byte a byte contra las 14 copias de referencia (`tests/fixtures/anfitriones/claude/agents/`); `divergencias()` del script; `plugin.json` e `init` usan los generados. Los demás anfitriones se generan al instalar (ya existía) desde la fuente neutral |
| CA-003-03 ida y vuelta neutral ↔ Claude; la traducción nunca amplía | **Tiene prueba** | misma suite |
| CA-003-04 `AGENTES_SOLO_LECTURA` coincide con `solo_lectura: true` | **Tiene prueba (coincidencia, no derivación)** | la lista sigue siendo una constante porque `guardian-reglas.js` se copia a proyectos sin `agents/`; la prueba exige igualdad |
| CA-004-01 contrato v2 | **Sin hacer** | la v1 ya documenta la tabla por anfitrión (`docs/contrato/evento-herramienta.md`) |
| CA-004-02 `guardian-reglas.js` sin nombres de producto | **Sin hacer** | fase 2, B1 |
| CA-004-03 `claude-hooks/` → `guardian/` con reexports | **Tiene prueba** | `tests/guardian-carpeta.test.js`; `tests/hook-instalado.test.js`, `guardian-autonomo*.test.js`, `guardian-cierre-c07.test.js` siguen en verde |
| CA-004-04 identidad y raíz sin variables de Claude | **Tiene prueba (parcial)** | `tests/raiz-del-proyecto.test.js`: `FUENTES_DE_RAIZ` (propias primero, luego `CLAUDE_PROJECT_DIR` y `CURSOR_PROJECT_DIR`); la identidad ya era una lista (`FRAGUA_AGENTE`, `FORGE_AGENTE`, `CLAUDE_AGENT_NAME`). Pendiente: `core/adapters/claude-code-adapter.js` sigue detectando el anfitrión por `CLAUDE_AGENT_NAME` / `.claude/settings.json` |
| CA-005-01 sin proveedor configurado el motor se detiene | **Tiene prueba** | `tests/proveedor-no-configurado.test.js` (motor, CLI `run`/`resume` con código 12, `doctor`); `tests/stub-explicito.test.js` y `tests/doctor-agnostico.test.js` enmendados; `configuracion-ejemplo/sdd.config.yaml` ya no fija `provider: anthropic` |
| CA-005-02 con una señal clara se usa ese proveedor | **Tiene prueba** | misma suite (OpenAI por clave, Ollama por URL, `llm.provider` del archivo, Anthropic elegido sin clave → 6) |
| CA-006-01, CA-006-02 MCP por Streamable HTTP | **Sin hacer** | fase 3 |
| CA-007-01 posicionamiento independiente de la herramienta | **Hecho** | README, `marketplace.json`, `docs/ANFITRIONES.md` |
| CA-007-02 comprobación documental del 2026-12-01 | **Hecho** | `docs/ANFITRIONES.md` |
| D5 plugin `fragua` | **Tiene prueba** | `tests/plugin-manifest.test.js` |

## Lo que no se puede probar aquí

`claude plugin validate` (la CLI de Claude Code no está en este equipo) y la carga real del plugin desde un marketplace; que cada herramienta ejecute el guardián desde `guardian/` o `.fragua/guardian/` (sigue siendo la prueba manual F5 del dueño).
