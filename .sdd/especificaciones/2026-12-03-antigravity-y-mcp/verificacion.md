# Verificación: configuración MCP para cada herramienta, puentes de instrucciones y agentes de Antigravity

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-03. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/arq-config` (desde `tmp/arquitecto`). Codex 0.172.0 y Gemini CLI 0.71.1 instalados; Claude Code (CLI), Antigravity, Cursor y Kiro **no** están disponibles en este equipo.
> Alcance: módulos puros (`core/instalacion/mcp-anfitrion.js`, `core/instalacion/puentes.js`, el formato `antigravity` de `core/instalacion/agentes-nativos.js`) y datos del perfil. **No están conectados** a `fragua init`/`update`/`doctor`: eso lo hace el arquitecto.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 dialectos de Claude Code, Codex, Gemini CLI, Antigravity y Kiro | **Tiene prueba** (forma) y **prueba real en dos** | `tests/mcp-anfitrion.test.js` («dialectos»). Codex y Gemini aceptan lo generado (sección «Prueba real»). Claude Code, Antigravity y Kiro: «según la documentación, sin probar en la herramienta» |
| CA-001-02 stdio con `fragua mcp --perfil verificacion` (+`--cwd`); HTTP a `127.0.0.1:<puerto>/mcp` solo con `verificacion` | **Tiene prueba** | misma suite. Con Gemini CLI 0.71.1 el stdio generado (lanzando el `fragua mcp` real con `node cli/index.js`) **conecta**; el HTTP **no conecta contra el servidor HTTP real de Fragua** (ver «Hallazgos») |
| CA-001-03 sin secretos; URL con credenciales o parámetros secretos rechazada | **Tiene prueba** | «sin secretos»: se fija `FRAGUA_MCP_TOKEN` a un valor de prueba y se comprueba que no aparece en ninguna salida de ningún perfil ni transporte |
| CA-001-04 Antigravity: HTTP devuelve stdio con aviso | **Tiene prueba** | misma suite |
| CA-001-05 fusión JSON no destructiva (servidores, claves, sangrado, CRLF, BOM, claves extra, cambio de transporte) | **Tiene prueba** | «fusión JSON» |
| CA-001-06 idempotencia en JSON y TOML | **Tiene prueba** | «fusión JSON» y «escritor TOML»; además a mano contra Codex (`cmp` de la salida de la segunda pasada: iguales) |
| CA-001-07 JSON ilegible, no objeto, raíz no objeto → `error` con texto intacto | **Tiene prueba** | seis casos, incluido JSON con comentarios |
| CA-001-08 TOML por líneas: comentarios, CRLF, otras tablas, subtablas; formas no manejadas → `error` | **Tiene prueba** | once pruebas del escritor TOML, con un archivo realista (comentarios, `[features]`, otro servidor con subtabla `env`), CRLF, cadena multilínea con un falso encabezado, tabla con nombre entre comillas, tabla duplicada, `[[…]]`, `mcp_servers` en línea o con puntos |
| CA-001-09 nunca `trust`/`autoApprove`/`approve`; si ya están, se conservan y se avisa | **Tiene prueba** | tres pruebas (Gemini, Kiro, Codex) |
| CA-001-10 texto de aprobación humana | **Tiene prueba** | es `perfil.mcp.aprobacion` |
| CA-001-11 sin dialecto confirmado: fragmento «sin confirmar», sin ruta, `fusionar` no escribe; clave desconocida → `error` | **Tiene prueba** | seis perfiles con `mcp: null` (`copilot`, `cursor`, `windsurf`, `opencode`, `zed`, `goose`) más `agents` y `generica` |
| CA-001-12 correcciones del perfil | **Hecho y con prueba** | `core/enrutador/perfiles.js`: campos `tokenHttp` y `tipoStdio` en los cinco perfiles con MCP; Kiro pasa de `mcp: null` a dialecto confirmado; `sinConfirmar` corregido (ver «Datos del perfil que cambian») |
| CA-002-01 `asegurarImport` | **Tiene prueba** | `tests/puentes.test.js`; el `CLAUDE.md` de este repositorio ya es el resultado esperado (se prueba) |
| CA-002-02 `fusionarConfiguracionJson` | **Tiene prueba** | misma suite; con Gemini CLI 0.71.1 la lista `["AGENTS.md","GEMINI.md"]` se acepta (no da error de configuración) y un valor numérico sí da «Invalid configuration… Error in: context.fileName» |
| CA-002-03 puentes dirigidos por el perfil | **Tiene prueba** | `planPuente` recorre todos los perfiles |
| CA-003-01 a CA-003-04 agentes de Antigravity | **Tiene prueba** | `tests/agentes-nativos.test.js`, bloque «Antigravity» (14 agentes de `agents/`, tabla de traducción, regla de «igual o más estricta», fila de `FORMATOS_NATIVOS` coherente con el perfil). **No probado en la herramienta** |
| CA-004-01 prueba real con Codex y Gemini | **Hecho** | sección siguiente |

## Prueba real (solo lectura, sin modelo)

Ningún prompt se envió a ningún modelo. Todo en carpetas temporales del área de trabajo de la sesión; ni `~/.codex` ni `~/.gemini` del usuario se tocaron.

### Codex 0.172.0

`CODEX_HOME` = carpeta temporal propia; proyecto temporal con `.codex/config.toml` generado por `planMcp('codex', …).fusionar(…)`.

- **Proyecto sin confianza:** `codex mcp list` → «No MCP servers configured yet»; `codex mcp get fragua` → «Error: No MCP server named 'fragua' found.». Es lo que dice la documentación: el `.codex/config.toml` del proyecto solo se carga si el proyecto es de confianza. Un aviso «Refusing to create helper binaries under temporary dir» sale por usar una carpeta temporal y no afecta.
- **Proyecto de confianza** (en el `config.toml` del `CODEX_HOME` temporal: `[projects.'<ruta>'] trust_level = "trusted"`, lo mismo que Codex escribe al aceptar la pregunta):
  - stdio: `codex mcp list` → `fragua  fragua  mcp --perfil verificacion  -  -  enabled  Unsupported`; `codex mcp get fragua --json` → `transport.type: "stdio"`, `command: "fragua"`, `args: ["mcp","--perfil","verificacion"]`.
  - HTTP, sobre un archivo previo con CRLF, comentario, `[features]` y otro servidor `interno`: el archivo resultante conserva todo byte a byte y añade `[mcp_servers.fragua]` con `url` y `bearer_token_env_var = "FRAGUA_MCP_TOKEN"`; `codex mcp list` → `fragua  http://127.0.0.1:3003/mcp  FRAGUA_MCP_TOKEN  enabled  Bearer token` (y `interno` intacto); `codex mcp get fragua --json` → `transport.type: "streamable_http"`.
  - Segunda pasada sobre su propia salida: `cambiado: false`, `cmp` sin diferencias.
