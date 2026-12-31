# Soporte por herramienta

> Tipo: Referencia · Última revisión: 2026-12-30 (estado del guardián y gancho de fin de turno, contra la 5.0.0-beta.4); el resto, 2026-12-06

> **Estado (2026-12-09): vigente.** Mientras no haya una sesión real registrada, todas las herramientas, también las dos objetivo, son experimentales. Esta beta tiene **dos herramientas objetivo: Claude Code y Codex CLI**, con Windows 10 y 11 como referencia (todas las mediciones son de Windows 11). Todas las demás son **experimentales o no se han probado en una sesión real**. **Ninguna herramienta, tampoco las dos objetivo, se ha probado de extremo a extremo con un modelo**, y **nadie ha visto bloquear al guardián dentro de una sesión interactiva** de ninguna; solo consta en Claude Code sin interfaz ([EVIDENCIA-DE-PRUEBAS.md](EVIDENCIA-DE-PRUEBAS.md)). Si algo difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda ese. El detalle de cada fila está en [ANFITRIONES.md](ANFITRIONES.md); los límites del guardián, en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).

## Compatibilidad, generada

Esta tabla no se escribe a mano: la rehace `node scripts/compatibilidad-anfitriones.mjs` desde la copia del repositorio. «Casos del guardián en simulación» son las órdenes de prueba que se envían al guardián que instala `init`; la herramienta no interviene. Una sesión real se registra en [uso-real](uso-real/PLANTILLA.md).

<!-- compatibilidad:inicio -->
| Clave | Herramienta | Casos del guardián en simulación | Sesión real registrada | Estado |
|---|---|---|---|---|
| `claude` | Claude Code | 3 de 3 | Ninguna | Experimental |
| `codex` | Codex CLI | 3 de 3 | Ninguna | Experimental |
| `gemini` | Gemini CLI | Ninguno ejecutado | Ninguna | Experimental |
| `antigravity` | Antigravity | 3 de 3 | Ninguna | Experimental |
| `copilot` | GitHub Copilot | Ninguno ejecutado | Ninguna | Experimental |
| `cursor` | Cursor | Ninguno ejecutado | Ninguna | Experimental |
| `windsurf` | Windsurf | Ninguno ejecutado | Ninguna | Experimental |
| `opencode` | opencode | 3 de 3 | Ninguna | Experimental |
| `kiro` | Kiro | Ninguno ejecutado | Ninguna | Experimental |
| `zed` | Zed | Ninguno ejecutado | Ninguna | Experimental |
| `goose` | Goose | Ninguno ejecutado | Ninguna | Experimental |
<!-- compatibilidad:fin -->

## Antes de empezar

- Node >= 20 en el `PATH` de la herramienta (los hooks lo necesitan), la orden `fragua` instalada y una de las dos herramientas objetivo ya instalada y autenticada por tu cuenta. El uso de modelo de la herramienta y el de `fragua run` se pagan aparte, con tu clave; el tope de gasto de Fragua es una estimación propia, no comparada con una factura.
- Esta página resume qué escribe `fragua init --integracion <clave>` para cada herramienta. No es un tutorial: para instalar, ver [getting-started.md](getting-started.md).

## Cómo leer «observado»

| Nivel | Qué quiere decir |
|---|---|
| **Real, sin modelo** | La herramienta instalada leyó o arrancó lo que instala Fragua, sin consumir modelo |
| **Simulación** | Una prueba ejecuta la orden registrada con eventos de la forma que la herramienta documenta; la herramienta no interviene (`fragua guardian probar` es de este nivel) |
| **Documentación** | Sale de la documentación oficial de la herramienta; nadie lo ha visto funcionar |

«No observado» significa que ninguna persona lo ha visto en una sesión real con modelo. Tu salida puede variar según la versión de la herramienta.

## Herramientas objetivo de esta beta

