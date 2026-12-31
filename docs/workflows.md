# Flujos de trabajo

> Tipo: Referencia
> Última revisión: 2026-12-30 (la forma de trabajo y el ciclo verificado). Las tablas de comandos se compararon ese día con las cabeceras de `commands/`

Qué etapas tiene el trabajo con Fragua, qué comando ejecuta cada una y qué comprueba el código en cada transición. Conceptos previos: [core-concepts.md](core-concepts.md). Estado del proyecto: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

Hay dos niveles que conviene no mezclar:

1. **Los comandos `/sdd.*`** (`commands/*.md`): textos que sigue el modelo dentro de Claude Code. Guían el trabajo, pero lo que hacen depende de que el modelo siga el texto.
2. **La máquina de estados y el ciclo verificado** (`core/state-machine.js`, `core/ciclo/`): código determinista. Las comprobaciones que no dependen del modelo están aquí.

## La forma de trabajo

Una regla ordena todo lo demás: **el asistente propone y escribe; el código de salida de las pruebas dice si pasan; la persona acuerda, firma y decide.** Ningún agente firma por ella ([constitución del proyecto](https://github.com/carlos060798/FORGE/blob/main/.sdd/memoria/constitucion.md)).

### Qué camino tomar

| Tienes | Camino | Termina cuando |
|---|---|---|
| Una idea de página, sin programar | `/forge` en el chat; `fragua comprobar-sitio` y `fragua abrir` en la terminal ([guía](QUIERO-CREAR-ALGO.md)) | El informe no tiene errores y tú contestas lo que solo puede mirar una persona |
| Un programa o una función nueva | La ruta completa: especificación, plan, tareas, código y verificación | Tareas cerradas y una verificación en verde |
| Un fallo suelto | `fragua defecto`, sin plan ni tareas | Una prueba falla antes y pasa después, y firmas |
| Un cambio ya escrito, hecho con cualquier método | `fragua comprobar`, también sin instalar nada en el proyecto | Dice «DEMOSTRADO», o qué falta |

### La ruta completa

```mermaid
flowchart TD
    A["Idea"] --> B["Especificación<br/>qué y por qué, con criterios"]
    B --> F{"Firmas tú<br/>fragua aprobar spec"}
    F -->|"no"| B
    F -->|"sí"| E["Ejemplos acordados<br/>fragua ejemplos (opcional)"]
    E --> P["Plan y tareas"]
    P --> C["Construir<br/>fragua run, o tu asistente"]
    C --> V["Comprobar<br/>fragua verificar"]
    V -->|"falla"| C
    C -->|"se detiene"| D{"Decides tú<br/>fragua resume"}
    D --> C
    V -->|"pasa"| H["Hecho"]
    H --> G["Lo que rige hoy<br/>fragua vigente"]
```

| Quién | Hace | No hace |
|---|---|---|
| La persona | Dice qué quiere, firma la especificación y los ejemplos, acepta avisos graves y decide en las pausas | No necesita leer el código para saber qué se comprobó y qué no |
| El asistente o los agentes | Redactan, planifican, escriben las pruebas y el código | No firman ni aprueban |
| Fragua | Ejecuta las pruebas, mide si demuestran el cambio, guarda el registro y se detiene si falta algo | No dice que el código haga lo que querías: eso lo miras tú, o lo acuerdas antes con un ejemplo |

`fragua status` la enseña en cinco pasos, que resumen las nueve etapas de la tabla de más abajo: **1 Idea** (`idea`, `discovery`), **2 Acordar** (`ir`, `design`, `spec`), **3 Preparar** (`plan`, `tasks`), **4 Construir** (`code`) y **5 Cerrar** (`done`).

Lo que se guarda de cada paso está en `.sdd/` del proyecto: la especificación, el plan y las tareas en `especificaciones/`, las decisiones en `arquitectura/`, las firmas en `aprobaciones.jsonl` y lo que rige hoy en `VIGENTE.md`.

## Máquina de estados del pipeline

Nueve pasos, definidos en `core/state-machine.js` (`TRANSITIONS`). Solo existen las transiciones de la tabla; cualquier otra se rechaza con la lista de las válidas.

| Desde | Hacia | Condición que comprueba el código |
|---|---|---|
| `idea` | `discovery` | ninguna |
| `discovery` | `ir` | `ir_generado` verdadero |
| `ir` | `design` | `ir_path` registrado |
| `design` | `spec` | `product_design_aprobado` verdadero |
| `spec` | `plan` | hay spec activa o borrador, y `spec_aprobado` verdadero (se aprueba con `fragua aprobar spec`, que exige un terminal real) |
| `plan` | `tasks` | `plan.md` escrito en la carpeta de la especificación activa; la orden lo anota en `plan_activo` |
| `tasks` | `code` | una prueba en rojo registrada |
| `code` | `done` | tareas cerradas y una verificación en verde de lo que hay |

```mermaid
flowchart LR
    idea --> discovery --> ir --> design --> spec --> plan --> tasks --> code --> done
```

- Se consulta y se mueve a mano, sin modelo, con `fragua status`, `fragua step <paso>`, `fragua validate` y `fragua state` ([referencia-cli.md](referencia-cli.md)).
- Para empezar otra especificación después de la primera no hace falta reiniciar: con la nueva activa y aprobada (`fragua aprobar spec`), `fragua step plan` vuelve a planificar desde `plan`, `tasks`, `code` o `done` y deja de contar lo de la anterior (plan, evidencia, tareas cerradas). Hasta entonces nada avanza ([referencia-cli.md](referencia-cli.md), `step`).
- A `code` solo se pasa con una prueba en rojo registrada y a `done` con las tareas cerradas y una verificación en verde de lo que hay; la dejan `fragua verificar --registrar` y `fragua run` ([referencia-cli.md](referencia-cli.md), `step`).
- `fragua step <paso> --force --motivo "escribe aquí el motivo"` salta las condiciones y la evidencia; exige un motivo de al menos 10 caracteres, deja un evento firmado `pipeline_step_forzado` y `fragua status` lo muestra.
- Los comandos `/sdd.*` registran su avance en `fase_actual` con su propio vocabulario (`descubrimiento`, `especificacion`, `tareas_generadas`, `implementacion`, `implementacion_completa`); la máquina lo traduce cuando falta `pipeline_step`. Verificación y despliegue **no** son pasos de la máquina: `code` pasa directamente a `done`.

## Los comandos, por etapa

Descripciones tomadas de la cabecera de cada archivo de `commands/`. «Perfil esencial» marca los seis comandos que instala `fragua init` sin opciones (ver [configuration.md](configuration.md#perfil-de-instalación-y-preset-lean-por-defecto)).

### Entrada

| Comando | Qué hace |
|---|---|
| `/forge` (perfil esencial) | Punto de entrada principal: tomas una idea en lenguaje natural y Fragua la especifica, construye, prueba y verifica |
| `/sdd` | Hub: lee el estado del proyecto y guía al siguiente paso; acepta intenciones en lenguaje natural y enruta al comando adecuado |
| `/sdd.construir` | Pipeline completo en un solo comando: interpreta si no hay IR, diseña si no hay diseño y luego mapea spec, planifica, genera tareas e implementa |
| `/sdd.ayuda` | Guía de comandos, flujos y agentes |

### Descubrimiento y diseño

| Comando | Qué hace |
|---|---|
| `/sdd.descubrir` | Extrae contexto mínimo cuando la descripción es vaga: preguntas concretas y un documento de contexto base antes de especificar |
| `/sdd.interpretar` | Convierte una idea en texto libre en un IR (JSON validado); orquesta discovery, interpretación y validación |
| `/sdd.diseñar` | Fase de diseño: entrevista, flujos, tres direcciones visuales (`director-de-arte`), su crítica (`critico-visual`), el diseño elegido (`disenador-de-producto`) y sus textos (`redactor-de-interfaz`). La instala la ruta guiada. Parte de `.sdd/ir.json` o de `.sdd/idea.md` |
| `/sdd.constitucion` | Crea o actualiza la constitución del proyecto (principios fundacionales, versionado semántico) |

### Especificación

| Comando | Qué hace |
|---|---|
| `/sdd.especificar` (perfil esencial) | Convierte una intención en una especificación con criterios de aceptación en formato Dado/Cuando/Entonces, sin detalles de implementación |
| `/sdd.aclarar` | Resuelve marcadores `[NECESITA_ACLARACION]` y ambigüedades de la spec activa con preguntas estructuradas |
| `/sdd.checklist` | Aplica un checklist de calidad a la spec activa (completitud, claridad, testabilidad, alineación con la constitución) |
| `/sdd.importar` | Importa una especificación externa (Markdown, issue de GitHub o GitLab, documento compartido) al formato del proyecto |

### Planificación

| Comando | Qué hace |
|---|---|
| `/sdd.planificar` (perfil esencial) | Plan técnico desde la spec: arquitectura, contratos de API, modelo de datos, archivos afectados, riesgos; delega en los agentes configurados |
| `/sdd.analizar` | Comprueba consistencia y cobertura cruzada entre constitución, spec, plan y tareas antes de implementar |
| `/sdd.tareas` (perfil esencial) | Desglosa el plan en tareas atómicas, ordenadas por dependencias, con criterios de verificación y agente responsable |
| `/sdd.adr` | Indexa, lista y gestiona las decisiones arquitectónicas |

### Implementación

| Comando | Qué hace |
|---|---|
| `/sdd.implementar` (perfil esencial) | Ejecuta las tareas con el motor (`fragua run`): cada una se corrige hasta que sus pruebas pasan. Sin argumentos, todas; `continuar` reanuda |

Para código verificado en contenedor, el camino es la CLI (`fragua run`), descrita más abajo.

### Verificación y despliegue

| Comando | Qué hace |
|---|---|
| `/sdd.verificar` | Comprueba que el código cumple los criterios de aceptación de la spec, con el agente `revisor` |
| `/sdd.qa` | Prueba el producto en un navegador real generando casos E2E a partir de los criterios de aceptación; usa un MCP de navegador |
| `/sdd.compliance` | Instrucciones al modelo para un diagnóstico orientativo (GDPR, SOC2, ISO 27001, HIPAA); no certifica nada ni es asesoría legal |
| `/sdd.desplegar` | Instrucciones al modelo para publicar: no seguir si fallan las pruebas o la verificación contra la spec, pedir confirmación explícita y comprobar después. Ningún código lo impone |
| `/sdd.canary` | Instrucciones al modelo para consultar unas pocas veces la salud de un servicio recién publicado; no queda nada vigilando |

### Estado, sesión y mantenimiento

| Comando | Qué hace |
|---|---|
| `/sdd.estado` (perfil esencial) | Estado actual: fase, spec activa, progreso de tareas, siguiente paso recomendado |
| `/sdd.modo` | Retirada; se conserva por compatibilidad. Muestra o cambia `sesion.modo` en `sdd.config.yaml`. Para cambiar cómo te habla Fragua: `fragua config set ruta guiado` o `tecnico` |
| `/sdd.configurar` | Ajusta `sdd.config.yaml`: agentes, modelos, comportamientos, presets |
| `/sdd.mapear` | Indexa estructura, símbolos públicos y dependencias en `.sdd/mapa/` |
| `/sdd.comprimir` | Comprime archivos para ahorrar tokens de entrada (memoria y configuración del plugin) |
| `/sdd.optimizar`, `/compact` | Alias de `/sdd.comprimir` según sus cabeceras |
| `/sdd.glosario` | Gestiona el glosario del dominio |
| `/sdd.snapshot` | Actualiza `SNAPSHOT.md` con las funcionalidades activas, tras completar una spec |
| `/sdd.release` | Instrucciones al modelo para proponer la versión desde las specs completadas y actualizar el número de versión y el `CHANGELOG.md`; revísalo tú |
| `/sdd.retro` | Retrospectiva ligera tras completar una feature o un despliegue |
| `/sdd.defect-report` | Reporte de calidad con tasa de escape y mutaciones |
| `/sdd.exportar` | Exporta el proyecto como bundle portable con las piezas usadas |

### Creación

| Comando | Qué hace |
|---|---|
| `/sdd.crear-agente` | Asistente para crear un agente nuevo |
| `/sdd.crear-app` | Convierte una descripción en una app web o CLI mínima, lista para `/sdd.desplegar` |
| `/sdd.crear-mcp` | Convierte una descripción en un servidor MCP empaquetado como `.mcpb`; cada criterio de aceptación se vuelve una herramienta |

Total: 38 archivos en `commands/`. Los alias `/sdd.optimizar` y `/compact` redirigen a `/sdd.comprimir`.

## El ciclo verificado

`fragua run` (motor `ciclo`, el predeterminado desde 5.0.0) ejecuta las tareas de código fuera del flujo de comandos y con comprobaciones deterministas. Detalle en [ciclo-verificado.md](ciclo-verificado.md). Lo que el código garantiza (`core/engine-cli.js`, `core/ciclo/`):

- Solo se ejecuta en la etapa `code` (o avanza solo desde `tasks`); con `--force` se salta esa comprobación.
- Cada tarea de código se corrige hasta que sus pruebas pasan. Corren en un contenedor Docker sin red y, sin Docker, sale con código 4. La excepción la eliges tú: si la especificación que firmas dice `pruebas_en: equipo`, corren en tu equipo, sin aislamiento y con tus permisos.
- Con `--copia` construye en una copia de trabajo y tu carpeta no cambia hasta que lo traes con `fragua copia`.
- Si el proyecto tiene ejemplos acordados, se ejecutan después de las pruebas: un código que no da lo acordado se rechaza aunque sus pruebas pasen.
- Los agentes que intervienen son `arquitecto` (planifica), `tester` (escribe las pruebas) y el agente que nombra cada tarea (implementa).
- Hay un tope de gasto por sesión (2,00 USD por defecto) y, cuando una tarea no puede terminar sola, queda esperando tu decisión y el comando sale con código 3. Se decide con `fragua resume --decision continuar|aceptar|abortar`; si faltaba un dato, se aporta con `fragua resume --nota "<dato>"`.
- Opcionalmente se miden las pruebas por mutación y se ejecutan las puertas de calidad declaradas en `sdd.config.yaml` ([puertas-de-calidad.md](puertas-de-calidad.md)).

Sin modelo, `fragua verificar` da el veredicto de las pruebas en el contenedor ([ciclo-verificado.md](ciclo-verificado.md), [cadena-de-evidencia.md](cadena-de-evidencia.md)).

## Qué pasa si algo falla

[QUE-PASA-SI-FALLA.md](QUE-PASA-SI-FALLA.md) describe los fallos por situación; [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) reúne los límites conocidos.

## No verificado

- Que cada comando `/sdd.*` ejecute sus pasos tal como los describen sus textos: depende del modelo que los sigue. Las pruebas automáticas del repositorio comprueban los textos de los comandos, no una ejecución real con un modelo.
- La correspondencia fina entre comandos y pasos de la máquina de estados (`/sdd.diseñar` ↔ `design`, etc.) no se ha comprobado línea a línea: los comandos escriben `fase_actual`, no `pipeline_step`.
