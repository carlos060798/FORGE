# Hooks

> Tipo: Referencia
> Última revisión: 2026-12-02 (registro en cada herramienta, plugin, orden autónoma y reglas nuevas); el resto, 2026-11-10 contra el commit 7683f83

Inventario de los archivos de [guardian/](../guardian/), qué evento dispara cada uno y dónde se registran. El comportamiento detallado de cada hook está en [runtime.md](runtime.md); su papel en el conjunto, en [architecture.md](architecture.md).

Dos aclaraciones previas:

- Los hooks conectan Fragua con la herramienta de código: Claude Code (se registran solos) y, con `--con-hooks`, Codex CLI, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf y opencode. Los nombres de evento de las tablas de abajo son los de Claude Code. El motor (`forge run`, `forge resume`, `forge verificar`) no depende de ellos: sus controles viven en `core/` (aislamiento, perfiles, estado sellado).
- El guardián se describe a sí mismo en su cabecera como «una RED DE SEGURIDAD, no un límite»; la defensa principal es `permissions.deny` gestionado y el aislamiento ([SECURITY.md](../SECURITY.md)).

## Inventario

Hay 11 archivos `.js` directamente en `guardian/` (contados el 2026-12-02), más la carpeta `shared/`. Solo algunos son hooks; otros son herramientas de consulta que invocan agentes y comandos, dos (`guardian-anfitrion.js`, `guardian-entrada.js`) sirven al guardián fuera de Claude Code y uno (`plugin-hook.js`) es la entrada de los hooks del plugin de Claude Code.

| Archivo | Tipo | Función | Versión `.sh` |
|---|---|---|---|
| `pre-tool-guard.js` | Hook `PreToolUse` (sin filtro de herramienta) | Guardián: bloquea comandos, rutas y escrituras prohibidos antes de la llamada | Sí, solo delega en Node |
| `agent-memory.js` | Hook `PostToolUse` (`Write\|Edit`) | Memoria de agentes, ledger de consumo, registro de mutaciones, extracción de ADR | Sí, delega en Node |
| `post-write-conventions.js` | Hook `PostToolUse` (`Write\|Edit`) | Valida el archivo escrito contra la constitución, la configuración y las convenciones detectadas | Sí, delega en Node |
| `ast-indexer.js` | Hook `PostToolUse` (`Write\|Edit`), solo en el `settings.json` de este repositorio | Índice de símbolos JS/TS en `.sdd/arquitectura/ast-index.jsonl` | No |
| `context-manager.js` | Hook `PostToolUse` (sin filtro), en la plantilla que registra `forge init` y en el plugin (`hooks/hooks.json`) | Presupuesto y contexto: umbrales de gasto, avisos de resultados voluminosos, rotación del ledger. Solo registra y evalúa gasto si el evento trae recuentos de tokens; que Claude Code los incluya en el evento de `PostToolUse`: no verificado | No |
| `ast-query.js` | Herramienta de línea de comandos | Consulta el índice AST (`--archivo`, `--tipo`, `--buscar`, `--stats`) | No |
| `query-memory.js` | Herramienta de línea de comandos | Consulta el índice de memoria (`--agente`, `--ultimas`, `--buscar`, `--archivo`, `--stats`) | No |
| `model-registry.js` | Módulo | Da a un agente un nivel neutral (`alto`, `medio`, `economico`) para etiquetar el consumo en el ledger; no nombra proveedores ni elige el modelo del motor | No |
| `plugin-hook.js` | Entrada de los hooks del plugin (`hooks/hooks.json`) | Lanza el guardián, la memoria, el contexto o las convenciones desde la carpeta del plugin; no se copia a los proyectos | No |
| `guardian-anfitrion.js` | Módulo | Lógica común para evaluar el evento de otra herramienta (Cursor, GitHub Copilot, Gemini CLI, Codex, Antigravity, Windsurf, opencode) con las mismas reglas del guardián; la usan `fragua guardian evaluar` y la copia autónoma | No |
| `guardian-entrada.js` | Punto de entrada de la copia autónoma (`.fragua/guardian/entrada.js`) | Comprueba el sello de la copia, resuelve la raíz del proyecto y aplica el guardián con `--anfitrion <x>` y `--agente <nombre>`; sin `fragua` en el `PATH` | No |

