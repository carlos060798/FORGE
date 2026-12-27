# Índice de la documentación de Fragua (antes FORGE) 5.0.0-beta.3

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

## Empieza aquí

Versión en **beta pública experimental**, mantenida por una persona.

### Para quién es y para quién no

- **Herramientas objetivo:** Claude Code y Codex CLI, en Windows 10 u 11. Claude Code es la referencia, donde más se ha comprobado; ninguna de las dos está probada de principio a fin con un modelo. Estado por herramienta: [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md).
- **Las demás herramientas** (Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose y la variante genérica) son experimentales o no se han probado en una sesión real.
- **Es para** quien ya usa una de esas dos herramientas en una terminal, sabe leer la salida de unas pruebas y acepta que es una beta.
- **No es para** producción, ni para equipos que necesiten garantías, ni para quien no programa y quiere construir algo sin ayuda.

### Antes del primer comando

Node 20 o posterior, Git, una de las herramientas objetivo ya instalada con tu cuenta y, solo para el ciclo con modelo, la clave de API de un proveedor en tu entorno: se paga aparte de la suscripción de la herramienta, y el tope de gasto de Fragua es una estimación propia. Windows 10 u 11 es la referencia; Linux es experimental y macOS está sin probar. Docker es opcional. Paso a paso: [INSTALAR.md](INSTALAR.md).

### Elige tu camino

| Qué necesitas | Empieza aquí | Qué obtienes | Qué NO obtienes |
|---|---|---|---|
| Entender qué es antes de instalar nada | [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md) | La idea, sus límites y once simulaciones que puedes repetir | Ninguna medición con un modelo real |
| Verlo funcionar sin clave, sin gasto y sin Docker | [PROBAR-EN-5-MINUTOS.md](PROBAR-EN-5-MINUTOS.md) | La comprobación de una página y el guardián respondiendo a una orden de ejemplo | Lo que haría un modelo; el tiempo del recorrido no se ha medido |
| Programas y quieres probarlo en tu repositorio | [Quiero integrarlo en mi equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) y [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md) | Una especificación que apruebas tú, pruebas escritas antes que el código y un veredicto por código de salida | Aislamiento si pruebas en tu equipo; funciones de equipo; un resultado medido con modelo real |
| No programas y quieres una página web sencilla | [Quiero crear algo](QUIERO-CREAR-ALGO.md) | Un informe que revisa la página sin ejecutarla | Una aplicación; hacerlo sin la ayuda de alguien que maneje la terminal; un camino probado con personas |
| Instalar, actualizar o quitar | [INSTALAR.md](INSTALAR.md), [ACTUALIZAR.md](ACTUALIZAR.md), [DESINSTALAR.md](DESINSTALAR.md) | Los pasos, con lo que cada verificación comprueba | Una comprobación fuera de Windows |
| Saber qué datos escribe y qué sale de tu equipo | [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md) | Qué escribe `fragua`, dónde y cómo se borra | Una orden que lo purgue todo: no existe |

### Ruta recomendada

La ruta recomendada son estos cinco documentos, en este orden; todo lo demás es referencia y se consulta cuando haga falta.

1. [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md): la idea, dónde corren las pruebas y lo que hace y no hace, demostrado.
2. [PROBAR-EN-5-MINUTOS.md](PROBAR-EN-5-MINUTOS.md): probar Fragua sin clave, sin gasto y sin Docker, y decir qué te pasó.
3. [Quiero crear algo](QUIERO-CREAR-ALGO.md): la puerta de quien no programa y quiere una página web sencilla; no se ha probado con personas y la instalación pide ayuda.
4. [Quiero integrarlo en mi equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md): la puerta de quien programa; todavía sin funciones de equipo.
5. [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md): de la instalación a la primera tarea con un modelo real (gasta de tu clave); incluye qué datos escribe Fragua y cómo se quita. El nombre es un objetivo: nadie ha medido cuánto tarda.

---

## Referencia

Todo lo que sigue es para consultar, no para leer de corrido. El estado al día, con cifras, qué está probado y qué no, está en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md). La [Guía de Fragua desde cero](guia-desde-cero/00-indice.md) sigue en el paquete como lectura histórica del 2026-11-28, con las cifras de esa fecha (el análisis de fortalezas y debilidades que resume es interno y no está publicado); no es el punto de entrada.