- **No probado con Codex:** que arranque el servidor o envíe la cabecera `Authorization` (exige iniciar una sesión con modelo o un `codex mcp login`; no se hizo).

### Gemini CLI 0.71.1

`HOME`, `USERPROFILE` y `GEMINI_CLI_HOME` = carpeta temporal; proyecto temporal con `.gemini/settings.json` generado (partiendo de un archivo con `theme` y otro servidor `otro`).

- **Carpeta sin confianza:** `gemini mcp list` → «Warning: MCP servers are configured but disabled because this folder is untrusted. User-level servers are also suppressed…» y los dos servidores como `Disabled`. No hay un subcomando `gemini trust` en esta versión (la documentación de MCP lo nombra) y no se usó `--skip-trust`.
- **Carpeta de confianza:** se declaró en un archivo temporal apuntado por `GEMINI_CLI_TRUSTED_FOLDERS_PATH` (`{"<ruta>": "TRUST_FOLDER"}`, el mismo archivo que escribe el cuadro de confianza interactivo).
  - HTTP contra un **servidor MCP de juguete** local (no es el de Fragua; solo registra si la cabecera `Authorization` coincide con el secreto esperado, sin imprimirlo) con `FRAGUA_MCP_TOKEN` definida: `gemini mcp list` → `✓ fragua: http://127.0.0.1:3917/mcp (http) - Connected`; el servidor registró `authCoincide: true` en `initialize`, la notificación `initialized` y `ping`. **Gemini expande `${FRAGUA_MCP_TOKEN}` en `headers`.**
  - Sin la variable definida: `✗ fragua … Disconnected` (la petición llegó con otra cabecera: falla cerrado).
  - stdio lanzando el servidor real de Fragua (`lanzador: node cli/index.js`): `✓ fragua: node …/cli/index.js mcp --perfil verificacion (stdio) - Connected`.
  - Puente `context.fileName`: `gemini mcp list` no da error de configuración con la lista; con un valor numérico da «Invalid configuration… Error in: context.fileName / Invalid input».
