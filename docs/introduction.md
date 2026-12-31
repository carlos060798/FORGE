# Introducción

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> Tipo: Explicación
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4 (qué puede hacer, con sus archivos y pruebas, límites e instalación). No se repitieron las mediciones que se citan con su fecha

> **Estado (2026-12-06): vigente como resumen; no se redujo a una remisión.** «Qué es» y «Qué no puede hacer» se solapan con [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md) y [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md); para quien llega por primera vez, manda [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md). Lo que solo recoge este documento es la tabla «Qué puede hacer», con el respaldo en código y pruebas de cada capacidad y el estado de su prueba, y las cifras de comandos, agentes y skills que vigila `tests/consistencia-cifras.test.js`. Si difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda ese.

Términos poco claros (SDD, agente, comando, skill, hook, pipeline): [Glosario](GLOSARIO.md). Estado real y cifras de pruebas: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md). Versión 5.0.0-beta.4, preparada y sin publicar; en npm está la 5.0.0-beta.3, que no trae lo marcado con (β4).

## Qué es

Fragua (antes FORGE; la orden de terminal es `fragua`) es un conjunto de archivos y una línea de comandos para trabajar por especificaciones desde Claude Code o desde otras herramientas de código (Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose), con una fuente neutral que se adapta a cada una. Las herramientas objetivo de esta beta son Claude Code y Codex CLI; las demás son experimentales o no se han probado en una sesión real, y ninguna se ha probado de extremo a extremo con un modelo en esta versión: [SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md), [ANFITRIONES.md](ANFITRIONES.md). El flujo es: describir una idea, escribir una especificación, aprobarla tú, planificar, dividir en tareas e implementar. Cada paso deja un archivo en `.sdd/` del proyecto.

La metodología son 38 comandos (`/forge`, `/compact`, `/sdd` y 35 etapas `/sdd.<nombre>`; seis en la instalación por defecto), 18 agentes y 42 skills, que se instalan como archivos en tu proyecto, y hooks en Node (en Claude Code, Codex, Antigravity y opencode, solos; en otras herramientas, con `--con-hooks`). Los hooks bloquean ciertas escrituras y registran cambios; el guardián es una red de seguridad, no un límite. No es un servicio: no hay servidor de Fragua. Lo que sale de tu equipo son las llamadas al proveedor del modelo.

La parte de código propia es el **ciclo verificado** (`core/ciclo/`): un agente escribe pruebas, otro escribe el código sin poder tocarlas, y las pruebas corren donde elegiste en la especificación: en tu equipo, sin aislamiento, o en un contenedor Docker sin red. La tarea se da por buena según el código de salida de las pruebas, no según lo que diga el modelo (que las pruebas pasen no demuestra que el código sea correcto). Instalación por defecto: perfil `esencial` (seis comandos) y preset `lean` (6 agentes activos), al que la ruta guiada, la de por defecto, suma el diseño. `--ruta tecnico` instala todo.

## Qué puede hacer

