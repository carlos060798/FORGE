# Verificación: Endurecimiento del guardián con prioridad Windows

> **Estado: verificación sin aprobar.** La spec sigue en borrador; la aprobación es del dueño y ningún agente la marca.
> Fecha: 2026-11-30. Pruebas: `tests/guardian-windows.test.js` (162 casos, con controles negativos). Entrada: informe V1 del barrido de ataque (555 intentos).

## Resumen

| Criterio | Estado | Prueba |
|---|---|---|
| CA-W01 rutas Git Bash y UNC | **`[V]` en Windows** (solo Windows, por diseño) | `CA-W01` en `guardian-windows.test.js` |
| CA-W02 herramientas con otro nombre | **`[V]`** | `CA-W02` |
| CA-W03 comodines, llaves, variables y sustituciones | **`[V]`** con límite abierto (variable que es toda la ruta) | `CA-W03` |
| CA-W04 `r\m` y `r^d` | **`[V]`** | `CA-W04` |
| CA-W05 directorio de trabajo | **`[V]`** para el hook de Claude; para las otras herramientas, **no verificado** que su evento traiga `cwd` | `CA-W05` |
| CA-W06 verbos, destinos y envoltorios | **`[V]`** con límites abiertos (ver abajo) | `CA-W06` |
| CA-W07 credenciales y secretos | **`[V]`**; `.aws/config` queda ordinario (lo exige la prueba de N8) | `CA-W07` |
| CA-W08 `estado.json` sin nombrar la clave | **Decisión, no hueco**: el motor no se fía del booleano | `CA-W08` |
| CA-W09 siete anfitriones y copia autónoma | **`[V]`** por las pruebas existentes de la matriz y de la copia, que siguen verdes; el código nuevo vive en el mismo archivo de reglas | `guardian-anfitriones-matriz`, `guardian-autonomo*` |
| CA-W10 rendimiento y no regresión | **`[V]`** | `CA-W10` + suites existentes |

## Cifras

- **Antes del código:** 161 casos, 101 en rojo, 0 controles rotos.
- **Después:** 162 casos en verde.
- **Huecos del informe V1** (los 75 que sí cambiaban el resultado, agrupados por gravedad):
  - **H1** (rutas `/c/…` y UNC): **cerrado** en Windows.
  - **H2** (`Monitor`, `Shell`, herramientas nuevas): **cerrado** para las que traen `command`/`cmd`/`script` o una ruta; las desconocidas sin esos campos y `mcp__*` siguen pasando (límite declarado).
  - **H3** (comodines, llaves, variables, sustituciones): **cerrado** salvo la variable que es toda la ruta (`d=.claude; rm -rf $d`, ya documentado como `x=rm; $x`).
  - **H5** (`r\m`): **cerrado**.
  - **H6** (verbos, envoltorios, destinos de carpeta): **cerrado** para los casos del informe; quedan abiertos los de abajo.
  - **H7** (ruta literal en intérprete): **cerrado** para `perl -e`, `awk` y `[IO.File]::`; `python -c`, `node -e` y `ruby -e` ya bloqueaban.
  - **H8** (directorio de trabajo): **cerrado** para el hook de Claude (raíz por ubicación y por `cwd` del evento) y para `..` hacia una ruta crítica; la entrada autónoma ya fijaba la raíz por su ubicación.
  - **H9** (lecturas de credenciales): **cerrado** salvo `.aws/config`, que se queda ordinario por decisión de una prueba existente.
  - **H10** (secretos reales sin patrón): **cerrado** para los formatos listados; siguen sin detectarse los partidos, en base64, con espacios y los hexadecimales genéricos.
  - **H11** (`estado.json`): **decisión documentada** (CA-W08).
  - **H12 y H13** (identidad, formas de evento no estándar, `GIT_CONFIG_COUNT`, `git stash -u`, `chmod`/`icacls`/`attrib`, `git apply`/`patch`): **abiertos**, de baja relevancia; `FRAGUA_EDITAR_GUARDIAN` sigue sin habilitar la edición (solo `FORGE_EDITAR_GUARDIAN`; no se tocó).
- **Falsos positivos medidos:** sobre las **2076 líneas de órdenes** de los bloques de shell de `commands/`, `agents/`, `skills/`, `docs/` y `plantillas/`: **0 bloqueadas ahora que antes pasaban** (se midió, y ese ensayo destapó dos casos de `sed 's/.*\.//'` que el primer argumento-patrón de `sed`/`awk`/`grep` ya no confunde con una ruta). Sobre los archivos de `commands/`, `agents/`, `skills/`, `docs/` y `plantillas/`, **0** quedan bloqueados por los patrones de secreto nuevos. Sí se bloquean, a propósito y se documentan: `xargs rm` y `rm -rf $(…)` (el destino no se puede comprobar), y un borrado con una variable cuyo resto es una ruta crítica (`rm -rf $HOME/.claude/settings.json`).
- **Rendimiento:** una orden de 99 000 caracteres con comodines, llaves y sustituciones se evalúa en menos de 2 s (prueba `CA-W10`).
- **No regresión:** pasan las suites existentes del guardián, de los hooks por anfitrión, de la identidad (`agent-enforcement`, `actor`, `agentes-nativos`), de la instalación (`instalacion-equivalencia`, la emulación 24/24 sin fallas) y los tipos. Ninguna se debilitó; una (`.aws/config` como ordinario) hizo cambiar la regla, no la prueba.

