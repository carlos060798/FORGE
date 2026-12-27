# Inicio rápido

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> Tipo: Tutorial
> Última revisión: 2026-12-05 (instalación y estado de la beta); el resto, 2026-11-10 contra el commit 55a9dd9

> **Estado (2026-12-06): vigente; no se redujo a una remisión.** No repite [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md) (el recorrido paso a paso y sus pausas) ni [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md) (qué es): entre los documentos de entrada, solo aquí están los requisitos, la tabla de opciones de `fragua init` y el uso de `fragua doctor`. Contrastado el 2026-12-06: las opciones de `init` con la ayuda de `cli/index.js` y el perfil esencial (6 comandos, 6 agentes, 7 skills; revisado el 2026-12-09) con `core/instalacion/perfiles.js`. Otros documentos y pruebas lo citan (README, `tests/recorrido-usuario-nuevo.test.js`, `tests/textos-verdad-docs.test.js`). Si difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) o de [referencia-cli.md](referencia-cli.md), mandan esos. Desde el 2026-12-06, instalar, actualizar, quitar y los datos tienen página propia, que manda sobre los apartados de esta: [INSTALAR.md](INSTALAR.md), [ACTUALIZAR.md](ACTUALIZAR.md), [DESINSTALAR.md](DESINSTALAR.md) y [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md). Herramientas objetivo de esta beta: Claude Code y Codex CLI en Windows; las demás son experimentales.

La 5.0.0-beta.3 es una **beta pública experimental**: si la pruebas, [cuenta qué te pasó](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md).

Esta guía instala Fragua y explica qué hacen `fragua init` y `fragua doctor`. El recorrido de cinco comandos con sus pausas está en [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md) y no se repite aquí. Referencia de cada opción: [referencia-cli.md](referencia-cli.md).

## Requisitos

| Requisito | Para qué | Comprobación |
|---|---|---|
| Node.js ≥ 20 | Todo (`engines` de `package.json`) | `node --version` |
| Claude Code (u otra herramienta de código) | Los comandos `/sdd.*`. Con otra herramienta se instalan como skills (en Gemini CLI, también comandos); ninguna probada de extremo a extremo con un modelo: [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md) | `claude --version` |
| Docker en marcha | El ciclo verificado cuando la especificación dice `pruebas_en: docker` o no declara el campo (`fragua run`, `/sdd.implementar`); sin él sale con código 4. Con `pruebas_en: equipo` en una especificación que apruebas, las pruebas corren en tu equipo, sin aislamiento | `docker version` |
| `ANTHROPIC_API_KEY` en el entorno | Llamadas al modelo del ciclo | `fragua doctor` |
| Proyecto en JavaScript/TypeScript, Python o Go | Lenguajes que el ciclo sabe probar | [MIGRACION-5.0.md](MIGRACION-5.0.md) 2.2 |

Con Node ≥ 22.5 se usa `node:sqlite` para el almacén de decisiones; con menos, `doctor` lo avisa y se usa Markdown (`cli/comandos/doctor.js`).

## 1. Instalar

`5.0.0-beta.1` se publicó en npm el 2026-12-07. Solo si `npm view fragua version` responde con un número y `npm view fragua repository.url` nombra `carlos060798/FORGE`, instala con `npm install -g fragua@beta`. Si responde `E404`, no está publicado.

