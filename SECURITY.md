# Política de seguridad

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md).

## Cómo reportar una vulnerabilidad

**No abras una incidencia pública** ni publiques el detalle en una PR, un foro o una red social.

Usa el aviso privado de seguridad de GitHub: en https://github.com/carlos060798/FORGE, pestaña «Security» → «Report a vulnerability». Es el único canal de seguridad de este proyecto. Si esa opción no aparece (se activa en la configuración del repositorio), abre una incidencia que **solo pida un canal privado, sin ningún detalle del fallo**. Escribe en español o en inglés e incluye en el aviso privado:

- La versión de Fragua (`fragua --version`), la de Node y el sistema operativo.
- Los pasos para reproducirlo, lo más pequeños posible.
- El impacto que crees que tiene y qué parte de la tabla de abajo se rompe.
- No incluyas secretos reales (claves, tokens) en el reporte.

> Decisión pendiente del dueño: no hay un correo de seguridad dedicado. Si se crea uno, se añade aquí. Mientras tanto, no se publica ninguno.

### Tiempos

El proyecto es una **beta pública experimental** y lo mantiene **una persona**. Se publica un solo plazo, el de **acuse de recibo: 14 días naturales** desde que se abre el aviso privado (el mismo criterio que pide la insignia OpenSSF Best Practices). En ese plazo se contesta en el propio aviso que se ha leído y, si se puede decidir, si se considera dentro del alcance y en qué estado queda. Si quien mantiene el proyecto no puede cumplirlo (una ausencia, por ejemplo), lo dice en ese aviso en cuanto lo sepa; si pasan los 14 días sin ninguna respuesta, puedes volver a escribir en el mismo aviso privado.

**No hay plazo de corrección ni de publicación** de la corrección, y no hay acuerdo de nivel de servicio: depende de la gravedad y de lo que cueste. Los avisos de seguridad tienen prioridad sobre el resto del trabajo.

### Divulgación coordinada

- Mantén el reporte en privado hasta que haya una corrección publicada, o hasta que quien mantiene el proyecto y tú acordéis una fecha. No se fija un plazo automático porque no se puede cumplir con garantías; si prefieres uno (por ejemplo, 90 días), propónlo en el aviso y se discute.
- Cuando se corrija, la corrección se anota en [CHANGELOG.md](CHANGELOG.md) y en [docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md) si deja un límite. Se te atribuye la autoría del hallazgo si lo deseas; dilo en el aviso.
- Si un tercero afectado debe enterarse antes (por ejemplo, el proveedor de una dependencia), se coordina por el mismo aviso.
- No hay programa de recompensas.

## Alcance

**Dentro del alcance** (un fallo aquí es una vulnerabilidad):

- El guardián (`guardian/pre-tool-guard.js`) y su registro propio, cuando un bypass permite algo que su documentación dice que bloquea. Incluye `fragua guardian evaluar` y la traducción de eventos de otras herramientas (`core/instalacion/hooks-anfitrion.js`): un evento que se evalúa como «permitir» siendo peligroso, o un caso de error que no falle cerrado, es una vulnerabilidad. Incluye una herramienta no reconocida cuya entrada traiga una orden o una ruta y no se evalúe (desde el 2026-11-11 se clasifica por su entrada), y que un agente pueda reescribir el archivo donde su herramienta registra el guardián (`.codex/hooks.json`, `.cursor/hooks.json`, etc.; protegidos desde el 2026-11-24). Fuera de alcance: que Gemini CLI y Codex fallen abierto ante un error del hook, que es comportamiento de la herramienta y está declarado en `docs/ANFITRIONES.md`.
- El aislamiento del ciclo verificado (`core/sandbox/`): escape del contenedor, red, escalada de privilegios, escritura fuera de la carpeta permitida.
- Confinamiento de rutas: escrituras de una salida de modelo fuera del directorio del proyecto, o en `.git/`, `.sdd/` o `.env*`.
- Fuga de secretos hacia registros, estados guardados, copias de trabajo o destinos de red no autorizados (por ejemplo, que un repositorio ajeno reciba la clave del usuario).
- Un repositorio ajeno que pueda subir el tope de gasto, ampliar los recursos del contenedor o fabricar un estado o una aprobación aceptados.
- La cadena de evidencia y las aprobaciones firmadas, dentro de lo que dice «Qué es y qué no es una barrera».
- El servidor MCP y la API HTTP local (`fragua api`), en especial acceso desde fuera del equipo.
- Los scripts de instalación (`instalar.sh`, `instalar.ps1`) y el empaquetado: qué archivos viajan en el paquete de npm.

