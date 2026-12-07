# ADR-67: El guardián que instala Fragua en Claude Code se registra sin intérprete de órdenes y el registro anterior se migra

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-04-instalacion-que-bloquea-de-verdad
> Relacionada con: spec 2026-11-27-guardian-cierre-c07 (el guardián falla cerrado); `hooks/hooks.json` (registro del complemento)
> Autor: Claude, ejecutando la fase F2 del plan de beta pública (falta la aceptación formal del dueño)

## Contexto

Claude Code trata el código de salida 2 de un gancho como «bloquear» y cualquier otro distinto de 0 como un error que **no** bloquea. `fragua init` registraba el guardián con una orden de intérprete que convertía los fallos en 2 con `||` y `$?`. Esa sintaxis solo la entiende un intérprete de tipo Unix. En Windows, según la documentación, la forma con intérprete usa Git Bash y, si no está instalado, PowerShell. Medido en un Windows 11 el 2026-12-05, con un evento que debe bloquearse entregado como texto: con Git Bash la orden anterior termina con 2; con Windows PowerShell 5.1 termina con 1 por un error de sintaxis en `||`, sin llegar a ejecutar el guardián, y según los códigos de salida de la herramienta ese 1 no bloquea.

## Documentación consultada (2026-12-04)

- <https://code.claude.com/docs/en/hooks>. Con `args`, `command` es un programa que se busca en el `PATH` y se lanza sin intérprete; `${CLAUDE_PROJECT_DIR}` se sustituye en `command` y en cada elemento de `args`, y además llega como variable de entorno. Sin `args`, la orden va a un intérprete (`sh`; en Windows, Git Bash o, si falta, PowerShell). Con `args`, `shell` no se usa. En Windows `command` tiene que ser un ejecutable de verdad (`node.exe` lo es). `onFailure: "block"` no tiene efecto en los eventos `Stop`, `SubagentStop`, `TaskCompleted` y `TeammateIdle` ni en ganchos asíncronos.
- <https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md> (última versión vista: 2.1.337). `args` se añade en **2.1.139**. `onFailure: "block"` para ganchos de orden se añade en **2.1.295**: «a hook that can't start, times out, or exits with an unexpected code blocks the action instead of letting it through».
- <https://code.claude.com/docs/en/plugins/manifest-reference.md>. El manifiesto va en `.claude-plugin/plugin.json` y el resto de archivos del complemento, en la raíz y no dentro de `.claude-plugin/`.

La documentación no dice qué hace una versión que no conoce `args` u `onFailure`.

## Decisión

1. El registro de `PreToolUse` es `command: "node"`, `args: ["-e", <cargador>, "${CLAUDE_PROJECT_DIR}/.claude/hooks/pre-tool-guard.js"]`, `timeout: 30` y `onFailure: "block"`: los mismos campos que `hooks/hooks.json`. En la carpeta personal el destino es `~/.claude/hooks/pre-tool-guard.js`.
2. El **cargador** es un programa corto que importa el guardián y termina con 2 él mismo si el archivo falta, está dañado, no encuentra sus módulos o lanza una excepción sin capturar. También expande `~/`, porque sin intérprete nadie lo hace. Así el bloqueo ante un guardián roto no depende de `onFailure`.
3. `fragua init` y `fragua update` pasan a la forma actual **solo** las órdenes que coinciden exactamente con una de las que escribió Fragua. Antes guardan una copia (`settings.json.copia-previa`, sin pisar copias anteriores); si no pueden guardarla, no cambian nada y lo dicen. Un enlace simbólico no se reescribe. Las órdenes de la persona, sus permisos y el resto de claves quedan igual.
4. `fragua doctor` distingue el registro actual, el anterior, el relativo y cualquier otro. Solo ejecuta el actual (con un evento benigno y otro peligroso). Pregunta la versión con `claude --version` cuando encuentra la orden en una carpeta absoluta del `PATH` que no está dentro del proyecto, y dice qué versión hace falta.
5. `.claude-plugin/.claude/settings.json` sigue en el paquete: es la plantilla que copia `fragua init`. Por la referencia del manifiesto, el complemento no lee componentes de esa carpeta (no comprobado en una sesión).

## Qué protege según la versión de Claude Code

| Versión | Guardián ausente, dañado o que revienta | `node` no se puede lanzar o vence el límite de tiempo |
|---|---|---|
| 2.1.295 o posterior | bloquea (cargador) | bloquea (`onFailure`) |
| de 2.1.139 a 2.1.294 | bloquea (cargador) | **no bloquea** |
| anterior a 2.1.139 | **no verificado**: `args` no existe; se deduce que `node` no recibe el programa y la acción sigue | **no bloquea** |

Son lecturas de la documentación y pruebas que imitan la forma sin intérprete. Nada de la tabla se ha comprobado en una sesión de Claude Code.

## Alternativas consideradas

- **Mantener la orden de intérprete.** Con Git Bash cubre también la falta de `node`, pero depende de qué intérprete haya.
- **Una orden de intérprete escrita para los dos.** No hay una forma común: Windows PowerShell 5.1 no admite `||` y no conserva el código de salida del programa si no se pide expresamente (medido: `powershell -Command` con un programa que sale con 2 termina con 1).
- **`shell: "powershell"`.** Ata un archivo que se comparte por git a un sistema.
- **Registrar la ruta del guardián sin cargador, como el complemento.** Más simple, pero en versiones sin `onFailure` un guardián ausente o dañado dejaría pasar la acción.
- **Registrar las dos formas a la vez.** El guardián correría dos veces, anotaría dos veces cada bloqueo y seguiría habiendo una orden dependiente del intérprete.

## Consecuencias

- El registro es el mismo en Windows, macOS y Linux y no depende de Git Bash.
- Quien use Claude Code entre 2.1.139 y 2.1.294 pierde un caso que la orden anterior cubría con un intérprete de tipo Unix: la falta de `node`. `fragua doctor` lo cuenta como problema cuando puede saber la versión.
- Quien use una versión anterior a 2.1.139 queda sin esta protección. Lo mismo vale para quien desarrolle este repositorio, cuyo `.claude/settings.json` cambia igual.
- Quien tenga una instalación anterior sigue con la orden vieja hasta que ejecute `fragua update`; `fragua doctor` se lo dice.
- El registro es más largo de leer que una ruta.

## Cuándo revisitar

- Si la sesión real en Windows que falta (la hace el dueño) muestra que no bloquea.
- Si se fija una versión mínima de Claude Code: a partir de 2.1.295 el cargador podría sustituirse por la ruta directa.
- Si la documentación cambia el significado de `args`, `onFailure` o los códigos de salida.
