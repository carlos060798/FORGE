# Especificación: configuración MCP para cada herramienta, puentes de instrucciones y agentes de Antigravity

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-03
> Relacionada con: spec `2026-12-03-enrutador-de-anfitriones` (tabla de perfiles, `perfil.mcp`, `perfil.instrucciones.puente`, `perfil.agentes`); spike `2026-12-03-transversalidad/spikes/convenciones-anfitriones.md` (§2-§5); spec `2026-12-02-mcp-http` (transporte HTTP de `fragua mcp`); ADR-48 (propuesta)
> Alcance de esta entrega: módulos puros que devuelven texto y planes. Conectarlos al instalador (`fragua init`/`update`) y a `doctor` es trabajo del arquitecto; el adaptador del hook de Antigravity es de otra entrega.

## 1. Contexto y motivación

Fragua ya expone un servidor MCP (`fragua mcp`, perfil `verificacion` para otra herramienta; transporte HTTP en `127.0.0.1` con secreto) y tiene una tabla de perfiles que dice, por herramienta, en qué archivo y dialecto se declara un servidor MCP. Falta quien escriba esa configuración: hoy la persona copia a mano un fragmento distinto para cada herramienta, y un error al fusionar con su archivo (perder otros servidores, escribir el secreto en claro, activar `trust`) es fácil de cometer.

Dos carencias más del mismo tipo: Claude Code solo lee `AGENTS.md` si no hay `CLAUDE.md` y Gemini CLI solo lo carga con `context.fileName`, de modo que la fuente neutral de instrucciones no les llega sin un puente; y Antigravity ya tiene perfil y carpeta de agentes (`.agents/agents`) pero `agentes-nativos.js` no sabe generar su formato.

## 2. Objetivo

Que el instalador pueda, para cada herramienta cuyo dialecto esté confirmado: (a) escribir la entrada del servidor `fragua` sin perder nada de lo que la persona ya tenía y sin dejar secretos en disco; (b) escribir el puente que hace llegar `AGENTS.md` a Claude Code y a Gemini CLI; (c) generar los agentes de la metodología en el formato de Antigravity. Donde la documentación oficial no confirma un dato, no se escribe nada y se ofrece el fragmento para pegar a mano, marcado «sin confirmar».

## 3. Decisiones

- **Funciones puras.** Ningún módulo lee ni escribe archivos: reciben el texto previo (o `null` si el archivo no existe) y devuelven `{ texto, cambiado, error?, avisos }`. La escritura segura (respaldo, confinamiento, permisos) es del instalador.
- **Dirigido por la tabla.** `planMcp(clave, opciones)` y los puentes leen `perfil.mcp` y `perfil.instrucciones.puente`; ningún módulo pregunta «¿es Claude?». Añadir una herramienta con MCP confirmado es añadir datos al perfil (archivo, raíz, clave de URL, tipo, cómo se refiere al secreto).
- **El secreto nunca va a disco.** El servidor HTTP de Fragua lee el secreto de `FRAGUA_MCP_TOKEN`; la configuración solo lo referencia: `bearer_token_env_var` en Codex, expansión de variable en `headers` en Claude Code, Gemini CLI y Kiro. Si una herramienta no documenta ninguna forma de referirlo (Antigravity), el plan ofrece solo stdio y lo dice; no escribe el secreto «por comodidad».
- **Perfil por defecto `verificacion`** para otra herramienta (una sola herramienta, sin escritura ni gasto). El HTTP solo atiende `verificacion`.
- **Nada que salte la aprobación.** El escritor nunca activa `trust` (Gemini), `autoApprove` (Kiro), `default_tools_approval_mode = "approve"` (Codex) ni equivalentes. Si el archivo de la persona ya los trae, los conserva y avisa; el plan devuelve el texto de la aprobación humana que cada herramienta exige.
- **Fusión no destructiva e idempotente.** Se conservan los demás servidores y claves; la segunda ejecución no cambia nada; un archivo que no se puede interpretar (JSON ilegible o con comentarios, TOML con una forma que el escritor mínimo no maneja) se devuelve con `error` y sin tocar. El TOML se edita por líneas, sin serializador: solo cambian las líneas de la tabla `[mcp_servers.fragua]`; comentarios, orden, finales de línea y el resto del archivo quedan byte a byte.
- **Solo lo confirmado.** Se añade MCP a un perfil únicamente si la documentación oficial vigente lo describe sin ambigüedad. Lo demás queda con `mcp: null` y `planMcp` devuelve el fragmento marcado «sin confirmar».
- **Agentes de Antigravity solo con el vocabulario confirmado.** Se generan con las herramientas que aparecen en la documentación oficial (`read_file`, `write_file`, `edit_file`, `run_command`); las que no tienen equivalente confirmado se omiten (lista igual o más estricta, regla del módulo). Un agente sin ninguna herramienta traducible no se genera.

## 4. Requisitos y criterios de aceptación

### Requisito 001: escritores de la configuración MCP