- **No probado con Gemini:** que de verdad cargue `AGENTS.md` (exige una sesión con modelo).

### Cómo se sabe lo de las cabeceras de Gemini

La documentación (geminicli.com/docs/tools/mcp-server) documenta la expansión de `$VAR`/`${VAR}` solo para el bloque `env`; su ejemplo de `headers` lleva un valor literal. Se confirmó de dos formas: leyendo el código de la versión instalada (`resolveSettings` aplica `resolveEnvVarsInObject` a **todo** `settings.json` al cargarlo, con la expresión `\$(?:(\w+)|{([^}]+?)(?::-([^}]*))?})`) y con la prueba del servidor de juguete de arriba. Es comportamiento de la 0.71.1, no una garantía de la documentación: el perfil lo deja en `sinConfirmar`.

## Hallazgos

1. **El HTTP que genera `planMcp` es válido para las herramientas, pero `fragua mcp --transporte http` no conectó con Gemini CLI.** Se arrancó el servidor real (`node cli/index.js mcp --transporte http --port 3918`, perfil `verificacion`, secreto en `FRAGUA_MCP_TOKEN`) y `gemini mcp list` con la configuración generada dio `✗ fragua … Disconnected`. Es lo esperable por `docs/servidor-mcp.md`: el servidor HTTP solo atiende la revisión sin estado 2026-07-28 y responde `400` a `initialize`, que es como abren hoy los clientes con saludo. **Hasta que el servidor HTTP hable también con saludo (o se pruebe un cliente que use la revisión sin estado), el transporte recomendado para otra herramienta es stdio.** `planMcp` añade un aviso cuando se pide HTTP. No se probó el servidor HTTP real con Codex ni con Claude Code.
2. **Antigravity no documenta referencia a variables en `headers`** (antigravity.google/docs/mcp, leída el 2026-12-03: «The page does not document environment variable expansion in headers»), y no está instalado para probarlo: solo se ofrece stdio.
3. **El spike (§5) decía «`serverUrl` (o `url`)»; la documentación vigente lo confirma** y añade que `httpUrl` y HTTP+SSE «aren't supported».
4. **La documentación de Claude Code sí confirma `${VAR}` y `${VAR:-valor}` en `command`, `args`, `env`, `url` y `headers`** (el spike lo marcaba «resumen»), que una entrada con `url` y sin `type` es un error de configuración (por eso `planMcp` siempre escribe `type`), y que en ejecuciones no interactivas (`claude -p`, Agent SDK) los servidores de `.mcp.json` **cargan sin pedir aprobación**. Claude Code además lee como vacías las variables de credenciales conocidas (`ANTHROPIC_API_KEY`, `NPM_TOKEN`…) en `url` y `headers`: `FRAGUA_MCP_TOKEN` no está en esa lista.
5. **Antigravity, subagentes:** la documentación de subagentes no da la lista completa de herramientas ni dice si omitir `tools` da todas o ninguna (por defecto `[]`), ni qué hace cada valor de `commandExecutionPolicy` (`off`, `auto`, `eager`, `sandbox`; por defecto `sandbox`), y avisa de que un nombre de herramienta mal escrito puede dejar colgado al subagente. La página de hooks lista los nombres activos (`read_file`, `write_file`, `edit_file`, `run_command`, `search_web`…) y los heredados que ya no valen (`view_file`, `write_to_file`, `replace_file_content`). Por eso el formato solo usa los cuatro que constan en las dos páginas, nunca omite `tools` y escribe solo el valor por defecto de `commandExecutionPolicy`. No hay herramienta de búsqueda propia (Grep/Glob): un agente de solo lectura sin terminal solo puede leer por ruta (límite declarado en la nota del formato).
6. **Kiro** (kiro.dev/docs/mcp/configuration): `.kiro/settings/mcp.json`, raíz `mcpServers`, remoto con `url` y `headers`, `${VAR}`; **en el IDE solo se expande si la variable está en «Mcp Approved Env Vars»**; `autoApprove` (que Fragua no escribe) aprueba herramientas sin preguntar. Documentación leída, sin probar; habla del IDE, no de la CLI de Kiro.
7. **La fusión JSON reserializa el archivo** (sangrado, CRLF, BOM y salto final se conservan, y las claves y valores también, pero un arreglo o un objeto que estaba en una sola línea queda en varias: se vio al fusionar `"args": ["x.js"]` de otro servidor). Es un cambio de formato, no de contenido. Un `.mcp.json` o `settings.json` con comentarios (JSONC) no se toca: se devuelve con `error`. Gemini CLI sí admite comentarios en su `settings.json` según su cargador; ahí la persona recibe el fragmento para pegar a mano.