`shared/` contiene `config.js` (lectura de `forge.config.json` y `sdd.config.yaml`, nivel de ejecución, cola de fallos), `entorno.js` (lectura de variables `FRAGUA_*` / `FORGE_*`) y copias de las reglas del guardián (`guardian-reglas.js`, `protegidos.js`), además de `hooks-anfitrion.js` (traducción de los eventos de otras herramientas) y `sello-guardian.js` (sello de la copia autónoma). En el repositorio estos archivos reexportan la fuente única de `core/` (`core/evidencia/` y `core/instalacion/`); al instalar en un proyecto, `forge init` sustituye por copias autónomas `guardian-reglas.js` y `protegidos.js` en `.claude/hooks/shared/` (comprobado el 2026-12-01 con un `init` real: ahí quedan `config.js`, `entorno.js`, `guardian-reglas.js` y `protegidos.js`), y `hooks-anfitrion.js` y `sello-guardian.js` solo existen en `.fragua/guardian/shared/`, la copia del guardián autónomo, porque el proyecto no tiene `core/` (prueba: `tests/hook-instalado.test.js`).

## Requisito: Node 20 o superior

**No existe un modo «sin Node» con lógica reducida.** Los `.sh` buscan Node 20 o superior y ejecutan el `.js`. Si no lo hay, `pre-tool-guard.sh` **bloquea la acción (código de salida 2)** en vez de dejarla pasar: el análisis de las órdenes se hace en JavaScript y se decidió no adivinar con `grep` (véase `guardian/pre-tool-guard.sh`, informe SEGURIDAD-CIBER C-07).

Consecuencia práctica: usar FORGE con hooks en un proyecto Python, Go o Rust exige Node 20 o superior en la máquina, aunque el proyecto no lo use.

## Protocolo

Claude Code envía el evento como JSON por la entrada estándar. El código de salida `0` permite; el `2` bloquea (en `PreToolUse` la herramienta no se ejecuta; en `PostToolUse` ya se ejecutó y el mensaje de la salida de error llega al agente). El guardián **falla cerrado solo en estos casos**: un evento ilegible, módulos que no cargan, una copia de `shared/guardian-reglas.js` anterior al hook (pide `fragua update`), un error interno y un evento sin `tool_name` («evento sin herramienta: bloqueado»); en todos sale con `2`. No es una garantía general: un orden que el análisis no sabe interpretar, o una herramienta que no evalúa (véase «Límites que siguen abiertos»), pasa.

La forma de los eventos que consume cada hook se fija en `tests/hooks-contract.test.js` con ejemplos estáticos; la compatibilidad con versiones de Claude Code se trata en [COMPATIBILIDAD.md](COMPATIBILIDAD.md).

## Qué bloquea el guardián

Resumen de [pre-tool-guard.js](../guardian/pre-tool-guard.js) y de las reglas de [core/evidencia/guardian-reglas.js](../core/evidencia/guardian-reglas.js) (con pruebas en `tests/guardian-reglas.test.js`, `tests/guardian-endurecido.test.js` y `tests/pre-tool-guard.test.js`):

- **Escritura (`Write`, `Edit`, `MultiEdit`, `NotebookEdit`):**
  - rutas críticas del guardián: `guardian/`, `.claude/settings*`, `.claude/hooks/`, `.git/`, `.sdd/execution-level.json` y `.sdd/aprobaciones.jsonl`;
  - archivos de secretos (`.env` y variantes, salvo `.env.example`, `.env.template`, `.env.sample`) y la clave de estado del usuario;
  - nombres cortos 8.3 de Windows (`ARCHIV~1.TXT`) que pueden apuntar a otro archivo;
  - configuración de calidad protegida (tipos, linter, seguridad, cobertura), según [core/evidencia/protegidos.js](../core/evidencia/protegidos.js);
  - contenido con un patrón prohibido por un ADR aceptado (sección `## Patrones prohibidos`);
  - contenido con aspecto de secreto (claves de Anthropic, OpenAI, AWS, tokens de Slack y de GitHub, clave privada, asignaciones `password=`, `api_key=`, etc.);
  - `Edit` / `MultiEdit` sobre un archivo que no existe;
  - escritura de los **agentes de solo lectura**: `arquitecto`, `asesor-datos`, `critico`, `seguridad`, `investigador`, `revisor` y `disenador-api`.
