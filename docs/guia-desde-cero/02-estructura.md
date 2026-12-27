# 2. Cómo está organizado el repositorio

> **Foto del 2026-11-28:** lo que este capítulo dice del paquete, de ramas y de pruebas es de esos días. La 5.0.0-beta.1 está en npm desde el 2026-12-07; la 5.0.0-beta.3 no está publicada.
>
> **Estado (2026-12-06): guía histórica del 2026-11-28, conservada en el paquete como referencia. No es el punto de entrada y, por ahora, no se recomienda a quien llega** (decisión provisional, pendiente de la persona titular: T-18). Para empezar, lee [QUE-ES-FRAGUA.md](../QUE-ES-FRAGUA.md) y el [índice de la documentación](../0-INDICE.md). Las cifras, recuentos y estados de este capítulo son de su fecha (hoy hay, por ejemplo, 14 agentes, 38 comandos y 30 skills: [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md)); lo que cubre y lo que no, en [GARANTIAS-Y-LIMITES.md](../GARANTIAS-Y-LIMITES.md). Fragua es una beta experimental, no apta para producción: las herramientas objetivo son Claude Code y Codex CLI, las demás son experimentales o no se han probado en una sesión real, y Windows es la referencia.
> Las menciones de este capítulo a la rama local `tmp/unificar`, a `origin/desarrollo` y a otra sesión de trabajo son ramas y commits de aquellos días (2026-11-28 a 2026-12-01): no son referencias vigentes. El estado actual está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y [PROBLEMAS-CONOCIDOS.md](../PROBLEMAS-CONOCIDOS.md).

> Escrito el 2026-11-28 para una persona que ya sabe, a grandes rasgos, que Fragua es un marco para especificar y verificar software con ayuda de un modelo de lenguaje, pero que nunca abrió su repositorio. No hace falta saber JavaScript.

> Estado de las cifras: se contaron con comandos el 2026-11-28 sobre la rama `desarrollo` (commit `5e83456`). Los hechos de calidad y los límites vienen de un análisis interno, no publicado: `docs/analisis/DOFA-2026-11-28.md`. Lo que no se pudo ejecutar se marca como «sin probar».

> Actualización 2026-11-29: recontados en la rama local `tmp/unificar` los archivos de `tests/` (363; 242 `*.test.js`), `guardian/` (16) y `plantillas/` (18), y los de una instalación limpia (162 archivos: 6 comandos, 14 agentes, 16 hooks, 17 plantillas, 51 documentos). El resto de cifras sigue siendo del 2026-11-28 sobre `5e83456`. `zzz-export/` no existe en este checkout; la mención anterior (`vacía al listarla`) era un error y se retira.

## 2.0 Cómo leer este capítulo

Este capítulo recorre el repositorio carpeta a carpeta. Responde cuatro preguntas:

1. ¿Qué hay en cada carpeta y quién la lee? Hay tres tipos de lector: **una persona**, **el motor** (el programa en JavaScript del propio proyecto) y **la herramienta de destino** (el asistente de código donde se instala Fragua, por ejemplo Claude Code).
2. ¿Qué capas forman el sistema y qué depende de qué?
3. ¿Qué escribe `fragua init` en el proyecto de una persona usuaria? Se ejecutó de verdad y se muestra el árbol real.
4. ¿Dónde se mira cuando algo falla?

Al final hay una sección sobre lo que resulta confuso. Léela: es parte de la estructura, no un apéndice.

### Vocabulario mínimo

Cada término se explica aquí una vez. Los demás capítulos lo dan por sabido.

| Término | Qué significa en este proyecto |
|---|---|
| **Fragua** | El nombre actual del producto. Se renombró el 2026-10-13 (según `.sdd/INDICE.md`). El paquete de npm se llama `fragua`. |
| **FORGE / forge** | El nombre anterior. Sigue vivo en el código, en la documentación vieja y en la instrucción `/forge`; la orden de terminal `forge` se retiró en la 5.0.0. |
| **`sdd-es`** | Un nombre de orden antiguo, retirado en la 5.0.0. La única orden es `fragua`. |
| **SDD** | «Desarrollo guiado por especificaciones»: primero se escribe qué se quiere (la especificación), luego el plan, luego las tareas, luego el código. |
| **Herramienta de destino** | El asistente de código donde se instala Fragua: Claude Code, Codex CLI, Cursor, etc. El repositorio la llama también «integración» o «anfitrión». |
| **Comando** | Un archivo Markdown (texto) que se escribe como orden en el chat, por ejemplo `/sdd.especificar`. Es texto para el modelo, no código. |
| **Agente** | Un archivo Markdown con una cabecera y un prompt de sistema: «eres el tester, haz esto, no hagas aquello». |
| **Skill** | Una carpeta con un `SKILL.md` que la herramienta carga cuando la necesita. Es un formato común a varias herramientas. |
| **Rol** | Un agente instalado como skill en herramientas que no tienen subagentes. Se explica en la sección 2.5. |
| **Hook** | Un programa pequeño que la herramienta ejecuta antes o después de usar una de sus funciones (por ejemplo, antes de ejecutar un comando de terminal). |
| **Guardián** | El hook `pre-tool-guard.js`: mira cada acción y bloquea las peligrosas. |
| **Motor** | El código de `core/`: ejecuta el ciclo verificado, el aislamiento, la verificación y los servidores. |
| **Ciclo verificado** | El bucle del motor: un modelo escribe pruebas y código; las pruebas se ejecutan en un contenedor; el resultado lo decide el código de salida de las pruebas, no el modelo. |
| **Proveedor de modelos** | El módulo que habla con un servicio de modelos (Anthropic, OpenAI, Ollama, Gemini) o con uno falso de pruebas. |
| **Contenedor / Docker** | Un entorno aislado. Fragua ejecuta ahí las pruebas, sin red. |
| **ADR** | Registro de una decisión de arquitectura: un documento corto con el contexto y la decisión. |
| **`.sdd/`** | La carpeta de artefactos de un proyecto: especificaciones, estado, plantillas. Existe en el repositorio de Fragua (aplicado a sí mismo) y se crea en cada proyecto de quien lo usa. |

## 2.1 Las capas

Fragua no es una sola cosa. Son siete piezas que se pueden usar en parte. Se dibujan por capas para ordenar la explicación, no porque el código las imponga.

