# Usar Fragua sin Claude Code

> Tipo: Guía
> Última revisión: 2026-12-30: qué se instala en cada ruta (medido con `fragua init --integracion codex` en carpetas temporales), firma y pendientes, contra la 5.0.0-beta.4. El 2026-12-06 se ejecutaron en Windows 11 (Node 24.20), en una carpeta temporal nueva, `fragua init --integracion codex`, `fragua doctor`, `fragua guardian probar --anfitrion codex`, `fragua update` y `fragua desinstalar`. **No se abrió Codex CLI ni ninguna otra herramienta**: nada de lo que pasa dentro de una sesión se observó en esta revisión. Las tablas de las demás herramientas son del 2026-12-05 y no se volvieron a comprobar.

> **Fragua es experimental**: una beta pública experimental. Qué recibe cada herramienta, en detalle: [ANFITRIONES.md](ANFITRIONES.md). Estado real del proyecto: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## Soporte por herramienta

Las herramientas objetivo de esta beta son **Claude Code y Codex CLI**, con Windows como referencia. Las demás son experimentales o no se han probado en una sesión real.

| Herramienta | Estado en esta beta | Observado | No observado |
|---|---|---|---|
| **Claude Code** | Objetivo | Instalación, diagnóstico y desinstalación sobre los archivos, en Windows. El guardián instalado bloquea dos eventos peligrosos **simulados** y deja pasar uno benigno (`fragua guardian probar --anfitrion claude`) | Una sesión real: que cargue los hooks y el servidor MCP, que bloquee de verdad, y el recorrido con un modelo |
| **Codex CLI** | Objetivo | Lo mismo, con `--anfitrion codex`. Con Codex CLI 0.172.0 se comprobó, sin modelo, que descubre las skills, conecta el servidor MCP y ve los hooks | Una sesión real con los hooks aprobados; que bloquee de verdad; el recorrido con un modelo. Que en Windows su hook bloquee se dedujo de su código publicado, no se vio |
| Gemini CLI | Experimental | Con la 0.71.1, sin modelo: descubre las skills, conecta el servidor MCP y ve los hooks | Todo lo demás. Si su hook falla, deja pasar la acción |
| Antigravity, Cursor, GitHub Copilot, Windsurf, opencode | Experimental | Solo pruebas simuladas y la documentación de cada herramienta | Nada en la herramienta real |
| Kiro, Zed, Goose, carpeta común (`agents`) y `generica` | Experimental, sin guardián | Solo que los archivos se escriben | Nada en la herramienta real. No tienen adaptador de hook |

Detalle orden por orden: [ANFITRIONES.md](ANFITRIONES.md). Si lo pruebas, tu resultado es útil: anota la versión de la herramienta y qué funcionó.

**Dónde se escribe cada orden:** las órdenes `fragua …` van en la **TERMINAL**; `$forge`, `/forge` y las skills van en el **CHAT de la herramienta**.

## Lo primero: qué está probado y qué no

Ninguna herramienta se ha probado de extremo a extremo con un modelo. Con Codex CLI 0.172.0 y Gemini CLI 0.71.1 se comprobó, sin modelo, que descubren las skills, conectan el servidor MCP y ven los hooks; las demás (incluidas Antigravity y Cursor) solo tienen pruebas simuladas y documentación. Detalle en [ANFITRIONES.md](ANFITRIONES.md). Si lo pruebas, tu resultado es útil: anota la versión de la herramienta y qué funcionó.

Lo que sí es independiente de la herramienta es el **motor**: `fragua run`, `fragua resume` y `fragua verificar` corren desde la terminal y no dependen de ningún anfitrión.

<a id="si-no-programas-el-camino-para-cualquier-herramienta"></a>

## Si no programas: camino guiado, sin probar con personas ni con modelo