- **`Read`:** lectura de archivos de secretos.
- **`Bash` / `PowerShell`:** el comando se trocea en argumentos (se entienden `;`, `&&`, `|`, `$(…)` y `bash -c`) y se bloquean borrados recursivos de la raíz, la carpeta personal o el directorio actual, `git push` forzado, de borrado o espejo, `git reset --hard`, `git clean` destructivo, `git reflog expire`, `git gc --prune=now`, `chmod 777`, redirecciones o escrituras hacia archivos protegidos, lectura de secretos con lectores comunes y código de intérpretes (`node -e`, `python -c`…) que toque secretos. Una segunda línea de expresiones regulares cubre además `DROP DATABASE` y `DROP SCHEMA`. Los agentes de solo lectura tampoco pueden escribir por la terminal.
- **Fuga de secretos por la terminal (spec `2026-12-02-guardian-entorno-y-exfiltracion`, G56 a G59; cerrado tras la auditoría del 2026-12-01):** mostrar una variable sensible (`printenv ANTHROPIC_API_KEY`, `echo $env:GITHUB_TOKEN`, `[Environment]::GetEnvironmentVariable('NPM_TOKEN')`); volcar el entorno hacia la red o un archivo (`env | curl -d @- …`, `printenv > x`, `Get-ChildItem Env: | irm …`); enviar un archivo de secretos como cuerpo de una petición (`curl -d @.env`, `-F x=@.env`, `-T .env`, `wget --post-file=.env`, `Invoke-WebRequest -InFile .env`); leerlo con `dd if=`, `hexdump`, `certutil`, `openssl`, `tar`, `zip` o desde el historial (`git show HEAD:.env`, `git log -p -- .env`); leer por la terminal lo que `Read` ya rechaza (`~/.ssh/*` salvo `.pub`, `~/.aws/credentials`, `.npmrc`, `.netrc`); y reemplazar entero `.sdd/estado.json` (`cp`, `mv`, `rm`, `git checkout --`, `git restore` y, desde las correcciones del mismo día, cualquier redirección u orden que lo trunque: `>`, `>|`, `&>`, `tee`, `Set-Content`, `Out-File`, `truncate`, `curl -o`, `dd of=`). Las reglas viven en `core/evidencia/guardian-reglas.js` y valen para los siete anfitriones con hook (`tests/guardian-exfiltracion.test.js`). Un proyecto instalado antes las recibe con `fragua update`.
- **Nivel de ejecución:** si `.sdd/execution-level.json` dice `sandbox` (lo escribe el circuit breaker tras fallos consecutivos), se bloquea toda ejecución de `Bash` / `PowerShell` y las escrituras fuera del proyecto.
- **Solo avisa, sin bloquear:** `git push`, `merge`, `rebase`, `reset`, `DROP TABLE`, `DELETE FROM`, `TRUNCATE`, `npm publish`, `terraform apply` / `destroy`, `kubectl delete`, `helm uninstall`. La versión anterior de este documento listaba `DROP TABLE` como bloqueado; no lo es.

- **`Grep`:** un `path` o un `glob` que apunta a un archivo de secretos (`.env` y variantes, salvo los de ejemplo). Límite: un `Grep` sobre una carpeta, sin un `glob` que nombre el `.env`, no se distingue de uno legítimo y no se bloquea.
- **Cambio de carpeta (`cd`, `pushd`, `Set-Location`) en la misma orden:** las rutas relativas que siguen se miden desde la carpeta nueva; si el destino del `cd` no se puede resolver (variable, sustitución, comodín, `-`, sin argumento), una escritura, borrado o movimiento con ruta relativa a continuación se **bloquea por defecto**.
- **Endurecimiento posterior (spec `2026-11-29-guardian-endurecimiento`, ADR-38 en propuesta):**
  - rutas críticas nuevas: `.claude/agents`, `.claude/commands` y `.claude/skills` (`CLAUDE.md` y `.mcp.json` **siguen siendo editables**); borrar, mover o enlazar una carpeta que contiene rutas críticas (`rm -rf .claude`, `Rename-Item .claude .claude2`) se bloquea; también `git config core.hooksPath`, `git -c core.hooksPath=`, `git checkout|restore|reset|rm|mv` sobre rutas críticas y crear enlaces (`ln`, `mklink`, `New-Item -ItemType Junction|SymbolicLink|HardLink`) hacia rutas críticas o indeterminadas;
  - las rutas se resuelven con la carpeta real (`realpath`) de la parte que ya existe, de modo que una unión o un enlace simbólico hacia `.claude` o `guardian` no abre una puerta;
  - un comando de más de `MAX_TEXTO` (100 000 caracteres) se bloquea con un motivo explícito en vez de recortarse;
  - los agentes de solo lectura pasan por una **lista blanca** de verbos de lectura y de prueba (el nombre se normaliza: `Revisor`, `forge:revisor`); instalar paquetes, ejecutar scripts, `curl -o` o `git config` se bloquean. Medido con las órdenes de `agents/*.md`: 79 de 87 pasan; las 8 que se bloquean son 4 escrituras de memoria de `arquitecto` y `critico` y 4 lecturas de `investigador` (`python -c`, `ruff`, `npx eslint`);
  - `Read`, `Grep` y `Glob` no leen `.aws/credentials`, `.npmrc`, `.netrc`, `id_rsa*` ni `.ssh/*`; se escanean también `edits[].new_string` (`MultiEdit`) y `new_source` (`NotebookEdit`) en busca de secretos;
  - `WebFetch` a `file:`, `localhost`, `127.*`, `[::1]`, `0.0.0.0` y a los metadatos de nube (`169.254.*`, `metadata.google.internal`) se bloquea; no resuelve DNS ni redirecciones y no bloquea redes privadas RFC1918.