| | Claude Code | Codex CLI |
|---|---|---|
| Clave de `--integracion` | `claude` (la que se usa si no dices nada) | `codex` |
| Skills | `.claude/skills` | `.agents/skills` |
| Comandos | `.claude/commands` (Markdown) | Las propias skills |
| Agentes | `.claude/agents` | `.codex/agents` (TOML) |
| Hooks (guardián, y memoria, contexto y convenciones tras la herramienta) | `.claude/settings.json`, o `hooks/hooks.json` si instalas el plugin | `.codex/hooks.json` |
| MCP | `.mcp.json` | `.codex/config.toml` |
| Instrucciones | `CLAUDE.md` con `@AGENTS.md` | `AGENTS.md` |
| Cómo se invoca (según el perfil) | `/forge "describe tu idea"`, `/sdd.<etapa>` | `$forge` (o `/skills`; también por descripción) |
| Guardián y MCP al ejecutar `init` | Sin pedirlo (`--sin-hooks` lo evita) | Sin pedirlo (`--sin-hooks` lo evita) |
| Si el guardián falla o tarda | Bloquea | Bloquea si falla la orden de Fragua o se agota su tiempo; **deja pasar** si la herramienta no llega a lanzar `node` |
| Qué tiene que aprobar la persona | El servidor de `.mcp.json`, en una sesión interactiva (en modo no interactivo se carga **sin preguntar**: tenlo en cuenta en un proyecto compartido) | Marcar el proyecto como de confianza y revisar y aprobar **cada** hook |
| Observado, real sin modelo | `claude plugin validate` (2.1.334) sobre el paquete: pasa con avisos | Codex CLI 0.172.0: lista las skills instaladas, incluye `AGENTS.md` y los roles en su contexto, descubre los hooks de `.codex/hooks.json` (en estado `untrusted` hasta que la persona los aprueba), `codex mcp list` muestra `fragua` con el proyecto de confianza y su `app-server` arranca el servidor, por stdio y por HTTP |
| Observado, simulación | La orden registrada bloquea `cat .env` y `rm -rf .claude` con código 2 y deja pasar lo inofensivo; el servidor MCP declarado responde `tools/list` | La orden registrada bloquea leer y escribir `.env` y deja pasar lo inofensivo, también con la forma de lanzar de Codex en Windows (PowerShell); el bloqueo va como `permissionDecision: "deny"` |
| No observado | Una sesión real con el guardián registrado por `init` o por el plugin; instalar el plugin desde un marketplace; que `onFailure` haga lo documentado; cualquier ciclo con modelo | Que el guardián se ejecute y bloquee en una sesión aprobada; que la herramienta lance el hook con PowerShell (sale de su código publicado, no de una sesión); cualquier ciclo con modelo |
| Límites propios | El plugin no pone `fragua` en el `PATH` (AN-4); sus hooks actúan en todos los proyectos donde esté activo | GU-8 (abajo); la máquina de pruebas no tenía Codex autenticado |

## Las demás herramientas: experimentales o sin probar

Ninguna de estas filas se ha usado con un modelo. «Con `--con-hooks`» y «con `--con-mcp`» significa que `init` no lo escribe si no lo pides.

| Herramienta (clave) | Estado | Qué recibe | Guardián | Observado |
|---|---|---|---|---|
| Antigravity (`antigravity`) | **Experimental**: no estaba instalada en la máquina de pruebas | Skills y agentes en `.agents/`, comandos como skills, MCP en `.agents/mcp_config.json`, `AGENTS.md` | Se registra sin pedirlo (`.agents/hooks.json`); bloquea con JSON `deny` y salida 0; **deja pasar** si la herramienta no llega a lanzar el programa | Solo simulación (`deny` ante `cat .env` y escribir `.env`); el resto, documentación |
| opencode (`opencode`) | **Experimental**: no estaba instalada en la máquina de pruebas | Skills, agentes y `opencode.json`; el guardián es una extensión | Se registra sin pedirlo; si la extensión no carga o está excluida, **no hay guardián**; los agentes de solo lectura llevan el deny escrito en su archivo | Solo un doble de sus cargadores; que la herramienta cargue la extensión y respete el deny, sin verificar |
| Gemini CLI (`gemini`) | **Experimental** | Skills, comandos `.toml` (`/sdd:<nombre>`), agentes, MCP en `.gemini/settings.json` | Con `--con-hooks`; **falla abierto** | Real sin modelo con 0.71.1: lista las skills, `gemini mcp list` conecta `fragua` (carpeta de confianza), su ejecutor de hooks ejecuta la orden registrada; sin sesión con modelo |
| GitHub Copilot (`copilot`) | Sin probar | Skills, agentes, `.mcp.json` | Con `--con-hooks`; cerrado ante error y **abierto** ante un tiempo agotado, según su documentación | Solo simulación |
| Cursor (`cursor`) | Sin probar | Skills, agentes, `.cursor/mcp.json` | Con `--con-hooks`; cerrado (`failClosed`) según su documentación | Solo simulación |
| Windsurf, hoy Devin (`windsurf`) | Sin probar | Skills, MCP solo stdio; sin agentes nativos | Con `--con-hooks`; **falla abierto**; se desconoce con qué intérprete lanza el hook en Windows | Solo simulación |
| Kiro (`kiro`) | Sin probar | Skills, agentes (JSON), MCP | **Sin adaptador** | Nada |
| Zed (`zed`) | Sin probar | Skills; `--con-mcp` solo muestra un fragmento; usa solo el primer archivo de instrucciones que encuentre | Sin adaptador | Nada |
| Goose (`goose`) | Sin probar | Skills; `--con-mcp` solo muestra un fragmento | Sin adaptador | Nada |
| Carpeta común (`agents`) y genérica (`generica`) | Sin probar | `.agents/skills` o la carpeta de `--carpeta-skills`, y `AGENTS.md` | No | Nada |