**Advertencia de honestidad.** `docs/architecture.md` aclara que no hay una arquitectura de capas estricta: nada en el código ni en las pruebas la impone, y existen importaciones cruzadas (por ejemplo, el ciclo importa de los proveedores de modelos y estos importan de la configuración del ciclo). Lo que sí está acotado es un puñado de dependencias prohibidas, que se listan en la sección 2.7.

```mermaid
flowchart TB
    U["Persona usuaria"]
    subgraph L1["1. Herramienta de destino"]
        HD["Claude Code, Codex CLI, Cursor, Copilot, Gemini CLI, y otras"]
    end
    subgraph L2["2. Metodologia en Markdown"]
        MD["comandos, agentes, skills, plantillas"]
    end
    subgraph L3["3. Guardian de hooks"]
        GU["guardian: guardián, memoria, convenciones"]
    end
    subgraph L4["4. Motor"]
        MO["core y cli: ciclo, verificacion, MCP, API"]
    end
    subgraph L5["5. Proveedores de modelos"]
        PR["Anthropic, OpenAI, Ollama, Gemini, stub"]
    end
    subgraph L6["6. Aislamiento"]
        DK["Docker sin red"]
    end
    subgraph L7["7. Carpeta .sdd del proyecto"]
        SD["especificaciones, estado, plantillas, configuracion"]
    end
    U --> HD
    HD --> MD
    HD --> GU
    MD --> SD
    GU --> SD
    U --> MO
    MO --> PR
    MO --> DK
    MO --> SD
```

Qué se debe ver: la persona entra por dos puertas distintas. Por la herramienta de destino (capas 1 a 3, solo texto y hooks) o por la terminal con el motor (capas 4 a 6). La carpeta `.sdd/` del proyecto es el punto donde ambas coinciden.

| Capa | Qué es | De qué carpeta sale | Quién la lee | Depende de |
|---|---|---|---|---|
| 1. Herramienta de destino | Un programa ajeno a Fragua | No está en el repositorio | La persona | Nada de Fragua |
| 2. Metodología | Texto: comandos, agentes, skills, plantillas | `commands/`, `agents/`, `skills/`, `plantillas/` | El modelo, a través de la herramienta | Solo de la herramienta que lo lee |
| 3. Guardián de hooks | JavaScript autónomo que la herramienta ejecuta | `guardian/` | La herramienta lo ejecuta; la persona lo puede leer | Node; una copia de las reglas de `core/evidencia/` |
| 4. Motor | JavaScript (ESM, sin compilar) | `core/`, `cli/` | La persona por terminal; otros programas por MCP o API | Node 20 o superior; tres paquetes de npm |
| 5. Proveedores de modelos | Módulos que hablan con servicios de modelos | `core/llm-providers/` | El motor | Una clave o un servidor local, según el proveedor |
| 6. Aislamiento | Argumentos de `docker run` y envoltorio de Docker | `core/sandbox/` | El motor | Docker instalado y en marcha |
| 7. `.sdd/` del proyecto | Archivos de texto y JSON | Se crea con `fragua init` | Personas, motor y herramienta | Nada: es el punto de encuentro |

Dos aclaraciones que evitan malentendidos:

- **La capa 2 funciona sin la capa 4.** Se puede instalar y usar la metodología en Claude Code sin ejecutar nunca el motor. En ese caso no hay ciclo verificado: lo que verifica es el propio modelo, leyendo textos. Esa diferencia se retoma en el capítulo de verificación.
- **La capa 4 funciona sin la capa 2.** `fragua verificar` ejecuta pruebas de un proyecto en un contenedor sin pedir ningún modelo (según `docs/mapa-de-modulos.md` y el DOFA: «funciona sin modelo»).

## 2.2 Recorrido por el repositorio, carpeta a carpeta

El repositorio tiene estas carpetas y archivos en la raíz (se listó con `ls -a`). Los números de archivos son los del 2026-11-28; se contaron con `find ... -type f | wc -l`.

```mermaid
flowchart LR
    R["raiz del repositorio"]
    R --> M["Metodologia: commands, agents, skills, skills-generadas, plantillas, presets"]
    R --> E["Motor: core, cli, bin, utils"]
    R --> H["Integracion: guardian, .claude-plugin, instalar.sh, instalar.ps1"]
    R --> V["Verificacion del propio repo: tests, scripts, .github"]
    R --> D["Documentacion: docs, docs-site, README y otros .md"]
    R --> S["Artefactos propios: .sdd"]
    R --> X["Extras: ui, craft, design-systems"]
```

Qué se debe ver: siete grupos. Solo dos (metodología y motor) son «el producto». El resto lo rodea: instalación, pruebas, documentación y piezas auxiliares.

### Metodología (texto para el modelo)

| Carpeta | Contenido real | Quién la lee |
|---|---|---|
| `commands/` | 39 archivos Markdown: `forge.md`, `sdd.md`, `compact.md` y 36 más `sdd.*.md` (como `sdd.especificar.md`). | El modelo, cuando la persona escribe `/sdd.especificar` |
| `agents/` | 14 archivos Markdown, uno por agente (`tester.md`, `arquitecto.md`, `seguridad.md`...). | El modelo; el motor también los carga (`core/agent-registry.js`) |
| `skills/` | 31 carpetas (52 archivos). Cada una con un `SKILL.md` y a veces scripts. | La herramienta, que las activa por descripción |
| `skills-generadas/` | 39 archivos: una skill por comando, generada con `npm run generar-skills`. | El instalador, para herramientas que no leen comandos |
| `plantillas/` | 18 archivos: plantillas de especificación, plan, tareas, ADR, constitución, glosario. | El modelo y las personas, para rellenar |
| `presets/`, `configuracion-ejemplo/` | 12 y 11 archivos. Los presets `lean`, `startup` y `enterprise`, y el `sdd.config.yaml` de ejemplo. | El motor y la persona al configurar |
| `craft/`, `design-systems/` | Guías de diseño y cinco sistemas de diseño en Markdown. | El modelo, en tareas de interfaz |

Nota sobre los 39 comandos: son 39 archivos, no 39 funciones distintas. Muchos son variantes o utilidades. En un proyecto instalado con el perfil por defecto solo llegan 6 (sección 2.4).

### Motor (código que se ejecuta)