Pensado para quien ya usa una terminal y una de las herramientas de la tabla de abajo, aunque no programe; las herramientas objetivo de esta beta son Claude Code y Codex CLI y las demás son experimentales. **No se ha probado con una persona ni con un modelo en ninguna herramienta**, así que ve con calma y pide ayuda si algo no responde como aquí se dice.

**Qué necesitas**

- Un equipo con Windows 10 u 11 y Node 20 o superior.
- Tu asistente de código (una de la tabla de abajo; las objetivo son Claude Code y Codex CLI), con su cuenta.
- Fragua instalada. La 5.0.0-beta.1 está en npm desde el 2026-12-07 y la 5.0.0-beta.3, desde el 2026-12-28; la 5.0.0-beta.4 del repositorio está preparada y sin publicar. Cómo instalarla, desde npm o copiando el repositorio, en [INSTALAR.md](INSTALAR.md). Pide a alguien que te ayude esta primera vez.

**Pasos**

1. **Dónde: TERMINAL.** Abre una terminal en la carpeta de tu proyecto y escribe, cambiando `<clave>` por la de tu herramienta: `fragua init --integracion <clave> --con-hooks`. La opción `--con-hooks` pone el guardián, una red que intenta frenar órdenes peligrosas; en Claude Code, Codex, Antigravity y opencode se instala aunque no la escribas (junto con el servidor MCP; `--sin-hooks` lo evita) y en Kiro, Zed y Goose no existe.
2. **Dónde: tu herramienta.** Ábrela en esa carpeta. Si te pregunta si confías en la carpeta o en sus «hooks», léelo y decide tú (Codex y Gemini CLI lo preguntan).
3. **Dónde: CHAT de la herramienta.** Escribe lo que dice la tabla para empezar y cuenta tu idea con tus palabras. Lo que responda depende de la herramienta y del modelo: tu salida variará.

| Herramienta | `<clave>` | Escribe para empezar |
|---|---|---|
| Claude Code (objetivo) | `claude` (el guardián ya viene) | `/forge` |
| Codex CLI (objetivo) | `codex` | `$forge` |
| Gemini CLI | `gemini` | `/forge` |
| Antigravity | `antigravity` | `/forge` |
| Cursor | `cursor` | `/forge` |
| GitHub Copilot | `copilot` | `/forge` |
| Windsurf (hoy Devin) | `windsurf` | `/forge` |
| opencode | `opencode` | «usa la skill forge» |
| Kiro | `kiro` | `/forge` |
| Zed | `zed` | `/forge` |
| Goose | `goose` | «usa la skill forge» |

Si no pasa nada, pide «usa la skill forge» y, si tampoco, ejecuta `fragua doctor` en la terminal y enseña la salida a quien te ayude.

4. **Si quieres una página web sencilla**, dilo así («una página sencilla para mis alumnos»). En ese camino no se ejecuta ningún programa de tu página, no hacen falta Docker ni clave de modelo y la carpeta se revisa con `fragua comprobar-sitio`. Está explicado en [CAMINO-LIGERO.md](CAMINO-LIGERO.md).
5. **Si quieres una aplicación**, el asistente escribirá primero una descripción de lo que va a hacer. La apruebas tú, no él, escribiendo en la terminal `fragua aprobar spec`. Para que el ciclo ejecute las pruebas hace falta una clave de un proveedor de modelos, que se paga aparte de tu herramienta (tope por defecto: 2 USD por sesión, una estimación propia), y Docker abierto salvo que la especificación diga `pruebas_en: equipo`.

Lo que no te garantiza: que el asistente siga el camino, que lo que construya sea correcto, ni que el guardián frene todo. Que la herramienta diga «listo» no es una comprobación.

## 1. Qué necesitas