## Herramientas sin dialecto confirmado (`mcp: null`, solo fragmento «sin confirmar»)

| Herramienta | Qué dice la documentación leída el 2026-12-03 | Por qué no se escribe |
|---|---|---|
| Cursor | `cursor.com/docs/mcp` y `docs.cursor.com/context/model-context-protocol` **redirigen a otro dominio** (`docs.grok.com/build/agents-window/mcp`) y a la portada; no se siguió una redirección a un dominio ajeno al proveedor | no se pudo leer la página oficial; `.cursor/mcp.json` queda sin confirmar |
| GitHub Copilot / VS Code | La página de VS Code remite a una referencia que describe `.vscode/mcp.json` con raíz `servers`, `type`, `${env:NAME}` y `${input:id}`, pero la marca como formato de un «harness local obsoleto» y recomienda el formato portátil `mcpServers` (un `.mcp.json` en la raíz) para configuraciones nuevas | dos formatos vigentes a la vez y el perfil `copilot` cubre también la CLI de Copilot; sin criterio para elegir |
| Windsurf | La documentación ahora vive en `docs.devin.ai` y solo documenta la configuración de Devin (`.devin/mcp_config.json`) | no consta la de Windsurf |
| opencode | La documentación vigente describe `mcp.servers.<nombre>` con `type: local|remote`, `command` como lista y `{env:NAME}`; las versiones anteriores usaban `mcp.<nombre>` | formato dependiente de la versión; sin archivo de proyecto documentado |
| Zed | `context_servers` (`command`, `args`, `env`; `url`, `headers`) en el `settings.json` **de usuario**; sin archivo de proyecto ni expansión de variables en lo leído | no hay archivo de proyecto confirmado |
| Goose | `extensions` en `~/.config/goose/config.yaml` (YAML, `cmd`, `uri`, `envs`); sin archivo de proyecto ni `headers` documentados | configuración de usuario en YAML |

## Datos del perfil que cambian (`core/enrutador/perfiles.js`)

- Nuevos campos de `perfil.mcp`: `tokenHttp` (cómo refiere la herramienta el secreto sin escribirlo: `{modo:'cabecera', sintaxis}` en Claude, Gemini y Kiro; `{modo:'variable', clave:'bearer_token_env_var'}` en Codex; `null` en Antigravity) y `tipoStdio` (`stdio` en Claude; `null` en las demás).
- **Kiro** pasa de `mcp: null` a dialecto confirmado (documentación, sin probar).
- `sinConfirmar`: Claude ya no lista «esquema por servidor de .mcp.json» (confirmado); Gemini ya no lista «gemini mcp add» (existe en 0.71.1: `gemini mcp add|remove|list|enable|disable`) y añade la expansión de variables en `headers`; Antigravity añade la expansión en `headers` y el vocabulario completo de herramientas de subagentes; Kiro cambia «ubicación y formato del servidor MCP» por la expansión en la CLI.
- Sin cambios en `tests/enrutador-perfiles.test.js`: sus pruebas siguen valiendo y las nuevas están en `tests/mcp-anfitrion.test.js`.

## Pruebas existentes que cambian a propósito

`tests/agentes-nativos.test.js` (la tabla de formatos): ahora incluye `antigravity` en la lista de claves; basta con que la clave sea una integración heredada **o** un perfil (Antigravity todavía no está en `INTEGRACIONES`, lo añade la entrega del instalador); la fecha de consulta admite 2026-11 y 2026-12.

## Suites ejecutadas

`node --test tests/mcp-anfitrion.test.js tests/puentes.test.js tests/enrutador-perfiles.test.js tests/agentes-nativos.test.js tests/instalacion-*.test.js tests/doctor-instalacion.test.js tests/agents-md-anfitrion.test.js`, `npm run typecheck`, `node scripts/generar-skills.mjs --verificar`, `node scripts/generar-anfitriones.mjs --verificar` y `npm run emular`: todo en verde:

