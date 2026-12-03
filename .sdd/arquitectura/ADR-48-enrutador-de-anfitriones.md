# ADR-48: Enrutador de anfitriones: una tabla de perfiles como única fuente de las diferencias entre herramientas

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-03
> Spec relacionada: 2026-12-03-enrutador-de-anfitriones (y las demás del 2026-12-03); extiende el ADR-44 (fuente neutral y Claude Code como destino)
> Autor: Claude (arquitecto, sesión autónoma del 2026-12-03; pendiente de aceptación por el dueño)

## Contexto

El ADR-44 dejó la fuente de la metodología en formato neutral y a Claude Code como un destino generado. Pero el instalador y el doctor seguían tratándolo como caso base (`esClaude`, `nativa`, `claudeDir`), las diferencias entre herramientas estaban repartidas en cinco tablas, y Antigravity no tenía entrada propia.

## Decisión (propuesta)

1. `core/enrutador/perfiles.js` es una tabla declarativa con un perfil por herramienta. Es la **única** fuente de: carpeta de skills, comandos y su formato, agentes, archivo de instrucciones y puente a `AGENTS.md`, campos de frontmatter, sustituciones, hook (archivo, eventos, semántica de bloqueo, falla abierto), MCP (archivo, formato, dialecto), alcance global y límites de contexto.
2. Ningún módulo del instalador o del doctor compara con una clave concreta de herramienta para decidir qué hacer: consulta una capacidad del perfil. Una herramienta nueva es una fila nueva.
3. Lo que la documentación oficial no confirmó queda en `sinConfirmar` y no sostiene ninguna garantía; `doctor` y `docs/ANFITRIONES.md` lo repiten.
4. El código de cada herramienta que no es una tabla (el adaptador de hook de Antigravity, los escritores de MCP) se declara por el perfil y se prueba contra eventos de la forma documentada.

## Consecuencias

- El instalador se invierte: un núcleo neutral (`.sdd/`, `.fragua/`) y cada herramienta, Claude Code incluido, como adaptador con las mismas obligaciones.
- Hay un acoplamiento a Claude Code que **no se puede eliminar**, porque es del producto: el canal de distribución como plugin, el nivel de esfuerzo `/effort` y la semántica de caché de prompts de dos skills, y la protección de `.claude/` mientras sea un anfitrión. Se declara, no se esconde.
- Mantener la tabla al día exige releer la documentación de cada herramienta; el campo `consultado` de cada perfil dice cuándo se hizo.
