# Spike: sandbox-runtime (`srt`) como aislamiento sin Docker

> Fecha: 2026-12-02. Equipo: Windows 11 (10.0.26300.9974), Node 24.20.0, Docker 29.7.2 presente. Rama `tmp/fase-d`.
> Estado: **spike parcial**. Se midió lo que se puede medir sin cambiar la máquina. La ejecución real de comandos aislados **no se midió** (ver §4).
> Paquete medido: `@anthropic-ai/sandbox-runtime` 0.0.83 (publicado a 2026-11-13, Apache-2.0), instalado en una carpeta fuera del repositorio. No se añadió a ningún `package.json` del proyecto.

## 1. Fuentes

Todas leídas el 2026-12-02. Lo que no tiene fuente aquí no se afirma.

- `README.md` del propio paquete 0.0.83 (secciones «How It Works», «Platform Support», «Windows (alpha)», «Known limitations», «Security Limitations»). Es la fuente de todo lo que dice §2.
- Metadatos del registro de npm: `npm view @anthropic-ai/sandbox-runtime` (versión, `engines.node >=22.12.0`, licencia) y `npm view @microsoft/mxc-sdk` (1.1.0, `engines.node >=24.0.0`, MIT).
- `README.md` de `@microsoft/mxc-sdk` 1.1.0 (requisito: en Windows, stdio nativo exige Node 24.21.0 o más dentro de la línea 24, o 26.8.0 o más).
- El repositorio es `github.com/anthropics/sandbox-runtime` según el registro. **No se pudo abrir la web de GitHub desde esta sesión** (la herramienta de lectura de páginas no estaba disponible para este agente); todo se tomó del paquete publicado.
- Código del paquete leído por sus efectos al ejecutarlo (`dist/`), no auditado línea a línea.

## 2. Qué es y qué garantiza (según su documentación)

`srt` aplica restricciones de sistema de ficheros y de red **a nivel del sistema operativo, sin contenedor**: `sandbox-exec` en macOS, `bubblewrap` en Linux y, en Windows (alfa), una cuenta local dedicada. **No es un kernel aparte ni una máquina virtual**: el proceso aislado comparte el kernel con el equipo.

| Plataforma | Mecanismo | Estado según el paquete |
|---|---|---|
| macOS | `sandbox-exec` con perfiles Seatbelt | sin dependencias; requiere `ripgrep` |
| Linux | `bubblewrap` y filtros seccomp, espacio de red propio | requiere `bubblewrap`, `socat`, `ripgrep`; en Ubuntu 24.04+ hay que desactivar `apparmor_restrict_unprivileged_userns` |
| Windows | usuario local `srt-sandbox`, token con escritura restringida, ACL de NTFS, filtros WFP de salida por SID | **alfa** |

Garantías declaradas, todas con la advertencia de que dependen de una lista de permitidos bien escogida:

- **Red** (solo permitidos): sin red por defecto; todo el tráfico sale por proxies HTTP y SOCKS5 del anfitrión que aplican la lista de dominios. En Windows un filtro WFP bloquea cualquier conexión del usuario `srt-sandbox` salvo al proxy en loopback (puertos 60080 a 60089 por defecto). `initialize()` comprueba el filtro en cada sesión y se niega a arrancar si una conexión directa sale.
- **Escritura** (solo permitidos): denegada salvo las rutas de `filesystem.allowWrite`. En Windows, ACL con ACE heredables y un token con escritura restringida.
- **Lectura**: permitida en todas partes salvo `denyRead`. Es lo contrario de Docker, donde el contenedor solo ve la copia de trabajo.

Límites declarados por el propio paquete que importan a Fragua:

