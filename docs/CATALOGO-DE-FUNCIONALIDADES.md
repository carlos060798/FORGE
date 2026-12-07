# Catálogo de funcionalidades

> Tipo: Referencia
> Última revisión: 2026-12-03, sobre el commit `c43bb6d` y los cambios de documentación posteriores; filas del guardián y del contenedor corregidas el 2026-12-06
> Qué hace Fragua, con qué archivo y en qué estado. Las órdenes están en [referencia-cli.md](referencia-cli.md); qué se garantiza y con qué prueba, en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md); cifras de pruebas y plataformas, en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

> **Estado (2026-12-06): vigente, con una salvedad.** «Hecho» no significa «probado en uso real»: Fragua es una beta experimental, las herramientas objetivo son Claude Code y Codex CLI y ninguna se ha probado de extremo a extremo con un modelo ([SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md)). Si difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda ese.

**Estados:** **Hecho** = código con pruebas automáticas (no implica probado con un modelo real ni en todas las plataformas). **Parcial** = código con límites declarados. **Instrucción** = texto que el modelo lee; ningún código lo impone. **Solo especificación** = no hay código.

## Qué contiene el paquete

| Pieza | Cantidad | Dónde |
|---|---|---|
| Agentes | 14 | `agents/` |
| Comandos | 38 | `commands/` (cada uno con su skill generada en `skills-generadas/`) |
| Skills | 30 | `skills/` |
| Herramientas de código con perfil propio | 11 | `core/enrutador/perfiles.js` (además, una carpeta común y un destino genérico) |
| Dependencias de ejecución | 1 | `acorn` (obligatoria). `@anthropic-ai/sdk` es opcional desde el 2026-12-04 y solo se carga al usar el proveedor `anthropic` |

Las cinco filas anteriores las cuenta una prueba contra el disco. El tamaño del código no se cuenta aquí: cambia con cada entrega y no es una medida de calidad.

## A. Ciclo verificado

| Funcionalidad | Qué significa para ti | Implementación | Estado |
|---|---|---|---|
| Aprobación humana firmada | Se avanza de la especificación al plan con un registro de quién aprobó qué versión | `cli/comandos/aprobar.js`, `core/aprobaciones-identidad.js`, `core/state-machine.js` | Parcial: se puede forzar el avance, y la firma vale solo en el equipo de quien la hizo |
| Rojo obligatorio | Se comprueba que las pruebas fallan antes de que exista el código | `core/ciclo/nodos.js`, `core/ciclo/pruebas-confiables.js` | Hecho |
| Quien implementa no toca las pruebas | El implementador no puede crearlas ni cambiarlas | `core/ciclo/protocolo-archivos.js` | Hecho |
| Ejecución en contenedor sin red | Con `pruebas_en: docker`, las pruebas del código generado corren en un contenedor sin red, no en tu equipo | `core/sandbox/politica.js`, `core/sandbox/sandbox-runner.js`, `core/sandbox/preparar-imagen.js` | Hecho; Docker real medido solo en Windows 11 |
| Pruebas en tu equipo y aislamiento del sistema operativo | Con `pruebas_en: equipo` las pruebas corren en tu equipo, sin aislamiento; `aislado-so` es una tercera vía sin Docker | `core/sandbox/runner-local.js`, `core/sandbox/runner-aislado-so.js` | Parcial: lo primero, con pruebas automáticas en Windows; `aislado-so` está escrito para Linux y macOS y nunca se ejecutó allí |
| Veredicto determinista | El siguiente paso lo deciden códigos de salida y estado | `core/ciclo/router.js`, `core/ciclo/grafo.js` | Hecho |
| Éxito sospechoso y falta de progreso | Un verde sin pruebas ejecutadas, o tres fallos idénticos, pausan | `core/ciclo/sospecha.js`, `core/ciclo/router.js` | Hecho |
| Tope de gasto y degradación | La sesión se detiene en el tope y antes baja de nivel | `core/ciclo/presupuesto.js`, `core/libro-costos.js`, `core/llm-providers/niveles.js` | Hecho; el gasto no se ha contrastado con una factura |
| Pausa y decisión humana | `continuar`, `aceptar` o `abortar` sin gastar hasta decidir | `core/engine-cli.js`, `core/ciclo/grafo.js` | Hecho |
| Reanudar sin pagar dos veces | Las respuestas recibidas se reutilizan | `core/ciclo/diario.js`, `core/ciclo/checkpoint-archivos.js` | Hecho, con casos límite declarados |
| Estado sellado | Un repositorio ajeno no puede traer una tarea «ya verificada» | `core/ciclo/sello.js`, `core/estado-usuario.js` | Hecho |
| Medición por mutación y refuerzo | Mide si las pruebas detectan cambios deliberados | `core/ciclo/mutacion.js`, `core/ciclo/pruebas-confiables.js` | Parcial: análisis sintáctico en JavaScript; patrones de texto en TypeScript, Python y Go |
| Lo que no debe cambiar | Las pruebas declaradas en `no_cambiar` se comprueban antes y después | `core/ciclo/regresion.js` | Hecho |
| Perfiles por rol | El proyecto solo puede recortar lo que cada rol puede hacer | `core/ciclo/perfiles.js` | Parcial: faltan tareas de su especificación |
| Implementador por turnos | Lee, busca y edita paso a paso, con cualquier proveedor que admita herramientas | `core/ciclo/turnos.js`, `core/ciclo/herramientas-coder.js` | Parcial: apagado por defecto; con modelo real solo se probó un proveedor |
| Puertas de calidad | Tipos, linter, seguridad o cobertura tras las pruebas | `core/puertas/` | Hecho; sin probar con modelo real |
| Modos de riesgo y persona | Niveles que solo suben; bajar exige aprobación | `core/modos/` | Parcial: el selector guiado está a medias |

