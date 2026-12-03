# Especificación: instalador invertido (núcleo neutral y cada herramienta como adaptador)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-03
> Relacionada con: specs `2026-12-03-enrutador-de-anfitriones`, `2026-12-03-antigravity-y-mcp` y `2026-12-03-hooks-y-guardian-neutrales`; ADR-48 (propuesta); spec `2026-10-13-instalacion-agnostica`; evaluación de agnosticismo del 2026-12-02 (§5)

## 1. Contexto y motivación

El instalador y el diagnóstico trataban a Claude Code como el caso base: sin herramienta elegida se instalaba Claude Code, la estructura del proyecto se creaba «desde» su carpeta, la opción global solo lo admitía a él y las demás herramientas eran derivaciones con ramas propias. Solo Claude Code recibía los comandos y ninguna recibía la conexión MCP.

## 2. Objetivo

Un núcleo neutral (`.sdd/`, su configuración por defecto y `.fragua/`) que es el mismo para todas las herramientas, y cada herramienta —Claude Code incluido— instalada por un adaptador dirigido por su perfil. Ningún paso del instalador ni del diagnóstico pregunta por una herramienta concreta: pregunta por una capacidad del perfil.

## 3. Decisiones

- **Una o varias herramientas:** `--integracion` admite una lista separada por comas. La instalación acumula: lo instalado antes sigue instalado y `update` lo actualiza todo. La configuración guarda la primera en `instalacion.integracion` (compatibilidad) y la lista completa en `instalacion.integraciones`.
- **Carpeta compartida:** si dos herramientas instaladas leen la misma carpeta de skills, se instala una sola variante, neutral entre ambas (sin prefijo de invocación ni campos propios de una).
- **Sin herramienta indicada y sin configuración:** se detectan las carpetas propias de cada herramienta que ya existan en el proyecto y se instala para ellas; sin ninguna señal se conserva el comportamiento anterior (Claude Code), dicho en la salida. Cambiar ese último valor es decisión del dueño.
- **Instrucciones:** `AGENTS.md` se escribe siempre. Cada herramienta que no lo lee por sí misma recibe su puente (importación o configuración) sin perder lo que la persona tenía.
- **Hooks:** cada perfil dice si el guardián se registra sin pedirlo (solo donde el comportamiento anterior ya lo hacía) o con `--con-hooks`; `--sin-hooks` lo quita de la ejecución. La configuración existente se fusiona sin pisar nada; solo un archivo que no se puede interpretar se deja intacto y se dice.
- **MCP:** `--con-mcp` escribe la declaración del servidor de Fragua en el archivo de cada herramienta con dialecto confirmado (fusión no destructiva, sin secretos) y dice qué aprobación humana exige; sin la opción se dice cómo hacerlo. Donde no hay dialecto confirmado se imprime el fragmento.
- **Global:** `--global` usa las carpetas personales que declara el perfil; donde no están confirmadas, se detiene diciendo por qué. En global no se registran hooks ni MCP fuera de la herramienta que ya lo hacía.
- **Compatibilidad:** una instalación anterior (con o sin configuración guardada) sigue funcionando; `update` es idempotente y no rompe el formato de `.sdd/`.

## 4. Requisitos y criterios de aceptación

### Requisito 001: núcleo neutral y adaptadores por perfil

- **CA-001-01** Con cualquier herramienta, la estructura `.sdd/`, las plantillas y la configuración por defecto se crean igual y sin depender de la carpeta de una herramienta.
- **CA-001-02** El código del instalador no compara con la clave de una herramienta para decidir qué instalar: usa capacidades del perfil (una prueba lo comprueba sobre el texto).
- **CA-001-03** `fragua init` sin opciones en un proyecto vacío sigue instalando lo mismo para Claude Code (comandos, agentes, skills, hooks, `settings.json`, `.claudeignore`, `CLAUDE.md`) y además `AGENTS.md`; `CLAUDE.md` importa `AGENTS.md`.

### Requisito 002: cada herramienta, completa según su perfil

- **CA-002-01** Para cada perfil, `init --integracion <clave>` instala skills válidas para ese perfil, comandos propios donde el perfil los tiene (Claude: Markdown; Gemini: TOML), agentes nativos donde hay formato confirmado, y el puente de instrucciones que necesite.
- **CA-002-02** `init --integracion antigravity --con-hooks --con-mcp` deja `.agents/skills`, `.agents/agents`, `.agents/hooks.json`, `.agents/mcp_config.json` y `AGENTS.md`.
- **CA-002-03** Varias herramientas a la vez instalan lo de cada una; con carpeta de skills compartida hay una sola variante.
- **CA-002-04** Un segundo `init` o un `update` no cambian nada (idempotencia) y conservan las demás claves de los archivos compartidos (`.gemini/settings.json`).

### Requisito 003: global y compatibilidad

- **CA-003-01** `--global` con un perfil admitido escribe en sus carpetas personales; con uno no admitido sale con error y el motivo del perfil.
- **CA-003-02** Un proyecto instalado con la configuración anterior (solo `instalacion.integracion`) y uno de Claude Code sin sección `instalacion` se actualizan sin perder nada.
- **CA-003-03** Una instalación en un proyecto con la carpeta propia de una herramienta y sin `--integracion` la detecta y lo dice.

### Requisito 004: diagnóstico por herramienta

- **CA-004-01** `fragua doctor` informa, por cada herramienta instalada: skills instaladas, comandos y agentes, hook registrado o no, si falla abierto o cerrado, la aprobación humana pendiente, si `node` está en el `PATH` (del proceso del diagnóstico: no puede ver el de la herramienta), y si el MCP está declarado.
- **CA-004-02** Un hook ausente en una herramienta que lo tiene registrado en la configuración cuenta como problema; una herramienta sin adaptador de hook lo dice sin contarlo como problema.

## 5. Fuera de alcance

Mover los hooks de Claude Code a `.fragua/guardian/` (se conserva `.claude/hooks/`, declarado en su perfil); registrar MCP o hooks globales de otras herramientas; comprobar en la herramienta que lo instalado se ejecuta (spec `2026-12-03-pruebas-por-anfitrion`).
