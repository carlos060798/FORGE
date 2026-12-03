# Verificación: correcciones del guardián tras la auditoría del 2026-12-02

> Estado: verificación sin aprobar. La spec sigue en borrador; ADR-49 en propuesta.
> Equipo: Windows 11, Node 24, Git Bash, Windows PowerShell 5.1. Codex CLI 0.172.0 y Gemini CLI 0.71.1 instalados; Claude Code 2.1.334 solo para validar el plugin. Sin modelos.

## Hallazgos comprobados antes de corregir

| Hallazgo | Comprobación |
|---|---|
| H01 | Cierto: no existía `hooks/` ni clave `hooks`; `plugin validate` no listaba hooks |
| H02 | Cierto. Además: con Codex 0.172.0 real (`app-server`, `hooks/list`), un `.codex/config.toml` **anidado** en una subcarpeta con `[features] hooks = false` deja la lista de hooks vacía al abrir desde ella (desde la raíz y la subcarpeta sin él, 4 hooks) |
| H06 | Cierto. Con el ejecutor de hooks **real** de Gemini CLI 0.71.1 (clase `HookRunner` de su paquete, sin modelo), la orden relativa desde una subcarpeta sale con 1. Codex 0.172.0 carga los hooks de la raíz al abrir desde una subcarpeta |
| H07 | Cierto. Había además un escritor de la metodología (`skills/gestion-estado`) y un respaldo en `commands/sdd.interpretar.md` que reescribían el estado con `>` |
| H17 | Cierto en lo señalado |
| **Nuevo** (no está en la auditoría) | Codex en Windows **no bloqueaba**: lanza el hook con `powershell -NoProfile -Command`, que convierte el código 2 en 1, y Codex solo bloquea con 2 o con denegación en la salida. Evidencia: código publicado de `rust-v0.172.0` (`core/src/session/mod.rs` `build_hooks_config`, `hooks/src/engine/command_runner.rs` `build_command`, `hooks/src/events/pre_tool_use.rs`), `codex debug prompt-input` informa `<shell>powershell</shell>`, y `powershell -NoProfile -Command 'node -e "process.exit(2)"'` sale con 1 en este equipo. **No se observó dentro de una sesión de Codex** |
| **Nuevo** | `fragua update` no renovaba `.fragua/guardian/` si su sello cuadraba consigo mismo: las reglas nuevas no llegaban a los proyectos instalados |
| **Nuevo** | `echo x >& archivo` no se evaluaba como escritura (valía contra `.env`); `curl -o`, `wget -O`, `-OutFile` y `Tee-Object` tampoco; `*** Move to:` de `apply_patch` no se miraba |

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 | Con prueba | `tests/plugin-hooks.test.js`; `plugin validate .` lista los cuatro hooks (salida abajo) |
| CA-001-02, CA-001-03 | Con prueba (simulación): copia del plugin sin `node_modules` en una carpeta con espacios, ejecutada con la sustitución de `${CLAUDE_PLUGIN_ROOT}` de la forma sin intérprete. **No en una sesión de Claude Code** | `tests/plugin-hooks.test.js` |
| CA-001-04, CA-001-05, CA-001-06 | Con prueba | ídem |
| CA-002-01 | Con prueba, derivada de la tabla de perfiles (campo nuevo `hooks.desactivan`) | `tests/guardian-rutas-de-herramientas.test.js` |
| CA-002-02 | Con prueba; la amenaza anidada, comprobada con Codex real | ídem |
| CA-002-03, CA-002-04, CA-002-05 | Con prueba | ídem |
| CA-002-06 | Hecho | «Lo que queda abierto» |
| CA-003-01 | Con prueba: seis herramientas con orden de terminal, raíz y subcarpeta con espacio, intérprete del sistema (`cmd.exe`), Bash y Windows PowerShell 5.1 (este último no para Windsurf). Gemini además con su ejecutor real. **Cursor, Copilot, Antigravity y Windsurf no probados en la herramienta** | `tests/guardian-orden-anclada.test.js` |
| CA-003-02 | Con prueba (simulación de la forma de lanzar de Codex). **No en sesión** | ídem |
| CA-003-03 a CA-003-06 | Con prueba | ídem, `tests/doctor-guardian-autonomo.test.js` |
| CA-004-01 a CA-004-03 | Con prueba. Medición sobre 499 bloques de órdenes de `commands/`, `skills/`, `agents/` y `skills-generadas/`: el único bloque que pasa de permitido a bloqueado es `skills/vercel-deploy/references/pasos-del-flujo.md` (`cat > .sdd/estado.json`), que es el hallazgo H03 | `tests/guardian-rutas-de-herramientas.test.js` |
| CA-005-01, CA-005-02 | Con prueba | ídem |

Los comandos que escriben el estado pasan a fusionarlo con un programa de una línea (como ya hacían `sdd.constitucion` y `elegir-direccion`). No se añadió una orden de la CLI para fusionar: sería interfaz pública nueva y el guardián ya juzga esa forma por contenido.