| Carpeta | Contenido real | Quién la lee |
|---|---|---|
| `cli/` | 20 archivos. `cli/index.js` recibe la orden (`init`, `doctor`, `run`...) y la reparte; los comandos viven en `cli/comandos/` (`instalar.js`, `doctor.js`, `aprobar.js`, `guardian.js`...). | La persona, escribiendo `fragua <orden>` |
| `core/` | 171 archivos (168 de JavaScript). El motor: ciclo, aislamiento, evidencia, proveedores, MCP, API, integraciones. | El motor; otras herramientas por MCP o API |
| `bin/` | La orden `fragua` (`fragua`, `fragua.cmd`) y un guion de shell (`mapear.sh`). | La persona o las skills |
| `utils/` | Tres módulos auxiliares (índice, memoria episódica, decisiones de arquitectura). | El motor y los hooks |
| `ui/` | Un panel de solo lectura sobre `.sdd/`, que se abre con `fragua ui`. | La persona, en el navegador |

### Integración e instalación

| Carpeta o archivo | Contenido real | Quién lo lee |
|---|---|---|
| `guardian/` | 16 archivos: el guardián (`pre-tool-guard.js`), memoria de agentes, convenciones, índice de código. Son autónomos: se copian al proyecto del usuario. | Claude Code los ejecuta |
| `.claude-plugin/` | `plugin.json` y `marketplace.json`: el paquete como plugin de Claude Code. Incluye la plantilla de `settings.json` que se instala. | Claude Code |
| `instalar.sh`, `instalar.ps1` | Instaladores alternativos para Linux/macOS (experimentales) y Windows. Sin probar en este análisis. | La persona |
| `.mcp.json` | Servidores MCP declarados para el repositorio. Los de este archivo son de desarrollo (por ejemplo `playwright`), no del producto. | La herramienta |

### Verificación del propio repositorio

| Carpeta | Contenido real | Quién la lee |
|---|---|---|
| `tests/` | 383 archivos; 257 son `*.test.js` en la raíz de `tests/` (260 contando subcarpetas), contados el 2026-12-01 en `tmp/unificar`; el 2026-11-29 eran 363 y 242, y el 2026-11-28 sobre `5e83456`, 340 y 218. Por regla, un archivo de pruebas por módulo de `core/`, más pruebas de contrato, de documentación y del guardián. | El ejecutor de pruebas de Node (`npm test`) |
| `scripts/` | Ocho scripts: generar skills, ejecutar pruebas, emular la instalación, probar en Linux. | Los mantenedores y la CI |
| `.github/workflows/` | Tres flujos: `ci.yml`, `docs.yml`, `evals-modelo-real.yml`. | GitHub |

### Documentación y artefactos propios

| Carpeta | Contenido real | Quién la lee |
|---|---|---|
| `docs/` | Más de cien archivos (141 en git y 75 en la raíz de `docs/`, contados el 2026-12-06 sobre `d8c70387`; el 2026-11-28 eran unos 120 y 52). Documentos de uso en la raíz, más subcarpetas: `archivo/` (documentos históricos), `informes/`, `analisis/`, `contrato/` (esquemas públicos), `investigacion/`, `uso-real/`, `guia-desde-cero/`. | Personas |
| `docs-site/` | 5 archivos del sitio publicado. | Personas |
| Raíz: `README.md`, `QUICK-START.md`, `AGENTS.md`, `CLAUDE.md`, `SECURITY.md`, `CHANGELOG.md`, `GOVERNANCE.md`... | Documentos de entrada y de política. `AGENTS.md` lo leen también los agentes. | Personas y agentes |
| `.sdd/` | 246 archivos. El método aplicado al propio proyecto: 53 carpetas de especificaciones, 37 ADR, constitución, glosario, índice. | Personas, y el motor al tratar este repositorio como proyecto |

### El corazón: `core/` por dentro

`core/` es donde está el producto técnico. Resumen por subcarpeta (comprobado con `ls`):

| Subcarpeta | Para qué sirve |
|---|---|
| `core/ciclo/` | El ciclo verificado: grafo de nodos (`grafo.js`), decisiones de ruta (`router.js`), los nodos (`nodos.js`), estado y puntos de guardado sellados, presupuesto, perfiles por rol. |
| `core/sandbox/` | Aislamiento: convierte una política en argumentos de `docker run` (`politica.js`) y ejecuta las pruebas en el contenedor (`sandbox-runner.js`). |
| `core/verificar/` | `fragua verificar`: veredicto sobre código existente, sin modelo. |
| `core/evidencia/` | Cadena de informes firmados, matriz criterio-prueba, reglas del guardián. |
| `core/puertas/` | Puertas de calidad declarables en la configuración. |
| `core/llm-providers/` | Un archivo por proveedor: `anthropic`, `openai`, `ollama`, `gemini`, `stub`. |
| `core/mcp/`, `core/api/` | Un servidor MCP y una API HTTP local, para que otros programas usen el ciclo. |
| `core/integraciones/` | GitHub, GitLab y Jira. |
| `core/instalacion/` | Perfiles de instalación, la tabla de herramientas de destino y los adaptadores a otras herramientas. |
| `core/recuperacion/`, `core/decisions/` | Búsqueda de contexto por archivos y similitud; almacén de decisiones. |
| `core/schemas/`, `core/contrato/` | Esquemas de los formatos públicos y un validador. |

Sobre `core/llm-providers/`: `docs/architecture.md` (revisado el 2026-11-10) dice que Google Gemini no tiene proveedor propio. El archivo `gemini-provider.js` existe hoy en esa carpeta. Según el DOFA, Gemini se probó solo contra un servidor falso. La documentación está desfasada en este punto.

## 2.3 Tres tipos de archivo

Casi todo el repositorio cabe en tres tipos. Distinguirlos ayuda a saber qué se puede editar sin riesgo y qué se prueba.

```mermaid
flowchart LR
    A["Texto de metodologia"] -->|"lo lee el modelo"| B["Comportamiento del asistente"]
    C["Codigo del motor"] -->|"lo ejecuta Node"| D["Resultados verificables"]
    E["Artefactos del proyecto"] -->|"los escriben personas, modelo y motor"| F["Memoria compartida en .sdd"]
    A -.-> E
    C -.-> E
```