- `tests/mcp-anfitrion.test.js` (38), `tests/puentes.test.js` (16), `tests/enrutador-perfiles.test.js` y `tests/agentes-nativos.test.js` (incluido el bloque de Antigravity y las pruebas de `forge init`): 101 pruebas, 0 fallan.
- `tests/instalacion-*.test.js`, `tests/doctor-instalacion.test.js`, `tests/agents-md-anfitrion.test.js`: 113 pruebas, 0 fallan (ejecutadas antes del último aviso HTTP y del retoque de textos de `sinConfirmar`; las pruebas del grupo anterior se repitieron después).
- `npm run typecheck`: sin errores. `node scripts/generar-skills.mjs --verificar`: 39 al día. `node scripts/generar-anfitriones.mjs --verificar`: 14 agentes al día. `npm run emular`: 24 instalaciones emuladas, 0 comprobaciones con FALLA.
- Orden de commits: spec y pruebas en rojo (`f94a801`), implementación (`5c62e8f`), prueba del aviso HTTP en rojo y su código en el commit siguiente.

## Lo que NO se hizo o no se probó

- **Conectar al instalador y a `doctor`** (decisión del arquitecto): `planMcp`, `planPuente` y `agenteANativo('antigravity', …)` están listos, nadie los llama todavía. `fragua init` seguirá sin escribir MCP ni puentes hasta entonces.
- **Claude Code, Antigravity y Kiro: sin probar en la herramienta** (no están instalados aquí). Lo que se afirma de ellos es «según la documentación».
- Que Codex o Gemini **ejecuten** el servidor o carguen `AGENTS.md` en una sesión real (exigen modelo).
- El servidor HTTP real de Fragua con cualquier cliente que no sea el mínimo de sus pruebas (con Gemini CLI falló: hallazgo 1).
- Configuración global (`~/.codex/config.toml`, `~/.gemini/settings.json`, `~/.gemini/config/mcp_config.json`): solo archivo de proyecto.
- Los agentes de Antigravity no se probaron en la herramienta; la semántica de `commandExecutionPolicy` y el significado de omitir `tools` no están documentados.
- JSONC (comentarios) en `.mcp.json` o `settings.json`: se rechaza con `error`, no se interpreta.
- Los escritores no actualizan la copia sellada del guardián ni registran hooks (otras entregas).

## Decisiones que quedan para el dueño

1. **¿HTTP o stdio por defecto para otra herramienta?** Propuesta: stdio mientras el servidor HTTP no atienda también las revisiones con saludo (hallazgo 1).
2. **¿Escribir la configuración MCP al instalar o solo mostrarla?** `fragua init` hoy no toca `.mcp.json`; Claude Code, además, carga los servidores sin aprobación en ejecuciones no interactivas: escribir `.mcp.json` en un proyecto compartido lo activa para quien lo clone en modo no interactivo.
3. **Cursor, Copilot/VS Code, opencode, Windsurf, Zed y Goose**: ¿se mantienen sin escritor hasta que haya documentación inequívoca, o se elige un formato por herramienta con aviso?
4. **El nombre del servidor** (`fragua`): coincide con el servidor de `.mcp.json` del plugin de este repositorio (`fragua`, ruta relativa a `cli/index.js`); si el proyecto ya lo declara, la fusión actualizará esa entrada.

## Archivos que otros agentes podrían haber tocado

`core/enrutador/perfiles.js` (nuevos campos de `mcp`, Kiro, `sinConfirmar`), `core/instalacion/agentes-nativos.js` (fila y rama `antigravity`), `tests/agentes-nativos.test.js` (tabla de formatos). Los demás archivos son nuevos.

## Texto para CHANGELOG e INDICE

### (a) Párrafo de CHANGELOG

