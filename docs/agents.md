# Agentes

> Tipo: Referencia
> Última revisión: 2026-12-30 (catálogo, memoria y tabla de comandos, contra las cabeceras y el texto de `commands/` de la 5.0.0-beta.4); 2026-12-02 (configuración); el resto, 2026-11-10 contra el commit 7683f83

Catálogo de los 18 agentes de `agents/`. Cada agente es un archivo Markdown con una cabecera neutral (`name`, `description`, `nivel`, `herramientas`, `solo_lectura`, y a veces `goal` y `backstory`) y el texto de sus instrucciones. Lo que dice este documento sale de esas cabeceras y del código que las usa; el contenido de las instrucciones de cada agente se lee en su archivo. Inventario con hallazgos: [INVENTARIO-AGENTES-Y-SKILLS.md](INVENTARIO-AGENTES-Y-SKILLS.md). Estado del proyecto: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## Catálogo

| Agente | `nivel` | `herramientas` | Solo lectura (guardia) |
|---|---|---|---|
| `arquitecto` | alto | leer, buscar, terminal | sí |
| `architecture-designer` | medio | leer, escribir | no |
| `product-designer` | alto | leer, escribir | no |
| `director-de-arte` | medio | leer, escribir | no |
| `disenador-de-producto` | medio | leer, escribir | no |
| `redactor-de-interfaz` | medio | leer, escribir | no |
| `critico-visual` | medio | leer, escribir | no |
| `disenador-api` | medio | leer, buscar, terminal | sí |
| `asesor-datos` | alto | leer, buscar, terminal | sí |
| `desarrollador-backend` | medio | leer, escribir, buscar, terminal | no |
| `desarrollador-frontend` | medio | leer, escribir, buscar, terminal | no |
| `operaciones` | medio | leer, escribir, buscar, terminal | no |
| `tester` | medio | leer, escribir, buscar, terminal | no |
| `revisor` | alto | leer, buscar, terminal | sí |
| `critico` | alto | leer, buscar, terminal | sí |
| `seguridad` | alto | leer, buscar, terminal | sí |
| `documentador` | medio | leer, escribir, buscar, terminal | no |
| `investigador` | medio | leer, buscar, terminal | sí |

Fuentes de cada columna:

- `nivel` y `herramientas`: cabecera neutral de `agents/<nombre>.md` (spec independencia-del-anfitrion). Claude Code recibe `model` y `tools` generados en `anfitriones/claude/agents/`.
- Solo lectura: lista `AGENTES_SOLO_LECTURA` de `core/evidencia/guardian-reglas.js`. Con una identidad igual a uno de esos nombres, el guardia detiene las herramientas de escritura. Esa identidad la da Claude Code (`CLAUDE_AGENT_NAME`), quien lanza la herramienta (`FRAGUA_AGENTE`) o el agente que nombra el evento de la herramienta (`agent_type`, si lo manda; no visto en una sesión real).
- Proveedor: ningún agente tiene proveedor fijo. `guardian/model-registry.js` solo da a cada agente su nivel neutral para etiquetar el registro de consumo.
- Ningún agente declara edición parcial: quien escribe, escribe el archivo entero.

## Memoria por agente: quién la tiene y por qué

El registro automático (`guardian/agent-memory.js`) actúa **después** de que un agente escribe o edita un archivo, solo donde ese hook está registrado y se conoce el nombre del agente. Entonces anota para todos el consumo y los comentarios `ADR:`, y además guarda memoria propia de los agentes de su lista.

| Agente | En la lista de memoria | Solo lectura | Qué ocurre de verdad |
|---|---|---|---|
| `arquitecto` | sí | sí | Nada por el registro automático: no puede escribir |
| `architecture-designer` | no | no | No deja memoria aunque escribe |
| `product-designer` | no | no | No deja memoria aunque escribe |
| `director-de-arte` | no | no | No deja memoria aunque escribe |
| `disenador-de-producto` | no | no | No deja memoria aunque escribe |
| `redactor-de-interfaz` | no | no | No deja memoria aunque escribe |
| `critico-visual` | no | no | No deja memoria aunque escribe |
| `disenador-api` | sí | sí | Nada por el registro automático: no puede escribir |
| `asesor-datos` | sí | sí | Nada por el registro automático: no puede escribir |
| `desarrollador-backend` | sí | no | Se anota lo que escribe |
| `desarrollador-frontend` | sí | no | Se anota lo que escribe |
| `operaciones` | sí | no | Se anota lo que escribe |
| `tester` | sí | no | Se anota lo que escribe |
| `revisor` | no | sí | No deja memoria; tampoco podría escribir |
| `critico` | sí | sí | Nada por el registro automático: no puede escribir |
| `seguridad` | no | sí | No deja memoria; tampoco podría escribir |
| `documentador` | sí | no | Se anota lo que escribe |
| `investigador` | no | sí | No deja memoria; tampoco podría escribir |

