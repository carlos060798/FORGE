# effort-router en Claude Code

Detalle de la skill `effort-router`: [volver a SKILL.md](../SKILL.md).

Esta skill depende de una función propia de Claude Code: el **nivel de esfuerzo** de la sesión. Lo que sigue lo documenta Claude Code (https://code.claude.com/docs/en/model-config, leído el 2026-12-02) y **no se ha probado dentro de Claude Code** al escribir este archivo. No hay equivalente confirmado en Codex, Gemini CLI ni Antigravity, y aquí no se inventa ninguno.

## Cómo se ajusta el esfuerzo

| Qué | Cómo (según la documentación) |
|---|---|
| En la sesión activa | `/effort` abre un selector; `/effort <nivel>` lo fija; `/effort auto` borra el nivel guardado |
| Al abrir la herramienta | variable de entorno `CLAUDE_CODE_EFFORT_LEVEL=<nivel>` (la de mayor precedencia) o la opción `--effort <nivel>` |
| Por defecto, en la configuración | la clave `effortLevel` (`low`, `medium`, `high` o `xhigh`; `max` no se admite ahí) |
| Solo mientras corre una skill o un subagente | el campo `effort` de su cabecera |

Niveles: `low`, `medium`, `high`, `xhigh` y `max`; los disponibles dependen del modelo (si pides uno que el modelo no admite, usa el más alto admitido por debajo). El nivel por defecto también depende del modelo.

## Correspondencia con los niveles de la skill

| Esfuerzo de la tabla | Nivel de Claude Code |
|---|---|
| `bajo` | `low` |
| `medio` | `medium` |
| `alto` | `high` (o `xhigh` en agentes del Grupo A con decisiones de arquitectura o seguridad) |

## Cómo se ajusta el modelo

Los agentes de Fragua declaran un **nivel** (`alto`, `medio`, `economico`) y el generador de agentes de Claude Code lo traduce al modelo de esa herramienta (`anfitriones/claude/agents/`). Para cambiar el modelo de la sesión se usa el selector de modelo de la herramienta. Para cambiarlo en un agente de un proyecto instalado: edita su copia en la carpeta de tu herramienta. Solo si trabajas en el repositorio de Fragua: edita `agents/<nombre>.md` y regenera con `node scripts/generar-anfitriones.mjs`.

## Lo que Claude Code no hace (todavía)

El registro de modelos de Fragua (`guardian/model-registry.js`) resuelve qué modelo usaría cada agente y lo anota en `consumo.jsonl`, pero **no cambia el modelo en tiempo de ejecución**: Claude Code no ofrecía a un hook una forma de cambiar el modelo de un agente en curso cuando se escribió esto. Si lo ofrece ahora, la skill no lo usa.