| Requisito | Para qué |
|---|---|
| Node ≥ 20 | La CLI `fragua` y el guardián |
| La orden `fragua` en el `PATH` | Parte de las skills instaladas la llaman (índice, memoria, rutas del paquete) y la declaración MCP la usa; `fragua doctor` dice cuántas fallarían sin ella (16 con Codex y perfil esencial, observado el 2026-12-06). El hook del guardián no la necesita |
| Docker abierto | El ciclo verificado ejecuta el código en un contenedor sin red. Es opcional: con `pruebas_en: equipo` en la especificación que apruebas, las pruebas corren en tu equipo, sin aislamiento; con `pruebas_en: docker` o sin el campo hace falta, y sin él sale con código 4 |
| Un proveedor de modelos (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY` u `OLLAMA_BASE_URL` en tu entorno, o `llm.provider` en la configuración) | Solo para `fragua run`; la clave nunca va en archivos del proyecto. Fragua no elige un proveedor por ti: sin ninguno, `run` sale con 12 |
| Tu herramienta de código | Quien lee las skills y conduce el flujo |

La instalación del paquete está en [INSTALAR.md](INSTALAR.md).

## 2. Instalar para tu herramienta

**Dónde:** TERMINAL, dentro de tu proyecto.

> **En Windows:** si PowerShell dice que la ejecución de scripts está deshabilitada, escribe `fragua.cmd` en lugar de `fragua`, o usa el Símbolo del sistema.

```bash
fragua init --integracion <clave[,clave]> [--con-hooks] [--con-mcp]
fragua doctor
```

**Qué deberías ver** con `--integracion codex`: una pantalla corta con «✓ Fragua instalado para Codex CLI», un aviso de que el guardián no actúa hasta que lo apruebes dentro de Codex, y tu hoja de ruta, que empieza por `$forge`. Con `--detalle` (observado el 2026-12-06; las primeras órdenes, el 2026-12-29): «Modo: PROYECTO (Codex CLI)», «Guardián copiado en .fragua/guardian/», «Guardián registrado en .codex/hooks.json», las skills en `.agents/skills` (9 propias, 6 de comandos y 6 roles con el perfil esencial), 6 agentes en `.codex/agents`, el servidor MCP declarado en `.codex/config.toml` y un resumen «Fragua para Codex CLI — perfil esencial» que acaba con «Primera orden: $forge "describe tu idea aquí"» (`$sdd-especificar` en la ruta técnica). Entre medias salen avisos con `⚠` que **no** son fallos: que los hooks hay que aprobarlos dentro de Codex, que hace falta `node` en el PATH de la herramienta y que el servidor MCP necesita `fragua` en el PATH. `doctor` termina con «Diagnóstico OK — sin problemas críticos» o con la cuenta de problemas. Tu salida variará.

| Herramienta | Clave | Carpeta donde quedan las skills | Agentes en formato nativo |
|---|---|---|---|
| Codex CLI | `codex` | `.agents/skills` | `.codex/agents` |
| Antigravity | `antigravity` | `.agents/skills` | `.agents/agents` |
| Cursor | `cursor` | `.cursor/skills` | `.cursor/agents` |
| GitHub Copilot | `copilot` | `.github/skills` | `.github/agents` |
| Gemini CLI | `gemini` | `.gemini/skills` | `.gemini/agents` |
| Windsurf | `windsurf` | `.devin/skills` | no (formato sin confirmar) |
| opencode | `opencode` | `.opencode/skills` | `.opencode/agents` |
| Kiro | `kiro` | `.kiro/skills` | `.kiro/agents` |
| Zed | `zed` | `.agents/skills` | no |
| Goose | `goose` | `.agents/skills` | no |
| Varias a la vez que leen `.agents/skills` | `agents` | `.agents/skills` | no |
| Otra herramienta | `generica` | la que pases con `--carpeta-skills <ruta>` (dentro del proyecto o de tu carpeta personal) | no |

Notas:

- Se pueden pedir varias separadas por comas, y acumulan. Gemini CLI, Copilot, Cursor, Devin y opencode también leen `.agents/skills`: si ya se instala para otra, no reciben una segunda copia. Cuando una herramienta va a leer las mismas skills de dos carpetas (por ejemplo la de Claude Code), `init` lo avisa.
- Sin opciones se instala la ruta **guiada**: el camino principal y el diseño. `--ruta tecnico` instala los 38 comandos. Cuando un comando esencial nombra una orden que no está, dice qué hacer sin ella.
- En `codex`, `antigravity` y `opencode` (y en `claude`), `init` registra el guardián y el servidor MCP sin pedirlo, salvo con `--sin-hooks` o con `--global`.
- `fragua update` recuerda las claves, el perfil y si instalaste con `--con-hooks` o `--con-mcp`; `--sin-hooks` lo desactiva (no borra el archivo ya escrito).
- `--global` instala en tu carpeta personal solo para `claude`, `codex`, `gemini` y `antigravity`.
- `fragua init` no pisa un archivo ajeno que ya exista en la carpeta de destino: avisa y lo deja. Con los archivos de hooks hace otra cosa (apartado 6).

## 3. Qué recibes y qué no

**Recibes**

- Las skills propias de Fragua (las 42 con `--ruta tecnico`; en la ruta guiada, las del camino principal y el diseño), generadas para tu herramienta desde una fuente neutral. Cada una lleva una nota al inicio con la forma de invocar de tu herramienta, qué agentes nativos hay y qué guardián quedó registrado. Alguna sigue hablando de Claude Code donde su asunto lo exige (`effort-router`, `cache-audit`).
- Los comandos del perfil como skills llamadas `sdd-*` (y `forge`). En Gemini CLI, además, como comandos `/forge` y `/sdd:<nombre>` en `.gemini/commands/`.
- **18 roles**, uno por agente, como skills `rol-arquitecto`, `rol-tester`, `rol-revisor`, `rol-seguridad`, etc. En la ruta guiada son 11: los del camino principal y el diseño.
- Los mismos agentes en formato nativo, donde está confirmado (tabla del apartado 2). Según la documentación de cada herramienta; delegar en ellos no está probado con un modelo.
- `AGENTS.md` en la raíz, con las reglas del proyecto (en Gemini CLI se configura para que lo lea).

**Solo si lo pides**

- El guardián y los hooks de memoria, contexto y convenciones: `--con-hooks` (apartado 6).
- El servidor MCP de Fragua: `--con-mcp` lo declara en `claude`, `codex`, `gemini`, `antigravity`, `kiro`, `copilot`, `cursor`, `windsurf` y `opencode` (estas cuatro, según su documentación y sin probar en la herramienta); para las demás imprime un fragmento «sin confirmar» y no escribe nada. La aprobación en la herramienta la haces tú. Para ponerlo en un servidor por red: [DESPLIEGUE.md](DESPLIEGUE.md).

**No recibes**

- `.claude/`, `settings.json` ni `CLAUDE.md`: son de Claude Code.
- Guardias por agente: ninguna otra herramienta dice qué agente actúa, así que un rol «de solo lectura» lo es por su instrucción.

## 4. Cómo se invoca el flujo

La forma de invocar una skill depende de tu herramienta. Empieza siempre por `forge` y sigue por el camino de cinco pasos del perfil esencial: especificar, planificar, tareas, implementar y estado.

| Herramienta | Cómo se invoca | Ejemplo |
|---|---|---|
| Codex CLI | `$<nombre>`; también `/skills`; implícita por descripción | `$forge`, `$sdd-especificar` |
| Antigravity | `/<nombre>`; también automática (según su documentación) | `/forge`, `/sdd-especificar` |
| Cursor | `/<nombre>` en el chat del agente; también automática | `/forge`, `/sdd-especificar` |
| GitHub Copilot | `/<nombre>` en el chat; también automática por descripción | `/forge`, `/sdd-especificar` |
| Gemini CLI | Los comandos de Fragua como `/forge` y `/sdd:<nombre>`; las skills, con `activate_skill` por descripción | `/forge`, `/sdd:especificar` |
| Windsurf (hoy Devin) | `/<nombre>`; también automática (según su documentación) | `/forge` |
| opencode | Automática por descripción, o `@<nombre>` en el mensaje (según su documentación) | `@forge` |
| Kiro | `/<nombre>`; también automática | `/forge` |
| Zed | `/<nombre>` o `@skill` en el editor del mensaje | `/forge` |
| Goose | Por descripción o pidiéndolo; `/skills <nombre>` en su CLI | «usa la skill forge» |
| Carpeta común y genérica | Según tu herramienta: la skill por nombre | «usa la skill forge» |

Esta tabla repite lo que dice la tabla de perfiles ([perfiles.js](../core/enrutador/perfiles.js)), donde cada fila lleva su fuente y fecha de consulta. Si tu herramienta cambia su forma de invocar, manda su documentación.

Dos reglas que valen en todas:

- **La spec la apruebas tú, en una terminal real.** Ningún agente la aprueba por ti: ejecuta `fragua aprobar spec` fuera del chat. En la ruta guiada firmas una sola vez, cuando ya están escritos la especificación, el plan y las tareas. En la técnica, sin esa aprobación no se pasa al plan, y la repites cuando existan el plan y las tareas: la firma también los cubre.
- **El código lo verifica el motor, no el chat.** Para que el código generado se dé por bueno, corre `fragua run` (o `fragua verificar`) en tu terminal con Docker abierto. Que la herramienta diga «listo» no es el veredicto.

### Ejemplo con Codex

```text
$forge
> una API para llevar el inventario de una tienda de barrio

$sdd-especificar "API de inventario con altas, bajas y consulta de stock"
  (revisa .sdd/especificaciones/<fecha-id>/spec.md)

# En una terminal aparte:
fragua aprobar spec

$sdd-planificar
  (revisa el plan; si no te gusta, dilo y se rehace)
```

### Ejemplo con Cursor

```text
/forge
> una API para llevar el inventario de una tienda de barrio

/sdd-especificar API de inventario con altas, bajas y consulta de stock
  (revisa .sdd/especificaciones/<fecha-id>/spec.md)

# En una terminal aparte:
fragua aprobar spec

/sdd-planificar
  (revisa el plan; si no te gusta, dilo y se rehace)
```

Cómo se pasa el texto después del nombre de la skill (en la misma línea o en el mensaje siguiente) depende de tu herramienta. Si no lo toma como argumento, pega la idea en el mensaje siguiente.

## 5. Delegar en agentes, o trabajar sin ellos

La fuente de la metodología escribe la delegación como `delegar_a_rol("agente", …)`. La nota al inicio de cada skill dice cómo se aplica en tu herramienta:

- Si tu herramienta delega en subagentes y el agente está instalado en su formato nativo, se le delega y se recoge solo su informe.
- Si no, **se carga la skill `rol-X` y ese trabajo se hace en la misma conversación**, devolviendo solo el informe. Lo que el texto pida **en paralelo se hace en secuencia**.
- En ese segundo caso no hay aislamiento de contexto entre roles: todo cabe en la misma conversación. En trabajos largos, abre una conversación nueva por fase y deja que `.sdd/` lleve el estado.
- Los roles de solo lectura (`rol-arquitecto`, `rol-critico`, `rol-seguridad`, `rol-investigador`, `rol-revisor`, `rol-asesor-datos`, `rol-disenador-api`) no deberían escribir archivos. Nada lo impide por su identidad: tú lo vigilas.

## 6. El guardián con `--con-hooks`

El guardián de Fragua es una red de seguridad, no un límite: intenta frenar antes de que se ejecuten las acciones peligrosas que reconoce, entre ellas borrados recursivos de la raíz, `git push --force`, `git reset --hard`, escribir o leer archivos de secretos (`.env`), contenido con aspecto de clave y la reescritura de los archivos que deciden qué se ejecuta en cada herramienta. En Claude Code se registra sin pedirlo. En otras herramientas es **opcional**:

```bash
fragua init --integracion cursor --con-hooks
```

Copia el guardián a `.fragua/guardian/` y lo registra en el archivo de hooks de tu herramienta. La orden registrada solo necesita `node` en el `PATH` de la herramienta (no `fragua`) y localiza la copia subiendo desde la carpeta desde la que ella lance el hook; la extensión de opencode se ancla por su propia ubicación. Límite sin corregir (GU-8): en Codex, Antigravity y Gemini CLI, una subcarpeta puede traer su propia copia de `.fragua/guardian/` y, si la sesión trabaja desde ahí, se ejecuta esa; abre la sesión en la raíz del proyecto ([PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md)). Si ya tienes un archivo de hooks, **se fusiona sin quitar nada**; si no se puede interpretar, se deja intacto y se te dice qué orden añadir (la extensión de opencode no se fusiona: una que no sea de Fragua no se toca). Una instalación anterior se pone al día con `fragua update` (Codex y Gemini CLI piden volver a aprobar el hook).

| Herramienta | Archivo | Si el hook falla | Después de cada herramienta |
|---|---|---|---|
| Codex CLI | `.codex/hooks.json` | **Bloquea** ante un error o un tiempo agotado del guardián (20 s); si Codex no llega a lanzar el programa, **deja pasar** | memoria, contexto, convenciones |
| Gemini CLI | `.gemini/settings.json` | **Deja pasar** la acción | memoria, contexto, convenciones |
| Antigravity | `.agents/hooks.json` | **Bloquea** (imprime `deny`) ante un error o un tiempo agotado del guardián (20 s); si Antigravity no llega a lanzar el programa, **deja pasar** | memoria, convenciones |
| Cursor | `.cursor/hooks.json` | **Bloquea** (usa `failClosed`) | memoria, convenciones |
| GitHub Copilot | `.github/hooks/fragua-guardian.json` | **Bloquea** ante un error del hook; ante un tiempo agotado deja pasar y avisa | memoria, contexto, convenciones |
| Windsurf | `.devin/hooks.v1.json` | **Deja pasar** la acción | memoria, contexto, convenciones |
| opencode | `.opencode/plugins/fragua-guardian.js` | **Bloquea** si el guardián no se encuentra, bloquea, tarda más de 30 s o no entiende la acción. Si opencode no puede cargar la extensión o tu configuración la desactiva, **no hay guardián** | memoria, contexto, convenciones (nunca bloquean) |

Lo que significa en la práctica:

- En **Gemini CLI y Windsurf**, si `node` no arranca o el hook agota su tiempo, la acción continúa; en **Codex y Antigravity**, si la herramienta no llega a lanzar el programa (por ejemplo, porque no encuentra `node`). Trátalo como una ayuda, no como una garantía.
- `fragua guardian probar --anfitrion <claude|codex|antigravity|opencode>` envía dos acciones simuladas a lo que quedó instalado y dice si las bloquea. No prueba que la herramienta cargue el hook.
- En Codex, los hooks del proyecto solo se cargan si la carpeta `.codex/` es de confianza, y hay que revisarlos y aprobarlos dentro de Codex. En Windows, Codex lanza el hook con PowerShell, que pierde el código de bloqueo: por eso su orden bloquea imprimiendo la denegación. Se dedujo de su código publicado; no se observó en una sesión.
- Una herramienta cuyo nombre el guardián no conoce **se clasifica por su entrada**: si trae una orden se evalúa como terminal; si trae ruta y contenido, como escritura; si trae solo ruta, como lectura. Solo pasa sin evaluar la que no trae ni orden ni ruta (búsquedas, web, MCP). Si tu herramienta usa otra clave para la orden o la ruta, esa acción pasa: repórtalo con el evento.
- Los nombres de herramienta y de campos de Gemini CLI y las claves de entrada de GitHub Copilot están **sin confirmar** en la documentación leída. En Windsurf (Devin) solo la terminal tiene claves de entrada documentadas; en las herramientas de archivo la ruta se busca por heurística (probado con eventos construidos). La extensión de opencode sigue la interfaz de su versión 2 y la de la 1.18.29 o posterior, probada solo con un doble: comprueba que opencode la carga (`opencode plugin list`).
- Kiro, Zed, Goose, `agents` y `generica` no tienen adaptador de hook: `--con-hooks` avisa y no escribe nada.
- `fragua doctor` comprueba la copia del guardián y ejecuta la orden registrada desde la raíz y desde una subcarpeta.
- **Ningún hook se ha visto bloquear dentro de una sesión** de estas herramientas.

El guardián es una red de seguridad, no un límite. Lo que no depende de la herramienta es el aislamiento del ciclo verificado cuando corre en Docker (`fragua run` y `fragua verificar`, en un contenedor sin red; con `pruebas_en: equipo` no hay aislamiento) y los permisos de tu propia herramienta. Detalle en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y en el contrato [contrato/evento-herramienta.md](contrato/evento-herramienta.md).

## 7. Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| «✗ Integración desconocida: "<x>". Las válidas son: claude, codex, gemini, …» | Clave mal escrita | Usa una de la lista |
| «✗ --con-hooks y --sin-hooks se excluyen: elige una.» | Las dos opciones a la vez | Deja una |
| «✗ --carpeta-skills solo se usa con --integracion generica.» | Opción de otra integración | Quítala, o usa `generica` |
| «✗ --global no admite <herramienta>: <motivo>.» | `--global` solo vale para `claude`, `codex`, `gemini` y `antigravity` | Instala en el proyecto |
| «⚠ --con-hooks: <herramienta> no tiene adaptador de hook; el guardián no queda registrado» | Kiro, Zed, Goose, `agents` y `generica` no tienen adaptador | Nada que ejecutar: en esa herramienta las reglas solo se piden |
| «⚠ Codex CLI: Los hooks no administrados deben revisarse y aprobarse en Codex antes de ejecutarse, y `.codex/` del proyecto solo se carga si es de confianza» | No es un fallo: es un paso que haces tú | Apruébalos dentro de Codex antes de contar con el guardián |
| «⚠ Ya existe y no es de Fragua, no se pisa: <ruta>» | Había un archivo ajeno con ese nombre | Muévelo y repite |
| `doctor`: «La orden «fragua» no se encuentra: (…) N órdenes y skills instaladas la llaman por ese nombre y fallarán» | `fragua` no está en el PATH | Instálala ([INSTALAR.md](INSTALAR.md)) |
| Tu herramienta no encuentra la skill | La carpeta no es la que lee, o no se reinició | `fragua doctor` informa de la integración y el perfil instalados. Comprueba que la carpeta de la tabla del apartado 2 existe y reinicia la herramienta |
| La skill menciona una orden que no está instalada | El perfil esencial trae seis | `fragua update --ruta tecnico` |
| El hook no bloquea nada | Tu herramienta deja pasar si el hook falla, `node` no está en su `PATH`, el hook está sin aprobar o el proyecto no es de confianza | Apartado 6. Recuerda que ningún hook se ha visto bloquear dentro de una sesión |

Para reportar un fallo en una herramienta concreta, usa la plantilla de [fallo.md](https://github.com/carlos060798/FORGE/blob/main/.github/ISSUE_TEMPLATE/fallo.md) e indica la herramienta y su versión.

## Lo que falta

- La prueba manual por herramienta con un modelo: pendiente de la persona titular (`PRUEBA-MANUAL-F5.md` (documento interno, no publicado)).
- Publicar la 5.0.0-beta.4 en npm: hoy la última publicada es la 5.0.0-beta.3.

## Próximos pasos

1. La primera tarea con un modelo (gasta dinero): [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).
2. Poner al día o quitar lo instalado: [ACTUALIZAR.md](ACTUALIZAR.md) y [DESINSTALAR.md](DESINSTALAR.md).
3. Qué recibe cada herramienta, fila por fila: [ANFITRIONES.md](ANFITRIONES.md).

Límites: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
