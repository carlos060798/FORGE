> English: [README.en.md](README.en.md) (traducción de este documento; si difieren, manda el español).

<div align="center">

# Fragua (antes FORGE)

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md). Esta es una **beta pública experimental**: [pruébala sin clave ni gasto](docs/PROBAR-EN-5-MINUTOS.md) y cuenta qué te pasó.

**Fragua es un framework de desarrollo guiado por especificaciones en español: una persona aprueba la especificación, otro rol escribe las pruebas, el veredicto lo da el código de salida y un tope de gasto limita las llamadas al modelo. Referencia: Claude Code en Windows; las demás herramientas son experimentales.**

«Referencia» quiere decir dónde más se ha comprobado, no que funcione probado de extremo a extremo con un modelo. Las herramientas objetivo de esta beta son dos: Claude Code y Codex CLI. Las demás (Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed y Goose) son experimentales o no se han probado en una sesión real. Ninguna, tampoco Claude Code ni Codex CLI, está probada de principio a fin con un modelo en esta versión. Las pruebas corren en tu equipo (sin aislamiento) o, si lo eliges, en Docker. Qué se comprobó en cada herramienta de verdad, qué con una simulación y qué sale solo de su documentación: [docs/ANFITRIONES.md](docs/ANFITRIONES.md).