- **Carpeta del proyecto:** el guardián mide las rutas críticas contra `$CLAUDE_PROJECT_DIR` (la carpeta del proyecto que da Claude Code) y no contra la carpeta desde la que se lanzó la herramienta; si el anfitrión no la define, usa el directorio de trabajo.

### Límites que siguen abiertos

Son límites declarados, no garantías (los primeros están como `test.todo` en `tests/guardian-limites.test.js`). Lista revisada tras el barrido de ataque del 2026-11-30 y el endurecimiento con prioridad Windows (spec `2026-11-30-guardian-endurecimiento-windows`, borrador):

- Una variable que es toda la ruta o el verbo: `d=.claude; rm -rf $d`, `x=rm; $x -rf /`; el valor solo existe al ejecutarse.
- `echo … | base64 -d | sh`: el código se decodifica al ejecutarse.
- Una ruta construida dentro de un intérprete (`node -e "…'.claude/set'+'tings.json'…"`).
- `find` que borra (`-delete`, `-exec rm`): se bloquea si empieza en una ruta crítica, si filtra por el nombre de un archivo crítico o, desde el 2026-12-04, si no lleva filtro por nombre y parte de la raíz del proyecto, de más arriba o de la carpeta personal (`find . -exec rm -rf {} +`, `find . -type f -delete`). **Sigue pasando:** con un filtro por nombre la expresión no se analiza (`find . -name x -prune -o -type f -exec rm {} +` borra todo lo demás), y tampoco una orden envuelta (`-exec sh -c 'rm …'`). `timeout 5 rm -rf /` ya se bloquea.
- **Nombre construido dentro de un intérprete:** solo se reconoce la forma más simple, textos unidos uno junto a otro (`node -e "…readFileSync('.e'+'nv')"`). Cualquier otra (`['.e','nv'].join('')`, `String.fromCharCode`, base64, una variable) **pasa**: un filtro de texto no ejecuta el programa y no puede cerrar la ofuscación. Lo que contiene un secreto es no dárselo al agente y el aislamiento del ciclo.
- **Instalar un paquete** (`npm install <paquete>`, `pip install …`) **no se bloquea**: es una acción normal del desarrollo y el texto de la orden no distingue una dependencia acordada de una que no lo está. La regla de dependencias es de proceso (una decisión de arquitectura); dentro del ciclo verificado el código corre aislado y sin red.
- Contenido que el guardián no ve: `source ./x.sh`, `git apply x.patch`, `patch -p0 < x.patch` y bucles de cmd (`for %i in (.claude) do rd /s /q %i`).
- Quitar el acceso sin cambiar el contenido (`chmod`, `icacls`, `attrib` sobre `.claude`), `GIT_CONFIG_COUNT/KEY/VALUE` por entorno y `git stash -u`.
- Secretos partidos, en base64 o hexadecimales genéricos; `.aws/config` se trata como ordinario.
- Falsos positivos aceptados: `xargs rm`, `rm -rf $(…)` y los comodines que podrían llegar a una ruta crítica (`rm -rf .cl*` se bloquea; `rm src/*` no).
- Una herramienta desconocida sin `command`, `cmd`, `script` ni ruta pasa (no hay nada que evaluar); con alguno de esos campos se evalúa como Bash, Write o Read.
- Ya **no** pasan los comodines, llaves, variables y sustituciones que podrían llegar a una ruta crítica o a un secreto (`cat .en*`, `rm -rf .claude/*`, `$PWD/.claude`): se bloquean, con los falsos positivos de arriba. Las rutas de Windows en forma Git Bash (`/c/Users/…`) y UNC se miden como el proyecto real, solo en Windows.
- **Clave usada como argumento de una orden de red:** `curl -d "$ANTHROPIC_API_KEY" https://…` no se distingue de `curl -H "Authorization: Bearer $TOKEN" https://api…` (uso normal) y **pasa**; lo que se bloquea es **mostrarla** (`echo`, `printenv`, `Write-Output`, `Get-Item Env:`) o **volcar** el entorno hacia la red o un archivo (G56). `env` y `printenv` solos se permiten.
- **Variable con nombre que ninguna lista reconoce:** `echo $MI_DATO` no se bloquea aunque guarde una clave; la lista mira los tramos `KEY`, `TOKEN`, `SECRET`, `PASSWORD`, `CREDENTIAL`, `PRIVATE`.
- **`.sdd/estado.json`:** reemplazarlo entero desde la terminal se bloquea (G59 y G61). Lo que sigue juzgándose **por contenido** (solo se bloquea si se nombran `spec_aprobado` o `pipeline_step`): añadir al final (`>>`), `sed -i`, un intérprete y una edición parcial. Reemplazarlo entero con la herramienta de escritura se bloquea desde el 2026-12-04 si el archivo ya guarda la aprobación o la etapa (G64). `plan_aprobado` es una marca que el flujo legítimo de planificación escribe a petición del usuario; un agente también puede escribirla: no hay registro firmado de la aprobación del plan (límite declarado). La puerta `spec → plan` no se fía de ese archivo, sino del registro firmado.
- **Memoria global:** el hook de memoria solo escribe fuera del proyecto en la carpeta que Claude Code ya creó para él en `~/.claude/projects/` (nombre: la ruta completa con cada carácter que no es letra ni número cambiado por un guion; regla observada, **no documentada por su fabricante**). Si no existe, no escribe nada fuera. Las carpetas con el nombre corto del proyecto que versiones anteriores dejaron ahí no se borran solas.
- `Glob` sin nombres sensibles (`**/*`), `WebSearch`, `Agent` (subagentes) y las herramientas `mcp__*` **no se evalúan**.
- La **configuración personal** de una herramienta de código (`~/.claude/settings.json`, `~/.codex/config.toml`, `~/.gemini/settings.json`, sus hooks, agentes, comandos y skills) **se bloquea** desde el 2026-12-04 igual que la del proyecto, con la herramienta de escritura y desde la terminal; también `.codex/rules/` y `.gemini/extensions/` del proyecto (leído en la documentación de cada herramienta, **sin probar dentro de ellas**). Solo se cubren las carpetas personales con la misma forma que las del proyecto (`~/.claude`, `~/.codex`, `~/.gemini`, `~/.cursor`, `~/.agents`, `~/.devin`, `~/.opencode`, `~/.kiro`); otras ubicaciones (`~/.config/…`, `%APPDATA%`) no.
- `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.mcp.json`, `opencode.json`, `.cursor/mcp.json`, `.vscode/mcp.json` y `.agents/rules/` **siguen siendo escribibles** por el agente: son instrucciones y declaraciones de servidores de herramientas, que el dueño dejó editables (decisión del 2026-11-29). Las órdenes de una herramienta que escriben su configuración por dentro (`codex mcp add`) o arrancan otra instancia sin hooks tampoco se detectan; solo `codex features disable hooks`.
- Los proyectos con hooks ya instalados conservan su copia de `shared/guardian-reglas.js` y no reciben estas reglas hasta `fragua update`; mientras tanto el hook nuevo falla cerrado y lo pide.