1. **Windows exige una instalación con elevación** (`windows-install`, un aviso UAC) que cambia la máquina: crea el usuario `srt-sandbox`, el grupo `sandbox-runtime-users`, filtros WFP para todo el equipo y una clave en `HKLM\SOFTWARE\sandbox-runtime`. Después, por defecto, concede lectura de **tu carpeta de usuario** (salvo almacenes de credenciales) al usuario aislado; se evita con `--skip-profile-grant`.
2. **El filtro de red no sigue** a un hilo que suplante otro token antes de crear el socket (token anónimo, copia de su token con SID de usuario solo-denegar), ni al tráfico que lleva un servicio del sistema (SMB, WSL). Dice textualmente que protege contra comandos que se conectan directamente, no contra código escrito para burlarlo. La resolución DNS por el resolvedor del sistema tampoco se filtra.
3. **Los clientes que usan Schannel no funcionan dentro** (`curl.exe` de System32, `Invoke-WebRequest`, .NET `HttpClient`, `winget`, cargo). Sí funcionan Node, Python, Java, Go y Git for Windows con OpenSSL.
4. **Las concesiones de escritura se conservan entre sesiones** y cualquier sesión aislada puede **leer** una raíz conservada, también la de otros usuarios del mismo equipo. Hay un modo de eliminarlas (`srt-win acl forget`).
5. En equipos con varios usuarios de Windows, uno de ellos puede escribir en las carpetas conservadas si ejecuta `srt-win exec` sin el token restringido.
6. Los dominios permitidos amplios (por ejemplo `github.com`) permiten sacar datos, y puede haber evasión por domain fronting.
7. **Hay que instalarlo fuera de toda ruta de escritura permitida**: una copia dentro de `node_modules` del proyecto escribible puede ser reescrita por el comando aislado.
8. Es una **vista previa de investigación en beta**: «las API y los formatos de configuración pueden cambiar».

Requisitos de runtime: `engines.node >=22.12.0`. Fragua exige Node 20 como mínimo y la constitución prohíbe subirlo sin versión MAYOR, así que `srt` solo puede ser una dependencia **opcional y de carga perezosa**, con comprobación explícita de la versión de Node.

### Backend alternativo de Windows: MXC (experimental)

`windows.backend: 'mxc'` ejecuta cada comando en un BaseContainer de Microsoft a través de `@microsoft/mxc-sdk` (dependencia opcional del paquete). **No hay instalación, ni usuario, ni cambios de ACL.** El sistema aplica la política. Necesita una compilación de Windows con ese nivel. Límites que declara: los programas MSYS2 (Git Bash, `sh`) no arrancan; `%TEMP%` y `%LOCALAPPDATA%` son por comando y se borran; los programas pueden abrir ventanas; `network.tlsTerminate` y `allowLocalBinding` se rechazan; requiere Node 24.21 o más para el flujo estándar. Nada cae solo de un backend al otro.

## 3. Qué se midió en esta máquina

Sin instalar nada en el equipo, desde una carpeta del scratchpad.

| Comprobación | Resultado |
|---|---|
| `npm install @anthropic-ai/sandbox-runtime` fuera del repositorio | Instala; trae `vendor/srt-win/x64/srt-win.exe`, filtros seccomp y 4 dependencias (`@pondwader/socks5-server`, `commander`, `node-forge`, `zod`) |
| `node dist/cli.js echo hola` (sin instalación elevada) | **Se niega y no ejecuta**: «Sandbox user is not provisioned (user=false, cred=false)… needs a one-time install (one UAC prompt)». Sale de forma limpia, sin degradar |
| `SandboxManager.initialize()` con el backend `srt-win` | Se niega: primero «no srt-win path configured» (hay que pasar `windows.srtWin.path`, constante `VENDORED_SRT_WIN_EXE`), luego «Sandbox user is not provisioned» |
| `srt-win.exe status` | Informa: usuario `srt-sandbox` inexistente, 0 filtros WFP, `seclogon` ok, versión de instalación 3. **No se pudo leer el estado de los filtros sin elevación** («BFE filter enumeration is admin-only») |
| `initialize()` con el backend `mxc` sin `@microsoft/mxc-sdk` | Se niega con `backend_unsupported` y dice cómo instalarlo |
| `initialize()` con `mxc` tras instalar el SDK | Arranca |
| `getPlatformSupport()` y `probe()` del SDK de MXC | Esta compilación lo soporta: `isSupported: true`, nivel `base-container`, `baseContainerSupportsDenyPaths: true`, sin avisos para una petición con red denegada y rutas de solo lectura |
| Ejecutar un comando con `spawnSandboxed` bajo `mxc` | **Se niega**: «native stdio on Windows requires Node.js 24.21.0 or newer within Node.js 24… current version is 24.20.0». La versión de Node de esta máquina no alcanza |
| `checkDependencies()` | **Incoherencia en 0.0.83**: con `backend: 'mxc'` sigue exigiendo el usuario `srt-sandbox` (informa de error) aunque `initialize()` con `mxc` sí arranca. Una comprobación previa basada solo en `checkDependencies()` daría un falso «no disponible» |