Qué se debe ver: dos fuentes distintas (texto y código) que escriben en el mismo lugar (los artefactos). Solo el código del motor tiene pruebas automáticas en el sentido habitual.

| Tipo | Ejemplos | Cómo se «ejecuta» | Se puede probar con pruebas automáticas |
|---|---|---|---|
| **Texto de metodología** | `commands/*.md`, `agents/*.md`, `skills/*/SKILL.md`, `plantillas/*.md` | Un modelo lo lee y lo interpreta. El mismo texto puede dar resultados distintos. | Solo su forma: cabeceras, listas y consistencia entre archivos (por ejemplo `tests/consistency.test.js`). El comportamiento del modelo ante el texto, no. |
| **Código del motor** | `core/**/*.js`, `cli/**/*.js`, `guardian/*.js` | Node lo ejecuta. Mismo código y misma entrada dan la misma salida. | Sí. La suite local tiene unas 4900 pruebas según el DOFA, que no repetí. |
| **Artefactos del proyecto** | `.sdd/estado.json`, `.sdd/especificaciones/<id>/spec.md`, `.sdd/motor/<sesión>/`, `.sdd/sdd.config.yaml` | Se leen y se escriben durante el trabajo. Son el estado. | Los formatos públicos sí tienen esquemas versionados en `docs/contrato/`. |

**Consecuencia práctica, la más importante de esta sección:** una mejora de un texto de metodología cambia lo que el modelo hará, pero ninguna prueba de la suite puede decir si el cambio mejora o empeora el resultado real. En cambio, un error en el motor sí se detecta y se corrige con una prueba. Por eso las garantías fuertes del proyecto (veredicto por código de salida, aislamiento, tope de gasto) están en el motor y no en los textos.

## 2.4 Qué crea `fragua init` en un proyecto

Esta sección se obtuvo ejecutando el comando. Se creó una carpeta temporal fuera del repositorio con un solo archivo, `package.json` (`{"name":"demo","version":"1.0.0"}`), y se ejecutó `node cli/index.js init` desde allí. El paquete no estaba publicado en esa fecha, por eso se invocó el archivo directamente en lugar de `npx fragua`.

### Resultado real: árbol del proyecto tras `init` (perfil esencial, Claude Code)

Archivos de primer nivel (`ls -A`):

```
.claude/
.claudeignore
.sdd/
AGENTS.md
CLAUDE.md
package.json          (el que ya existía)
```

Subcarpetas y recuento de archivos (con `find -type f | wc -l`):

| Ruta creada | Archivos | Qué es |
|---|---|---|
| `.claude/commands/` | 6 | `forge.md`, `sdd.especificar.md`, `sdd.planificar.md`, `sdd.tareas.md`, `sdd.implementar.md`, `sdd.estado.md` |
| `.claude/agents/` | 14 | Los 14 agentes en Markdown |
| `.claude/skills/` | 52 en 31 carpetas | Las 31 skills propias |
| `.claude/hooks/` | 16 (4 en `shared/`) | El guardián y los demás hooks, como copias autónomas |
| `.claude/settings.json` | 1 | Registra los hooks y una lista de permisos (ver nota abajo) |
| `.sdd/plantillas/` | 17 | Plantillas de especificación, plan, tareas, ADR, etc. |
| `.sdd/docs/` | 52 | Copia de la documentación del producto dentro del proyecto |
| `.sdd/sdd.config.yaml` | 1 | La configuración por defecto, con comentarios |
| `.sdd/hooks/README.md` | 1 | Explicación de los hooks |
| `.sdd/especificaciones/`, `arquitectura/`, `memoria/`, `cambios/`, `dominio/definiciones/` | 0 | Carpetas vacías, listas para usarse |
| `AGENTS.md`, `CLAUDE.md`, `.claudeignore` | 1 cada uno | Instrucciones para agentes, sección de Fragua para Claude Code, exclusiones de contexto |

Total del proyecto: 164 archivos (`find . -type f | wc -l`, recontado el 2026-12-01; la ejecución original del 2026-11-28 dio menos), de los cuales solo 1 lo traía la persona.

```mermaid
flowchart TB
    P["proyecto del usuario"]
    P --> C[".claude"]
    P --> S[".sdd"]
    P --> A["AGENTS.md, CLAUDE.md, .claudeignore"]
    C --> C1["commands: 6"]
    C --> C2["agents: 14"]
    C --> C3["skills: 31 carpetas"]
    C --> C4["hooks: guardian y otros"]
    C --> C5["settings.json"]
    S --> S1["plantillas: 17"]
    S --> S2["docs: 51 copias"]
    S --> S3["sdd.config.yaml"]
    S --> S4["especificaciones, arquitectura, memoria: vacias"]
```

Qué se debe ver: de las dos carpetas grandes, `.claude/` es lo que lee la herramienta y `.sdd/` es lo que lee el flujo de trabajo. Las carpetas de artefactos de `.sdd/` nacen vacías.

### Observaciones sobre ese resultado

- **Nace sin constitución.** `.sdd/memoria/` está vacía. La constitución es el documento de reglas del proyecto. Con ella vacía, `fragua init` genera un `AGENTS.md` mínimo y avisa de que, cuando exista constitución, vuelva a ejecutarse `init`. Según el DOFA (D3), el primer paso de la guía documentada (`/sdd.especificar`) ordenaba ejecutar `/sdd.constitucion` primero, y ese comando no se instala en el perfil esencial. *Actualización 2026-11-29:* en `tmp/unificar`, `/sdd.especificar` crea una constitución provisional (`BORRADOR — sin ratificar`, sin fecha de ratificación) si falta; no ratifica nada. Falta comprobar en Claude Code qué hace el modelo; se marca como deducido por lectura.
- **Los 52 archivos de `.sdd/docs/` son una copia.** Son la documentación del producto dentro de cada proyecto. Ocupan espacio y pueden quedar desfasados respecto del paquete.
- **Hasta la fase 2A, `.claude/settings.json` traía permisos de desarrollo** (corregido el 2026-11-29 en `tmp/unificar`: la plantilla ya no los lleva; lo que sigue describe lo que vi el 2026-11-28). La plantilla viene de `.claude-plugin/.claude/settings.json` y su lista `permissions.allow` incluye, por ejemplo, `Bash(node --test tests/)` y `WebFetch(domain:arxiv.org)`. Son permisos que parecen pensados para trabajar en el propio repositorio de Fragua, no en un proyecto ajeno. No pude comprobar si son inocuos en la práctica; lo dejo señalado como cosa a revisar.
- **El guardián se instala copiado.** En `.claude/settings.json` el comando apunta a `.claude/hooks/pre-tool-guard.js` dentro del proyecto. Por eso `guardian/` es autónomo: el proyecto del usuario no tiene `core/`.
- **Con `"type": "commonjs"` el guardián fallaba, y ya no.** El DOFA (D2) lo documentó: los hooks son módulos ESM y fallaban en proyectos creados con `npm init -y`. Está corregido e integrado en `tmp/unificar` (commit `86b8d4c`): `init` copia `guardian/package.json` con `"type": "module"`; sin publicar. Yo no lo probé con un proyecto `commonjs` propio (el `package.json` de mi carpeta de prueba no declaraba `type`); lo confirmó un barrido de instalación independiente desde el paquete empaquetado.

