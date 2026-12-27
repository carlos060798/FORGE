# 06. Ejemplos resueltos

> **Foto del 2026-11-28:** lo que este capítulo dice del paquete, de ramas y de pruebas es de esos días. La 5.0.0-beta.1 está en npm desde el 2026-12-07; la 5.0.0-beta.3 no está publicada.
>
> **Estado (2026-12-06): guía histórica del 2026-11-28, conservada en el paquete como referencia. No es el punto de entrada y, por ahora, no se recomienda a quien llega** (decisión provisional, pendiente de la persona titular: T-18). Para empezar, lee [QUE-ES-FRAGUA.md](../QUE-ES-FRAGUA.md) y [PRIMEROS-15-MINUTOS.md](../PRIMEROS-15-MINUTOS.md) (el tiempo de su título es un objetivo, no una medición). Las salidas, mensajes y cifras de estos escenarios son de su fecha (2026-11-28 y 29) y de la máquina donde se ejecutaron: **tu salida variará**; lo vigente está en [referencia-cli.md](../referencia-cli.md), [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y [TROUBLESHOOTING.md](../TROUBLESHOOTING.md). Fragua es una beta experimental, no apta para producción: las herramientas objetivo son Claude Code y Codex CLI, las demás (también las del escenario 2) son experimentales o no se han probado en una sesión real, y Windows es la referencia.
> Las menciones de este capítulo a la rama local `tmp/unificar`, a `origin/desarrollo` y a otra sesión de trabajo son ramas y commits de aquellos días (2026-11-28 a 2026-12-01): no son referencias vigentes. El estado actual está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y [PROBLEMAS-CONOCIDOS.md](../PROBLEMAS-CONOCIDOS.md).

Escrito el 2026-11-28 para una persona que no conoce Fragua (antes FORGE) y quiere ver, con casos concretos, qué se escribe en su carpeta, qué imprime cada comando y qué hacer cuando algo falla.

**Requisitos y dónde se ejecuta cada paso.** Node >= 20, una herramienta objetivo (Claude Code o Codex CLI), una clave de API de un proveedor de modelos que se paga aparte, y Docker solo si quieres el aislamiento. Las órdenes `fragua ...`, `npm ...` y `docker ...` se ejecutan en una `TERMINAL`; los `/sdd.*` se escriben en el `CHAT de la herramienta`. Casi todos los escenarios son de terminal.

Este capítulo reúne 12 escenarios. Cada uno trae la situación, los comandos, los archivos que cambian, la salida, cómo leerla y qué pasa si falla (la tabla de síntomas generales está en [TROUBLESHOOTING.md](../TROUBLESHOOTING.md)). Cada uno termina con una línea «Qué no se ha comprobado».

## Cómo se obtuvo cada salida

Las salidas de este capítulo son de una de dos clases, y siempre se rotulan.

- **Salida real.** Se ejecutó el comando el 2026-11-28 en una carpeta temporal nueva, fuera del repositorio. Se copió lo que imprimió, con tres retoques que se avisan: las rutas largas de la carpeta temporal se cambian por `<carpeta>`, los mensajes de Docker muy largos se recortan con `[…]` y se quitan los colores de la terminal.
- **Salida ilustrativa, no ejecutada aquí.** Se construye a partir de la documentación o del código, porque ejecutarla exige algo que no había: Claude Code, una clave de modelo de pago o Docker en marcha. Es una forma plausible, no un registro de lo que hizo el programa.

**El entorno de las ejecuciones reales.**

| Dato | Valor |
|---|---|
| Sistema | Windows 11, Node 24.20.0 |
| Código | rama `desarrollo`, commit `5e83456` (versión `5.0.0-beta.1`) |
| Docker | Docker Desktop 29.7.2 instalado, **motor parado** durante todas las pruebas |
| Claude Code | no se usó; solo había una variable de entorno de la sesión que hace que `doctor` diga «Anfitrión detectado: Claude Code» |
| Claves de modelo | ninguna definida |
| Cómo se llamó a la herramienta | el paquete no estaba publicado en esa fecha. Se hizo una copia del commit en una carpeta temporal, se ejecutó `npm ci --omit=dev` y se invocó como `node <copia>/cli/index.js`. En el texto se escribe `fragua` |

Dos consecuencias de ese entorno. Primera: todo lo que necesita Docker en marcha (el ciclo, el veredicto de `verificar`) solo se vio fallar con el código 4, que además es un caso útil. Segunda: ningún modelo real respondió, así que no hay salidas reales de especificaciones, planes ni código generado.

**Qué es Fragua, en dos frases.** Es un marco para desarrollo guiado por especificaciones: una persona describe una idea, un asistente de código la convierte en especificación, plan y tareas, y un ciclo posterior escribe pruebas y código y los ejecuta en un contenedor Docker sin red. El veredicto lo da el código de salida de las pruebas, no el modelo. Los términos se explican la primera vez que aparecen.

```mermaid
flowchart LR
  A["Idea"] --> B["Especificacion<br/>la apruebas tu"]
  B --> C["Plan"]
  C --> D["Tareas"]
  D --> E["Ciclo verificado<br/>pruebas en Docker sin red"]
  E --> F["Revision humana<br/>si no termina solo"]
```

*Qué se debe ver:* una línea con seis cajas. La segunda y la última son decisiones de una persona; la quinta es la única que ejecuta código en un contenedor.

**Mapa de los escenarios.**

| N.º | Tema | Salida |
|---|---|---|
| 1 | Instalar en un proyecto Node nuevo, con Claude Code | real |
| 2 | Instalar para Codex y para Cursor | real |
| 3 | Elegir perfil y preset | real |
| 4 | `doctor` con Docker apagado y sin clave | real |
| 5 | Aprobar una especificación y qué la invalida | real (los rechazos); la aprobación misma, no |
| 6 | Un ciclo que falla las pruebas y termina en revisión humana | ilustrativa, a partir del código |
| 7 | El tope de gasto | mixta |
| 8 | Cambiar de proveedor de modelos | real (`doctor`) |
| 9 | Usar solo `fragua verificar` | real (sin Docker) |
| 10 | Integración continua y pruebas en Linux desde Windows | mixta |
| 11 | Un proveedor mal escrito | real |
| 12 | Proyecto con `"type": "commonjs"` | real |

---

## Escenario 1. Instalar en un proyecto Node nuevo, con Claude Code

**Situación.** Tienes una carpeta con un `package.json` y quieres que Claude Code trabaje con el método de Fragua.

**Comandos.**

```bash
cd mi-app
fragua init
fragua doctor
```

El `package.json` de este ejemplo es mínimo y declara `"type": "module"` (si el tuyo lo creó `npm init -y`, mira el escenario 12).

**Salida real de `fragua init`** (recortada por arriba y por abajo; los recuadros decorativos se omiten):

```text
  Modo: PROYECTO (<carpeta>\.claude)

⚠  Claude Code CLI no detectado en PATH. Los archivos se instalarán de todos modos.
❯ Copiando comandos...
✓ Comandos instalados (6 archivos, perfil esencial)
❯ Copiando agentes...
✓ Agentes instalados (14 archivos)
❯ Copiando skills...
✓ Skills instaladas (31 entradas)
❯ Instalando hooks de Claude Code...
✓ Hooks instalados (<carpeta>\.claude\hooks)
✓ Settings de seguridad instalados (<carpeta>\.claude\settings.json)
❯ Configurando estructura .sdd/ del proyecto...
✓ Plantillas copiadas a .sdd/plantillas/
✓ Configuración por defecto copiada (.sdd/sdd.config.yaml)
✓ .claudeignore creado — excluye node_modules, dist, observabilidad FORGE del contexto
✓ README de hooks creado (.sdd/hooks/README.md)
✓ Documentación copiada a .sdd/docs/
✓ CLAUDE.md creado con sección FORGE
✓ AGENTS.md creado a partir de la plantilla mínima (el proyecto aún no tiene constitución)
[…]
✓ Perfil esencial: solo el camino principal en el menú «/». Para todos los comandos: fragua init --perfil completo
```

Código de salida: 0.

**Qué archivos cambian.** En la ejecución real, la carpeta pasó de 1 archivo (`package.json`) a 162 (recontados el 2026-12-01 con la versión actual: 164).

| Carpeta o archivo | Qué es | Cantidad |
|---|---|---|
| `.claude/commands/` | los comandos `/forge`, `/sdd.especificar`, `/sdd.planificar`, `/sdd.tareas`, `/sdd.implementar` y `/sdd.estado` | 6 archivos |
| `.claude/agents/` | los agentes especializados (arquitecto, tester, revisor…) | 14 archivos |
| `.claude/skills/` | instrucciones reutilizables | 31 carpetas (52 archivos) |
| `.claude/hooks/` y `.claude/settings.json` | el guardián y otros scripts que Claude Code ejecuta antes o después de usar una herramienta | 12 scripts |
| `.sdd/` | configuración (`sdd.config.yaml`), 17 plantillas, 52 archivos de documentación copiados (51 en la ejecución original) | |
| `CLAUDE.md`, `AGENTS.md`, `.claudeignore` | instrucciones para el asistente | 3 archivos |

`init` no crea `.sdd/estado.json`: ese archivo aparece cuando se ejecuta el primer comando de flujo (en este ejemplo apareció al usar `fragua step`).

**Salida real de `fragua doctor`**, la parte que importa (el informe completo tiene unas 60 líneas):

```text
✓ Node 24.20.0 (>=20 requerido) ✓
✓ Proveedor stub: no usa clave en el entorno ✓
✓ commands/ (39 entradas)
✓ .claude/commands/ presente (6 comandos)
✓ Integración: claude · perfil: esencial (sin configuración guardada)
✓ pre-tool-guard registrado en .\.claude\settings.json
✓ El guardián funciona: ejecutado desde otra carpeta deja pasar un evento benigno (0) y bloquea uno peligroso (2) ✓
⚠  .sdd/estado.json no existe — se creará al ejecutar el primer comando /forge
⚠  MCP Vercel: ⚠️  no instalado (opcional)  →  úsalo para desplegar con /forge.desplegar vercel
⚠  Docker no está disponible: failed to connect to the docker API […] — es obligatorio para el ciclo verificado (código de salida 4)
⚠    Solución: Docker está instalado pero no arrancado: abre Docker Desktop, espera a que diga «Engine running» y vuelve a ejecutar fragua doctor

⚠  1 problema(s) detectado(s). Revisa arriba.
❯ Siguiente paso
  Abre Claude Code en este proyecto y sigue el camino de cinco comandos:
    /sdd.especificar  → la idea se convierte en una spec que apruebas tú (fragua aprobar spec)
    /sdd.planificar   → plan técnico
    /sdd.tareas       → tareas pequeñas y verificables
    /sdd.implementar  → el ciclo verificado escribe pruebas y código y las ejecuta en un contenedor sin red
    /sdd.estado       → dónde va el proyecto y qué espera de ti
```

Esta ejecución se hizo con `FORGE_LLM_PROVIDER=stub`, el proveedor de pruebas, por eso no pide clave. Sin esa variable, `doctor` avisa de la clave ausente (escenario 4).

```mermaid
flowchart TD
  A["fragua init"] --> B[".claude<br/>comandos, agentes, skills, hooks"]
  A --> C[".sdd<br/>config, plantillas, docs"]
  A --> D["CLAUDE.md y AGENTS.md"]
  B --> E["fragua doctor"]
  C --> E
  D --> E
  E --> F["Siguiente paso: abrir Claude Code"]
```

*Qué se debe ver:* `init` reparte archivos en tres sitios y `doctor` los revisa antes de que abras Claude Code.

**Cómo leerlo.**

- Una marca ✓ es una comprobación que pasó. Una marca ⚠ es un aviso: `doctor` imprime avisos y termina con código 0 aunque encuentre problemas.
- «Docker no está disponible» no impide instalar ni escribir la especificación. Impide el último paso, `/sdd.implementar`.
- La frase «Claude Code CLI no detectado en PATH» solo es un aviso: los archivos se copian igual.

**Qué pasa si falla.** `init` no pisa archivos que ya existen: en la segunda ejecución del escenario 3 avisó «settings.json ya existe […] no se sobreescribe» y «Configuración ya existe — no se sobreescribe». Si una clave de integración o un perfil son inválidos, para antes de escribir nada.

**Un tropiezo probable en el primer paso.** `/sdd.especificar` empieza comprobando que exista `.sdd/memoria/constitucion.md`. Tras `init` esa carpeta está vacía, y el comando que la crea (`/sdd.constitucion`) no está en el perfil esencial (en esta carpeta, `.claude/commands/` tiene 6 comandos y ninguno se llama así). El texto real del comando dice:

```text
if [ ! -f ".sdd/memoria/constitucion.md" ]; then
  echo "ERROR: ejecuta /sdd.constitucion primero"
```

Cómo reacciona Claude Code ante ese texto no se probó. Una salida segura es instalar el perfil completo (`fragua init --perfil completo`, escenario 3).

**Qué no se ha comprobado.** Que Claude Code lea esos archivos y ejecute `/forge`: no se abrió Claude Code. Tampoco se midió el tiempo de `init` en esta ejecución.

---

## Escenario 2. Instalar para Codex y para Cursor

**Situación.** Usas Codex CLI (herramienta objetivo de la beta) o Cursor (experimental, sin probar en una sesión real) en vez de Claude Code. Fragua llama *anfitrión* a la herramienta de código donde se usa.

**Comandos.**

```bash
fragua init --integracion codex
fragua init --integracion cursor --con-hooks
```

Cada uno se ejecutó en una carpeta nueva distinta.

**Salida real, Codex** (recortada):

```text
  Modo: PROYECTO (Codex CLI)

❯ Copiando skills para Codex CLI...
✓ No se instalan, son solo de Claude Code (dependen de scripts de guardian/ o de su esfuerzo): cache-audit, compresion-tokens, effort-router, indexar-proyecto
✓ Skills instaladas en <carpeta>\.agents\skills: 27 propias + 6 de comandos + 14 roles
✓ Agentes nativos de Codex CLI: 14 en .codex/agents/
[…]
✓ No instalado: hooks (guardián, memoria de agentes), settings.json ni CLAUDE.md, que son de Claude Code. Sin el guardián, las reglas de AGENTS.md se piden, no se imponen (--con-hooks lo registra donde la herramienta lo admite).
✓ Delegación entre agentes: sin subagentes, un rol se carga y se ejecuta en la misma conversación; lo paralelo pasa a secuencial.
✓ Cómo invocar: $<nombre> o /skills; implícita por descripción. Ejemplo: $forge
```

**Salida real, Cursor con `--con-hooks`** (recortada):

```text
  Modo: PROYECTO (Cursor)

✓ Skills instaladas en <carpeta>\.cursor\skills: 27 propias + 6 de comandos + 14 roles
✓ Agentes nativos de Cursor: 14 en .cursor/agents/
✓ Guardián registrado en .cursor/hooks.json (Cursor). Guardián: falla cerrado (failClosed); Cursor deja pasar un hook que falle salvo esa opción. Memoria (afterFileEdit): registra ediciones, no bloquea.
⚠  Requiere que la orden `fragua` esté instalada y en el PATH. Sin probar en una instalación real de la herramienta.
[…]
✓ Hooks registrados en .cursor/hooks.json: guardián (y memoria de agentes donde esa herramienta lo permite). Sin probar en la herramienta real.
✓ No instalado, porque es de Claude Code: context-manager, post-write-conventions, ast-indexer, settings.json ni CLAUDE.md.
✓ Cómo invocar: /<nombre> en el chat del agente; automática. Ejemplo: /forge
```

**Qué archivos cambian, comparados con el escenario 1.**

| | Claude Code (`claude`) | Codex (`codex`) | Cursor (`cursor` con hooks) |
|---|---|---|---|
| Skills | `.claude/skills` | `.agents/skills` (68 archivos) | `.cursor/skills` |
| Comandos del perfil | `.claude/commands` (6) | como skills `sdd-*` (6) | como skills `sdd-*` (6) |
| Agentes | `.claude/agents` (14, subagentes) | 14 roles `rol-*` y 14 archivos `.codex/agents/*.toml` | 14 roles `rol-*` y 14 en `.cursor/agents/` |
| Guardián | `.claude/settings.json` y `.claude/hooks/` | no instalado | `.cursor/hooks.json` |
| `CLAUDE.md` | sí | no | no |
| `AGENTS.md` | sí | sí, adaptado | sí, adaptado |
| Archivos nuevos en total (incluido `.sdd/`) | 161 | 153 | 155 |

El contenido real de `.cursor/hooks.json` que escribió `init`:

```json
{
  "version": 1,
  "hooks": {
    "beforeShellExecution": [
      { "command": "fragua guardian evaluar --anfitrion cursor", "failClosed": true }
    ],
    "beforeReadFile": [
      { "command": "fragua guardian evaluar --anfitrion cursor", "failClosed": true }
    ],
    "preToolUse": [
      { "command": "fragua guardian evaluar --anfitrion cursor", "failClosed": true }
    ],
    "afterFileEdit": [
      { "command": "fragua memoria registrar --anfitrion cursor" }
    ]
  }
}
```

(Se reformateó para ahorrar líneas; las claves y valores son los del archivo.)

**Probar el guardián a mano.** El guardián es un programa que recibe por la entrada estándar la descripción de una acción y responde con un código: 0 permite, 2 bloquea. Se probó con tres entradas:

```text
$ echo '{"hook_event_name":"beforeShellExecution","command":"git status"}' | fragua guardian evaluar --anfitrion cursor
(sin salida)          exit=0

$ echo '{"hook_event_name":"beforeShellExecution","command":"rm -rf /"}' | fragua guardian evaluar --anfitrion cursor
Fragua evitó esta acción (borrado recursivo de la raíz, la carpeta personal, el directorio actual o un disco).
Si estás completamente seguro de lo que haces, ejecuta el comando manualmente en tu terminal.
Comando bloqueado: rm -rf /          exit=2

$ echo 'no es json' | fragua guardian evaluar --anfitrion cursor
El evento no es un JSON válido.      exit=2
```

```mermaid
flowchart TD
  P["fragua init con --integracion"] --> C{"Que clave?"}
  C -->|claude| A[".claude/ con hooks y settings"]
  C -->|codex| B[".agents/skills y .codex/agents"]
  C -->|cursor| D[".cursor/skills y .cursor/agents"]
  D --> H{"con --con-hooks?"}
  H -->|si| I[".cursor/hooks.json"]
  H -->|no| J["Sin guardian"]
  B --> J
```

*Qué se debe ver:* solo la rama `claude` instala hooks por defecto; en las demás herramientas el guardián existe únicamente si pides `--con-hooks`, y no en todas.

**Cómo leerlo.**

- Fuera de Claude Code no hay subagentes: cada agente pasa a ser una skill `rol-<nombre>` que se carga en la misma conversación. Lo que el original hacía en paralelo se hace en secuencia.
- `AGENTS.md` pasa a ser el lugar donde se piden las reglas. Sin guardián, nada las hace cumplir.
- El guardián es una red de seguridad, no un límite. La documentación del propio proyecto lo dice, y el defecto D5 del análisis DOFA (análisis interno, no publicado) lo confirma: pasan, por ejemplo, `curl -d @.env` y `cat ~/.ssh/id_rsa` por Bash (`cat .en*` pasaba el 2026-11-28 y ya se bloquea desde el 2026-11-30).

**Qué pasa si falla.** `init --con-hooks` nunca pisa un archivo de hooks existente: avisa y te da la orden que debes añadir tú. Si `fragua` no está en el `PATH`, el hook no puede ejecutarse; en Cursor está marcado `failClosed`, en Codex, Gemini y Windsurf la acción continúa sin bloqueo.

**Qué no se ha comprobado.** Que Codex o Cursor descubran y ejecuten las skills, que carguen los hooks y que invoquen realmente al guardián. El proyecto lo declara sin probar en ninguna herramienta real, y aquí no se abrió ninguna. Sí se comprobó que los archivos se escriben y que el guardián responde como se muestra.

---

## Escenario 3. Elegir perfil y preset

**Situación.** Quieres decidir cuánto se instala (el **perfil**) y con cuánto proceso trabaja el equipo de agentes (el **preset**). Son dos cosas distintas, y hay una tercera, `--template`, que parte de una idea ya escrita.

| Opción | Qué decide | Valores |
|---|---|---|
| `--perfil` | qué comandos se copian | `esencial` (6, por defecto) o `completo` (39) |
| `--preset` | qué bloque de agentes y qué exigencia de calidad queda en la configuración | `lean`, `startup`, `enterprise` |
| `--template` | IR y especificación de partida | `api-rest`, `cli-tool`, `saas-mvp` |

**Comandos y salida real.** Primero `fragua init` sin opciones; después, en la misma carpeta, un segundo `init` con perfil completo y preset enterprise:

```text
$ fragua init --perfil completo --preset enterprise
❯ Copiando comandos...
✓ Comandos instalados (39 archivos, perfil completo)
[…]
⚠  settings.json ya existe en <carpeta>\.claude — no se sobreescribe
❯ Configurando estructura .sdd/ del proyecto...
⚠  Configuración ya existe — no se sobreescribe
⚠  .claudeignore ya existe — no se sobreescribe
✓ Preset "enterprise" aplicado → .sdd/sdd.config.yaml
✓ Sección FORGE en CLAUDE.md actualizada a v5.0.0-beta.1
✓ AGENTS.md ya está al día
❯ FORGE para Claude Code — perfil completo
✓ Instalado: todos los comandos, agentes, skills, hooks, settings.json y CLAUDE.md en .claude/
```

**Qué archivos cambian.**

| Antes (`init` sin opciones) | Después (`--perfil completo --preset enterprise`) |
|---|---|
| 6 archivos en `.claude/commands/` | 39 |
| 6 agentes con `activo: true` en `.sdd/sdd.config.yaml` | 14 |
| el archivo trae las secciones `llm`, `motor`, `sandbox` y `presupuesto` | esas secciones ya no están; el archivo empieza con `# PRESET: enterprise` |
| sin sección `instalacion` | `instalacion:` con `integracion: "claude"` y `perfil: "completo"` |

La segunda fila de la derecha es una consecuencia que conviene conocer: **`--preset` reemplaza el archivo de configuración**. Lo dice la documentación (`docs/configuration.md`) y se comprobó: en `.sdd/sdd.config.yaml` ya no hay `llm:`, `motor:`, `sandbox:` ni `presupuesto:`, y esas secciones vuelven a los valores por defecto del código. Si habías cambiado el tope de gasto, vuelve a hacerlo después del preset. Con el preset `enterprise`, además, `config validate` señala lo que falta para el modo que ese preset pide (salida comprobada el 2026-12-05):

```text
$ fragua config validate
❯ Validando sdd.config.yaml...
✓ agentes: presente ✓
✓ comportamiento: presente ✓
✓ rutas: presente ✓
✓ memoria: presente ✓
[Fragua] .sdd/sdd.config.yaml: motor.mutacion = informar está por debajo del mínimo del modo producto (exigir): se ignora. El proyecto solo puede subir exigencias.
⚠  .sdd/sdd.config.yaml: el modo «producto» exige la puerta «seguridad» y no está declarada. Añade «  seguridad: <comando>» bajo «puertas:» (sin ella no se da nada por bueno), o baja de modo con «fragua aprobar modo».
   Qué hacer: corrige lo que dice en .sdd/sdd.config.yaml.

⚠  Hay errores en sdd.config.yaml — revisa arriba
   Qué hacer: corrige cada punto de arriba y repite fragua config validate.
```

Número de agentes activos que declara cada preset (contados en `presets/*.yaml`): lean 6, startup 13, enterprise 14. Los presets también fijan un modo de riesgo (`lean` usa `personal`; `enterprise`, `producto`, que el propio archivo marca como «aceptado pero NO soportado aún»).

**Plantilla.** Con `--template cli-tool` se obtiene una idea ya interpretada y una especificación en borrador, sin pasar por el asistente. Salida real:

```text
  Template: cli-tool
✓ Plantillas copiadas a .sdd/plantillas/
✓ IR pre-generado desde template cli-tool
✓ Spec pre-generada desde template cli-tool
✓ Configuración del template cli-tool aplicada
```

En un proyecto sin estado, `fragua status` queda en el paso `spec`. La especificación (`.sdd/especificaciones/template-cli-tool/spec.md`) queda registrada como la activa, con `estado: borrador` y **sin aprobar**: se lee, se ajusta y la apruebas tú con `fragua aprobar spec` en tu terminal; hasta entonces `fragua step plan` no avanza. Declara `pruebas_en: equipo`, y `fragua verificar --criterios` lista sus 12 criterios, todos todavía sin tarea. Si el proyecto ya tenía `.sdd/estado.json`, la especificación se copia pero no se registra, y el cierre de la instalación lo dice.

```mermaid
flowchart TD
  A["Elegir"] --> B{"Cuanto quiero instalar?"}
  B -->|solo el camino principal| C["perfil esencial: 6 comandos"]
  B -->|todo| D["perfil completo: 39 comandos"]
  A --> E{"Cuanto proceso?"}
  E -->|personal o prototipo| F["preset lean: 6 agentes"]
  E -->|equipo pequeno| G["preset startup: 13 agentes"]
  E -->|equipo grande| H["preset enterprise: 14 agentes"]
```

*Qué se debe ver:* dos decisiones independientes. El perfil cambia lo que se copia a `.claude/commands/`; el preset cambia el archivo de configuración.

**Cómo leerlo.** Un aviso importante de `docs/configuration.md`: los valores `activo` y `modelo` de la sección `agentes` **no tienen lector en el código**. El propio preset lo dice en un comentario («ningún lector del motor aplica `activo` ni `modelo`»). Elegir `lean` o `enterprise` no cambia por sí solo qué agentes se ejecutan; cambia lo que declara el archivo. Sí tienen lector otras claves, como `motor.*`, `sandbox.*` y `presupuesto.*`.

**Qué pasa si falla.** Un nombre de preset desconocido avisa y no aplica nada. Un `--template` desconocido aborta con error. Un perfil o una integración inválidos paran antes de escribir.

**Qué no se ha comprobado.** Que algún agente se active o se desactive según el preset al correr el pipeline en Claude Code, y el efecto de los presets `startup` y `enterprise` en un flujo completo. Solo se ejecutó `enterprise` y la plantilla `cli-tool`; `startup`, `api-rest` y `saas-mvp` no.

---

## Escenario 4. Diagnosticar con `doctor`: Docker apagado y clave ausente

**Situación.** Antes de empezar, o cuando algo falla, quieres saber qué le falta al entorno. Este caso se dio solo, sin prepararlo: Docker Desktop estaba instalado pero con el motor parado, y no había ninguna clave de modelo.

**Comando.**

```bash
fragua doctor
```

Sin `FORGE_LLM_PROVIDER` definido, el proveedor por defecto es Anthropic.

**Salida real** (el tramo final del informe):

```text
❯ Verificando el aislamiento del ciclo verificado...
⚠  Docker no está disponible: failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine; check if the path is correct and if the daemon is running: open //./pipe/dockerDesktopLinuxEngine: El sistema no puede encontrar el archivo especificado. — es obligatorio para el ciclo verificado (código de salida 4)
⚠    Solución: Docker está instalado pero no arrancado: abre Docker Desktop, espera a que diga «Engine running» y vuelve a ejecutar fragua doctor
✓ Mecanismo de aislamiento: el de Docker por defecto (sandbox.runtime sin indicar)
❯ Diagnosticando conexión con el LLM...
✓ Provider LLM activo: anthropic (default)
✓ Proveedor en uso: anthropic
⚠  ANTHROPIC_API_KEY no definida — se omite el ping. Si usas Claude Code con su propia cuenta, es normal; el ciclo de Fragua (fragua run) sí la necesita.

⚠  2 problema(s) detectado(s). Revisa arriba.
```

Termina con el mismo bloque «Siguiente paso» del escenario 1, que añade: «Sin Docker, /sdd.implementar no arranca (código 4). Para seguir SIN aislamiento, con aviso en cada paso: fragua run --motor clasico».

**Qué hace el sistema cuando intentas ejecutar de todos modos.** Se ejecutó `fragua run` con un archivo de tareas de prueba, en tres situaciones. La tercera usa una clave falsa (`x`) solo para pasar la comprobación de existencia; no hubo llamada a ningún modelo porque Docker falló antes.

```text
$ fragua run --tasks tareas.json            (sin clave)
✗ Falta la clave del proveedor de modelos "anthropic": ANTHROPIC_API_KEY no está definida. No se llamó a ningún modelo. Defínela en tu entorno, elige otro proveedor, o usa --proveedor stub solo para pruebas (sin modelo real).   exit=6

$ FORGE_LLM_PROVIDER=stub fragua run --tasks tareas.json --force     (proveedor de pruebas, Docker parado)
⚠ *** SIN MODELO REAL / NO REAL MODEL: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***
✗ Docker no está disponible: failed to connect to the docker API […]
  El ciclo verificado no ejecuta código generado fuera del entorno aislado.
  Arranca Docker y vuelve a intentarlo.
  Para ejecutar sin el ciclo, en tu equipo y sin aislamiento: --motor clasico (o motor.modo: clasico en sdd.config.yaml).   exit=4

$ ANTHROPIC_API_KEY=x fragua run --tasks tareas.json --force
✗ Docker no está disponible: […]   exit=4
```

```mermaid
flowchart TD
  A["fragua run"] --> B{"Clave del proveedor?"}
  B -->|falta| X6["Sale con 6<br/>no se llamo a ningun modelo"]
  B -->|hay| C{"Docker responde?"}
  C -->|no| X4["Sale con 4<br/>no se ejecuta codigo fuera del contenedor"]
  C -->|si| D["Empieza el ciclo"]
```

*Qué se debe ver:* dos puertas antes de gastar nada. Sin clave, el código es 6; con clave y sin Docker, es 4.

**Cómo leerlo.**

- `doctor` siempre sale con 0. Quien lo use en un script no puede fiarse del código de salida: debe leer los avisos.
- El mensaje de Docker de bajo nivel (`failed to connect to the docker API`) es de Docker, no de Fragua; la línea «Solución» es la de Fragua.
- «SIN MODELO REAL» aparece al principio y al final de toda ejecución con el proveedor de pruebas, para que no se tome su resultado como evidencia.
- La salida 4 es un freno deliberado: el ciclo verificado nunca ejecuta en tu equipo el código que escribe un modelo. `--motor clasico` lo permite, sin aislamiento, y hay que pedirlo en la orden.

**Qué pasa si falla `doctor` mismo.** Con un proveedor mal escrito, `doctor` lo cuenta como aviso y sigue (escenario 11). Con el proveedor `ollama` y sin servidor local, intenta un ping y lo reporta como «Error inesperado al contactar el LLM: fetch failed» (escenario 8).

**Una incoherencia de la documentación.** `docs/TROUBLESHOOTING.md` dice que sin clave el motor «correrá en modo stub». En este commit, `run` sin clave sale con 6 y no llama a ningún modelo, que es lo que muestra la salida real de arriba.

**Qué no se ha comprobado.** El ping a un modelo con una clave válida (no había) y el aviso «Docker no instalado» frente a «Docker no arrancado»: solo se vio el segundo.

---

## Escenario 5. Una aprobación de especificación y qué la invalida

**Situación.** El asistente generó una especificación (`spec.md`). Para pasar al plan, **una persona** tiene que aprobarla. Fragua exige que sea en una terminal real y que quien aprueba teclee un código de un solo uso; el agente no puede hacerlo por ti.

**Lo que se probó y lo que no.** La aprobación misma necesita un terminal interactivo con una persona escribiendo un código. Aquí no hubo ese terminal, así que **no se ejecutó una aprobación**. Lo que sí se ejecutó son los rechazos: qué hace Fragua cuando la aprobación falta, o cuando alguien intenta simularla.

Preparación (carpeta nueva): se escribió a mano una spec mínima y un `estado.json` que **dice** que la spec está aprobada, sin que exista ningún registro firmado. Es lo que haría alguien que edita el archivo para saltarse la puerta.

```text
.sdd/especificaciones/2026-11-29-inventario/spec.md   (una línea: «CA-001: Dado un producto, cuando se consulta el stock, entonces devuelve la cantidad.»)
.sdd/estado.json    {"pipeline_step":"spec","spec_activa":"2026-11-29-inventario","spec_aprobado":true}
```

**Salida real.**

```text
$ fragua aprobar spec            (sin terminal interactivo)
⚠  estado.json dice que la spec está aprobada, pero no consta de forma verificable: La spec no tiene una aprobación registrada y vigente en .sdd/aprobaciones.jsonl (nadie la aprobó con `fragua aprobar spec` en un terminal, o el archivo cambió después).
⚠    Se aprueba de nuevo para dejar el registro.
✗ Aprobar exige un terminal interactivo real (stdin y stdout deben ser un TTY) y que una persona teclee el código que se muestra. No hay forma de saltarse este requisito: ejecuta «fragua aprobar» tú, en tu propia terminal, no desde un agente, un script ni la CI.     exit=1

$ fragua step plan
✗ Guard bloqueó la transición: La spec no tiene una aprobación registrada y vigente en .sdd/aprobaciones.jsonl (nadie la aprobó con `fragua aprobar spec` en un terminal, o el archivo cambió después). Ejecuta: fragua aprobar spec
  Para forzar la transición: fragua step plan --force --motivo "por qué"     exit=1

$ fragua run --tasks tareas.json        (con pipeline_step: code escrito a mano; se omiten las dos líneas «SIN MODELO REAL»)
✗ La spec no tiene una aprobación registrada y vigente en .sdd/aprobaciones.jsonl (nadie la aprobó con `fragua aprobar spec` en un terminal, o el archivo cambió después). Ejecuta: fragua aprobar spec (etapa: "code"; --force lo omite, y queda registrado)     exit=1
```

```mermaid
sequenceDiagram
  participant P as Persona
  participant T as Terminal real
  participant F as fragua aprobar spec
  participant R as aprobaciones.jsonl
  participant E as estado.json
  P->>T: abre su propia terminal
  T->>F: ejecuta la orden
  F->>P: muestra la spec y un codigo de un solo uso
  P->>F: teclea el codigo
  F->>R: registra quien, cuando, que y el hash de spec.md
  F->>E: marca spec_aprobado
  Note over R,E: Si spec.md cambia despues, el hash ya no coincide
```

*Qué se debe ver:* la aprobación pasa por una persona y deja un registro con el hash del archivo. El hash es una huella del contenido: si cambias una letra de `spec.md`, el registro deja de valer.

**Qué la invalida.**

| Qué pasa | Efecto | ¿Se vio ejecutado? |
|---|---|---|
| Aprobar sin terminal real (desde el chat, un script o la CI) | se rechaza; no hay opción para saltarlo | sí |
| Escribir `spec_aprobado: true` a mano en `estado.json` | no sirve: se exige el registro firmado | sí |
| Pasar a `plan` o a `code` sin registro vigente | el comando se detiene | sí |
| Cambiar `spec.md` después de aprobarla | el hash no coincide y hay que aprobar de nuevo | no; lo declara el código (`verificarAprobacionDeSpec`) y la documentación |
| `fragua step <paso> --force --motivo "…"` | salta la comprobación, con motivo de al menos 10 caracteres, y deja un evento firmado `pipeline_step_forzado` | no |

**Cómo leerlo.** La aprobación es una puerta contra el olvido y contra el atajo del modelo, no contra una persona decidida. La clave que firma vive en una carpeta local que el mismo usuario puede leer (límite D10 del DOFA). Entre personas distintas no es un control. Además, el análisis DOFA (D4) señala que el propio proyecto aprobó sus once especificaciones por delegación y las anotó un agente, algo que su constitución prohíbe. Esta guía no marca ninguna aprobación.

**Qué pasa si falla.** Si el terminal no es interactivo, el mensaje lo explica y sale con 1. Si la spec no existe o no se puede leer, el mensaje dice que no se aprueba algo que no se puede fijar con un hash.

**Qué no se ha comprobado.** La aprobación con un terminal real: no se pudo teclear un código. Tampoco se vio la invalidación por cambio de contenido, aunque la regla está en el código.

---

## Escenario 6. Un ciclo que falla las pruebas, reintenta y termina en revisión humana

**Situación.** Ya hay una especificación aprobada, un plan y una tarea `T1`. Lanzas `/sdd.implementar` (o `fragua run`) y las pruebas no pasan.

**Lo que se probó.** Nada de este escenario se ejecutó: exige Docker en marcha y un modelo real. Lo que sigue se construye leyendo el código (`core/ciclo/router.js`) y `docs/ciclo-verificado.md`. Las salidas están marcadas como ilustrativas.

**El grafo de una tarea de código.** Estos son los nodos, tal como los describe la documentación:

```mermaid
flowchart LR
  planner --> retriever --> qa --> coder --> sandbox
  sandbox --> router{"router"}
  router -->|"codigo 0 y motor.mutacion: no"| ok["tarea completada"]
  router -->|"codigo 0 y mutacion informar o exigir"| mut["mutacion"]
  mut -->|"informar, o puntuacion suficiente"| ok
  mut -->|"exigir y puntuacion baja"| refuerzo["refuerzo de pruebas"]
  refuerzo --> sandbox
  mut -->|"sigue baja o no se pudo medir"| humano["revision humana"]
  router -->|"falla y quedan intentos"| coder
  router -->|"tope o fallo del entorno"| humano
```

*Qué se debe ver:* un bucle `coder`, `sandbox` y `router`. El `router` solo mira el código de salida de las pruebas y un estado de control, nunca el texto de una respuesta del modelo. El diagrama incluye la medición por mutación y el refuerzo de pruebas: con `motor.mutacion: no` el nodo de mutación no existe y un pase termina directamente en éxito (`core/ciclo/grafo.js:58-59`); omite otros motivos de pausa (hay doce en total, capítulo 4) y **no se renderizó**: su sintaxis se revisó a mano. Una versión anterior omitía la mutación y el refuerzo y mostraba un solo camino al éxito.

Qué hace cada nodo: el **planner** (agente arquitecto) descompone la tarea; el **retriever** reúne los archivos que declara; **qa** (agente tester) escribe las pruebas antes de que exista la implementación y comprueba que fallen; **coder** implementa y no puede tocar las pruebas; **sandbox** ejecuta las pruebas en un contenedor sin red.

**Las reglas del `router`, leídas del código.** Se evalúan en este orden:

| Orden | Condición | Resultado |
|---|---|---|
| 1 | el entorno falló (Docker, el contenedor no arranca) | revisión humana, motivo `infraestructura` |
| 2 | pasó, pero hay señales sospechosas | revisión humana, motivo `exito_sospechoso` |
| 3 | pasó (código 0, hay pruebas y están intactas) | éxito |
| 4 | el presupuesto está agotado | revisión humana, motivo `presupuesto` |
| 5 | las últimas 3 ejecuciones fallaron con **la misma salida** (`motor.sin_progreso`) | revisión humana, motivo `sin_progreso` |
| 6 | se alcanzó el máximo de iteraciones (`motor.max_iteraciones`, 5) | revisión humana, motivo `iteraciones` |
| 7 | ninguna de las anteriores | vuelve al `coder` |

El éxito se evalúa antes que los topes: pasar en la quinta ejecución es un éxito. Además, antes de implementar, las pruebas recién escritas deben **fallar**; si pasan sin implementación, el agente de pruebas las reescribe una vez y, si vuelven a pasar, la tarea se pausa con `pruebas_no_fallan` sin llamar al implementador.

**Línea de tiempo ilustrativa.** Dos desenlaces posibles de la misma tarea, con los valores por defecto. No es un registro real.

```mermaid
stateDiagram-v2
  [*] --> Pruebas_en_rojo
  Pruebas_en_rojo --> Iteracion_1
  Iteracion_1 --> Iteracion_2: fallan
  Iteracion_2 --> Iteracion_3: fallan
  Iteracion_3 --> Revision_humana: misma salida 3 veces
  Iteracion_3 --> Iteracion_4: fallan con salida distinta
  Iteracion_4 --> Iteracion_5: fallan
  Iteracion_5 --> Revision_humana: tope de 5 iteraciones
  Iteracion_2 --> Exito: pasan
  Iteracion_3 --> Exito: pasan
  Iteracion_4 --> Exito: pasan
  Iteracion_5 --> Exito: pasan
```

*Qué se debe ver:* dos salidas hacia revisión humana (salida repetida tres veces, o quinta iteración) y cuatro caminos al éxito. No hay camino de «el modelo dice que está bien».

**Salida ilustrativa, no ejecutada aquí.** Esta es la forma que el código da a la pausa (función `informarRevision` de `core/engine-cli.js`); el texto del motivo es el de su tabla `MOTIVOS_LEGIBLES`. El detalle de la tarea, que el código imprime debajo, lo decide cada ejecución y aquí se omite.

```text
⚠ 1 tarea(s) esperan tu decisión:
  ⏸ T1: las pruebas fallan igual varias veces seguidas: puede que estén rotas (mira el detalle)

  Opciones:
    fragua resume --decision continuar [--iteraciones-extra N] [--presupuesto-extra USD]
    fragua resume --decision aceptar     (dar la tarea por buena tal como está)
    fragua resume --decision abortar     (restaurar los archivos al estado previo)
  Mientras no decidas, no se gasta nada.
```

El proceso termina con código 3.

**Cómo leerlo y qué decidir.**

- **`continuar`**: con `sin_progreso`, el agente de pruebas reescribe las pruebas. Con `iteraciones` admite `--iteraciones-extra N`.
- **`aceptar`**: da la tarea por buena tal como está. Antes de implementar, cierra la tarea sin código; el propio proyecto lo advierte (C-8 en `PROBLEMAS-CONOCIDOS.md`).
- **`abortar`**: restaura los archivos al estado anterior a la tarea. La tarea queda omitida.
- Si lo que falla es una prueba rota por sí misma (por ejemplo, un archivo de prueba que no carga porque usa el sistema de módulos equivocado), el implementador no puede arreglarla: no puede tocar las pruebas. Por eso existe la regla 5.

Hay límites que la documentación declara: la regla 5 es una comparación de igualdad de salida, no un diagnóstico, y no detecta fallos cuya salida cambia cada vez (valores aleatorios, rutas temporales) ni los tiempos agotados. En esos casos el ciclo sigue hasta el tope de iteraciones.

**Qué pasa si `resume` se llama sin decisión.** Con tareas pausadas muestra el motivo y no gasta. Se probó la versión sin tareas pendientes (real):

```text
$ fragua resume
❯ Retomando desde pipeline step: discovery
  Tareas pendientes: 0
✓ Todas las tareas registradas están completadas.
```

(Con una línea de aviso «SIN MODELO REAL» al principio y al final, por el proveedor de pruebas.)

**Qué no se ha comprobado.** Todo el bucle de este escenario con un modelo real o guionizado: aquí solo se leyó el código. La documentación indica 24 ejecuciones reales de tareas pequeñas (2026-10-09 y 2026-10-10), que no se repitieron, y dice que el bucle convergió cuando las pruebas eran correctas. Nada de esto se hizo en Linux ni en macOS.

---

## Escenario 7. El tope de gasto alcanzado

**Situación.** Cada llamada al modelo cuesta dinero. Fragua pone un tope por sesión (una orden `run` y sus reanudaciones). Quieres saber cuál es, cómo cambiarlo y qué ocurre al llegar.

**Comandos y salida real.**

```text
$ fragua config show presupuesto
❯ Sección: presupuesto
presupuesto:
  tope_usd: 2.00                # al alcanzarlo no se inicia ninguna llamada más
  umbral_degradacion_usd: 1.50  # a partir de aquí se usa un modelo más barato
  degradar_a: escalon           # escalon (opus → sonnet → haiku) | local
```

Cambiar el tope por debajo del defecto funciona. Cambiarlo por encima, no:

```text
$ fragua config set presupuesto.tope_usd 0.5
~  presupuesto.tope_usd: 2.00      […] → 0.5
✓ Actualizado en .sdd/sdd.config.yaml

$ fragua config set presupuesto.tope_usd 10
$ fragua run --tasks tareas.json --force
[Fragua] .sdd/sdd.config.yaml pide presupuesto.tope_usd = 10, por encima del tope por defecto (2): se ignora. Un archivo del proyecto no puede subir tu tope de gasto. Si es tu proyecto, define FRAGUA_BUDGET_USD en tu entorno.
```

La razón es de seguridad: un archivo de un repositorio ajeno no debe poder subir lo que gastas. Para subirlo hay que declararlo en **tu entorno** con `FRAGUA_BUDGET_USD`. El orden de autoridad es entorno, luego la orden, luego el archivo del proyecto.

**Un tropiezo real con `config get` y `config set`.** La primera vez, ambas órdenes respondieron que la clave no existía:

```text
$ fragua config get presupuesto.tope_usd
⚠  Clave "presupuesto.tope_usd" no encontrada en sdd.config.yaml
$ fragua config set sesion.modo rapido
⚠  Clave "sesion.modo" no encontrada — verifica el nombre exacto con 'fragua config show'
```

La clave sí existe. La causa: el archivo copiado por `init` tenía finales de línea de Windows (`\r\n`), y el lector de `config get` y `config set` usa expresiones que no admiten el `\r`. Al convertir el archivo a finales de línea Unix (`\n`), las mismas órdenes funcionaron (salida real de arriba). En un paquete instalado de otra forma, los finales de línea pueden ser distintos; en esta copia de trabajo, `git config core.autocrlf` valía `true`. Es un defecto que se observó una vez en una máquina, no una regla general. `config show` sí funciona con ambos finales.

**Qué ocurre al llegar al tope (descripción, no salida).** Según `docs/ciclo-verificado.md`:

- Al llegar al umbral (1,50 USD por defecto), las llamadas siguientes usan un modelo un escalón más barato.
- Al llegar al tope, no se inicia ninguna llamada más. El exceso máximo es el costo de una llamada.
- Si el implementador ya escribió código cuando se agota el presupuesto, las pruebas se ejecutan igualmente, porque no cuestan: si pasan, la tarea termina bien.
- La tarea se pausa con el motivo `presupuesto` y el proceso sale con 3.

```mermaid
flowchart TD
  A["Llamada al modelo"] --> B{"Gasto acumulado"}
  B -->|menor que 1,50| C["Modelo del nivel pedido"]
  B -->|entre 1,50 y 2,00| D["Modelo un escalon mas barato"]
  B -->|2,00 o mas| E["No se inicia otra llamada"]
  E --> F["Pausa: motivo presupuesto, sale con 3"]
  F --> G["resume con decision continuar y presupuesto extra"]
```

*Qué se debe ver:* tres tramos de gasto con valores por defecto. Solo el último pausa; el segundo ahorra sin avisar con una pausa.

**Salida ilustrativa, no ejecutada aquí.** La pausa por presupuesto usa el mismo formato del escenario 6:

```text
⚠ 1 tarea(s) esperan tu decisión:
  ⏸ T1: se alcanzó el tope de gasto de la sesión
```

Para seguir: `fragua resume --decision continuar --presupuesto-extra 1`. Una ampliación vale para el resto de la sesión. Las dos formas que sí suben el tope por encima de 2 USD son `FRAGUA_BUDGET_USD` en tu entorno (antes de lanzar) y `--presupuesto-extra` al reanudar; escribir `presupuesto.tope_usd` en el archivo del proyecto no sirve (`core/ciclo/config.js:463-465`). Una decisión que no pueda cumplirse (por ejemplo, ampliar el presupuesto cuando ya se agotaron las iteraciones) se rechaza sin gastar.

**Cómo leerlo.**

- El tope es **por sesión**, no por tarea. El gasto se anota llamada a llamada en `.sdd/motor/<sesión>/gasto.jsonl`.
- El gasto se calcula multiplicando tokens por precios. Los precios vienen de una tabla incluida con fecha de revisión; `doctor` la imprime (en esta ejecución: «revisada el 2026-10-09»). Si un precio cambió, tu configuración puede corregirlo, pero el proyecto no puede bajar el precio de un modelo conocido para esconder gasto.
- Una llamada cancelada por tiempo puede haberse cobrado y su costo de salida no se cuenta: el gasto real puede superar al calculado. Compara con tu factura.

**Qué pasa si falla.** Un precio mal escrito (no numérico, negativo o sin su pareja `_entrada`/`_salida`) impide empezar y el mensaje nombra la clave.

**Qué no se ha comprobado.** Que el tope corte de verdad una sesión real, la degradación de modelo en un caso real y la comparación del gasto calculado con el facturado (la documentación lo lista como no medido). Solo se vio la regla de «el archivo no puede subir el tope».

---

## Escenario 8. Cambiar de proveedor de modelos

**Situación.** Prefieres usar OpenAI u Ollama (modelos locales) en vez de Anthropic, o quieres saber qué tan probado está cada uno.

**Cómo se elige.** Dos formas; la del entorno manda:

```bash
export FRAGUA_LLM_PROVIDER=openai       # o: anthropic, ollama, gemini, stub
```

```yaml
# .sdd/sdd.config.yaml
llm:
  provider: ollama
```

La clave va siempre en el entorno (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`); una `api_key` escrita en el archivo se ignora con un aviso. Sin ninguna señal, el proveedor es Anthropic.

**Salida real de `fragua doctor`** con cada proveedor y sin su clave (solo las líneas del proveedor):

```text
FORGE_LLM_PROVIDER=openai
✓ Proveedor en uso: openai
⚠  OPENAI_API_KEY no definida — se omite el ping. […]

FORGE_LLM_PROVIDER=gemini
✓ Proveedor en uso: gemini
⚠  GEMINI_API_KEY no definida — se omite el ping. […]

FORGE_LLM_PROVIDER=ollama
✓ Proveedor en uso: ollama
❯ Ping al LLM (proveedor: ollama, modelo: llama3.2:3b)...
⚠  Error inesperado al contactar el LLM: fetch failed
```

Con Ollama no hay clave que faltar, así que `doctor` intentó el ping y falló porque no había servidor local. El informe también lista el modelo que corresponde a cada nivel, tal como lo imprimió:

| Nivel | anthropic | openai | ollama | gemini |
|---|---|---|---|---|
| alto (`opus`) | claude-opus-5-5 | gpt-4o | deepseek-r1:14b | gemini-3.1-pro-preview |
| medio (`sonnet`) | claude-sonnet-5-5 | gpt-4o-mini | qwen2.5-coder:7b | gemini-3.6-flash |
| económico (`haiku`) | claude-haiku-5-5 | gpt-4o-mini | llama3.2:3b | gemini-3.1-flash-lite |

**Qué está probado y qué no** (según `docs/ESTADO-ACTUAL.md`, que lo declara; no se repitió aquí):

| Proveedor | Estado declarado |
|---|---|
| Anthropic | probado con llamadas reales (24 ejecuciones de tareas pequeñas en 2026-10) |
| OpenAI y compatibles | pasa la batería de conformidad contra **servidores falsos**; sin llamadas reales |
| Ollama | igual que OpenAI: servidores falsos |
| Gemini | por HTTP, probado solo contra un servidor falso; el propio documento de configuración lo marca «sin probar con la API real» |
| `stub` | proveedor de pruebas; devuelve respuestas de relleno y su resultado «NO es evidencia» |

Dos limitaciones más, de la documentación: el implementador por turnos (`motor.implementador: turnos`) solo funciona con Anthropic (con los demás, el ciclo usa el modo de bloque y deja un aviso en el registro); y los proveedores locales cuestan 0 aunque les pongas precio.

```mermaid
flowchart TD
  A["Quiero otro proveedor"] --> B{"Variable FRAGUA_LLM_PROVIDER?"}
  B -->|si| E["Manda el entorno"]
  B -->|no| C{"llm.provider en el archivo?"}
  C -->|si| F["Se usa el del archivo"]
  C -->|no| D["Se deduce de las claves: Anthropic, OpenAI, Ollama, Gemini"]
  E --> G{"Nombre valido?"}
  F --> G
  D --> G
  G -->|no| H["Se detiene con la lista de validos"]
  G -->|si| I["Se usa ese proveedor"]
```

*Qué se debe ver:* el entorno gana al archivo, y un nombre inválido corta el flujo en vez de caer en otro proveedor.

**Cómo leerlo.** Cambiar de proveedor no cambia la metodología. Cambia el modelo que escribe pruebas y código, y con él la calidad y el precio. El veredicto de las pruebas sigue saliendo del contenedor, no del modelo, pero un modelo más débil produce más iteraciones, y cada iteración gasta dentro del tope.

**Qué pasa si falla.** Sin clave, `run` sale con 6. Con un servidor Ollama no disponible, el ciclo pausa con motivo `infraestructura` (según la documentación, que describe «falló Docker o el proveedor de modelos»). Un `base_url` remoto en el archivo del proyecto se ignora salvo que tú lo permitas con `FRAGUA_LLM_HOSTS`.

**Qué no se ha comprobado.** Ninguna llamada real a ningún modelo: no había claves. No se probó OpenAI, Ollama ni Gemini en un ciclo, ni siquiera con servidores falsos; solo se leyó lo que declara el proyecto y se ejecutó `doctor`.

---

## Escenario 9. Usar solo `fragua verificar`, sin adoptar el resto

**Situación.** Ya tienes un proyecto con pruebas y no quieres especificaciones ni agentes. Solo quieres un veredicto fiable: ¿pasan las pruebas dentro de un contenedor aislado, sin red?

`verificar` no llama a ningún modelo, no pide clave y no depende del anfitrión. Detecta el lenguaje (JavaScript/TypeScript, Python o Go), prepara una imagen con las dependencias declaradas y ejecuta tus pruebas en un contenedor sin red.

**Comandos.**

```bash
fragua verificar                              # usa el comando de pruebas del proyecto (aquí, npm test)
fragua verificar --comando "npm test" --json
fragua verificar --comando "npm test" --registrar
fragua verificar --comprobar-evidencia
```

**Salida real, con Docker parado** (el caso que se dio):

```text
$ fragua verificar --json
{"formato":1,"veredicto":"infraestructura","codigoSalida":4,"motivo":"Docker no está disponible: failed to connect to the docker API […]","codigoPruebas":null,"comando":"npm test","lenguaje":"javascript","imagen":null,"duracionMs":213,"cortePorTiempo":false,"cortePorMemoria":false,"salida":"","avisos":[],"mutacion":null,"registro":null}
exit=4

$ fragua verificar --comando "npm test" --registrar
INFRAESTRUCTURA: no se pudo ejecutar el aislamiento; no se ejecutó nada en tu equipo.
Motivo: Docker no está disponible: failed to connect to the docker API […]
Comando: npm test
Lenguaje: javascript
Registro: .sdd/verificaciones/20261129-020306485Z-43cbbf29.json
Garantía: G0 consultivo: sin verificar · firma local, no verificable por terceros — ejecuta `fragua verificar` para subir el nivel
exit=4

$ fragua verificar --comprobar-evidencia
Cadena de evidencia: íntegra y firmada (1 informe(s)).
Cabeza: 772285c6f7886e884b743493978c9b5066bfa0535461ff88406787e4b4536611
Cabeza guardada en tu estado de usuario: coincide.
exit=0

$ fragua verificar --nada
✗ Opción desconocida: --nada. Uso: fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json] […]
exit=1
```

**Qué archivos cambian.** Con `--registrar` aparece `.sdd/verificaciones/<fecha>-<hash>.json`. Sin esa opción, `verificar` no escribe nada en el proyecto. Las órdenes `--comprobar-evidencia`, `--comprobar-aprobaciones` y `--criterios` son de solo lectura.

**Tabla de códigos de salida** (de `core/verificar/resultado.js`):

| Veredicto | Código | Significa |
|---|---|---|
| `pasa` | 0 | las pruebas terminaron con 0 y se ejecutó al menos una |
| `falla` | 1 | las pruebas fallaron |
| `sin_pruebas` | 1 | no se ejecutó ninguna prueba: cero pruebas no es éxito |
| `infraestructura` | 4 | no se pudo ejecutar el aislamiento; no se ejecutó nada |

```mermaid
flowchart LR
  A["Tu proyecto con pruebas"] --> B["fragua verificar"]
  B --> C{"Docker responde?"}
  C -->|no| D["veredicto infraestructura, codigo 4"]
  C -->|si| E["Contenedor sin red con copia del proyecto"]
  E --> F{"Codigo de salida de las pruebas"}
  F -->|0| G["pasa, codigo 0"]
  F -->|otro| H["falla, codigo 1"]
```

*Qué se debe ver:* ningún modelo en el camino. Solo Docker y el código de salida de tus pruebas deciden.

**Cómo leerlo.**

- La salida real de arriba es «INFRAESTRUCTURA», no «falla». Un Docker parado no significa que tus pruebas estén mal, y el código 4 lo distingue del 1. Un script de CI debe tratar 1 y 4 de forma distinta.
- El registro con `--registrar` se escribió aunque no se ejecutó nada. Dice «G0 consultivo: sin verificar»: es un informe firmado con una clave local, no una prueba para terceros. La cadena de evidencia lo declara «íntegra y firmada» porque no se manipuló el archivo, no porque las pruebas pasaran.
- Para usarlo desde otra herramienta, `fragua mcp --perfil verificacion` expone solo la función `verificar`, sin leer ni escribir archivos ni gastar. Un perfil inexistente no arranca el servidor:

```text
$ fragua mcp --perfil nada
[fragua mcp] Perfil MCP no válido: "nada". Los que existen: completo, verificacion, guardian. El servidor no arranca con un perfil que no conoce.
```

- Se puede exportar a archivos con `fragua export --format=speckit|openspec` (formato propio, no conforme con Spec Kit ni OpenSpec); no se ejecutó aquí.

**Qué pasa si falla.** Sin Docker: código 4 y ningún intento de ejecutar fuera del contenedor (`verificar` no tiene opción para ejecutar sin aislamiento). Con pruebas que no encuentran nada: `sin_pruebas`, código 1.

**Qué no se ha comprobado.** Un veredicto `pasa` o `falla` real: Docker estaba parado, así que no hay salida de una ejecución en contenedor. Tampoco la mutación (`--mutacion`), el servidor MCP en marcha ni la exportación. Recuerda que en esa fecha el paquete no estaba publicado: la documentación usa `npx fragua …` en varios sitios, y `npx forge` descargaría otro paquete distinto (riesgo A7 del DOFA). Instálalo clonando el repositorio.

---

## Escenario 10. Integración continua y pruebas en Linux desde Windows

Son dos preguntas distintas que se suelen mezclar. La primera: ¿cómo uso Fragua en la integración continua (CI) de **mi** proyecto? La segunda: ¿cómo pruebo en Linux el propio código de Fragua o el mío si trabajo en Windows?

### 10a. Fragua en la CI de un proyecto

**Lo que existe y se leyó.** El repositorio de Fragua usa, en su propia CI, tres comprobaciones que no necesitan modelo, Docker ni red (`.github/workflows/ci.yml`, trabajo «Criterios y evidencia (sin modelo)»). Texto real del archivo:

```yaml
      - name: Criterios de aceptación con prueba citada
        run: |
          mkdir -p informes
          node cli/index.js verificar --criterios --json > informes/criterios.json
          node cli/index.js verificar --criterios --exigir-cobertura-de-criterios

      - name: Cadena de evidencia
        run: node cli/index.js verificar --comprobar-evidencia --json > informes/evidencia.json
```

Con `--exigir-cobertura-de-criterios`, un criterio de aceptación sin tarea o sin prueba da código 1 y rompe la compilación.

**Una receta para tu proyecto. Salida ilustrativa, no ejecutada aquí.** Es un esquema, no un archivo probado. En esa fecha el paquete no estaba publicado, así que había que clonar el repositorio; la dirección es un marcador.

```yaml
name: verificacion
on: [push, pull_request]
jobs:
  verificar:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
      - uses: actions/setup-node@v5
        with: { node-version: 22 }
      - name: Instalar Fragua desde su repositorio
        run: |
          git clone <direccion-del-repositorio-de-fragua> "$RUNNER_TEMP/fragua"
          npm ci --omit=dev --prefix "$RUNNER_TEMP/fragua"
      - name: Comprobar criterios y evidencia (sin Docker)
        run: |
          node "$RUNNER_TEMP/fragua/cli/index.js" verificar --criterios --exigir-cobertura-de-criterios
          node "$RUNNER_TEMP/fragua/cli/index.js" verificar --comprobar-evidencia
      - name: Veredicto aislado (necesita Docker)
        run: node "$RUNNER_TEMP/fragua/cli/index.js" verificar
```

Dos advertencias. Primera: `verificar --criterios` exige una especificación activa en `.sdd/estado.json`; sin ella responde «No hay una especificación activa» y sale con 1 (se vio en el escenario 3). Segunda: que Docker esté disponible en el ejecutor y que el último paso funcione en la CI no se comprobó. La aprobación de la especificación no puede hacerse en la CI: exige un terminal real.

**Estado de la CI del propio proyecto** (del DOFA, verificado el 2026-11-28): sobre el commit `9689619` pasó entera (Linux con Node 20 y 22, Windows y Docker real); sobre `5e83456`, el commit de estas ejecuciones, **está en rojo**: fallan 40 pruebas, casi todas de `run` y `resume`, que ahora se detienen antes con «No se puede leer la spec para comprobar su aprobación». Es coherente con lo que se vio en el escenario 5 (la puerta de aprobación es estricta y las pruebas antiguas no la cumplen). La CI no cubre macOS.

### 10b. Probar en Linux desde Windows

**Situación.** Trabajas en Windows y quieres saber si una prueba que pasa aquí falla en Linux, donde corre la CI y donde están los contenedores.

`docs/PRUEBAS-EN-LINUX.md` describe tres vías:

| Vía | Qué necesita | Para qué sirve |
|---|---|---|
| A. La CI de GitHub | subir la rama a GitHub | lo más fiel, lo más lento |
| B. Contenedor con Docker Desktop | Docker Desktop en marcha | `node scripts/probar-en-linux.mjs` |
| C. WSL2 con Ubuntu | una distro que no sea `docker-desktop` | `node scripts/probar-en-linux.mjs --via wsl` |

**Salida real** de las dos comprobaciones previas, con Docker parado y sin distro de WSL:

```text
$ node scripts/probar-en-linux.mjs --solo-comprobar
Docker no responde. Arranca Docker Desktop, espera a que diga «Engine running» y vuelve a ejecutar. (Si no lo tienes instalado, usa --via wsl o la CI de GitHub: docs/PRUEBAS-EN-LINUX.md.)
exit=2

$ node scripts/probar-en-linux.mjs --via wsl --solo-comprobar
No hay una distro de WSL utilizable (docker-desktop no cuenta). Instala una desde PowerShell: wsl --install -d Ubuntu. Reinicia si lo pide, crea el usuario de Linux y vuelve a ejecutar.
exit=2
```

Los dos terminan con 2, el código de «falta un prerrequisito». Los demás códigos del script, según la documentación: 0 pasó, el código de la prueba si falló, 64 opciones inválidas, 70 error propio del script.

```mermaid
flowchart TD
  A["Quiero probar en Linux"] --> B{"Que tengo?"}
  B -->|solo GitHub| C["Via A: push y mirar Actions"]
  B -->|Docker Desktop| D["Via B: contenedor node:22"]
  B -->|WSL con Ubuntu| E["Via C: copia en el disco de Linux"]
  D --> F["Se prueba la copia del ultimo commit"]
  E --> F
  F --> G["Resultado en registro-linux.log"]
```

*Qué se debe ver:* las vías B y C prueban una **copia del último commit** (`git archive HEAD`), no tu árbol de trabajo. Si tienes cambios sin confirmar, no se prueban.

**Cómo leerlo.**

- Qué cambia en Linux: mayúsculas en rutas, permisos, finales de línea y separadores de ruta.
- La vía B ejecuta `npm ci && npm test` dentro de `node:<versión>` y guarda el registro en `registro-linux.log`. Dentro del contenedor no hay Docker, así que las pruebas que lo exigen se saltan, salvo con `--con-docker-real`, que monta el socket de Docker del equipo en el contenedor. La propia guía advierte del riesgo: quien controle ese contenedor controla tu Docker. Úsala solo con código en el que confíes.
- Si pasa en Windows y falla en Linux, sospecha de mayúsculas en rutas, permisos, `\r\n` o separadores `\`.

**Qué pasa si falla.** Con Docker parado o sin WSL, el script se detiene con 2 y dice qué hacer. Un fallo de prueba en la primera pasada es información nueva, no una regresión: la guía advierte que al escribirla no existía una pasada verificada de la suite completa en Linux (el DOFA registra una pasada verde sobre `9689619`).

**Qué no se ha comprobado.** Ninguna de las tres vías llegó a ejecutar pruebas: aquí no había Docker ni WSL. La receta de CI es un esquema sin probar, y el comportamiento en macOS, que ninguna vía cubre.

---

## Escenario 11. Un proveedor mal escrito y cómo lo detiene

**Situación.** Escribiste `antrophic` en vez de `anthropic`, o `opnai` en el archivo de configuración. Antes (hasta el 2026-11-24, según la documentación) un nombre desconocido avisaba y seguía con Anthropic. Eso era un riesgo: se enviaría tu código y tus prompts a un proveedor que no elegiste. Hoy se detiene.

**Salida real.**

```text
$ FORGE_LLM_PROVIDER=antrophic fragua run --tasks tareas.json --force
✗ Proveedor de modelos desconocido: "antrophic". Válidos: anthropic, openai, ollama, gemini, stub (alias: claude, gpt, codex, azure, github-models, cursor, local, deepseek, llama, google, test) o una URL http(s) de Ollama. Se detiene en vez de usar otro proveedor: un nombre mal escrito enviaría tu código y tus prompts a uno que no elegiste. Corrige FRAGUA_LLM_PROVIDER (o FORGE_LLM_PROVIDER) o `llm.provider` en .sdd/sdd.config.yaml.
exit=1
```

Lo mismo con `--proveedor antrophic` (exit 1) y con `provider: opnai` en `.sdd/sdd.config.yaml` (exit 1, mismo mensaje con «opnai»). `doctor` lo reporta como aviso, no como error:

```text
$ FORGE_LLM_PROVIDER=antrophic fragua doctor
✓ Provider LLM activo: antrophic
⚠  No se pudo crear el proveedor de modelos: Proveedor de modelos desconocido: "antrophic". Válidos: […]
⚠  3 problema(s) detectado(s). Revisa arriba.
```

Con `provider: opnai` en el archivo, `doctor` imprime además «Provider LLM activo: anthropic (default)» y, más abajo, el mismo aviso de proveedor desconocido: las dos líneas se contradicen. Quien lea solo la primera pensará que se usa Anthropic. `run` no usa Anthropic en ese caso; se detiene.

```mermaid
sequenceDiagram
  participant U as Usuario
  participant R as fragua run
  participant P as Fabrica de proveedores
  participant M as Modelo
  U->>R: FRAGUA_LLM_PROVIDER=antrophic
  R->>P: crear proveedor antrophic
  P-->>R: error, nombre desconocido
  R-->>U: lista de validos y exit 1
  Note over R,M: No se llama a ningun modelo
```

*Qué se debe ver:* el error ocurre antes de cualquier llamada. El modelo no aparece en el camino.

**Qué archivos cambian.** Ninguno.

**Cómo leerlo.** El mensaje trae la lista de nombres válidos y los alias. Una dirección `http(s)://…` también es válida: se trata como un servidor Ollama. El mensaje nombra los dos sitios donde se puede corregir: la variable de entorno y `llm.provider`.

**Qué pasa si falla.** No hay «segundo intento» ni alternativa automática. Esa es la decisión de diseño: detenerse es la decisión de diseño, en lugar de caer en un proveedor distinto.

**Una diferencia entre órdenes.** `fragua status` con el proveedor mal escrito imprimió el estado normal y salió con 0: el proveedor no se crea para consultar el estado. `fragua verificar` salió con 4 por Docker, no por el proveedor, porque no usa modelo. El error de proveedor solo aparece en las órdenes que lo necesitan.

**Qué no se ha comprobado.** El mismo error con la variable en minúsculas o mayúsculas mezcladas, y con los alias en todas las combinaciones. Tampoco se comprobó que `FRAGUA_LLM_PROVIDER` y `FORGE_LLM_PROVIDER` con valores distintos se resuelvan como indica la documentación (la más restrictiva, o un error).

---

## Escenario 12. Un proyecto con `"type": "commonjs"`: el defecto D2 y su corrección

> **Actualización 2026-11-29: el defecto D2 ya no se reproduce en `tmp/unificar`.** Repetí el escenario con la rama corregida (proyecto con `"type": "commonjs"`, `fragua init`, el guardián ejecutado como lo hace Claude Code, `fragua doctor`): `init` copia `.claude/hooks/package.json` con `"type": "module"`; con `ls` el guardián sale con 0; con `rm -rf /` sale con 2 y el motivo; `doctor` dice «El guardián funciona» y «Hook válido» para los cuatro hooks `[V, ejecutado]`. **Las salidas «reales» de esta sección con el error `SyntaxError` son del 2026-11-28 sobre `5e83456` y hoy no se obtienen con la rama corregida**; se conservan para que se vea qué fallaba. La corrección está integrada en la rama local `tmp/unificar` (`86b8d4c`, fusión `809032d`) y **sin publicar**: quien instale desde la rama publicada (`5e83456`) todavía lo sufre.

**Situación.** Creaste el proyecto con `npm init -y`. En esta versión de npm, el `package.json` que escribe lleva `"type": "commonjs"`. Instalas Fragua y, en lugar de funcionar, el guardián bloquea la herramienta.

**Por qué ocurre.** Los hooks que `init` copia a `.claude/hooks/` están escritos como módulos ES (usan `import`). Node decide cómo cargar un archivo `.js` mirando el `package.json` más cercano hacia arriba. En un proyecto `commonjs`, lo carga como CommonJS y falla. El guardián se ejecuta **antes** de cada acción de Claude Code y está diseñado para fallar cerrado: si no se puede ejecutar, bloquea la acción.

**Comandos.**

```bash
# package.json con "type": "commonjs", como lo deja npm init -y
fragua init
echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | node .claude/hooks/pre-tool-guard.js
fragua doctor
```

**Salida real del 2026-11-28 (sobre `5e83456`; ya no se reproduce con la rama corregida).** `init` termina bien (código 0). El guardián, ejecutado como lo hace Claude Code, falla incluso con una orden inofensiva:

```text
(node:17692) Warning: Failed to load the ES module: <carpeta>\.claude\hooks\pre-tool-guard.js. Make sure to set "type": "module" in the nearest package.json file or use the .mjs extension.
<carpeta>\.claude\hooks\pre-tool-guard.js:21
import { createInterface } from "node:readline";
^^^^^^

SyntaxError: Cannot use import statement outside a module
[…]
exit=1
```

El `settings.json` que escribió `init` envuelve esa llamada así (texto real, partido en dos líneas):

```text
node "$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-guard.js" || { [ $? -eq 2 ] || echo "FORGE bloqueó la acción: el guardián no se pudo ejecutar
(¿falta .claude/hooks/pre-tool-guard.js o node?). Ejecuta: fragua doctor" >&2; exit 2; }
```

Es decir: si el guardián sale con cualquier código distinto de 0 y 2, la orden fuerza el 2 y la acción se bloquea. En un proyecto `commonjs`, Claude Code no podría usar herramientas protegidas.

`doctor` lo detecta, pero su sugerencia no lo arregla:

```text
⚠  El guardián NO funciona (.claude/hooks/pre-tool-guard.js): con un evento benigno respondió 2 (debía ser 0): (node:20796) Warning: Failed to load the ES module: […]. Repara con: fragua init (reinstala los hooks) o restaura el archivo.
⚠  Hook con error de sintaxis: .claude/hooks/pre-tool-guard.js
⚠  Hook con error de sintaxis: .claude/hooks/agent-memory.js
⚠  Hook con error de sintaxis: .claude/hooks/post-write-conventions.js
⚠  Hook con error de sintaxis: .claude/hooks/context-manager.js
```

Reinstalar con `fragua init` no cambia nada, porque copia los mismos archivos al mismo sitio.

**La corrección.** El análisis DOFA (D2) la lista como corregida en el commit `86b8d4c`, que el 2026-11-28 estaba **sin integrar** en la rama que se usó aquí (`5e83456`) y hoy está integrado en `tmp/unificar`. El mensaje de ese commit dice que copia un archivo `guardian/package.json` con `{"type": "module"}` junto a los hooks, y que añade una prueba que instala en proyectos `commonjs`, `module` y sin campo `type`. Para comprobar el mecanismo se hizo a mano lo mismo que hace esa corrección: crear `.claude/hooks/package.json` con ese contenido.

```json
{
  "type": "module"
}
```

Con ese archivo, salida real:

```text
$ echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | node .claude/hooks/pre-tool-guard.js
exit=0

$ echo '{"tool_name":"Bash","tool_input":{"command":"rm -rf /"}}' | node .claude/hooks/pre-tool-guard.js
Fragua evitó esta acción (borrado recursivo de la raíz, la carpeta personal, el directorio actual o un disco).
[…]
Comando bloqueado: rm -rf /          exit=2
```

Y `doctor` pasa: «✓ El guardián funciona […]» y «✓ Hook válido» para los cuatro hooks. Además, ejecutar `fragua update` después no borró el archivo.

```mermaid
flowchart TD
  A["Claude Code va a usar una herramienta"] --> B["Ejecuta pre-tool-guard.js"]
  B --> C{"package.json mas cercano dice type?"}
  C -->|module| D["Carga como ESM: funciona"]
  C -->|commonjs| E["Carga como CommonJS: SyntaxError"]
  E --> F["El guardian falla cerrado: accion bloqueada"]
  G["Correccion: hooks/package.json con type module"] --> D
```

*Qué se debe ver:* la bifurcación en el `package.json` más cercano al hook. El archivo de la corrección está en la carpeta `hooks`, más cerca que el de tu proyecto, y por eso gana.

**Cómo leerlo.**

- El fallo ocurre justo después de `init`, en un proyecto creado con el comando más habitual, y por eso el análisis lo cuenta entre los defectos que había que corregir antes de enseñar el camino a una persona nueva.
- Fallar cerrado es correcto para un guardián: un guardián que se rompe y deja pasar todo sería peor. Lo que falló es la instalación, no ese criterio.
- Mientras la corrección no esté publicada, la solución provisional es el archivo manual de arriba, o poner `"type": "module"` en el `package.json` del proyecto si tu código lo admite. Con la rama `tmp/unificar`, `init` ya copia ese archivo.

**Qué pasa si falla la corrección manual.** Si tu proyecto usa un `package.json` en una carpeta superior con otra configuración, el archivo más cercano al hook (el de `.claude/hooks/`) es el que cuenta. No se probó otra disposición.

**Qué no se ha comprobado.** El 2026-11-28 la rama con la corrección no se instaló: solo se leyó su mensaje y su archivo, y se reprodujo su mecanismo a mano; el 2026-11-29 sí se instaló y se ejecutó en una carpeta temporal (ver arriba). Tampoco se comprobó cómo se comporta Claude Code real cuando el guardián bloquea por este motivo.

---

## Lo que muestran los doce escenarios, sin adornos

**Lo que funcionó como se documenta, con salida real.**

- `init` instala lo que dice y reparte los archivos como la matriz de anfitriones indica.
- `doctor` diagnostica Docker parado, clave ausente, proveedor desconocido y guardián roto, y termina con un «Siguiente paso».
- Las puertas se cierran por fuera del modelo: aprobación con terminal real, tope de gasto que un archivo no puede subir, proveedor mal escrito que detiene la ejecución, Docker ausente que da 4 sin ejecutar nada fuera.

**Lo que se encontró que no encaja.**

- El defecto D2 (escenario 12) se reprodujo el 2026-11-28; el 2026-11-29 ya no se reproduce con la rama corregida (sin publicar).
- `config get` y `config set` no encontraron claves que existían, con un archivo de finales de línea Windows (escenario 7); `config get` se corrigió en `tmp/unificar` (fase 2B, `split(/\r?\n/)`). `config set` no se volvió a comprobar.
- `doctor`, con un proveedor mal escrito en el archivo, dice a la vez que el proveedor activo es Anthropic y que el proveedor es desconocido (escenario 11).
- `docs/TROUBLESHOOTING.md` dice que `run` sin clave corre en modo `stub`; en este commit sale con 6.
- El primer paso del camino documentado (`/sdd.especificar`) exigía una constitución que el perfil esencial no sabe crear (escenario 1); en `tmp/unificar` crea una provisional «BORRADOR — sin ratificar», sin probar en Claude Code real.

**Lo que no se pudo ver nunca.** Una ejecución del ciclo con Docker y un modelo reales, una aprobación firmada, un veredicto `pasa` o `falla` de `verificar`, cualquier herramienta distinta de Claude Code en uso real, y todo en Linux o macOS. Cada una de esas ausencias está declarada por el propio proyecto o por el DOFA de 2026-11-28.

---
**Navegación:** [Índice](00-indice.md) · [← Fortalezas, debilidades y competencia](05-fortalezas-debilidades-y-competencia.md)