## `claude plugin validate .` (2.1.334)

`✔ Validation passed with warnings`. Lista `hooks: PreToolUse "" command node [".../guardian/plugin-hook.js","guardian"]` y `PostToolUse` `contexto` (sin filtro), `memoria` y `convenciones` (`Write|Edit`). Avisos, ninguno de estos cambios: `CLAUDE.md` en la raíz no se carga como contexto; falta icono; el README no trae la línea de instalación desde marketplace.

## Gemini CLI 0.71.1, ejecutor de hooks real (sin modelo)

`HOME` temporal; se instanció `HookRunner` del paquete instalado y se le pasó la orden registrada en un proyecto temporal con espacios en la ruta.

| Desde | `cat .env` | `echo hola` |
|---|---|---|
| raíz | 2 | 0 |
| subcarpeta | 2 | 0 |
| fuera del proyecto | 2 (dice que no halla la copia) | 2 |

La orden relativa anterior, desde la subcarpeta: 1 (dejaba pasar). Su código sustituye `$GEMINI_PROJECT_DIR` por la ruta entrecomillada para la shell y le da el valor de la carpeta de la sesión: por eso la orden no usa la sustitución.

## Cambios de comportamiento a propósito (pruebas ajustadas)

- Agentes, skills, comandos, hooks e interruptores de las demás herramientas dejan de ser editables por el agente (`guardian-reglas`, `hooks-anfitrion`, `guardian-antigravity`).
- `echo '{…}' > .sdd/estado.json` se bloquea (`guardian-reglas`, `guardian-exfiltracion`).
- La orden registrada cambia de forma; la relativa queda como `anclaje: "relativo"` (`guardian-autonomo`, `guardian-antigravity`, `doctor-agnostico`, `doctor-guardian-autonomo`, `guardian-autonomo-instalacion`).
- `plugin-hook.js` no se copia a `.claude/hooks/` (`instalacion-equivalencia`, `guardian-autonomo`).

## Lo que queda abierto

- **Configuración de usuario** fuera del proyecto: `~/.claude/settings.json`, `~/.gemini/settings.json`, `~/.copilot/`, carpetas personales de skills y agentes. Excepción: `.codex/config.toml` cae protegido a cualquier profundidad, también el personal.
- **Sin proteger** porque la tabla de perfiles no los describe: `opencode.json`, `.vscode/mcp.json`, `.cursor/mcp.json`, `.gemini/extensions/`, `.agents/plugins/`, `.agents/rules/`, `.codex/rules/`. `CLAUDE.md`, `AGENTS.md`, `GEMINI.md` y `.mcp.json` siguen editables (decisión del dueño).
- **Órdenes de las propias herramientas** que escriben su configuración por dentro (`codex mcp add`, `gemini mcp add`) o que arrancan otra instancia sin hooks (`codex exec --disable hooks`, otra variable de carpeta personal). Solo se bloquea `codex features disable hooks`.
- **Estado del flujo:** la herramienta de escritura de archivos puede reemplazar `.sdd/estado.json` entero si no nombra `spec_aprobado` ni `pipeline_step`; `>>` y un intérprete se siguen juzgando por contenido. La puerta de aprobación no se fía de ese archivo, sino del registro firmado.
- **Plugin:** el guardián actúa en **todos** los proyectos donde el plugin esté activo, también en los que no usan Fragua (allí no crea archivos). `onFailure` exige Claude Code 2.1.295; en versiones anteriores, si `node` no arranca, la acción sigue, y no está confirmado cómo tratan ese campo. Las carpetas del plugin se protegen solo si no contienen al proyecto ni al revés; borrar una carpeta superior a ellas no se detecta. El plugin sigue sin poner la orden `fragua` en el PATH que usan skills y comandos (`bin/` solo trae dos guiones).
- **Orden registrada:** mide unos 900 caracteres y Codex y Gemini piden volver a aprobar el hook tras `update`. Fuera de un proyecto bloquea todo. Gana la copia más cercana. Si `node` no está en el PATH, las herramientas de fallo abierto siguen dejando pasar.
- **Windsurf/Devin en Windows:** no se conoce su intérprete; si fuera PowerShell, el código 2 se perdería. Sin confirmar.
- **`fragua guardian evaluar --anfitrion codex`** (orden antigua con `fragua` en el PATH) sigue dependiendo del código 2: hace falta `fragua update`.
- La carpeta de trabajo propia de una orden concreta (la que la herramienta fije para esa llamada) no se lee del evento: las rutas relativas se miden desde la raíz y desde la carpeta del proceso del hook.
- **No probado:** ninguna sesión de Claude Code, Codex ni Gemini; Antigravity, Cursor, Copilot, Windsurf, opencode y Kiro; Linux y macOS; `npm test` completo.

## Ejecuciones