Lo que se vio de las propiedades de fallo: **ninguna de las dos rutas ejecutó nada sin aislamiento verificado.** Falta una condición y el paquete se detiene con un mensaje accionable. Es la propiedad que Fragua exige («no degradar en silencio», salida 4).

## 4. Qué NO se midió, y por qué

- **Ejecución real bajo `srt-win`**: exige `windows-install`, con elevación y cambios en todo el equipo (usuario local, grupo, filtros WFP, registro) y concesión de lectura de la carpeta de usuario. Es una decisión del dueño sobre su máquina; un agente no la toma. Sin ella no se comprobó que la red quede bloqueada, que la escritura quede acotada ni que la lectura fuera de `allowWrite` sea posible (la documentación dice que sí lo es).
- **Ejecución real bajo `mxc`**: el Node de esta máquina (24.20.0) no alcanza el mínimo (24.21.0). Se descargó un Node 24.23.0 portable oficial a una carpeta aislada y se verificó su SHA-256 contra la lista oficial, pero **el sistema de permisos de la sesión denegó ejecutarlo**, y no se buscó otro camino para saltarse esa denegación. Con ese Node, la batería preparada (eco, escritura dentro y fuera de `allowWrite`, lectura de un archivo ajeno, `fetch` de Node a `example.com`, `curl.exe`, variable de entorno con una clave) queda sin correr. La carpeta con el script `medir.mjs` está en el scratchpad de la sesión; sirve tal cual.
- **Linux y macOS**: no hay máquina. Todo lo que dice §2 sobre ellos es lo que afirma el paquete.
- **Límites de recursos** (CPU, memoria, número de procesos): la documentación no los ofrece como garantía; el objeto de trabajo de Windows se menciona sin cifras. Docker aporta `--cpus`, `--memory` y `--pids-limit` hoy.

## 5. Veredicto de viabilidad

**Viable como mecanismo opcional y declarado, con dos reservas mayores. No viable como sustituto del nivel que Fragua llama «aislado».**

A favor:

- Cumple lo esencial de «no degradar en silencio»: sin instalación o sin las condiciones, no ejecuta y lo dice.
- Existe una ruta sin Docker en las tres plataformas, y en Windows una segunda (MXC) sin instalación elevada, que el sondeo da por soportada aquí.
- Es de Anthropic, licencia Apache-2.0, y encaja con la idea de Fragua de que el aislamiento sea un refuerzo y no un requisito.

En contra, y por eso no se implementa en esta fase:

1. **No cumple el principio V de la constitución tal cual está escrito.** Pide «entorno aislado, sin red y con límites de recursos». `srt` aísla el sistema de ficheros y la red por política del sistema operativo, **lee todo el equipo salvo lo denegado**, comparte kernel y no ofrece límites de recursos. Es un aislamiento más débil que un contenedor. Llamarlo «aislado» o darle G2 sería exactamente lo que el principio V prohíbe (presentar como aislamiento algo que no lo es). Necesita una decisión del dueño sobre un nivel intermedio con nombre propio (`aislado-so`), nunca G2.
2. **Es alfa en Windows, la plataforma de este proyecto** (ADR-43), y beta en general: «las API y los formatos de configuración pueden cambiar». La versión 0.0.83 ya muestra una incoherencia (`checkDependencies` frente a `initialize` con `mxc`).
3. **La instalación en Windows modifica todo el equipo y concede lectura de la carpeta de usuario** a un usuario aislado. Fragua no puede hacerla ni pedirla en silencio.
4. **Los requisitos de Node no coinciden** (22.12 para `srt`, 24.21 para el flujo de `mxc` en Windows, frente a 20 de Fragua). Por eso solo cabe como opcional con comprobación explícita.
5. **Sin medir la ejecución real** no se puede afirmar que bloquee lo que dice bloquear en esta máquina.

## 6. Recomendación

Cerrar el spike como **«viable bajo condiciones, sin implementar»** y que el dueño decida las tres preguntas de la spec `2026-12-02-aislamiento-sin-docker` §4. Si las acepta, el orden de trabajo es: (1) correr la batería pendiente con un Node 24.21+ y, si el dueño lo autoriza, con `windows-install`; (2) ADR-47 pasa a aceptada; (3) implementar el runner tras la interfaz actual. El diseño está en la spec; no hay código en esta rama.