**Fuera del alcance** (se agradece como mejora, no como vulnerabilidad; se puede abrir como incidencia pública normal):

- Lo que el propio documento declara como límite conocido (ver abajo): por ejemplo, que el guardián no resuelva alias o `eval`, o que el agente comparta usuario del sistema operativo con la persona.
- Ataques que ya requieren control total del equipo del usuario o de su cuenta de sistema operativo.
- Vulnerabilidades de la herramienta de código, Docker, Node.js, npm o de un proveedor de modelos en sí mismos: repórtalas a sus responsables.
- Calidad o seguridad del código que un modelo genera para tu proyecto: lo revisa tu proceso, no es una vulnerabilidad de Fragua.
- Ataques que necesitan que el usuario desactive a propósito una protección (`FRAGUA_EDITAR_GUARDIAN=1` o `FORGE_EDITAR_GUARDIAN=1`, permisos amplios).
- Denegación de servicio por consumir tu propia cuota de modelo.
- Ingeniería social o spam sobre mantenedores o contribuidores.
- Informes automáticos de un escáner sin un caso de explotación demostrable.

## Qué es y qué no es una barrera

**El aislamiento de las pruebas es opcional.** Si la especificación dice `pruebas_en: equipo` y la apruebas, o si ejecutas `fragua comprobar --sin-aislar`, el código que escribe el modelo se ejecuta en tu equipo con tus permisos: puede leer y cambiar tus archivos y usar la red. Fragua quita del entorno las variables que parecen credenciales (filtro por nombre y por URL con clave, **incompleto**) y trabaja sobre una copia, y eso **no es una barrera**. Las puertas declaradas en `.sdd/sdd.config.yaml` también corren en tu equipo. Tu aprobación cubre la configuración que lee el motor (puertas incluidas), la orden y los guiones de prueba y las tareas: si cambian, `fragua run` y `fragua resume` no ejecutan nada hasta que vuelvas a aprobar (ADR-66, en propuesta). No cubre las dependencias instaladas, la configuración del ejecutor de pruebas ni lo que hagan los programas a los que llaman esas órdenes: revísalo tras traer cambios ajenos. En Windows, un proceso que una prueba deje en segundo plano puede seguir vivo. Para una barrera, elige `pruebas_en: docker` (o fija `sandbox.requerido: true`).