[![Versión](https://img.shields.io/badge/versión-5.0.0--beta.3-blue)](CHANGELOG.md)
[![Licencia](https://img.shields.io/badge/licencia-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](package.json)

</div>

## Empieza aquí

> Fragua es una beta en español, para quien ya programa con Claude Code o Codex en Windows, que no te deja dar por hecho un cambio hasta que tú apruebas la especificación y las pruebas pasan de verdad, con el gasto acotado. Puedes forzar un avance; queda a la vista.

**¿Ya tienes el cambio?** [Compruébalo](#comprueba-un-cambio-que-ya-tienes).

Fragua está pensada para quien ya usa Claude Code o Codex CLI en una terminal, en Windows 10 u 11. Los [requisitos](#requisitos) van antes de instalar. Cinco pasos:

1. **Instalar** (TERMINAL): `fragua init` y `fragua doctor` ([Instalación](#instalación)).
2. **Definir** (CHAT): `/sdd.especificar "tu idea"`. O guiado: `/forge "tu idea"`.
3. **Aprobar** (TERMINAL): `fragua aprobar spec`, tú, tras leer la especificación.
4. **Construir** (CHAT): `/sdd.planificar`, `/sdd.tareas` y `/sdd.implementar`. Tras las tareas, aprueba de nuevo: la firma las cubre.
5. **Comprobar**: `/sdd.estado`, o `fragua verificar` (TERMINAL, con Docker).

### Elige tu camino

| Qué necesitas | Empieza aquí | Qué obtienes | Qué NO obtienes |
|---|---|---|---|
| Verlo funcionar sin clave, sin gasto y sin Docker | [Probar Fragua](docs/PROBAR-EN-5-MINUTOS.md) | La comprobación de una página y el guardián respondiendo a una orden de ejemplo | Lo que haría un modelo; el tiempo del recorrido no se ha medido |
| Programas y quieres probarlo en tu repositorio (todavía sin funciones de equipo: se usa persona por persona) | [Quiero integrarlo en mi equipo](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) | Una especificación que apruebas tú, pruebas escritas antes que el código y un veredicto por código de salida | Aislamiento si pruebas en tu equipo; un resultado medido con un modelo real |
| Quieres una página web sencilla y alguien maneja la terminal contigo (camino ligero: nadie lo ha probado todavía con personas) | [Quiero crear algo](docs/QUIERO-CREAR-ALGO.md) | Un informe que revisa la página sin ejecutarla | Una aplicación; la promesa de que puedas hacerlo sin ayuda |

> **En Windows, antes de copiar órdenes:** con la configuración que trae Windows, PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` donde dice `npm` y `fragua.cmd` donde dice `fragua`, o usa el **Símbolo del sistema** (búscalo como `cmd` en el menú Inicio). No hace falta cambiar la seguridad de tu equipo.

## Comprueba un cambio que ya tienes

¿Tu asistente ya escribió el código? No hace falta empezar por la especificación, ni `fragua init`, ni tener clave. En la carpeta de un proyecto en JavaScript, TypeScript, Python o Go:

```bash
fragua comprobar
```

Necesitas la 5.0.0-beta.3 o posterior (`fragua --version`; [instalarla](#instalación)), git, Docker en marcha y pruebas con `node --test`, jest, vitest, pytest, unittest o `go test`. Con otro ejecutor (mocha, Playwright…) la respuesta será «no concluyente». En Python hace falta un `requirements.txt`. Las pruebas corren sin red: la que necesite internet fallará.

En doce líneas como mucho te dice **DEMOSTRADO** o qué falta. Demostrado quiere decir tres cosas: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito. Basta con que noten uno; los demás se listan. También avisa si el cambio borró, saltó o recortó pruebas. Compara con tu último commit si tienes cambios sin confirmar; si no, con el punto en que tu rama se separó de la principal, o con el commit anterior. Para elegir otro: `--desde <rama, etiqueta o commit>`. La tabla con **SÍ** o **NO** en cada garantía sale con `--detalle`.

No dice que el código haga lo que querías. Acordar por escrito lo que pides antes de esta comprobación: **todavía no**. Si solo cambiaste valores fijos y tu prueba no nota uno equivocado, te avisa. Dos ejecuciones de tus pruebas si también pasan sin el cambio; en los demás casos, normalmente de cinco a once, y alguna más si varios errores no sirven para medir. Sin git no hay con qué comparar: si las pruebas pasan termina en 0 y la primera línea dice que no se comprobó el cambio. No se ha medido en proyectos reales; los casos con los que se ha probado, en [estado actual](docs/ESTADO-ACTUAL.md). Detalle: [referencia de `comprobar`](docs/referencia-cli.md#comprobar).

## Modos

| Modo | Qué hace | Qué necesita | Estado |
|---|---|---|---|
| Verlo sin modelo | `npm run demostracion` recorre el camino; `node scripts/demostracion-rojo-verde.mjs` enseña el rojo, el bloqueo y el verde | Docker; sin clave | Con el proveedor de pruebas: no dice nada de un modelo |
| Construir con tu clave de API | El ciclo verificado | La clave del proveedor en tu entorno | Solo hay ejecuciones sueltas con modelo real |
| Construir con tu suscripción | El ciclo usa Claude Code o Codex | Tu sesión iniciada; gasta el cupo de tu plan | Experimental |
| Solo comprobar | `fragua comprobar` (mira si las pruebas demuestran el cambio) o `fragua verificar` (solo las ejecuta) sobre un proyecto con pruebas, hecho con [cualquier método](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#6-comprobar-un-proyecto-hecho-con-otro-método) | Docker; sin modelo | No lee la especificación de otro método |
| Camino ligero | `fragua comprobar-sitio` revisa una página sin ejecutarla | Sin clave ni Docker | Sin probar con personas |

Por dentro el trabajo se reparte en cinco funciones: definir, diseñar, planear, construir y verificar. No hace falta saber cómo se llama cada ayudante. `fragua status` dice en qué punto vas («Paso N de 5») y el siguiente paso.

## Qué es

Fragua propone un recorrido que va de una idea escrita en lenguaje natural a código con sus pruebas, pasando por una especificación que **una persona aprueba** antes de que los agentes escriban nada. Límite de esa aprobación: prueba que alguien ejecutó la orden en una terminal con la clave local de ese equipo; no prueba quién revisó la especificación, no se puede comprobar en otro equipo ni sirve de prueba ante un tercero, y no es evidencia de control interno. Trae 18 agentes, 38 comandos y 42 skills en una fuente neutral; un enrutador de anfitriones genera lo que cada herramienta entiende (skills, comandos, agentes, guardián, servidor MCP y archivo de instrucciones). Qué está probado en cada una y qué no, en [docs/ANFITRIONES.md](docs/ANFITRIONES.md). Guarda todo el estado en `.sdd/` para retomar entre sesiones.

La decisión de diseño central: **el veredicto sobre el código lo da el código de salida de las pruebas, y no la opinión de un modelo.** Que las pruebas pasen solo dice que pasan esas pruebas, no que el código sea correcto. Si eliges aislarlas, se ejecutan en un contenedor sin red.

---

## Estado (léelo primero)

> **Aviso de seguridad.** Si tienes la 5.0.0-beta.1, actualiza: `npm install -g fragua@beta`. No la uses dentro de una carpeta ajena, sobre todo en Windows. Qué corrige la beta.2 y qué límite queda: [SECURITY.md](SECURITY.md#carpetas-ajenas).

La 5.0.0-beta.3 es una **beta pública experimental** (decisión del dueño del 2026-12-04): cualquiera puede descargarla, probarla y opinar. No es una versión estable. La fuente de referencia, con cifras, fechas y commits, es **[docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)**; esta tabla es un resumen.

| Qué | Estado |
|---|---|
| A quién va la beta | Cualquiera puede descargarla y opinar, pero está pensada para **quien ya usa Claude Code o Codex CLI en una terminal**. El ciclo verificado pide saber programar. El camino ligero, para quien no programa, es lo menos rodado: no se ha probado con personas |
| Herramientas de destino | **Objetivo: Claude Code y Codex CLI.** Las demás son experimentales o no se han probado en una sesión real. La lista está **congelada** en esta beta: no se añaden herramientas nuevas |
| Paquete en npm | `5.0.0-beta.1`, publicada en npm el 2026-12-07; la `5.0.0-beta.2` (solo seguridad) está preparada y lo que describe esta página es la `5.0.0-beta.3`, sin publicar: compruébalo como dice [Instalación](#instalación). La beta.1 se publicó en npm a mano y no lleva procedencia que se pueda comprobar; una versión solo la lleva si sale del flujo de publicación, y se mira con `npm view fragua@beta dist.attestations`; los commits del historial no llevan firma |
| Revisión | **Sin revisión independiente.** Las verificaciones del repositorio son autoevaluaciones de agentes de Claude, y las especificaciones de esta beta siguen sin aprobar |
| Autoría | **La mayor parte del código y de los textos se escribió con asistentes de IA** (Claude, de Anthropic), bajo la dirección de la persona titular, que decide qué entra. Medido el 2026-12-06 sobre el commit `4498c8d0` de la rama de trabajo: 1238 de sus 1318 commits llevan la línea `Co-Authored-By: Claude`; es una cuenta de commits, no de líneas. No consta que una persona haya revisado el conjunto línea a línea |
| Plataforma de esta versión | **Windows 10 y 11 con Node ≥ 20 es la única plataforma admitida.** Todas las mediciones de esta versión son de Windows 11. Linux: **experimental** (se intenta no romperlo, sin promesa). macOS: **sin probar**. Idioma: solo español. Decisión en propuesta: [ADR-43](https://github.com/carlos060798/FORGE/blob/main/.sdd/arquitectura/ADR-43-alcance-de-esta-version-windows-y-espanol.md) |
| Suite de pruebas en Windows | El resultado de la última pasada completa, con su fecha, está en [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md). El criterio para publicar la beta (tres pasadas seguidas sin fallos) no consta cumplido: `docs/LISTA-PREVIA-BETA.md` (documento interno, no publicado) |
| Integración continua en Linux | Linux es experimental: **sin comprobar en verde sobre esta beta** y no se promete que lo esté. La última comprobación documentada está en [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md); no se muestra insignia de estado |
| Aislamiento con Docker real | Probado en **Windows** (Docker Desktop). **Sin probar** en Linux ni macOS |
| Coste | Tú eliges. Con **clave de API** es un gasto **aparte de tu suscripción** a la herramienta de código. Con **tu suscripción** (experimental, Claude Code o Codex) gasta el cupo de tu plan, no se mide en dinero y tiene tope de llamadas y tokens; revisa las condiciones de tu proveedor. El tope de Fragua (2 USD por sesión) es una estimación propia, no contrastada con ninguna factura, y con el ciclo no cubre las tareas que no son de código ([G-11](docs/PROBLEMAS-CONOCIDOS.md#g-11--con-el-ciclo-el-tope-de-gasto-no-cubre-las-tareas-que-no-son-de-código-abierto)): pon además un límite en la cuenta de tu proveedor. El camino ligero no usa clave |
| Modelos reales | **Ninguno está medido:** no hay tasa de éxito, tiempo ni gasto contrastado con una factura. Hubo ejecuciones sueltas con Anthropic en tareas pequeñas de JavaScript, Python y Go, y constan dos con Gemini por la vía compatible con OpenAI, transcritas a mano y no repetidas; no son una medición. **Sin probar** con OpenAI ni Ollama |
| Integraciones GitHub, GitLab y Jira | Probadas solo contra servidores simulados |
| Mantenimiento | Una persona. Sin plazos garantizados, salvo el acuse de recibo de un aviso de seguridad: 14 días naturales ([GOVERNANCE.md](GOVERNANCE.md), [SUPPORT.md](SUPPORT.md), [SECURITY.md](SECURITY.md)) |

## Para quién es y para quién no

Alcance provisional, pendiente de la persona titular (T-18 en [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)).

- **Herramientas objetivo:** Claude Code y Codex CLI, en Windows 10 u 11. Claude Code es la referencia; con Codex CLI 0.172.0 se comprobó, sin modelo, que descubre las skills, arranca el servidor MCP y registra los hooks. Ninguna de las dos está validada de principio a fin con un modelo: hay un solo recorrido completo registrado, con Claude Code y intervenciones a mano ([evidencia](docs/EVIDENCIA-DE-PRUEBAS.md)). Al guardián se le vio bloquear en sesiones sin interfaz, no en una interactiva.
- **Lo demás es experimental:** Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose y la variante genérica reciben su instalación, pero son experimentales o no se han probado en una sesión real. Linux es experimental y macOS está sin probar.
- **Es para** quien ya usa una de esas dos herramientas en una terminal, sabe leer la salida de unas pruebas y acepta que es una beta. El ciclo necesita un proveedor (clave de API, modelo local o, de forma experimental, tu suscripción), aprobar una especificación y saber leer sus veredictos. Docker es opcional.
- **No es para** producción ni para quien quiere crear una aplicación sin programar («no-code»). **Tampoco se recomienda para uso en una empresa:** no hay funciones de equipo, ni un modelo de amenazas, ni un mapa de flujo de datos; solo descripciones parciales en [docs/architecture.md](docs/architecture.md) y los límites conocidos de [SECURITY.md](SECURITY.md).
- **Si no programas:** no puedes construir algo con Fragua sin ayuda. Para una página web sencilla hay un camino más corto, sin Docker ni clave, en el que la página la escribe tu asistente de código y Fragua la revisa sin ejecutarla: [docs/CAMINO-LIGERO.md](docs/CAMINO-LIGERO.md). No se ha probado con personas, alguien tiene que ayudarte a instalarlo y no sustituye la revisión de una persona. Qué escribir en cada herramienta: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta).

## Requisitos

Antes de la primera orden:

| Requisito | Por qué |
|---|---|
| Windows 10 u 11 | Es la plataforma de referencia; las mediciones son de Windows 11. Linux es experimental y macOS está sin probar |
| Git | Para instalar desde el repositorio |
| Node ≥ 20 | Los hooks y la CLI. El guardián es un proceso de Node: **sin Node no se ejecuta**, y no hay modo de reserva en Bash. Con el registro sin intérprete que escribe `fragua init` para Claude Code, anclado a `${CLAUDE_PROJECT_DIR}`, un guardián movido o dañado **bloquea** (salida 2); que bloquee también un `node` ausente exige Claude Code 2.1.295 o posterior, y antes de la 2.1.139 ese registro no sirve. Un proyecto instalado antes conserva su orden hasta `fragua update` (`fragua doctor` lo señala). No está probado en una sesión real. «Falla cerrado» vale solo ante un evento ilegible, módulos que no cargan, copias antiguas de `shared/guardian-reglas.js` y un evento sin `tool_name`; el resto de límites está en [docs/hooks.md](docs/hooks.md) y [SECURITY.md](SECURITY.md). Ver [docs/runtime.md](docs/runtime.md) |
| Docker (opcional) | Solo si la especificación dice `pruebas_en: docker` (o no declara el campo) y para `fragua comprobar` y `fragua verificar`, que siempre lo necesitan. Con `pruebas_en: equipo`, que es lo que proponen las especificaciones nuevas, las pruebas corren en tu equipo, sin aislamiento |
| `ANTHROPIC_API_KEY` (u otra) en tu entorno | Solo para el ciclo con clave; se paga aparte de tu suscripción a la herramienta. Las claves nunca se leen del archivo del proyecto |
| Proyecto en JS/TS, Python o Go | Lenguajes cubiertos por el ciclo verificado |
| Una herramienta objetivo: Claude Code o Codex CLI | Ya instalada y con tu cuenta. `fragua init --integracion <clave[,clave]>`. Claude Code (el valor por compatibilidad si no se indica nada) recibe comandos, subagentes y hooks. Las demás reciben su variante; en Codex, Antigravity y opencode el guardián y el servidor MCP se registran sin pedirlo (`--sin-hooks` lo evita) y en el resto con `--con-hooks` y `--con-mcp`. Matriz y verificación por herramienta: [docs/ANFITRIONES.md](docs/ANFITRIONES.md) |

## Cómo se ve (salida real)

Copiada de la terminal, sin modelo, sin clave y sin Docker. «…» marca lo recortado o lo que cambia de una ejecución a otra; una prueba (`tests/textos-beta-publica.test.js`) repite cada orden y compara.

Sin la aprobación de una persona no se pasa de la especificación al plan. La respuesta es la de un proyecto que está en la etapa de especificación, con la especificación sin aprobar (en uno recién instalado la orden contesta otra cosa: que de `idea` no se salta a `plan`):

<!-- salida-real: paso-sin-aprobacion -->

```text
$ fragua step plan
✗ Guard bloqueó la transición: La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec
```

El guardián, cuando se le pregunta por una orden que enseñaría una clave:

<!-- salida-real: guardian-clave -->

```text
$ echo '{"tool_name":"Bash","tool_input":{"command":"echo $ANTHROPIC_API_KEY"}}' | fragua guardian evaluar
Fragua evitó esta acción (lectura de una variable de entorno sensible (clave, token o contraseña): el agente no necesita ver la clave para usarla).
…
Comando bloqueado: echo $ANTHROPIC_API_KEY
```

El ciclo completo con las pruebas en el equipo y el **proveedor de pruebas**, que responde un guion fijo: enseña la maquinaria, no lo que haría un modelo. Con Fragua recién instalado esa orden sola no da esta salida: hace falta un proyecto con `package.json` y orden de pruebas, ya en la etapa de código; la especificación con `pruebas_en: equipo` y su `tareas.json`, aprobados por ti; y el proveedor de pruebas pedido desde tu entorno (`FRAGUA_LLM_PROVIDER=stub`) con un guion de respuestas (`FRAGUA_STUB_GUION`). No necesita Docker ni clave. El proyecto y el guion de este ejemplo los monta `tests/fixtures/ciclo-guionizado.mjs`:

<!-- salida-real: ciclo-sin-modelo -->

```text
$ fragua run --tasks tareas.json
…
⚠  Pruebas en tu equipo, sin aislamiento: el código que escribe el modelo se ejecuta con tus permisos. Lo elegiste en la especificación (pruebas_en: equipo). Para aislarlo, pon pruebas_en: docker y vuelve a aprobarla.
❯ Motor: ciclo en tu equipo, sin aislamiento · sesión … · tope $2.00
…
✓ Pipeline completado: 1 tareas en …
⚠ *** SIN MODELO REAL / NO REAL MODEL: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***
```

## Prueba y opina

- **Sin clave ni gasto** (el documento se llama «en cinco minutos», pero nadie ha medido cuánto tarda): [docs/PROBAR-EN-5-MINUTOS.md](docs/PROBAR-EN-5-MINUTOS.md).
- **Qué es experimental, qué está probado y qué viene:** [docs/PLAN-DE-MEJORAS.md](docs/PLAN-DE-MEJORAS.md).
- **Tiempo hasta el primer verde:** sin medir (falta una medición en una máquina limpia con un modelo real). En tu proyecto, desde la carpeta que clonaste: `node scripts/medir-primer-verde.mjs --cwd <tu-proyecto>` lo calcula con tus registros locales.
- **Tu opinión:** [formulario de review de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md). Un fallo de seguridad no va ahí: [SECURITY.md](SECURITY.md).

## Cómo funciona

```
idea → discovery → ir → design → spec → [aprobación humana] → plan → tasks → code → done
```

Cada etapa deja un artefacto en `.sdd/` y se puede reanudar (`/sdd.implementar continuar`).

**Aprobación humana.** No se puede pasar de `spec` a `plan` sin `fragua aprobar spec`, que exige una terminal real y teclear un código; la transición comprueba además un registro del hash vigente de la spec, firmado con una clave local de tu equipo (un código HMAC que solo se comprueba con esa misma clave, no una firma que otra persona pueda validar). Esa comprobación se aplica en `fragua step` (`cli/runner.js`) y la máquina de estados se niega a pasar de `spec` a `plan` si quien la llama no aporta el verificador; no se ha verificado que ningún otro camino (por ejemplo, editar `.sdd/estado.json` a mano) quede cubierto por otro medio. Matiz honesto: eso prueba que alguien ejecutó la aprobación, **no** que la revisó, y un agente con el mismo usuario del sistema podría falsificarla. Existe `step --force --motivo` para saltarla y deja un evento firmado con esa misma clave local. Ver [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md).

**Ciclo verificado (por defecto en 5.0.0)** para tareas de código:

1. Un agente escribe pruebas que deben fallar antes de que exista el código.
2. Otro implementa y no puede tocar las pruebas.
3. Las pruebas corren donde elijas al escribir la especificación: en tu equipo (lo que propone el asistente si no eliges, **sin aislamiento**: el código generado se ejecuta con tus permisos) o en Docker sin red (`pruebas_en: docker`, que también es lo que pasa si la especificación no declara el campo). La elección vale cuando apruebas la especificación, y solo lo ejecutado en Docker se presenta como aislado.
4. Decide el código de salida de las pruebas, no un modelo.
5. Tope de gasto por sesión (2 USD por defecto) y pausa para que decidas cuando no puede terminar solo. El tope es una estimación propia, no contrastada con una factura, y no cubre las tareas que no son de código: [G-11](docs/PROBLEMAS-CONOCIDOS.md#g-11--con-el-ciclo-el-tope-de-gasto-no-cubre-las-tareas-que-no-son-de-código-abierto).

Guía: [ciclo-verificado.md](docs/ciclo-verificado.md). Qué falla y cómo recuperarse: [QUE-PASA-SI-FALLA.md](docs/QUE-PASA-SI-FALLA.md).

## Qué es agnóstico y qué no

Tres niveles, de más a menos independiente de la herramienta. **Ninguna herramienta está probada de extremo a extremo con un modelo en esta versión.** Con Codex CLI 0.172.0 y Gemini CLI 0.71.1 instalados se comprobó, sin modelo, que descubren las skills, arrancan o conectan el servidor MCP y registran los hooks; Antigravity, Cursor y las demás no se probaron ([docs/ANFITRIONES.md](docs/ANFITRIONES.md)).

| Nivel | Qué es | Estado fuera de Claude Code |
|---|---|---|
| **Motor** | `fragua run`, `resume`, `verificar`, el servidor MCP y la API HTTP. El ciclo verificado y el aislamiento con Docker | No depende de la herramienta de código: es la orden de terminal. Solo Anthropic está probado con llamadas reales, en ejecuciones sueltas; OpenAI y Ollama, contra servidores falsos |
| **Metodología** | Comandos, agentes y skills | Una fuente neutral y una variante por herramienta: Claude Code recibe comandos y subagentes; Gemini CLI, comandos `.toml`, skills y agentes; Codex, Antigravity y las demás, skills, roles `rol-*` y agentes nativos donde su formato está confirmado. Sin subagentes, un rol se ejecuta en la misma conversación |
| **Guardián** | Reglas que intentan bloquear comandos destructivos, lecturas de secretos y escrituras de agentes de solo lectura | Por hooks. En Claude Code, Codex, Antigravity y opencode `init` lo registra sin pedirlo; en Gemini CLI, Copilot, Cursor y Windsurf, con `--con-hooks`. Gemini CLI y Windsurf **fallan abiertos**; en Codex y Antigravity la herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar `node`, la acción pasa. Kiro, Zed y Goose no tienen guardián. Es una red de seguridad, no un límite: se puede esquivar y en Claude Code solo se le vio bloquear sin interfaz; en las demás herramientas no se ha visto |

Límites y problemática vigente fuera de Claude Code: [docs/limitations.md](docs/limitations.md). Cómo se usa en otra herramienta: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md).

## Instalación

Todo este apartado se ejecuta en una TERMINAL. `5.0.0-beta.1` se publicó en npm el 2026-12-07. Comprueba antes de instalar que el registro nombra este repositorio:

```bash
npm view fragua version
npm view fragua repository.url
```

- Si las dos responden y la dirección es `github.com/carlos060798/FORGE`, está publicado: `npm install -g fragua@beta`.
- Si responden con un error `E404`, el paquete **no está publicado**: instala desde el repositorio.
- Si la dirección es otra, ese paquete no es este: instala desde el repositorio.

No uses `npx forge`: descargaría otro paquete llamado `forge`. En PowerShell, si dice que la ejecución de scripts está deshabilitada, escribe `npm.cmd` y `fragua.cmd`.

Desde el repositorio (sirve esté publicado o no; instala la versión que haya en la rama principal, mírala con `fragua --version`):

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd <tu-proyecto>
fragua init          # ruta guiada (camino principal y diseño); detecta la herramienta por sus carpetas
# o elige: fragua init --integracion codex,gemini --con-hooks --con-mcp
fragua doctor        # comprueba Node, Docker, clave, hooks y proveedor
```

**Qué deberías ver:** `fragua doctor` repasa Node, Docker, la clave, los hooks y el proveedor y acaba con un apartado «Siguiente paso»; tu salida variará. Eso comprueba que las piezas están en su sitio; no prueba que tu herramienta ejecute los hooks ni que el ciclo funcione con un modelo.

`fragua init` sin opciones instala la ruta **guiada**: el camino principal en el menú `/` más el diseño (`/sdd.diseñar`, sus skills y sus roles), con una configuración corta, los seis agentes esenciales en nivel medio. `fragua init --ruta tecnico` lo instala todo. Subir la exigencia es aparte: `--modo mvp|producto`.

**Los modos `mvp` y `producto` (antes los presets `startup` y `enterprise`) nacen con requisitos sin cumplir:** exigen declarar una puerta de seguridad (`puertas.seguridad`, en `.sdd/sdd.config.yaml`) y probar en contenedor (Docker). Hasta declarar la puerta, `fragua run` y `fragua verificar` no dan nada por bueno, y `producto` aún no está soportado del todo. Para empezar, no subas el modo.

**Nombres:** el producto es *Fragua*; la orden de terminal es `fragua`; el estado vive en `.sdd/`. Variables `FRAGUA_*` (las `FORGE_*` antiguas se siguen leyendo). Detalle en [MIGRACION-5.0.md](docs/MIGRACION-5.0.md).

## Cómo se quita

```bash
fragua desinstalar              # en tu proyecto: solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)
```

`fragua desinstalar` borra del proyecto solo lo que reconoce como escrito por esta versión de Fragua; un archivo que cambiaste se deja y se lista. **No quita:** la carpeta `.sdd/` (especificaciones, decisiones y registros con tus datos), la instalación global (es la tercera línea), el plugin de Claude Code si lo instalaste como plugin (se quita desde Claude Code), la clave local de aprobaciones ni la clave de API de tu entorno. Detalle: [apartado 5 de la guía de equipo](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto); qué datos quedan y cómo se borran: [aviso de datos](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra).

## Primera tarea

En el CHAT de tu herramienta de código, en tu proyecto, en este orden; `fragua aprobar spec` va en una TERMINAL (los nombres son los de Claude Code; en otra herramienta la invocación cambia: ver [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)). Con un modelo real este recorrido gasta de tu clave o del cupo de tu plan y no está validado en ninguna herramienta:

```
/sdd.especificar "una idea en una frase"   →  fragua aprobar spec  (en una terminal)
/sdd.planificar
/sdd.tareas                                 →  fragua aprobar spec  (otra vez: firma el plan y las tareas)
/sdd.implementar                            →  ciclo de pruebas y código (equipo o Docker)
/sdd.estado
```

Es la misma primera orden que proponen `fragua init` y `fragua doctor`. Si prefieres que te guíen, `/forge "tu idea"` te lleva paso a paso.

Guía de una página, con qué hacer en cada pausa: **[docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md)**.

¿Quieres ver antes el recorrido, sin clave ni gasto? En la carpeta que clonaste: `npm run demostracion` (sin modelo real; el ciclo necesita Docker). [Qué enseña](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto).

## Qué incluye

| Pieza | Cantidad | Dónde |
|---|---|---|
| Agentes | 18 (el preset `lean` activa 6; el ciclo usa 3) | [docs/agents.md](docs/agents.md) |
| Comandos `/sdd.*` | 38 | [commands/](commands/) |
| Skills | 42 | [skills/](skills/), [docs/tools.md](docs/tools.md) |
| Hooks | Guardián, memoria, contexto y convenciones (`guardian/`) | [docs/hooks.md](docs/hooks.md), [docs/runtime.md](docs/runtime.md) |
| Proveedores LLM | Anthropic, OpenAI y compatibles, Ollama, Gemini, Stub (CI); experimental: `suscripcion-claude` y `suscripcion-codex` | [docs/configuration.md](docs/configuration.md) |

**Opcional (apagado por defecto):** servidor MCP (`fragua mcp`; para ponerlo en un servidor, [DESPLIEGUE.md](docs/DESPLIEGUE.md)), API HTTP local (`fragua api`), dashboard (`fragua ui`, `localhost:3001`) e **integraciones externas** con GitHub, GitLab y Jira Cloud (`fragua integraciones`). Ver [integraciones-externas.md](docs/integraciones-externas.md). Todos los subcomandos: [referencia-cli.md](docs/referencia-cli.md).

## Documentación

**Ruta recomendada:** la puerta que elegiste arriba y, si programas, [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md). Todo lo demás es referencia: se consulta cuando haga falta, organizado por lo que necesitas hacer. Índice completo, con la ruta en su primer apartado: [docs/0-INDICE.md](docs/0-INDICE.md). La documentación vigente es la de `docs/`: el sitio web de `docs-site/` no viaja en el paquete, conserva páginas marcadas como pendientes de actualizar y no se anuncia con esta beta.

| Necesito… | Tipo | Lee |
|---|---|---|
| Empezar | Tutorial | [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md), [getting-started.md](docs/getting-started.md), [EJEMPLO-API-REST.md](docs/EJEMPLO-API-REST.md) |
| Resolver una tarea concreta | Guía | [configuration.md](docs/configuration.md), [extending-forge.md](docs/extending-forge.md), [guia-anadir-proveedor.md](docs/guia-anadir-proveedor.md), [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md), [MIGRACION-5.0.md](docs/MIGRACION-5.0.md) |
| Consultar un dato exacto | Referencia | [referencia-cli.md](docs/referencia-cli.md), [api-reference.md](docs/api-reference.md), [api-http.md](docs/api-http.md), [servidor-mcp.md](docs/servidor-mcp.md), [GLOSARIO.md](docs/GLOSARIO.md) |
| Entender por qué es así | Explicación | [core-concepts.md](docs/core-concepts.md), [architecture.md](docs/architecture.md), [mapa-de-modulos.md](docs/mapa-de-modulos.md), [ciclo-verificado.md](docs/ciclo-verificado.md), decisiones en [.sdd/arquitectura/](https://github.com/carlos060798/FORGE/tree/main/.sdd/arquitectura) |

## Límites y lo que está comprobado

- Qué se sostiene ante un proyecto hostil, con la prueba automática de cada fila, y qué no: [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md). Sin revisión independiente ni validación con un modelo real; no dice que el código que escriba un modelo sea correcto.
- Límites conocidos y a quién afectan: [PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md), [limitations.md](docs/limitations.md).
- Qué escribe Fragua con datos tuyos (correo, nombre y usuario del sistema de quien aprueba), a dónde van el código y las instrucciones y cómo se borra: [aviso de datos](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra).
- Seguridad explicada sin jerga: [SEGURIDAD-PARA-NOTECNICOS.md](docs/SEGURIDAD-PARA-NOTECNICOS.md). Para reportar una vulnerabilidad: [SECURITY.md](SECURITY.md).

## Comunidad

| | |
|---|---|
| Contribuir | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Código de conducta | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) |
| Dónde pedir ayuda | [SUPPORT.md](SUPPORT.md) |
| Cómo se decide | [GOVERNANCE.md](GOVERNANCE.md) |
| Hacia dónde va | [docs/roadmap.md](docs/roadmap.md) |
| Versionado y cambios | [VERSIONING.md](VERSIONING.md), [CHANGELOG.md](CHANGELOG.md) |

## Licencia

MIT. Ver [LICENSE](LICENSE). Lo que viene de terceros (ideas, formatos, fuentes citadas y sus licencias) está en [CREDITOS-TERCEROS.md](CREDITOS-TERCEROS.md) y en [NOTICE](NOTICE).

**Sin afiliación.** Fragua es un proyecto independiente: no es un producto de ninguno de los proveedores y herramientas que nombra (Anthropic y Claude Code, OpenAI, Codex, Gemini y Gemini CLI, Antigravity, opencode, Copilot, Cursor, Windsurf, Kiro, Zed, Goose, Ollama y los demás), no está afiliado a ellos ni cuenta con su respaldo. Esos nombres y marcas son de sus titulares y aquí solo dicen con qué se puede usar Fragua.