Desde el repositorio, que sirve esté publicado o no:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version   # 5.0.0-beta.3
```

La orden que instala el paquete es `fragua` (`bin` de `package.json`). Sin instalar globalmente: `node /ruta/a/FORGE/cli/index.js <orden>`.

## 2. Instalar en tu proyecto

```bash
cd /ruta/a/mi-proyecto
fragua init
```

Sin opciones, `fragua init` instala la ruta **guiada**. Parte del perfil esencial (seis comandos en el menú `/`: `forge`, `sdd.especificar`, `sdd.planificar`, `sdd.tareas`, `sdd.implementar`, `sdd.estado`; los 6 agentes activos de su configuración, que son los del preset **lean**; las 7 skills que esos comandos usan; y una configuración corta con los mismos valores que la completa). A eso le suma el diseño: `/sdd.diseñar`, sus roles y sus skills. `--ruta tecnico` trae todo. Fuente: `core/instalacion/perfiles.js`, ADR-24; ver [configuration.md](configuration.md#perfil-de-instalación-y-preset-lean-por-defecto).

| Opción | Efecto |
|---|---|
| `--ruta tecnico` | Instala los 38 comandos y todos los agentes y skills |
| `--preset startup` o `--preset enterprise` | Otro preset en vez de lean |
| `--template api-rest\|cli-tool\|saas-mvp` | Parte de una plantilla de IR, spec y configuración |
| `--integracion <clave[,clave]>` | Instala para otra herramienta (codex, gemini, antigravity, cursor, copilot…), o varias. Qué recibe y qué está probado: [ANFITRIONES.md](ANFITRIONES.md) |
| `--global` | Instala en tu carpeta personal (`claude`, `codex`, `gemini`, `antigravity`) |
| `--ui` | No copia nada: el panel viene con el paquete y se abre con `fragua ui` |

**`startup` y `enterprise` nacen con requisitos sin cumplir:** exigen declarar una puerta de seguridad (`puertas.seguridad`, en `.sdd/sdd.config.yaml`) y probar en contenedor (Docker). Hasta declarar la puerta, `fragua run` y `fragua verificar` no dan nada por bueno, y `enterprise` usa además un modo aún no soportado del todo. Para empezar, quédate con el preset por defecto.

`fragua update` vuelve a copiar el núcleo sin tocar `.sdd/`, `AGENTS.md`, `CLAUDE.md` ni `settings.json`. **Sí sobrescribe, sin avisar,** los comandos, agentes y skills de Fragua que hayas editado (observado el 2026-12-06 en Windows): [ACTUALIZAR.md](ACTUALIZAR.md).

## 3. Comprobar el entorno

```bash
fragua doctor
```

Revisa Node, la instalación del proyecto, `sdd.config.yaml`, los hooks, la clave, Docker (distingue «no instalado» de «no arrancado») y, si hay clave, hace una llamada mínima al modelo. Termina con una sección «Siguiente paso». Informa de problemas en pantalla pero **sale con código 0** aunque los haya (`docs/referencia-cli.md`, `doctor`): léelo, o usa `fragua doctor --estricto`, que sale con 1 si hay alguno. La llamada mínima al modelo es real: con clave en el entorno, cada `fragua doctor` es un gasto pequeño.

## 4. Primer uso

Abre Claude Code en el proyecto (con otra herramienta, instala con `--integracion <clave>` y sigue [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md)) y sigue [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md). La aprobación de la spec es obligatoria y se hace en una terminal real:

```bash
fragua aprobar spec
```

Te pide teclear un código que ves en pantalla. Sin ella no se puede planificar.

Si las pruebas corren en tu equipo (`pruebas_en: equipo`), la aprobación cubre también la configuración, las órdenes de prueba y las tareas: cuando ya existen las tareas, y antes de implementar, vuelve a ejecutar `fragua aprobar spec`. Con Docker también: la firma cubre el plan y las tareas, así que se firma de nuevo cuando existen.

## 5. Ver el estado y retomar

```bash
fragua status          # etapa del pipeline y transiciones
fragua logs --last 20  # consumo de tokens
fragua ui              # dashboard en http://localhost:3001 (solo lectura)
fragua resume          # retoma lo interrumpido o lo que espera tu decisión
```

Dentro de Claude Code: `/sdd.estado` e `/sdd.implementar continuar`. En otras herramientas, las mismas órdenes se invocan como skills (`sdd-estado`, `sdd-implementar`) con la sintaxis de cada una.

## Configuración

Fichero `.sdd/sdd.config.yaml`. Se consulta y cambia con `fragua config show|get|set|validate`. Las secciones que lee el ciclo (`motor`, `sandbox`, `presupuesto`…) exigen exactamente dos espacios de sangría. Referencia completa: [configuration.md](configuration.md).

## Siguiente

- [Qué es y sus límites](introduction.md)
- [Solución de problemas](TROUBLESHOOTING.md)
- [Conceptos](core-concepts.md) · [Agentes](agents.md)
