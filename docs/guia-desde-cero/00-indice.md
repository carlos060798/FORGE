# Guía de Fragua desde cero

> Tipo: Guía
> **Foto del 2026-11-28:** lo que esta guía dice del paquete, de ramas y de pruebas es de esos días. La 5.0.0-beta.1 está en npm desde el 2026-12-07; la 5.0.0-beta.3 no está publicada.
>
> **Estado (2026-12-06): guía histórica del 2026-11-28, conservada en el paquete como referencia. No es el punto de entrada y, por ahora, no se recomienda a quien llega** (decisión provisional, pendiente de la persona titular: T-18). Para empezar, lee [QUE-ES-FRAGUA.md](../QUE-ES-FRAGUA.md) y el [índice de la documentación](../0-INDICE.md). Las cifras, salidas y estados de esta guía son de su fecha; lo vigente está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y [GARANTIAS-Y-LIMITES.md](../GARANTIAS-Y-LIMITES.md). Fragua es una beta experimental, no apta para producción: las herramientas objetivo son Claude Code y Codex CLI, las demás son experimentales o no se han probado en una sesión real, y Windows es la referencia.
> Las menciones de esta guía a la rama local `tmp/unificar`, a `origin/desarrollo` y a otra sesión de trabajo son ramas y commits de aquellos días (2026-11-28 a 2026-12-01): no son referencias vigentes. El estado actual está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y [PROBLEMAS-CONOCIDOS.md](../PROBLEMAS-CONOCIDOS.md).
> Fecha: 2026-11-28. Base: la rama `desarrollo` en `5e83456` y el análisis de `docs/analisis/` (análisis interno, no publicado).

**Escrito el 2026-11-28 para:** una persona que no conoce el proyecto y quiere entender qué es, cómo está hecho, cómo se usa y qué puede esperar de él. Hoy se recomienda a quien ya usa una herramienta de código en terminal, sabe leer una salida de pruebas y acepta que es una beta.

Fragua (antes FORGE) es un marco de trabajo en español que propone llevar una idea a código con una especificación aprobada por una persona, pruebas escritas antes y un veredicto por código de salida. No garantiza que el código resultante sea correcto. Esta guía lo explica con diagramas y ejemplos, y dice lo que hace y lo que todavía no hace.

## Requisitos para seguir los ejemplos

Node >= 20; una herramienta objetivo (Claude Code o Codex CLI) usada en terminal; una clave de API de un proveedor de modelos, que se paga aparte con tu clave; Docker, opcional según dónde corran las pruebas. Windows 10/11 es la referencia; Linux es experimental y macOS está sin probar. Cada capítulo marca qué se ejecutó de verdad y qué no.

## Orden de lectura

| # | Capítulo | Responde a | Cuándo leerlo |
|---|---|---|---|
| 1 | [La idea](01-la-idea.md) | ¿Qué problema intenta resolver y qué no promete? | Primero |
| 2 | [La estructura](02-estructura.md) | ¿Qué hay en el repositorio y qué instala en mi proyecto? | Antes de instalar |
| 3 | [El primer recorrido](03-primer-recorrido.md) | ¿Qué hago paso a paso, y dónde se atasca una persona nueva? | Para ver el recorrido completo |
| 4 | [El ciclo verificado y la seguridad](04-ciclo-y-seguridad.md) | ¿Cómo comprueba lo que genera el modelo y qué cubre y qué no? | Si te importa la seguridad |
| 5 | [Fortalezas y debilidades](05-fortalezas-debilidades-y-competencia.md) | ¿Qué hace bien, qué no y para quién es hoy? | Para decidir |
| 6 | [Ejemplos](06-ejemplos.md) | ¿Cómo se ve en doce casos concretos? | Como referencia |

## Cómo leer las etiquetas

Las afirmaciones llevan una etiqueta según cuánta confianza merecen.

| Etiqueta | Significa |
|---|---|
| `[V]` | Verificado ejecutando un comando o leyendo el código, por quien lo afirma |
| `[C]` | Lo declara un revisor independiente y no se repitió |
| `[D]` | Deducido por lectura, sin ejecutarlo en su entorno real |
| `[O]` | Opinión o puntuación de un revisor, sin método publicado |
| `[NV]` | No se pudo comprobar |

Las salidas de ejemplo son **reales** (se ejecutó el comando en una carpeta temporal) o están rotuladas **«salida ilustrativa»**. Nunca se presenta como real una salida inventada.

## Cómo se hizo esta guía

```mermaid
flowchart LR
    A["Cuatro revisores<br/>independientes"] --> B["Borrador<br/>del DOFA"]
    B --> C["Un refutador<br/>intenta tumbarlo"]
    C --> D["DOFA corregido<br/>análisis interno"]
    D --> E["Seis redactores,<br/>uno por capítulo"]
    E --> F["Orquestador:<br/>comprueba y unifica"]
    F --> G["Esta guía"]
```

*Qué se debe ver:* ningún capítulo se escribió a partir de memoria: todos parten del análisis ya refutado, y los redactores ejecutaron comandos reales cuando era posible.

