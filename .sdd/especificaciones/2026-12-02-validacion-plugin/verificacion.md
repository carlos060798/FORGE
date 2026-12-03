# Verificación: validación del plugin y requisitos previos de la beta

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/plugin` (desde `tmp/integracion`).
> Herramienta: Claude Code 2.1.333, el `claude.exe` de la extensión de VS Code (`%USERPROFILE%\.vscode\extensions\anthropic.claude-code-2.1.333-win32-x64\resources\native-binary\`). No está en el PATH de la shell.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 `plugin.json` sin `mcpServers` | **Tiene prueba** | `tests/plugin-manifest.test.js`; en rojo antes del cambio (commit `e56a4ec`) |
| CA-001-02 `.mcp.json` con `${CLAUDE_PLUGIN_ROOT:-.}` y `${CLAUDE_PROJECT_DIR:-.}` | **Tiene prueba** | misma suite. El servidor arranca con esos valores por defecto desde la raíz del repositorio y responde `tools/list` (comprobado a mano, revisión 2026-07-28) |
| CA-001-03 el validador lista `fragua` una vez | **Comprobado a mano** | antes: dos líneas `mcpServers: fragua …`; después: una. La prueba automática no puede ejecutar el validador (no está en la CI) |
| CA-002-01 salida del validador y avisos que quedan | **Hecho** | abajo |
| CA-002-02 lo que el validador no cubre | **Hecho** | abajo |
| CA-003-01 guion de la prueba manual F5 | **Hecho (guion), sin ejecutar** | `docs/PRUEBA-MANUAL-F5.md`. Los comandos del paso 1 se ejecutaron en carpetas temporales: `init --integracion codex --con-hooks` y `--integracion cursor --con-hooks` instalan lo que el guion lista, `doctor` informa la integración y el guardián autónomo da salida 2 con `cat .env` y salida 0 con `ls` (evento de Codex y de Cursor). El paso 2, en la herramienta real, no se probó |
| CA-003-02 lista previa a la beta | **Hecho** | `docs/LISTA-PREVIA-BETA.md` |

## Salida del validador (`claude plugin validate .`, después de la corrección)

Resultado: `Validation passed with warnings`, código de salida 0.

- Manifiesto del marketplace y del plugin válidos; 31 skills, 39 comandos, 14 agentes y 2 scripts de `bin/` reconocidos con el espacio de nombres `fragua:`.
- `mcpServers: fragua stdio node ["${CLAUDE_PLUGIN_ROOT:-.}/cli/index.js","mcp","--cwd","${CLAUDE_PROJECT_DIR:-.}","--perfil","verificacion"]`, una sola vez.

Avisos que quedan, sin esconderlos:

| Aviso | Qué es | Qué se hace |
|---|---|---|
| `CLAUDE.md` en la raíz del plugin no se carga como contexto | Es el archivo de contribuidores del repositorio (importa `AGENTS.md`) | Nada: el plugin no lo necesita. El contexto que se entrega va en skills |
| Icono ausente (`ICON_MISSING`) | Solo lo exige el directorio de plugins, «no cambia el resultado» según el propio validador | Pendiente del dueño: un PNG cuadrado de 512 a 2048 píxeles, menos de 2 MB |
| El README no tiene una línea que instale `fragua` desde un marketplace | Consejo; el comando es `/plugin install fragua --marketplace <propietario>/<repositorio>` | No se escribe hasta que el marketplace exista y esté publicado: sería afirmar algo que aún no se puede hacer |
| Hosts de red sin declarar (`network.hosts`) | Consejo del validador para las partes que no pudo leer (servidor MCP, skills, comandos, `bin`) | No se declara nada sin saber qué campos acepta el esquema; el servidor del plugin usa el perfil `verificacion`, que no sale a la red |

## Lo que `claude plugin validate` no cubre

- La **carga real desde un marketplace publicado**: no se instaló el plugin. En particular, no se vio arrancar el servidor MCP desde `${CLAUDE_PLUGIN_ROOT}`; la expansión con valor por defecto (`:-.`) la acepta el validador, pero eso no prueba que Claude Code la aplique en el `.mcp.json` de un plugin.
- El **análisis de seguridad y la revisión de políticas** del directorio de plugins, que el propio comando dice que no ejecuta.
- Los **hooks de Claude Code**: el plugin no declara hooks; el guardián se instala en el proyecto con `fragua init`.
- Una herramienta real distinta de Claude Code: es la prueba F5, que hace el dueño.

## Pruebas ejecutadas

`tests/plugin-manifest.test.js`, `release-safety`, `consistency` y `tests/mcp-*.test.js`: 309 pruebas, 306 pasan, 0 fallan, 3 saltadas. `npm run typecheck`: 0 errores. La suite completa no se ejecutó en esta rama.
