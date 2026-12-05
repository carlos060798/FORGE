# Especificación: validación del plugin con la herramienta oficial y requisitos previos de la beta

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: spec `2026-12-01-independencia-del-anfitrion` (CA-001-04, D5); decisión 10 del análisis del 2026-12-02 (publicar `5.0.0-beta.1`)
> Fuente: `claude plugin validate .` de Claude Code 2.1.333, ejecutado el 2026-12-02 sobre la rama `tmp/plugin` (salida completa en `verificacion.md`)

## 1. Contexto y motivación

La spec de independencia del anfitrión dejó sin hacer `claude plugin validate`, porque la CLI no estaba a mano. Estaba instalada con la extensión de VS Code de Claude Code (`resources/native-binary/claude.exe`). Al ejecutarla, el manifiesto y el marketplace pasan («Validation passed with warnings»), pero la lista «Provides» muestra el servidor MCP `fragua` **dos veces**: una desde `mcpServers` de `plugin.json` (con `${CLAUDE_PLUGIN_ROOT}`) y otra desde `.mcp.json` de la raíz, que el plugin carga siempre. La segunda usa la ruta relativa `cli/index.js`, que desde un proyecto ajeno no existe. Es un defecto del plugin que la prueba actual no ve: `tests/plugin-manifest.test.js` exige las dos declaraciones.

## 2. Objetivo

El servidor MCP de Fragua se declara en un solo sitio, funciona instalado como plugin (ruta anclada a la raíz del plugin y proyecto del usuario) y sigue funcionando al abrir este repositorio con Claude Code. Los avisos restantes del validador quedan registrados como estado real, sin esconderlos.

## 3. Requisitos y criterios de aceptación

### Requisito 001: una sola declaración del servidor MCP

- **CA-001-01** `plugin.json` no declara `mcpServers`; el servidor lo declara solo `.mcp.json` de la raíz.
- **CA-001-02** `.mcp.json` ancla la ruta a la raíz del plugin con un valor por defecto para el uso dentro de este repositorio (`${CLAUDE_PLUGIN_ROOT:-.}/cli/index.js`) y pasa el proyecto del usuario con la misma forma (`--cwd ${CLAUDE_PROJECT_DIR:-.}`), con el perfil `verificacion`.
- **CA-001-03** `claude plugin validate .` lista el servidor `fragua` una sola vez.

### Requisito 002: estado real de la validación

- **CA-002-01** `verificacion.md` guarda la salida del validador oficial, con su versión, y dice qué avisos quedan y por qué: `CLAUDE.md` en la raíz del plugin (es el archivo de contribuidores del repositorio y no se carga como contexto), icono ausente (solo lo pide el directorio de plugins), línea de instalación del README (se escribe cuando exista el marketplace publicado) y hosts de red sin declarar (consejo; ninguna parte del plugin sale a la red).
- **CA-002-02** Lo que el validador no cubre queda dicho: carga real desde un marketplace publicado, el análisis de seguridad y la revisión de políticas del directorio.

### Requisito 003: guion de la prueba manual F5 y lista previa a la beta

- **CA-003-01** `docs/PRUEBA-MANUAL-F5.md` permite al dueño probar Fragua en Codex CLI o en Cursor en unos 15 minutos: qué ejecutar, qué observar y qué anotar. No promete capacidades que el código no tiene; cada paso dice qué se comprobó ya por máquina y qué solo puede ver una persona en la herramienta real.
- **CA-003-02** `docs/LISTA-PREVIA-BETA.md` enumera cada requisito previo a publicar la beta con su estado real y quién lo hace.

## 4. Fuera de alcance

Publicar, crear el marketplace, añadir icono, ejecutar la prueba F5 en una herramienta real (la hace el dueño), declarar `network.hosts`.
