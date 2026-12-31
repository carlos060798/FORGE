# Instalar Fragua

> **Fragua es experimental.** Es una beta pública experimental hecha por una sola persona. No la uses en producción ni sobre código que no puedas perder.

> Tipo: Guía
> Última revisión: 2026-12-30 (requisitos, instalador y guardián, contra el código; versión 5.0.0-beta.4, preparada y sin publicar; la última publicada en npm es la 5.0.0-beta.3, del 2026-12-28). El 2026-12-29 se comprobó en Windows 11 `npm pack` y la instalación del `.tgz` en una carpeta de prueba. El resto de órdenes de esta página se ejecutaron el 2026-12-06 en Windows 11 con Node 24.20, en carpetas temporales nuevas, con la orden `fragua` puesta en el PATH mediante un atajo `.cmd` que apunta al repositorio clonado. **No se ejecutó** `npm install -g` ni nada en Linux o macOS: eso está marcado abajo como «no verificado».

Esta página instala la orden `fragua` en tu equipo y la prepara en un proyecto. Qué es Fragua y qué no hace: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md). Estado real: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## Requisitos

| Requisito | Para qué | Cómo comprobarlo |
|---|---|---|
| Windows 10 u 11 | Es la plataforma de referencia de esta beta. Lo ejecutado para esta página fue en Windows 11; Linux es experimental y macOS no se ha probado | — |
| Node.js 20 o superior | Todo (`engines` de `package.json`: `>=20.0.0`) | `node --version` |
| Git | Clonar el repositorio (vía B; la 5.0.0-beta.3 está en npm desde el 2026-12-28). También lo piden `fragua comprobar`, `fragua defecto` y `fragua run --copia`. Además, `fragua init` solo añade líneas a `.gitignore` y `.gitattributes` si el proyecto es un repositorio de Git | `git --version` |
| Claude Code o Codex CLI | Son las dos herramientas objetivo de esta beta. Las demás claves de `--integracion` son experimentales o no se han probado en una sesión real | `claude --version` o `codex --version` |
| Una clave de API de un proveedor de modelos | **Solo** para `fragua run`, `fragua resume` y `fragua probar-modelo`. Se paga aparte de la suscripción de tu herramienta. En su lugar puedes elegir tu suscripción (experimental): `fragua config set llm.provider suscripcion-claude` o `suscripcion-codex`. Instalar, diagnosticar y `fragua comprobar-sitio` no la necesitan | `fragua doctor` |
| Docker (opcional) | Para `fragua verificar`, siempre; para `fragua comprobar`, salvo que una persona añada `--sin-aislar` (beta.4), que prueba en tu equipo y con tus permisos; en el ciclo, solo si una especificación dice `pruebas_en: docker` o no declara el campo | `docker version` |

**Node y el guardián.** Node lo usan la orden `fragua` y los hooks. El guardián es un proceso de Node: **sin Node no se ejecuta**, y no hay modo de reserva en Bash. Con el registro sin intérprete que escribe `fragua init` para Claude Code, anclado a `${CLAUDE_PROJECT_DIR}`, un guardián movido o dañado **bloquea** (salida 2); que bloquee también un `node` ausente exige Claude Code 2.1.295 o posterior, y antes de la 2.1.139 ese registro no sirve. Un proyecto instalado antes conserva su orden hasta `fragua update` (`fragua doctor` lo señala). No está probado en una sesión real. «Falla cerrado» vale solo ante un evento ilegible, módulos que no cargan, copias antiguas de `shared/guardian-reglas.js` y un evento sin `tool_name`; el resto de límites está en [hooks.md](hooks.md) y [SECURITY.md](../SECURITY.md). Ver [runtime.md](runtime.md)

**Qué recibe cada herramienta.** Tiene que estar ya instalada y con tu cuenta. `fragua init --integracion <clave[,clave]>`. Claude Code (el valor por compatibilidad si no se indica nada) recibe comandos, subagentes y hooks. Las demás reciben su variante; en Codex, Antigravity y opencode el guardián y el servidor MCP se registran sin pedirlo (`--sin-hooks` lo evita) y en el resto con `--con-hooks` y `--con-mcp`. Matriz y verificación por herramienta: [ANFITRIONES.md](ANFITRIONES.md)