| Capacidad | Respaldo | Estado de la prueba |
|---|---|---|
| Ciclo: pruebas rojas, implementación y pase por código de salida; en Docker sin red si se elige aislar | `core/ciclo/`, `tests/sandbox-real.test.js`, `tests/corte-real.test.js` | Docker real probado solo en Windows 11 con Docker Desktop (2026-11-10). Sin probar en Linux ni macOS. Modelo real: ejecuciones sueltas y pequeñas con Anthropic, anteriores a la beta (2026-10) |
| Veredicto de pruebas sin modelo: `fragua verificar` (con mutación y cadena de evidencia) | `core/verificar/`, `tests/verificar-mutacion.test.js` | Pruebas automáticas; Docker real en Windows |
| Decir si las pruebas demuestran un cambio ya hecho, sin especificación ni modelo: `fragua comprobar`; sin Docker, con `--sin-aislar` (β4) | `core/verificar/demostracion.js`, `core/verificar/sin-aislar.js`, `tests/comprobar-sin-aislar.test.js` | Pruebas automáticas y casos pequeños; Docker real en Windows |
| Acordar un resultado antes del cambio (`fragua ejemplos`) y arreglar un fallo sin plan ni tareas (`fragua defecto`) (β4) | `core/ejemplos/`, `core/defecto/`, `tests/ejemplos-acordados.test.js`, `tests/defecto.test.js` | Pruebas automáticas; sin modelo real |
| Lo pedido frente a lo comprobado (`fragua pedido`) y lo que rige hoy (`fragua vigente`) (β4) | `core/pedido/`, `core/vigente/`, `tests/pedido-lista.test.js`, `tests/vigente.test.js` | Pruebas automáticas; sin modelo real |
| Construir en una copia (`fragua run --copia`) y volver a un punto guardado (`fragua volver`) (β4) | `core/copia/`, `core/versiones/`, `tests/copia-de-trabajo.test.js`, `tests/versiones.test.js` | Pruebas automáticas; sin modelo real |
| Aprobación humana de la spec desde un terminal real, con código de un solo uso | `cli/comandos/aprobar.js`, `tests/aprobaciones-identidad.test.js`, `tests/state-machine-aprobacion.test.js` | Pruebas automáticas. Con el mismo usuario del sistema no hay separación criptográfica |
| Contención ante archivos hostiles del proyecto (rutas vetadas, secretos, dependencias, red) | [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) (filas G1 en adelante), `tests/proyecto-hostil.test.js` | Modelo guionizado que obedece al ataque; sin revisión independiente ni modelo real |
| Puertas de calidad (tipos, lint) tras las pruebas | `core/puertas/`, `tests/puertas-ciclo-completo.test.js` | Docker falso y modelo guionizado; no con modelo real |
| Reanudar tras una interrupción, con estado sellado | `tests/estado-sellado.test.js`, `tests/corte-y-retomar.test.js`, `fragua resume` | Pruebas automáticas. Un estado de otro equipo no se reanuda |
| Tope de gasto por sesión (2 USD por defecto) | `core/ciclo/presupuesto.js`, `core/session-budget.js`, `core/gasto/` | Desde la β4, la llamada que no cabe no se hace, y antes de firmar y de construir se enseña una estimación. El gasto calculado nunca se comparó con una factura |
| Proveedores Anthropic, OpenAI (y compatibles), Ollama y Gemini, y de forma experimental la suscripción a Claude Code o a Codex; ninguno por defecto | `core/llm-providers/` | Anthropic, con llamadas reales; con la suscripción de Claude Code se construyó un proyecto pequeño ([evidencia](EVIDENCIA-DE-PRUEBAS.md)) y con la de Codex, ninguno; OpenAI, Ollama y Gemini contra servidores falsos |
| Servidor MCP (por stdio y, el perfil `verificacion`, por HTTP) y API HTTP local con token | `core/mcp/`, `tests/mcp-http.test.js`, `tests/api-http.test.js` | Pruebas automáticas; con Gemini CLI 0.71.1 y Codex 0.172.0 conecta, sin modelo. Despliegue en servidor: [DESPLIEGUE.md](DESPLIEGUE.md) |
| Instalar skills, comandos adaptados, roles y agentes nativos en otras herramientas (`--integracion`); guardián y servidor MCP registrados por defecto en Codex, Antigravity y opencode (se evita con `--sin-hooks`) y, con `--con-hooks`, guardián y memoria por hooks en Gemini CLI, GitHub Copilot, Cursor y Windsurf | `core/instalacion/`, `tests/instalacion-integraciones.test.js`, `tests/hooks-anfitrion.test.js`, `tests/agentes-nativos.test.js` | Comprobado en parte, sin modelo, en Codex y Gemini CLI; las demás, solo con pruebas y documentación. El guardián fuera de Claude Code falla abierto en Gemini CLI y Windsurf, y en Codex y Antigravity si la herramienta no llega a lanzarlo |
| Dashboard local en `127.0.0.1:3001` | `ui/server.js` | Solo lectura (`GET`); se cierra a los 30 min sin uso |

## Qué no puede hacer / límites

| Límite | Evidencia | Qué hacer |
|---|---|---|
| Pasar las pruebas no demuestra que el código sea correcto | [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) C-2, P-1 | Revisa el diff y ejecuta las pruebas tú antes de hacer commit |
| Probar en tu equipo (`pruebas_en: equipo`) no aísla; con `pruebas_en: docker` o sin el campo hace falta Docker (código 4 sin él) | [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md), `docs/referencia-cli.md` (`run`) | Aísla con Docker si el código no es de confianza |
| Solo JavaScript/TypeScript, Python y Go; en Python, dependencias desde `uv.lock`, `poetry.lock` o `requirements.txt` | [MIGRACION-5.0.md](MIGRACION-5.0.md) 2.2 y 4.2 | Otros lenguajes: no hay ciclo |
| Plataforma admitida en esta versión: solo Windows 10 y 11, y todas las mediciones son de Windows 11. Linux es experimental (sus pruebas se han pasado en un contenedor, sin Docker dentro; la integración continua no se ha comprobado sobre la beta) y macOS está sin probar; solo en español | [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) | No lo uses como garantía en Linux ni macOS |
| Los agentes son prompts; pueden desviarse de su rol | [limitations.md](limitations.md), hooks solo mitigan escrituras | Aprueba la spec y revisa los cambios |
| El flujo interactivo lo conduce el modelo de tu herramienta; no consta ninguna sesión interactiva de prueba de esta versión en ninguna herramienta | [limitations.md](limitations.md), [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md) | `run`, `verificar`, `mcp` y `api` no dependen de la herramienta |
| La 5.0.0 final no existe todavía: solo la beta experimental | `docs/ESTADO-ACTUAL.md` | Instala la etiqueta `beta` o desde el repositorio ([getting-started.md](getting-started.md)) |
| El recorrido completo no está pensado para cambios pequeños: spec, plan y tareas añaden pasos y gasto de modelo (no se ha medido cuánto) | [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md) | Para un fallo suelto, `fragua defecto` (β4); para un cambio ya hecho, `fragua comprobar`. Lo demás, con tu herramienta directamente |

Lista detallada, con la evidencia de cada fila: [limitations.md](limitations.md). Cómo empezar: [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md) o [getting-started.md](getting-started.md).
