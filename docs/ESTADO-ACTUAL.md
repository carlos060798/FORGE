# Estado actual de Fragua (5.0.0-beta.1 publicada, 5.0.0-beta.2 de seguridad preparada y 5.0.0-beta.3 sin publicar, experimental)

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> **Fecha:** 2026-12-25 (cada fila de pruebas lleva la suya). Este documento es el estado de referencia: si una cifra de otro documento no coincide, manda esta página. Describe la **5.0.0-beta.1, publicada en npm el 2026-12-07**, más la rama de la **5.0.0-beta.3, que no está publicada**.

La 5.0.0-beta.1 es una **beta pública experimental** (decisión del dueño del 2026-12-04). El paquete **no estaba publicado en npm** el 2026-12-05; se publicó el 2026-12-07. La beta.2 (2026-12-26) lleva solo correcciones de seguridad y de pruebas sobre ella y está preparada, sin publicar; todo lo demás es la beta.3. Qué corrige la beta.2 y qué límite queda: [SECURITY.md](../SECURITY.md#carpetas-ajenas). Publicar y anunciar son pasos del dueño, y esta página puede quedarse atrás en cuanto los dé: compruébalo con esa orden. En lenguaje llano: [PLAN-DE-MEJORAS.md](PLAN-DE-MEJORAS.md). Para opinar: [formulario de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md).

## Qué es, en una frase

Fragua es un método de desarrollo guiado por especificaciones con una orden de terminal, `fragua`: una persona aprueba la especificación, las pruebas se escriben antes que el código y decide su código de salida. Las pruebas corren en tu equipo (sin aislamiento) o en un contenedor Docker sin red, según elijas.

## Cifras

**La pasada más reciente (2026-12-27, primera fila, rama de la beta.3) no está en verde: falla 1 prueba. Las tres pasadas completas «sobre el candidato» son de la beta.1, en Windows y sin Docker, sobre tres commits distintos (`c709142b`, `9a20e846` y `6117700a`); no son tres seguidas sobre un mismo commit. El corte del candidato es provisional y lo fija la persona titular (T-04). No consta una pasada completa sobre el árbol final de la beta en Linux ni con Docker real.** Las demás filas de pruebas son anteriores (del 2026-12-03 al 05); después de ellas entraron correcciones posteriores (entre otras, una ronda más del guardián y cambios en el panel, la marca y el modo guiado) que esas cifras no cubren. Cada fila dice de qué commit es.

| Medida | Valor | Cómo se midió |
|---|---|---|
| Suite completa en Windows sobre la rama de la beta.3, sin Docker real | 9948 pruebas: 9861 pasan, **1 falla**, 80 saltadas, 6 por hacer; 582 archivos. La que falla es la regla I1, por cinco commits sin eximir: tres con la dispensa escrita y sin firmar, y dos sin dispensa. Sobre `156268e3` | `node scripts/pruebas.mjs todo` el 2026-12-27, Windows 11, Node 24.20, 47 minutos. Lo que cambió después de ese commit es solo esta página |
| Docker real en Windows sobre la rama de la beta.3 (2026-12-27) | Banco de cambios sembrados: 25 de 25 aciertos en una pasada completa. Archivos que usan el motor: 234 pruebas, 233 pasan, 0 fallan, 1 saltada. Sobre `156268e3` | `npm run banco:comprobar` y archivos sueltos con `FORGE_TEST_DOCKER=1` el 2026-12-27, Windows 11, Docker 29.7.2. Sobre el commit de código anterior, `02f7efdf`, el banco dio 23 de 25: dos casos se cortaron por tiempo y acertaron al repetirlos. Son casos pequeños hechos a propósito: no miden cuántos errores reales se detectan |
| Suite completa en Windows sobre la rama de la beta.3 (pasada del 2026-12-25), sin Docker real | 9735 pruebas: 9649 pasan, **1 falla**, 79 saltadas, 6 por hacer. La que falla es la regla I1: tres dispensas sin firmar por la persona dueña. Sobre `ad77f2e0` | `test:rapido` y `test:lento` por separado el 2026-12-25, Windows 11. No cubre los commits posteriores a `ad77f2e0`, que cambian código de `core/` y `cli/` |
| Banco de cambios sembrados con Docker real, rama de la beta.3 | 25 de 25 aciertos: 17 con node --test y dos con cada uno de jest, vitest, pytest y go test. Sobre `94fe77ff` | `npm run banco:comprobar` el 2026-12-26, Windows 11, Docker 29.7.2, 13 minutos. Son casos pequeños hechos a propósito: no miden cuántos errores reales se detectan |
| Docker real en Windows sobre la rama de la beta.3 (2026-12-25) | Ocho cambios sembrados para `fragua comprobar --desde`: 8 de 8 aciertos. Aislamiento, mutación y ciclo con respuestas simuladas: 132 pruebas, 131 pasan, 0 fallan, 1 saltada. Sobre `ef321c94` y `ad77f2e0` | `npm run banco:comprobar` y archivos sueltos con `FORGE_TEST_DOCKER=1` el 2026-12-25, Docker 29.7.2. Son casos pequeños en JavaScript hechos a propósito: no miden cuántos errores reales se detectan. No es la suite completa con Docker |
| Suite completa en Windows sobre la rama de la beta.3 (pasada del 2026-12-24), sin Docker real | 9694 pruebas: 9608 pasan, **1 falla**, 79 saltadas, 6 por hacer; 569 archivos. La que falla es la regla I1: tres dispensas sin firmar por la persona dueña. Sobre `519dfc69` | `test:rapido` y `test:lento` a la vez el 2026-12-24, Windows 11. No cubre los commits posteriores a `519dfc69` |
| Suite completa en Windows sobre la rama de la beta.3 (pasada anterior), sin Docker real | 9481 pruebas: 9396 pasan, **1 falla**, 78 saltadas, 6 por hacer; 561 archivos. La que falla es la regla I1: tres dispensas sin firmar por la persona dueña. Sobre `f17e6279` | `npm test` el 2026-12-23, Windows 11. No cubre los commits posteriores a `f17e6279` |
| Suite completa en Windows sobre el candidato (tercera pasada), sin Docker real | 8250 pruebas: 8200 pasan, 0 fallan, 0 canceladas, 44 saltadas, 6 por hacer. Sobre `6117700a` | `node scripts/pruebas.mjs todo` el 2026-12-07, Windows 11, Node 24.20, 73 minutos. Es la primera pasada sobre la documentación reescrita. Lo que cambió después de ese commit es solo el registro de esta pasada en los documentos. Tampoco son tres seguidas sobre un mismo commit ni la corrida con Docker real |
| Suite completa en Windows sobre el candidato (segunda pasada), sin Docker real | 8250 pruebas: 8200 pasan, 0 fallan, 44 saltadas, 6 por hacer. Sobre `9a20e846` | `node scripts/pruebas.mjs todo` el 2026-12-06, Windows 11, Node 24.20, 37 minutos. Lo que cambió después de ese commit es solo texto de documentos y el sitio de documentación (que no viaja en el paquete). Tampoco son las tres seguidas ni la corrida con Docker real |
| Suite completa en Windows sobre el candidato (primera pasada), sin Docker real | 8249 pruebas: 8199 pasan, 0 fallan, 44 saltadas, 6 por hacer. Sobre `c709142b` | `node scripts/pruebas.mjs todo` el 2026-12-06, Windows 11, Node 24.20, una pasada de 54 minutos. Lo que cambió después de ese commit es solo texto de documentos. No son las tres pasadas seguidas ni la corrida con Docker real que pide el plan de cierre. **Commit propuesto como candidato por un asistente; la persona titular no lo ha fijado (T-04).** Lo que se publica no es `c709142b` sino el commit de la copia pública |
| Suite completa en Windows, sin Docker real | 7598 pruebas: 7552 pasan, 0 fallan, 40 saltadas, 6 por hacer. Sobre `f6e56c4` | `npm test` el 2026-12-05, Windows 11 |
| Suite completa en Linux, en un contenedor | 7594 pruebas: 7559 pasan, 0 fallan, 29 saltadas, 6 por hacer. Sobre `f6e56c4` | `npm run probar:linux` el 2026-12-05: contenedor `node:22` en Docker Desktop sobre Windows 11, usuario sin privilegios, sin Docker dentro. Las pasadas anteriores, en [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md). No es la integración continua |
| Pruebas con Docker real en Windows | 21 archivos que usan el motor: 625 pruebas de aislamiento y ciclo, 622 pasan, 0 fallan, 3 saltadas. Sobre `4b8d66c`, anterior a las filas de arriba | Archivo por archivo el 2026-12-05; detalle en [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md) |
| Suite completa con Docker real (anterior) | 6826 pruebas: 6786 pasan, 1 se cortó porque el equipo se suspendió (ese archivo, repetido solo, pasa: 12 de 12), 33 saltadas, 6 por hacer. Sobre `ed1a3ba` | `npm test` con `FORGE_TEST_DOCKER=1` el 2026-12-03, Windows 11, Node 24 |
| Instalaciones emuladas | 26, con 0 fallos. Sobre `f6e56c4` (commit del 2026-12-05; la fecha de la pasada no está anotada) | `npm run emular`. Emula la instalación; no prueba ninguna herramienta |
| Componentes | 18 agentes, 38 comandos y 42 skills. Las 42 son las escritas a mano en `skills/`; `skills-generadas/` tiene otras 38, una por comando, generadas desde `commands/` con `scripts/generar-skills.mjs` | Conteo de archivos el 2026-12-09, rama de integración de Fragua 2.0 |
| Especificaciones | 175 carpetas con especificación: **0 completadas**, 18 en implementación, 146 en borrador y 11 que figuran como «aprobadas por delegación» (no equivalen a una aprobación del dueño; sin ratificar) | Conteo de carpetas con `spec.md` el 2026-12-24 y estados de `.sdd/INDICE.md`. Las aprueba el dueño |
| Planes, tareas y verificación por especificación | De esas 175: 16 tienen `plan.md`, 26 tienen `tareas.md` y 154 tienen `verificacion.md` (no se ha contado cuántas son autoevaluación) | Conteo de archivos en `.sdd/especificaciones/` el 2026-12-24 |
| Revisiones independientes | 9 de las 175 carpetas guardan algún `revision-independiente*.md` o `revision-seguridad*.md`; todas son de especificaciones creadas hasta el 2026-10-14. Ninguna posterior lo tiene. Quién hizo cada una no se ha comprobado aquí | El mismo conteo |
| Decisiones de arquitectura (ADR) | 85: 27 aceptadas, 57 en propuesta y 1 reemplazada. De las 27 aceptadas, 20 (02 a 21) lo están por delegación y 7 (55, 56 y 60 a 64) por el dueño en conversación. Siete de las propuestas (81, 86, 90, 91, 92, 94 y 95) se decidieron por delegación y les falta la aceptación humana | Línea de estado de cada `ADR-*.md` de `.sdd/arquitectura/`, el 2026-12-23 |
| Tipado estricto de `core/` | La línea base admite **824** errores (`tipos-estrictos.base.json`); el trinquete solo impide que suban. Cadena: 918 (`2c975f13`, 2026-12-05), 908 (`661d5513`, 2026-12-05), 905 (`f6e56c48`, 2026-12-05) 891 (`52fa5232`, 2026-12-06) y 824 (`0267b2bf`, 2026-12-14) | Campo `total` del archivo en cada commit |

**Las pruebas saltadas** son sobre todo las que dependen de enlaces simbólicos, de una cuenta real o de otra plataforma. **Linux es experimental**: la suite completa solo se ha medido en un contenedor, sin Docker dentro, y la integración continua no se ha comprobado sobre los commits de la beta. **macOS está sin probar.**

Probar en el equipo (`pruebas_en: equipo`) se probó con el proveedor de pruebas, **nunca con un modelo real**. Las ejecuciones con modelo real son anteriores: sueltas, en tareas pequeñas, con Anthropic y dos con Gemini por la vía compatible con OpenAI.

## Lo que añade la beta pública (2026-12-04 y 05)

Todo con especificación en borrador y sin aprobar, verificado por los propios agentes que lo escribieron: **sin revisión independiente**. El detalle y los límites de cada punto, en [../CHANGELOG.md](../CHANGELOG.md).

| Cambio | Hasta dónde está probado |
|---|---|
| La configuración del proyecto se lee con rigor: lo que no se entiende detiene la orden | Pruebas automáticas en Windows |
| Un agente no baja la protección sin una persona; probando en tu equipo, tu aprobación cubre también la configuración, las órdenes de prueba y las tareas; la API local no lanza en tu equipo tareas que lleguen en una petición; la comprobación de la evidencia dice cuándo no comprobó ningún informe | Pruebas automáticas en Windows, con las órdenes como texto y un terminal simulado. **Ninguna persona ha ejecutado la aprobación nueva en un terminal real**. ADR-66 en propuesta; límites en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) |
| Guardián reforzado ante órdenes escritas de otras formas | Pruebas automáticas con las órdenes como texto. Sigue siendo una red de seguridad; límites en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) |
| Panel (`fragua ui`): vuelve a funcionar en Windows y muestra como texto lo que lee del proyecto | Pruebas automáticas. Sin autenticación |
| Registro del guardián en Claude Code sin intérprete de órdenes | Pruebas automáticas. **Sin probar en una sesión real** de Claude Code |
| `step code` y `step done` exigen evidencia; las pruebas en tu equipo encuentran dependencias anidadas | Pruebas automáticas, con el proveedor de pruebas |
| Servidor MCP por HTTP según la revisión 2026-07-28 | En local, con clientes oficiales. Sin modelo, proxy ni Docker; en Linux solo las pruebas automáticas en contenedor; sin TLS propio ni OAuth |
| Extensión del guardián para opencode al día y archivos de servidores de herramientas para opencode, GitHub Copilot, Cursor y Devin (Zed y Goose reciben un fragmento) | Según su documentación y contra un doble. **Ninguna de esas herramientas se ejecutó** |
| Plantilla de GitLab, tokens de Jira limitados por permisos, historias como incidencias de GitHub | **Solo contra dobles.** Sin cuenta real; la plantilla no se ha ejecutado en GitLab |
| Aclaraciones pendientes impiden aprobar; revisión opcional en el ciclo (apagada de serie); trazas OpenTelemetry (apagadas de serie); métricas DORA solo con datos anotados; guía Scrum/Kanban | Pruebas automáticas. La revisión no se probó con un modelo real; las trazas, con un receptor local; la guía, con ningún equipo |
| Flujos de publicación con procedencia, CodeQL y revisión de dependencias | Escritos y **nunca ejecutados** |