- 92 archivos de pruebas relacionados (guardián, hooks, instalación, doctor, plugin, enrutador, contenido): 1987 pruebas, 1979 pasan, 2 saltadas, 4 pendientes declaradas y 2 fallos ajenos (abajo).
- `npm run typecheck` y los tres `--verificar`: en verde.
- `npm run emular`: 26 instalaciones, 0 fallos. El guion no tenía los eventos de Antigravity (se rompía con un error) ni leía el bloqueo por la salida: corregido.

## Fallos de pruebas ajenos a este cambio

`tests/instalador-sin-claude.test.js` («con Claude Code (sin opciones) se conserva la carpeta .claude en «Modo»») y `tests/modelos-vigentes.test.js` (CA-003-01, `skills/effort-router/SKILL.md`) fallan igual en el commit de partida (`2db82c1`), ejecutado desde una copia exportada.

## Texto para CHANGELOG e INDICE

### CHANGELOG

```markdown
### Cambiado (2026-12-02; spec `2026-12-02-guardian-correcciones-de-auditoria`, borrador; ADR-49 en propuesta)

- **El plugin de Claude Code trae los hooks** (`hooks/hooks.json`): guardián, memoria, contexto y convenciones. El guardián del plugin no se calla ante el registro por proyecto; los posteriores sí, para no contar dos veces. Validado con `claude plugin validate`; sin probar en una sesión.
- **El agente ya no puede reescribir lo que decide qué se ejecuta en las demás herramientas**: `.codex/config.toml` (a cualquier profundidad), `.agents/mcp_config.json`, los ajustes de Copilot y Devin que apagan hooks y las carpetas de agentes, comandos, skills y hooks de cada perfil. También se evalúan `>&`, `curl -o`, `wget -O`, `-OutFile`, `Tee-Object` y el destino de `*** Move to:`.
- **La orden registrada fuera de Claude Code localiza el guardián** desde cualquier subcarpeta; en Codex el bloqueo va como JSON `deny` (en Windows se perdía el código 2). `fragua update` migra la orden y renueva la copia del guardián. Codex y Gemini piden volver a aprobar el hook.
- **`.sdd/estado.json` no se reemplaza entero desde la terminal**, tampoco con una redirección.
- `FRAGUA_EDITAR_GUARDIAN=1` equivale a `FORGE_EDITAR_GUARDIAN=1`.
```

### INDICE

| `2026-12-02-guardian-correcciones-de-auditoria` | Guardián: correcciones de la auditoría (plugin con hooks, rutas de todas las herramientas, orden localizadora, estado del flujo) | borrador | `verificacion.md` |

### `docs/ANFITRIONES.md`

- Qué hay: «La orden registrada en Cursor, Copilot, Gemini CLI, Codex, Antigravity y Windsurf localiza `.fragua/guardian/` subiendo desde la carpeta de la sesión; opencode lo hace por la ubicación de su plugin. En Codex el bloqueo se entrega como `permissionDecision: "deny"`. El plugin de Claude Code trae el guardián y los hooks posteriores.»
- Verificado por prueba: «Simulación con `cmd.exe`, Bash y Windows PowerShell 5.1 desde la raíz y una subcarpeta; con el ejecutor de hooks de Gemini CLI 0.71.1 real, sin modelo; Codex 0.172.0 real lista los hooks desde una subcarpeta.»
- No verificado: «Que una sesión real de cualquier herramienta ejecute el hook y bloquee. Antigravity, Cursor, Copilot, Windsurf y opencode reales. El intérprete de Windsurf en Windows.»

## Frases de documentos que este cambio vuelve falsas o incompletas

| Archivo y línea | Qué cambia |
|---|---|
| `docs/hooks.md:85`, `docs/GARANTIAS-Y-LIMITES.md:69` (G59) | La redirección que trunca `.sdd/estado.json` ya se bloquea; «por contenido» queda para añadir, `sed -i`, intérpretes y la herramienta de escritura |
| `docs/hooks.md:93`, `docs/GARANTIAS-Y-LIMITES.md:142`, `docs/contrato/evento-herramienta.md:95` | La orden ya no es relativa; no supone que la herramienta lance desde la raíz; en Codex añade `--salida-json` |
| `docs/GARANTIAS-Y-LIMITES.md:135`, `docs/contrato/evento-herramienta.md:99`, `docs/ESTADO-ACTUAL.md:48`, `docs/PLAN-AGNOSTICO.md:163` | Ya no son «rutas exactas»: carpetas de agentes, comandos, skills y hooks e interruptores de cada herramienta; `cd` y borrar la carpeta sí se detectan |
| `docs/hooks.md:23`, `docs/runtime.md:23,148`, `docs/COMPATIBILIDAD.md:29`, `docs/GARANTIAS-Y-LIMITES.md:124` | «El `settings.json` que instala el plugin»: el plugin registra con `hooks/hooks.json`; `.claude-plugin/.claude/settings.json` es la plantilla de `fragua init` |
| `docs/referencia-cli.md:117`, `docs/COMPATIBILIDAD.md:63`, `docs/runtime.md:254`, `docs/hooks.md` (apartado de la variable) | La variable admite también el prefijo `FRAGUA_` |