## B. Seguridad y contención

| Funcionalidad | Qué significa para ti | Implementación | Estado |
|---|---|---|---|
| Guardián antes de cada herramienta | Frena órdenes destructivas, lectura de secretos y cambios a su propia configuración | `guardian/pre-tool-guard.js`, `core/evidencia/guardian-reglas.js` | Parcial: es una red de seguridad, no un límite; ver [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) |
| Agentes de solo lectura | El guardián bloquea a siete roles la edición y las escrituras por terminal (la terminal con lista blanca de órdenes de lectura y de prueba) | `core/evidencia/guardian-reglas.js` | Parcial: solo cuando la herramienta dice qué agente actúa |
| Configuración de calidad protegida | Un agente no afloja tipos, linter ni cobertura | `core/evidencia/protegidos.js` | Hecho |
| Patrones prohibidos de decisiones aceptadas | Lo que una decisión aceptada prohíbe se bloquea al escribir | `guardian/pre-tool-guard.js`, `core/ciclo/adr-prohibidos.js` | Hecho |
| Secretos y destinos de red en la salida del modelo | Se rechazan o se tapan por su formato | `core/ciclo/control-salida.js`, `core/ciclo/redactar.js`, `core/ciclo/politica-destinos.js` | Parcial: no detecta secretos partidos o codificados |
| Contenido ajeno delimitado como dato | El contenido del proyecto no se presenta como instrucción | `core/ciclo/dato-no-confiable.js` | Hecho; sin probar con modelo real |
| La clave nunca sale del archivo del proyecto | Un repositorio no puede enviar tu clave a otro servidor | `core/llm-providers/index.js` | Hecho |
| Guardián en otras herramientas | Se registra sin pedirlo en Codex, Antigravity y opencode; con `--con-hooks`, en Gemini CLI, Copilot, Cursor y Windsurf | `core/instalacion/hooks-anfitrion.js` | Parcial: sin ver bloquear dentro de una sesión de ninguna herramienta; varias dejan pasar si el guardián falla. Kiro, Zed y Goose no tienen adaptador |

## C. Memoria, contexto y gasto en la conversación

| Funcionalidad | Qué significa para ti | Implementación | Estado |
|---|---|---|---|
| Memoria por agente | Anota lo que escriben algunos agentes; cuáles, en [agents.md](agents.md) | `guardian/agent-memory.js` | Parcial: solo donde está registrado el hook posterior |
| Decisiones compartidas | Los comentarios `ADR:` del código se indexan para todos | `guardian/agent-memory.js`, `core/decisions/decision-store.js` | Hecho |
| Consulta de la memoria | Buscar sin cargarla entera | `guardian/query-memory.js` | Hecho |
| Avisos de gasto de la conversación | Avisa y frena modelos caros al pasar un umbral; recorta resultados grandes | `guardian/context-manager.js` | Parcial: estima por tamaño, no mide la factura |
| Recuperación de contexto | El ciclo busca el código relevante | `core/recuperacion/indice-vectorial.js`, `core/recuperacion/embeddings.js` | Hecho: el índice por defecto es léxico, no semántico |
| Índice de símbolos | Consultar JavaScript y TypeScript sin leer archivos enteros | `guardian/ast-indexer.js`, `guardian/ast-query.js` | Hecho |
| Índice híbrido (léxico y por vectores) | Hoy, nada: no lo usa ninguna orden | `utils/hybrid-indexer.js` | Simulado, sin consumidor: los vectores salen de un hash del texto, no de un modelo, y ningún otro módulo lo importa (leído el 2026-12-06 sobre `e11b5509`) |
| Elección de nivel por fase | Qué modelo conviene en cada etapa | `skills/effort-router`, `skills/token-budget`, `skills/resource-selector` | Instrucción |

