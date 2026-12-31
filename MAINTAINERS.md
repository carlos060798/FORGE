# Quién mantiene cada parte

Dice quién cuida cada área hoy. Las reglas de decisión están en [GOVERNANCE.md](GOVERNANCE.md).

Estados: **mantenido** (se corrige y se prueba), **experimental** (se corrige cuando se puede; sin garantía) y **sin mantener** (nadie la ha probado con la herramienta real ni se compromete a hacerlo).

## Áreas

| Área | Estado | Quién |
|---|---|---|
| Guardián y aprobaciones | mantenido | el dueño |
| Motor, `verificar` y tope de gasto | mantenido | el dueño |
| Instalación y actualización | mantenido | el dueño |
| Servidor MCP | experimental | el dueño |
| Integraciones externas | experimental | el dueño |
| Diseño (skills, roles y comprobador) | experimental | el dueño |
| Panel (`fragua ui`) | experimental | el dueño |
| Documentación | mantenido | el dueño |
| Linux | experimental | el dueño |
| macOS | sin mantener | nadie |

## Herramientas de código

Ninguna tiene todavía una sesión real registrada. Claude Code y Codex CLI son las dos herramientas objetivo ([docs/ANFITRIONES.md](docs/ANFITRIONES.md)).

| Clave | Estado | Quién |
|---|---|---|
| `claude` | experimental | el dueño |
| `codex` | experimental | el dueño |
| `gemini` | sin mantener | nadie |
| `antigravity` | sin mantener | nadie |
| `copilot` | sin mantener | nadie |
| `cursor` | sin mantener | nadie |
| `windsurf` | sin mantener | nadie |
| `opencode` | sin mantener | nadie |
| `kiro` | sin mantener | nadie |
| `zed` | sin mantener | nadie |
| `goose` | sin mantener | nadie |
| `agents` | sin mantener | nadie |
| `generica` | sin mantener | nadie |

## Regla de subida y bajada

Propuesta: la confirma quien mantiene el proyecto. Los niveles de cada herramienta son los de [docs/ANFITRIONES.md](docs/ANFITRIONES.md) (no son los estados de las tablas de arriba). Cómo se aporta un adaptador: [CONTRIBUTING.md](CONTRIBUTING.md).

- Un adaptador empieza en **Documentación**.
- **Sube** a **Simulación** cuando su caso de conformidad ejecuta la orden registrada; y a **Real** solo cuando una persona anota, con versión de la herramienta y fecha, que la herramienta instalada leyó o arrancó lo que instala Fragua.
- **Baja** un nivel si la herramienta cambia un formato y la anotación deja de valer, o si su caso falla y nadie responde por él antes de la siguiente versión. Si además no se puede instalar sin romper algo, se retira con aviso en la tabla de retirada y se borra solo en una versión mayor.
