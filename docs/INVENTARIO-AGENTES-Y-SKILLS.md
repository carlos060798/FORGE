# Inventario de agentes, skills y comandos

> Tipo: Referencia
> Última revisión: 2026-12-02 (tablas regeneradas y hallazgos recalculados); 2026-12-04, filas y cifras de la skill y la orden retiradas; 2026-12-09, tablas y cifras regeneradas con 18 agentes y 42 skills; 2026-12-30, tablas regeneradas y hallazgos H7, H8 y H10 recalculados contra la 5.0.0-beta.4
>
> **Estado (2026-12-06): vigente como inventario de cabeceras.** Describe lo que declaran los archivos de `agents/`, `skills/` y `commands/`, no lo que hace cada herramienta con ellos: qué recibe cada una y qué se observó, en [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md). Las cifras de componentes coinciden con [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md); si difieren, manda ese.
>
> **Generado con:** `node scripts/inventario-agentes.mjs` (las tablas de la sección 4 son su salida; los hallazgos de la sección 2 se recalculan a mano)
> Lee solo las cabeceras de `agents/`, `skills/` y `commands/`. Las tablas de la sección 4 salen del script; los hallazgos, de ejecutarlo y de leer las cabeceras. Los análisis internos que lo acompañan (no se publican) están en `docs/investigacion/` y en `docs/ADECUACION-DEL-CATALOGO.md`.

## 1. Resumen

| Concepto | Cantidad | Para qué sirve |
|---|---|---|
| Agentes (`agents/*.md`) | 18 | Roles con instrucciones, modelo y herramientas; los invocan el flujo SDD y el ciclo verificado |
| Skills (`skills/*/SKILL.md`) | 42 | Capacidades que se cargan por demanda (formato abierto Agent Skills) |
| Comandos (`commands/*.md`) | 38 | Órdenes `sdd.*` del flujo; hay una skill generada por cada uno en `skills-generadas/` |

El ciclo verificado (`core/ciclo/`) **reutiliza tres de los 18 agentes**: `arquitecto` hace de planificador (`core/ciclo/nodos.js`, nodo con `agente: 'arquitecto'`), `tester` escribe las pruebas (`nodos.js` y `pruebas-confiables.js`, `agente: 'tester'`) y el implementador es el agente que declare la tarea (`nodos.js`: `estado.tarea.agente`; p. ej. `desarrollador-backend`). Su cabecera y su texto son, por tanto, parte de lo que el ciclo comprueba, no solo documentación.

## 2. Hallazgos de las cabeceras

Recalculados el 2026-12-02 con el script (`--json`) y leyendo las cabeceras. Los de revisiones anteriores que ya no se cumplen figuran como resueltos.

| # | Hallazgo | Estado | Dónde |
|---|---|---|---|
| H1 | Skills sin `name` en la cabecera | Resuelto: las 42 lo tienen | — |
| H2 | Skills sin `description` | Resuelto: las 42 la tienen | — |
| H3 | Dos skills con el mismo propósito | Sigue. `deploy-vercel` es ahora un alias de 13 líneas que apunta a `vercel-deploy` | `deploy-vercel`, `vercel-deploy` |
| H4 | `model` en las skills | Resuelto: ninguna lo declara (se retiró el 2026-12-01); 26 de 42 declaran un nivel neutral en `metadata.fragua-nivel` | `skills/*/SKILL.md` |
| H5 | Skills sin `allowed-tools` | Resuelto: las 42 lo declaran | — |
| H6 | Agentes de solo lectura con terminal | Sigue: declaran `leer, buscar, terminal`. Un revisor que puede ejecutar órdenes puede alterar lo que revisa | `arquitecto`, `asesor-datos`, `critico`, `investigador`, `revisor`, `seguridad`, `disenador-api` |
| H7 | Comandos largos | 14 de 38 superan 250 líneas (cada invocación los carga en contexto) | `sdd.planificar` (510), `sdd.compliance` (418), `sdd.constitucion` (408), `sdd.especificar` (402), `sdd.tareas` (359), `sdd.verificar` (329), `sdd.descubrir` (288), `sdd.configurar` (286), `sdd.estado` (271), `forge` (266), `sdd.analizar` (262), `sdd.diseñar` (260), `sdd.release` (258), `sdd.ayuda` (251) |
| H8 | Skills largas | Resuelto: ninguna supera 250 líneas (la mayor, `interpretar-idea`, 193) | `skills/*/SKILL.md` |
| H9 | Ningún agente declara la herramienta de edición parcial | Sigue: `herramientas` es `leer`, `escribir`, `buscar`, `terminal`; todos escriben el archivo entero | `agents/*.md` |
| H10 | Herramientas de los comandos | 11 combinaciones distintas de `allowed-tools`, entre ellas `Agent` (2), `Task` (4), `TodoWrite` (1) y `WebFetch` (1) | `commands/*.md` |

