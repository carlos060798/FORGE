# Fragua con Scrum o Kanban

> Tipo: Guía
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4. Estado: propuesta, sin probar con un equipo.

Fragua no gestiona el proceso de un equipo. Ayuda a llevar **un elemento** desde la idea hasta código con pruebas; el tablero, las reuniones y las prioridades siguen en vuestra herramienta. Esta guía dice dónde encaja. **No se ha probado con un equipo real**: es una propuesta a partir de lo que el código hace.

## Requisitos y alcance

- Node >= 20, la orden `fragua` y una herramienta objetivo de esta beta (Claude Code o Codex CLI) usada en terminal; una clave de API aparte, con su coste, o vuestra suscripción (experimental). Windows 10/11 es la referencia; Linux es experimental y macOS está sin probar. Las demás herramientas son experimentales.
- Es una beta experimental mantenida por una persona: no la uséis como proceso de un equipo ni en producción. Lo que está probado y lo que no: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) y [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).
- Cada paso de abajo se ejecuta en el `CHAT de la herramienta` (los `/sdd.*`) o en la `TERMINAL` (las órdenes `fragua`); la tabla lo indica con las comillas de código.

## Lo que Fragua no hace

- No tiene tablero, ni backlog, ni priorización.
- No sabe de sprints, calendarios, ceremonias ni roles.
- No estima el trabajo (solo las llamadas al modelo antes de construir, beta.4), ni puntos, ni velocidad, ni gráficos de avance.
- No aplica límites de trabajo en curso ni calcula tiempo de entrega o de ciclo de los elementos del backlog.
- No coordina a varias personas: su estado son archivos dentro de `.sdd/`, con una especificación activa por copia de trabajo y como mucho un ciclo en marcha en ella.

## Un elemento, una especificación

| En vuestro proceso | Con Fragua |
|---|---|
| Elemento del backlog (historia) | `/sdd.especificar` escribe una especificación con historias y criterios de aceptación en `.sdd/especificaciones/` |
| Refinamiento | Resolver las marcas `[NECESITA_ACLARACION]`; `/sdd.aclarar` ayuda (perfil completo) |
| «Listo para empezar» | `fragua aprobar spec`: lo hace una persona, y no aprueba con aclaraciones pendientes |
| Cómo se hará | `/sdd.planificar` y `/sdd.tareas` |
| Construcción | `/sdd.implementar`, que lanza `fragua run`: cada tarea se corrige hasta que sus pruebas pasan o se detiene para que decidáis, con tope de gasto |
| Un fallo suelto | `fragua defecto` (beta.4): un documento corto, una prueba que lo reproduce y una firma, sin plan ni tareas |
| Bloqueo | La tarea queda en revisión con su motivo; decide una persona con `fragua resume --decision` |
| Dónde estamos | `/sdd.estado` en tu herramienta o `fragua status` en la terminal |

La especificación se aprueba entera. Si un elemento no cabe en una tanda de trabajo, partidlo antes de especificarlo.

## «Terminado»

Que `fragua run` termine bien significa que las pruebas de cada tarea pasaron donde la especificación dijo, normalmente en tu equipo y sin aislamiento. No significa que el elemento cumpla vuestra definición de terminado. Podéis apoyaros en:

- `fragua status`: cuántos criterios de la especificación tienen una prueba que los cita (citarlo no demuestra que lo prueben).
- `fragua pedido` (beta.4): cada criterio, comprobado, no cumple, por mirar o sin comprobar.
- `fragua vigente` (beta.4): los requisitos que rigen tras cerrar, con los que chocan.
- `fragua verificar`: veredicto de las pruebas, y de las puertas de calidad que declaréis, en un contenedor aislado; exige Docker.
- La [revisión automática opcional](ciclo-verificado.md#revisión-y-seguridad-opcional): consultiva, no probada con un modelo real.

La revisión del cambio por una persona y la aceptación del elemento siguen siendo vuestras.

## Scrum

- **Planificación:** meted en el sprint elementos con la especificación ya aprobada, o contad el tiempo de escribirla y aprobarla.
- **Diaria:** `fragua status` dice qué tareas esperan una decisión. Solo ve la sesión actual de la copia de trabajo donde se ejecuta.
- **Revisión:** se enseña el software, no la salida de Fragua. Los criterios de la especificación sirven de guion.
- **Retrospectiva:** `fragua mantenimiento` señala fallos repetidos y regresiones del registro; `/sdd.retro` ayuda a apuntar lo aprendido (perfil completo).

## Kanban

- Una columna del tablero puede corresponder a cada paso de la tabla de arriba. Fragua no mueve tarjetas: lo hacéis vosotros.
- Una tarea en revisión es trabajo parado: conviene que se vea en el tablero.
- El límite de un ciclo por copia de trabajo es técnico y no sustituye a un límite de trabajo en curso del equipo.

## Qué miden los números

- **Indicadores de `fragua status`** (éxito al primer intento, reintentos, en revisión, abortadas, tiempo medio por tarea): describen el ciclo. El tiempo medio sale del registro de eventos, entre el inicio y el final de cada tarea de Fragua; no es el tiempo de ciclo de un elemento y no recoge esperas, revisión humana ni despliegue. Estos indicadores no son métricas DORA.
- **`fragua dora`:** las [métricas DORA](referencia-cli.md#dora), solo con los despliegues que anotéis; sin dato dice «no medido». Describen la entrega de un equipo, no sirven para comparar personas.
- **Rendimiento, velocidad, tiempo de ciclo, flujo acumulado:** sacadlos de vuestra herramienta de gestión.

## Conectar vuestra herramienta

`fragua integraciones leer` puede leer un elemento de GitHub, GitLab o Jira, y publicar un comentario o una propuesta de cambio exige tu aprobación. Está apagado de serie y **probado solo contra servidores simulados**: ver [integraciones-externas.md](integraciones-externas.md). No sincroniza tableros ni estados.

## Si algo no sale como aquí

| Síntoma | Causa | Arreglo |
|---|---|---|
| `fragua aprobar spec` rechaza la orden | Se lanzó desde un agente, un script o la integración continua, o no hay spec activa | Ejecútalo una persona en su propia terminal, con la spec ya escrita |
| `fragua run` sale con 3 | Una tarea espera una decisión humana | `fragua resume --decision continuar`, `aceptar` o `abortar` (`aceptar` solo puede hacerlo la persona, en su terminal y tecleando un código) |
| `fragua run` sale con 4 | Con `pruebas_en: docker` (o sin el campo), Docker no está disponible | Arranca Docker, o decide `pruebas_en: equipo` sabiendo que no hay aislamiento |
| Un `/sdd.*` no aparece en tu herramienta | Instalaste el perfil esencial | `fragua update --ruta tecnico` |

Más casos: [TROUBLESHOOTING.md](TROUBLESHOOTING.md). Códigos de salida: [referencia-cli.md](referencia-cli.md).

## Próximos pasos

- [CASOS-DE-USO.md](CASOS-DE-USO.md): casos de uso con ejemplos y sus límites.
- [ciclo-verificado.md](ciclo-verificado.md): qué hace el ciclo y qué no comprueba.
- [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md): lo que sigue sin cerrar.