## D. Metodología en la conversación

| Funcionalidad | Qué significa para ti | Implementación | Estado |
|---|---|---|---|
| Pipeline de la idea a «hecho» | Etapas con artefactos reanudables | `commands/`, `core/state-machine.js` | Hecho en el código las transiciones; los artefactos los redacta el modelo |
| Agentes especializados | 14 roles | `agents/` | Instrucción (el ciclo usa tres) |
| Descubrir e interpretar una idea | Preguntas y requisito estructurado | `skills/descubrir-idea`, `skills/interpretar-idea`, `core/schemas/ir.schema.json` | Instrucción, con esquema |
| Diseño, análisis cruzado, lista de comprobación y verificación contra la especificación | Un agente revisa y propone | `commands/`, `skills/verificador-implementacion`, `skills/critica-diseno` | Instrucción |
| Lenguaje para quien no programa | Explicaciones sin jerga | `skills/modo-guiado`, `skills/explicame`, `skills/share-progress` | Instrucción |
| Despliegue, vigilancia posterior, versiones y cumplimiento | Guías de operación; no garantizan nada | `commands/sdd.desplegar.md`, `commands/sdd.canary.md`, `commands/sdd.release.md`, `commands/sdd.compliance.md` | Instrucción |

## E. Interfaces y operación

| Funcionalidad | Qué significa para ti | Implementación | Estado |
|---|---|---|---|
| Veredicto sin modelo | Las pruebas de tu proyecto, aisladas, sin gasto | `core/verificar/` | Hecho |
| Cadena de evidencia | Historial firmado de veredictos | `core/evidencia/cadena.js` | Hecho; la clave es local |
| Comprobación de sitios estáticos | Lee una página sin ejecutarla y separa lo que falta mirar | `core/sitio/comprobar.js`, `cli/comandos/comprobar-sitio.js` | Hecho; sin probar con personas |
| Demostración del camino completo | Sin clave ni gasto | `scripts/demostracion.mjs` | Hecho; no usa ningún modelo |
| Servidor de herramientas (MCP) | Otro agente usa las pruebas aisladas; por red solo el perfil de verificación | `core/mcp/` | Hecho; sin OAuth ni cifrado propio ([DESPLIEGUE.md](DESPLIEGUE.md)) |
| API HTTP local | Lanzar y decidir tareas desde un programa | `core/api/servidor.js` | Hecho; sin clientes externos |
| Panel de observación | Ver `.sdd/` en el navegador | `ui/server.js` | Hecho |
| GitHub, GitLab y Jira | Leer, comentar y proponer con aprobación | `core/integraciones/` | Parcial: solo contra servidores simulados |
| Diagnóstico e instalación | Dice qué falta; instala para varias herramientas | `cli/comandos/doctor.js`, `core/instalacion/` | Parcial: ninguna herramienta probada de extremo a extremo con un modelo |
| Importar y exportar | Spec Kit y OpenSpec | `cli/export.js`, `cli/import.js`, `core/adapters/` | Hecho |
| Formatos públicos versionados | Esquemas de estado, eventos y resultados | `docs/contrato/`, `core/contrato/validar.js` | Hecho |
| Mantenimiento por señales | Fallos repetidos en el registro de eventos | `core/mantenimiento.js` | Hecho |
| Informe de entrega en lenguaje llano | Resultado, lo comprobado, lo no comprobado y nivel de garantía de la última verificación registrada | `core/evidencia/entrega.js` | Parcial: solo en español; sin probar con lectores no técnicos |

## F. Solo especificación

Equipos y ciclo en integración continua; componentes de revisión con IA, seguridad y guardián de git; contrato de componente; conexión segura con GitHub; descriptor de lenguaje; informe de entrega en inglés; gobierno de la delegación; revisión publicada; sitio de documentación generado. Sus carpetas están en `.sdd/especificaciones/` y su estado en [el índice](https://github.com/carlos060798/FORGE/blob/main/.sdd/INDICE.md).
