# Instalar Fragua

> **Fragua es experimental.** Es una beta pública experimental hecha por una sola persona. No la uses en producción ni sobre código que no puedas perder.

> Tipo: Guía
> Última revisión: 2026-12-06. Las órdenes de esta página se ejecutaron ese día en Windows 11 con Node 24.20, en carpetas temporales nuevas, con la orden `fragua` puesta en el PATH mediante un atajo `.cmd` que apunta al repositorio clonado. **No se ejecutó** `npm install -g`, ni la instalación desde un archivo `.tgz`, ni nada en Linux o macOS: eso está marcado abajo como «no verificado».

Esta página instala la orden `fragua` en tu equipo y la prepara en un proyecto. Qué es Fragua y qué no hace: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md). Estado real: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## Requisitos

| Requisito | Para qué | Cómo comprobarlo |
|---|---|---|
| Windows 10 u 11 | Es la plataforma de referencia de esta beta. Lo ejecutado para esta página fue en Windows 11; Linux es experimental y macOS no se ha probado | — |
| Node.js 20 o superior | Todo (`engines` de `package.json`: `>=20.0.0`) | `node --version` |
| Git | Clonar el repositorio (vía B; la 5.0.0-beta.1 está en npm desde el 2026-12-07, lo de la beta.3 aún no). Además, `fragua init` solo añade líneas a `.gitignore` y `.gitattributes` si el proyecto es un repositorio de Git | `git --version` |
| Claude Code o Codex CLI | Son las dos herramientas objetivo de esta beta. Las demás claves de `--integracion` son experimentales o no se han probado en una sesión real | `claude --version` o `codex --version` |
| Una clave de API de un proveedor de modelos | **Solo** para `fragua run`, `fragua resume` y `fragua probar-modelo`. Se paga aparte de la suscripción de tu herramienta. En su lugar puedes elegir tu suscripción (experimental): `fragua config set llm.provider suscripcion-claude` o `suscripcion-codex`. Instalar, diagnosticar y `fragua comprobar-sitio` no la necesitan | `fragua doctor` |
| Docker (opcional) | Para `fragua comprobar` y `fragua verificar`, siempre; en el ciclo, solo si una especificación dice `pruebas_en: docker` o no declara el campo | `docker version` |

## Dónde se escribe cada orden

- **TERMINAL:** PowerShell o el Símbolo del sistema (`cmd`). Todas las órdenes de esta página van ahí.
- **CHAT de la herramienta:** las órdenes `/sdd.*` y `/forge` (en Codex, `$forge` y `$sdd-*`) no son de terminal. Esta página no usa ninguna.

> **En Windows, antes de copiar órdenes:** con la configuración que trae Windows, PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` donde dice `npm` y `fragua.cmd` donde dice `fragua`, o usa el **Símbolo del sistema**. No hace falta cambiar la seguridad de tu equipo.

## 1. Instalar la orden `fragua`

Hay tres vías. Las tres dejan la misma orden; elige una.

### Vía A: desde npm, cuando el paquete exista

**Dónde:** TERMINAL.

`5.0.0-beta.1` se publicó en npm el 2026-12-07. Comprueba antes de instalar que el registro nombra este repositorio:

```bash
npm view fragua version
npm view fragua repository.url
```

- Si la primera responde con un número y la segunda nombra `carlos060798/FORGE`: `npm install -g fragua@beta`.
- Si responden `E404`, no está publicado: usa la vía B. Un paquete con ese nombre que no nombre ese repositorio no es este proyecto: no lo instales.

No verificado: esta vía no se pudo ejecutar para esta página.

### Vía B: desde el repositorio clonado

**Dónde:** TERMINAL. Línea por línea:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
```

**Qué deberías ver:** `npm install` descarga las dependencias (la descarga depende de tu conexión) y `npm install -g .` termina sin errores. Tu salida variará.

Instalada así, la orden usa la carpeta `FORGE`: **no la borres ni la muevas** mientras uses Fragua. No verificado en esta revisión: `npm install -g .` no se ejecutó para escribir esta página; lo que se ejecutó fue la misma CLI (`cli/index.js`) a través de un atajo `.cmd`.

### Vía C: desde un archivo `.tgz`

**Dónde:** TERMINAL, dentro de la carpeta `FORGE` clonada.

```bash
npm pack
npm install -g ./fragua-5.0.0-beta.3.tgz
```