Advertencias de alcance:

- Las guardas por agente dependen de la identidad del agente: `CLAUDE_AGENT_NAME` (que **solo define Claude Code**), `FRAGUA_AGENTE` (la fija quien lanza la herramienta) o, en las otras herramientas, `--agente <nombre>` en la orden del hook de `.fragua/guardian/entrada.js`. Si no hay ninguna, el hook lo avisa por la salida de error y esas guardas **quedan desactivadas**; ninguna herramienta distinta de Claude Code rellena la identidad por su cuenta (ver el spike `hooks-por-agente-copilot-kiro.md`: no verificado). **Regla de conflicto (D4, propuesta pendiente del dueño):** si las fuentes discrepan (`FRAGUA_AGENTE`, `FORGE_AGENTE`, `CLAUDE_AGENT_NAME`, `--agente`), rige la más restrictiva: basta que una nombre a un agente de solo lectura para aplicar sus guardas.
- **Guardián autónomo (specs `guardian-autonomo` y `2026-12-02-guardian-correcciones-de-auditoria`, borradores; ADR-39 y ADR-49 en propuesta).** Fuera de Claude Code, `fragua init --integracion <x> --con-hooks` copia el guardián al proyecto (`.fragua/guardian/`, con `SELLO.json` de sha256) y el hook ejecuta una orden `node -e "…" fragua --anfitrion <x>` que localiza esa copia subiendo desde la carpeta de la sesión (Gemini CLI, Cursor y Windsurf, antes desde su variable de raíz) y, si no la encuentra, bloquea; en Codex añade `--salida-json` y el bloqueo sale como `permissionDecision: "deny"` (en Windows su intérprete pierde el código 2). El plugin de opencode se ancla por su ubicación. Solo necesita `node` en el `PATH`, no `fragua`. Si falta un archivo de la copia, un hash no coincide o falta el sello, `entrada.js` sale con 2 y pide `fragua update`; una copia **vieja pero íntegra** sigue protegiendo (`fragua doctor` la marca «vieja» y `fragua update` la renueva). La orden antigua (`fragua guardian evaluar`) sigue funcionando mientras `fragua` esté en el `PATH`, y `fragua update` migra las órdenes anteriores que escribió Fragua conservando un `--agente` añadido (una editada a mano no se toca). La forma de la orden está probada por simulación con `cmd.exe`, Bash y Windows PowerShell 5.1 y, en Gemini CLI, con su ejecutor de hooks real. **Sin verificar dentro de ninguna herramienta:** desde qué carpeta lanza el hook, que `node` esté en su `PATH` (las de escritorio pueden tener otro), el intérprete de Windsurf en Windows y la forma del evento. Si `node` no arranca, Codex, Gemini CLI, Antigravity y Windsurf **dejan pasar** (fallan abiertos); Cursor bloquea, GitHub Copilot bloquea ante un error pero deja pasar un tiempo agotado, opencode lanza; Kiro, Zed y Goose no tienen guardián.
- Que el análisis por argumentos sea más difícil de esquivar que una expresión regular no lo convierte en infalible. Los límites de lo que se garantiza están en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