## Guardián por defecto en cuatro herramientas (dos objetivo, dos experimentales), contexto, memoria y medición (2026-12-06)

Spec `2026-12-06-agnosticismo-y-contexto-medible`, en borrador y sin aprobar. Salió de una revisión que puntuó cinco áreas de 1 a 5. Aquí no se pone una nota nueva: lo que sigue está probado con dobles y con el proveedor de pruebas, y la última columna sigue vacía hasta que alguien lo mida.

| Área (nota de la revisión) | Qué cambió | Medido con herramienta y modelo reales |
|---|---|---|
| Contexto (3) | El historial por turnos se resume; `leer_skill` carga las skills a demanda | |
| Memoria (2,5) | La memoria vuelve al primer mensaje; el ciclo escribe la suya al terminar con éxito; el agente no la reescribe | |
| Observabilidad (4) | Compactaciones, historial máximo y acierto de caché en `fragua status` | |
| Arnés (4) | Cuatro herramientas con guardián y MCP por defecto; `fragua guardian probar`; `aislado-so` escrito para Linux y macOS, nunca ejecutado allí | |
| Evidencia (1,5) | `evals/medir.mjs` permite medir; **todavía no se ha medido ningún modelo** | |

Cómo probarlo: `PRUEBAS-DEL-DUENO.md` (documento interno, no publicado).

