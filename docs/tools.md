# Herramientas (skills)

> Tipo: Referencia
> Última revisión: 2026-12-30 (columna «Usada por», niveles y uso en el motor, contra la 5.0.0-beta.4); 2026-12-02 (dependencia del anfitrión, publicación y esfuerzo); el resto, 2026-11-10 contra el commit 55a9dd9

Fragua incluye 42 skills: las carpetas de `skills/`, cada una con un `SKILL.md`. Esta página lista las 42, qué hace cada una según su `SKILL.md`, qué le entra, qué deja escrito y quién la usa. Estado del proyecto y cifras de referencia: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md). Inventario generado de cabeceras: [INVENTARIO-AGENTES-Y-SKILLS.md](INVENTARIO-AGENTES-Y-SKILLS.md).

## Qué es una skill y qué no es

Una skill es un archivo Markdown con instrucciones (a veces con bloques de shell o de Node que el modelo ejecuta con sus herramientas). **No es código que Fragua ejecute**: la carga y la sigue el modelo del anfitrión. Por eso su cumplimiento depende del modelo y no está garantizado por pruebas, salvo donde se indica. Los comandos (`commands/`) son las etapas del pipeline; una skill es un procedimiento que un comando, un agente o un hook nombra. Algunas skills no las nombra nadie (columna «Usada por»): solo actúan si el usuario o el modelo las invoca.

El motor del ciclo verificado (`fragua run`, `resume`) no carga skills por su cuenta. Solo el implementador por turnos puede leer una, por nombre, con `leer_skill`; `fragua verificar` no usa ninguna. Ver [ciclo-verificado.md](ciclo-verificado.md).

## Dependencia del anfitrión

Cada skill se copia a `.claude/skills/` en Claude Code y, con `fragua init --integracion <clave>`, se genera una variante para la carpeta de skills de cada herramienta (cabecera y texto adaptados, con una nota de anfitrión): ver [ANFITRIONES.md](ANFITRIONES.md). Que un modelo de otra herramienta las siga con la misma fidelidad **no está verificado**. Clasificación, según lo que cada `SKILL.md` exige:

- **A, portable**: solo pide leer/escribir archivos y ejecutar comandos de shell. Funciona en cualquier anfitrión con esas capacidades.
- **CC (hook o subagentes)**: necesita subagentes o un hook de `guardian/` que alimenta sus datos. En Claude Code el hook se registra solo; en otras herramientas, solo con `--con-hooks` y donde hay evento posterior (ver [hooks.md](hooks.md)); sin él, los archivos que leen no se generan. Nada de esto está probado dentro de otra herramienta.

`TodoWrite` no lo declara ninguna skill; lo usa el comando `/sdd.implementar` (`allowed-tools: Read, Bash, TodoWrite`).

## Tabla de las 42 skills

