# Mapa de módulos

> Tipo: Explicación y referencia
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: carpetas, módulos de `core/`, diagrama del ciclo, y cifras de comandos, agentes, skills y sistemas de diseño

> **Estado (2026-12-30):** al día en nombres y carpetas. Se añadieron los módulos que faltaban, con una línea sacada de la cabecera de su archivo. **No se volvió a comprobar** el detalle de cada módulo ya descrito, «Dependencias entre capas» (2026-12-06) ni la tabla «Dónde extender». Para el inventario completo, mira el árbol del repositorio y [CATALOGO-DE-FUNCIONALIDADES.md](CATALOGO-DE-FUNCIONALIDADES.md). Si difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda ese.

Qué hay en cada directorio del repositorio, qué hace cada módulo clave y dónde se extiende. Las descripciones salen de la cabecera de cada archivo. Para el porqué de las decisiones, ver los ADR en [.sdd/arquitectura/](https://github.com/carlos060798/FORGE/tree/main/.sdd/arquitectura); para el panorama de capas, [architecture.md](architecture.md).

## Directorios de primer nivel

| Directorio | Qué contiene |
|---|---|
| `core/` | El motor, en JavaScript ESM sin compilar. Sin dependencia del anfitrión (Claude Code) salvo por tres archivos compartidos con los hooks |
| `cli/` | La CLI `fragua`. `cli/index.js` despacha; cada comando vive en `cli/comandos/` o en un archivo propio |
| `guardian/` | Los hooks (guardián de herramientas, memoria de agentes, convenciones, contexto) de Claude Code y, con la copia autónoma de `.fragua/guardian/`, de otras herramientas. Autónomos: se copian al proyecto del usuario |
| `commands/` | Los 38 comandos (`/forge`, `/compact`, `/sdd` y las 35 etapas `/sdd.<nombre>`), en Markdown. Son la fuente de las skills generadas |
| `agents/` | Los 18 agentes, un Markdown con cabecera cada uno |
| `skills/` | Las 42 skills propias. `skills-generadas/` guarda una skill por comando, generada con `npm run generar-skills` |
| `plantillas/` | Plantillas de los artefactos SDD: especificación, plan, tareas, ADR, constitución |
| `presets/`, `configuracion-ejemplo/` | Los presets `lean`, `startup` y `enterprise`, y el `sdd.config.yaml` que se instala |
| `docs/`, `docs-site/` | La documentación vigente (`docs/`) y el código fuente del sitio web (`docs-site/`), que no viaja en el paquete, no se anuncia con esta beta. Se reescribió el 2026-12-06: las 12 páginas que llevaban el aviso de pendiente de actualizar ya no lo llevan |
| `anfitriones/claude/` | Los agentes y comandos que lee Claude Code, generados desde la fuente neutral (`commands/`, `agents/`) con `scripts/generar-anfitriones.mjs` |
| `hooks/` | `hooks.json`: los hooks del plugin de Claude Code, que llaman a `guardian/plugin-hook.js` |
| `claude-hooks/` | Reexportaciones de `guardian/` por compatibilidad; su cabecera dice que se retiran en una versión menor |
| `bin/` | La orden `fragua` (`fragua`, `fragua.cmd`) y el ayudante `mapear.sh` de `/sdd.mapear` |
| `ui/` | El dashboard local de `fragua ui` (`server.js`, `motor.js`, `src/`) |
| `utils/` | Utilidades sueltas; `adr-parser.js` es lo que ejecuta `fragua adr` |
| `scripts/` | Generadores y comprobaciones del repositorio (`generar-skills.mjs`, `generar-anfitriones.mjs`, `pruebas.mjs`, `comprobar-publicacion.mjs` y otros) |
| `craft/`, `design-systems/` | Reglas de diseño (color, tipografía, accesibilidad) y ocho sistemas de diseño de partida, que usan los comandos y skills de diseño |
| `templates/` | `veredicto-fragua.yml`, plantilla para GitLab (según su cabecera, no se ha ejecutado en GitLab) |
| `instalador/` | El instalador de doble clic para Windows. No viaja en el paquete de npm |
| `licencias/` | Las licencias de terceros que acompañan al paquete |
| `evals/` | Tareas y arnés para medir si un cambio de instrucciones o de modelo mejora el trabajo; según su `LEEME.md`, ningún modelo real se ha medido todavía |
| `tests/` | Un archivo `<módulo>.test.js` por módulo de `core/`, más pruebas de contrato, documentación y evaluación del guardián |
| `.sdd/` | Artefactos del propio repositorio: especificaciones, ADR, constitución, glosario. Es el método aplicado al propio proyecto |

## Dependencias entre capas

Comprobado con `grep` sobre el código (importaciones relativas) el 2026-12-06:

- `core/` casi no importa de `cli/`: la única importación que se encontró es dinámica, en `core/mcp/herramientas-guardian.js` (`cli/comandos/guardian.js`, para ejecutar el hook).
- `guardian/` no importa el motor, con dos excepciones. Los cuatro archivos de `guardian/shared/` que reexportan (`guardian-reglas.js`, `protegidos.js`, `sello-guardian.js` desde `core/evidencia/` y `hooks-anfitrion.js` desde `core/instalacion/`): el instalador los sustituye por copias autónomas, porque `core/` no existe en el proyecto del usuario (`core/instalacion/guardian-autonomo.js`). Y `guardian/plugin-hook.js`, que importa `core/instalacion/guardian-claude.js` y solo corre desde el plugin.
- En sentido contrario, `core/entorno.js` reexporta `guardian/shared/entorno.js`: el punto único de lectura de las variables `FRAGUA_*` y `FORGE_*` vive en los hooks.
- Solo hay dos dependencias de npm: `acorn` (obligatoria) y `@anthropic-ai/sdk` (opcional; se carga solo al usar el proveedor `anthropic`). Añadir otra exige un ADR.

## `core/`: el ciclo verificado

El corazón del producto. Un grafo de nodos sin framework (ADR-01), cuyas transiciones son una función pura que decide por el estado y los códigos de salida, nunca por el texto de un modelo (ADR-05).

```mermaid
flowchart LR
    planner --> qa --> coder --> sandbox
    sandbox -->|pasan| mutacion
    sandbox -->|fallan y quedan topes| coder
    sandbox -->|tope, gasto, entorno o sin progreso| revision[revisión humana]
    mutacion -->|detectan lo suficiente| fin([éxito])
    mutacion -->|con revision.modo activo| revisar --> fin
    revisar -->|incompleta y se exige| revision
    mutacion -->|bajo el mínimo y se exige| refuerzo --> sandbox
    mutacion -->|sigue bajo el mínimo| revision
    revision -->|continuar| reanuda[nodo que la provocó]
```

Con `motor.mutacion: no` el nodo de mutación no existe y un pase termina en éxito. El nodo de pruebas puede acabar en revisión sin pasar por el implementador si sus pruebas no fallan sin implementación. Fuente: `core/ciclo/grafo.js`.

| Módulo | Responsabilidad |
|---|---|
| `core/ciclo/index.js` | Fachada del ciclo |
| `grafo.js`, `router.js` | Aristas del grafo y decisiones deterministas (ADR-05) |
| `nodos.js` | Los nodos: planificador, pruebas, implementador, ejecución, mutación, refuerzo y revisión |
| `estado.js`, `checkpoint-archivos.js`, `sello.js` | Estado del ciclo, puntos de guardado en archivos (ADR-04) y su sello de autenticidad |
| `presupuesto.js` | Libro de costos y tope de gasto por sesión (ADR-06) |
| `protocolo-archivos.js`, `contratos.js` | De la salida de un agente a archivos en disco, y el contrato de salida de cada agente (ADR-07) |
| `herramientas-coder.js`, `turnos.js` | El implementador por turnos y sus seis herramientas (ADR-21) |
| `perfiles.js` | Capacidades de cada rol: herramientas, rutas, topes. El proyecto solo puede apretar, nunca ampliar |
| `control-salida.js`, `dato-no-confiable.js` | Revisión por contenido de lo que el agente escribe, y delimitador de lo que llega al modelo |
| `mutacion.js`, `pruebas-confiables.js`, `sospecha.js` | Medición de las pruebas por mutación (ADR-20) y señales de que un pase no demuestra nada |
| `candado.js`, `diario.js`, `respaldo.js`, `restos.js` | Candado entre procesos, diario de llamadas pagadas, respaldo de archivos y barrido de restos |
| `config.js`, `politica-destinos.js` | Lectura de las secciones `motor`, `sandbox` y `presupuesto` de `sdd.config.yaml`, y los destinos de red que el usuario permite al agente |
| `entorno-pruebas.js` | Dónde corren las pruebas: `pruebas_en: equipo \| docker` en la especificación, que solo se obedece con la aprobación firmada y vigente (ADR-65) |
| `nodo-revision.js` | Nodo `revisar`: revisión de calidad y seguridad tras un pase (ADR-74) |
| `humo.js` | La prueba de humo de las tareas que tocan el servidor o la pantalla (sección `humo:`) |
| `preparar.js` | El manifiesto mínimo de un proyecto vacío con la tecnología ya decidida (ADR-98) |
| `errores-no-notados.js`, `gasto-visible.js`, `ver-contexto.js` | Lo que se enseña a la persona: los errores que las pruebas no notaron, lo gastado en cada pausa y lo que el proyecto añade a los prompts |
| `nota.js`, `sesion.js`, `interrumpida.js`, `rechazos.js` | La nota de `fragua resume --nota`, las sesiones guardadas, la tarea cortada a medias y las escrituras rechazadas |
| `contexto-proyecto.js`, `secciones-plan.js`, `bloque-diseno.js`, `cobertura.js`, `rojo-acotado.js` | Lo que recibe cada agente del proyecto, del plan y del diseño, y las comprobaciones sobre las pruebas recién escritas |
| `regresion.js` | «Lo que no debe cambiar»: pruebas `no_cambiar` que deben pasar antes y después del cambio |
| `compactar.js`, `memoria-tarea.js`, `skills-coder.js` | Compactación del historial del implementador por turnos y memoria que deja una tarea cerrada con éxito (ADR-77, en propuesta), y skills que ese implementador puede leer |
| `adr-prohibidos.js`, `huella.js`, `redactar.js`, `metricas.js` | Patrones que una decisión aceptada prohíbe escribir, huella de la salida de las pruebas, recorte y limpieza de esa salida, e indicadores del flujo |
| `motores/` | El motor del ciclo (`propio.js`, sin dependencias, ADR-01) y su índice |

## `core/`: el aislamiento

| Módulo | Responsabilidad |
|---|---|
| `core/sandbox/politica.js` | Política de aislamiento convertida en argumentos de `docker run` (ADR-02) |
| `core/sandbox/docker-cli.js` | Envoltorio de la CLI de Docker |
| `core/sandbox/sandbox-runner.js`, `staging.js` | Ejecuta las pruebas en un contenedor sobre una copia desechable del proyecto |
| `core/sandbox/contenedor-medicion.js`, `copia-viva.js` | Un solo contenedor para una medición entera y la copia que vuelve a ser el proyecto entre una ejecución y la siguiente (ADR-02) |
| `core/sandbox/carpeta-de-copias.js`, `lectura.js` | Dónde se hace la copia para que Docker pueda leerla, y la comprobación de que puede, antes de llamar a un modelo |
| `core/sandbox/preparar-imagen.js` | Imagen con las dependencias declaradas: se instalan una vez, con red, y el código se ejecuta después sin red (ADR-03) |
| `core/sandbox/gestores.js` | Qué archivo de bloqueo manda y si se pueden instalar sus versiones; el aviso cuando no |
| `core/sandbox/instalacion-node.js` | Instalar con npm, pnpm, Yarn o Bun lo bloqueado, sin que entre ni se ejecute nada del proyecto; versiones y huellas de cada gestor |
| `core/sandbox/instalacion-python.js` | Lo mismo con `uv.lock` y `poetry.lock`, por medio de pip con huellas |
| `core/sandbox/manifiestos.js` | Los paquetes de un repositorio con varios y cuál contiene un archivo |
| `core/verificar/paquetes.js` | `fragua comprobar` paquete a paquete |
| `core/sandbox/diagnostico.js` | La comprobación de Docker de `fragua doctor`, con la causa del fallo |
| `core/sandbox/crear-sandbox.js` | Comprobaciones previas y construcción del ejecutor, compartidas por `fragua run` y `fragua verificar` |
| `core/sandbox/runner-local.js` | Ejecuta las pruebas en el equipo, **sin aislamiento**, solo si la persona lo eligió en su especificación aprobada (ADR-65) |
| `core/sandbox/guardia-procesos.js`, `lanzador-local.js` | Tope de procesos y cierre seguro de las pruebas que corren en el equipo |
| `core/sandbox/aislamiento-so.js`, `runner-aislado-so.js` | Nivel `aislado-so` (`sandbox.runtime: aislado-so`): aislamiento de sistema operativo sin contenedor, solo si el usuario lo autoriza (ADR-47 y ADR-78, en propuesta) |

## `core/`: evidencia, verificación y puertas

| Módulo | Responsabilidad |
|---|---|
| `core/verificar/` | `fragua verificar`: veredicto aislado sobre código existente, sin modelo |
| `core/evidencia/` | Cadena de informes firmados, matriz criterio a prueba, reglas del guardián y lista de configuración protegida. También `etapas.js` y `constancias.js` (la evidencia que exigen `step code` y `step done`), `entrega.js` (informe de entrega en lenguaje llano), `cierre.js` (lo que se archiva al cerrar un cambio, en `.sdd/historial/`) y `contenido.js` (si lo verificado sigue siendo lo que hay) |
| `core/ejemplos/` | `fragua ejemplos`: guarda, firma y ejecuta lo que una persona acordó antes del cambio |
| `core/pedido/` | `fragua pedido` y la prueba en el navegador de lo que se pidió |
| `core/abrir/` | `fragua abrir`: cómo se ve lo construido, con un servidor solo para este equipo |
| `core/diseno/` | `fragua diseno`: comprobaciones del diseño, sin modelo |
| `core/defecto/` | `fragua defecto`: el documento corto, el tamaño a partir del que ya no es un defecto, lo demostrado que espera firma y el cierre |
| `core/vigente/` | `fragua vigente`: lee los cierres firmados, compone lo que rige hoy y encuentra los conflictos |
| `core/puertas/` | Puertas de calidad declarables en `sdd.config.yaml`, ejecutadas en el mismo contenedor sin red |
| `core/aprobaciones-identidad.js`, `aprobaciones-registro.js` | Aprobaciones con terminal real, código de un solo uso y registro firmado, y la lectura de ese registro |
| `core/aprobacion-firma.js`, `aprobacion-documentos.js`, `decision-tecnica.js` | Lo que cubre la firma única además de la especificación, sus huellas y la tecnología decidida |
| `core/firma-clara.js` | El resumen en lenguaje claro que se lee antes de firmar, calculado de los archivos y sin modelo |
| `core/lenguaje-claro.js`, `core/salida-guiada.js` | La única tabla de «qué pasó, por qué y qué hacer» de cada pausa o fallo, y cómo se escribe en la ruta guiada |
| `core/confirmacion-persona.js` | Terminal real y código de un solo uso, compartido por todo lo que solo hace la persona |
| `core/estado-usuario.js` | Estado que un repositorio no puede fabricar: vive fuera del árbol del proyecto |

## `core/`: modelos, memoria y servidores

| Módulo | Responsabilidad |
|---|---|
| `core/llm-providers/` | Proveedores de modelo: Anthropic, OpenAI y compatibles, Ollama, Gemini (`gemini-provider.js`, ADR-27) y uno de prueba. `niveles.js` define niveles neutrales (alto, medio, económico) |
| `core/precios.js` | Lista incluida de modelos y precios (ADR-19) |
| `core/gasto/` | Cuánto puede gastar una construcción antes de firmarla (`estimacion.js`), lo que se aparta antes de cada llamada (`reservas.js`), el día del tope de suscripción (`dia.js`) y la llamada suelta de `doctor` con el mismo tope (`llamada-suelta.js`) |
| `core/recuperacion/` | Recuperación de contexto por archivos y por similitud (ADR-08) |
| `core/mcp/` | Servidor MCP por entrada y salida estándar, sin dependencias (ADR-12), con perfiles de herramientas |
| `core/api/` | API HTTP local para lanzar y decidir tareas |
| `core/integraciones/` | GitHub, GitLab y Jira ejecutadas por el anfitrión, no por el modelo (ADR-22). Un adaptador por plataforma en `proveedores/` |
| `core/instalacion/` | Perfiles de instalación, tabla de herramientas de destino y conversión de comandos a skills |
| `core/contrato/`, `core/schemas/` | Validador de un subconjunto de JSON Schema y los esquemas de los formatos públicos |
| `core/state-machine.js`, `state-store.js` | La máquina de estados del pipeline de etapas y su almacén |

## `core/`: modos, enrutador y otros módulos

| Módulo | Responsabilidad |
|---|---|
| `core/modos/` | Los modos de riesgo y la persona: tabla, lector estricto de `modo:`, detectores de riesgo, puerta previa a `run`, nivel de garantía G0 a G3, aprobación de una bajada y asistente guiado |
| `core/enrutador/` | Los perfiles de herramientas de código (una fila por herramienta) y el generador y validador de las variantes de skills, comandos y agentes para cada una (ADR-48, en propuesta) |
| `core/revision/` | La revisión de calidad y seguridad tras un pase: configuración `revision:`, diff numerado, hallazgos admitidos y texto para la persona (ADR-74) |
| `core/sitio/` | `fragua comprobar-sitio`: lectura de un sitio estático sin ejecutarlo, informe, pruebas manuales atadas al contenido y copia previa |
| `core/versiones/` | `fragua versiones` y `fragua volver`: qué se guarda (`alcance.js`), el almacén por contenido (`almacen.js`) y la vuelta atrás con diario (`volver.js`) |
| `core/copia/` | `fragua run --copia` y `fragua copia`: dónde está el código y dónde `.sdd/` (`raiz.js`), crear y borrar la copia (`crear.js`), qué cambió (`cambios.js`) y traerlo (`traer.js`) (ADR-100, en propuesta) |
| `core/publicacion/` | `fragua preparar-publicacion`: carpeta limpia fuera del proyecto y pasos para cada servicio |
| `core/dora/` | `fragua dora`: las cinco métricas DORA solo con los despliegues anotados y las fechas de git (ADR-75) |
| `core/telemetria/` | Exportación opcional de trazas OpenTelemetry, activada solo desde el entorno del usuario (ADR-76) |
| `core/decisions/` | `decision-store.js`: almacén de decisiones de arquitectura de `fragua decisions` |
| `core/adapters/` | Adaptadores de `fragua dispatch`: `claude-code`, `anfitrion` y `speckit` |
| `core/engine-cli.js`, `orchestrator.js`, `arranque.js`, `plan-de-reanudacion.js` | La CLI del motor (`fragua run` y `fragua resume`), el orden de las tareas, lo que detiene la ejecución antes de empezar y qué hace `resume` con cada tarea |
| `core/tareas.js`, `datos-tarea.js`, `tareas-hechas.js` | Carga de las tareas, los datos que declara cada una y qué pasa con las terminadas al volver a firmar |
| `core/estado-local.js`, `ruta-del-proyecto.js` | En qué punto está el cambio y cuál es el siguiente paso (contrato `estado-cambio`), y la ruta `guiado` o `tecnico` |
| `core/event-log.js`, `event-bus.js` | El registro `.sdd/events.jsonl` y el bus de eventos en proceso |
| `core/programas.js` | Con qué archivo se lanza un programa de la persona (git, docker, node) |
| `core/probar-modelo.js`, `core/mantenimiento.js` | `fragua probar-modelo` (prueba mínima del ciclo con un modelo real) y `fragua mantenimiento` (de una señal del registro de eventos a un borrador de idea) |
| `core/libro-costos.js`, `libro-clasico.js`, `session-budget.js`, `precio-llamada.js` | Libro común de costos con parada dura, el del motor clásico, acumulador de gasto por sesión y precios por proveedor y modelo |
| `core/aclaraciones.js`, `aprobacion-ejecucion.js`, `spec-del-ciclo.js`, `plan-activo.js` | Aclaraciones pendientes de una especificación, la huella de lo que se ejecutaría al aprobar, a qué especificación pertenece la etapa y dónde está el plan activo |
| `core/config-proyecto.js`, `escritura-segura.js`, `entorno.js`, `actor.js` | Texto de `sdd.config.yaml` sin interpretar, escritura sin seguir enlaces, lectura de las variables `FRAGUA_*` y quién actúa (persona, agente o CI) |
| `core/tokens-estimados.js` | Cuántos tokens puede ocupar un texto, por lo alto. Puro: lo alcanza `fragua verificar` |
| `core/agents-md.js`, `agent-registry.js`, `stack-detector.js` | Generación de `AGENTS.md`, carga de `agents/*.md` y detección del stack del proyecto |

## `guardian/`

| Hook | Cuándo actúa |
|---|---|
| `pre-tool-guard.js` | Antes de cada herramienta: bloquea comandos destructivos, escrituras sobre secretos y configuración protegida. Falla cerrado. Es una red de seguridad, no un límite ([SECURITY.md](../SECURITY.md)) |
| `post-write-conventions.js` | Tras escribir: comprueba convenciones |
| `agent-memory.js`, `context-manager.js` | Memoria persistente de agentes y gestión del contexto |
| `ast-indexer.js`, `ast-query.js`, `query-memory.js` | Índice de código con `acorn` y consultas de memoria |
| `model-registry.js` | Nivel neutral de esfuerzo de un agente para el registro de consumo (observabilidad; no elige proveedor) |
| `plugin-hook.js` | Punto de entrada de los hooks del plugin de Claude Code (`hooks/hooks.json`) |
| `guardian-anfitrion.js`, `guardian-entrada.js` | Lógica común para evaluar el evento de una herramienta, y fuente de `.fragua/guardian/entrada.js`, el punto de entrada del guardián autónomo en otras herramientas |
| `shared/` | Código compartido por los hooks: configuración, entorno `FRAGUA_*`, escritura confinada, contrato del evento, precios y los reexportados de `core/` |

## Dónde se guarda el estado

| Dónde | Qué | Se versiona |
|---|---|---|
| `.sdd/estado.json` | Etapa del pipeline y especificación activa | Sí en este repositorio |
| `.sdd/especificaciones/`, `.sdd/arquitectura/` | Especificaciones y ADR | Sí |
| `.sdd/motor/<sesión>/` | Puntos de guardado, diario y gasto del ciclo | No |
| `.sdd/historial/` | Lo decidido y lo que salió en cada cierre; de ahí sale `.sdd/VIGENTE.md` | Sí |
| `.sdd/ejemplos/` | Los ejemplos acordados por una persona | Sí |
| `.sdd/aprobaciones.jsonl` | Registro firmado de aprobaciones | No (decisión abierta en la especificación de equipos) |
| Carpeta del usuario fuera del proyecto (`estado-usuario.js`) | Clave local de firma y estado de las integraciones | Nunca |

## Dónde extender

| Quiero añadir… | Toca | Lo comprueban |
|---|---|---|
| Un agente | `agents/<nombre>.md`, `.claude-plugin/plugin.json`, y los presets | `tests/consistency.test.js`, `tests/catalogo.test.js`, `tests/agent-cabecera-tools.test.js`, `tests/consistencia-cifras.test.js` |
| Un comando | `commands/<nombre>.md`, `.claude-plugin/plugin.json`, `npm run generar-skills` | `tests/consistency.test.js`, `tests/instalacion-skills-comandos.test.js` |
| Un proveedor de modelo | `core/llm-providers/` y su registro en `index.js` | La batería de conformidad de proveedores; guía en [guia-anadir-proveedor.md](guia-anadir-proveedor.md) |
| Una puerta de calidad | La sección `puertas:` de `sdd.config.yaml`, validada por `core/puertas/config.js` | `tests/puertas-*.test.js`; guía en [puertas-de-calidad.md](puertas-de-calidad.md) |
| Una plataforma de trabajo | Un adaptador en `core/integraciones/proveedores/` que cumpla `puerto.js` | `tests/integraciones-*.test.js` |
| Un lenguaje para el ciclo | Su imagen base y sus manifiestos en `core/sandbox/preparar-imagen.js` | `tests/sandbox-*.test.js` |

Antes de cualquier cambio, el método del repositorio: especificación en `.sdd/especificaciones/`, pruebas primero y un ADR si la decisión no es trivial. Detalle en [CONTRIBUTING.md](../CONTRIBUTING.md).