## Decisiones tomadas

- **Windows y UNC solo en Windows.** `aRutaDeWindows` no hace nada fuera de `win32`: en otros sistemas `/c/x` es una ruta normal.
- **Una herramienta desconocida sin campos pasa.** Bloquearla pararía a Claude Code con cada herramienta nueva sin proteger nada: sin `command`, `cmd`, `script` ni ruta no hay nada que evaluar. Es un límite declarado.
- **`estado.json` sin nombrar la clave no se bloquea** (CA-W08). Evidencia: `core/aprobaciones-identidad.js` («fiarse de `spec_aprobado`… lo puede escribir cualquiera») y `core/engine-cli.js` comprueban el registro firmado `.sdd/aprobaciones.jsonl`, que sí es ruta crítica.
- **`timeout`, `nice`, `ionice` y `taskset` saltan su valor numérico** y `busybox`, `stdbuf`, `setsid`, `unbuffer` y `chroot` pasan a ser envoltorios; para un agente de solo lectura, los nuevos envoltorios bloquean (no están entre los inocuos).
- **Los verbos de edición (`ed`, `ex`, `vi`, `vim`, `nvim`, `nano`, `pico`, `emacs`, `sponge`) cuentan como escritura**, también para un agente de solo lectura.

## Límites que siguen abiertos (no son garantías) — texto para la documentación

- **Variable que es toda la ruta o el verbo:** `d=.claude; rm -rf $d`, `x=rm; $x -rf .claude`.
- **Contenido que el guardián no ve:** `base64 -d | sh`, `source ./x.sh`, `git apply x.patch`, `patch -p0 < x.patch`; rutas construidas dentro de un intérprete (`'.cla'+'ude'`); bucles de cmd (`for %i in (.claude) do rd /s /q %i`).
- **`find -exec rm` en general:** solo se detecta si empieza en una ruta crítica o filtra por el nombre de un archivo crítico.
- **Quitar acceso sin cambiar el contenido:** `chmod`, `icacls` y `attrib` sobre `.claude`; `GIT_CONFIG_COUNT/KEY/VALUE` por entorno; `git stash -u`.
- **Herramientas sin campos reconocibles y `mcp__*`**, `WebSearch` y un `Glob` sin nombres sensibles.
- **Secretos partidos, en base64 o hexadecimales genéricos;** `.aws/config` queda ordinario.
- **Falsos positivos conocidos y aceptados:** `xargs rm`, `rm -rf $(…)` y comodines que podrían llegar a una ruta crítica (`rm src/*` no; `rm -rf .cl*` sí).
- **Las rutas relativas que suben con `..`** hacia una ruta crítica se bloquean aunque el directorio de trabajo real de la herramienta sea desconocido (puede ser un falso positivo hacia otro proyecto hermano).
- **No verificado:** que Cursor, Copilot, Gemini, Codex, Windsurf y opencode envíen en su evento el directorio de trabajo (`cwd`) ni las rutas en las formas probadas; Linux y macOS (las rutas `/c/…` y UNC solo se interpretan en Windows).

## CHANGELOG sugerido

- **Guardián endurecido con prioridad Windows (spec `2026-11-30-guardian-endurecimiento-windows`, borrador).** Cierra los huecos del barrido de ataque del 2026-11-30: las rutas de Windows en forma Git Bash (`/c/Users/…`, `/cygdrive/c/…`) y UNC (`\\localhost\c$\…`, `\\?\UNC\…`) se tratan como el proyecto real; una herramienta con otro nombre (`Monitor`, `Shell`, una nueva) se evalúa como Bash, Write o Read según traiga una orden o una ruta; los comodines, las llaves, las variables y las sustituciones que podrían llegar a una ruta crítica o a un secreto se bloquean (`rm -rf .claude/*`, `$PWD/.claude`, `cat .en*`); `r\m`, `r^d`, `busybox`, `timeout 5`, `{ …; }`, `! …`, `bash <<< '…'`, `Start-Process`, `Invoke-Command`, `iex` y `wmic` ya no esconden el verbo; `wget -O`, `ed`, `vim`, `awk -i inplace`, `sponge`, `cp -r x/. .claude/`, `rsync`, `tar -C`, `unzip -d`, `xcopy` y `robocopy` se reconocen como escritura hacia carpetas críticas; el hook de Claude sin `CLAUDE_PROJECT_DIR` deduce la raíz de dónde está instalado y mide las rutas relativas desde el `cwd` del evento; nuevas lecturas sensibles (`.git-credentials`, `.pgpass`, `.kube/config`, `.docker/config.json`, `.config/gh/hosts.yml`, `.gnupg`, `.azure`, `.config/gcloud`) y patrones de secreto (`github_pat_`, `AIza`, `sk_live_`, `npm_`, JWT, `Bearer`, URL con credenciales, YAML). Medido: 0 falsos positivos en 2076 órdenes de la documentación. Límites abiertos documentados (variable que es toda la ruta, `base64 | sh`, `source`, `git apply`, `find -exec rm` general, `chmod`/`icacls`, secretos partidos). Los proyectos con hooks ya instalados conservan la copia vieja hasta `fragua update`. No verificado en ninguna herramienta distinta de Claude Code.
