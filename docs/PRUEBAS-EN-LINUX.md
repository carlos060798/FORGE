# Probar Fragua en Linux desde Windows

> **Linux es experimental en esta versión** (ADR-43, propuesta): la plataforma admitida es Windows. Esta guía sirve para ver qué falla en Linux y corregirlo, no para prometer que funciona. macOS está sin probar.

Esta guía explica cómo ejecutar la suite de Fragua en Linux sin salir de Windows 11. Hay tres vías: la CI de GitHub (A), un contenedor con Docker Desktop (B) y WSL2 con Ubuntu (C).

## Por qué importa Linux

- Los contenedores del ciclo verificado son Linux. El aislamiento (`core/sandbox/`) corre en una imagen Linux incluso cuando el anfitrión es Windows.
- La CI de GitHub corre en `ubuntu-latest`. Lo que solo se ha probado en Windows puede fallar allí.
- Diferencias que solo aparecen en Linux:
  - **Rutas y mayúsculas:** `Tests/a.js` y `tests/a.js` son archivos distintos; en Windows no.
  - **Permisos:** bits de ejecución, `chmod`, usuarios y propietarios de archivos.
  - **Finales de línea:** un `\r\n` roto en un script de shell.
  - **Separadores de ruta:** `\` frente a `/`.

## Qué se ha ejecutado en Linux y qué no (2026-12-31)

**La suite completa de la 5.0.0-beta.4 pasa en la integración continua**, en Ubuntu con Node 20 y 22, y también sus pruebas con Docker real ([cifras](ESTADO-ACTUAL.md#cifras)). De la beta.3 no consta. En un contenedor lanzado desde Windows, de la beta.4 solo constan archivos sueltos de pruebas, en un contenedor `node:22` el 2026-12-30: los de `comprobar --sin-aislar`, comprobar al terminar, `defecto` y `vigente` (en el `verificacion.md` de sus especificaciones). En macOS (sin probar por personas), solo la suite automática. En particular, la prueba de compatibilidad con la beta publicada (E1-14, `tests/compat-beta.test.js`) solo consta ejecutada en Windows. La pasada de la sección siguiente es anterior.

Para repetirlo:

- `npm run probar:linux`: necesita Docker Desktop en marcha y prueba el último commit, no los cambios sin guardar.
- La integración continua: `.github/workflows/ci.yml` tiene un trabajo que ejecuta la suite completa en `ubuntu-latest` (Node 20 y 22), además de otros en Ubuntu con Docker real. Necesita subir la rama (`push`), y eso lo decide la persona dueña. La última pasada es del 2026-12-31.

## Última pasada medida en Linux (2026-12-05)

Contenedor en Docker Desktop sobre Windows 11 (imágenes `node:22` y `node:20`, Debian), `CI=true`, sin Docker dentro, con la suite completa (`npm ci && npm test`) sobre copias de commits. **No es la integración continua de GitHub**, que pasa sobre la beta.4 desde el 2026-12-31.

| Pasada | Commit y usuario | Pruebas | Pasan | Fallan | Saltadas | Por hacer |
|---|---|---|---|---|---|---|
| Línea base, Node 22 | `8187d1a`, administrador (así corría el guion) | 7568 | 7529 | 3 | 30 | 6 |
| Línea base, Node 20.20.2 | `8187d1a`, usuario sin privilegios | 7568 | 7524 | 3 | 35 | 6 |
| Tras corregir, Node 22 | `4b8d66c`, usuario sin privilegios (guion corregido) | 7572 | 7535 | 2 | 29 | 6 |
| Con la documentación, Node 20.20.2 | `0a0c48e`, usuario sin privilegios | 7572 | 7530 | 1 | 35 | 6 |

- **Los 3 fallos de la línea base fallaban igual en Windows**: dos cuentas de la adaptación por herramienta y un mensaje de error que había cambiado. Eran pruebas sin poner al día; corregidas.
- **Los 2 fallos de la tercera pasada** eran la fila del índice que aún faltaba a la especificación de este cambio.
- **El fallo de la cuarta** era una frase de esta misma página que afirmaba algo del sistema de destino sin matizarlo (`tests/alcance-plataforma.test.js`). Corregida la frase, ese archivo se repitió suelto en el contenedor; no se repitió la suite entera.
- **No apareció ningún fallo propio de Linux.** Los dos abiertos de la pasada anterior (barras invertidas en la barrera y el candado huérfano bajo carga) no se repitieron; el segundo dependía de la carga y su ausencia no descarta una carrera.
- **Saltadas:** las que piden Docker real, una cuenta o servicio real, Windows, o un historial de git que la copia no lleva. Con Node 20 se saltan además las que piden `node:sqlite`.

También en el contenedor (`8187d1a`, Node 20): `npm run typecheck`, `npm run estilo`, las dos comprobaciones de generados y `npm run emular` terminaron con 0. El trinquete de tipado estricto dio **905 errores frente a 908 que admite la línea base**, con los mismos dos archivos mejorados que en Windows: no se vio diferencia entre sistemas, así que no hace falta otra línea base (Linux sigue siendo experimental).

### Comprobaciones a mano en el contenedor (una vez, Node 22)

| Qué | Resultado |
|---|---|
| Pruebas en el equipo que terminan bien y dejan un proceso en su grupo | Se cierra |
| Igual, con el proceso en otro grupo y su padre ya terminado | **Sigue vivo** |
| Interrupción, terminación o cuelgue enviados desde otro proceso (`SIGINT`, `SIGTERM`, `SIGHUP`) | No queda nada en marcha |
| El programa principal matado de golpe (`SIGKILL`) | **Lo lanzado sigue vivo** |
| Pruebas en el equipo con un entorno propio real de Python (`.venv`) | Lo encuentra |
| Paquete (`npm pack`) instalado en global; `init` con los modos `lean` y `startup`, `status` y `doctor` | Terminan con 0; el diagnóstico ejecuta el guardián instalado y ve que deja pasar lo benigno y bloquea lo peligroso. Avisa de lo que falta (Docker, proveedor, puerta de seguridad) |
| `npm run demostracion` sin Docker | Se detiene con código 4 antes de ejecutar código generado |
| Panel (`fragua ui`): página, su programa, el canal de eventos y dos rutas mal formadas | 200, 200, 200, 404 y 404; sigue en pie |
| Guion del veredicto de GitLab lanzado como administrador, sin Docker | Los resultados quedan a nombre del usuario 1000 y los temporales se borran; el veredicto es de infraestructura (código 4) |

**No se probó en Linux:** el ciclo con Docker real, ninguna herramienta de código real, ningún modelo, el panel en un navegador ni WSL.

### Pasadas anteriores

El 2026-12-02, con usuario sin privilegios: sobre `c43bb6d` (Node 22), 6117 pruebas y 4 fallos; sobre `ca2e6d0` (Node 20), 6172 pruebas y 4 fallos.

## Pruebas con Docker real en Windows (2026-12-05)

Windows 11, Docker Desktop (motor 29.7.2), Node del equipo, con `FORGE_TEST_DOCKER=1`, **un archivo cada vez**, sobre `4b8d66c`. Antes hubo que descargar las imágenes base de Python y Go (el ejecutor usa `--pull never`). Entre archivos no quedó ningún contenedor con la etiqueta de aislamiento.

**21 archivos, 625 pruebas: 622 pasan, 0 fallan, 3 saltadas** (dependen de permisos de Unix o de enlaces simbólicos que este equipo no deja crear). No es una pasada de la suite completa con Docker.

| Archivos | Pruebas |
|---|---|
| `sandbox-real`, `sandbox-runtime`, `sandbox-lenguajes`, `sandbox-copia-ilegible` | 67 |
| `e2e/ciclo-flow`, `corte-real`, `concurrencia`, `pruebas-por-fases` | 61 |
| `ciclo-mutacion`, `mutacion-docker-lenguajes`, `mutacion-revision` | 136 (1 saltada) |
| `proyecto-hostil`, `puesta-al-dia-revision` | 232 (2 saltadas) |
| `verificar-en-ci`, `api-http`, `mcp-e2e`, `mcp-sin-estado`, `demostracion`, `agents-md`, `probar-modelo`, `probar-en-linux-copia` | 129 |

## Vía A: la CI de GitHub

No necesita nada instalado. El flujo `.github/workflows/ci.yml` se dispara con `push` y con `pull_request` hacia `main`, `master`, `develop`, `desarrollo` o `pruebas/**`, y se puede lanzar a mano (Actions → CI → Run workflow).

1. Sube la rama a GitHub: `git push origin <rama>`.
2. Haz `git push` a `desarrollo` o a una rama `pruebas/…` (dispara la CI sin abrir nada) o abre un pull request hacia ellas o hacia `main`. Un `push` a cualquier otra rama no la dispara.
3. En la pestaña **Actions**, abre la ejecución **CI**. Los trabajos «Tests (Node …)» corren en Ubuntu.
4. Para ver un fallo, abre el trabajo en rojo, despliega el paso «Run tests» y busca la primera línea `not ok`. Si la suite falla, el registro completo queda además como artefacto (`registro-linux-node-…` o `registro-windows`).

Es la vía más fiel (es lo que cuenta de verdad), pero la más lenta: hay que subir el código.

## Vía B: contenedor con Docker Desktop

Prerrequisito: Docker Desktop **en marcha** (icono de la ballena sin animación, «Engine running»).

```powershell
node scripts/probar-en-linux.mjs --solo-comprobar     # verifica que Docker responde
node scripts/probar-en-linux.mjs                      # suite completa, Node 22
node scripts/probar-en-linux.mjs --node 20            # con Node 20
node scripts/probar-en-linux.mjs --archivo tests/sandbox.test.js
npm run probar:linux -- --archivo tests/sandbox.test.js
```

Qué hace:

1. Comprueba `docker info`. Si Docker está apagado, sale con código 2 y dice «Arranca Docker Desktop».
2. Crea una **copia del último commit** (`git archive HEAD`, con finales de línea de Unix aunque tu Git los convierta) como archivo `.tar` en un directorio temporal. No monta tu carpeta de trabajo: así el `node_modules` de Windows nunca se mezcla con el de Linux.
3. Monta ese archivo en solo lectura en un contenedor `node:<versión>`, con el usuario sin privilegios de la imagen (como en la integración continua), lo desempaqueta **dentro** (el `tar` de Windows estropeaba los nombres con eñe y el de Git Bash no entiende `C:`) y ejecuta `npm ci && npm test` (o `npm ci && node --test <archivo>`). Si no se puede desempaquetar, sale con código 70.
4. Guarda toda la salida en `registro-linux.log` (la ruta se imprime al empezar) y muestra al final los totales: pruebas, pasan, fallan, saltadas.
5. Devuelve el código de salida de la prueba.

Importante: se prueba lo **commiteado**. Si tienes cambios sin commitear, haz antes un commit local (no hace falta subirlo).

### Pruebas que necesitan Docker real

Dentro del contenedor no hay Docker, así que las pruebas que lo exigen (`FORGE_TEST_DOCKER=1`) se saltan solas. Para ejecutarlas hay que pasar la bandera explícita:

```powershell
node scripts/probar-en-linux.mjs --con-docker-real --archivo tests/sandbox-real.test.js
```

Con esa bandera las pruebas corren como administrador del contenedor, que es quien alcanza el motor.

**Riesgo:** esa bandera monta `/var/run/docker.sock` en el contenedor. Quien controle el contenedor controla el Docker de tu equipo (puede crear contenedores con acceso a tus archivos, o borrarlos). Úsala solo con código del repositorio en el que confíes y nunca por defecto. Además, las rutas que el Docker interno monta se resuelven en el anfitrión, no en el contenedor, así que algunas pruebas pueden fallar por eso y no por un fallo del motor.

## Vía C: WSL2 con Ubuntu

Prerrequisito: una distro de WSL que no sea `docker-desktop*`. Docker Desktop crea distros internas con ese nombre; no sirven.

1. En PowerShell: `wsl -l -q`. Si solo ves `docker-desktop`, instala Ubuntu: `wsl --install -d Ubuntu`.
2. Reinicia si lo pide, abre «Ubuntu» desde el menú Inicio y crea tu usuario de Linux.
3. Dentro de Ubuntu instala Node 22 (la suite exige Node 20 o superior; una de las opciones habituales es `nvm`):
   `curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash`, abre otra terminal de Ubuntu y `nvm install 22`. Comprueba con `node -v`.
4. Desde Windows: `node scripts/probar-en-linux.mjs --via wsl` (o `--solo-comprobar` primero).

El script copia el último commit a `~/fragua-prueba` dentro de la distro (siempre en el sistema de archivos de Linux, que es el que interesa probar y además es más rápido que `/mnt/c`) y ejecuta allí `npm ci && npm test`. `--node` no se aplica en esta vía: usa el Node que tenga la distro.

## Cómo leer los fallos

- Mira el resumen final y abre `registro-linux.log`. Busca la primera línea `not ok` o `✖`: las siguientes suelen ser consecuencia.
- Repite solo ese archivo: `node scripts/probar-en-linux.mjs --archivo tests/<módulo>.test.js`.
- Compara con Windows: `node --test tests/<módulo>.test.js`. Si pasa en Windows y falla en Linux, sospecha de mayúsculas en rutas, permisos, `\r\n` o separadores `\`.
- Si falla en las dos, es un fallo normal del motor.
- Si falla algo que parece del entorno (red, tiempo, carga), pásalo por el procedimiento de cuarentena de `AGENTS.md`; no subas tiempos límite a ciegas.
- Códigos del script: `0` pasó; el código de la prueba si falló; `2` falta un prerrequisito (Docker apagado, sin distro); `64` opciones inválidas; `70` error propio del script (por ejemplo, `git archive` falló).

## Qué NO prueba

- **macOS:** otro sistema, otras diferencias (sistema de archivos que no distingue mayúsculas por defecto, otro `sed`/`tar`). La CI tiene un trabajo `test-macos` que **no bloquea** y pasa sobre la beta.4 (2026-12-31); macOS sigue sin probar por personas.
- **Herramientas reales:** las pruebas usan el proveedor de pruebas y dobles; no llaman a modelos de pago ni a las herramientas instaladas de verdad.
- **Cambios sin commitear:** se prueba `HEAD`, no el árbol de trabajo.
- **Docker real dentro del contenedor**, salvo con `--con-docker-real`.
- **Windows nativo:** para eso es `npm test` en tu máquina y el trabajo «Tests (Windows)» de la CI.