**Por qué esta lista.** No consta la razón: la lista es anterior a cualquier especificación o decisión escrita, y los catorce agentes ya existían cuando se creó, así que no se puede saber si la exclusión de cinco fue deliberada. Lo que sí se comprueba:

- De los cinco excluidos, tres son de solo lectura (`revisor`, `seguridad`, `investigador`): aunque estuvieran, el registro automático no tendría nada que anotar. Los otros dos (`architecture-designer`, `product-designer`) sí escriben y quedan sin memoria propia. Los cuatro agentes de diseño añadidos el 2026-12-08 (`director-de-arte`, `disenador-de-producto`, `redactor-de-interfaz`, `critico-visual`) tampoco están en la lista: entregan sus archivos en `.sdd/diseno/` y no dejan memoria propia.
- De los nueve de la lista, cuatro son de solo lectura: el guardián les impide escribir, también anexar a un archivo desde la terminal, así que su memoria automática no se llena. Sus instrucciones les piden devolver en la respuesta lo que haya que recordar.
- Sin el guardián, o si la herramienta no dice qué agente actúa, esas barreras no existen y el comportamiento depende de lo que el hook consiga saber.

Qué hacer con la lista es una decisión abierta (spec `2026-12-04-operaciones-y-memoria-veraces`).

## Qué hace cada uno

Resumen tomado de la línea `description` de cada cabecera.

| Agente | Descripción |
|---|---|
| `arquitecto` | Arquitecto de software senior: decisiones técnicas de alto nivel, estructuras, trade-offs. Planificador del ciclo verificado (plan técnico, tipos y contratos de cada tarea) |
| `architecture-designer` | Lee el IR y el diseño de producto y recomienda el stack más simple viable (frontend, backend, BD, despliegue). Actúa antes de la spec; el plan técnico del ciclo es del `arquitecto` |
| `product-designer` | Alias de `disenador-de-producto`; se retira en la próxima versión mayor |
| `director-de-arte` | Tres direcciones visuales de la pantalla principal que difieren en lo que manda en la pantalla; no revisa su trabajo ([diseno/estudio.md](diseno/estudio.md)) |
| `disenador-de-producto` | Flujos con sus cuatro finales y bocetos de cada pantalla en móvil y escritorio, heredando la dirección elegida |
| `redactor-de-interfaz` | Todos los textos de la interfaz con la voz de la dirección elegida (`microtexto.md`) |
| `critico-visual` | Ojo externo de diseño: revisa direcciones y pantallas sin ver cómo se hicieron; solo escribe `critica.md` |
| `disenador-api` | Contratos de API (OpenAPI, GraphQL, gRPC o eventos) durante `/sdd.planificar` |
| `asesor-datos` | Esquemas, consultas, índices, migraciones y rendimiento de bases de datos |
| `desarrollador-backend` | Implementador de lógica de servidor, agnóstico al stack; sigue los patrones del proyecto |
| `desarrollador-frontend` | Implementador de interfaces: componentes, estado del cliente, accesibilidad; agnóstico al framework |
| `operaciones` | CI/CD, infraestructura, despliegues, secretos y observabilidad |
| `tester` | Genera pruebas (en el framework que detecte el proyecto). En el ciclo verificado escribe las pruebas de cada tarea |
| `revisor` | Revisa la conformidad del código **construido** con la spec y la constitución |
| `critico` | Abogado del diablo: riesgos, supuestos implícitos y puntos ciegos **antes** de construir |
| `seguridad` | Audita vulnerabilidades reales en cambios sensibles (autenticación, datos personales, APIs externas, archivos, configuración) |
| `documentador` | Documentación técnica; solo documenta lo no obvio. La cabecera lo describe como desactivado por defecto |
| `investigador` | Analiza el proyecto existente (dependencias, patrones, restricciones) antes de especificar; se activa al inicio de `/sdd.descubrir` y `/sdd.especificar` |

## Dónde se usan

Hay tres formas de ejecución, y no usan los mismos agentes (INVENTARIO-AGENTES-Y-SKILLS.md, apartado 3, y `core/ciclo/nodos.js`):