| Skill | Qué hace | Entra → sale | Usada por | Dep. |
|---|---|---|---|---|
| `adr-indexer` | Indexa decisiones escritas en el código como `# ADR: {json}` | comentarios ADR → `.sdd/arquitectura/ADRs.jsonl` | el hook `agent-memory.js` escribe ese archivo; la skill sirve para consultarlo | CC (hook) |
| `cache-audit` | Revisa `.claude/agents/*.md` buscando bloques estables para `cache_control` y tres patrones que invalidan la caché (marcas de tiempo, UUID, JSONL embebido) | archivos de agentes → lista de recomendaciones | nadie; invocación manual | A |
| `constitucion-constraint` | Extrae de la constitución solo las reglas aplicables y comprueba un plan o código contra ellas | artefacto + `.sdd/memoria/constitucion.md` → veredicto de cumplimiento | `/sdd.planificar`, `/sdd.desplegar`, agente `arquitecto` | A |
| `critica-con-ojo-externo` | Revisa direcciones, bocetos y textos contra el brief y contra lo genérico, como quien no vio cómo se hicieron | archivos de `.sdd/diseno/` → `.sdd/diseno/critica.md` | `/sdd.diseñar` | A |
| `critica-diseno` | Puntúa el wireframe en 5 dimensiones (1-5); si la nota es menor de 4 y van menos de 3 iteraciones, lo reescribe | wireframe HTML → wireframe refinado + `critica-wireframe.md` en `.sdd/diseño/` | `/sdd.exportar` | A |
| `decompose-to-ui-kit` | Descompone una imagen o descripción de UI en componentes del sistema de diseño | imagen o texto → `.sdd/design/components-kit.md` y `tokens.css` | nadie; invocación manual | A |
| `deploy-vercel` | Alias retirado de `vercel-deploy`: apunta a su procedimiento | — | nadie; se conserva hasta la próxima versión mayor | A |
| `descubrir-idea` | Hace 5 preguntas sobre la idea antes de interpretarla | respuestas del usuario → `.sdd/descubrimiento.md` | `/sdd.interpretar`, `/sdd.exportar` | A |
| `design-md` | Escribe y mantiene `DESIGN.md`: tokens, pares de contraste, licencias de fuentes y diez secciones | dirección elegida y marca → `DESIGN.md` | `/sdd.diseñar` | A |
| `deteccion-stack` | Detecta lenguaje, framework, base de datos, pruebas y build leyendo archivos de configuración | árbol del proyecto → stack detectado | `/sdd.constitucion`, `/sdd.crear-app`, `/sdd.desplegar` | A |
| `diagramas` | Diagramas Mermaid en Markdown, siempre con su versión en texto | flujos, estados o arquitectura → bloques Mermaid y texto | `/forge`, `/sdd.diseñar`, agente `disenador-de-producto` | A |
| `direccion-de-arte` | Crea tres direcciones visuales que difieren en lo que manda en la pantalla, no solo en el color | `.sdd/diseno/brief.md` → `.sdd/diseno/direcciones/` | `/sdd.diseñar` | A |
| `effort-router` | Recomienda esfuerzo de razonamiento y nivel de modelo (`alto`, `medio`, `economico`) por fase y agente; solo recomienda | nombre de la fase → recomendación | nadie directamente (la citan `token-budget` y `resource-selector`) | A |
| `eleccion-tecnologia` | Única tabla para elegir lenguaje y datos: en la ruta guiada, hasta cinco preguntas de necesidad; en la técnica decide la persona | respuestas o decisión → lenguaje y datos de la constitución y `decision-tecnica.yaml` | `/sdd.constitucion`, `/sdd.crear-app`, agente `architecture-designer` | A |
| `elegir-direccion` | Propone 3 de 5 direcciones visuales según el producto y la audiencia; el usuario elige una | `.sdd/ir.json` → `design_direction` y `design_system_path` en `.sdd/estado.json` | `/sdd.exportar` | A |
| `enrutador-agentes` | Decide qué agente activa cada tarea según tipo, fase y configuración | tarea + config → agente elegido | `/sdd.crear-agente` | A |
| `entrevista-de-diseno` | Entrevista de diseñador para quien no programa, una pregunta por mensaje; en la ruta técnica, formulario | respuestas → `.sdd/diseno/brief.md` | `/forge`, `/sdd.diseñar` | A |
| `explicame` | Lee el estado del proyecto y lo cuenta sin jerga: qué se hizo, por qué, qué sigue | `.sdd/` → explicación en el chat | `/forge` | A |
| `gestion-estado` | Describe cómo leer y escribir `.sdd/estado.json` y `.estado-tareas.json` para reanudar entre sesiones | estado → estado actualizado | ningún comando la nombra | A |
| `github-connect` | Muestra una vista previa y, solo tras confirmar, crea el repositorio en GitHub (privado salvo que pidas público), configura el remoto y hace el primer push | proyecto local → repositorio remoto | `/sdd.constitucion` | A (requiere `git`/`gh` y credenciales) |
| `indexador` | Detecta lenguajes y genera mapas estáticos (estructura, símbolos, dependencias) con expresiones regulares | proyecto → mapas en `.sdd/mapa/` | nadie por nombre; `/sdd.mapear` hace lo mismo con sus propias instrucciones | A |
| `indexar-proyecto` | Genera un índice de símbolos de archivos JS/TS | proyecto → `.sdd/arquitectura/ast-index.jsonl` | `/sdd.estado` | A |
| `interfaz-base` | Estándar mínimo comprobable de interfaz (WCAG 2.2 AA, estados, móvil, teclado), cada criterio con su forma de comprobarlo | pantalla → qué se comprobó y qué no | `/sdd.diseñar` | A |
| `interpretar-idea` | Convierte la idea en un IR (JSON) en dos fases: razonamiento libre y extracción | idea + `descubrimiento.md` → `.sdd/ir.json` (tras confirmar) y `ir-analysis.md` | `/sdd.interpretar`, `/sdd.exportar` | A |
| `marca-desde-cero` | Crea o adapta la marca: paleta con contraste calculado, letra con licencia comprobada, logotipo SVG y voz | brief → `.sdd/diseno/marca/` y `DESIGN.md` | `/sdd.diseñar` | A |
| `mejorar-prompt` | Reescribe un prompt vago con estructura (contexto, tarea, restricciones, formato, verificación) y avisa si se sale de la spec activa | prompt → prompt mejorado | nadie; invocación manual | A |
| `memory-compactor` | Deja una entrada por archivo en `.sdd/memoria/agente-*.md` (formato Markdown) cuando pasan de `memoria.umbral_bytes` (40 000 por defecto) | memoria de agente → memoria reducida | el hook `agent-memory.js` (probado en `tests/agent-memory.test.js`) | A |
| `microtexto` | Escribe los textos de la interfaz con la voz elegida y errores en tres partes | pantallas → `.sdd/diseno/microtexto.md` | `/forge`, `/sdd.diseñar`, agente `redactor-de-interfaz` | A |
| `modo-guiado` | Fija cómo hablar con quien no programa: sin jerga, qué confirmar, decisiones técnicas tomadas por el modelo | `perfil: guiado` en `estado.json` o `sdd.config.yaml` → cambia el estilo, no los controles | `/forge`, `/sdd`, `/sdd.aclarar`, `/sdd.constitucion`, `/sdd.desplegar` | A |
| `mutation-detector` | Agrupa por archivo los cambios registrados (cuántas veces y quién lo modificó) para señalar inestabilidad | `.sdd/observabilidad/mutaciones.jsonl` → informe | nadie; el archivo lo escribe el hook `agent-memory.js` | CC (hook) |
| `observabilidad-consumo` | Resume `.sdd/observabilidad/consumo.jsonl`: invocaciones por agente, archivos tocados, picos | ledger → informe | `/sdd.estado` | CC (hook) |
| `orquestacion-ptc` | Patrón de llamada programática: despachar subagentes independientes en paralelo y agregar solo resultados mínimos | lista de tareas → resultados resumidos | `/sdd.analizar` | **CC** (`allowed-tools: Read, Task`) |
| `presentar-diseno` | Enseña el diseño antes de construir, con gemelo en texto, y recoge la elección | direcciones o pantallas → `.sdd/diseno/index.html` y `decision.md` | `/forge`, `/sdd.diseñar` | A |
| `referencias-visuales` | Convierte capturas o enlaces de referencia en medidas de estilo, sin guardar la imagen | referencias → `.sdd/diseno/referencias.md` | `/sdd.diseñar` | A |
| `resource-selector` | Elige qué agentes y skills cargar según complejidad, tipo de producto y etapa | `ir.json`, `estado.json`, `sdd.config.yaml` → lista mínima | `/sdd.planificar` | A |
| `share-progress` | Genera un resumen en Markdown del estado del pipeline (fases, tareas, agentes) | `.sdd/` → texto para compartir | `/forge` (rutas `/forge.compartir`, `/forge share`) | A |
| `token-budget` | Estima el presupuesto de tokens por fase pendiente y recomienda paralelo o serie | estado + ledger → estimación | nadie directamente | A (usa el ledger si existe) |
| `validacion-spec` | Comprueba un mínimo de calidad de la spec activa antes de pasar de fase | `spec.md` → aprobada o motivos | nadie por nombre | A |
| `vercel-deploy` | Despliega a Vercel solo con confirmación: comprobaciones previas, build, comprobación de salud, vuelta atrás si falla; anota cada despliegue en `.sdd/despliegues.jsonl` | proyecto → despliegue | `/forge`, `/sdd`; `deploy-vercel` apunta aquí | A (requiere CLI de Vercel y cuenta) |
| `verificador-implementacion` | Contrasta el código con los criterios de aceptación de la spec leyendo código y pruebas | `spec.md` + código → `verificacion.md` | nadie por nombre | A |
| `web-moderna` | Guía breve de la plataforma web actual para construir pantallas sin dependencias de más | pantalla a implementar → pautas | el implementador por turnos (`core/ciclo/bloque-diseno.js` se la sugiere) | A |
| `wireframe-mvp` | Genera el wireframe HTML de la pantalla P0 con el `DESIGN.md` activo | `product-design.json` + `DESIGN.md` → `.sdd/diseño/wireframe-pantalla-principal.html` | `/sdd.diseñar`, `/sdd.exportar`, agente `disenador-de-producto` | A |

