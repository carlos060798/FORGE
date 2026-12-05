# Especificación: Defectos pequeños de agnosticismo

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-01
> Relacionada con: informe `docs/analisis/DEPENDENCIA-CLAUDE-CODE-2026-12-01.md` (barrido D1 a D5), spec `2026-11-29-fuente-neutral-comandos` (alternativa (a))

## 1. Contexto y motivación

El barrido de dependencia de Claude Code del 2026-12-01 halló defectos pequeños en lo que Fragua instala y en lo que dice de sí mismo. La idea del repositorio es que sea agnóstico del agente; estos defectos hacen que, fuera de Claude Code, un comando falle o una instrucción prometa algo que no existe.

## 2. Defectos

- **P-01 `/sdd.construir` apunta a un archivo que no se instala.** Ejecuta `${CLAUDE_PLUGIN_ROOT:-.}/core/ir-to-spec-mapper.js`, y una instalación de proyecto no contiene `core/`: el paso 1 falla en cualquier herramienta distinta del plugin de Claude Code.
- **P-02 la regla de adaptación del hook de memoria solo reconoce una forma de la frase.** Reescribe «hook `agent-memory.js`» en minúscula y dentro de una oración que termina en punto. `adr-indexer`, `memory-compactor` y `observabilidad-consumo` quedan diciendo «Hook `agent-memory.js` detecta…» en otras herramientas, donde ese hook no existe.
- **P-03 `/sdd.constitucion` lee `$1`,** que solo Claude Code sustituye; en otra herramienta el valor llega vacío sin avisar. **`/sdd.comprimir` habla solo de `CLAUDE.md`** como el archivo de instrucciones del proyecto.
- **P-04 textos desfasados:** `RELACION-CON-CLAUDE-CODE.md` omite Gemini entre los proveedores; `ESTADO-ACTUAL.md` dice «solo Anthropic se ha probado con llamadas reales» mientras `PRUEBAS-INDEPENDIENTES.md` registra una ejecución con Gemini; `ESTADO-ACTUAL.md` cuenta «12 herramientas» (son 10 herramientas y 2 carpetas comunes); `PROBLEMAS-CONOCIDOS.md` T-1 describe una degradación silenciosa que el código ya no tiene (falla cerrado con código 11).
- **P-05 las plantillas de incidencias piden solo «Claude Code versión»** y «tools de Claude Code».
- **P-06 `.sdd/docs/` se copia con menciones de «Claude Code» (41 de 52 documentos).**

## 3. Requisitos y criterios de aceptación

### Requisito 001: `/sdd.construir` funciona en una instalación de proyecto (P-01)

- **CA-001-01** Existe `fragua mapear-ir`, que lee `.sdd/ir.json` y `.sdd/product-design.json` del proyecto (o de `--cwd`) y escribe `.sdd/spec-draft.json` con el mismo contenido que produce `mapIRToSpec`.
- **CA-001-02** Sin uno de los dos archivos de entrada sale con 1 y dice cuál falta; con una opción desconocida sale con 2; `--help` muestra su uso.
- **CA-001-03** No usa red, ni modelo, ni ejecuta nada del proyecto, y solo escribe `.sdd/spec-draft.json`.
- **CA-001-04** En una instalación limpia para Claude (perfil completo) y para Gemini, el paso 1 de `/sdd.construir` usa el mapper del plugin solo si existe y, si no, `fragua mapear-ir`; no queda ninguna orden que invoque un archivo `core/` que la instalación no contiene.

### Requisito 002: la adaptación no deja el hook de memoria como si existiera (P-02)

- **CA-002-01** En la salida adaptada para las 11 herramientas que no son Claude, ningún artefacto contiene «hook `agent-memory.js`» (con cualquier mayúscula) como una capacidad.
- **CA-002-02** La salida para Claude no cambia (huella igual).
- **CA-002-03** Los residuos `agent-memory.js` de `adr-indexer` y `memory-compactor` bajan y los de `observabilidad-consumo` desaparecen; ninguna cifra de `RESIDUOS_CONOCIDOS` sube.

### Requisito 003: argumentos y archivo de instrucciones (P-03)

- **CA-003-01** `/sdd.constitucion` dice qué hacer si `$1` no llega sustituido (preguntar la descripción en texto) y su script no falla con `$1` vacío.
- **CA-003-02** `/sdd.comprimir` presenta `AGENTS.md` o `CLAUDE.md` como archivos de instrucciones del proyecto, sin romper su uso en Claude.

### Requisito 004: los textos dicen lo que el código hace (P-04)

- **CA-004-01** `RELACION-CON-CLAUDE-CODE.md` lista a Gemini entre los proveedores.
- **CA-004-02** `ESTADO-ACTUAL.md` y `PRUEBAS-INDEPENDIENTES.md` dicen lo mismo sobre qué proveedor se probó con llamadas reales; lo que no se pudo repetir aquí queda «no verificado».
- **CA-004-03** `ESTADO-ACTUAL.md` dice «10 herramientas y 2 carpetas comunes» donde decía «12 herramientas».
- **CA-004-04** `PROBLEMAS-CONOCIDOS.md` T-1 figura como resuelto, con la evidencia (código de salida 11 y su prueba).

### Requisito 005: plantillas de incidencias neutrales (P-05)

- **CA-005-01** Ninguna plantilla de incidencias pide solo la versión de Claude Code: piden «herramienta de código y versión».

## 4. Fuera de alcance

- La frase de la constitución «ningún módulo fija un proveedor» (hay un respaldo `anthropic` en `core/llm-providers/index.js`): es del dueño; solo se anota la discrepancia.
- La identidad del producto («plugin de Claude Code»), el respaldo `anthropic` del selector y el SDK como dependencia opcional (necesitan ADR).
- P-06 se investiga y solo se corrige si es barato y seguro; si no, queda como límite declarado.

## 5. Qué no se puede probar aquí

- Que otra herramienta ejecute `fragua mapear-ir` o lea las instrucciones nuevas: ninguna herramienta distinta de Claude Code está probada.