## Lo que funciona y está probado

Probado con pruebas automáticas, y en parte con modelo real en la validación anterior:

- **Ciclo verificado** de planificación, pruebas, implementación y mutación, con las pruebas en el equipo o aisladas en Docker (Docker real probado solo en Windows 11 con Docker Desktop).
- **Puertas de calidad en el ciclo**: tras las pruebas, cada puerta declarada en `sdd.config.yaml` se ejecuta; si una no pasa, la tarea vuelve al implementador con la salida. Solo una herramienta ausente (código 127) pide revisión humana. Probado con Docker falso y un modelo guionizado, no con un modelo real.
- **`fragua verificar`**: veredicto aislado sobre un proyecto sin llamar a ningún modelo. Incluye mutación, `--desde` con git neutralizado, `--registrar` con cadena de evidencia firmada y `--comprobar-evidencia`.
- **Perfiles de agente por rol** (planificador, QA, implementador): las pruebas automáticas comprueban que el perfil del proyecto solo aprieta y que lo que intenta ampliar se ignora y se anota (por capas, con mutaciones que las pruebas detectan); sin modelo real y con las tareas F6 y F7 de su especificación sin hacer.
- **Estado del ciclo sellado**: los puntos de guardado y la sesión llevan un sello con una clave del usuario, fuera del proyecto. Un archivo del repositorio, por sí solo, no basta para que el ciclo acepte un estado fabricado (comprobado por prueba); un programa que corra con tu usuario sí puede leer la clave y firmarlo.
- **Proveedores**: Anthropic, OpenAI y Ollama pasan la batería de conformidad común con herramientas contra servidores falsos; **con llamadas reales, en esta línea solo consta Anthropic**; los registros del 2026-10-25 de [PRUEBAS-INDEPENDIENTES.md](PRUEBAS-INDEPENDIENTES.md) recogen además dos ejecuciones con Gemini por el proveedor `openai` apuntando a su endpoint compatible (una se detuvo por cuota), transcritas a mano y **no repetidas (no verificado aquí)**; OpenAI propiamente dicho y Ollama, solo con servidores falsos; niveles neutrales `alto`, `medio` y `economico`. Un nombre de proveedor desconocido **detiene** la ejecución con `ErrorProveedorDesconocido`, en vez de caer en otro. **Gemini** (alias `google`) por HTTP, sin SDK: ADR-27 en **propuesta**, HU-007 de la spec de proveedores en borrador; probado solo con un servidor falso, **sin probar con la API real**.
- **Instalación agnóstica** (11 herramientas y 2 carpetas comunes; perfiles de `core/enrutador/perfiles.js` contados el 2026-12-06 sobre `e11b5509`): `fragua init --integracion <clave[,clave]>` para Claude Code, Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose, la carpeta común y una genérica. Desde una fuente neutral instala skills, comandos (como skills; en Gemini CLI también `.toml`), roles, agentes nativos donde el formato está confirmado y `AGENTS.md`. Comprobado en parte, sin modelo, en Codex CLI 0.172.0 y Gemini CLI 0.71.1; **ninguna herramienta está probada de extremo a extremo con un modelo** (la prueba manual F5 está pendiente). Detalle en [ANFITRIONES.md](ANFITRIONES.md); el plan, en `PLAN-AGNOSTICO.md` (documento interno, no publicado).
  - **Guardián fuera de Claude Code**: Codex, Antigravity y opencode (`init` lo registra solo) y, con `--con-hooks`, Gemini CLI, GitHub Copilot, Cursor y Windsurf, con una orden que localiza la copia de `.fragua/guardian/` subiendo desde la carpeta de la sesión; en Codex, Antigravity y Gemini CLI una subcarpeta puede traer su propia copia y la sesión usaría esa (GU-8, sin corregir; ver [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md)). Dicho eso, **protege lo que decide qué se ejecuta** en cada herramienta (registro e interruptores de hooks, declaraciones MCP de Antigravity y Kiro, carpetas de agentes, comandos, skills y hooks); solo el dueño lo edita, con `FRAGUA_EDITAR_GUARDIAN=1`. El guardián es una red de seguridad, no un límite; Gemini CLI y Windsurf fallan abiertos, y Codex y Antigravity también si la herramienta no llega a lanzar el programa (un error o un tiempo agotado del guardián sí bloquean). Kiro, Zed y Goose no tienen adaptador. Sin ver bloquear dentro de una sesión.
  - **Plugin de Claude Code** con hooks propios (`hooks/hooks.json`), validado con `claude plugin validate` (2.1.334, pasa con avisos); sin probar en una sesión ni instalado desde un marketplace.
  - **`doctor` e instalador neutros:** no suponen Anthropic ni Claude Code; el ping usa el proveedor configurado.
  - **Skills sin `model:`** fuera de Claude Code (los niveles se traducen a `alto/medio/economico`) y **validación estricta del estándar de skills** (`validarSkill` estricto sobre lo instalado en cada herramienta).
  - **`AGENTS.md` por herramienta:** usa la sintaxis de invocación de esa herramienta y trae el bloque «Flujo Fragua en esta herramienta».
  - **Ninguna skill se excluye por el anfitrión** (spec `2026-12-02-skills-conformes`, borrador): `SKILLS_SOLO_CLAUDE` está vacía; las skills que invocaban scripts usan `fragua indice …` y `fragua memoria consultar …`; `effort-router` declara `compatibility` de Claude Code. Las dos skills que publican (`github-connect`, `vercel-deploy`) muestran primero y publican tras confirmar, sin pisar `.sdd/`; probadas con dobles, no contra los servicios. Sin probar en una herramienta real.