`npm pack` crea el archivo `fragua-<versión>.tgz` con lo que viaja en el paquete; después de instalarlo, la orden ya no depende de la carpeta `FORGE`. **No verificado:** ninguna de las dos líneas se ejecutó para esta página. El proyecto tiene un guion (`scripts/pruebas-independientes.mjs`) que empaqueta e instala el `.tgz` en una carpeta de prueba, no de forma global.

### Sin instalar nada global

Cualquier orden de esta documentación funciona escribiendo `node <ruta de la carpeta FORGE>/cli/index.js` donde dice `fragua`. Vale para la terminal, **no** para lo que tu herramienta llama por su nombre (ver «Si `fragua` no está en el PATH»).

## 2. Verificar la instalación

**Dónde:** TERMINAL, en cualquier carpeta.

```bash
fragua --version
```

**Qué deberías ver:** una sola línea con la versión (el 2026-12-06, `5.0.0-beta.3`). Tu salida variará con la versión.

**Esto comprueba** que la terminal encuentra la orden y que Node la ejecuta. **No prueba** que tu herramienta de código la encuentre: una aplicación de escritorio puede tener un PATH distinto del de tu terminal.

## 3. Preparar un proyecto

**Dónde:** TERMINAL, en la carpeta de tu proyecto. Hazlo con el control de versiones limpio, para ver qué archivos añade.

```bash
fragua init
```

Para Codex CLI: `fragua init --integracion codex`. Varias a la vez: `--integracion claude,codex`. En una terminal pregunta primero si quieres una página sencilla o un programa (Intro = programa).

**Qué deberías ver:** un recuadro con el nombre, una línea «Modo: PROYECTO», una lista de líneas con `✓` (hooks del guardián, skills, comandos, agentes, servidor MCP declarado, `.sdd/`, `AGENTS.md`) y avisos con `⚠` seguidos de una línea «Qué hacer:». Con `--integracion` sale además el resumen de lo instalado para esa herramienta. En una terminal termina con un recuadro «Fragua instalado» y tu hoja de ruta. Tu salida variará: las rutas son las de tu equipo.

Dos avisos salen siempre y no son un fallo:

- «`fragua` debe estar instalado y en el PATH (…)»: lo necesita el servidor MCP declarado.
- «Aprobación pendiente: …»: el servidor MCP (y, en Codex, los hooks) los apruebas tú dentro de la herramienta.

Qué escribe `fragua init` sin opciones, observado el 2026-12-06 en una carpeta con `git init` recién hecho:

| Herramienta | Carpetas y archivos |
|---|---|
| Claude Code (`fragua init`) | `.claude/` (camino principal y diseño: comandos, agentes, skills, hooks y `settings.json`), `.mcp.json`, `.claudeignore`, `CLAUDE.md`, `AGENTS.md`, `.sdd/` |
| Codex CLI (`fragua init --integracion codex`) | `.agents/skills/` (skills propias, de comandos y de roles), `.codex/` (agentes, `hooks.json`, `config.toml`), `.fragua/guardian/` (copia del guardián), `AGENTS.md`, `.sdd/` |
| Las dos, solo en un repositorio de Git | 7 líneas en `.gitignore` (archivos locales de cada persona) y líneas en `.gitattributes` (para que Git no cambie el fin de línea de la copia del guardián) |

Es la ruta **guiada**: el perfil esencial más el diseño. Todo (38 comandos, 18 agentes, 42 skills): `fragua init --ruta tecnico`. Las opciones, en [getting-started.md](getting-started.md) y en `fragua init --help`.

## 4. Diagnosticar

**Dónde:** TERMINAL, en la carpeta del proyecto.

```bash
fragua doctor
```

En un terminal sale un resumen de una pantalla: la instalación, el guardián, las dos formas de usar Fragua (comprobar lo que escribe tu asistente, que no necesita proveedor, y construir con el motor, que sí), Docker, los primeros avisos y el siguiente paso. `fragua doctor --detalle` enseña todo lo comprobado, y es lo que sale cuando la salida va a un archivo, a otra orden o a integración continua. Si estás en una subcarpeta del repositorio, avisa y dice cuál es la raíz.

**Qué deberías ver con `--detalle`:** una lista por apartados («Instalación en el proyecto actual», «Verificando hooks», «Verificando la orden fragua», «Verificando el aislamiento», «Diagnosticando conexión con el LLM»), una línea final «Diagnóstico OK — sin problemas críticos» o «N problema(s) detectado(s). Revisa arriba.», y la sección «Siguiente paso». Tu salida variará.