## Qué registra cada `settings.json`

**Registro del guardián (C-07).** Un hook que falla con un código distinto de 2 no bloquea: con `node ruta-relativa`, un directorio de trabajo distinto, un archivo movido o un `node` ausente (exit 1 o 127) dejaban pasar la herramienta. Desde la spec `guardian-cierre-c07` el guardián se registra como `node "$CLAUDE_PROJECT_DIR/<ruta>/pre-tool-guard.js" || { …; exit 2; }`: ruta anclada al proyecto y cualquier fallo de arranque equivale a bloquear (2). Lo interpreta el intérprete de comandos de Claude Code (bash; en Windows, Git Bash) y depende de que el anfitrión defina `CLAUDE_PROJECT_DIR`: **no está probado en cada anfitrión**. Desde el 2026-12-02 la raíz del proyecto sale de una lista de fuentes, propias primero (`FRAGUA_PROYECTO`, `FORGE_PROYECTO`) y después la de cada anfitrión (`CLAUDE_PROJECT_DIR`, `CURSOR_PROJECT_DIR`); sin ninguna, el directorio de trabajo (`FUENTES_DE_RAIZ` en `guardian/shared/entorno.js`). Un proyecto instalado antes conserva el registro relativo hasta que se actualice o se cambie a mano (`fragua init` fusiona los hooks que faltan en un `settings.json` existente sin tocar lo demás; si el guardián no queda registrado, imprime «INSTALACIÓN INCOMPLETA» y sale con código 3); `fragua doctor` lo señala y, con la forma nueva, **ejecuta** el comando desde otra carpeta y comprueba que deja pasar un evento benigno (0) y bloquea uno peligroso (2). Los demás hooks (memoria, convenciones, índice) conservan su registro y su fallo sigue siendo no bloqueante.