### Ejemplo 1. `fragua doctor` sobre ese proyecto (salida real, recortada)

```
✓ Node 24.20.0 (>=20 requerido) ✓
⚠  ANTHROPIC_API_KEY no está definida — los agentes LLM no funcionarán con el proveedor anthropic
✓ Claude Code CLI no está en PATH (solo hace falta si lo usas como anfitrión)
✓ commands/ (39 entradas)
✓ agents/ (14 entradas)
✓ skills/ (31 entradas)
✓ .claude/commands/ presente (6 comandos)
✓ .sdd/ presente
✓ Integración: claude · perfil: esencial (sin configuración guardada)
✓ pre-tool-guard registrado en .\.claude\settings.json
✓ El guardián funciona: ... deja pasar un evento benigno (0) y bloquea uno peligroso (2) ✓
```

Qué enseña: el diagnóstico distingue lo que falta del entorno (la clave) de lo que está bien (el guardián responde). El `✓` junto a «Claude Code CLI no está en PATH» es literal: `doctor` lo marca bien porque solo es obligatorio si se usa Claude Code como anfitrión. Es una lectura poco intuitiva.

### Ejemplo 2. El mismo `init` con `--perfil completo` (salida real, recortada)

```
✓ Comandos instalados (39 archivos, perfil completo)
✓ Agentes instalados (14 archivos)
✓ Skills instaladas (31 entradas)
```

Qué enseña: el perfil por defecto instala 6 comandos; el completo, 39. Lo que no cambia entre perfiles son los 14 agentes y las 31 skills: llegan siempre. Esa es una de las razones por las que la instalación se siente grande (sección 2.9).

## 2.5 Claude Code frente a las otras 11 herramientas

La tabla de herramientas de destino está en `core/instalacion/herramientas-destino.js`. Tiene 12 filas: `claude`, `generica`, `agents`, `codex`, `zed`, `goose`, `copilot`, `cursor`, `gemini`, `windsurf`, `opencode` y `kiro`. Dos de ellas (`generica` y `agents`) no son herramientas sino carpetas: una a elegir y la común `.agents/skills`. «Las otras 11» incluye esas dos. Contando solo herramientas reales hay 10 además de Claude Code.

Las herramientas objetivo de la beta son Claude Code y Codex CLI; el resto de filas de la tabla son experimentales y la instalación en ellas se comprobó escribiendo archivos, no usando la herramienta.

La diferencia esencial: **Claude Code es la única con instalación nativa**

```mermaid
flowchart TB
    FUENTE["Fuente: commands, agents, skills"]
    FUENTE -->|"copia directa"| CL["Claude Code: .claude con comandos, agentes, skills, hooks, settings"]
    FUENTE -->|"adapta texto y nombres"| OT["Otras herramientas: skills en su carpeta"]
    OT --> SK["27 skills propias"]
    OT --> CM["6 skills de comandos"]
    OT --> RO["14 roles: rol-agente"]
    OT -.->|"solo donde el formato esta confirmado"| NA["Agentes nativos: Copilot, Cursor, Codex, opencode, Kiro, Gemini"]
    OT -.->|"solo con --con-hooks"| HK["Hooks de guardian: algunas herramientas"]
```

Qué se debe ver: Claude Code recibe una copia; las demás reciben una conversión, y los agentes nativos y los hooks son extras que dependen de lo que cada herramienta documenta.

### Qué se instala y qué no

Contrastado ejecutando `fragua init --integracion codex` en otra carpeta temporal (salida real, recortada):

```
✓ No se instalan, son solo de Claude Code (...): cache-audit, compresion-tokens, effort-router, indexar-proyecto
✓ Skills instaladas en ...\.agents\skills: 27 propias + 6 de comandos + 14 roles
✓ Agentes nativos de Codex CLI: 14 en .codex/agents/
✓ No instalado: hooks (guardián, memoria de agentes), settings.json ni CLAUDE.md, que son de Claude Code.
  Sin el guardián, las reglas de AGENTS.md se piden, no se imponen (--con-hooks lo registra donde la herramienta lo admite).
✓ Delegación entre agentes: sin subagentes, un rol se carga y se ejecuta en la misma conversación; lo paralelo pasa a secuencial.
```

| Elemento | Claude Code | Otras (ejemplo: Codex) |
|---|---|---|
| Comandos `/sdd.*` | Archivos en `.claude/commands/` (6 con el perfil esencial) | Se convierten en skills `sdd-*` (6) |
| Skills propias | 31 | 27: se omiten 4 que dependen de scripts de Claude Code |
| Agentes | 14 como subagentes de Claude Code | 14 como skills `rol-*`, y 14 archivos nativos solo donde el formato está confirmado (`.codex/agents/*.toml`) |
| Guardián de hooks | Se instala y se registra en `settings.json` | No por defecto. Existe un adaptador para seis herramientas, con `--con-hooks` |
| `CLAUDE.md` y `settings.json` | Sí | No |
| Cómo se invoca | `/forge "idea"` | Depende: `$forge` en Codex; en otras, pedir «usa la skill forge» |

### Rol frente a subagente

Este es el punto que más se confunde.