```
### Añadido (2026-12-03; spec `2026-12-03-antigravity-y-mcp`, borrador)

- **Escritores de la configuración MCP del servidor `fragua` para cada herramienta (módulos puros, aún sin conectar al instalador).** `planMcp(clave, opciones)` (`core/instalacion/mcp-anfitrion.js`), dirigido por `perfil.mcp`, devuelve la entrada en el dialecto de Claude Code (`.mcp.json`), Codex (`.codex/config.toml`, tabla `[mcp_servers.fragua]`), Gemini CLI (`.gemini/settings.json`, `httpUrl`), Antigravity (`.agents/mcp_config.json`) y Kiro (`.kiro/settings/mcp.json`), con una función de fusión no destructiva e idempotente (JSON y un escritor TOML mínimo que solo cambia las líneas de su tabla) y el texto de la aprobación humana que exige cada herramienta. El secreto del transporte HTTP nunca se escribe: solo la referencia a `FRAGUA_MCP_TOKEN`; Antigravity no documenta referencia a variables, así que solo se ofrece stdio; `trust`, `autoApprove` y equivalentes nunca se activan. Cursor, Copilot/VS Code, Windsurf, opencode, Zed y Goose quedan con `mcp: null` y un fragmento «sin confirmar». Probado contra Codex 0.172.0 y Gemini CLI 0.71.1 (aceptan lo generado, sin modelo); Claude Code, Antigravity y Kiro, solo según su documentación. El servidor HTTP real de Fragua no conectó con Gemini CLI (solo atiende la revisión sin estado): stdio es el transporte recomendado.
- **Puentes de instrucciones** (`core/instalacion/puentes.js`): `@AGENTS.md` al principio de `CLAUDE.md` y `context.fileName` en `.gemini/settings.json`, idempotentes y sin perder lo existente.
- **Agentes nativos de Antigravity** (`.agents/agents/<nombre>.md`) con las herramientas que constan en su documentación (`read_file`, `write_file`, `edit_file`, `run_command`); lo que no tiene equivalente confirmado se omite. Sin probar en la herramienta.
```

### (b) Fila de `.sdd/INDICE.md`

```
| 2026-12-03-antigravity-y-mcp | Configuración MCP para cada herramienta, puentes de instrucciones y agentes de Antigravity | borrador | mediano | ✅ | — | — | ⚠️ módulos listos y probados (Codex y Gemini reales); sin conectar al instalador | 2026-12-03 |
```

### (c) Frases para `docs/ANFITRIONES.md`

- «Fragua sabe escribir la entrada del servidor MCP `fragua` para Claude Code, Codex, Gemini CLI, Antigravity y Kiro (módulo `core/instalacion/mcp-anfitrion.js`), pero el instalador todavía no la escribe: hoy se hace a mano con el fragmento de `docs/servidor-mcp.md`.»
- «Verificado con la herramienta real: Codex 0.172.0 y Gemini CLI 0.71.1 aceptan la configuración generada (`codex mcp get`, `gemini mcp list`), y Gemini CLI conecta con el servidor `fragua` por stdio. Claude Code, Antigravity y Kiro: según la documentación, sin probar en la herramienta.»
- «El secreto del transporte HTTP no se escribe nunca en el archivo: se pasa por la variable de entorno `FRAGUA_MCP_TOKEN`. Antigravity no documenta cómo referirla, así que solo se ofrece stdio. Gemini CLI 0.71.1 expande la variable en las cabeceras (comprobado, no documentado).»
- «El transporte HTTP de `fragua mcp` no conectó con Gemini CLI 0.71.1 (solo atiende la revisión sin estado del protocolo); para otra herramienta usa stdio.»
- «Cada herramienta exige una aprobación humana propia: Claude Code aprueba el servidor de `.mcp.json` en una sesión interactiva (y lo carga sin preguntar en modo no interactivo), Codex y Gemini CLI solo leen la configuración del proyecto si la carpeta es de confianza, Kiro solo expande la variable si se aprueba. Fragua nunca activa `trust`, `autoApprove` ni equivalentes.»
- «Cursor, GitHub Copilot, Windsurf, opencode, Zed y Goose: sin dialecto MCP confirmado en la documentación oficial leída; Fragua solo muestra un fragmento «sin confirmar».»
- «Fragua genera agentes nativos para Antigravity (`.agents/agents/`), con el vocabulario de herramientas de su documentación y sin probar en la herramienta; no hay equivalente confirmado de Grep, Glob ni WebFetch, así que esas herramientas se omiten.»
- «Para que Claude Code y Gemini CLI lean `AGENTS.md`, Fragua sabe escribir el puente (`@AGENTS.md` en `CLAUDE.md`; `context.fileName` en `.gemini/settings.json`); está probado el formato, no que la herramienta cargue el archivo en una sesión.»