| Capa | Qué hace | Qué NO garantiza |
|---|---|---|
| **Guardián** (`guardian/pre-tool-guard.js`) | Red de seguridad: intenta bloquear los comandos destructivos, las escrituras sobre secretos, la configuración protegida y su propio registro que reconoce, solo donde la herramienta ejecuta el hook | **No es un límite**. Falla cerrado solo ante un evento ilegible, módulos que no cargan o un evento sin `tool_name`. Analiza texto: alias, funciones de shell, `eval`, `x=rm; $x`, `base64 -d \| sh`, rutas construidas dentro de un intérprete y scripts ejecutados después no se resuelven; usar una clave como argumento de una orden de red (`curl -d "$CLAVE" …`) no se distingue de su uso legítimo y pasa (mostrarla, volcar el entorno hacia la red, enviar `.env` como cuerpo, leerlo con `dd` o desde el historial de git y leer `~/.ssh` o `~/.aws/credentials` por la terminal se bloquean desde el 2026-12-02: G56 a G59; un lector con sustitución, `find -exec`/`xargs` hacia un secreto o una carpeta crítica, la raíz empaquetada hacia la red, `/proc/*/environ`, `console.log(process.env)` y `git add .env`, desde la segunda auditoría: G66); empaquetar el proyecto a un archivo y enviarlo después, `grep -r`/`rg` sobre todo el proyecto, `env` o `Get-ChildItem Env:` solos y `git add .` con un secreto no ignorado pasan; una variable con un nombre que ninguna lista reconoce se muestra sin aviso; reemplazar `.sdd/estado.json` entero desde la terminal se bloquea, pero añadir al final, `sed -i`, un intérprete o la herramienta de escritura se juzgan por contenido (pasan si no nombran los campos de aprobación); `Glob` sin nombres sensibles, `WebSearch`, `Agent` y `mcp__*` no se evalúan; `CLAUDE.md` y `.mcp.json` son escribibles. Detalle en [docs/hooks.md](docs/hooks.md#límites-que-siguen-abiertos) |
| **Permisos de la herramienta** (en Claude Code, `permissions.deny` y ajustes gestionados) | Defensa principal sobre qué herramientas puede usar el agente | Depende de que el dueño los configure |
| **Sandbox Docker** del ciclo verificado | Ejecuta el código generado sin red, de solo lectura, sin capacidades, con límites | Se probó con Docker real en **Windows 11 con Docker Desktop** el 2026-11-10 (aislamiento: 11 de 11 pruebas de `tests/sandbox-real.test.js`, ver [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)). **No se ha validado en Linux ni en macOS**: los jobs `aislamiento` y `pruebas-docker` de la CI de GitHub existen, pero su último resultado conocido no era verde |
| **Cadena de evidencia y aprobaciones** | Detecta alteraciones de los registros firmados (HMAC) | La clave está en el estado de usuario, legible por el mismo usuario que ejecuta el agente: un agente comprometido con acceso al disco puede firmar. La clave es de cada equipo: una aprobación firmada en uno no se puede comprobar en otro. Ver «Límites conocidos» |

## Carpetas ajenas

Una carpeta que no escribiste tú (un repositorio descargado, un ejercicio, el proyecto de otra persona) puede traer programas y configuración de git. Desde la 5.0.0-beta.2, Fragua busca `git`, `docker`, `node` y los demás programas que usa solo en las carpetas del `PATH` que están fuera del proyecto, no deja que git descargue objetos que falten y no carga código del motor que venga con la carpeta. La 5.0.0-beta.1 no lo hacía: **actualiza**.

En la 5.0.0-beta.2, si tu `PATH` ya nombra una carpeta del repositorio ajeno, Fragua aún puede tomar un programa de ella en tres casos: un repositorio dentro de otro, un proyecto abierto por un enlace o unión, y algunas órdenes con `--cwd`. Corregido en la 5.0.0-beta.3. No añadas al `PATH` carpetas de proyectos ajenos.

**Lo que Fragua no puede cerrar.** En Windows, el lanzador `fragua.cmd` que crea npm busca Node en la carpeta actual **antes** de que Fragua arranque. Le pasa a cualquier herramienta global de npm. Con código ajeno, en Windows:

- abre la terminal en una carpeta tuya y usa `--cwd`: `fragua verificar --cwd C:\ruta\del\proyecto`;
- no lances dentro de esa carpeta `fragua doctor` ni `fragua dora registrar`, que no admiten `--cwd`;
- en ningún sistema uses `npx` dentro de la carpeta ajena: puede ejecutar el programa que ella traiga.

Tampoco se cubre un `PATH` tuyo que nombre la carpeta ajena por una ruta de red (`\\equipo\recurso`), ni la orden de pruebas del proyecto cuando eliges ejecutarla en tu equipo: esa es, a propósito, código del proyecto.

## Límites conocidos

- **Fuera de Claude Code el guardián depende de la herramienta.** En Gemini CLI y Windsurf falla abierto ante un error del hook (comportamiento de la herramienta, sin verificar dentro de una sesión): ahí es consultivo. En Codex y Antigravity: La herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar `node`, la acción pasa. (sin verificar dentro de una sesión). Cursor declara fallar cerrado, GitHub Copilot deniega ante un error (un tiempo agotado deja pasar), el plugin de opencode lanza y **Kiro, Zed y Goose no tienen guardián**. En Claude Code se registra sin intérprete de órdenes, anclado a `${CLAUDE_PROJECT_DIR}`: un guardián movido, dañado o lanzado desde otra carpeta bloquea (exit 2). Que bloquee también cuando falta `node` o vence su tiempo exige Claude Code 2.1.295 o posterior, y antes de la 2.1.139 ese registro no sirve (ADR-67, en propuesta). Depende de que el anfitrión sustituya esa variable y no está probado en una sesión real. Un proyecto instalado antes conserva su orden hasta ejecutar `fragua update` (`fragua doctor` lo señala). Detalle en [docs/hooks.md](docs/hooks.md).
- **Copias viejas del guardián:** un proyecto con hooks ya instalados conserva su `shared/guardian-reglas.js` hasta `fragua update`; mientras tanto el hook nuevo falla cerrado y pide actualizar, pero un hook viejo no recibe las reglas nuevas.
- **Copia del guardián y `node` en el `PATH`:** fuera de Claude Code, `init --con-hooks` copia el guardián a `.fragua/guardian/` (con sello) y el hook lo ejecuta con `node`, sin `fragua` en el `PATH` (una instalación anterior con `fragua guardian evaluar` sigue necesitándolo hasta `fragua update`). La orden registrada localiza esa copia subiendo desde la carpeta de la sesión y, si no la encuentra, bloquea. Si `node` no arranca, Cursor bloquea y Codex, Gemini CLI, Antigravity y Windsurf dejan pasar todo. Desde qué carpeta lanza el hook cada herramienta, el `PATH` de las de escritorio, el intérprete de Windsurf en Windows y la forma del evento **no están verificados dentro de ninguna herramienta**. El plugin de Claude Code trae sus propios hooks, sin probar en una sesión; actúan en todos los proyectos donde el plugin esté activo.
- **Una subcarpeta puede traer su propio guardián (sin corregir):** en Codex, Antigravity y Gemini CLI la orden registrada usa la copia de `.fragua/guardian/` más cercana a la carpeta de la sesión. Si una subcarpeta trae su propia copia (un clon, un submódulo, un archivo descomprimido) y la sesión trabaja desde ahí, esa copia sustituye a la del proyecto y es la que se ejecuta. En cada llamada la copia solo se compara con su propio sello, que quien la trae puede rehacer; la comparación con el paquete instalado solo la hacen `fragua guardian probar` y `fragua doctor`. Fragua no lo detecta durante la sesión. Cómo evitarlo hoy: abre la sesión en la raíz del proyecto y ejecuta `fragua doctor` desde la carpeta de trabajo. Claude Code no está afectado, porque su registro va anclado a `${CLAUDE_PROJECT_DIR}`. Detalle en [docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md) (GU-8).
- **Agentes de solo lectura:** su lista blanca solo actúa con una identidad: `CLAUDE_AGENT_NAME` (la define únicamente Claude Code), `FRAGUA_AGENTE` (la fija quien lanza la herramienta) o `--agente` en el hook autónomo. Si las identidades discrepan, rige la más restrictiva (D4, propuesta pendiente del dueño).
- **Sin Docker** el código corre en tu equipo, sin aislamiento: con `pruebas_en: equipo` en una especificación aprobada, o con `fragua comprobar --sin-aislar`, que confirma una persona con un código en su terminal (un agente solo puede si la especificación aprobada ya dice `pruebas_en: equipo`).
- **Borrado de datos:** el guardián detiene las órdenes que reconoce por su texto (`DROP TABLE`, `docker volume rm`, `prisma migrate reset`…). No ve lo que hace un programa o un archivo `.sql` que se ejecuta después (`psql -f`, `node borrar.js`).
- **`Grep` sobre una carpeta** sin un `glob` que nombre el `.env` puede leer secretos: el guardián solo bloquea un `path` o un `glob` que apunte a ellos.
- **Misma identidad de sistema operativo:** el agente y el humano comparten usuario. Sin llavero del sistema (DPAPI/Keychain) ni aprobación fuera de banda, la firma HMAC acredita integridad, no autoría humana. La aprobación no viaja entre equipos: la clave está en el estado de usuario de cada máquina, así que un registro firmado en una no se puede comprobar en otra. No es evidencia de control interno ni de segregación de funciones. La aprobación humana exige terminal interactiva (`fragua aprobar`). Un programa que el agente guarde en un archivo y ejecute corre con tu cuenta: puede registrar una aprobación sin esa terminal, o cambiar la configuración y tu estado de usuario. El guardián bloquea las formas directas, no esa (ADR-66).
- **`FRAGUA_EDITAR_GUARDIAN=1`** (o `FORGE_EDITAR_GUARDIAN=1`; si discrepan, no permite) desactiva la protección del guardián sobre sus propios archivos; solo debe fijarla el dueño al abrir su herramienta.
- **Identidad del agente:** viene de `CLAUDE_AGENT_NAME`; sin ella no actúan los guardias de agentes de solo lectura.
- **Inyección de prompt:** no se ha probado de extremo a extremo con un modelo real.
- **Aislamiento fuera de Windows:** sin validar con Docker real en Linux ni en macOS (ver tabla).
- **El aislamiento necesita Docker:** Fragua no lo trae ni lo instala. Docker Desktop, que es con lo que se probó en Windows, es un producto de un tercero y puede requerir una licencia de pago según el uso que le des: compruébalo en sus condiciones antes de usarlo en una organización.
- **No se recomienda para uso en una empresa.** Fragua no tiene un modelo de amenazas ni un mapa del flujo de datos; lo que hay es la tabla de capas de arriba y esta lista de límites. Quien la use en una organización debe hacer antes su propia evaluación.
- **Sin procedencia y sin firma.** La 5.0.0-beta.1 se publicó en npm a mano desde un equipo y no lleva procedencia verificable. Una versión solo la lleva si sale del flujo de publicación; si se publica a mano, tampoco la tendrá. Compruébalo con `npm view fragua@<versión> dist.attestations`: sin respuesta, no hay procedencia. Ningún commit del historial lleva una firma que se pueda verificar. La etiqueta `latest` de npm puede apuntar a una beta: míralo con `npm view fragua dist-tags`.

## Datos que Fragua escribe

Qué archivos escribe Fragua con datos de la persona (correo, nombre y usuario del sistema de quien aprueba), cuáles excluye `fragua init` del control de versiones, a dónde van el código y las instrucciones y cómo se borra: [aviso de datos](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra).

## Cadena de suministro

Comprobado el 2026-11-10:

- **Dependencias de ejecución:** `npm audit --omit=dev` el 2026-11-10 informó `found 0 vulnerabilities`. Es una foto de ese día contra la base de avisos de npm de ese momento y no garantiza nada hacia adelante. Dónde se audita: el flujo de publicación (`.github/workflows/publicar.yml`) ejecuta `npm audit --audit-level=moderate` antes de publicar, y `.github/workflows/revision-dependencias.yml` revisa en cada solicitud de cambio las dependencias que entran; el flujo de pruebas (`.github/workflows/ci.yml`) no ejecuta `npm audit`. Vuelve a ejecutarlo antes de confiar en ella. Instalar el paquete desde cero avisa hoy de dos vulnerabilidades moderadas: entrada PL-6 de [docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md). Las dependencias de ejecución son `acorn` y, opcional, `@anthropic-ai/sdk` (se carga solo al usar el proveedor `anthropic`); añadir otra exige un ADR. Esa foto del 2026-11-10 es anterior al retiro de una tercera dependencia que no se usaba (2026-12-02, ADR-33).
- **Dependabot** propone actualizaciones semanales de npm y de las acciones de GitHub (`.github/dependabot.yml`).
- **Acciones de GitHub:** las de `.github/workflows/*.yml` van fijadas por SHA de commit (con la etiqueta de versión como comentario), no por etiqueta móvil. `tests/endurecimiento-f3.test.js` falla si una acción queda fijada por etiqueta.
- **Imágenes del sandbox:** las bases van fijadas por digest (misma prueba).
- **Instalación en la CI:** `npm ci --ignore-scripts`.

El análisis detallado de hallazgos (`SEGURIDAD-CIBER`) es un informe interno: no viaja en la copia pública del repositorio ni en el paquete de npm (`docs/no-publicables.txt`). Versiones anteriores del repositorio público incluyeron informes internos de seguridad antes del 2026-12-04. Los límites vigentes están en esta página, en [docs/GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md) y en [docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md).

## Versiones soportadas

Solo la rama `main` y la última versión publicada en npm con la etiqueta `beta` (si `npm view fragua version` responde `E404`, aún no hay ninguna). No se hacen correcciones retroactivas a versiones anteriores, ni a `forja-mvp` (nombre antiguo del paquete, 4.x).