- Un **subagente** (Claude Code) es una instancia aparte del modelo con su propio contexto y sus propias herramientas permitidas. El agente principal le delega trabajo y recibe un informe. Pueden ejecutarse varios a la vez.
- Un **rol** es una skill `rol-<agente>` (por ejemplo `rol-tester`). No crea ninguna instancia aparte: el modelo carga las instrucciones del rol y hace ese trabajo **en la misma conversación**. Lo que el texto pida en paralelo pasa a ser secuencial. El archivo del rol lo dice con claridad: «carga estas instrucciones y trabaja como este agente en la conversación actual».

Esto se comprobó en `.agents/skills/rol-tester/SKILL.md`, cuya cabecera guarda el nivel de modelo (`forge-nivel: "medio"`) y las herramientas (`forge-herramientas: "Read Write Grep Glob Bash"`) solo como metadatos. La herramienta de destino no los impone.

### Ejemplo 3. El mismo agente en tres formatos (cabeceras reales)

El agente `tester` en tres sitios, tomado de las carpetas temporales:

```
.claude/agents/tester.md            (Claude Code)
  name: tester
  model: sonnet
  tools: ["Read", "Write", "Grep", "Glob", "Bash"]

.agents/skills/rol-tester/SKILL.md  (rol; Codex y otras)
  name: rol-tester
  metadata: forge-agente: "tester", forge-nivel: "medio",
            forge-herramientas: "Read Write Grep Glob Bash"

.codex/agents/tester.toml           (agente nativo de Codex)
  name = "tester"
  developer_instructions = '''  # Agente: Tester ...
```

Qué enseña: el mismo texto de fondo viaja a tres formatos. Solo en el primero la lista de herramientas es un permiso que la herramienta reconoce. En el segundo es un dato informativo y en el tercero la nota de instalación de Codex avisa de que «solo lectura» va como instrucción, no como límite.

Un límite importante, tomado del DOFA (D8) y de la tabla: el repositorio dice que ninguna herramienta de terceros está probada de punta a punta. La tabla de herramientas cita la documentación oficial de cada una y la fecha de consulta (todas entre 2026-10-13 y 2026-11-24), pero la instalación en ellas se comprobó escribiendo archivos, no usando la herramienta. Varios de esos datos cambiaron en la revisión del 2026-12-05 (por ejemplo, la invocación en Windsurf, hoy Devin, es `/<nombre>`).

## 2.6 Flujo de datos: de un comando al contenedor

Hay dos caminos diferentes y conviene no mezclarlos.

**Camino A: dentro de Claude Code (sin motor).** La persona escribe `/sdd.especificar`. Claude Code lee `.claude/commands/sdd.especificar.md`, el modelo sigue ese texto y escribe archivos en `.sdd/`. Cada acción pasa por el guardián. No interviene Docker ni ningún proveedor de Fragua.

**Camino B: con el motor (`fragua run`).** Es el ciclo verificado.

```mermaid
sequenceDiagram
    participant P as Persona
    participant CLI as cli index
    participant MO as core engine-cli
    participant CI as core ciclo
    participant PM as Proveedor de modelo
    participant DK as Contenedor Docker
    participant SD as Carpeta .sdd
    P->>CLI: fragua run con un archivo de tareas
    CLI->>MO: run
    MO->>MO: comprueba Docker y la imagen
    MO->>CI: tarea de codigo
    loop por cada nodo del grafo
        CI->>PM: pide pruebas o codigo, con tope de gasto
        PM-->>CI: archivos en un bloque JSON
        CI->>DK: ejecuta las pruebas sin red
        DK-->>CI: codigo de salida
        CI->>CI: decide el siguiente nodo por el codigo
        CI->>SD: guarda un punto sellado
    end
    CI-->>MO: exito o revision humana
    MO-->>P: codigo de salida del comando
```

Qué se debe ver: el modelo propone, pero la decisión de seguir o parar la toma el código de salida del contenedor, y todo punto de progreso queda en `.sdd/`.

Detalles verificados en el código:

- Los nodos del ciclo son: planificador, recuperador, pruebas, implementador, ejecución, mutación, refuerzo y revisión (`core/ciclo/nodos.js`, `grafo.js`).
- El contenedor se arranca con `--network none`, `--cap-drop ALL`, `--read-only`, `--pids-limit`, límites de CPU y memoria y `--pull never` (`core/sandbox/politica.js`, líneas 160 a 190). Las pruebas se ejecutan sobre una copia desechable del proyecto.
- La salida del modelo no escribe archivos por su cuenta: llega como un bloque JSON y un solo punto de código, `aplicarArchivos`, decide qué se escribe y dónde.
- Si Docker no está disponible, `run` se detiene con un mensaje: el proyecto declara que no degrada en silencio (`AGENTS.md`).

Lo que **no** comprobé: una ejecución completa de `fragua run` con modelo real y Docker real. El DOFA confirma que la CI pasó con Docker real en el commit `9689619`, pero el estado publicado sobre `5e83456` estaba en rojo (D13: 40 pruebas fallaban, casi todas de `run` y `resume`; la causa eran fixtures de pruebas sin aprobación firmada, commit `8604ee2`). La reparación está solo en local: la CI sobre un commit nuevo **no está verificada**.

### Ejemplo 4. Qué ve la persona según el camino

| Quiere... | Escribe | Pasa por | Necesita |
|---|---|---|---|
| Redactar una especificación con ayuda del modelo | `/sdd.especificar` en Claude Code | Camino A: texto + guardián | Claude Code y su propio acceso al modelo |
| Que el código se escriba hasta que las pruebas pasen | `fragua run --tasks tareas.json` | Camino B: motor + proveedor + Docker | Una clave (o Ollama), Docker en marcha |
| Comprobar si el código actual pasa sus pruebas aislado | `fragua verificar` | Motor + Docker, sin modelo | Docker |
| Que otro agente use la verificación | `fragua mcp` | Servidor MCP | La herramienta cliente |

Este cuadro es una síntesis de `docs/architecture.md` y del DOFA. Las órdenes de ejemplo no se ejecutaron en este análisis (salvo `init` y `doctor`).

## 2.7 Qué depende de qué en el motor

Se partió de las importaciones reales de cada módulo (`grep` de los `import ... from '.'`, hecho el 2026-11-28) y de las reglas de `docs/mapa-de-modulos.md`. El diagrama muestra solo las flechas principales.