- **Servidor MCP con perfil `verificacion`**: expone solo `verificar`, sin gasto, con límites del entorno del usuario. Por stdio y por HTTP (con saludo, sin sesión, y la revisión sin estado 2026-07-28; solo detrás de un proxy TLS, sin OAuth: [DESPLIEGUE.md](DESPLIEGUE.md)). Comprobado sin modelo con Gemini CLI 0.71.1 y Codex 0.172.0.
- **Contrato público**: esquemas versionados en `docs/contrato/` y una prueba que falla si el código se aparta de ellos.

## Seguridad: casos que una prueba automática comprueba

La mayor parte de la revisión consistió en un patrón: **un archivo del proyecto, que puede venir de un repositorio ajeno, decidía algo que protege al usuario**. Casos que una prueba automática comprueba en Windows, sin modelo real ni revisión independiente: un repositorio ajeno ya no consigue, en esas pruebas, lo siguiente (cada una fallaba antes del arreglo):

| Lo que, en esas pruebas, el repositorio ya no consigue |
|---|
| Enviar la clave del modelo a otro servidor (`base_url`, `api_key`) |
| Escribir en tu carpeta personal con el instalador |
| Subir el tope de gasto, ni con un `tope.json` o un `sesion.json` fabricados |
| Bajar los precios para que el gasto no cuente |
| Pedir más recursos del contenedor (CPU, memoria, tiempo) |
| Presentar una tarea como verificada con un estado fabricado (sello) |
| Llevar al modelo un archivo ajeno con una ruta `../` o un enlace |
| Autorizar destinos de red con un URL plantado en el propio código |
| Forzar la bifurcación de la cadena de evidencia con dos registros a la vez |
| Ampliar sus herramientas, rutas o topes desde su propio perfil de agente |
| Escribir la configuración de las herramientas de calidad (`tsconfig`, `biome`, etc.) desde el implementador |

