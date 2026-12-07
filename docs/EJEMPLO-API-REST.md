# Caso ilustrado: API REST con autenticación

> Tipo: Tutorial · Última revisión: 2026-12-06 · Estado: **ilustración, no una captura**. Ninguno de los textos de código o de salida de esta página lo produjo Fragua con un modelo real: son ejemplos inventados para que se entienda la forma de cada artefacto. **Tu salida variará.**

> **Aviso:** este recorrido usa comandos que **no están en el perfil por defecto**. Instala con `fragua init --perfil completo` (o `fragua update --perfil completo`); con el perfil `esencial` solo tienes `/forge`, `/sdd.especificar`, `/sdd.planificar`, `/sdd.tareas`, `/sdd.implementar` y `/sdd.estado`. Además, **la especificación la apruebas tú en una terminal con `fragua aprobar spec`**: sin esa aprobación no se puede planificar (paso 4 bis). Fragua es una beta experimental: no es para producción ni para código que no puedas perder (ver [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

Este caso muestra cómo sería el flujo de Fragua para un proyecto mediano con backend, base de datos y autenticación JWT, y qué documento deja cada paso. Es para quien ya usa una herramienta de código en terminal y quiere ver la forma de los artefactos. Para un primer recorrido más corto, ver [getting-started.md](getting-started.md); para las órdenes con sus límites, [examples.md](examples.md).

## Requisitos

- Node >= 20 y la orden `fragua` instalada.
- Una herramienta objetivo de esta beta: Claude Code o Codex CLI. Las demás son experimentales. Los `/sdd.*` están escritos con la forma de Claude Code; en Codex CLI se invocan de otra manera y no se verificó en una sesión real.
- Una clave de API de un proveedor de modelos, aparte de tu suscripción: el ciclo del paso 7 gasta con ella (tope por defecto de 2,00 USD por sesión; una estimación propia, no comparada con una factura).
- Docker es opcional: sin él, las pruebas solo corren en tu equipo, sin aislamiento, si la especificación lo dice con `pruebas_en: equipo`.
- Windows 10/11 es la referencia. Linux es experimental y macOS está sin probar.

## Cómo leer los pasos

Cada paso dice **dónde se ejecuta**: `TERMINAL` (una terminal normal, en la carpeta del proyecto) o `CHAT de la herramienta` (la sesión de Claude Code o de Codex CLI, donde escribes los `/sdd.*`). Lo que sigue a «Qué podrías ver» es una descripción de la forma, no una salida copiada.

## Contexto del ejemplo

**Idea**: API REST para una agenda de contactos con cuentas de usuario. **Pila supuesta**: Node.js y TypeScript, PostgreSQL, JWT. **Perfil de conducción**: `experto` (ves los comandos y decides los aspectos técnicos).

---

## Paso 1 — Instalar y fijar los principios

`TERMINAL`:

```bash
fragua init --perfil completo
```

`CHAT de la herramienta`:

```
/sdd.constitucion
```

Qué podrías ver: preguntas sobre los principios del proyecto y un archivo `.sdd/memoria/constitucion.md`. Una forma plausible (ilustrativa) de lo que contendría:

```markdown
## Principios técnicos
- Sin ORM: driver nativo de PostgreSQL (`pg`)
- TypeScript en modo estricto, sin `any`
- Toda función no trivial tiene prueba unitaria
```

## Paso 2 — Interpretar la idea (opcional)

`CHAT de la herramienta`:

```
/sdd.interpretar "API REST para agenda de contactos con cuentas de usuario, autenticación JWT"
```

Qué podrías ver: preguntas de aclaración (base de datos, operaciones sobre contactos, roles, paginación) y un resumen estructurado de la idea guardado en `.sdd/ir.json`. Los campos exactos los define `core/ir.types.js`; no se copian aquí. Que el resumen cambie qué modelo se usa o cuánto cuesta **no está verificado**.

## Paso 3 — Especificar

`CHAT de la herramienta`:

```
/sdd.especificar "API REST agenda de contactos con JWT"
```

Qué podrías ver: una especificación en `.sdd/especificaciones/<fecha>-<nombre>/spec.md` con historias y criterios de aceptación. Un fragmento ilustrativo:

```markdown
- CA-001: POST /auth/register acepta email y contraseña, crea el usuario y devuelve un token
- CA-003: las rutas de contactos sin token válido responden 401
- CA-006: GET /contactos/:id devuelve el contacto solo si pertenece al usuario
```

## Paso 4 — Aclarar y revisar la lista de calidad

`CHAT de la herramienta`:

```
/sdd.aclarar
/sdd.checklist
```

`/sdd.aclarar` busca las marcas `[NECESITA_ACLARACION]` de la especificación y te pregunta por ellas; `/sdd.checklist` aplica una lista de calidad a la especificación activa. Ambos los redacta el modelo: sirven para encontrar huecos, no demuestran que no queden.

## Paso 4 bis — Aprobar la especificación (la haces tú, en una terminal)

`TERMINAL`, una terminal real:

```bash
fragua aprobar spec
```

La orden pide un terminal interactivo real y que teclees un código de un solo uso que ves en pantalla; el agente no debería poder hacerlo por ti (con tu mismo usuario podría intentar abrir un seudoterminal; el límite está en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md)). La aprobación queda en `.sdd/aprobaciones.jsonl` con el hash de la spec: si la editas después, hay que aprobarla de nuevo. Si eliges `pruebas_en: equipo`, cuando ya existan las tareas y antes de implementar vuelve a ejecutar `fragua aprobar spec`: la aprobación cubre también las tareas y las órdenes de prueba (ver [getting-started.md](getting-started.md)). La aprobación se firma con una clave local del mismo usuario del sistema: dificulta que un agente apruebe por ti, pero no sirve como control entre personas.

## Paso 5 — Planificar y desglosar

`CHAT de la herramienta`:

```
/sdd.planificar
/sdd.tareas
```

Qué podrías ver: `plan.md` en la carpeta de la especificación (estructura de capas, decisiones técnicas con alternativas, riesgos) y, tras aprobar el plan, `tareas.md` con tareas pequeñas, cada una con su criterio de verificación y un agente asignado. Según el texto de los comandos, intervienen roles como `arquitecto`, `asesor-datos` y `critico`; lo que escribe cada uno lo decide el modelo. Un ejemplo de una línea de decisión, ilustrativo:

```markdown
| Paginación | por cursor (id) | por offset | el offset degrada con tablas grandes |
```

Lee el plan antes de aprobarlo: es la última oportunidad barata de cambiar una decisión. La aprobación del plan se da en la conversación y solo escribe un valor en `.sdd/estado.json`; no se firma como la de la especificación.

## Paso 6 — Revisar la consistencia antes de implementar

`CHAT de la herramienta`:

```
/sdd.analizar
```

Verifica la consistencia entre constitución, especificación, plan y tareas y señala huecos o contradicciones. Es una lectura de un modelo, no una prueba.

## Paso 7 — Implementar

`CHAT de la herramienta`:

```
/sdd.implementar
```

Este comando lanza `fragua run` y lee su código de salida (también puedes ejecutar `fragua run` en la `TERMINAL`). Cada tarea de código se repite hasta que sus pruebas pasan o se agota un tope; decide el código de salida de las pruebas, no el modelo. Con `pruebas_en: docker` corren en un contenedor sin red; con `pruebas_en: equipo`, en tu equipo y sin aislamiento. Qué podrías ver: archivos de código y de pruebas nuevos en tu proyecto, y `.sdd/motor/` con los puntos de guardado y el gasto. Si el ciclo sale con 3, una tarea espera tu decisión (`fragua resume --decision continuar|aceptar|abortar`).

Que el ciclo termine con 0 significa que las pruebas pasaron; no prueba que el código sea correcto ni que cumpla cada criterio: unas pruebas pobres dan un verde sin valor. Revisa el cambio tú antes de confirmarlo.

## Paso 8 — Verificar y publicar (opcional)

`CHAT de la herramienta`:

```
/sdd.verificar
/sdd.desplegar
```

`/sdd.verificar` pide a un modelo contrastar los criterios de la especificación con el código; es una auditoría de lectura, distinta del veredicto por código de salida de `fragua verificar` (`TERMINAL`; con Docker aísla las pruebas). `/sdd.desplegar` son instrucciones al modelo para publicar tras una confirmación tuya: **ningún código de Fragua impide publicar si el modelo no las sigue**. Publicar y las plataformas de despliegue no se han probado con una cuenta real; si no sabes qué hace, no lo uses.

---

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| Un `/sdd.*` no existe en tu herramienta | Instalaste el perfil esencial | `fragua update --perfil completo` |
| `fragua step plan` dice «La spec debe aprobarse antes de planificar» | La especificación no está aprobada o cambió después de aprobarla | `fragua aprobar spec` en una terminal real |
| `fragua aprobar spec` dice que exige un terminal interactivo real | Se lanzó desde un agente, un script o la integración continua | Ejecútalo tú, en tu propia terminal |
| `fragua run` sale con 4 | Docker no disponible y la especificación pide `pruebas_en: docker` | Arranca Docker, o decide `pruebas_en: equipo` sabiendo que no hay aislamiento |
| `fragua run` sale con 6 o 12 | Falta la clave del proveedor (6) o no hay proveedor configurado (12) | Defínela en tu entorno o fija `FRAGUA_LLM_PROVIDER` ([referencia-cli.md](referencia-cli.md)) |
| `fragua run` sale con 3 | Una tarea espera tu decisión | `fragua resume --decision continuar`, `aceptar` o `abortar` |

Más casos: [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Próximos pasos

- [examples.md](examples.md): ejemplos de cada orden con su límite.
- [ciclo-verificado.md](ciclo-verificado.md): qué hace el ciclo y qué no comprueba.
- [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md): qué cubre Fragua y qué no.
- [guia-scrum-kanban.md](guia-scrum-kanban.md): cómo encaja en vuestro proceso.
