# effort-router: nivel de Fragua → modelo, por proveedor

Detalle de la skill `effort-router`: [volver a SKILL.md](../SKILL.md).

Correspondencia que usa el registro de modelos de Fragua (`guardian/model-registry.js`) para anotar en `consumo.jsonl` qué modelo correspondería a cada agente. Es una tabla de observabilidad, no un enrutado en tiempo de ejecución. Los identificadores cambian con el tiempo: la fuente es el código del registro, no este archivo, y lo que pongas en `modelos:` de `.sdd/sdd.config.yaml` manda sobre ella.

| Nivel de Fragua | Anthropic (por defecto) | OpenAI (si hay `OPENAI_API_KEY`) | Google (si hay `GOOGLE_API_KEY`) | Cuándo aplica |
|---|---|---|---|---|
| `alto` | claude-opus-5-5 | gpt-4o | gemini-2.0-flash | Arquitectura, crítica, seguridad, revisión |
| `medio` | claude-sonnet-5-5 | gpt-4o-mini | gemini-2.0-flash | Implementación, pruebas, specs |
| `economico` | claude-haiku-5-5 | gpt-4o-mini | gemini-2.0-flash-lite | Documentación, despliegue, formato, operaciones |

Los agentes del Grupo A (`arquitecto`, `critico`, `revisor`, `seguridad`, `asesor-datos`, `product-designer`) usan siempre el proveedor por defecto, sin importar el entorno. Si no hay proveedor alternativo disponible, todo cae en el proveedor por defecto.
