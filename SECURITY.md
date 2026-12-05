# Política de seguridad

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md).

## Cómo reportar una vulnerabilidad

**No abras una incidencia pública** ni publiques el detalle en una PR, un foro o una red social.

Usa el aviso privado de seguridad de GitHub: en https://github.com/carlos060798/FORGE, pestaña «Security» → «Report a vulnerability». Es el único canal de seguridad verificado de este proyecto. Escribe en español o en inglés e incluye:

- La versión de Fragua (`fragua --version`), la de Node y el sistema operativo.
- Los pasos para reproducirlo, lo más pequeños posible.
- El impacto que crees que tiene y qué parte de la tabla de abajo se rompe.
- No incluyas secretos reales (claves, tokens) en el reporte.

> Decisión pendiente del dueño: no hay un correo de seguridad dedicado. Si se crea uno, se añade aquí. Mientras tanto, no se publica ninguno.

### Tiempos

El proyecto está en **pre-beta** y lo mantiene **una persona**. Se publica un solo plazo, el de **acuse de recibo: 14 días naturales** desde que se abre el aviso privado (el mismo criterio que pide la insignia OpenSSF Best Practices). En ese plazo se contesta en el propio aviso que se ha leído y, si se puede decidir, si se considera dentro del alcance y en qué estado queda. Si quien mantiene el proyecto no puede cumplirlo (una ausencia, por ejemplo), lo dice en ese aviso en cuanto lo sepa; si pasan los 14 días sin ninguna respuesta, puedes volver a escribir en el mismo aviso privado.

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
- Vulnerabilidades de Claude Code, Docker, Node.js, npm o de un proveedor de modelos en sí mismos: repórtalas a sus responsables.
- Calidad o seguridad del código que un modelo genera para tu proyecto: lo revisa tu proceso, no es una vulnerabilidad de Fragua.
- Ataques que necesitan que el usuario desactive a propósito una protección (`FRAGUA_EDITAR_GUARDIAN=1` o `FORGE_EDITAR_GUARDIAN=1`, permisos amplios).
- Denegación de servicio por consumir tu propia cuota de modelo.
- Ingeniería social o spam sobre mantenedores o contribuidores.
- Informes automáticos de un escáner sin un caso de explotación demostrable.

## Qué es y qué no es una barrera

**El aislamiento de las pruebas es opcional.** Si la especificación dice `pruebas_en: equipo` y la apruebas, el código que escribe el modelo se ejecuta en tu equipo con tus permisos: puede leer y cambiar tus archivos y usar la red. Fragua quita del entorno las variables que parecen credenciales (filtro por nombre y por URL con clave, **incompleto**) y trabaja sobre una copia, y eso **no es una barrera**. Las puertas declaradas en `.sdd/sdd.config.yaml` también corren en tu equipo y no forman parte de lo que apruebas: revísalas tras traer cambios ajenos. En Windows, un proceso que una prueba deje en segundo plano puede seguir vivo. Para una barrera, elige `pruebas_en: docker` (o fija `sandbox.requerido: true`).

