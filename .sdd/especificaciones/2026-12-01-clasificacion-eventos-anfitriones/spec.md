# Especificación: Clasificación de eventos de las otras herramientas y raíz neutra del proyecto

> Estado: borrador (sin aprobar). La aprobación es del dueño del proyecto; ningún agente la marca.
> Fecha: 2026-12-01
> Origen: barrido de dependencia de Claude Code, informe D3 (hooks y guardián), hallazgos T3b, E1, T5 y M1.
> Relacionada con: `2026-11-29-guardian-autonomo`, `2026-11-30-guardian-endurecimiento-windows`, ADR-43 (Windows y español).

## 1. Qué pasa hoy

- **Hueco real de seguridad, probado por el barrido:** fuera de Claude Code, una herramienta cuyo nombre no está en la tabla de su anfitrión se clasifica solo por si trae una orden o una ruta. Si trae `edits[]` (MultiEdit), `notebook_path`/`new_source` (NotebookEdit) o `url` (navegador, WebFetch con otro nombre), el evento llega al guardián como `Read` o sin clasificar: Cursor `MultiEdit` sobre `.claude/settings.json` sale 0; opencode `notebookedit` sale 0; Windsurf `browser` con una URL de metadatos de nube sale 0.
- **La raíz del proyecto** solo se puede fijar con `CLAUDE_PROJECT_DIR`. Fuera de Claude Code, `fragua guardian evaluar` lanzado desde un subdirectorio mide desde ese subdirectorio y deja pasar `../.claude/settings.json`.
- **La memoria de agentes** escribe en `~/.claude/projects/<proyecto>/memory/` aunque la herramienta que la llama no sea Claude Code.

## 2. Objetivo

Que la clasificación de un evento mire primero qué CAMPOS trae (orden, edición múltiple, cuaderno, URL, ruta con contenido, ruta sola), no solo el nombre; que la raíz del proyecto tenga una variable neutra; y que Fragua no escriba en el directorio de datos de Claude Code cuando lo llama otra herramienta.

## 3. Criterios de aceptación

- **CA-H01** Un evento de una herramienta desconocida con ruta y `edits[]` se evalúa como `MultiEdit`: Cursor `MultiEdit` hacia `.claude/settings.json` da 2; hacia un archivo ordinario del proyecto da 0.
- **CA-H02** Un evento desconocido con `notebook_path` o `new_source` se evalúa como `NotebookEdit`: opencode `notebookedit` hacia una ruta crítica da 2; hacia un cuaderno ordinario da 0; un `new_source` con un secreto da 2.
- **CA-H03** Un evento desconocido con `url` (`browser`, `fetch_url`, …) y sin orden se evalúa como `WebFetch`: Windsurf `browser` hacia metadatos de nube, `file:` o el propio equipo da 2; hacia una URL pública ordinaria da 0.
- **CA-H04** Controles que no cambian: un nombre conocido con su traducción, una orden, una escritura con ruta y contenido, una lectura con ruta, una búsqueda con `query` y una herramienta `mcp_*` sin campos reconocibles pasan como antes; `webfetch`, ya reconocido por el hook, no cambia de nombre.
- **CA-H05** Los seis anfitriones con hook coinciden en CA-H01 a CA-H03 (mismo suceso, mismo veredicto).
- **CA-H06** La raíz del proyecto se lee de `FRAGUA_PROYECTO` (o `FORGE_PROYECTO`) y, si no están, de `CLAUDE_PROJECT_DIR`. Si las dos formas de Fragua discrepan se ignoran y vale `CLAUDE_PROJECT_DIR` (nunca se elige una al azar). La copia autónoma fija la raíz por su ubicación y esta variable no la cambia.
- **CA-H07** `fragua guardian evaluar` lanzado desde un subdirectorio, sin ninguna de esas variables, mide desde la raíz del proyecto (primer ancestro con `.sdd`, `.fragua`, `.claude` o `.git`, sin contar la carpeta personal ni la carpeta temporal del sistema); si no hay ninguno, usa el directorio de trabajo como hasta ahora.
- **CA-H08** Cuando `fragua memoria registrar` o `.fragua/guardian/entrada.js` llaman a la memoria con un anfitrión distinto de Claude Code, no se escribe en `~/.claude`; con Claude Code sigue igual.
- **CA-H09** Los documentos `docs/contrato/evento-herramienta.md`, `docs/hooks.md` y `docs/ANFITRIONES.md` dicen lo que el código hace (anfitriones incluidos Windsurf y opencode) sin afirmar que ninguna herramienta distinta de Claude Code esté probada.

## 4. Fuera de alcance

Probar con las herramientas reales (nombres, eventos y directorio de trabajo reales de cada una: no verificado). Cambiar las reglas de `core/evidencia/guardian-reglas.js`.

## 5. Riesgos

- Un navegador o herramienta web con campo `url` pasa a evaluarse: solo bloquea las URL locales o de metadatos, que ya bloqueaba el hook para `WebFetch`.
- Una herramienta con `url` y ruta con contenido se clasifica como escritura (más estricta); con `url` y ruta sin contenido, como `WebFetch`.
- Buscar la raíz por marcas puede elegir un ancestro equivocado en proyectos anidados: gana el más cercano al directorio de trabajo.

## 6. Qué NO se puede probar sin la herramienta real

Que cada herramienta envíe `edits[]`, `notebook_path` o `url` con esos nombres de campo, y desde qué directorio ejecuta el hook.