**Fuera de Claude Code la fuerza del guardián depende de la herramienta.** En Codex, Gemini CLI, Antigravity y Windsurf falla abierto ante un error del hook (comportamiento de la herramienta, no verificado dentro de una sesión): ahí es consultivo. Cursor declara fallar cerrado, GitHub Copilot deniega ante un error y el plugin de opencode lanza; **Kiro, Zed y Goose no tienen guardián**. Ver [ANFITRIONES.md](ANFITRIONES.md) y [limitations.md](limitations.md).

**El plugin de Claude Code** registra sus hooks en `hooks/hooks.json` (guardián antes de cada herramienta, con `onFailure: "block"`; contexto tras cualquiera; memoria y convenciones tras `Write|Edit`). Convive con el registro de `forge init`: el guardián del plugin no se calla; los posteriores sí, para no contar dos veces. Actúa en todos los proyectos donde el plugin esté activo. Validado con `claude plugin validate`; **sin probar en una sesión**. `onFailure` exige Claude Code 2.1.295.

Hay además dos `settings.json` y **no registran lo mismo**:

| Archivo | Hooks registrados |
|---|---|
| `.claude/settings.json` (este repositorio) | `pre-tool-guard`, `agent-memory`, `post-write-conventions`, `ast-indexer` (rutas `guardian/…`) |
| `.claude-plugin/.claude/settings.json` (plantilla que copia `forge init`; el sistema de plugins no la carga) | `pre-tool-guard`, `context-manager`, `agent-memory`, `post-write-conventions` (rutas `.claude/hooks/…`) |

`forge init` copia `guardian/` a `.claude/hooks/` y la plantilla a `.claude/settings.json`; si ya existe uno, añade solo los hooks que faltan y conserva `permissions` y lo del usuario (`fusionarSettings`; un JSON ilegible no se toca) ([cli/comandos/instalar.js](../cli/comandos/instalar.js)). `forge doctor` comprueba que existan en `.claude/hooks/` y tengan sintaxis válida exactamente estos cuatro: `pre-tool-guard.js`, `agent-memory.js`, `post-write-conventions.js` y `context-manager.js` ([cli/comandos/doctor.js:356](../cli/comandos/doctor.js)). Por eso, ejecutado en este repositorio —cuyo `settings.json` no registra `context-manager`— el diagnóstico no es equivalente al de un proyecto instalado. Unificar ambos `settings.json` sigue pendiente de decidir.

## Los hooks en otras herramientas

`.fragua/guardian/entrada.js --anfitrion <x>` (la copia autónoma del guardián) sirve a las herramientas con hook que no son Claude Code. Sin modo es el guardián; con `--memoria`, `--contexto` o `--convenciones` son los hooks posteriores (`agent-memory.js`, `context-manager.js`, `post-write-conventions.js`), con el mismo traductor de eventos. Cada herramienta recibe los que su evento posterior permite (el perfil lo declara en `hooks.posteriores`):

| Herramienta | Evento posterior | Registra |
|---|---|---|
| Codex, Gemini CLI, GitHub Copilot, Windsurf | `PostToolUse`, `AfterTool`, `postToolUse`, `PostToolUse` | memoria, contexto y convenciones |
| Antigravity | `PostToolUse` (no trae la salida de la herramienta) | memoria y convenciones; **sin contexto**, que mide esa salida |
| Cursor | `afterFileEdit` (solo ediciones de archivo) | memoria y convenciones; **sin contexto** |
| opencode, Kiro, Zed, Goose | ninguno (opencode: su evento posterior no está documentado; Kiro, Zed y Goose no tienen adaptador de hook) | nada |

Los hooks posteriores no bloquean fuera de Claude Code: avisan por stderr y salen con 0 (en Gemini y Codex un 2 posterior reemplazaría el resultado de la herramienta). En Codex y Gemini el aviso también va como `hookSpecificOutput.additionalContext`; en las demás no hay un canal documentado para devolverlo al agente. Todo según la documentación leída el 2026-12-03, **sin probar en las herramientas**.

Antigravity bloquea de otra forma: imprime `{"decision":"deny","reason":"…"}` y sale con 0, porque un código distinto de 0 se ignora ([contrato](contrato/evento-herramienta.md)). `fragua init --con-hooks` fusiona la configuración con la que la persona ya tenía sin quitar nada (`fusionarHooks`, `core/instalacion/hooks-anfitrion.js`).