## Dónde se escribe cada orden

- **TERMINAL:** PowerShell o el Símbolo del sistema (`cmd`). Todas las órdenes de esta página van ahí.
- **CHAT de la herramienta:** las órdenes `/sdd.*` y `/forge` (en Codex, `$forge` y `$sdd-*`) no son de terminal. Esta página no usa ninguna.

> **En Windows, antes de copiar órdenes:** con la configuración que trae Windows, PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` donde dice `npm` y `fragua.cmd` donde dice `fragua`, o usa el **Símbolo del sistema**. No hace falta cambiar la seguridad de tu equipo.

## 1. Instalar la orden `fragua`

Hay cuatro vías. Las cuatro dejan la misma orden; elige una.

### Sin terminal: doble clic (Windows)

Para quien no usa la terminal. Está en la carpeta `instalador/` del repositorio a partir de la 5.0.0-beta.4; no va en el paquete de npm.

1. En la página del proyecto en GitHub: botón **Code** → **Download ZIP**. Botón derecho sobre el archivo → **Extraer todo**.
2. En la carpeta extraída entra en `instalador` y haz doble clic en **Instalar Fragua**. El archivo `LEEME.txt` explica cada paso y el aviso de Windows.
3. Responde a lo que pregunta. Al terminar hay un acceso «Fragua - (tu carpeta)» en el escritorio.

Qué hace: comprueba Node.js (si falta, explica cómo ponerlo y no instala nada sin tu sí), instala Fragua en la carpeta de npm de tu usuario, ejecuta `fragua init` en la carpeta que elijas y deja el acceso. Instala la 5.0.0-beta.3 de npm, y solo si coincide con la huella escrita en el instalador; si a su lado hay un `fragua-<versión>.tgz` con su `.sha256`, instala ese. Hace falta conexión en los dos casos. No cambia la política de ejecución, el PATH ni el registro.

**Windows puede avisar:** el instalador no está firmado y el aviso es correcto. Comprueba de dónde lo descargaste; si dudas, no sigas. No desactives ninguna protección. Si un equipo administrado lo bloquea, no lo fuerces.

Para quitarlo: **Desinstalar Fragua**, en la misma carpeta.

**Comprobado** el 2026-12-30 en un Windows 11 que ya tenía Node, con carpetas temporales y la política `Restricted` en ese proceso. **No verificado:** un Windows recién instalado, la instalación real de Node.js, el aviso de SmartScreen, un equipo con la política impuesta por una organización y su uso por una persona no técnica. En macOS y Linux no hay equivalente: usa las otras vías.

### Vía A: desde npm, cuando el paquete exista

**Dónde:** TERMINAL.

En npm está la `5.0.0-beta.3`, del 2026-12-28. Comprueba antes de instalar que el registro nombra este repositorio:

```bash
npm view fragua version
npm view fragua repository.url
```

- La última publicada es la 5.0.0-beta.3 (2026-12-28); la de este repositorio, 5.0.0-beta.4, no está en npm.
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
npm install -g ./fragua-5.0.0-beta.4.tgz
```

`npm pack` crea el archivo `fragua-<versión>.tgz` con lo que viaja en el paquete; después de instalarlo, la orden ya no depende de la carpeta `FORGE`. **No verificado:** la instalación global (`-g`) de ese archivo.

Para probarlo sin tocar tu instalación global, instálalo en una carpeta de prueba y usa `npx --no-install fragua` (comprobado el 2026-12-29):

```bash
npm install ../FORGE/fragua-5.0.0-beta.4.tgz
npx --no-install fragua --version
```

El proyecto tiene un guion (`scripts/pruebas-independientes.mjs`) que empaqueta e instala el `.tgz` en una carpeta de prueba, no de forma global.

**Instala el archivo en una carpeta aparte, nunca dentro del proyecto que quieres comprobar.** Con Fragua como dependencia `file:` del propio proyecto, `fragua comprobar` no puede instalar las dependencias dentro del contenedor y responde `INFRAESTRUCTURA`, aunque Docker esté bien. Para usar el `.tgz` entregado no hace falta clonar nada:

