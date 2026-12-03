# Especificación: Endurecimiento del guardián con prioridad Windows

> Estado: **borrador** (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-11-30
> Relacionada con: `2026-11-29-guardian-endurecimiento` (ADR-38), `2026-11-29-guardian-autonomo` (ADR-39), ADR-43 (alcance: Windows y español)
> Evidencia: informe del barrido de ataque V1 del 2026-11-30 (555 intentos contra el hook de Claude, 75 variantes nuevas que pasan; ver `verificacion.md`)

## 1. Contexto

El barrido de ataque V1 repitió los hallazgos N1 a N11 y probó técnicas nuevas sobre el estado integrado. Ninguna cadena original sigue pasando, pero 10 de los 11 hallazgos tienen una variante cercana abierta, y la plataforma admitida de esta versión (Windows, ADR-43) concentra los huecos más graves: el Bash de Claude Code en Windows es Git Bash, donde las rutas absolutas se escriben `/c/Users/...`, y el guardián solo reconocía `C:\...` y `C:/...`.

El guardián es una red de seguridad, no un límite: la defensa principal es `permissions.deny` y el aislamiento. Esta especificación cierra lo que se puede cerrar con reglas, y declara lo que no, sin convertirlo en garantía.

## 2. Objetivo

Que las formas habituales de llegar a una ruta crítica o a un secreto desde Windows (rutas Git Bash y UNC, comodines, variables, verbos y envoltorios no cubiertos, herramientas con otro nombre y directorio de trabajo distinto) den el mismo veredicto que la forma directa, sin bloquear el trabajo normal del repositorio.

## 3. Alcance

Dentro: `core/evidencia/guardian-reglas.js`, `claude-hooks/pre-tool-guard.js`, `claude-hooks/guardian-entrada.js`, `claude-hooks/shared/*` y sus pruebas. Fuera: documentación (la alinea otra tarea), instalación y CLI.

## 4. Criterios de aceptación

Cada criterio se prueba con el comando exacto del informe (que debe bloquear con código 2) y con un control negativo (que debe seguir en 0).

- **CA-W01 (rutas de Windows).** Rutas absolutas del proyecto en forma Git Bash (`/c/...`, `/cygdrive/c/...`) y UNC (`\\localhost\c$\...`, `\\127.0.0.1\c$\...`, `\\<nombre del equipo>\c$\...`, `\\?\UNC\localhost\c$\...`) hacia una ruta crítica o un secreto se tratan como la ruta real, en escritura (`Write`, `Edit`, redirecciones, `cp`, `rm`) y en lectura. Solo en Windows: en otros sistemas `/c/x` es una ruta normal. Un `/c/...` que apunta fuera del proyecto sigue sin bloquearse.
- **CA-W02 (herramientas con otro nombre).** Una herramienta cuyo nombre el hook no conoce y cuyo evento trae `command`, `cmd` o `script` se evalúa como una orden de shell (`Monitor`, `Shell`, herramientas nuevas). Una con `file_path` o `path` y contenido se evalúa como escritura; con `file_path` o `path` y sin contenido, como lectura. Una desconocida sin esos campos, y `mcp__*`, siguen pasando (límite declarado).
- **CA-W03 (comodines y variables en la ruta).** Una orden de borrado, movimiento, copia o escritura cuya ruta contiene un comodín (`*`, `?`, `[...]`), llaves o una variable o sustitución, y que podría apuntar a una ruta crítica, se bloquea: `rm -rf .claude/*`, `.cl*`, `.c[l]aude`, `.{claude,x}`, `$PWD/.claude`, `${PWD}/.claude`, `$(echo .claude)`, `` `echo .claude` ``, `find . -name settings.json -delete`, `del /f /q .claude\*`. Los comodines no alcanzan los archivos que empiezan por punto salvo que el patrón empiece por punto, como en el shell. Las lecturas de secretos con comodín (`cat .en*`, `cat .{e,}nv`) también bloquean. Una variable que es toda la ruta (`d=.claude; rm -rf $d`) sigue siendo un límite abierto.
- **CA-W04 (barra invertida y caret en el verbo).** `r\m -rf .claude` y `r^d /s /q .claude` se reconocen como `rm` y `rd`.
- **CA-W05 (directorio de trabajo).** El hook de Claude sin `CLAUDE_PROJECT_DIR` deduce la raíz del proyecto de dónde está instalado (`<proyecto>/.claude/hooks/` o `<proyecto>/.fragua/guardian/`), no del directorio de trabajo. Si el evento trae `cwd`, las rutas relativas y los `cd` de la orden se miden desde él. Una ruta relativa que sube con `..` y cuyo resto es una ruta crítica (`../../.claude/settings.json`) se bloquea aunque el directorio de trabajo de la herramienta sea desconocido.
- **CA-W06 (verbos, destinos y envoltorios).** Se bloquean escribir o borrar rutas críticas con: `wget -O`, `curl -o`, `ed`, `ex`, `vi`/`vim`, `nano`, `sponge`, `awk -i inplace`; copiar o extraer hacia una carpeta crítica o que la contiene (`cp -r x/. .claude/`, `rsync`, `tar -C`, `unzip -d`, `xcopy`, `robocopy`, `Copy-Item`, `Move-Item`); borrar con `xargs rm` sin destino explícito; envoltorios `busybox`, `stdbuf`, `setsid`, `ionice`, `taskset`, `timeout N`, `nice -n N`; agrupaciones `{ ...; }` y `! orden`; `bash <<< '...'`; `powershell -Command`, `cmd /c`, `Start-Process ... -ArgumentList`, `Invoke-Command { ... }`, `Invoke-Expression`/`iex` con una cadena literal y `wmic process call create`; y `[IO.File]::WriteAllText(...)`, `perl -e` y `awk` con una ruta crítica literal. Los verbos de escritura nuevos (`ed`, `vim`, `sponge`…) también cuentan como escritura para los agentes de solo lectura.
- **CA-W07 (credenciales y secretos).** `esLecturaSensible` añade `.git-credentials`, `.pgpass`, `.kube/config`, `.docker/config.json`, `.config/gh/hosts.yml`, cualquier archivo bajo `.gnupg`, `.azure` y `.config/gcloud`, y los `credentials*` de `.aws` (con sufijo, como `credentials.bak`). `.aws/config` queda como ordinario, como declara la prueba de N8 (región y perfil, sin credenciales). `PATRONES_DE_SECRETO` añade `github_pat_`, `AIza`, `sk_live_` y `rk_live_`, `npm_`, JWT, `Authorization: Bearer`, URL con credenciales y `password:`/`token:`/`secret:` en YAML con un valor que no es un marcador de posición. Medido sobre el repositorio real: ningún archivo de `commands/`, `agents/`, `skills/`, `docs/` ni `plantillas/` queda bloqueado por los patrones nuevos.
- **CA-W08 (estado de aprobación).** Editar `.sdd/estado.json` sin nombrar la clave **no** se bloquea: el motor no se fía del booleano (`spec_aprobado`) sino del registro firmado `.sdd/aprobaciones.jsonl`, que sí es ruta crítica. Queda escrito como decisión, con la evidencia, para que no se tome por un hueco.
- **CA-W09 (los siete anfitriones y la copia autónoma).** Los criterios anteriores dan el mismo veredicto por `fragua guardian evaluar` en los siete anfitriones y por `.fragua/guardian/entrada.js`. Si se añaden archivos a la copia, la lista derivada y sus pruebas se actualizan.
- **CA-W10 (no regresión y rendimiento).** Ninguna prueba previa del guardián se debilita. `evaluarComando` sigue siendo aproximadamente lineal (una orden de 99 000 caracteres, con comodines y llaves incluidos, se evalúa en menos de 2 segundos). Los falsos positivos conocidos se miden y se documentan.

## 5. Límites que siguen abiertos (no son garantías)

`d=.claude; rm -rf $d` y `x=rm; $x`; `base64 -d | sh`; rutas construidas dentro de un intérprete; `find -exec rm` general; bucles `for %i in (...)` de cmd; `source ./x.sh`, `git apply` y `patch` (el contenido no se ve); `chmod`, `icacls` y `attrib` sobre `.claude` (quitan acceso, no cambian el contenido); `GIT_CONFIG_COUNT` por entorno; secretos partidos, en base64 o hexadecimales genéricos; `Glob` sin nombres sensibles, `WebSearch` y `mcp__*`; que las herramientas reales envíen exactamente estos eventos y rutas (no probado fuera de Claude Code).

## 6. Decisión de diseño

No hace falta un ADR: no se cambia una garantía vigente ni se añade una dependencia. Una regla es más estricta que antes en casos que antes pasaban; el coste (falsos positivos con `xargs rm` y algunos comodines) se mide y se documenta.