## 3. Qué usa cada parte del producto

| Parte | Roles que carga | Observación |
|---|---|---|
| Ciclo verificado (`fragua run`) | `arquitecto` (planifica), `tester` (pruebas), el agente de la tarea (implementa) | Cargados con `registry.get` (`core/ciclo/index.js`); el nivel de modelo sale de la cabecera `nivel` y de `motor.nivel_maximo` |
| Modo clásico (`--motor clasico`) | Ninguno: retirado en Fragua 2.0 | Pedirlo sale con un error que lo explica (ADR-92) |
| Flujo SDD en Claude Code | Comandos `sdd.*` y los agentes que invocan | Cada invocación carga su comando en contexto (los más largos, en H7); cuánto consume no se ha medido |
| `fragua verificar` | Ninguno | No llama a modelos |

**Consecuencia:** tres agentes (`arquitecto`, `tester` y el implementador de cada tarea) forman parte del ciclo verificado, así que un cambio en sus textos o en su lista de herramientas cambia el comportamiento que fijan las pruebas del ciclo y exige pruebas nuevas. Los otros quince solo intervienen en el flujo SDD. Desde ADR-74 (en propuesta), `revisor` y `seguridad` pueden además participar en el ciclo como revisión del cambio de cada tarea, pero solo si el proyecto pone `revision.modo` en `informar` o `exigir`: de serie está en `no` (apagada) y la revisión de calidad del ciclo es entonces la mutación y la aprobación humana. Esa revisión no se ha probado con un modelo real.

## 4. Tablas generadas

### Agentes (18)

