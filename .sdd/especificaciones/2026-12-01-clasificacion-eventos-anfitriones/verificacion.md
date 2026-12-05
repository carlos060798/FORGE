# Verificación: Clasificación de eventos de las otras herramientas y raíz neutra del proyecto

> **Estado: verificación sin aprobar.** La spec sigue en borrador: la aprobación es del dueño y ningún agente la marca.
> Fecha: 2026-12-01 · Rama `tmp/f7h` · Origen: informe D3 del barrido de dependencia de Claude Code.

## Criterios

| Criterio | Estado | Prueba |
|---|---|---|
| **CA-H01** `edits[]` en una herramienta desconocida se evalúa como `MultiEdit` | **`[V]`** Cursor `MultiEdit` hacia `.claude/settings.json` da 2 (antes 0); un secreto en `edits[].new_string` da 2 en los seis anfitriones; control: un archivo ordinario existente da 0 | `tests/clasificacion-eventos-anfitriones.test.js`, bloque CA-H01 |
| **CA-H02** `notebook_path` / `new_source` se evalúa como `NotebookEdit` | **`[V]`** opencode `notebookedit` hacia una ruta crítica da 2 (antes 0); un `new_source` con secreto da 2; control: un cuaderno ordinario da 0 | bloque CA-H02 |
| **CA-H03** `url` se evalúa como `WebFetch` | **`[V]`** Windsurf `browser` hacia metadatos de nube, `file:`, `localhost`, `127.0.0.1` y `[::1]` da 2 (antes 0); control: `https://example.com` da 0 | bloque CA-H03 |
| **CA-H04** lo que no cambia | **`[V]`** nombre conocido, orden, escritura, lectura, búsqueda, `mcp_*`, `webfetch` y una orden con `url` conservan su clasificación; las pruebas existentes de `hooks-anfitrion` siguen verdes sin tocarlas | bloque CA-H04 y `tests/hooks-anfitrion.test.js` |
| **CA-H05** los seis anfitriones coinciden | **`[V]`** `edits`, `url` y cuaderno dan 2 en cursor, copilot, gemini, codex, windsurf y opencode | bloque CA-H05 |
| **CA-H06** `FRAGUA_PROYECTO` con respaldo en `CLAUDE_PROJECT_DIR` | **`[V]`** la neutra manda; sin ella vale la de Claude; la forma antigua vale; si las dos formas de Fragua discrepan se ignoran y vale la de Claude. La copia autónoma fija las tres variables a su propia raíz y avisa si el entorno traía otra | bloque CA-H06 y 07; `guardian-autonomo*` siguen verdes |
| **CA-H07** raíz por marcas desde un subdirectorio | **`[V]`** con el nivel `sandbox` en la raíz, escribir fuera del proyecto desde `src/profundo` da 2 (antes 0 porque medía desde el subdirectorio); sin marcas usa el directorio de trabajo | bloque CA-H06 y 07 |
| **CA-H08** la memoria no escribe en `~/.claude` fuera de Claude Code | **`[V]`** con `FRAGUA_ANFITRION=gemini` no se crea `~/.claude/projects`; con `claude` o sin la variable sigue propagando (controles) | bloque CA-H08 |
| **CA-H09** documentos | **`[V]`** `docs/contrato/evento-herramienta.md` incluye Windsurf y opencode, la tabla de clasificación por campos, la raíz del proyecto y la memoria fuera de Claude; `docs/hooks.md` ya no se titula solo «Hooks de Claude Code»; `docs/ANFITRIONES.md` con la fecha de esta revisión; `aprobar.js` dice «tu herramienta de código (por ejemplo, Claude Code)» | pruebas de documentación existentes |

## Lo que se hizo