```bash
mkdir herramienta-fragua
cd herramienta-fragua
npm install <ruta del archivo>/fragua-5.0.0-beta.4.tgz
npx --no-install fragua --version
```

Si ya tienes una Fragua global de otra versión, `npx --no-install fragua` usado fuera de esa carpeta toma la global sin avisar: mira siempre `--version`.

### Sin instalar nada global

Cualquier orden de esta documentación funciona escribiendo `node <ruta de la carpeta FORGE>/cli/index.js` donde dice `fragua`. Vale para la terminal, **no** para lo que tu herramienta llama por su nombre (ver «Si `fragua` no está en el PATH»).

## 2. Verificar la instalación

**Dónde:** TERMINAL, en cualquier carpeta.

```bash
fragua --version
```

**Qué deberías ver:** una sola línea con la versión (`5.0.0-beta.4` desde este repositorio; `5.0.0-beta.3` desde npm).

**Esto comprueba** que la terminal encuentra la orden y que Node la ejecuta. **No prueba** que tu herramienta de código la encuentre: una aplicación de escritorio puede tener un PATH distinto del de tu terminal.

## 3. Preparar un proyecto

**Dónde:** TERMINAL, en la carpeta de tu proyecto. Hazlo con el control de versiones limpio, para ver qué archivos añade.

```bash
fragua init
```

Para Codex CLI: `fragua init --integracion codex`. Varias a la vez: `--integracion claude,codex`. En una terminal pregunta primero si quieres una página sencilla o un programa (Intro = programa).

**Qué deberías ver:** una pantalla corta, de 15 líneas como mucho (aparte de las preguntas): «✓ Fragua instalado para …», lo que quede por comprobar o hacer (una línea con `·` o con `⚠` y «Qué hacer:») y tu hoja de ruta, que empieza por `/forge`. Tu salida variará: las rutas son las de tu equipo.

Para ver todo lo que se instala, `fragua init --detalle`. Es también lo que enseñan la ruta técnica (`--ruta tecnico`) y la instalación global. Ahí salen además dos avisos que no son un fallo:

- «`fragua` debe estar instalado y en el PATH (…)»: lo necesita el servidor MCP declarado.
- «Aprobación pendiente: …»: el servidor MCP (y, en Codex, los hooks) los apruebas tú dentro de la herramienta.

Qué escribe `fragua init` sin opciones, observado el 2026-12-06 en una carpeta con `git init` recién hecho:

| Herramienta | Carpetas y archivos |
|---|---|
| Claude Code (`fragua init`) | `.claude/` (camino principal y diseño: comandos, agentes, skills, hooks y `settings.json`), `.mcp.json`, `.claudeignore`, `CLAUDE.md`, `AGENTS.md`, `.sdd/` |
| Codex CLI (`fragua init --integracion codex`) | `.agents/skills/` (skills propias, de comandos y de roles), `.codex/` (agentes, `hooks.json`, `config.toml`), `.fragua/guardian/` (copia del guardián), `AGENTS.md`, `.sdd/` |
| Las dos, solo en un repositorio de Git | 7 líneas en `.gitignore` (archivos locales de cada persona) y líneas en `.gitattributes` (para que Git no cambie el fin de línea de la copia del guardián) |

Es la ruta **guiada**: el perfil esencial más el diseño. Todo (38 comandos, 18 agentes, 42 skills): `fragua init --ruta tecnico`. Las opciones, en [getting-started.md](getting-started.md) y en `fragua init --help`.

**Nombres:** el producto es *Fragua*; la orden de terminal es `fragua`; el estado vive en `.sdd/`. Variables `FRAGUA_*` (las `FORGE_*` antiguas se siguen leyendo). Detalle en [MIGRACION-5.0.md](MIGRACION-5.0.md).

**Subir la exigencia** es aparte: `fragua init --modo mvp|producto`. Esos modos (antes los presets `startup` y `enterprise`) exigen declarar una puerta de seguridad (`puertas.seguridad`, en `.sdd/sdd.config.yaml`) y probar en Docker. Hasta declararla, `fragua run` y `fragua verificar` no dan nada por bueno, y `producto` aún no está soportado del todo.