- **CA-001-01** `planMcp` produce la entrada del servidor `fragua` en el dialecto de Claude Code (`.mcp.json`, `mcpServers`, `type`), Codex (`.codex/config.toml`, `[mcp_servers.fragua]`), Gemini CLI (`.gemini/settings.json`, `httpUrl`), Antigravity (`.agents/mcp_config.json`, `serverUrl`) y Kiro (`.kiro/settings/mcp.json`), con la ruta y las claves que dice el perfil.
- **CA-001-02** Un servidor stdio se lanza con `fragua mcp --perfil verificacion` (más `--cwd` si se pide); uno HTTP apunta a `http://127.0.0.1:<puerto>/mcp` (puerto 3003 por defecto) y solo se admite con el perfil `verificacion`.
- **CA-001-03** Ninguna salida contiene un secreto: el token aparece solo como referencia a `FRAGUA_MCP_TOKEN`; una URL con usuario, contraseña o un parámetro que parezca un secreto se rechaza.
- **CA-001-04** Para Antigravity, que no documenta referencia a variable en las cabeceras, pedir HTTP devuelve el plan stdio con un aviso que lo dice.
- **CA-001-05** La fusión JSON conserva los demás servidores, las demás claves de primer nivel, el sangrado, los finales de línea y la marca BOM; las claves extra de una entrada `fragua` previa se conservan; cambiar de stdio a HTTP (o al revés) retira solo las claves del transporte anterior.
- **CA-001-06** La segunda ejecución sobre su propia salida devuelve `cambiado: false` y el texto idéntico, en JSON y en TOML.
- **CA-001-07** Un JSON ilegible, que no es un objeto, o cuya raíz de servidores no es un objeto, se devuelve con `error` y el texto original intacto.
- **CA-001-08** El escritor TOML solo cambia las líneas de `[mcp_servers.fragua]`: conserva comentarios, finales de línea CRLF o LF, otras tablas y servidores, y subtablas de `fragua` como `[mcp_servers.fragua.env]`. Una forma que no sabe manejar (`mcp_servers` como tabla en línea, claves con puntos, tabla duplicada o de arreglo) se devuelve con `error`.
- **CA-001-09** Nunca se escribe `trust: true`, `autoApprove`, `default_tools_approval_mode` ni equivalentes; si la entrada previa los trae, se conservan y se avisa.
- **CA-001-10** `planMcp` devuelve el texto de la aprobación humana de la herramienta (`perfil.mcp.aprobacion`).
- **CA-001-11** Para una herramienta sin dialecto confirmado (`mcp: null`), `planMcp` devuelve el fragmento stdio genérico marcado «sin confirmar», ninguna ruta de escritura y una `fusionar` que no escribe; una clave desconocida devuelve `error`.
- **CA-001-12** Los datos que la verificación contra la documentación oficial corrigió (qué perfiles tienen MCP, cómo refieren el secreto) están en `core/enrutador/perfiles.js` con su prueba.

### Requisito 002: puentes de instrucciones

- **CA-002-01** `asegurarImport(texto, '@AGENTS.md')` pone la línea al principio de `CLAUDE.md` sin duplicarla (ni siquiera como `@./AGENTS.md`), sin perder el contenido previo y respetando los finales de línea; un archivo inexistente produce uno con solo esa línea; una línea dentro de un bloque de código no cuenta como importación.
- **CA-002-02** `fusionarConfiguracionJson(texto, 'context.fileName', ['AGENTS.md','GEMINI.md'])` fusiona sin quitar entradas existentes ni tocar otras claves; si el valor previo es una cadena, lo normaliza a lista conservándola; es idempotente; un JSON ilegible o un tipo inesperado se devuelve con `error`.
- **CA-002-03** Ambos puentes se dirigen por el perfil (`perfil.instrucciones.puente`); `planPuente(clave)` devuelve `null` donde no hace falta.

### Requisito 003: agentes de Antigravity

- **CA-003-01** `agenteANativo('antigravity', …)` devuelve `.agents/agents/<nombre>.md` con `name` y `description` y `tools` traducidos solo a nombres confirmados (`read_file`, `write_file`, `edit_file`, `run_command`).
- **CA-003-02** La lista traducida es igual o más estricta que la original: un agente de solo lectura nunca recibe `write_file` ni `edit_file`; uno sin terminal nunca recibe `run_command`; lo que no tiene equivalente confirmado se omite; si no queda ninguna herramienta, el agente no se genera y se dice por qué.
- **CA-003-03** El agente declara `model: inherit` y `commandExecutionPolicy: sandbox` (el valor por defecto documentado: la documentación no define qué hace cada valor, así que no se escribe otro).
- **CA-003-04** La fila existe en `FORMATOS_NATIVOS` y coincide con `perfil.agentes` de `core/enrutador/perfiles.js`.

### Requisito 004: verificación real

- **CA-004-01** Con Codex 0.172.0 y Gemini CLI 0.71.1, en carpetas temporales y sin ejecutar ningún prompt de modelo, las herramientas aceptan lo que `planMcp` genera (`codex mcp get`, `gemini mcp list`). Lo que no se pudo probar (Antigravity, Claude Code, Kiro) queda marcado «según la documentación, sin probar en la herramienta».

## 5. Fuera de alcance

Conectar los módulos a `fragua init`/`update`/`doctor`; el adaptador del hook de Antigravity; escribir configuración MCP global (`~/.codex/config.toml`, `~/.gemini/settings.json`): solo el archivo del proyecto; Cursor, Copilot/VS Code, Windsurf, opencode, Zed y Goose (sin dialecto confirmado: ver `verificacion.md`); OAuth o TLS del servidor HTTP; arrancar el servidor HTTP (lo hace la persona con `fragua mcp --transporte http`).
