> English: [README.en.md](README.en.md) (traducción de este documento; si difieren, manda el español).

<div align="center">

# Fragua (antes FORGE)

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Es una **beta pública experimental**: [pruébala sin clave ni gasto](docs/PROBAR-EN-5-MINUTOS.md) y cuenta qué te pasó.

**Fragua es un framework de desarrollo guiado por especificaciones en español: una persona aprueba la especificación, otro rol escribe las pruebas, el veredicto lo da el código de salida y un tope de gasto limita las llamadas al modelo. Referencia: Claude Code en Windows; las demás herramientas son experimentales.**

[![Versión](https://img.shields.io/badge/versión-5.0.0--beta.4-blue)](CHANGELOG.md)
[![Licencia](https://img.shields.io/badge/licencia-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](package.json)

</div>

## Empieza aquí

> Fragua es una beta en español para Windows que no te deja dar por hecho un cambio hasta que tú apruebas lo que pediste y las pruebas pasan de verdad, con el gasto acotado. Puedes forzar un avance; queda a la vista.

En otras palabras: tu asistente de código (Claude Code o Codex) escribe, y Fragua comprueba. Elige tu entrada:

- **[No programo](#no-programo).** Quiero una página web sencilla, o entender qué me están construyendo. Paso a paso: [Quiero crear algo](docs/QUIERO-CREAR-ALGO.md).
- **[Programo](#programo).** Quiero saber si mis pruebas demuestran un cambio, o construir con especificación y pruebas. Paso a paso: [Quiero integrarlo en mi equipo](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) (todavía sin funciones de equipo: se usa persona por persona).

El recorrido completo, para las dos, tiene cinco pasos. **TERMINAL** es la ventana de órdenes; **CHAT**, la de tu asistente.

1. **Instalar** (TERMINAL): `fragua init` y `fragua doctor` ([Instalación](#instalación)).
2. **Definir** (CHAT): `/forge "tu idea"`. Prepara contigo la especificación, el plan y las tareas.
3. **Aprobar** (TERMINAL): `fragua aprobar spec`, tú, tras leer el resumen. Firmas todo junto, una sola vez; si después cambia algo de lo que aprobaste, tienes que aprobarlo otra vez.
4. **Construir** (CHAT): di que ya firmaste.
5. **Comprobar** (TERMINAL): `fragua pedido` y `fragua verificar` (este, con Docker).

**¿Dudas entre varios marcos?** [Comparación con Spec Kit, OpenSpec, Superpowers, BMAD y Kiro](docs/QUE-ES-FRAGUA.md#comparación-con-otros-marcos), con lo que Fragua pierde. **¿Cómo funciona por dentro?** [La arquitectura en cuatro diagramas](docs/architecture.md#la-arquitectura-en-cuatro-diagramas).

**¿Tienes 20 minutos?** [Prueba Fragua y cuéntame](docs/PROBAR-EN-5-MINUTOS.md#tareas-de-20-minutos): tres tareas para quien no programa y tres para quien programa. Qué trae esta versión: [notas de la 5.0.0-beta.4](docs/ACTUALIZAR.md#qué-trae-la-beta4).

> **En Windows, antes de copiar órdenes:** PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` y `fragua.cmd`, o usa el **Símbolo del sistema** (búscalo como `cmd` en el menú Inicio). No hace falta cambiar la seguridad de tu equipo.

## No programo

**Qué puedes hacer hoy.** Una **página web sencilla**: la escribe tu asistente y Fragua la revisa. Se llama camino ligero y no pide firma, clave ni Docker. Un **programa** con cuentas, datos o pagos necesita a alguien que programe a tu lado: Fragua te ayuda a acordar qué se construye y a ver qué se comprobó, no sustituye a esa persona.

Después de [instalar](docs/QUIERO-CREAR-ALGO.md), en la carpeta de tu página:

| Quieres… | Dónde | Qué escribes |
|---|---|---|
| Contar tu idea | CHAT | `/forge` y lo que quieres, con tus palabras |
| Verla | TERMINAL | `fragua abrir` |
| Saber si tiene errores | TERMINAL | `fragua comprobar-sitio` |
| Responder lo que solo puede mirar una persona | TERMINAL | `fragua comprobar-sitio --responder`: pregunta una por una y pide un solo código |
| Guardar un punto y volver a él | TERMINAL | `fragua versiones guardar "Con fotos"` y `fragua volver 1` |
| Prepararla para internet | TERMINAL | `fragua preparar-publicacion`: deja una carpeta limpia y te dice los pasos; no publica |
| Saber qué toca ahora | TERMINAL | `fragua` |

**En un programa**, antes de firmar ves un resumen en lenguaje claro: qué se va a construir y qué no, qué tocará en tu equipo, cuánto puede gastar y qué quedará sin comprobar. Al terminar, `fragua pedido` compara lo que pediste con lo que se comprobó. Si algo se detiene, dice qué pasó, por qué y qué hacer.

**Qué necesitas:** Windows 10 u 11, [Node.js](https://nodejs.org) 20 o posterior, y Claude Code o Codex instalado con tu cuenta. La primera vez, pide ayuda a alguien que maneje la terminal: instalar es lo más difícil.

**Cuánto cuesta:** Fragua es gratis. Tu asistente puede ser de pago, y lo que gastes hablando con él no lo cuenta ni lo limita Fragua. Un programa gasta además tu clave o el cupo de tu plan: [lo que cuesta construir](#lo-que-cuesta-construir).

**Qué no garantiza:** que lo hecho esté bien, sea seguro o se vea bien en tu móvil. **No se ha probado con personas que no programan.** No prometemos que puedas hacerlo sin ayuda ni que el resultado sirva para un negocio real.

## Programo

**Empieza por un cambio que ya tienes.** Sin especificación, sin `fragua init` y sin clave, en la carpeta de un proyecto en JavaScript, TypeScript, Python o Go:

```bash
fragua comprobar
```

Responde **DEMOSTRADO** o qué falta. Demostrado quiere decir tres cosas: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito. Si el cambio borró o saltó pruebas, o si notan menos de la mitad de los errores, termina con 1. No usa ningún modelo: no gasta.

- **Necesitas** git, Docker en marcha y pruebas con `node --test`, jest, vitest, pytest, unittest o `go test`. Las pruebas corren sin red, normalmente en un solo contenedor para todo el examen.
- **¿Sin Docker?** `fragua comprobar --sin-aislar` da el mismo examen en tu equipo, **con tus permisos y con red**. Lo decides tú cada vez, con un código; un agente no puede salvo que hayas aprobado `pruebas_en: equipo`.
- **Dependencias:** las versiones de tu archivo de bloqueo de npm, pnpm, Yarn, Bun, uv o Poetry, o un `requirements.txt`. Admite repositorios con varios paquetes de Node. [Qué no admite](docs/PROBLEMAS-CONOCIDOS.md#c-13--qué-proyectos-no-cubre-abierto).
- **Al terminar tu asistente:** `fragua update --comprobar-al-terminar` hace que Claude Code o Codex reciban el cambio de vuelta si falla o no está demostrado, tres veces como mucho. Apagado por defecto y sin probar en una sesión real.

No dice que el código haga lo que pediste. Cómo elige la referencia y qué significa cada aviso: [referencia de `comprobar`](docs/referencia-cli.md#comprobar).

**Después, construye con especificación.** Tu asistente la prepara, tú la apruebas y `fragua run` ejecuta el ciclo: un rol escribe pruebas que deben fallar, otro implementa sin poder tocarlas y decide el código de salida.

- **Sin tocar tu carpeta:** `fragua run --copia` trabaja en una rama propia de Git; `fragua copia` enseña qué cambió, y tú lo traes o lo descartas.
- **Si se corta:** `fragua resume` retoma donde estaba. **Si falta un dato:** `fragua resume --nota "<dato>"`.
- **Qué no notan tus pruebas:** al terminar ves cuántos errores puestos a propósito pasaron inadvertidos, y en qué línea.
- **Un resultado acordado antes del cambio:** con `fragua ejemplos` firmas qué tiene que salir con unos datos, en JavaScript, TypeScript o Python; si el código no lo da, no se aprueba.
- **Un fallo pequeño, sin plan ni tareas:** `fragua defecto`. Solo se cierra con una prueba que falla antes del arreglo y pasa después, y con tu firma.
- **Qué rige hoy:** `fragua vigente` reúne por áreas los requisitos de lo que cerraste y aprobaste. No comprueba que el código los siga cumpliendo.
- **Lo pedido, criterio a criterio:** `fragua pedido`. Con `--probar` usa la aplicación en tu Chrome o Edge, sin ventana.

**Qué necesitas:** Windows 10 u 11, Node 20 o posterior, Git, Claude Code o Codex CLI, y un proveedor para construir (clave de API, modelo local o, de forma experimental, tu suscripción). Docker, para aislar las pruebas y para `comprobar` y `verificar`. Más: [requisitos](docs/INSTALAR.md#requisitos).

**Qué no garantiza:** que el código sea correcto o seguro: solo que pasan esas pruebas. No hay tasa de éxito, tiempos ni gasto medidos con un modelo real. El guardián, que intenta frenar órdenes peligrosas de tu asistente, es una red de seguridad y se puede esquivar; en Codex y Antigravity la herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar `node`, la acción pasa ([detalle](docs/hooks.md)).

## Modos

| Modo | Qué hace | Qué necesita | Estado |
|---|---|---|---|
| Camino ligero | `fragua comprobar-sitio` revisa una página sin ejecutarla | Sin clave ni Docker | Sin probar con personas |
| Solo comprobar | `fragua comprobar` mira si las pruebas demuestran el cambio; `fragua verificar` solo las ejecuta. Vale para un proyecto hecho con [cualquier método](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#6-comprobar-un-proyecto-hecho-con-otro-método) | Docker (`comprobar`, también con `--sin-aislar`); sin modelo | Probado con casos pequeños, no en proyectos reales |
| Construir con tu clave de API | El ciclo verificado | La clave del proveedor en tu entorno | Solo hay ejecuciones sueltas con modelo real |
| Construir con tu suscripción | El ciclo usa Claude Code o Codex | Tu sesión iniciada y tu permiso: `fragua config set llm.provider suscripcion-claude` | Experimental |
| Verlo sin modelo | `npm run demostracion` recorre el camino; `node scripts/demostracion-rojo-verde.mjs` enseña el rojo, el bloqueo y el verde | Docker y el repositorio clonado; sin clave | Respuestas fijas: no dice nada de un modelo |

Por dentro el trabajo se reparte en cinco funciones: definir, diseñar, planear, construir y verificar. No hace falta saber cómo se llama cada ayudante. Ejemplos completos: [casos de uso](docs/CASOS-DE-USO.md).

### Lo que cuesta construir

- **Con clave de API** pagas por uso, **aparte de tu suscripción** a la herramienta. Tope de Fragua: 2 USD por sesión.
- **Con tu suscripción** gastas el cupo de tu plan; no se mide en dinero. Tope: 60 llamadas y 600.000 tokens por proyecto y día, y la última llamada puede pasarse.
- **Antes de firmar y de construir** ves una estimación: llamadas previstas, tope y, con la suscripción, si cabe hoy. Al llegar al tope se detiene y guarda lo hecho.
- El importe es una estimación propia, no contrastada con ninguna factura ([G-11](docs/PROBLEMAS-CONOCIDOS.md#g-11--con-el-ciclo-el-tope-de-gasto-no-cubría-las-tareas-que-no-son-de-código-corregido)). Pon además un límite en la cuenta de tu proveedor.
- Una referencia: el único recorrido completo registrado, una aplicación de notas, gastó 874.436 tokens ([cómo fue](docs/TUTORIAL-SISTEMA-DE-NOTAS.md)); con el tope de hoy pediría dos días. El camino ligero no usa clave.

## Cómo se ve (salida real)

Copiada de la terminal, sin modelo y sin clave. «…» marca lo recortado o lo que cambia de una ejecución a otra; una prueba (`tests/textos-beta-publica.test.js`) repite cada orden y compara. El primer ejemplo necesita Chrome, Edge o Chromium; el segundo, Docker.

Una página de ejemplo que dice «Guardado» y pierde el dato al volver a abrirla:

<!-- salida-real: pedido-no-cumple -->

```text
$ fragua pedido --probar
Probando 1 criterio(s) en …, sin ventana. Puede tardar un par de minutos.
…
Lo que pediste y lo que se comprobó: 0 comprobados, 1 no cumple, 0 para mirarlo tú, 1 sin comprobar.
  ✗ NO CUMPLE  Lo que apunto sigue ahí al volver a abrir la página.
      Al volver a abrir la página, «Comprar pan …» ya no está. La aplicación había mostrado «Guardado», pero no lo había guardado.
…
  · SIN COMPROBAR  Puedo borrar una tarea.
      Ninguna prueba lo comprueba.
```

Un cambio de una línea, con su prueba:

<!-- salida-real: comprobar-demostrado -->

```text
$ fragua comprobar
…
DEMOSTRADO: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito.
Comparado con: HEAD, el último commit (tienes cambios sin confirmar)
Código cambiado: src/total.js
Pruebas que lo demuestran: tests/total.test.js: total
Errores puestos a propósito: detectan 1 de 1
```

Un proyecto en la etapa de especificación que intenta seguir sin tu aprobación:

<!-- salida-real: paso-sin-aprobacion -->

```text
$ fragua step plan
✗ Todavía no se puede pasar a ese paso.
  Por qué: Falta algo de lo anterior. La spec debe aprobarse antes de planificar (se aprueba con fragua aprobar spec).
  Qué hacer: En Claude Code, pide /forge para preparar el plan y las tareas: después lo firmas todo junto, una sola vez.
```

Más: el guardián, en [probar sin clave ni gasto](docs/PROBAR-EN-5-MINUTOS.md#4-pregunta-al-guardián), y el ciclo completo con respuestas fijas, en [la misma guía](docs/PROBAR-EN-5-MINUTOS.md#si-programas-el-ciclo-completo-sin-modelo).

## Instalación

**Qué versión instalas.** Esta página describe la 5.0.0-beta.4 (2026-12-31). `npm view fragua dist-tags` dice cuál da npm.

| Vía | Versión | Qué cambia |
|---|---|---|
| npm: `npm install -g fragua@beta` | La última beta | Lo que describe esta página. Si `fragua --version` responde `5.0.0-beta.3`, actualiza: esa no tiene `abrir`, `pedido`, `ejemplos`, `defecto`, `vigente`, `versiones`, `copia` ni `--sin-aislar` |
| Repositorio (abajo) | La de la rama que descargues | Puede ir por delante de npm |

Mira cuál tienes con `fragua --version`. **Si responde `5.0.0-beta.1`, no la uses:** tiene un [problema de seguridad](SECURITY.md#carpetas-ajenas); instala la de npm.

Todo este apartado va en una TERMINAL. Antes de instalar desde npm, comprueba que el registro nombra este repositorio:

```bash
npm view fragua version
npm view fragua repository.url
```

- Si responden y la dirección es `github.com/carlos060798/FORGE`: `npm install -g fragua@beta`.
- Si responden `E404` (no está publicado) o la dirección es otra, instala desde el repositorio.

Desde el repositorio:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
```

Y después, en tu proyecto:

```bash
cd <tu-proyecto>
fragua init          # pregunta si quieres una página o un programa; para Codex: --integracion codex
fragua doctor        # comprueba Node, Docker, el proveedor y lo instalado, y dice el siguiente paso
```

Eso comprueba que las piezas están en su sitio, no que tu asistente las use bien. Hay también un [instalador de doble clic para Windows](docs/INSTALAR.md#sin-terminal-doble-clic-windows), sin firmar y sin probar en un equipo recién instalado. Las demás vías, qué escribe y cada requisito: [INSTALAR.md](docs/INSTALAR.md). No uses `npx forge`: descargaría otro paquete.

`fragua init` instala la ruta **guiada**, con lenguaje claro; `fragua init --ruta tecnico` lo instala todo.

**Los modos `mvp` y `producto` (antes los presets `startup` y `enterprise`) nacen con requisitos sin cumplir:** exigen declarar una puerta de seguridad (`puertas.seguridad`, en `.sdd/sdd.config.yaml`) y probar en Docker. Para empezar, no subas el modo.

## Primera tarea

En el CHAT de tu herramienta, en tu proyecto; `fragua aprobar spec` va en una TERMINAL. Los nombres son los de Claude Code; en Codex, `$forge` ([otras herramientas](docs/USO-EN-OTRAS-HERRAMIENTAS.md)). Gasta de tu clave o del cupo de tu plan:

```
/forge "una idea en una frase"   →  fragua aprobar spec  (en una terminal, una sola vez)   →  «ya firmé»
```

Si programas y prefieres llevar cada paso (`fragua init --ruta tecnico`), firmas dos veces:

```
/sdd.especificar "una idea en una frase"   →  fragua aprobar spec  (en una terminal)
/sdd.planificar
/sdd.tareas                                 →  fragua aprobar spec  (otra vez: firma el plan y las tareas)
/sdd.implementar                            →  ciclo de pruebas y código (equipo o Docker)
/sdd.estado
```

Qué hacer en cada pausa: [primeros pasos](docs/PRIMEROS-15-MINUTOS.md) y [qué pasa si falla](docs/QUE-PASA-SI-FALLA.md).

## Cómo se quita

```bash
fragua desinstalar              # en tu proyecto: solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)
```

Borra solo lo que reconoce como escrito por Fragua. **No quita** la carpeta `.sdd/` (especificaciones, decisiones y registros con tus datos), el plugin de Claude Code, la clave local de aprobaciones ni tus claves de API. Detalle: [apartado 5 de la guía de equipo](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto) y [aviso de datos](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra).

## Estado: qué está probado y qué no

No es una versión estable. Cifras, fechas y commits: [ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md), que manda si algo difiere.

| Qué | Estado |
|---|---|
| Plataforma | **Windows 10 y 11 con Node ≥ 20 es la única plataforma admitida**; todas las mediciones son de Windows 11. Linux: experimental. macOS: **sin probar** |
| Herramientas | Objetivo: Claude Code y Codex CLI. Las demás son experimentales o no se han probado en una sesión real. **Ninguna** está probada de principio a fin con un modelo en esta versión ([qué se comprobó en cada una](docs/ANFITRIONES.md)) |
| Personas | **No se ha probado con personas ajenas al proyecto**, tampoco con quien no programa |
| Modelos reales | Solo ejecuciones sueltas en tareas pequeñas. Lo nuevo de la beta.4 (resumen, estimación, notas, copia, pasos en el navegador) se ha probado con respuestas fijas, no con un modelo |
| Servicios | GitHub, GitLab y Jira, solo contra servidores simulados. Los pasos para publicar en internet salen de la documentación de cada servicio y no se han seguido |
| Revisión | **Sin revisión independiente.** Las verificaciones son autoevaluaciones de asistentes de IA, y las especificaciones de esta beta siguen sin aprobar |
| Autoría | **La mayor parte del código y de los textos se escribió con asistentes de IA** (Claude, de Anthropic), bajo la dirección de la persona titular. Medido el 2026-12-06 sobre el commit `4498c8d0`: 1238 de 1318 commits llevan la línea `Co-Authored-By: Claude`. No consta que una persona haya revisado el conjunto línea a línea |
| Mantenimiento | Una persona, sin plazos garantizados ([SUPPORT.md](SUPPORT.md)) |

**No es para** producción ni para una empresa que necesite garantías: no hay funciones de equipo ni un modelo de amenazas. Tiempo hasta el primer verde: sin medir; `node scripts/medir-primer-verde.mjs --cwd <tu-proyecto>`, desde el repositorio clonado, lo calcula con tus registros.

## Cómo funciona

**Qué resuelve.** Un asistente de código escribe rápido, pero se examina a sí mismo. Fragua separa los papeles: el asistente propone, las pruebas dicen si pasan y la persona acuerda y decide. Problema a problema, con lo que queda sin resolver: [qué ataca](docs/QUE-ES-FRAGUA.md#qué-problema-ataca). Por dentro: [la arquitectura en cuatro diagramas](docs/architecture.md#la-arquitectura-en-cuatro-diagramas).

```
idea → discovery → ir → design → spec → [aprobación humana] → plan → tasks → code → done
```

Fragua propone un recorrido de una idea a código con sus pruebas, pasando por una especificación que **una persona aprueba** antes de que se escriba nada. Límite de esa aprobación: prueba que alguien ejecutó la orden en una terminal con la clave local de ese equipo; no prueba quién revisó la especificación, no se puede comprobar en otro equipo ni sirve de prueba ante un tercero, y no es evidencia de control interno ([detalle](docs/ciclo-verificado.md#qué-prueba-tu-aprobación)).

**El veredicto lo da el código de salida de las pruebas, no la opinión de un modelo.** Las pruebas corren donde elijas en la especificación: en tu equipo, **sin aislamiento** (el código generado corre con tus permisos; es lo que propone el asistente si no eliges), o en Docker sin red (`pruebas_en: docker`). Todo queda en `.sdd/`, dentro de tu proyecto. El motor no depende de la herramienta de código: [qué cambia en cada una](docs/ANFITRIONES.md#qué-depende-de-la-herramienta-y-qué-no).

| Pieza | Cantidad | Dónde |
|---|---|---|
| Agentes | 18 agentes (el preset `lean` activa 6; el ciclo usa 3) | [docs/agents.md](docs/agents.md) |
| Comandos `/sdd.*` | 38 | [commands/](commands/) |
| Skills | 42 | [skills/](skills/), [docs/tools.md](docs/tools.md) |
| Hooks | Guardián, memoria, contexto y convenciones (`guardian/`) | [docs/hooks.md](docs/hooks.md), [docs/runtime.md](docs/runtime.md) |
| Proveedores LLM | Anthropic, OpenAI y compatibles, Ollama, Gemini, Stub (CI); experimental: `suscripcion-claude` y `suscripcion-codex` | [docs/configuration.md](docs/configuration.md) |

**Opcional (apagado por defecto):** servidor MCP (`fragua mcp`, [en un servidor](docs/DESPLIEGUE.md)), API HTTP local (`fragua api`), panel (`fragua ui`), [integración continua](docs/verificar-en-ci.md) e [integraciones con GitHub, GitLab y Jira](docs/integraciones-externas.md).

## Documentación

**Ruta recomendada:** la entrada que elegiste arriba y, si programas, [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md). Todo lo demás es referencia: [índice completo](docs/0-INDICE.md). La documentación vigente es la de `docs/`: el sitio web de `docs-site/` no viaja en el paquete; se puso al día el 2026-12-31 y, si algo difiere, manda `docs/`.

- **Entender:** [qué es Fragua](docs/QUE-ES-FRAGUA.md), [sin jerga](docs/PARA-NO-TECNICOS.md), [conceptos](docs/core-concepts.md), [arquitectura](docs/architecture.md), [módulos](docs/mapa-de-modulos.md), [ciclo verificado](docs/ciclo-verificado.md) y [decisiones](https://github.com/carlos060798/FORGE/tree/main/.sdd/arquitectura).
- **Consultar:** [órdenes](docs/referencia-cli.md), [configuración](docs/configuration.md), [API](docs/api-reference.md), [API HTTP](docs/api-http.md), [servidor MCP](docs/servidor-mcp.md) y [glosario](docs/GLOSARIO.md).
- **Resolver:** [problemas frecuentes](docs/TROUBLESHOOTING.md), [primeros usos](docs/getting-started.md), [ampliar Fragua](docs/extending-forge.md), [añadir un proveedor](docs/guia-anadir-proveedor.md) y [migrar desde FORGE](docs/MIGRACION-5.0.md).
- **Límites:** [garantías y límites](docs/GARANTIAS-Y-LIMITES.md), [problemas conocidos](docs/PROBLEMAS-CONOCIDOS.md), [limitaciones](docs/limitations.md), [plan de mejoras](docs/PLAN-DE-MEJORAS.md) y [seguridad sin jerga](docs/SEGURIDAD-PARA-NOTECNICOS.md).

## Comunidad y licencia

**Tu opinión es lo que más falta:** [formulario de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md). Un fallo de seguridad no va ahí: [SECURITY.md](SECURITY.md). También: [contribuir](CONTRIBUTING.md), [conducta](CODE_OF_CONDUCT.md), [ayuda](SUPPORT.md), [cómo se decide](GOVERNANCE.md), [hacia dónde va](docs/roadmap.md), [versionado](VERSIONING.md) y [cambios](CHANGELOG.md).

MIT ([LICENSE](LICENSE)). Lo que viene de terceros está en [CREDITOS-TERCEROS.md](CREDITOS-TERCEROS.md) y en [NOTICE](NOTICE).

**Sin afiliación.** Fragua es un proyecto independiente: no es un producto de ninguno de los proveedores y herramientas que nombra (Anthropic y Claude Code, OpenAI, Codex, Gemini y Gemini CLI, Antigravity, opencode, Copilot, Cursor, Windsurf, Kiro, Zed, Goose, Ollama y los demás), no está afiliado a ellos ni cuenta con su respaldo. Esos nombres y marcas son de sus titulares y aquí solo dicen con qué se puede usar Fragua.