## Advertencias que se desprenden de la tabla

- **`mutation-detector` no es la medición de pruebas por mutación.** Esta skill lee un registro de cambios de archivos (`mutaciones.jsonl`). La medición que altera el código y ejecuta las pruebas es `core/ciclo/mutacion.js` y no usa skills. Ver [GLOSARIO.md](GLOSARIO.md).
- **`verificador-implementacion` no es `fragua verificar`.** La skill es una instrucción para el modelo; `fragua verificar` es código determinista que decide por el código de salida de las pruebas ([ciclo-verificado.md](ciclo-verificado.md)).
- Las skills de despliegue y de GitHub actúan sobre servicios externos con las credenciales del usuario; no se han probado contra esos servicios en este repositorio (**no verificado**).
- Ninguna skill fuente declara `model:` (campo fuera del estándar Agent Skills; se retiró el 2026-12-01). 26 de las 42 declaran un nivel neutral en `metadata.fragua-nivel` (`alto`, `medio`, `economico`), que ninguna herramienta interpreta por sí sola: es información para quien configure modelos.
- «Usada por» sale de buscar el nombre de la skill en `commands/`, `agents/`, `guardian/`, `core/` y `cli/`. Una skill sin usuario puede cargarse igualmente por su descripción cuando el modelo la considera pertinente.

## Añadir una skill

Una carpeta `skills/<nombre>/SKILL.md` con cabecera del estándar Agent Skills (`name`, `description`; opcionalmente `metadata`, `allowed-tools`, `license`, `compatibility`). Formato y límites: [extending-forge.md](extending-forge.md).