El orquestador es un agente reutilizable, definido en `.claude/agents/orquestador-documentacion.md`. Coordina, pero no escribe: reparte, comprueba y unifica.

**Lo que se comprobó:** los conteos de carpetas y archivos, los comandos de los capítulos que se ejecutaron en carpetas temporales, la sintaxis básica de los diagramas (comillas y paréntesis balanceados, tipo válido; ninguno se renderizó: no hay renderizador y añadirlo sería una dependencia nueva que exige un ADR). Recuento del 2026-11-29: 47 bloques mermaid en los seis capítulos y este índice, con el mapa de posicionamiento del capítulo 5 retirado, y varias afirmaciones nuevas contra el código (entre ellas la incoherencia `especificacion_activa` frente a `spec_activa`, el defecto con finales de línea CRLF y que `init --help` instalaba, corregido el 2026-11-29 en `tmp/unificar`).

**Plataforma de esta versión (ADR-43, propuesta):** Windows 10 y 11 es la única plataforma admitida; Linux es experimental, macOS está sin probar y el idioma es solo español. Las instrucciones de instalación para Windows están en [PRIMEROS-15-MINUTOS.md](../PRIMEROS-15-MINUTOS.md).

**Lo que no se comprobó, y debes tener presente:**

- **Los diagramas no se renderizaron.** La revisión fue estructural. Si alguno no se dibuja en tu visor, el texto que lo acompaña dice lo mismo.
- El flujo de comandos `/sdd.*` dentro de Claude Code, que ningún revisor pudo ejecutar.
- El aislamiento con Docker real fuera de Windows, macOS, y la instalación documentada con `git clone` y `npm install -g .`.
- Las cifras de estrellas, precios y licencias de otras herramientas: salen de resúmenes de buscador, no de páginas oficiales.
- Las puntuaciones de los revisores son opiniones.

## Estado en el que se escribió

La guía se escribió sobre `5e83456`. En ese commit la integración continua de GitHub estaba en rojo (40 pruebas fallaban por *fixtures* de prueba sin aprobación firmada, no por un defecto del producto), y el commit anterior, `9689619`, estaba en verde. **Actualización 2026-11-29:** la rama local `tmp/unificar` (sin publicar) ya integra el arreglo del guardián en proyectos `commonjs` (D2), el endurecimiento del guardián (fases 1A y 1B), `init` que fusiona `settings.json` y sale con código 3 si el guardián no queda registrado, `--help` por subcomando, la constitución provisional y la reparación de la CI en local; el estado de la CI sobre un commit nuevo **no está verificado**. Las salidas «reales» de los capítulos no se volvieron a ejecutar salvo donde se dice. Los capítulos dicen en cada caso a qué versión se refieren.

## Glosario mínimo

| Término | Qué es |
|---|---|
| **Especificación (spec)** | Documento que dice qué se quiere construir y por qué, sin nombrar tecnologías |
| **Desarrollo guiado por especificaciones (SDD)** | Escribir primero qué se pide, luego el plan y las tareas, y solo después el código |
| **ADR** | Registro de una decisión técnica no trivial y de por qué se tomó |
| **Constitución** | Reglas del proyecto que ningún cambio puede romper |
| **Agente** | Un rol de trabajo definido en un archivo de texto (por ejemplo, el arquitecto o el revisor) |
| **Skill** | Una instrucción empaquetada que una herramienta de código puede cargar cuando la necesita |
| **Hook** | Un programa que la herramienta de código ejecuta antes o después de usar una herramienta |
| **Guardián** | El hook de Fragua que intenta bloquear comandos peligrosos; es una red de seguridad, no un límite, y ninguna herramienta se ha visto bloquear dentro de una sesión real |
| **Ciclo verificado** | El bucle que genera pruebas y código, los ejecuta en un contenedor aislado y decide por códigos de salida |
| **Contenedor / sandbox** | Un entorno aislado (Docker) donde corre el código generado, sin red y con límites |
| **Mutación** | Alterar el código a propósito para comprobar si las pruebas lo notan |
| **Código de salida** | El número con el que termina un programa: 0 suele significar éxito |
| **Cadena de evidencia** | Registro encadenado de lo que se comprobó, que permite detectar cambios posteriores |
| **Proveedor de modelos** | El servicio de inteligencia artificial que se usa (Anthropic, OpenAI, Ollama, Gemini) |
| **Perfil / preset** | Conjuntos de opciones que deciden cuántos comandos se instalan y con qué configuración |
| **Rol (`rol-*`)** | Fuera de Claude Code, un agente se instala como una skill que se carga en la misma conversación |

## Documentos de apoyo

- Informe general de estado (análisis interno, no publicado): el estado, el análisis crítico punto a punto y los hallazgos de los ocho barridos.
- DOFA de Fragua (análisis interno, no publicado): el análisis completo con su nivel de evidencia.
- Las cifras y salidas de esta guía son de su fecha. El 2026-12-04 se retiraron una skill (`compresion-tokens`) y una orden (`/sdd.optimizar-memoria`): hoy son 30 skills y 38 comandos.
- [Garantías y límites](../GARANTIAS-Y-LIMITES.md) y [Estado actual](../ESTADO-ACTUAL.md): la documentación del propio proyecto.