- `core/instalacion/hooks-anfitrion.js`: `clasificarDesconocida` mira primero los campos (orden → `Bash`; ruta con `edits[]` → `MultiEdit`; `notebook_path`/`new_source` → `NotebookEdit`; ruta con contenido → `Write`; URL → `WebFetch`; ruta sola → `Read`). `webfetch` ya reconocido por el hook conserva su nombre. `traeOrdenOCamino` cuenta también la URL, para el caso anidado.
- `claude-hooks/shared/entorno.js`: `raizDelProyecto` lee `FRAGUA_PROYECTO`/`FORGE_PROYECTO` y, si no, `CLAUDE_PROJECT_DIR`; nueva `raizPorMarcas`.
- `cli/comandos/guardian.js`: sin variable, `fragua guardian evaluar` mide desde la raíz por marcas.
- `claude-hooks/guardian-anfitrion.js`: fija `FRAGUA_ANFITRION` para los anfitriones que no son Claude; `claude-hooks/agent-memory.js` no lee ni escribe `~/.claude/projects` si esa variable está y no es `claude`.
- `claude-hooks/guardian-entrada.js`: la raíz de la copia gana también sobre `FRAGUA_PROYECTO` y `FORGE_PROYECTO`.

## Decisiones tomadas

- **Prioridad de la raíz:** `FRAGUA_PROYECTO` manda sobre `CLAUDE_PROJECT_DIR` (ambas las fija quien lanza la herramienta, no el agente). La copia autónoma las pisa todas con la suya.
- **`url` y ruta:** con `url` y ruta con contenido, `Write`; con `url` y ruta sin contenido, `WebFetch`.
- **`edits[]` sin ruta** no se clasifica como `MultiEdit` (sin ruta el hook bloquearía por otra razón y habría falsos positivos con herramientas que usan `edits` para otra cosa); queda como límite.
- **Raíz por marcas:** la carpeta personal y la carpeta temporal del sistema nunca cuentan como raíz. La primera versión solo excluía la personal y una marca suelta en la carpeta temporal movía la raíz de todos los proyectos creados dentro (8 pruebas de `hooks-anfitrion` en rojo en esta máquina); es un riesgo inherente a buscar marcas hacia arriba: un `.git` o `.sdd` suelto en un ancestro desplaza la raíz.
- **`FRAGUA_ANFITRION` y no la ausencia de variables de Claude** para decidir lo de la memoria: la copia autónoma fija `CLAUDE_PROJECT_DIR` en todos los anfitriones, así que esa variable no distingue.
- **Una prueba que cambié al escribirla, no al implementar:** el control «MultiEdit sobre un archivo ordinario pasa» necesita que el archivo exista, porque el hook bloquea `Edit` y `MultiEdit` sobre un archivo inexistente (comportamiento anterior, sin tocar).

## Huecos

- **Cerrados (hallazgo T3b):** Cursor `MultiEdit`, opencode `notebookedit`, Windsurf `browser` con URL; y por la regla general, cualquier herramienta desconocida con esos campos en los seis anfitriones.
- **Cerrados (E1, T5, M1):** variable neutra de raíz, raíz por marcas y memoria fuera de Claude Code.
- **Abiertos:**
  - Una herramienta desconocida con `edits[]` y sin ruta, o con `new_source` y sin ruta, pasa (nada que medir contra rutas críticas; un secreto dentro no se mira).
  - `WebSearch`, `mcp__*` y `Glob` sin nombres sensibles siguen sin evaluarse.
  - Una herramienta desconocida con `url` y un campo distinto de `url`/`uri`/`urls` (p. ej. `link`, `href`) pasa.
  - La identidad automática del agente sigue sin rellenarse en las otras herramientas (T10 de la spec del guardián autónomo, `--agente`).

## No verificado

- Que Cursor, Copilot, Gemini, Codex, Windsurf y opencode envíen `edits[]`, `notebook_path`, `new_source` o `url` con esos nombres de campo, y desde qué directorio ejecuten el hook. Ninguna herramienta distinta de Claude Code está probada en real.
- Linux y macOS.
- Los proyectos con hooks ya instalados conservan la copia vieja del guardián hasta `fragua update`.