## Variable `FRAGUA_EDITAR_GUARDIAN` (o `FORGE_EDITAR_GUARDIAN`)

Por defecto el guardián **impide** escribir, mover o borrar lo que decide qué se ejecuta: `.claude/settings*.json`, `.claude/hooks/**`, `.claude/agents/**`, `.claude/commands/**`, `.claude/skills/**`; el registro y los interruptores de hooks de las demás herramientas (`.codex/hooks.json`, `.codex/config.toml` a cualquier profundidad, `.agents/hooks.json`, `.cursor/hooks.json`, `.gemini/settings*`, `.devin/hooks*` y `.devin/config*.json`, `.github/copilot/settings*.json`, `.opencode/plugins/`); las declaraciones MCP `.agents/mcp_config.json` y `.kiro/settings/mcp.json`; las carpetas de agentes, comandos, skills y hooks de cada perfil (`.codex/agents`, `.agents/agents`, `.agents/skills`, `.gemini/{agents,commands,skills}`, `.github/{agents,skills,hooks}`, `.cursor/{agents,skills,hooks}`, `.devin/skills`, `.opencode/{agents,skills}`, `.kiro/{agents,skills}`); la copia `.fragua/guardian*`, los archivos del guardián del paquete, `.sdd/execution-level.json`, `.sdd/aprobaciones.jsonl` y `.git/**`. La lista sale de la tabla de perfiles (`core/evidencia/guardian-reglas.js`, `tests/guardian-rutas-de-herramientas.test.js`). Si eres el dueño del proyecto y necesitas modificarlos, abre tu herramienta con `FRAGUA_EDITAR_GUARDIAN=1` (o `FORGE_EDITAR_GUARDIAN=1`; si discrepan, no permite) en el entorno. Desactiva solo esa protección (no desbloquea secretos) y solo debe fijarla una persona, nunca un agente. Origen: spec `2026-11-06-guardian-endurecido`; véase también [SECURITY.md](../SECURITY.md).

El guardián la lee con la misma regla que las demás variables de dos prefijos (`leerVariableRestrictiva`, `guardian/shared/entorno.js`).

## Otras variables de entorno que leen los hooks

| Variable | Hook | Efecto |
|---|---|---|
| `CLAUDE_AGENT_NAME` | `pre-tool-guard`, `agent-memory` | Identifica al agente activo |
| `FRAGUA_BUDGET_WARN_USD` / `FORGE_BUDGET_WARN_USD` (0,50 por defecto) | `context-manager` | Umbral de aviso de gasto |
| `FRAGUA_BUDGET_BLOCK_USD` / `FORGE_BUDGET_BLOCK_USD` (1,00 por defecto) | `context-manager` | Umbral de gasto a partir del cual el hook termina con código 2 (según su comentario, para agentes `opus`) |
| `FRAGUA_TOOL_MAX_BYTES` / `FORGE_TOOL_MAX_BYTES` (50 000 por defecto) | `context-manager` | Tamaño a partir del cual avisa de un resultado de herramienta voluminoso |
| `FRAGUA_LEDGER_MAX_BYTES` / `FORGE_LEDGER_MAX_BYTES` (5 000 000 por defecto) | `context-manager` | Tamaño del ledger antes de rotarlo |

Si las dos formas de una variable existen con valores distintos, ninguna se elige y el hook usa su valor por defecto ([guardian/shared/entorno.js](../guardian/shared/entorno.js)).

## Hooks de fase del usuario (`.sdd/hooks/`)

No son hooks de Claude Code. `forge init` crea `.sdd/hooks/README.md`, que lista nombres como `antes_implementar.sh` o `despues_cada_tarea.sh`. Los ejecutan los **comandos Markdown**, no el motor ni los hooks de Claude Code: por ejemplo [commands/sdd.implementar.md](../commands/sdd.implementar.md) contiene líneas del tipo `[ -f ".sdd/hooks/antes_implementar.sh" ] && bash .sdd/hooks/antes_implementar.sh`. Es decir, el script lo lanza el modelo siguiendo las instrucciones del comando; `forge run` no los invoca.

Esa línea no detiene el comando si el script falla, y el código no define variables como `SDD_SPEC_ACTIVA` o `SDD_PIPELINE_STEP`: una versión anterior de [extending-forge.md](extending-forge.md) las documentaba y no existen. Si cancelar el flujo ante un fallo está garantizado en todos los comandos: no verificado.