Claude Code y Codex CLI admiten además un gancho de fin de turno, opcional y apagado, que comprueba el cambio cuando el asistente dice que ha terminado (`--comprobar-al-terminar`; sin probar en una sesión real): [referencia](referencia-cli.md#comprobar-cuando-el-asistente-termina).

Los archivos de servidor MCP de Copilot, Cursor, Devin y opencode siguen la documentación leída el 2026-12-05 y no se han probado en la herramienta ([COMPATIBILIDAD.md](COMPATIBILIDAD.md)). Los datos de terceros pueden haber cambiado desde entonces.

## Límite GU-8: el localizador del guardián (abierto, sin corregir)

En Codex, Antigravity y Gemini CLI la orden registrada busca `.fragua/guardian/entrada.js` subiendo desde la carpeta de la sesión y usa la copia más cercana. Si una subcarpeta trae su propia copia (un clon, un submódulo, un archivo descomprimido) y la sesión trabaja desde ahí, se ejecuta esa copia y no la del proyecto. En cada llamada la copia solo se compara con su propio sello, que quien la trae puede rehacer; la comparación con el paquete instalado solo la hacen `fragua guardian probar` y `fragua doctor` cuando alguien los ejecuta. Claude Code no está afectado: su registro va anclado a `${CLAUDE_PROJECT_DIR}`. En Cursor y Windsurf la búsqueda empieza por la variable de raíz que documenta la herramienta; qué vale esa variable no está verificado.

**Qué hacer hoy:** abre la sesión en la raíz del proyecto; antes de trabajar en una subcarpeta que no escribiste, mira si trae `.fragua/guardian/` y ejecuta `fragua doctor` desde esa carpeta. Detalle y evidencia: GU-8 en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).

## Qué NO obtienes

- Una garantía de que el guardián bloquee. Es una red de seguridad: en Gemini CLI y Windsurf falla abierto, en Codex y Antigravity deja pasar si la herramienta no lanza el programa, y en opencode no hay guardián si la extensión no carga.
- Que `fragua guardian probar` o `fragua doctor` demuestren que la herramienta carga el hook: son simulación y lectura de archivos.
- Ningún ciclo con modelo real probado en estas herramientas: las ejecuciones con modelo real son anteriores, sueltas y con Anthropic.
- Linux y macOS: Linux es experimental (la suite solo se midió en un contenedor, sin Docker dentro) y macOS está sin probar.

## Próximos pasos

1. Instalar para tu herramienta y revisar lo que escribió: [ANFITRIONES.md](ANFITRIONES.md), sección «Instalar».
2. Ejecutar `fragua doctor` y, para Claude Code, Codex, Antigravity u opencode, `fragua guardian probar --anfitrion <clave>`, sabiendo que es simulación.
3. Si usas una herramienta de la segunda tabla, probar a mano que una acción prohibida de prueba se detiene y anotar el resultado: [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md).
4. Leer los límites: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y [limitations.md](limitations.md).