## Límites conocidos (sin cerrar)

- **Sin verificar, en una sola lista:** la prueba manual F5 en una herramienta real; el guardián nuevo dentro de una sesión de Claude Code; el ciclo con Docker real en Linux; el proveedor nativo `gemini` con la API real (lo registrado se ejecutó por el endpoint compatible); y la integración continua sobre los commits de la beta.

- **Docker real solo está medido en Windows 11** (Docker Desktop, ver «Cifras»). **En Linux y macOS no**: el aislamiento, los tiempos y el consumo en contenedor allí no se han medido.
- **La fase de calidad y plataformas del plan de la beta (F7) no se ha hecho.** La función `main` del guardián (`guardian/pre-tool-guard.js`, 393 líneas el 2026-12-05) y la de `fragua doctor` (`cmdDoctor`, 440 ese mismo día; el commit de las dos medidas no está anotado) siguen sin partir ni caracterizar; `core/evidencia/guardian-reglas.js` pasó de 1797 líneas (`a6bf370`) a 3339 (`c99422e`); el tipado estricto solo bajó de 918 (`2c975f13`) a 905 (`f6e56c48`) y después a 891 errores anotados (`52fa5232`, 2026-12-06); y las pruebas en macOS están escritas en la integración continua pero **sin ejecutar nunca**.
- **La integración continua en Linux no se ha comprobado sobre la beta.** Consta una pasada entera en verde el 2026-11-28 sobre `9689619` (según un registro histórico del 2026-11-28 que no se ha vuelto a comprobar: no verificado) y el commit publicado siguiente quedó en rojo. Leer los registros de la integración continua exige la sesión de GitHub del dueño.
- **El modelo real no se ha usado con las funciones nuevas.** El delimitador de datos ajenos, las puertas en el ciclo y los perfiles de agente no se han probado con un modelo de verdad.
- **Gasto calculado frente a factura:** no comparado. Las tarifas son una lista interna.
- **Integraciones GitHub, GitLab y Jira:** probadas solo contra servidores falsos.
- **Estado del ciclo sellado:** un estado guardado en otro equipo, o tras perder la clave, no se puede reanudar. Es el precio de que el repositorio no pueda fabricarlo.
- **Un adversario deliberado** puede imitar la señal de aserción de la medición de mutación. Está documentado en `GARANTIAS-Y-LIMITES.md`.
- **Secretos partidos, en base64 o en hexadecimal** no los detecta el control de salida. Documentado como límite.
- **Servidor MCP de edición** (`editar` en `core/mcp/herramientas.js`): escribe con las reglas de coder y qa, sin pasar por el perfil de agente. Está fuera del ciclo; pendiente de decidir si entra en esta entrega.
- **Política del usuario para los perfiles de agente**: hoy solo viene de variables de entorno, no de un archivo de estado. Decisión pendiente.
- **Pruebas sensibles a la carga**: con la máquina muy ocupada pueden agotar su tiempo; aisladas pasan.

