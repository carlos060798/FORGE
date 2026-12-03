# ADR-38: Lista blanca para agentes de solo lectura y resolución de rutas reales en el guardián

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-11-29
> Spec relacionada: 2026-11-29-guardian-endurecimiento
> Autor: Claude (pendiente de aceptación por el dueño)
> Evidencia: barrido del atacante del guardián (`docs/analisis/INFORME-GENERAL-2026-11-28.md` §3.2, hallazgos N3 y N4) y pruebas ejecutadas sobre `core/evidencia/guardian-reglas.js`. **[NV]** marca lo no verificado.

## Contexto

El guardián bloquea a los agentes de solo lectura con una **lista negra** de escritores (`escribeAlgo`): cualquier verbo que no esté en la lista pasa. El atacante comprobó que pasan `npm install`, `npx`, `pip install`, `curl -o`, `git config`, `make`, `bash script.sh`, `node script.js`, `tar x`, `awk` con redirección y `sed 'w f'` (N4), y que el nombre del agente se compara exacto (`Revisor`, `forge:revisor` no activan la guarda).

Además el control de rutas es solo textual: una unión de Windows (`mklink /J`) o un enlace simbólico hacia `.claude` permite escribir en `src/enlace/settings.json` (N3).

## Decisión

1. **Lista blanca** para los agentes de `AGENTES_SOLO_LECTURA`. `permitidoParaSoloLectura` admite solo verbos de lectura y de prueba, cada uno con sus banderas vetadas, y rechaza todo lo demás, incluidas las redirecciones a archivos. `escribeAlgo` (lista negra) se conserva para los demás usos.
2. **Nombre normalizado** con `normalizarNombreAgente`: recorte, minúsculas y sin prefijo de complemento hasta el último `:`.
3. **Enlaces**: en este módulo (texto puro) se bloquea la **creación** de enlaces cuyo origen o destino es una ruta crítica, su carpeta contenedora, el proyecto entero o algo fuera de él, o no se puede determinar. La **resolución con `realpathSync.native`** antes de comparar rutas se hace en el hook (subtrabajo 1B), porque este módulo es puro y no toca el sistema de archivos.
4. Las lecturas sensibles (`.aws/credentials`, `.npmrc`, `.netrc`, claves SSH) viven en `esLecturaSensible`, **separada** de `esSecreto`, porque `esSecreto` también decide escrituras y un `.npmrc` de proyecto es editable.

## Lista blanca inicial (medida con los agentes reales)

Admitidos: `ls`, `dir`, `cat`, `type`, `head`, `tail`, `wc`, `grep`/`egrep`/`fgrep`, `rg`, `find` (sin `-delete`, `-exec`, `-execdir`, `-ok`, `-okdir`, `-fprint*`, `-fls`), `git status|log|diff|show|branch` (sin `-c`, sin `--output`, `branch` solo para listar), `get-content`, `select-string`, `get-childitem`, `npm test`, `node --test`, `pytest`, `python -m pytest`, `go test`.

Añadidos tras medir los agentes (`agents/*.md`), con su motivo:

- `echo`, `printf`, `true`, `false`, `pwd`, `cd`, `test`, `[`: los agentes los usan en `|| echo "(sin memoria previa)"` y para moverse; no escriben sin redirección.
- `sort` (sin `-o`), `uniq`, `cut`, `tr`, `tac`, `nl`, `basename`, `dirname`, `diff`, `stat`, `file`, `du`, `tree` (sin `-o`), `which`, `where`, `date`: filtros de tubería que los agentes usan tras `cat`/`grep`.
- `node --version`, `python --version`, `pip freeze|list|show`: `investigador` los usa para conocer el entorno.
- `npx jest`: `revisor` lo usa (`agents/revisor.md:85`). `npx` con otro paquete **no** se admite (descarga y ejecuta código).
- `jq`: filtro puro, sin escritura ni ejecución; sustituto del `python3 -c` que `investigador` usa para leer JSON.
- Envoltorios inocuos (`env`, `command`, `nohup`, `time`, `nice`, `xargs`) se atraviesan y se evalúa lo que ejecutan; `sudo`, `doas`, `exec`, `start`, `call` y `cmd.exe` no.

**Medición (ejecutada, 2026-11-29):** las órdenes de los bloques de código de `agents/{arquitecto,asesor-datos,critico,seguridad,investigador,revisor,disenador-api}.md` (87 líneas, con las continuaciones con barra invertida unidas y sin el cuerpo de los here-docs): **79 pasan y 8 bloquean**. Las 8 son:

- 4 que **escriben a propósito** (`arquitecto` y `critico`: `mkdir -p .sdd/memoria/compartida` y `cat >> .sdd/memoria/compartida/decisiones-clave.md << EOF`). Son una contradicción previa de esos agentes (se declaran de solo lectura y su instrucción escribe memoria); `escribeAlgo` ya bloqueaba la redirección. No se admiten: quien quiera que escriban su memoria debe decidirlo el dueño, no la lista.
- 4 de lectura que **no se admiten** (falsos positivos reales): `python3 -c "import sys,json; …"` ×2 y `python -m ruff check`, `npx eslint` de `investigador`.

**Falsos positivos declarados (no se admiten):** `python3 -c "…"` (código arbitrario), `python -m ruff|mypy`, `npx eslint|vitest|mocha` (descargan o ejecutan paquetes), `sed` y `awk` (`sed w`/`e`, `awk system()`), `cargo test`, `make test`, `cat >> archivo << EOF`. Se pueden añadir con un ADR nuevo que mida el riesgo de cada uno.

## Alternativas consideradas

- **A. Seguir con la lista negra y ampliarla:** rechazada. Cada verbo de escritura que falta (el atacante halló más de diez) es un hueco; una lista negra nunca está completa.
- **B. Lista blanca sin medir:** rechazada. Bloquearía comandos que los propios agentes del proyecto traen en sus instrucciones.
- **C. Quitar `Bash` a los agentes de solo lectura:** rechazada en este ADR (decisión de producto: los agentes necesitan leer con `cat` y `grep`; y la herramienta la fija el anfitrión).

## Consecuencias

### Positivas
- Un verbo nuevo o desconocido bloquea por defecto en vez de pasar.
- El nombre del agente deja de ser una puerta trasera por mayúsculas o prefijo.

### Negativas
- Falsos positivos (lista anterior); un agente de solo lectura que necesite `make test` o `cargo test` se bloquea hasta que el dueño amplíe la lista.
- Bloquear enlaces hacia `..` o el proyecto entero puede molestar a un uso legítimo de `ln -s ../x`.

### Neutrales
- `AGENTES_SOLO_LECTURA` conserva su formato (lo lee `tests/consistencia-cifras.test.js`).

## Riesgos que esta decisión no elimina

- `npm test`, `node --test`, `pytest` y `go test` **ejecutan código del proyecto**, que puede escribir; es la decisión del dueño y se declara como límite.
- Un enlace creado fuera del control del agente (por una prueba que ejecuta código) sigue sin verse hasta la resolución con `realpath` del hook.
- Las copias viejas de este módulo en proyectos ya instalados siguen activas hasta `fragua update`.

## Cuándo revisitar

- Si una medición con agentes nuevos muestra falsos positivos frecuentes.
- Cuando el hook (1B) incorpore `realpath`: este ADR pasa a describir también esa resolución.

## Referencias

- `.sdd/especificaciones/2026-11-29-guardian-endurecimiento/spec.md`.
- `core/evidencia/guardian-reglas.js`; `docs/analisis/INFORME-GENERAL-2026-11-28.md` §3.2.