La documentación sigue el marco [Diátaxis](https://diataxis.fr/): cada documento es de **un** tipo, y lo dice en su cabecera.

| Tipo | Para qué sirve | Cuándo ir ahí |
|---|---|---|
| **Tutorial** | Aprender haciendo, de la mano | «Nunca lo he usado» |
| **Guía** | Resolver una tarea concreta | «Quiero hacer X» |
| **Referencia** | Datos exactos, sin explicar | «¿Cuál era la opción / clave / código?» |
| **Explicación** | Entender el porqué | «¿Por qué funciona así?» |

Si buscas algo que no está aquí, mira en [archivo/](https://github.com/carlos060798/FORGE/blob/main/docs/archivo/INDICE.md): los documentos superados que alguna especificación o decisión todavía cita, y cómo recuperar el resto desde la historia del repositorio.

---

### Tutoriales: empezar

Dos puertas: [Quiero crear algo](QUIERO-CREAR-ALGO.md) (no programas) y [Quiero integrarlo en mi equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) (programas).

- [PROBAR-EN-5-MINUTOS.md](PROBAR-EN-5-MINUTOS.md): probar Fragua sin clave, sin gasto y sin Docker, y decir qué te pasó.

1. [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md): una página, de la instalación a la primera tarea con sus pruebas pasadas.
- ¿No programas y quieres una página web sencilla? [CAMINO-LIGERO.md](CAMINO-LIGERO.md). ¿Usas otra herramienta que no es Claude Code? [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta).
2. [getting-started.md](getting-started.md): requisitos, opciones de `fragua init` (incluido el perfil completo) y `fragua doctor`; el recorrido de cinco comandos está en el documento anterior y no se repite.
3. [EJEMPLO-API-REST.md](EJEMPLO-API-REST.md): recorrido largo de una API, con salidas de ejemplo.
4. [examples.md](examples.md): ejemplos de uso; ninguno se ejecutó en su última revisión.
- [TUTORIAL-SISTEMA-DE-NOTAS.md](TUTORIAL-SISTEMA-DE-NOTAS.md): un recorrido real, de la idea al programa, con sus tropiezos (construcción con suscripción, experimental).

### Guías: resolver una tarea

| Quiero… | Lee |
|---|---|
| Instalar Fragua y comprobar que quedó instalado | [INSTALAR.md](INSTALAR.md) |
| Actualizar el paquete o lo instalado en un proyecto | [ACTUALIZAR.md](ACTUALIZAR.md) |
| Quitarlo del proyecto y del equipo | [DESINSTALAR.md](DESINSTALAR.md) |
| Configurar el proyecto (`sdd.config.yaml`) | [configuration.md](configuration.md) |
| Usar Fragua en un equipo con Scrum o Kanban | [guia-scrum-kanban.md](guia-scrum-kanban.md) |
| Elegir perfil de instalación o preset | [configuration.md](configuration.md), [MIGRACION-5.0.md](MIGRACION-5.0.md) |
| Saber qué está comprobado en cada herramienta | [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md), [ANFITRIONES.md](ANFITRIONES.md) |
| Instalar en otra herramienta que no es Claude Code (Codex CLI es objetivo; Gemini, Antigravity, Cursor, Copilot y las demás, experimentales) | [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md), [ANFITRIONES.md](ANFITRIONES.md) |
| Añadir un agente, comando o skill | [extending-forge.md](extending-forge.md) |
| Añadir un proveedor de modelos | [guia-anadir-proveedor.md](guia-anadir-proveedor.md) |
| Declarar puertas de calidad | [puertas-de-calidad.md](puertas-de-calidad.md) |
| Pedir el veredicto en una solicitud de cambio (integración continua; sin ejecutar aún en GitHub) | [verificar-en-ci.md](verificar-en-ci.md) |
| Conectar GitHub, GitLab o Jira | [integraciones-externas.md](integraciones-externas.md), [INTEGRACIONES.md](INTEGRACIONES.md) |
| Usar Fragua desde otro agente por MCP | [servidor-mcp.md](servidor-mcp.md), [mcp-verificar.md](mcp-verificar.md) |
| Poner el servidor MCP en un servidor | [DESPLIEGUE.md](DESPLIEGUE.md) |
| Migrar desde 4.2.0 | [MIGRACION-5.0.md](MIGRACION-5.0.md) |
| Recuperarme de un fallo | [QUE-PASA-SI-FALLA.md](QUE-PASA-SI-FALLA.md), [TROUBLESHOOTING.md](TROUBLESHOOTING.md) |
| Comprobar Fragua sobre proyectos independientes | [PRUEBAS-INDEPENDIENTES.md](PRUEBAS-INDEPENDIENTES.md) |
| Probar la suite en Linux desde Windows (CI, Docker, WSL2) | [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md) |
| Contar un uso real | [uso-real/PLANTILLA.md](uso-real/PLANTILLA.md) |
| Contribuir al proyecto | [../CONTRIBUTING.md](../CONTRIBUTING.md) |

### Datos exactos (tipo Referencia)

- [CATALOGO-DE-FUNCIONALIDADES.md](CATALOGO-DE-FUNCIONALIDADES.md): qué hace cada parte, con qué archivo y en qué estado.
- [referencia-cli.md](referencia-cli.md): todos los subcomandos, opciones, códigos de salida y variables de entorno.
- [configuration.md](configuration.md): todas las claves de `sdd.config.yaml`.
- [agents.md](agents.md): los 18 agentes, roles y herramientas.
- [tools.md](tools.md): las 42 skills, por categoría. [INVENTARIO-AGENTES-Y-SKILLS.md](INVENTARIO-AGENTES-Y-SKILLS.md): inventario generado por script.
- [workflows.md](workflows.md): etapas del pipeline y sus flags.
- [DETECTORES-DE-RIESGO.md](DETECTORES-DE-RIESGO.md): qué señales de riesgo detecta Fragua en tus archivos, con la tasa medida.
- [api-reference.md](api-reference.md): las APIs públicas del paquete.
- [api-http.md](api-http.md) y [servidor-mcp.md](servidor-mcp.md): la API HTTP local y el servidor MCP.
- [hooks.md](hooks.md): los hooks, qué se registra en cada caso, requisito de Node. [COMPATIBILIDAD.md](COMPATIBILIDAD.md): contrato de hooks.
- [contrato/](contrato/): esquemas versionados de los formatos públicos.
- [GLOSARIO.md](GLOSARIO.md): términos canónicos.
- [../CHANGELOG.md](../CHANGELOG.md) y [../VERSIONING.md](../VERSIONING.md): cambios y política de versiones.

### Explicación: entender el porqué

- [PARA-NO-TECNICOS.md](PARA-NO-TECNICOS.md): Fragua explicado sin jerga, para quien decide y no programa; no es una guía para construir algo sin ayuda.
- [CASOS-DE-USO.md](CASOS-DE-USO.md): a qué proyectos aplica por diseño y a cuáles no; sin medición con modelo real.
- [PREGUNTAS-FRECUENTES.md](PREGUNTAS-FRECUENTES.md): respuestas cortas.
- [introduction.md](introduction.md): resumen de qué es, qué puede hacer (con el respaldo y el estado de prueba de cada capacidad) y qué no; para empezar, [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).
- [FORGE-5.0-GUIA.md](FORGE-5.0-GUIA.md): redirección de una línea a la guía histórica de la 5.0 (anterior a la beta), archivada el 2026-12-06 en `docs/archivo/` del repositorio; el estado actual está en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- [core-concepts.md](core-concepts.md): SDD, IR, constitución, pipeline, memoria, hooks, ADR.
- [architecture.md](architecture.md): capas, diagramas, flujos de extremo a extremo.
- [mapa-de-modulos.md](mapa-de-modulos.md): qué hace cada directorio y cada módulo clave, y dónde se extiende.
- [runtime.md](runtime.md): hooks, memoria y registro de modelos en ejecución.
- [ciclo-verificado.md](ciclo-verificado.md): aislamiento, presupuesto, pausas y por qué decide el código de salida.
- [cadena-de-evidencia.md](cadena-de-evidencia.md): registro firmado de verificaciones.
- [memoria-semantica.md](memoria-semantica.md): índice de memoria por agente.
- [ANFITRIONES.md](ANFITRIONES.md): qué recibe Claude Code y qué recibe cada otra herramienta de código.
- [RELACION-CON-CLAUDE-CODE.md](RELACION-CON-CLAUDE-CODE.md): qué usa Fragua de Claude Code y qué no.
- Decisiones de arquitectura: [../.sdd/arquitectura/](https://github.com/carlos060798/FORGE/tree/main/.sdd/arquitectura) (un ADR por decisión). Especificaciones: [../.sdd/INDICE.md](https://github.com/carlos060798/FORGE/blob/main/.sdd/INDICE.md). Los ADR 26 a 50 llevan fechas de redacción anteriores (del 2026-11-11 al 2026-12-03, la mayoría de noviembre) y entraron en git el 2026-12-04.

### Estado, garantías y límites

- ✅ [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md): cifras, qué está probado, límites y pendientes. **Fuente de referencia.**
- 🧭 [PLAN-DE-MEJORAS.md](PLAN-DE-MEJORAS.md): qué es experimental, qué está probado y qué no, las fases del plan y cómo influyen las opiniones, en lenguaje llano.
- 🛡️ [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md): qué se sostiene ante un proyecto hostil, con la prueba automática de cada fila, y qué no. Sin revisión independiente ni validación con un modelo real.
- [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md): qué escribe Fragua, dónde, qué sale de tu equipo y cómo se borra.
- [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md): estado real por herramienta, con lo observado y lo no observado.
- ⚠️ [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) y [limitations.md](limitations.md): incidencias con su evidencia y tabla corta de límites; algunos límites constan solo en el segundo.
- 🔐 [SEGURIDAD-PARA-NOTECNICOS.md](SEGURIDAD-PARA-NOTECNICOS.md) y [../SECURITY.md](../SECURITY.md): seguridad sin jerga y cómo reportar.
- 🧪 [EVIDENCIA-DE-PRUEBAS.md](EVIDENCIA-DE-PRUEBAS.md): qué se construyó para probar Fragua, qué se intervino y qué no se ha probado.
- 📏 [COBERTURA.md](COBERTURA.md): cobertura de pruebas por archivo.
- `PRUEBA-MANUAL-F5.md` (documento interno, no publicado): guion para probar Fragua en Codex o Cursor y anotar qué funcionó. Sin ejecutar.
- `PRUEBAS-DEL-DUENO.md` (documento interno, no publicado): lo que solo puede probar el dueño antes de publicar (herramientas con modelo real, medición, aislamiento sin Docker y repositorio remoto). Sin ejecutar.
- [SEGURIDAD-AGENTICA.md](SEGURIDAD-AGENTICA.md): mapa de los diez riesgos agénticos de OWASP (ASI01-ASI10) con la defensa que hay en cada uno y lo que falta.
- `LISTA-PREVIA-BETA.md` (documento interno, no publicado): dónde está cada requisito previo a publicar la beta y quién lo cierra.
- 🗺️ [roadmap.md](roadmap.md): hacia dónde va.
- [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md): cómo instalar y usar Fragua desde Codex, Cursor, Copilot, Gemini y otras, con lo que recibe y lo que no.
- Las decisiones pendientes de la persona titular (especificaciones, ADR, publicación, licencia, CI) se resumen en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- `PLAN-AGNOSTICO.md` (documento interno, no publicado): diagnóstico de qué sigue amarrado a Claude Code (comandos, agentes, hooks) y plan por fases para que otras herramientas reciban lo mismo. Plan sin aprobar; F1 a F3 implementadas, F5 (prueba manual por herramienta) pendiente.

### Comunidad y gobierno

Borradores de anuncio de la beta, sin publicar (`anuncio/anuncio-es.md` y `anuncio/anuncio-en.md`, internos: no van en el paquete).

[../CONTRIBUTING.md](../CONTRIBUTING.md) · [../CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md) · [../SUPPORT.md](../SUPPORT.md) · [../GOVERNANCE.md](../GOVERNANCE.md) · [../RELEASE-CHECKLIST.md](https://github.com/carlos060798/FORGE/blob/main/RELEASE-CHECKLIST.md)

### Contexto de mercado

- `MERCADO-CLASIFICACION.md` (documento interno, no publicado): en qué categoría se sitúa.
- `analisis/COMPARATIVA-2026-12-02.md` (análisis interno, no publicado): comparación por capacidades; los datos de terceros no se han vuelto a verificar.
- `PUBLICO-OBJETIVO.md` (documento interno, no publicado): a quién va dirigido y con qué pruebas.
- `ADECUACION-DEL-CATALOGO.md` (documento interno, no publicado): plan para el catálogo de agentes y skills.
- `investigacion/` (carpeta interna, no publicada): investigaciones de la industria que respaldan el catálogo (estándares de ingeniería, fábricas multiagente, skills y estándares).

---

### Convenciones

- **Enlaces internos:** apuntan a documentos de esta carpeta o del repositorio. `tests/consistencia-cifras.test.js` comprueba que existan.
- **Rutas de archivo:** relativas a la raíz del repositorio.
- **Cifras:** las de agentes, skills y comandos se cuentan contra el disco en cada prueba. Las de pruebas y tipos están en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).
- **Cabecera de cada documento técnico:** tipo (Diátaxis) y fecha de la última revisión contra un commit.

---

**Última actualización:** 2026-12-06 · **Versión:** 5.0.0-beta.3 (experimental) · **Historial:** [../CHANGELOG.md](../CHANGELOG.md)

> FORGE pasa a llamarse **Fragua** (paquete `fragua`). Los documentos conservan el nombre con el que se escribieron; la equivalencia está en el README.