## 4. Diagnosticar

**Dónde:** TERMINAL, en la carpeta del proyecto.

```bash
fragua doctor
```

En un terminal sale un resumen de una pantalla: la instalación, el guardián, las dos formas de usar Fragua (comprobar lo que escribe tu asistente, que no necesita proveedor, y construir con el motor, que sí), Docker, los primeros avisos y el siguiente paso. `fragua doctor --detalle` enseña todo lo comprobado, y es lo que sale cuando la salida va a un archivo, a otra orden o a integración continua. Si estás en una subcarpeta del repositorio, avisa y dice cuál es la raíz.

**Qué deberías ver con `--detalle`:** una lista por apartados («Instalación en el proyecto actual», «Verificando hooks», «Verificando la orden fragua», «Verificando el aislamiento», «Diagnosticando conexión con el LLM»), una línea final «Diagnóstico OK — sin problemas críticos», «Sin problemas críticos en la instalación, pero no se puede construir: falta elegir el proveedor de modelos» o «N problema(s) detectado(s). Revisa arriba.», y la sección «Siguiente paso». Tu salida variará.

**Lo que comprueba:** Node, que el paquete está completo, lo instalado en el proyecto, que el guardián responde a un evento benigno y a uno peligroso **simulados**, que la orden `fragua` está en el PATH de esa terminal, Docker y el proveedor de modelos.

**Lo que no prueba:**

- Que tu herramienta cargue los hooks o el servidor MCP: el guardián solo se ha visto bloquear en Claude Code sin interfaz, no en una sesión interactiva ni en otra herramienta.
- Que tu herramienta lance un `.cmd`: cuando el servidor MCP se resuelve a `fragua.cmd`, el diagnóstico lo dice con las palabras «Es un .cmd: sin probar que tu herramienta lo lance».
- Nada sobre el resultado de un modelo.

Además avisa, sin contarlo como problema, de dos cosas que te pararían después: que el proyecto está en un lenguaje sin verificación (Java y otros) y que elegiste la suscripción sin haber dado tu permiso en este equipo, con la orden exacta.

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
| «✗ Comando desconocido: '<x>'.» (código 1) | Orden mal escrita | Escribe la que te propone debajo. Todas las órdenes: `fragua --help` |
| «✗ fragua init no conoce «<opción>». No se ha escrito nada.» (código 7) | Opción mal escrita | `fragua init --help` |
| «✗ Integración desconocida: "<x>". Las válidas son: claude, codex, …» (código 1) | Clave de herramienta mal escrita | Usa una de la lista |
| «✗ Perfil desconocido: "<x>". Los válidos son: esencial, completo.» | Valor de `--perfil` mal escrito | `esencial` o `completo` |
| «⚠ Ya existe y no es de Fragua, no se pisa: <ruta>» | Había un archivo tuyo con ese nombre | Muévelo y repite, si quieres la versión de Fragua |
| «⚠ .claude/commands/ no encontrado — ejecuta 'fragua init'» en `doctor` | El proyecto no está preparado, o estás en otra carpeta | `fragua init` en la raíz del proyecto |
| «Node X es < 20. Actualiza Node.» en `doctor` | Node antiguo | Instala Node 20 o superior |
| «core/ no encontrado junto al CLI.» | Instalación incompleta, o se borró o movió la carpeta `FORGE` de la vía B | Reinstala |

Más síntomas: [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Próximos pasos

Ejemplos completos para seguir: [CASOS-DE-USO.md](CASOS-DE-USO.md).

1. Sin clave ni gasto: [PROBAR-EN-5-MINUTOS.md](PROBAR-EN-5-MINUTOS.md).
2. La primera tarea con un modelo (gasta dinero): [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).
3. Poner al día lo instalado: [ACTUALIZAR.md](ACTUALIZAR.md). Quitarlo: [DESINSTALAR.md](DESINSTALAR.md).
4. Qué queda escrito en tu equipo y qué sale a la red: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).

Límites: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
