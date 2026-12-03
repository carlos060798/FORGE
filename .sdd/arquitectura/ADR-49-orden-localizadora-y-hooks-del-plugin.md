# ADR-49: la orden registrada localiza el guardián, Codex bloquea por la salida y el plugin trae sus hooks

> Estado: propuesta
> Fecha: 2026-12-02
> Spec: `2026-12-02-guardian-correcciones-de-auditoria` (borrador)
> Afecta a: ADR-39 (guardián autónomo, anclaje relativo), ADR-44 (plugin), ADR-48 (enrutador)

## Contexto

1. La orden `node ".fragua/guardian/entrada.js" …` solo arranca desde la raíz del proyecto. Desde una subcarpeta `node` sale con 1 y las herramientas de fallo abierto dejan pasar la acción.
2. Ninguna forma de variable sirve para todas: Gemini CLI 0.71.1 sustituye `$GEMINI_PROJECT_DIR` en el texto de la orden por la ruta **entrecomillada para la shell** (dentro de otras comillas queda rota) y su valor es la carpeta de la sesión, no la raíz; `$(git rev-parse --show-toplevel)`, que recomienda la documentación de Codex, no existe en `cmd.exe`.
3. Codex 0.172.0 lanza el hook en Windows con el intérprete de la sesión (PowerShell) y `-Command`; PowerShell devuelve 1 cuando el programa sale con 2, y Codex solo bloquea con 2 o con una denegación en la salida estándar. Leído en el código publicado de la etiqueta `rust-v0.172.0` (`core/src/session/mod.rs`, `hooks/src/engine/command_runner.rs`, `hooks/src/events/pre_tool_use.rs`) y comprobado el comportamiento del intérprete en Windows 11. No observado en una sesión con modelo.
4. El plugin de Claude Code no declaraba hooks.

## Decisión

- **Orden localizadora** para las herramientas con orden de terminal: `node -e "<programa>" fragua --anfitrion <x>`. El programa sube desde la raíz que la herramienta documente en una variable de entorno (leída con `process.env`, sin que ningún intérprete la expanda) y, si no, desde la carpeta de la sesión, hasta hallar `.fragua/guardian/entrada.js`; lo carga en el mismo proceso. Si no lo halla o no carga, bloquea. Solo usa comillas simples y ASCII, sin `$`, `%`, acento grave, barra invertida ni `^`, para que `sh`, Bash, `cmd.exe` y Windows PowerShell 5.1 la reciban igual. Gana la copia **más cercana**; la copia `.fragua/guardian/` es ruta protegida a cualquier profundidad para que un agente no plante otra.
- **Codex**: la orden añade `--salida-json` y el bloqueo sale como `hookSpecificOutput.permissionDecision: "deny"` con código 0.
- **opencode** no cambia: su plugin ya se ancla por su ubicación.
- **Plugin**: `hooks/hooks.json` en la carpeta estándar, con la forma sin intérprete (`command` + `args`) y `onFailure: "block"` en el guardián. El guardián del plugin nunca se calla ante el registro por proyecto; los posteriores sí, y solo ante el registro literal.

## Alternativas descartadas

- **Ruta absoluta en la orden**: no se puede versionar y se rompe al mover el proyecto.
- **Variables expandidas por la herramienta o la shell**: distintas en cada herramienta y rotas en alguna shell (ver contexto 2).
- **`; exit $LASTEXITCODE` en la orden de Codex**: en `cmd.exe`, el intérprete de respaldo de Codex, el sufijo llega al programa como argumentos.
- **Registrar el plugin como la plantilla (`|| { …; exit 2; }`)**: en Windows sin Git Bash, Claude Code usa PowerShell y esa orden no se entiende.
- **Que el guardián del plugin calle si el proyecto registra el suyo**: un archivo del proyecto podría apagar la barrera; dos guardianes solo cuestan un proceso más por herramienta.

## Consecuencias

- La orden es larga (unos 900 caracteres) y es lo que la persona revisa al aprobar el hook en Codex o Gemini. Al cambiar, ambas piden volver a aprobarlo.
- `update` migra las órdenes anteriores y renueva la copia del guardián cuando no coincide con la del paquete.
- En una herramienta que lance el hook desde fuera del proyecto, la orden **bloquea todo** en lugar de dejar pasar todo (sin confirmar que alguna lo haga).
- Una carpeta superior al proyecto con su propia `.fragua/guardian/` no gana a la del proyecto, pero sí sirve a un subproyecto que no tenga la suya.
- `onFailure` exige Claude Code 2.1.295: en versiones anteriores, si `node` no arranca, el hook del plugin deja pasar; cómo tratan el campo no está confirmado.
- Windsurf/Devin en Windows queda sin confirmar: si lanzara con PowerShell, el código 2 se perdería.
