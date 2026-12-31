# Hoja de ruta

> **Estado (2026-12-06): parcialmente histórico.** El alcance de la beta está al día a 2026-12-05; el resto de la página describe el estado del 2026-11-26. El 2026-12-30 se revisaron solo la fase 3, el aislamiento opcional y la versión. Si algo difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda esa página.

Versión del árbol: `5.0.0-beta.4`, beta pública experimental, con un solo mantenedor ([GOVERNANCE.md](../GOVERNANCE.md)). El plan en lenguaje llano, con lo probado y lo que no, está en [PLAN-DE-MEJORAS.md](PLAN-DE-MEJORAS.md).

Esta hoja de ruta es una lista de intenciones ordenadas, **no una promesa de fechas**: no hay plazos comprometidos. Las cifras y los límites detallados están en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md); si algo aquí contradice esa página, manda ella. Las fuentes de cada estado son las especificaciones de `.sdd/especificaciones/` ([.sdd/INDICE.md](https://github.com/carlos060798/FORGE/blob/main/.sdd/INDICE.md)) y [RELEASE-CHECKLIST.md](https://github.com/carlos060798/FORGE/blob/main/RELEASE-CHECKLIST.md).

Estados usados:

- **Hecho**: está en `main` y tiene pruebas o evidencia citada.
- **En curso**: parte hecha, parte pendiente.
- **Planificado**: especificado o previsto, sin implementar.
- **Necesita decisión del dueño**: no avanza hasta que el dueño decida.

Una especificación en `borrador` o sin aprobar no cuenta como aprobada aunque esté implementada: la aprobación es del dueño.

---

## Hecho (en la 5.0.0-beta.1, según el estado del 2026-11-26)

- **Ciclo verificado** por defecto: planificación, pruebas, implementación y mutación en un contenedor sin red. [ciclo-verificado.md](ciclo-verificado.md).
- **`fragua verificar`**: veredicto aislado de un proyecto, con mutación, `--registrar`, `--criterios` y `--comprobar-evidencia`.
- **Puertas de calidad** declarables en `sdd.config.yaml`. [puertas-de-calidad.md](puertas-de-calidad.md).
- **Perfiles de agente por rol**: el proyecto solo puede apretar, nunca ampliar (faltan las tareas F6 y F7 de su especificación).
- **Estado del ciclo sellado** con una clave local del usuario y aprobaciones con registro firmado.
- **Guardián endurecido** (análisis por argv; en Claude Code falla cerrado ante un evento ilegible, comprobado con eventos simulados y no observado en una sesión real). Es una red de seguridad, no un límite: ver [SECURITY.md](../SECURITY.md).
- **Servidor MCP** con perfil de verificación y **API HTTP local**. [servidor-mcp.md](servidor-mcp.md), [api-http.md](api-http.md).
- **Contrato público** versionado en `docs/contrato/`.
- **Cuarentena de pruebas** (ADR-23) y job `test-windows` en la CI escritos.

---

## Alcance de la beta (decidido por el dueño el 2026-12-04)

- **Beta pública y experimental:** cualquiera puede descargarla, probarla y opinar. No es una versión estable.
- **El camino ligero** (página web sencilla, para quien no programa) es la parte menos rodada: no se ha probado con personas.
- **No hay modelos reales medidos:** ni tasa de éxito, ni tiempo, ni gasto contrastado con una factura. La beta no promete compatibilidad probada con ningún modelo ni con ninguna herramienta de código.
- **Herramientas objetivo:** Claude Code y Codex CLI. El resto de las herramientas son experimentales o no se han probado en una sesión real ([SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md)).
- **Los destinos nuevos están congelados** (decisión D16): no se añaden herramientas de destino mientras dure esta decisión.

---

## Plan «marco mínimo viable para el desarrollador individual»

Cuatro fases, en orden.

### Fase 1 — CI verde en Linux y Windows: **en curso**

Spec `2026-11-09-ci-verde-y-cuarentena` (borrador, sin aprobar).

- Hecho: jobs `test` (Node 20 y 22), `test-windows`, `tipos`, `evidencia`, `aislamiento`, `pruebas-docker` y `cuarentena` (no bloqueante) en `.github/workflows/ci.yml`; acciones fijadas por SHA.
- Hecho en Windows 11, en local, el 2026-11-10 y sobre un commit anterior a la beta: pasadas de la suite sin fallos y una pasada con Docker real. Las cifras de la beta, y que no son tres pasadas seguidas sobre un mismo commit, están en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- Hecho el 2026-12-31 sobre la copia pública de la beta.4: verde en Ubuntu, Windows, macOS (experimental, no bloquea) y con Docker real. Pendiente: lo mismo sobre `main`. Historia: consta una pasada entera en verde el 2026-11-28 sobre `9689619` y el commit publicado siguiente quedó en rojo (el detalle, en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)); la comprobación del 2026-11-09 tenía en rojo `Tests (Node 22)`, `Aislamiento con Docker real` y `Pruebas con Docker real`. Leer los registros de la CI exige la sesión de GitHub del dueño (tarea T8). Tres pasadas con Docker real (hoy una) y el aislamiento en Linux siguen sin medirse.

### Fase 2 — Puerta de entrada corta: **en curso**

Spec `2026-11-09-puerta-de-entrada-solo-dev` y ADR-24 (propuesta).

- Hecho: perfil de instalación `esencial` y preset `lean` por defecto, `doctor` con «Siguiente paso», [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).
- Pendiente: aprobación formal del dueño; medir con personas reales cuánto se tarda (el objetivo es 15 minutos; nunca se ha medido).

### Fase 3 — Beta publicada con dist-tag `beta`: **público decidido (beta pública y experimental); publicar es un paso del dueño**

- La publicada en npm es la 5.0.0-beta.3 (2026-12-28); la 5.0.0-beta.4, la de este repositorio, está preparada y sin publicar. Las siguientes versiones preliminares se publican con la etiqueta `beta` (ver «Qué pasa con `latest`» en la lista de release).
- Los criterios de salida B1 a B5 están en [RELEASE-CHECKLIST.md](https://github.com/carlos060798/FORGE/blob/main/RELEASE-CHECKLIST.md): la CI verde (Fase 1) es B1; B2 no está cumplido sobre la beta (el detalle de cada pasada, en esa lista); B3 (conjunto de tareas reales con su tasa de éxito, con umbral fijado por el dueño) y B4 (gasto calculado frente al facturado) no existen y la beta pública sale con esa brecha declarada; B5 (cuarta revisión independiente) está pendiente.
- Decisiones y pasos del dueño: publicar y anunciar, comprobar marca y dominio de «Fragua», rotar claves expuestas en conversaciones, aprobar las specs.

### Fase 4 — Uso real: **planificado**

- Hecho: una [plantilla de registro de uso real](uso-real/PLANTILLA.md).
- Pendiente: usar Fragua en proyectos reales, anotar tiempo, gasto y fallos con datos, y publicar los resultados sean cuales sean.

---

## Agnosticismo del anfitrión: **en curso, sin destinos nuevos**

Desde el 2026-12-03 la lista de herramientas de destino está congelada (D16): lo que sigue abierto es probar las que ya hay.

Plan en `PLAN-AGNOSTICO.md` (documento interno, no publicado); spec `2026-11-10-metodologia-agnostica` (en implementación; figura «aprobada por delegación» por un agente y espera la ratificación del dueño) y `2026-11-11-guardian-fuera-de-claude-code` (borrador). Estado real en [ANFITRIONES.md](ANFITRIONES.md).

- Hecho (el 2026-11, entonces sin probar en herramientas; lo comprobado después, sin modelo, con Codex y Gemini CLI está en [ANFITRIONES.md](ANFITRIONES.md)): los spikes (F0, leídos de resúmenes de la documentación, no de copias literales); comandos y skills adaptados y agentes como roles `rol-*` y como agentes nativos (F1 y F2); guardián y memoria por hooks con `--con-hooks` en Cursor, Copilot, Gemini, Codex, Windsurf y opencode (F3), con perfil MCP `guardian` y con los archivos de hooks de esas seis herramientas protegidos contra escritura del agente (los rodeos con `cd` o borrando la carpeta, no detectados entonces, se cerraron el 2026-12-02); `doctor` e instalador neutros; skills sin `model:` fuera de Claude Code y validación estricta del estándar de skills; `AGENTS.md` por herramienta con el bloque «Flujo Fragua en esta herramienta»; lista de skills solo de Claude Code que no se instalan fuera (`SKILLS_SOLO_CLAUDE`, hoy vacía); proveedor desconocido que detiene la ejecución (`ErrorProveedorDesconocido`); documentación y matriz impuesto/consultivo (F6). Kiro no tiene adaptador de hook.
- Hecho, **sin probar con la API real**: proveedor **Gemini** por HTTP (ADR-27, propuesta; HU-007), con servidor falso.
- Pendiente: la prueba manual en cada herramienta (F5), con el guion en el `verificacion.md` de la spec; Gemini con clave real; el ciclo con Docker real en Linux. Hasta entonces nada de esto se declara probado.

---

## Visión posterior

Nada de esto empieza antes de cerrar el plan anterior, salvo que el dueño decida otra cosa.

| Línea | Spec | Estado |
|---|---|---|
| **Equipos pequeños y ciclo en CI**: aprobaciones atribuibles a personas, estado compartible por git, ciclo verificado en la integración continua | `2026-11-10-equipos-y-ciclo-en-ci` | Planificado. Solo especificación (borrador), nada implementado. **Necesita decisión del dueño**: tiene cinco decisiones abiertas |
| **Aislamiento opcional**: nivel base sin Docker y nivel aislado, con el nivel usado visible en cada veredicto | `2026-11-06-aislamiento-opcional` | En curso: probar en tu equipo se elige con `pruebas_en: equipo` en la especificación aprobada o con `fragua comprobar --sin-aislar`, y el resultado lo dice. La especificación figura aprobada por delegación y espera la ratificación del dueño |
| **Ciclo desde otros hosts** (Cursor, Codex, etc.) por MCP | `2026-10-14-ciclo-por-mcp` | En curso: solo la fase 1 (`verificar` por MCP, sin gasto) está aprobada por delegación e implementada; las fases 2 y 3 están sin implementar |
| **Multi-proveedor real**: Anthropic, OpenAI, Ollama y Gemini (HU-007, por HTTP) con herramientas y niveles neutrales | `2026-10-13-proveedores-agnosticos` | En curso: hay batería de conformidad con servidores falsos ([guia-anadir-proveedor.md](guia-anadir-proveedor.md)); **sin probar con un modelo real** en OpenAI, Ollama y Gemini; spec en borrador |
| **Integraciones con GitHub, GitLab y Jira** con mínimo privilegio | `2026-10-11-integraciones-externas` | En curso; no probado con cuentas reales |
| **Despliegue con aprobación** (adaptador de AWS) | `2026-10-14-despliegue-con-aprobacion` | Planificado. Solo especificación |

### Pendientes de código ya empezados

- Perfiles de agente, tareas F6 y F7.
- Puertas de calidad, tareas F4 y F7, y el evento `ciclo:llamada` con `modeloServido`.
- Servidor MCP de edición: decidir si pasa también por el perfil de agente.
- Puertas ligadas a los `tsconfig` referenciados (`extends`).
- Revisiones independientes de las correcciones recientes.

---

## Ideas sin fecha

Venían de un roadmap anterior y no se han vuelto a verificar contra el código actual: son intenciones, no compromisos.

- Elegir el modelo por complejidad de la tarea y no fijo por agente.
- Análisis incremental del AST en proyectos grandes.
- Índice persistente para las decisiones (hoy se recalcula al arrancar).
- Marketplace de plantillas de proyecto.
- Embeddings locales (vía Ollama) para la memoria.
- Modo headless completo con repetición de sesiones.
- Carga en caliente de plugins.
- Coordinación entre repositorios en un monorepo.

## Lo que Fragua no hará

- **Proveedores a medida sin pasar la batería de conformidad**: un proveedor nuevo se añade siguiendo [guia-anadir-proveedor.md](guia-anadir-proveedor.md) y solo si la cumple (Gemini entró así, sin probar aún con la API real).
- **Una interfaz de conversación propia**: la conversación la conduce la herramienta de código que uses; Fragua aporta la orden `fragua` y los archivos que instala.
- **Un ORM o un cliente de base de datos propios**: Fragua genera código que usa las herramientas del proyecto.
- **WebSockets en el panel**: el flujo es unidireccional y SSE basta.

## Cómo influir en la hoja de ruta

Cuenta cómo te fue con la beta en el [formulario de opinión](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md), abre una incidencia describiendo el problema ([SUPPORT.md](../SUPPORT.md)) o propone una spec ([CONTRIBUTING.md](../CONTRIBUTING.md)). Las prioridades las fija el dueño.