| Agente | Modelo | Herramientas | Meta | Líneas | Descripción |
|---|---|---|---|---|---|
| architecture-designer | medio | leer, escribir | sí | 183 | Agente de arquitectura técnica. Lee IR + ProductDesign y recomienda el stack más simple v… |
| arquitecto | alto | leer, buscar, terminal | sí | 28 | Arquitecto de software senior. Toma decisiones técnicas de alto nivel, diseña estructuras… |
| asesor-datos | alto | leer, buscar, terminal | sí | 177 | Especialista en bases de datos y almacenamiento. Diseña esquemas, queries, índices, migra… |
| critico-visual | medio | leer, escribir | sí | 34 | Ojo externo de diseño. Revisa direcciones, bocetos y textos contra el brief y contra lo g… |
| critico | alto | leer, buscar, terminal | sí | 189 | Abogado del diablo del equipo. Identifica riesgos, asunciones implícitas y puntos ciegos … |
| desarrollador-backend | medio | leer, escribir, buscar, terminal | sí | 29 | Implementador senior de lógica de servidor. Escribe código de producción agnóstico al sta… |
| desarrollador-frontend | medio | leer, escribir, buscar, terminal | sí | 34 | Implementador senior de interfaces de usuario. Componentes, estado del cliente, accesibil… |
| director-de-arte | medio | leer, escribir | sí | 35 | Crea tres direcciones visuales de la pantalla principal, cada una con concepto, jerarquía… |
| disenador-api | medio | leer, buscar, terminal | sí | 114 | Especialista en diseño de contratos de API. Crea OpenAPI, GraphQL, gRPC o eventos según e… |
| disenador-de-producto | medio | leer, escribir | sí | 34 | Escribe los flujos con sus finales (éxito, error, vacío, cancelación) y los bocetos de ca… |
| documentador | medio | leer, escribir, buscar, terminal | sí | 173 | Generador de documentación técnica útil. Solo documenta lo no obvio. Desactivado por defe… |
| investigador | medio | leer, buscar, terminal | sí | 161 | Agente de investigación y recopilación de contexto. Analiza el proyecto existente, depend… |
| operaciones | medio | leer, escribir, buscar, terminal | sí | 101 | Especialista en CI/CD, infraestructura y despliegues. Configuración, secrets, observabili… |
| product-designer | alto | leer, escribir | no | 13 | Alias de disenador-de-producto (se retira en la próxima versión mayor). Si te llaman con … |
| redactor-de-interfaz | medio | leer, escribir | sí | 28 | Escribe todos los textos de la interfaz (botones, títulos, vacíos, errores, confirmacione… |
| revisor | alto | leer, buscar, terminal | sí | 186 | Revisor de código senior. Verifica calidad, cumplimiento de spec/constitución, patrones d… |
| seguridad | alto | leer, buscar, terminal | sí | 220 | Especialista en seguridad de aplicaciones. Audita vulnerabilidades reales (no teóricas) e… |
| tester | medio | leer, escribir, buscar, terminal | sí | 37 | Ingeniero de calidad. Genera tests útiles (que atrapan bugs reales) en cualquier framewor… |

### Skills (42)

| Skill | Modelo | Herramientas | Recursos | Líneas | Descripción |
|---|---|---|---|---|---|
| adr-indexer | — | Read, Write, Bash | 0 | 176 | Indexa las decisiones arquitectónicas (ADR) escritas como comentarios en el código en .sd… |
| cache-audit | — | Read, Bash | 1 | 122 | Audita las instrucciones de tus agentes para encontrar bloques estables que se pueden cac… |
| constitucion-constraint | — | Read, Bash | 0 | 76 | Verifica que cualquier artefacto generado (spec, plan, código) cumple los principios de l… |
| critica-con-ojo-externo | — | Read, Write | 0 | 40 | Revisa direcciones, bocetos y textos contra el brief y contra lo genérico, como alguien q… |
| critica-diseno | — | Read, Write | 0 | 9 | Alias de critica-con-ojo-externo, que la sustituye (este nombre se retira en la próxima v… |
| decompose-to-ui-kit | — | Read, Write | 0 | 141 | Descompone una imagen o una descripción de interfaz en componentes reutilizables del sist… |
| deploy-vercel | — | Read | 0 | 9 | Alias retirado de vercel-deploy, que se conserva una versión. Úsala solo cuando una instr… |
| descubrir-idea | — | Write | 0 | 129 | Hace un formulario de descubrimiento de 5 preguntas para entender la idea de la persona a… |
| design-md | — | Read, Write | 0 | 35 | Escribe y mantiene DESIGN.md, la fuente de verdad visual del proyecto: frontmatter con to… |
| deteccion-stack | — | Read, Bash | 0 | 173 | Detecta el stack del proyecto (lenguaje, framework, base de datos, pruebas, build) leyend… |
| diagramas | — | Read, Write | 0 | 79 | Dibuja diagramas como texto Mermaid dentro de Markdown (flujo de usuario con sus finales,… |
| direccion-de-arte | — | Read, Write | 1 | 55 | Crea tres direcciones visuales de la pantalla principal que difieren en lo que manda en l… |
| effort-router | — | Read | 1 | 108 | Recomienda, para la fase SDD actual, cuánto razonamiento y qué nivel de modelo (alto, med… |
| eleccion-tecnologia | — | Read, Bash | 0 | 88 | Única tabla de Fragua para elegir lenguaje y datos: en la ruta guiada, hasta cinco pregun… |
| elegir-direccion | — | Read, Write | 0 | 12 | Alias de direccion-de-arte, que la sustituye (este nombre se retira en la próxima versión… |
| enrutador-agentes | — | Read, Bash | 0 | 83 | Decide qué agente especializado activar para cada tarea según su tipo, la fase y la confi… |
| entrevista-de-diseno | — | Read, Write | 1 | 45 | Entrevista de diseñador para personas no técnicas: una pregunta por mensaje, con ejemplos… |
| explicame | — | Read | 0 | 116 | Lee el estado del proyecto y explica en lenguaje no técnico qué hizo Fragua, por qué y qu… |
| gestion-estado | — | Read, Write, Bash | 0 | 118 | Gestiona el estado persistente del flujo SDD entre sesiones: lee y escribe estado.json y … |
| github-connect | — | Bash, Read, Edit, Grep | 3 | 59 | Conecta el proyecto a GitHub: vista previa, creación del repositorio (privado salvo que s… |
| indexador | — | Read, Write, Bash | 1 | 156 | Detecta los lenguajes del proyecto y genera mapas estáticos (estructura, símbolos, depend… |
| indexar-proyecto | — | Bash, Read | 0 | 86 | Genera un índice AST de los archivos JS y TS para navegar la estructura del código sin le… |
| interfaz-base | — | Read | 1 | 37 | Estándar mínimo comprobable de UI/UX para cualquier pantalla: accesibilidad WCAG 2.2 nive… |
| interpretar-idea | — | Read, Write | 1 | 187 | Convierte una idea en texto libre en un IR (requisito interpretado) JSON validado, en dos… |
| marca-desde-cero | — | Read, Write | 1 | 34 | Crea o adapta la marca de un proyecto: paleta con contraste calculado (nunca de memoria),… |
| mejorar-prompt | — | Read, Bash | 1 | 138 | Transforma un prompt vago en uno profesional con los 7 patrones de prompting para agentes… |
| memory-compactor | — | Read, Write, Bash | 0 | 35 | Comprime los archivos de memoria de agentes cuando superan el tamaño configurado, dejando… |
| microtexto | — | Read, Write | 0 | 41 | Escribe todos los textos de la interfaz (botones, títulos, vacíos, errores, confirmacione… |
| modo-guiado | — | Read | 0 | 134 | Conduce el flujo de Fragua para personas que no programan (perfil guiado): cómo hablar si… |
| mutation-detector | — | Read, Bash | 0 | 129 | Detecta qué archivos del proyecto cambiaron para el seguimiento de calidad y alimenta el … |
| observabilidad-consumo | — | Read, Bash | 0 | 162 | Lee .sdd/observabilidad/consumo.jsonl y genera un reporte de actividad de agentes: invoca… |
| orquestacion-ptc | — | Read, Task | 1 | 93 | Patrón de llamada programática a herramientas para despachar subagentes en paralelo y agr… |
| presentar-diseno | — | Read, Write | 0 | 35 | Enseña el diseño a la persona antes de construir: monta .sdd/diseno/index.html con 6 secc… |
| referencias-visuales | — | Read, Write | 0 | 37 | Convierte pantallazos o enlaces que gustan (o disgustan) en una ficha de medidas de estil… |
| resource-selector | — | Read, Bash | 0 | 179 | Decide qué agentes y skills hacen falta para la spec activa según su complejidad, el tipo… |
| share-progress | — | Read, Bash | 0 | 149 | Genera un resumen compartible en Markdown del estado del pipeline de Fragua, con estadíst… |
| token-budget | — | Read | 0 | 175 | Estima el presupuesto de tokens por fase restante a partir del estado del proyecto (fase,… |
| validacion-spec | — | Read, Bash | 0 | 50 | Valida en silencio que la spec activa cumple el mínimo de calidad antes de pasar a la sig… |
| vercel-deploy | — | Read | 3 | 103 | Despliega y revierte un proyecto con confirmación explícita, según el contrato de desplie… |
| verificador-implementacion | — | Read, Bash | 1 | 73 | Verifica que el código implementado cumple los criterios de aceptación de la spec: lee có… |
| web-moderna | — | Read | 1 | 23 | Guía propia y breve de la plataforma web actual para construir pantallas sin dependencias… |
| wireframe-mvp | — | Read, Write, Bash | 0 | 28 | Dibuja un boceto en grises de cada pantalla del MVP, a dos anchos (360 y 1280 px), con el… |

### Comandos (38)

| Comando | Herramientas | Handoffs | Líneas | Descripción |
|---|---|---|---|---|
| compact | Read, Bash | 0 | 16 | Retirada; es un alias de /sdd.comprimir. Usa /sdd.comprimir aplicar. |
| forge | Read, Write, Bash | 0 | 263 | Punto de entrada principal de Fragua. Di tu idea en lenguaje natural y Fragua te guía pas… |
| sdd.aclarar | Read, Write, Edit, Bash | 2 | 192 | Identifica y resuelve marcadores [NECESITA_ACLARACION] y ambigüedades en la spec activa. … |
| sdd.adr | Read, Write, Bash | 0 | 193 | Indexar, listar y gestionar decisiones arquitectónicas (ADRs) |
| sdd.analizar | Read, Write, Bash | 2 | 253 | Verifica consistencia y cobertura cruzada entre constitución, spec, plan y tareas. Detect… |
| sdd.ayuda | Read | 0 | 248 | Guía completa del plugin Fragua con todos los comandos, flujos, agentes y referencias de … |
| sdd.canary | Read | 1 | 59 | Instrucciones al modelo para consultar unas pocas veces la dirección de salud de un servi… |
| sdd.checklist | Read, Write, Bash | 2 | 166 | Aplica un checklist de calidad formal a la spec activa — verifica completitud, claridad, … |
| sdd.compliance | Read, Bash | 0 | 415 | Instrucciones al modelo para redactar un diagnóstico orientativo frente a GDPR, SOC2, ISO… |
| sdd.comprimir | Read, Write, Edit, Bash | 0 | 162 | Comprime archivos para ahorrar input tokens usando reglas caveman-like adaptadas al españ… |
| sdd.configurar | Read, Write, Edit, Bash | 0 | 283 | Ajusta la configuración de Fragua — activar/desactivar agentes, cambiar el modelo asignad… |
| sdd.constitucion | Read, Write, Edit, Bash | 2 | 398 | Crea o actualiza la constitución del proyecto — el documento fundacional con los principi… |
| sdd.construir | Read, Write, Bash, Agent | 0 | 224 | Pipeline completo de Fragua. Si no hay IR, interpreta primero. Si no hay diseño, diseña. … |
| sdd.crear-agente | Read, Write, Edit, Bash | 0 | 145 | Wizard interactivo para crear un nuevo agente de Fragua. Genera agents/{nombre}.md en el … |
| sdd.crear-app | Read, Write, Edit, Bash, Task | 2 | 132 | Convierte una descripción en lenguaje natural en una app web o CLI mínima con stack detec… |
| sdd.crear-mcp | Read, Write, Edit, Bash, Task | 1 | 198 | Convierte una descripción en lenguaje natural en un servidor MCP funcional, empaquetado c… |
| sdd.defect-report | Read, Bash | 0 | 131 | Generar reporte de calidad con escape rate y mutaciones |
| sdd.descubrir | Read, Write, Bash | 2 | 278 | Extrae contexto mínimo cuando el usuario describe algo vagamente. Hace preguntas concreta… |
| sdd.desplegar | Read, Write, Edit | 1 | 152 | Instrucciones al modelo para publicar el producto: pasar las pruebas y la verificación co… |
| sdd.diseñar | Read, Write, Bash, Agent | 0 | 257 | Fase de diseño de Fragua. Orquesta el departamento de diseño (entrevista → flujos → direc… |
| sdd.especificar | Read, Write, Bash | 3 | 389 | Convierte una intención del usuario en una especificación estructurada con criterios de a… |
| sdd.estado | Read, Bash | 0 | 268 | Dashboard del estado actual del flujo SDD — qué fase, qué spec activa, progreso de tareas… |
| sdd.exportar | Read, Write, Bash | 0 | 191 | Exporta un paquete portable del proyecto. Según estado.json, genera {nombre}-forge-bundle… |
| sdd.glosario | Read, Write, Edit, Bash | 0 | 105 | Gestiona el glosario del dominio. Añade, edita o consulta términos del dominio del proyec… |
| sdd.implementar | Read, Bash, TodoWrite | 2 | 151 | Ejecuta las tareas con el motor de Fragua (`fragua run`): cada tarea se corrige hasta que… |
| sdd.importar | Read, Write, Bash, WebFetch | 0 | 88 | Importa una especificación externa (Markdown, issue de GitHub/GitLab, doc compartido) y l… |
| sdd.interpretar | Read, Write, Bash | 0 | 242 | Punto de entrada de Fragua. Convierte una idea en texto libre a un IR JSON validado. Orqu… |
| sdd.mapear | Read, Write, Bash | 0 | 116 | Indexa la estructura del proyecto, símbolos públicos y dependencias. Genera mapas estátic… |
| sdd | Read, Write, Bash | 0 | 215 | Hub central de Fragua. Lee el estado del proyecto y guía al usuario al siguiente paso. Ac… |
| sdd.modo | Read, Edit, Bash | 0 | 85 | Retirada, por compatibilidad. Cambia o muestra el modo de trabajo de la sesión (normal/ra… |
| sdd.optimizar | Read, Bash | 0 | 16 | Alias de /sdd.comprimir — ciclo de ahorro de tokens (fan-out, modelo por fase, compresión… |
| sdd.planificar | Read, Write, Edit, Bash, Task | 3 | 499 | Genera el plan técnico de implementación desde la spec — arquitectura, contratos de API, … |
| sdd.qa | Read, Write, Edit, Bash | 1 | 105 | Prueba el producto en un navegador real generando casos E2E a partir de los Criterios de … |
| sdd.release | Read, Write, Edit | 1 | 250 | Instrucciones al modelo para proponer la versión siguiente (major, minor o patch) a parti… |
| sdd.retro | Read, Write, Edit, Bash | 2 | 148 | Retrospectiva ligera tras completar una feature o despliegue. Captura qué funcionó, qué c… |
| sdd.snapshot | Read, Write, Bash | 0 | 119 | Actualiza el SNAPSHOT.md del producto con las funcionalidades activas. Se ejecuta después… |
| sdd.tareas | Read, Write, Edit, Bash | 2 | 351 | Desglosa el plan en tareas atómicas, ordenadas por dependencias, con criterios de verific… |
| sdd.verificar | Read, Write, Bash, Task, Grep, Glob | 0 | 326 | Verifica que el código implementado cumple TODOS los criterios de aceptación de la spec o… |
