# Verificación: la documentación dice lo que el producto hace

> Estado: verificación sin aprobar. La spec sigue en `borrador`: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/arq-docs` (desde `9f0a41e`). Pruebas en rojo antes de tocar los documentos: commit `d40eda9`.

## Cómo se comprobaron las frases

Contra el código y ejecutando la orden en proyectos temporales con carpeta personal temporal: `fragua init --integracion <x> --con-hooks --con-mcp` para las diez herramientas con carpeta propia y `--global` para Claude Code; `doctor` y `config validate` en el proyecto de Codex; `run` sin proveedor (salida 12) y con `anthropic` sin clave (6); eventos simulados contra la copia instalada del guardián (Codex: `cd` y borrado de carpetas se bloquean, `.mcp.json`, `opencode.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, `CLAUDE.md`, `>>` sobre `.sdd/estado.json` y `cat .en*` pasan; Windsurf: bloquea escritura y lectura de `.env` además de la terminal; opencode: el plugin bloquea escritura, edición y lectura de `.env`). Lo relativo a Codex CLI y Gemini CLI reales sale de las verificaciones de las specs citadas: no se repitió aquí.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 sin frases retiradas | **Tiene prueba** | `tests/docs-sin-afirmaciones-retiradas.test.js` (lista `RETIRADAS_AUDITORIA`). Solo detecta las frases listadas, no otras formas de decir lo mismo |
| CA-001-02 tablas con todas las herramientas | **Tiene prueba** | `tests/docs-al-dia.test.js` |
| CA-002-01 índice de especificaciones | **Tiene prueba** | ídem |
| CA-002-02 registro de cambios | **Tiene prueba** | ídem |
| CA-003-01 camino para quien no programa | **Tiene prueba** de presencia | ídem. **Ninguna persona lo ha seguido** |
| CA-003-02 índice de la documentación | **Tiene prueba** | ídem |
| CA-004-01, CA-004-02 enlaces | **Tiene prueba** | `tests/docs-enlaces-relativos.test.js`; no comprueba anclas ni enlaces externos; excluye `docs/archivo/` (allí hay enlaces rotos, anteriores) |

## No se hizo o no se verificó

- La revisión no es de toda la documentación: se corrigieron las filas de H12, las frases señaladas por las cuatro correcciones y lo falso hallado al pasar. Documentos como `architecture.md`, `core-concepts.md`, `extending-forge.md`, `GLOSARIO.md` o `docs-site/` no se releyeron enteros.
- Las cabeceras «Última revisión» de los documentos tocados dicen qué parte se revisó; el resto conserva su fecha.
- `docs/ESTADO-ACTUAL.md` lleva el marcador `{{CIFRAS-SUITE-FINAL}}` en la fila de pruebas: lo sustituye quien ejecute la batería completa. Aquí **no** se ejecutó `npm test` completo.
- La constitución (`.sdd/memoria/constitucion.md`, líneas 41 y 153) sigue diciendo `forja-mvp` y `claude-hooks/`: es del dueño y no se edita.
- Specs anteriores fechadas «2026-12-03» y escritas el 2026-12-02 (H18): no se cambian fechas.

## Defectos de código hallados al verificar (sin corregir aquí)

- `fragua config validate` avisa «modelo desconocido» sobre la configuración recién instalada (`cli/comandos/config.js`). Anotado en `docs/PROBLEMAS-CONOCIDOS.md` C-17.
- El texto que se instala en `AGENTS.md` (`core/instalacion/adaptar-anfitrion.js`) dice que `cd` antes de la ruta y borrar la carpeta «no se detectan»: hoy se bloquean.
- `fragua init --global` para Claude Code registra en la carpeta personal la orden anclada a `$CLAUDE_PROJECT_DIR/.claude/hooks/`, que en un proyecto sin instalación local no existe (comprobado el archivo escrito). Otro frente lo estaba corrigiendo; si su cambio altera el comportamiento, revisar `docs/ANFITRIONES.md` («Instalar») y `docs/referencia-cli.md` (`--global`).

## Pruebas ejecutadas

`tests/docs-*.test.js`, `higiene-proyecto-abierto`, `consistency`, `consistencia-cifras`, `garantias-documentadas`, `referencia-cli`, `ordenes-citadas`, `enlaces-no-verificados`, `release-safety`, `salidas-honestas`, `sitio-docs`, `empaquetado`, `mcp-despliegue`: 304 de 304. `npm run typecheck` y los tres `--verificar`: en verde. `npm run emular`: 26 instalaciones, 0 fallos.

## Texto para CHANGELOG e INDICE

Aplicado directamente en `CHANGELOG.md` y `.sdd/INDICE.md` por esta misma spec, junto con el de las cuatro correcciones.