| Ejecución | Agentes |
|---|---|
| Ciclo verificado (`fragua run`, motor `ciclo`) | `arquitecto` (planifica), `tester` (escribe las pruebas) y el agente que nombre cada tarea (implementa). Si el proyecto pone `revision.modo` en `informar` o `exigir`, también `revisor` y `seguridad` (ADR-74, apagado por defecto). El resto no se carga |
| Flujo SDD en Claude Code | Los comandos `/sdd.*` invocan a los agentes que mencionan (ver abajo) |
| `fragua verificar` | Ninguno: no llama a modelos |

Comandos de `commands/` que nombran a cada agente en su texto (excluidos `sdd.ayuda`, `sdd.configurar`, `sdd.estado` y `sdd.crear-agente`, que los listan todos). Es una búsqueda de texto: indica que el comando lo menciona, no demuestra que lo invoque siempre.

| Agente | Comandos que lo nombran |
|---|---|
| `arquitecto` | `/sdd.adr`, `/sdd.analizar`, `/sdd.planificar`, `/sdd.tareas` |
| `critico` | `/sdd.analizar`, `/sdd.planificar`, `/sdd.tareas` |
| `revisor` | `/sdd.constitucion`, `/sdd.defect-report`, `/sdd.planificar`, `/sdd.tareas`, `/sdd.verificar` |
| `seguridad` | `/sdd.adr`, `/sdd.analizar`, `/sdd.compliance`, `/sdd.comprimir`, `/sdd.crear-app`, `/sdd.desplegar`, `/sdd.especificar`, `/sdd.exportar`, `/sdd.modo`, `/sdd.planificar`, `/sdd.release`, `/sdd.retro`, `/sdd.tareas`, `/sdd.verificar` |
| `product-designer` | `/sdd.exportar` |
| `architecture-designer` | `/sdd.diseñar`, `/sdd.exportar` |
| `director-de-arte` | `/forge`, `/sdd.diseñar` |
| `disenador-de-producto` | `/forge`, `/sdd.diseñar` |
| `redactor-de-interfaz` | `/forge`, `/sdd.diseñar` |
| `critico-visual` | `/forge`, `/sdd.diseñar` |
| `asesor-datos` | `/sdd.planificar`, `/sdd.tareas` |
| `desarrollador-backend` | `/sdd.analizar`, `/sdd.crear-app`, `/sdd.crear-mcp`, `/sdd.planificar`, `/sdd.tareas` |
| `desarrollador-frontend` | `/sdd.crear-app`, `/sdd.planificar`, `/sdd.tareas` |
| `tester` | `/sdd.planificar`, `/sdd.tareas` |
| `operaciones` | `/sdd.desplegar`, `/sdd.planificar`, `/sdd.tareas` |
| `disenador-api` | `/sdd.planificar`, `/sdd.tareas` |
| `investigador` | `/sdd.descubrir`, `/sdd.planificar`, `/sdd.tareas` |
| `documentador` | `/sdd.compliance`, `/sdd.planificar`, `/sdd.tareas` |

## Configuración

La sección `agentes:` de `.sdd/sdd.config.yaml` (con `activo`, `modelo`, `descripcion`) **no tiene lector en el código del repositorio**: `fragua config validate` y `fragua doctor` solo comprueban que la clave exista, y el nivel con el que se ejecuta cada agente sale de la cabecera `nivel:` de su archivo (`core/agent-registry.js`). Detalle y matices en [configuration.md](configuration.md#agentes). El preset `lean`, que es el bloque `agentes:` por defecto del archivo de ejemplo, deja activos seis agentes (`arquitecto`, `disenador-api`, `asesor-datos`, `desarrollador-backend`, `desarrollador-frontend`, `tester`), todos en `medio`; si ese bloque gobierna de verdad la ejecución es **no verificado**.

Para cambiar el nivel de un agente de forma comprobable, edita la cabecera `nivel:` de `agents/<nombre>.md` (en el repositorio o la copia del paquete). Qué modelo concreto es cada nivel (`alto`, `medio`, `economico`) se configura en la sección `modelos` de `sdd.config.yaml`.

Dentro del ciclo verificado, además, cada rol (planificador, QA, implementador) tiene un perfil de herramientas y rutas que el proyecto solo puede apretar: ver la sección `perfiles` en [configuration.md](configuration.md) y [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

## Crear un agente propio

`/sdd.crear-agente` es un asistente que, según su descripción, genera `agents/{nombre}.md` con la cabecera neutral, actualiza el enrutador de agentes y manda regenerar las variantes; se usa dentro del repositorio de Fragua. Formato de un agente: [extending-forge.md](extending-forge.md).