```mermaid
flowchart TB
    CLIX["cli/index.js"] --> ENG["core/engine-cli.js"]
    CLIX --> INS["cli/comandos/instalar.js"]
    CLIX --> VER["core/verificar"]
    ENG --> ORQ["core/orchestrator.js"]
    ENG --> CIC["core/ciclo/index.js"]
    ENG --> PRV["core/llm-providers"]
    ENG --> SBX["core/sandbox"]
    CIC --> MOT["ciclo/motores/propio.js"]
    MOT --> NOD["ciclo/nodos.js"]
    MOT --> GRA["ciclo/grafo.js"]
    NOD --> RUT["ciclo/router.js"]
    NOD --> PUE["core/puertas"]
    NOD --> PER["ciclo/perfiles.js"]
    NOD --> PRO["ciclo/protocolo-archivos.js"]
    VER --> SBX
    VER --> RUT
    VER --> PUE
    SBX --> POL["sandbox/politica.js"]
    SBX --> DKC["sandbox/docker-cli.js"]
    INS --> TAB["core/instalacion"]
    MCP["core/mcp"] --> VER
    CIC --> PRV
```

Qué se debe ver: el ciclo y la verificación convergen en `core/sandbox` y en las puertas de calidad. Esa convergencia es lo que permite que `fragua verificar` use el mismo aislamiento sin pedir un modelo.

Reglas de dependencia que el proyecto declara (con su comprobación del 2026-11-10; no las repetí con otro `grep`):

- `core/` no importa nada de `cli/`.
- `guardian/` no importa el motor, salvo dos archivos que reexportan `core/evidencia/`. El instalador sustituye esos dos por copias autónomas porque `core/` no existe en el proyecto del usuario.
- En sentido contrario, `core/entorno.js` reexporta `guardian/shared/entorno.js`. El punto único de lectura de las variables `FRAGUA_*` y `FORGE_*` vive en los hooks.
- Solo hay dos dependencias de ejecución en npm: `acorn` y, opcional, `@anthropic-ai/sdk` (se carga solo al usar el proveedor `anthropic`). Añadir una tercera exige un ADR (regla del proyecto).

El módulo sin ningún importador que esta guía señalaba (`core/quality-gate.js`) se retiró el 2026-12-04.

## 2.8 Dónde mirar cuando algo falla

Esta tabla reúne lo que la estructura ya ofrece para diagnosticar. Combina mi comprobación (`doctor`, estructura de carpetas) con lo que declara la documentación del proyecto.

| Síntoma | Dónde mirar primero | Por qué ahí |
|---|---|---|
| No sé si la instalación está bien | `fragua doctor` | Comprueba Node, la clave, los hooks y que el guardián responde. Termina con un «siguiente paso» (según el DOFA, F6). |
| La herramienta bloquea una acción sin explicación | Mensaje del guardián; `.claude/hooks/pre-tool-guard.js`; `.claude/settings.json` | El guardián falla cerrado: si no puede ejecutarse, bloquea. El mensaje sugiere ejecutar `fragua doctor`. |
| Un comando `/sdd.x` no existe | `.claude/commands/` | El perfil esencial solo instala 6. Para todos: `fragua init --perfil completo`. |
| El ciclo se detuvo | `.sdd/motor/<sesión>/` | Puntos de guardado, diario de llamadas y gasto. Un estado sin sello válido se ignora y la tarea empieza de cero (`docs/architecture.md`). |
| «No hay proveedor de modelos» o fallo de clave | `.sdd/sdd.config.yaml`, variables `FRAGUA_LLM_PROVIDER` / `FORGE_LLM_PROVIDER`, `ANTHROPIC_API_KEY` | Orden de resolución: variable de entorno, configuración, detección por entorno, por defecto `anthropic`. |
| Docker no responde | `fragua doctor` (comprobación de Docker con la causa) | `core/sandbox/diagnostico.js` entrega la causa del fallo. |
| No sé en qué etapa va el flujo | `.sdd/estado.json` o `/sdd.estado` | Es el estado de la etapa y de la especificación activa. |
| La documentación dice una cosa y el programa otra | `docs/PROBLEMAS-CONOCIDOS.md`, `docs/ESTADO-ACTUAL.md` y el código | El propio proyecto reconoce incoherencias (ver DOFA, D6). |
| Una prueba del repositorio falla | `npm test`; `node --test tests/<módulo>.test.js` | Un archivo de pruebas por módulo de `core/`. |
| `fragua ui` no abre en Windows | Nada que configurar | Fallo conocido (D7): importa una ruta absoluta sin convertirla a URL. |

Hay tres lugares de registro que la estructura crea o prevé, según `docs/architecture.md`: `.sdd/events.jsonl` (eventos, solo de adición), `.sdd/motor/` (estado del ciclo) y `.sdd/observabilidad/` (telemetría de agentes). En la carpeta de prueba recién creada por `init` ninguno existe todavía: nacen al usar el flujo.

## 2.9 Lo que resulta confuso de esta estructura

La estructura tiene decisiones razonables y también fricciones reales. Esta sección pesa tanto como las secciones anteriores.

### Varios nombres para lo mismo

- El producto es **Fragua** desde 2026-10-13, pero el código, los mensajes y gran parte de la documentación dicen **FORGE**. El propio `.sdd/INDICE.md` avisa de que los documentos anteriores a esa fecha «no se reescriben».
- Hay **una sola orden de terminal**, `fragua` (las otras dos se retiraron en la 5.0.0).
- El paquete de npm es `fragua`, pero el plugin de Claude Code se llama `forge` (`.claude-plugin/plugin.json`). Antes se llamó `forja-mvp`. El `settings.json` del propio repositorio (`.claude/settings.json`, el que usa quien desarrolla Fragua) dejó de mencionar `forge-sdd` el 2026-12-06; la plantilla que se instala en un proyecto ajeno (`.claude-plugin/.claude/settings.json`) ya no lleva permisos de desarrollo desde la fase 2A.
- Hay un riesgo concreto derivado de esto (DOFA, A7): la ayuda y varios documentos recomiendan `npx forge ...` y `npx fragua ...` mientras el paquete no estaba publicado. `npx` ejecutaría lo que exista en npm con ese nombre. El README ya avisa de que `npx forge` descarga otro paquete.

### 39 comandos frente a 6

