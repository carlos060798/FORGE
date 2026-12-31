# Arquitectura

> Tipo: Explicación
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: superficies, proveedores, orquestación, agentes, interfaces y códigos de salida. El diagrama de componentes y las tablas de riesgos y de observabilidad son de la revisión del 2026-11-10

Si algo difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) o de [referencia-cli.md](referencia-cli.md), mandan esos.

Este documento describe cómo está organizada Fragua (paquete `fragua`; antes FORGE): qué piezas hay, cómo se relacionan y por dónde pasan los datos. El inventario por directorio, con los módulos clave y los puntos de extensión, está en [mapa-de-modulos.md](mapa-de-modulos.md). Los conceptos (SDD, IR, constitución, ciclo verificado) están en [core-concepts.md](core-concepts.md). El estado real del proyecto (beta pública experimental, `5.0.0-beta.4`, preparada y sin publicar) está en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) y no se repite aquí.

---

## La arquitectura en cuatro diagramas

Qué problema resuelve cada decisión está en [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md#qué-problema-ataca). Aquí, cómo lo hace.

### 1. Contexto: quién habla con quién

```mermaid
flowchart TB
    P(["Persona"])
    subgraph H["Tu asistente de código"]
        CH["Chat con comandos, skills y agentes"]
        GU["Guardián: intenta frenar acciones peligrosas"]
    end
    subgraph F["Fragua, en tu equipo"]
        CLI["Orden fragua"]
        CI["Ciclo verificado"]
        VE["comprobar y verificar"]
    end
    SDD[("Carpeta .sdd/ de tu proyecto")]
    LLM["Proveedor de modelos: API, local o suscripción"]
    DK["Contenedor Docker sin red"]
    P -->|"cuenta la idea"| CH
    P -->|"firma y decide en la terminal"| CLI
    CH -->|"sus acciones pasan por"| GU
    CH -->|"escribe especificación y tareas"| SDD
    CLI --> CI
    CLI --> VE
    CI -->|"pide archivos"| LLM
    CI -->|"ejecuta las pruebas"| DK
    VE -->|"ejecuta las pruebas"| DK
    CI -->|"guarda estado y registro"| SDD
```

`comprobar` y `verificar` no usan ningún modelo: valen para un cambio hecho con cualquier método. Con `pruebas_en: equipo`, o con `comprobar --sin-aislar`, el contenedor se sustituye por tu equipo, **sin aislamiento**.

### 2. El ciclo de una tarea

```mermaid
flowchart LR
    PL["planner: divide la tarea"] --> QA["qa: escribe las pruebas"]
    QA -->|"tienen que fallar"| CO["coder: implementa"]
    CO --> SB["sandbox: ejecuta las pruebas"]
    SB -->|"fallan y quedan intentos"| CO
    SB -->|"pasan"| MU["mutacion: siembra errores"]
    MU -->|"suficiente, o solo informa"| FI(["Tarea completada"])
    MU -->|"exigir y bajo el mínimo"| RE["refuerzo: mejores pruebas"]
    RE --> SB
    SB -->|"tope, gasto o fallo del entorno"| HU{{"revision_humana: fragua resume"}}
    MU -->|"sigue bajo el mínimo"| HU
```

Cada flecha la decide el estado y un código de salida, nunca el texto de una respuesta. Entre `mutacion` y el final puede haber una revisión por un segundo modelo, apagada por defecto. Cualquier nodo puede acabar en `revision_humana`. Detalle: [ciclo-verificado.md](ciclo-verificado.md#qué-hace-con-cada-tarea).

### 3. Lo que propone un modelo y lo que llega al disco

```mermaid
flowchart LR
    MO["Respuesta del modelo: archivos en JSON"] --> AP{"aplicarArchivos"}
    AP -->|"ruta fuera del proyecto o vetada"| NO["Se rechaza"]
    AP -->|"pruebas tocadas por quien implementa"| NO
    AP -->|"contiene un secreto"| NO
    AP -->|"dependencia, configuración ejecutable o red nueva"| PE["Se detiene y pregunta a la persona"]
    AP -->|"dentro del alcance de la tarea"| DI["Se escribe en el proyecto"]
    DI --> SB["Pruebas en el contenedor, sobre una copia"]
```

Es la única puerta de escritura de los agentes del ciclo ([protocolo-archivos.js](../core/ciclo/protocolo-archivos.js)). En el chat no existe: ahí solo está el guardián, que se puede esquivar.

### 4. Qué exige `fragua comprobar` para decir «demostrado»

```mermaid
flowchart LR
    CA["Un cambio con sus pruebas"] --> A{"Sin el cambio, ¿fallan?"}
    A -->|"sí"| B{"Con el cambio, ¿pasan?"}
    B -->|"sí"| C{"¿Notan un error puesto a propósito?"}
    C -->|"sí"| D(["DEMOSTRADO, salvo aviso grave"])
    A -->|"no"| N["Dice qué falta"]
    B -->|"no"| N
    C -->|"no"| N
```

«Demostrado» habla de las pruebas, no de que el código haga lo que pediste.

---

## Dos formas de usarlo, un mismo contenido

Fragua tiene dos superficies que comparten los artefactos de `.sdd/` pero no el mecanismo de ejecución:

| Superficie | Qué la ejecuta | Qué aporta | Qué la protege |
|---|---|---|---|
| **Dentro de la herramienta de código** | La propia herramienta lee lo que Fragua instala para ella: en Claude Code, los comandos de `commands/*.md`, los agentes de `agents/*.md` y las skills de `skills/`; las demás reciben su variante (véase [ANFITRIONES.md](ANFITRIONES.md)) | La metodología guiada: descubrir, interpretar, especificar, planificar, implementar | Los hooks de `guardian/` (guardián, memoria, convenciones) |
| **Motor propio (`fragua run` / `fragua resume`)** | Código de `core/` con un proveedor de modelos configurado (Anthropic, OpenAI, Ollama o Gemini) | El **ciclo verificado**: implementar hasta que las pruebas pasen, con tope de gasto. Las pruebas corren en un contenedor aislado, o en tu equipo y sin aislamiento si lo eliges en la especificación que firmas (`pruebas_en: equipo`) | El aislamiento con Docker, el estado sellado, los perfiles de agente |

Los comandos son texto para el modelo; no son código ejecutable. Lo que sí es código, y se prueba como tal, es `core/` y `cli/`. Las restricciones que valen para ambos (por ejemplo, que el veredicto lo decide un código de salida y no un modelo) están en [AGENTS.md](https://github.com/carlos060798/FORGE/blob/main/AGENTS.md) y, como fuente, en [.sdd/memoria/constitucion.md](https://github.com/carlos060798/FORGE/blob/main/.sdd/memoria/constitucion.md).

---

## Vista de componentes

```mermaid
flowchart TB
    subgraph CC["Superficie de la herramienta de código (Markdown + hooks)"]
        CMD["commands/*.md"]
        AG["agents/*.md"]
        SK["skills/*/SKILL.md"]
        HK["guardian/*.js"]
    end

    subgraph CLI["cli/ (fragua)"]
        IDX["index.js: despacho de órdenes"]
        INST["comandos/instalar.js: init, update"]
        VER["verificar.js"]
    end

    subgraph CORE["core/ (motor, ESM sin compilación)"]
        ENG["engine-cli.js: run, resume"]
        ORC["orchestrator.js"]
        CIC["ciclo/: grafo, nodos, router, estado sellado"]
        SBX["sandbox/: Docker sin red"]
        PRV["llm-providers/"]
        MCP["mcp/: servidor MCP"]
        API["api/: API HTTP local"]
        EVI["evidencia/ + verificar/"]
        PUE["puertas/"]
        INT["integraciones/"]
        STM["state-machine.js + state-store.js"]
    end

    SDD[".sdd/ del proyecto: estado.json, especificaciones, motor/, eventos"]

    CC -->|"escriben y leen"| SDD
    HK -->|"copia autónoma de reglas"| EVI
    IDX --> ENG
    IDX --> INST
    IDX --> VER
    IDX --> MCP
    IDX --> API
    IDX --> INT
    ENG --> ORC --> CIC
    CIC --> SBX
    CIC --> PRV
    CIC --> PUE
    VER --> EVI
    MCP --> CIC
    API --> CIC
    STM --> SDD
    CIC --> SDD
```

El diagrama sale de las importaciones reales entre directorios, calculadas el 2026-11-10 con un recorrido de los `import` relativos de `core/`, `cli/`, `guardian/` y `ui/`. Las flechas son las principales, no todas.

**No hay una arquitectura de capas estricta.** Versiones anteriores de este documento presentaban un «modelo de seis capas» (L0 a L5) como si fuera una regla. Nada en el código ni en las pruebas lo impone, y las importaciones reales lo contradicen (por ejemplo `core/ciclo/` importa de `core/llm-providers/`, y `core/llm-providers/` importa a su vez de `core/ciclo/config.js`). Lo que sí está acotado es un puñado de dependencias prohibidas, listadas en [mapa-de-modulos.md](mapa-de-modulos.md#dependencias-entre-capas).

---

## Proveedores de modelos

Código: [core/llm-providers/](../core/llm-providers/). El motor no fija un proveedor (restricción del proyecto): `crearProvider` lo resuelve en este orden ([index.js](../core/llm-providers/index.js)):

1. Variable de entorno `FRAGUA_LLM_PROVIDER` o `FORGE_LLM_PROVIDER`. Si las dos existen con valores distintos, no se elige ninguna ([core/entorno.js](../core/entorno.js)).
2. `llm.provider` en `.sdd/sdd.config.yaml`.
3. Detección por entorno: `ANTHROPIC_API_KEY` o `CLAUDE_API_KEY` dan `anthropic`; `OPENAI_API_KEY` da `openai`; `OLLAMA_BASE_URL` da `ollama`; `GEMINI_API_KEY` da `gemini`. Si hay varias, vale la primera en ese orden.
4. Si no hay nada, el motor se detiene con el código 12 y dice cómo elegir uno. No supone ninguno.

| Nombre | Alias aceptados | Modelo por nivel (`alto` / `medio` / `economico`) |
|---|---|---|
| `anthropic` | `claude` | `claude-opus-5-5` / `claude-sonnet-5-5` / `claude-haiku-5-5` |
| `openai` | `gpt`, `codex`, `azure`, `github-models`, `cursor` | `gpt-4o` / `gpt-4o-mini` / `gpt-4o-mini` |
| `ollama` | `local`, `deepseek`, `llama` | `deepseek-r1:14b` / `qwen2.5-coder:7b` / `llama3.2:3b` |
| `gemini` | `google` | `gemini-3.1-pro-preview` / `gemini-3.6-flash` / `gemini-3.1-flash-lite`. Sin probar con la API real |
| `suscripcion-claude`, `suscripcion-codex` | — | Experimentales: usan tu suscripción, con tu permiso en este equipo. Nunca se eligen solos |
| `stub` | `test` | Respuestas fijas para pruebas; ninguna llamada real |

Los niveles son neutrales (`alto`, `medio`, `economico`) y los nombres heredados `opus`, `sonnet`, `haiku` valen como alias equivalentes ([niveles.js](../core/llm-providers/niveles.js)). Los modelos concretos pueden fijarse por proyecto con la sección `modelos:` de la configuración (ADR-19). El proveedor `openai` admite una `base_url` alternativa (servidores compatibles con OpenAI), pero solo si el propio usuario la permite en su entorno.

Un archivo del proyecto no puede dirigir la clave a otro servidor: `sanearConfigDelProyecto` descarta `api_key`, `api_version` y cualquier `base_url` que el usuario no haya permitido (`FRAGUA_LLM_HOSTS` o `OPENAI_BASE_URL` / `OLLAMA_BASE_URL` / `GEMINI_BASE_URL`). Añadir un proveedor: [guia-anadir-proveedor.md](guia-anadir-proveedor.md).

Conformidad: la batería común `tests/proveedores-conformidad.test.js` se ejecuta contra servidores falsos, sin red ni claves, y es el criterio de aceptación de un proveedor. **Ninguno se ha probado con las funciones nuevas de 5.0 usando un modelo real** ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

---

## Estado y memoria

Cinco tipos de estado, con dueños distintos:

| Estado | Dónde | Quién lo escribe |
|---|---|---|
| Etapa del pipeline | `.sdd/estado.json` | `core/state-store.js` y `core/state-machine.js` (9 estados, 8 transiciones con guardas); véase [core-concepts.md](core-concepts.md#etapas-comandos-y-estados) |
| Eventos | `.sdd/events.jsonl` | `core/event-log.js`, de solo adición. Lo leen el panel y `fragua mantenimiento` |
| Estado del ciclo | `.sdd/motor/sesion.json` y, por sesión, `.sdd/motor/<sesión>/` (`checkpoints/<hilo>/NNNNNN.json`, `diario/`, `gasto.jsonl`, `tope.json`, `respaldo/`, `mutacion/`) | `core/ciclo/`. Cada punto de guardado se escribe de forma atómica y lleva su huella; la sesión y los puntos llevan además un sello HMAC con una clave que vive **fuera del proyecto** ([sello.js](../core/ciclo/sello.js)) |
| Lo decidido por la persona | `.sdd/aprobaciones.jsonl` (firmas), `.sdd/ejemplos/` (ejemplos acordados), `.sdd/historial/` (cierres) y `.sdd/VIGENTE.md` (lo que rige hoy) | `fragua aprobar`, `ejemplos`, `step done`, `defecto` y `vigente` |
| Memoria de agentes y observabilidad | `.sdd/memoria/`, `.sdd/observabilidad/` | Los hooks de la herramienta de código; véase [runtime.md](runtime.md) |

Dos consecuencias de diseño que conviene conocer:

- Un estado sin sello válido **se ignora** y la tarea empieza de cero. Así un repositorio ajeno no puede traer un estado fabricado que el ciclo acepte (el sello usa una clave local, no es una garantía entre personas), y también es la razón por la que un estado guardado en otro equipo, o tras perder la clave, no se puede reanudar ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).
- El ciclo guarda un punto tras cada nodo. Si el proceso se corta, al reanudar solo se repite el nodo en curso; un diario de llamadas ([diario.js](../core/ciclo/diario.js)) evita pagar dos veces una respuesta del modelo ya recibida.

El almacén de decisiones ([core/decisions/decision-store.js](../core/decisions/decision-store.js)) y la recuperación de contexto ([core/recuperacion/](../core/recuperacion/), [memoria-semantica.md](memoria-semantica.md)) son piezas separadas del estado del pipeline.

---

## Orquestación

Dos piezas:

**El motor de tareas**, [core/orchestrator.js](../core/orchestrator.js), recibe una lista de tareas con dependencias y las ejecuta por niveles topológicos, siempre en secuencia: la ejecución en paralelo y el motor clásico se retiraron. Una tarea asignada a un agente que no escribe archivos no se ejecuta: queda en revisión. Si el nivel de ejecución global es `sandbox` (véase «Circuit breaker»), omite la tarea con un error.

**El ciclo verificado**, [core/ciclo/](../core/ciclo/), que el orquestador invoca para cada tarea de código. Sus nodos y transiciones, leídos de `grafo.js`, están en [mapa-de-modulos.md](mapa-de-modulos.md#core-el-ciclo-verificado). Tres propiedades de diseño:

- **El grafo se decide con funciones puras.** `transicion` (en `grafo.js`) y `decidirRuta` / `decidirTrasMutacion` (en `router.js`) dependen del código de salida y del estado, nunca del texto de una salida ni de un modelo.
- **Un solo motor, sin dependencias.** `motores/propio.js` recorre el grafo nodo a nodo y guarda un punto tras cada uno. LangGraph.js se retiró en 5.0.0 (ADR-18); una configuración antigua con `motor.grafo: langgraph` funciona con un aviso.
- **La salida de los agentes son archivos, no texto libre.** Los agentes devuelven un bloque JSON `{ "archivos": [...] }` y un único punto, `aplicarArchivos` ([protocolo-archivos.js](../core/ciclo/protocolo-archivos.js)), decide qué se escribe, dónde y con qué contenido (ADR-07).

**Circuit breaker.** [core/execution-context.js](../core/execution-context.js) cuenta fallos consecutivos de tareas (por defecto, 2 por agente) y degrada un único nivel *global* de ejecución —`confirmado`, `local`, `sandbox`— que se persiste en `.sdd/execution-level.json`. El guardián de hooks lee ese archivo: en nivel `sandbox` bloquea toda ejecución de `Bash` y las escrituras fuera del proyecto. Una versión anterior de este documento hablaba de un nivel por agente; el nivel es global, aunque los contadores de fallos sí son por agente.

**Reintentos.** Las llamadas a los modelos se reintentan con espera creciente (hasta 3 intentos; un tiempo agotado se reintenta como mucho una vez) en [core/agent-registry.js](../core/agent-registry.js). El orquestador en sí no reintenta tareas: lo hace el ciclo, que repite `coder` y `sandbox` hasta `motor.max_iteraciones` (5 por defecto).

### Agentes

Los 18 agentes están en [agents/](../agents/). Son Markdown: una cabecera (`name`, `description`, `nivel` entre `alto`, `medio` y `economico`, `herramientas` y, en algunos, `solo_lectura`) y un cuerpo que es el prompt de sistema. `AgentRegistry` los carga y los interpreta ([agent-registry.js](../core/agent-registry.js)). Hay dos hechos que se prestan a confusión:

- **`herramientas:` es una solicitud, no una concesión.** El ciclo verificado no la impone. Lo que cada rol puede hacer lo fija un *perfil por rol* (`planner`, `qa`, `coder`) en [core/ciclo/perfiles.js](../core/ciclo/perfiles.js); el perfil es del rol del nodo, no del agente, porque el implementador lo elige el repositorio con `tarea.agente`. El proyecto solo puede apretar el perfil.
- **Siete agentes son de solo lectura en el guardián:** `arquitecto`, `asesor-datos`, `critico`, `seguridad`, `investigador`, `revisor` y `disenador-api` (`AGENTES_SOLO_LECTURA` en [guardian-reglas.js](../core/evidencia/guardian-reglas.js)). Esa restricción solo existe cuando el guardián conoce la identidad del agente (en Claude Code, la variable `CLAUDE_AGENT_NAME`; en las demás herramientas, `FRAGUA_AGENTE` o `--agente`; véase [hooks.md](hooks.md)); si falta, el hook lo avisa y las guardas por agente quedan desactivadas.

---

## Gobernanza dentro de la herramienta de código

Los hooks de [guardian/](../guardian/) se describen en [hooks.md](hooks.md) (inventario y registro) y [runtime.md](runtime.md) (comportamiento). El guardián `pre-tool-guard.js` es la pieza de seguridad: falla cerrado solo ante un evento ilegible, módulos que no cargan o un evento sin `tool_name` (el alcance exacto está en «Qué es y qué no es una barrera» de [SECURITY.md](../SECURITY.md)), y aun así el propio código lo califica de «red de seguridad, no un límite». Fragua no tiene un modelo de amenazas ni un mapa del flujo de datos; los riesgos y las defensas que sí existen están en la tabla de más abajo, y lo que se declara, en [SECURITY.md](../SECURITY.md) y [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

Las puertas de calidad que intervienen en el ciclo son las de [core/puertas/](../core/puertas/) ([puertas-de-calidad.md](puertas-de-calidad.md)).

---

## Interfaces hacia fuera

| Interfaz | Código | Para qué | Documento |
|---|---|---|---|
| CLI `fragua` | [cli/index.js](../cli/index.js) | Instalar, diagnosticar, lanzar y reanudar el ciclo, verificar y aprobar; acordar ejemplos, arreglar defectos, ver lo construido, volver atrás y preparar la publicación | `fragua help`, [referencia-cli.md](referencia-cli.md) |
| Servidor MCP | [core/mcp/](../core/mcp/) | Que otro agente use las herramientas del ciclo. Perfil `completo` (`ejecutar_pruebas`, `leer_archivo`, `escribir_archivo`, `estado`), `verificacion` (solo `verificar`, sin gasto; también por HTTP) o `guardian` (solo `guardian_evaluar`) | [servidor-mcp.md](servidor-mcp.md), [mcp-verificar.md](mcp-verificar.md) |
| API HTTP local | [core/api/servidor.js](../core/api/servidor.js) | Lanzar y decidir tareas del ciclo desde un programa. Solo `127.0.0.1`, con token, rechaza peticiones con `Origin` y `Host` ajenos, sin CORS | [api-http.md](api-http.md) |
| Panel de observación | [ui/server.js](../ui/server.js) | Panel de solo lectura sobre `.sdd/` con actualizaciones por SSE. Solo `127.0.0.1`; se cierra tras 30 minutos sin peticiones | [runtime.md](runtime.md#el-panel-uiserverjs) |
| Integraciones externas | [core/integraciones/](../core/integraciones/) | GitHub, GitLab y Jira con tres operaciones fijas (leer, comentar, proponer un cambio); sin operación genérica de API. Probadas solo contra servidores falsos | [integraciones-externas.md](integraciones-externas.md) |
| Esquemas del contrato público | [docs/contrato/](contrato/) | Formatos versionados; una prueba falla si el código se aparta | [contrato/](contrato/) |

El servidor MCP **no** es una capa interna del ciclo: los nodos llaman directamente a `aplicarArchivos` y a `SandboxRunner`, sin cliente MCP (ADR-15).

---

## Flujo de datos de `fragua run`

```mermaid
sequenceDiagram
    participant U as Persona
    participant C as cli/index.js
    participant E as core/engine-cli.js
    participant O as Orchestrator
    participant CV as CicloVerificado
    participant G as motores/propio.js
    participant S as SandboxRunner (Docker)
    participant M as Proveedor de modelo

    U->>C: fragua run --tasks tareas.json
    C->>E: run
    E->>E: comprueba firma, proveedor, Docker e imagen (si falla, sale sin llamar al modelo)
    E->>O: tareas + ciclo
    O->>CV: tarea de código
    CV->>G: ejecutarGrafo(estado)
    loop por nodo
        G->>M: planner, qa, coder, refuerzo (llamadas con tope de gasto)
        G->>S: sandbox, mutacion (pruebas sin red)
        G->>G: transicion() decide el siguiente nodo
        G->>G: guarda punto sellado
    end
    G-->>CV: éxito o revisión humana pendiente
    CV-->>E: resultado
    E-->>U: código de salida
```

Códigos de salida de `fragua run` y `fragua resume` (`SALIDA` en [core/engine-cli.js](../core/engine-cli.js)): `0` completado, `1` fallo, `3` revisión humana pendiente, `4` aislamiento no disponible, `5` reservado (era del motor clásico, retirado), `6` falta la clave del proveedor de modelos, `7` a `10` modo de riesgo (el `7`, también si se pide algo retirado), `11` proveedor sin herramientas para trabajar por turnos, `12` ningún proveedor, `15` falta el paquete opcional del proveedor y `17` lo firmado cambió. Con el código `3`, `fragua resume --decision continuar|aceptar|abortar` aplica la decisión; sin decisión, no se gasta nada.

---

## Riesgos y defensas en el código (no es un modelo de amenazas)

Una regla atraviesa estas defensas: **el archivo del proyecto, que puede venir de un repositorio ajeno, nunca decide algo que protege a quien lo usa; solo puede apretar.** Qué prueba cada una, en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

| Riesgo | Defensa | Archivo |
|---|---|---|
| El repositorio dirige la clave a otro servidor | La dirección y la clave del archivo del proyecto se descartan salvo destinos que tú autorices | `core/llm-providers/index.js` |
| El repositorio sube el tope de gasto o baja los precios | Solo puede bajar el tope; un tope ampliado va firmado | `core/ciclo/presupuesto.js`, `core/libro-costos.js`, `core/precios.js` |
| El repositorio pide más recursos del contenedor | Techos fijos; un valor raro vuelve al de por defecto | `core/ciclo/config.js` |
| El repositorio trae una tarea «ya verificada» | Sello con una clave del usuario; sin sello válido se empieza de cero | `core/ciclo/sello.js` |
| El modelo lee secretos o escribe fuera del proyecto | Rutas vetadas por nombre, sin salidas ni enlaces | `core/ciclo/protocolo-archivos.js` |
| El modelo cambia dependencias o configuración que se ejecuta sola | Pausa para que decida una persona | `core/ciclo/protocolo-archivos.js` |
| El modelo escribe un secreto o un destino de red nuevo | Control de la salida por formato y lista de destinos | `core/ciclo/control-salida.js`, `core/ciclo/politica-destinos.js` |
| Instrucciones escondidas en el contenido del proyecto | Se delimita como dato y se contiene lo que el modelo puede hacer | `core/ciclo/dato-no-confiable.js` |
| Órdenes destructivas durante la conversación | Guardián antes de cada herramienta; ante un error propio, en unas herramientas bloquea y en otras deja pasar | `guardian/pre-tool-guard.js` |
| Un agente de solo lectura escribe | Lista cerrada de roles y de órdenes de solo lectura | `core/evidencia/guardian-reglas.js` |
| Otro cliente usa más herramientas de las ofrecidas | Perfiles cerrados, interruptor y registro en el estado del usuario | `core/mcp/perfiles.js`, `core/mcp/limites.js` |
| Una página del navegador llama a la API local | Solo la dirección local, con credencial y sin peticiones de otro origen | `core/api/servidor.js` |

Lo que estas defensas **no** cubren: secretos partidos o codificados, órdenes disimuladas que el guardián no reconoce, el núcleo del sistema compartido entre el contenedor y tu equipo, un adversario que imite las señales de la medición de pruebas y la preparación de la imagen, que instala dependencias con red.

## Observabilidad

Archivos de registro escritos por el código, todos de solo adición:

| Archivo | Lo escribe | Contenido |
|---|---|---|
| `.sdd/events.jsonl` | `core/event-log.js` | Transiciones del pipeline y eventos del ciclo (`ciclo:nodo_completado`, `ciclo:ejecucion`, `ciclo:revision_decidida`, etc.) |
| `.sdd/motor/<sesión>/gasto.jsonl` | `core/ciclo/diario.js` | Libro de gasto del ciclo |
| `.sdd/observabilidad/consumo.jsonl` | `agent-memory.js` (hook) | Una línea por escritura, con una **estimación** de tokens por tamaño |
| `.sdd/observabilidad/mutaciones.jsonl` | `agent-memory.js` (hook) | Cada escritura o edición con agente y archivo |
| `.sdd/observabilidad/agent-tool-audit.jsonl` | `pre-tool-guard.js` (hook) | Herramientas intentadas por cada agente, con el comando recortado y sin secretos |
| `.sdd/observabilidad/dlq.jsonl` | `pre-tool-guard.js` (hook) | Los bloqueos del guardián que pasan por su función `bloquear` (no todas las salidas con código 2 la usan) |

El gasto del ciclo (`gasto.jsonl`) usa los recuentos de tokens que devuelve el proveedor y una lista interna de precios; el de `consumo.jsonl` es una estimación del hook. Son cifras distintas con fuentes distintas.

---

## Directorios que no son motor

`commands/`, `agents/`, `skills/` y `plantillas/` son la metodología en Markdown. `presets/` son tres configuraciones iniciales (`lean`, `startup`, `enterprise`) que declaran qué agentes están activos y con qué modelo. `skills-generadas/` se produce con `npm run generar-skills` a partir de `commands/` (una skill por comando) para instalar en otras herramientas; no se edita a mano y una prueba detecta la divergencia. `.sdd/` en este repositorio contiene las propias especificaciones, decisiones y constitución del proyecto.
