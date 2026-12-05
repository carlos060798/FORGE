# cache-audit en Claude Code

Detalle de la skill `cache-audit`: [volver a SKILL.md](../SKILL.md).

Esta skill depende de la semántica de la caché de prompts de Anthropic tal como la usa Claude Code: un prefijo estable del prompt se cachea y las invocaciones siguientes pagan una fracción del coste de entrada (la documentación de Anthropic habla de reducciones de hasta el 90 % en los bloques que no cambian). Eso **no se ha medido aquí** y no hay un equivalente confirmado en Codex, Gemini CLI ni Antigravity: en esas herramientas la skill solo sirve como lista de patrones a evitar.

## Dónde están los agentes en Claude Code

- Agentes instalados en el proyecto: `.claude/agents/*.md`.
- Agentes del paquete: `$(fragua ruta-paquete)/agents/*.md` (fuente neutral) y `$(fragua ruta-paquete)/anfitriones/claude/agents/*.md` (lo que se instala).

Para auditar lo que Claude Code carga de verdad, añade `.claude/agents/*.md` a la variable de la skill:

```bash
AGENTES=".claude/agents/*.md $(fragua ruta-paquete)/agents/*.md"
```

## Cómo se marca el bloque estable

Con la API de Anthropic, el bloque estable se marca con `cache_control`; hay que separar el prompt de sistema en un bloque estable (primero) y uno dinámico (al final), y el proveedor detecta y cachea el prefijo. Cómo (o si) lo expone Claude Code a un agente definido en un archivo `.md` no se ha comprobado aquí: comprueba la documentación de Claude Code antes de prometer un ahorro.