## Decisiones tomadas por un asistente y pendientes de la persona titular

Un asistente de IA aplicó por su cuenta, o por omisión, estas decisiones que el plan de cierre reservaba a la persona titular o a un tercero. Ninguna consta confirmada: son **provisionales, pendientes de confirmación de la persona titular** (o del tercero que se indica) hasta que conste lo contrario con fecha.

| Acto | Qué quedó escrito | Dónde |
|---|---|---|
| X-01 (tercero: comprobar licencia y grado de copia de `craft/`) | La comparación con el origen la hizo un asistente de IA, por lectura, sin herramienta de similitud y sin revisión de una persona; el grado de copia no está verificado. Pendiente del tercero | `NOTICE`, cabeceras de `craft/*.md` |
| T-04 (persona titular: fijar el corte del candidato) | `c709142b` figura como candidato por propuesta de un asistente; lo que se publica es el commit de la copia pública, no ese | esta página (tabla de «Cifras»), `CHANGELOG.md` |
| T-07 (persona titular: vocabulario «preliminar») | Se aplicó el valor por defecto, sin constancia de decisión | `docs/contrato/LEEME.md`, `VERSIONING.md`, `CHANGELOG.md` |
| T-09 (persona titular: mantener o retirar `craft/`) | Se mantiene durante la serie 5, con `NOTICE` y el texto de la licencia: decidido por delegación, 2026-12-09 | `NOTICE`, `package.json` (`files`) |
| T-10 (persona titular: licencia entrante de las contribuciones) | Frase simple, sin DCO ni cesión, elegida por un asistente; la medición mínima (B3 y B4) sigue sin hacerse | `CONTRIBUTING.md`, `GOVERNANCE.md`, `.github/PULL_REQUEST_TEMPLATE.md` |
| T-17 (persona titular: editar `.claude/settings.json`) | Un asistente quitó dos permisos de un paquete con otro nombre (`forge-sdd`; commit `b4e62ae7`) en una ruta que el plan reservaba a la persona titular. Falta confirmarlo, comprobar de quién es ese nombre en el registro y decidir sobre los otros permisos | `.claude/settings.json`, `CHANGELOG.md` |
| T-18 (persona titular: producto) | Frase de finalidad, puertas de la portada, guía desde cero, sitio y `estado.json` quedaron como los dejó un asistente, por omisión | `README.md`, `QUICK-START.md`, `docs/0-INDICE.md`, `CHANGELOG.md` |
| T-11 (persona titular: frase de autoría) | La fila «Autoría» de `README.md` dice que la persona titular «revisa los cambios y decide qué entra»: es una afirmación sobre su conducta que ella no ha confirmado | `README.md` |

La lista de comprobación para confirmarlas, revocarlas o aceptarlas como provisionales está en `RELEASE-CHECKLIST.md`, antes de la «Secuencia del dueño».