- El README anuncia 39 comandos. El perfil por defecto instala 6. Verificado: `commands/` tiene 39 archivos; `init` sin opciones copia 6; con `--perfil completo`, 39.
- La persona que lee el README espera 39 y encuentra 6. La persona que instala el perfil esencial y sigue una guía antigua busca un comando que no está.
- Hay además un desajuste de la guía con el perfil (DOFA, D3): el primer paso documentado depende de `/sdd.constitucion`, que no está en el perfil esencial.

### 14 agentes y 31 skills, siempre

- Con el perfil esencial se copian 6 comandos, los 6 agentes activos y las 9 skills que usan; la documentación copiada a `.sdd/docs/` y las plantillas son las mismas en los dos perfiles.
- Resultado: 162 archivos en un proyecto que parte de un solo `package.json`. El menú `/` queda corto, pero el árbol queda grande.
- `doctor` suele mostrar avisos que dependen del entorno (Docker apagado, clave ausente), lo que añade ruido para quien se inicia.

### Documentación abundante

- `docs/` tiene 131 archivos, con 53 solo en la raíz (contados el 2026-12-01; el 2026-11-29 eran unos 120 y 52). A eso se suman `.sdd/` (277 archivos en esa fecha; eran 246), los 52 documentos copiados a cada proyecto y 13 archivos `.md` en la raíz (README, SECURITY, GOVERNANCE y otros).
- Hay cifras viejas y contradicciones entre documentos (DOFA, D6): por ejemplo, el recuento de especificaciones (24 frente a 53) o `docs/architecture.md` diciendo que Gemini no tiene proveedor cuando el archivo existe.
- `docs/archivo/` y `docs/informes/` están excluidos del paquete (`package.json`, campo `files`), pero siguen en el repositorio y pueden confundir a quien explora.

### Más fricciones

- **Dos «superficies» que se parecen.** Los comandos `/sdd.*` y las órdenes `fragua ...` tienen nombres cercanos y funciones distintas: los primeros son texto para el modelo, las segundas son programa. Se confunden con frecuencia.
- **El repositorio es a la vez el producto y un proyecto de ejemplo.** `.sdd/` en la raíz son las especificaciones del propio Fragua; `.sdd/` en un proyecto de usuario es lo que crea `init`. Misma carpeta, dos significados.
- **Carpetas sin explicar.** `craft/` y `design-systems/` no aparecen en `docs/mapa-de-modulos.md`.
- **El mapa de módulos tiene fecha.** Su última revisión es 2026-11-10 (commit `c36b336`); el repositorio tiene cambios posteriores. Útil como guía, no como verdad exacta.
- **El marco no se aplica del todo a sí mismo** (DOFA, D4): de 53 especificaciones, ninguna figura como completada. Esto afecta a quien use `.sdd/` del repositorio como ejemplo de buen uso.

### Fortalezas de esta estructura, para equilibrar

Para que la sección no quede sesgada, lo que esta organización hace bien y se pudo comprobar:

- **Separación clara entre texto y código.** Es fácil saber qué se prueba con pruebas automáticas y qué no.
- **El instalador dice lo que no instala y por qué** (se vio en la salida de Codex), y avisa cuando no puede cumplir algo («las reglas se piden, no se imponen»).
- **`guardian/` autónomo.** El guardián no necesita el motor, de modo que se instala en un proyecto ajeno sin arrastrarlo.
- **Pocas dependencias.** Dos paquetes de npm declarados, `acorn` y `@anthropic-ai/sdk` (este último opcional), con lockfile (recuento actual en [mapa-de-modulos.md](../mapa-de-modulos.md)).
- **Un perfil por defecto pequeño.** Aun con sus fricciones, el menú de comandos queda con 6 entradas.
- **Tabla única de herramientas de destino.** Añadir una es añadir una fila, con su fuente y fecha de consulta.

## 2.10 Resumen en una página

1. Hay tres lectores: la persona, el motor y la herramienta de destino. Cada carpeta se escribe para uno de ellos.
2. Hay tres tipos de archivo: texto de metodología (no determinista), código del motor (determinista y probado) y artefactos del proyecto (el estado).
3. Lo más firme está en el motor, con los límites del capítulo 4: veredicto por código de salida, aislamiento sin red (con Docker, que es opcional) y tope de gasto (una estimación propia). El guardián de hooks es una red de seguridad, no un límite.
4. `fragua init` copia al proyecto 164 archivos por defecto (recontados el 2026-12-01): 6 comandos, 14 agentes, 31 skills, hooks, 17 plantillas, 52 documentos y una configuración. Las carpetas de artefactos nacen vacías.
5. Claude Code recibe una instalación nativa. Las otras herramientas reciben skills, roles que se ejecutan en la misma conversación y, donde el formato está confirmado, agentes nativos.
6. Lo confuso: varios nombres, 39 frente a 6, mucho que se instala siempre y documentación abundante y desigual en fecha.


## Anexo: qué se comprobó y qué no

| Afirmación | Cómo se comprobó |
|---|---|
| Recuentos de archivos por carpeta | `find <carpeta> -type f \| wc -l` el 2026-11-28 |
| Árbol tras `init` (perfil esencial y completo, Claude Code) | Ejecución real de `init` en dos carpetas temporales fuera del repositorio |
| Instalación para Codex | Ejecución real de `init --integracion codex` en una tercera carpeta temporal |
| Salida de `doctor` | Ejecución real en la carpeta del primer proyecto |
| 12 filas de la tabla de herramientas, 2 de ellas no son herramientas | Lectura de `core/instalacion/herramientas-destino.js` |
| Argumentos del contenedor | Lectura de `core/sandbox/politica.js` (no se ejecutó Docker) |
| Dependencias entre módulos | `grep` de importaciones relativas en nueve archivos clave |
| Cifra de pruebas de su fecha, CI en verde en `9689619`, 40 pruebas en rojo en `5e83456` |
| Fallo del guardián con `type: commonjs`, `fragua ui` en Windows, `/sdd.constitucion` ausente | Declarado por el DOFA; no se repitió |
| Instalación en herramientas que no son Claude Code | Solo la escritura de archivos; sin usar la herramienta: **sin probar** |
| `instalar.sh`, `instalar.ps1` | **Sin probar** |

---
**Navegación:** [Índice](00-indice.md) · [← La idea](01-la-idea.md) · [El primer recorrido →](03-primer-recorrido.md)
