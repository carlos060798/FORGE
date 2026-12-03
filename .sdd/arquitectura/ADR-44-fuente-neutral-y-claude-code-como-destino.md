# ADR-44: Fuente neutral de la metodología; Claude Code es un destino generado más

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-01
> Spec relacionada: 2026-12-01-independencia-del-anfitrion; amplía ADR-19 (niveles neutrales), ADR-39 (guardián autónomo) y ADR-40 (fuente neutral de comandos)
> Autor: Claude (auditoría externa; pendiente de aceptación por el dueño)
> Evidencia: inventario de dependencias en la spec §1, medido sobre el árbol `1b88c49` el 2026-12-01

## Contexto

Las fuentes de `agents/`, `skills/` y `commands/` están escritas en el formato de Claude Code y el instalador las **reescribe** para las otras once integraciones (ADR-40 convirtió esa reescritura en un catálogo de datos). Eso tiene tres costes: (1) Claude Code recibe la fuente tal cual y las demás una traducción, así que no se prueban igual; (2) cada construcción nueva de Claude Code (un campo, una orden, una variable) entra en la fuente y obliga a añadir una regla al catálogo; (3) el manifiesto del plugin y el `.mcp.json` del paquete, que son empaquetado de Claude Code, viven en la raíz y mezclan servidores ajenos (`playwright`, `github`) con el producto.

El motor ya es independiente del anfitrión (verificado el 2026-12-01: `fragua verificar` con Docker real, `fragua mcp` en tres perfiles y `fragua api`, sin Claude Code). El problema está solo en la capa de metodología y en el empaquetado.

## Decisión

1. La fuente de verdad de agentes, skills y comandos usa un **vocabulario propio de Fragua** (niveles `alto|medio|economico`; herramientas `leer|escribir|editar|buscar|terminal|web|delegar`; `solo_lectura`), sin campos ni nombres de ningún producto.
2. Cada anfitrión, **Claude Code incluido**, recibe un artefacto **generado** desde esa fuente por una tabla de ida y vuelta, versionado en `anfitriones/<clave>/` y comprobado en la CI. El plugin de Claude Code declara los artefactos generados, no la fuente.
3. El contrato del guardián (`evento-herramienta.md`) se expresa en ese vocabulario; los nombres de Claude Code pasan a ser una tabla más de `hooks-anfitrion.js`.
4. El empaquetado de Claude Code (`.claude-plugin/`, `.mcp.json`) declara solo lo que es de Fragua; los servidores MCP ajenos son ejemplos opcionales.

Se hace por fases (spec §4): la fase 1 (manifiesto conforme, skills sin `model:`, servidores ajenos fuera) no cambia la forma de las fuentes; la fase 2 (agentes y contrato neutrales, carpeta `guardian/`) sí, y exige la prueba por huella de que Claude Code recibe lo mismo que hoy.

## Alternativas consideradas

- **A. Seguir reescribiendo la fuente de Claude Code al instalar (hoy)**: rechazada porque la fuente nunca será neutral y Claude Code queda sin probar por el mismo camino que las demás.
- **B. Fuente neutral y traducción en tiempo de instalación, sin artefactos versionados**: rechazada porque el plugin de Claude Code (marketplace) no pasa por `fragua init`: necesita archivos ya generados en el repositorio.
- **C. Fuente neutral con generadores por anfitrión y artefactos versionados (elegida)**: es el patrón que ya funciona con `skills-generadas/` (comandos → skills) y mantiene a Claude Code como anfitrión de referencia sin privilegio de formato.

## Consecuencias

### Positivas
- Una sola fuente, once destinos iguales; añadir una herramienta es añadir una tabla y un generador, no una regla de reescritura.
- El manifiesto del plugin pasa a cargar según la referencia oficial (hoy una clave desconocida en `userConfig` impide la carga).
- Desaparecen del paquete las descargas y los servidores remotos ajenos.

### Negativas
- La fase 2 toca más de 170 referencias a `claude-hooks/` y decenas de pruebas.
- Las skills pierden el modelo por skill en Claude Code (campo fuera del estándar).

### Neutrales
- Claude Code sigue siendo el único anfitrión probado en real; la decisión no cambia eso, solo quita el privilegio de formato.

## Cuándo revisitar

Si el estándar Agent Skills o la Agentic AI Foundation publican un formato común de agente (frontmatter) que cubra herramientas y nivel de modelo: entonces la fuente neutral debe ser ese formato, no uno propio.

## Referencias

- Referencia del manifiesto del plugin de Claude Code (leída el 2026-12-01): https://code.claude.com/docs/en/plugins/manifest-reference
- Especificación Agent Skills (leída el 2026-12-01): https://agentskills.io/specification
- AGENTS.md y la Agentic AI Foundation (Linux Foundation): https://openai.com/index/agentic-ai-foundation/
- Revisión 2026-07-28 del protocolo MCP (Streamable HTTP sin sesiones, autorización OAuth 2.1): https://modelcontextprotocol.io/specification/2026-07-28/changelog