| Capa | Qué hace | Qué NO garantiza |
|---|---|---|
| **Guardián** (`guardian/pre-tool-guard.js`) | Red de seguridad: bloquea comandos destructivos, escrituras sobre secretos, configuración protegida y su propio registro | **No es un límite**. Falla cerrado solo ante un evento ilegible, módulos que no cargan o un evento sin `tool_name`. Analiza texto: alias, funciones de shell, `eval`, `x=rm; $x`, `base64 -d \| sh`, rutas construidas dentro de un intérprete y scripts ejecutados después no se resuelven; usar una clave como argumento de una orden de red (`curl -d "$CLAVE" …`) no se distingue de su uso legítimo y pasa (mostrarla, volcar el entorno hacia la red, enviar `.env` como cuerpo, leerlo con `dd` o desde el historial de git y leer `~/.ssh` o `~/.aws/credentials` por la terminal se bloquean desde el 2026-12-02: G56 a G59; un lector con sustitución, `find -exec`/`xargs` hacia un secreto o una carpeta crítica, la raíz empaquetada hacia la red, `/proc/*/environ`, `console.log(process.env)` y `git add .env`, desde la segunda auditoría: G66); empaquetar el proyecto a un archivo y enviarlo después, `grep -r`/`rg` sobre todo el proyecto, `env` o `Get-ChildItem Env:` solos y `git add .` con un secreto no ignorado pasan; una variable con un nombre que ninguna lista reconoce se muestra sin aviso; reemplazar `.sdd/estado.json` entero desde la terminal se bloquea, pero añadir al final, `sed -i`, un intérprete o la herramienta de escritura se juzgan por contenido (pasan si no nombran los campos de aprobación); `Glob` sin nombres sensibles, `WebSearch`, `Agent` y `mcp__*` no se evalúan; `CLAUDE.md` y `.mcp.json` son escribibles. Detalle en [docs/hooks.md](docs/hooks.md#límites-que-siguen-abiertos) |
| **Permisos de Claude Code** (`permissions.deny`, ajustes gestionados) | Defensa principal sobre qué herramientas puede usar el agente | Depende de que el dueño los configure |
| **Sandbox Docker** del ciclo verificado | Ejecuta el código generado sin red, de solo lectura, sin capacidades, con límites | Se probó con Docker real en **Windows 11 con Docker Desktop** el 2026-11-10 (aislamiento: 11 de 11 pruebas de `tests/sandbox-real.test.js`, ver [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)). **No se ha validado en Linux ni en macOS**: los jobs `aislamiento` y `pruebas-docker` de la CI de GitHub existen, pero su último resultado conocido no era verde |
| **Cadena de evidencia y aprobaciones** | Detecta alteraciones de los registros firmados (HMAC) | La clave está en el estado de usuario, legible por el mismo usuario que ejecuta el agente: un agente comprometido con acceso al disco puede firmar. Ver «Límites conocidos» |

## Límites conocidos

- **Fuera de Claude Code el guardián depende de la herramienta.** En Codex, Gemini CLI, Antigravity y Windsurf falla abierto ante un error del hook (comportamiento de la herramienta, sin verificar dentro de una sesión): ahí es consultivo. Cursor declara fallar cerrado, GitHub Copilot deniega ante un error (un tiempo agotado deja pasar), el plugin de opencode lanza y **Kiro, Zed y Goose no tienen guardián**. En Claude Code se registra anclado a `$CLAUDE_PROJECT_DIR` y con fallo de arranque igual a bloqueo (exit 2), de modo que un archivo movido, un directorio de trabajo distinto o un `node` ausente bloquean en vez de dejar pasar; depende de que el anfitrión defina esa variable y no está probado en cada anfitrión. Un proyecto instalado antes conserva el registro relativo hasta cambiarlo a mano (`fragua doctor` lo señala). Detalle en [docs/hooks.md](docs/hooks.md).
- **Copias viejas del guardián:** un proyecto con hooks ya instalados conserva su `shared/guardian-reglas.js` hasta `fragua update`; mientras tanto el hook nuevo falla cerrado y pide actualizar, pero un hook viejo no recibe las reglas nuevas.
- **Copia del guardián y `node` en el `PATH`:** fuera de Claude Code, `init --con-hooks` copia el guardián a `.fragua/guardian/` (con sello) y el hook lo ejecuta con `node`, sin `fragua` en el `PATH` (una instalación anterior con `fragua guardian evaluar` sigue necesitándolo hasta `fragua update`). La orden registrada localiza esa copia subiendo desde la carpeta de la sesión y, si no la encuentra, bloquea. Si `node` no arranca, Cursor bloquea y Codex, Gemini CLI, Antigravity y Windsurf dejan pasar todo. Desde qué carpeta lanza el hook cada herramienta, el `PATH` de las de escritorio, el intérprete de Windsurf en Windows y la forma del evento **no están verificados dentro de ninguna herramienta**. El plugin de Claude Code trae sus propios hooks, sin probar en una sesión; actúan en todos los proyectos donde el plugin esté activo.
- **Agentes de solo lectura:** su lista blanca solo actúa con una identidad: `CLAUDE_AGENT_NAME` (la define únicamente Claude Code), `FRAGUA_AGENTE` (la fija quien lanza la herramienta) o `--agente` en el hook autónomo. Si las identidades discrepan, rige la más restrictiva (D4, propuesta pendiente del dueño).
- **Sin Docker** el código corre en tu equipo, sin aislamiento: con `pruebas_en: equipo` en una especificación aprobada, o con `--motor clasico`.
- **`Grep` sobre una carpeta** sin un `glob` que nombre el `.env` puede leer secretos: el guardián solo bloquea un `path` o un `glob` que apunte a ellos.
- **Misma identidad de sistema operativo:** el agente y el humano comparten usuario. Sin llavero del sistema (DPAPI/Keychain) ni aprobación fuera de banda, la firma HMAC acredita integridad, no autoría humana. La aprobación humana exige terminal interactiva (`fragua aprobar`).
- **`FRAGUA_EDITAR_GUARDIAN=1`** (o `FORGE_EDITAR_GUARDIAN=1`; si discrepan, no permite) desactiva la protección del guardián sobre sus propios archivos; solo debe fijarla el dueño al abrir su herramienta.
- **Identidad del agente:** viene de `CLAUDE_AGENT_NAME`; sin ella no actúan los guardias de agentes de solo lectura.
- **Inyección de prompt:** no se ha probado de extremo a extremo con un modelo real.
- **Aislamiento fuera de Windows:** sin validar con Docker real en Linux ni en macOS (ver tabla).

## Cadena de suministro

Comprobado el 2026-11-10:

- **Dependencias de ejecución:** `npm audit --omit=dev` el 2026-11-10 informó `found 0 vulnerabilities`. Es una foto de ese día contra la base de avisos de npm de ese momento: no se ejecuta en la CI y no garantiza nada hacia adelante. Vuelve a ejecutarlo antes de confiar en ella. Las dependencias de ejecución son `acorn` y, opcional, `@anthropic-ai/sdk` (se carga solo al usar el proveedor `anthropic`); añadir otra exige un ADR. Esa foto del 2026-11-10 es anterior al retiro de una tercera dependencia que no se usaba (2026-12-02, ADR-33).
- **Dependabot** propone actualizaciones semanales de npm y de las acciones de GitHub (`.github/dependabot.yml`).
- **Acciones de GitHub:** las de `.github/workflows/*.yml` van fijadas por SHA de commit (con la etiqueta de versión como comentario), no por etiqueta móvil. `tests/endurecimiento-f3.test.js` falla si una acción queda fijada por etiqueta.
- **Imágenes del sandbox:** las bases van fijadas por digest (misma prueba).
- **Instalación en la CI:** `npm ci --ignore-scripts`.

Los hallazgos y su estado están en [docs/informes/SEGURIDAD-CIBER.md](https://github.com/carlos060798/FORGE/blob/main/docs/informes/SEGURIDAD-CIBER.md). Ese informe no viaja en el paquete de npm.

## Versiones soportadas

Solo la rama `main` y la última versión publicada en npm con la etiqueta `beta` (si `npm view fragua version` no responde, aún no hay ninguna). No se hacen correcciones retroactivas a versiones anteriores, ni a `forja-mvp` (nombre antiguo del paquete, 4.x).