**Lo que comprueba:** Node, que el paquete está completo, lo instalado en el proyecto, que el guardián responde a un evento benigno y a uno peligroso **simulados**, que la orden `fragua` está en el PATH de esa terminal, Docker y el proveedor de modelos.

**Lo que no prueba:**

- Que tu herramienta cargue los hooks o el servidor MCP: ningún hook se ha visto bloquear dentro de una sesión real de ninguna herramienta.
- Que tu herramienta lance un `.cmd`: cuando el servidor MCP se resuelve a `fragua.cmd`, el diagnóstico lo dice con las palabras «Es un .cmd: sin probar que tu herramienta lo lance».
- Nada sobre el resultado de un modelo.

Dos cosas que conviene saber:

- `fragua doctor` **sale con código 0 aunque encuentre problemas**. Para usarlo en un guion: `fragua doctor --estricto`, que sale con 1 si hay alguno (también si falta elegir proveedor).
- **Si hay una clave de proveedor en tu entorno, `fragua doctor` hace una llamada mínima real a ese modelo** (un mensaje corto, hasta 32 tokens de respuesta, con 10 segundos de límite; `cli/comandos/doctor.js`). Es un gasto pequeño, pero es un gasto. Sin clave, omite la llamada y lo dice.

## Si `fragua` no está en el PATH

Parte de lo que se instala en el proyecto llama a la orden `fragua` por su nombre. Sin ella en el PATH **de la herramienta**:

- Fallan las órdenes y skills que la llaman. `fragua doctor` las cuenta con el mensaje «La orden «fragua» no se encuentra: (…) N órdenes y skills instaladas la llaman por ese nombre y fallarán». El número depende de la herramienta y del perfil. Observado el 2026-12-06: 13 con Claude Code y perfil esencial, 33 con Claude Code y perfil completo, 16 con Codex y perfil esencial.
- No arranca el servidor MCP declarado (`.mcp.json` en Claude Code, `.codex/config.toml` en Codex): su orden es `fragua mcp`.
- El guardián **no** la necesita: la copia instalada solo necesita `node`.

En Windows, la orden global que crea npm es un archivo `fragua.cmd`. Una terminal lo ejecuta; que cada herramienta lo lance sin `cmd /c` no está verificado.

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| PowerShell: «la ejecución de scripts está deshabilitada en este sistema» | PowerShell intenta el guion `.ps1` de npm | Escribe `fragua.cmd` y `npm.cmd`, o usa el Símbolo del sistema |
| `fragua` no se reconoce como orden | La carpeta global de npm no está en el PATH de esa terminal, o la terminal es anterior a la instalación | Abre una terminal nueva. Si sigue: `node <ruta de FORGE>/cli/index.js <orden>` |
| `npm view fragua version` responde `E404` | El paquete no está publicado | Vía B |
| «✗ Comando desconocido: '<x>'. Usa 'fragua --help'.» (código 1) | Subcomando mal escrito | `fragua --help` |
| «✗ fragua init no conoce «<opción>». No se ha escrito nada.» (código 7) | Opción mal escrita | `fragua init --help` |
| «✗ Integración desconocida: "<x>". Las válidas son: claude, codex, …» (código 1) | Clave de herramienta mal escrita | Usa una de la lista |
| «✗ Perfil desconocido: "<x>". Los válidos son: esencial, completo.» | Valor de `--perfil` mal escrito | `esencial` o `completo` |
| «⚠ Ya existe y no es de Fragua, no se pisa: <ruta>» | Había un archivo tuyo con ese nombre | Muévelo y repite, si quieres la versión de Fragua |
| «⚠ .claude/commands/ no encontrado — ejecuta 'fragua init'» en `doctor` | El proyecto no está preparado, o estás en otra carpeta | `fragua init` en la raíz del proyecto |
| «Node X es < 20. Actualiza Node.» en `doctor` | Node antiguo | Instala Node 20 o superior |
| «core/ no encontrado junto al CLI.» | Instalación incompleta, o se borró o movió la carpeta `FORGE` de la vía B | Reinstala |

Más síntomas: [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Próximos pasos

1. Sin clave ni gasto: [PROBAR-EN-5-MINUTOS.md](PROBAR-EN-5-MINUTOS.md).
2. La primera tarea con un modelo (gasta dinero): [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).
3. Poner al día lo instalado: [ACTUALIZAR.md](ACTUALIZAR.md). Quitarlo: [DESINSTALAR.md](DESINSTALAR.md).
4. Qué queda escrito en tu equipo y qué sale a la red: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).

Límites: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
