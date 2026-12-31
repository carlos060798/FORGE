# AGENTS.md — Fragua

Instrucciones para agentes de código que trabajan en este repositorio. Léelas antes de cambiar nada.

## Qué es este proyecto

Fragua convierte una idea en software especificado, construido y verificado, siguiendo una metodología de desarrollo guiado por especificaciones en español.
Es un paquete de npm (`fragua`; antes `forja-mvp`): un motor en JavaScript (módulos ESM, Node ≥20, sin paso de compilación) más una metodología neutral (comandos, skills, agentes y plantillas en Markdown) que un enrutador adapta a cada herramienta de código; para Claude Code se distribuye además como plugin.

Este archivo es el de instrucciones del repositorio para cualquier agente. `CLAUDE.md` solo lo importa (`@AGENTS.md`), porque Claude Code no lo lee si existe su propio archivo.

## Cómo ejecutar las pruebas

```
npm test
```

- Usa el ejecutor nativo de Node (`node:test`). No hay que compilar nada antes.
- `npm run test:rapido` salta los archivos lentos (los de `tests/lentos.txt`) y `npm run test:lento` ejecuta solo esos. `npm test` (`scripts/pruebas.mjs todo`) sigue ejecutándolos todos y es lo que corre la CI; usa la rápida mientras trabajas y la completa antes de entregar.
- **Cuarentena** (`tests/cuarentena.txt`, ADR-23): una prueba que falla solo bajo carga o por el entorno, y pasa aislada, se puede apartar **solo** con una incidencia abierta que la nombre, la fecha y un motivo (`ruta | #N | AAAA-MM-DD | motivo`). `npm test` la excluye; `npm run test:cuarentena` (job `cuarentena` de la CI, no bloqueante) la sigue ejecutando. Caduca a los 30 días (hay que renovar la fecha tras revisar la incidencia, o sacarla), hay un tope de 5, y sale cuando pasa tres veces seguidas en ese job. No se suben tiempos límite a ciegas ni se reintentan pruebas.
- Las pruebas que necesitan Docker se saltan solas. Para ejecutarlas, con Docker en marcha: `FORGE_TEST_DOCKER=1 npm test` (o un archivo concreto: `FORGE_TEST_DOCKER=1 node --test tests/sandbox-real.test.js`).
- **Sin residuos:** `npm test` y sus variantes dan a cada ejecución su carpeta temporal y la borran al terminar, también si falla o se interrumpe. Un archivo lanzado suelto escribe en la zona temporal del sistema: si crea muchas carpetas, impórtale antes que nada `tests/helpers-sin-residuos.js` y anótalo en `tests/pesados-en-temporales.txt`.
- Un archivo suelto: `node --test tests/<módulo>.test.js`.
- Tipos (opcional): `npm run typecheck`, que comprueba `core/**/*.js` sobre JSDoc.
- Las pruebas no llaman a modelos de pago: usan el proveedor de pruebas (`FORGE_LLM_PROVIDER=stub`) y dobles de prueba. No añadas una prueba que necesite una clave.
- No se simula el sistema de archivos: las pruebas usan directorios temporales.

## Estructura de carpetas

| Carpeta | Qué contiene |
|---------|--------------|
| `core/` | Motor ejecutable, sin dependencia del anfitrión. `core/ciclo/` (ciclo verificado), `core/sandbox/` (aislamiento con Docker), `core/mcp/` (servidor de herramientas), `core/llm-providers/` (proveedores de modelos) |
| `cli/` | Punto de entrada de terminal (`fragua`) |
| `core/enrutador/` | Perfiles por herramienta (única fuente de sus diferencias) y generadores de variantes |
| `guardian/` | Guardián y memoria de agentes: los hooks de cada herramienta (plantilla propia o copia autónoma). `claude-hooks/` queda como compatibilidad (reexports) durante una versión menor |
| `commands/`, `agents/`, `skills/`, `plantillas/` | La metodología, en Markdown |
| `tests/` | Un archivo `<módulo>.test.js` por módulo de `core/` |
| `docs/` | Documentación de uso |
| `.sdd/` | Artefactos del propio repositorio: constitución, especificaciones y decisiones |

## Restricciones (no negociables)

Resumen de [`.sdd/memoria/constitucion.md`](.sdd/memoria/constitucion.md), que es la fuente y manda si hay diferencias.

- NO ejecutar código generado por un modelo en el equipo anfitrión cuando el ciclo verificado esté activo, salvo que la persona lo haya elegido en una especificación aprobada (`pruebas_en: equipo`); si no, va en un entorno aislado, sin red y con límites.
- NO agregar dependencias nuevas sin un ADR. Las pesadas o con requisitos de runtime mayores son opcionales y se cargan de forma perezosa.
- NO subir la versión mínima del runtime (Node ≥20) sin versión MAYOR.
- NO escribir secretos en registros, estados guardados ni copias de trabajo.
- NO escribir, desde una salida de modelo, fuera del directorio del proyecto ni en `.git/`, `.sdd/` o `.env*`.
- NO degradar en silencio: si el aislamiento o el proveedor no están disponibles, se informa y se detiene.
- NO romper `fragua run` ni `fragua resume`, ni la interfaz pública (comandos, formato de `.sdd/`), sin versión MAYOR.
- NO fijar un proveedor de modelos en ningún módulo: es configurable, incluido uno local.
- Las decisiones que dirigen el flujo (éxito, reintento, parada) se basan en códigos de resultado y en el estado, nunca en buscar texto en una salida ni en el juicio de un modelo.
- Toda sesión que consuma un modelo tiene un tope de gasto.
- Ningún documento afirma una capacidad que el código no tiene. Lo no verificado se marca como tal.

## Herramientas de código

- Nada del motor, del instalador ni de la metodología depende de una herramienta: lo propio de cada una es un dato de `core/enrutador/perfiles.js`. Añadir una herramienta que solo recibe skills es añadir un perfil; si además tiene hooks o agentes en formato propio, hace falta código (`core/instalacion/hooks-anfitrion.js` y `core/instalacion/agentes-nativos.js` tienen ramas por herramienta).
- La fuente (`commands/`, `skills/`, `agents/`) no nombra productos en su camino principal; lo propio va en apartados `## En <herramienta>` o en `references/en-<herramienta>.md`.
- Límite aceptado: la fuente está escrita en el formato de Claude Code. La cabecera `allowed-tools` (con sus nombres de herramientas) y las órdenes `/sdd.x` son de ese formato; en las demás herramientas se traducen o se pierden al instalar ([docs/ANFITRIONES.md](docs/ANFITRIONES.md)).
- Tras tocar la fuente: `node scripts/generar-skills.mjs` y `node scripts/generar-anfitriones.mjs`, y sus `--verificar` en verde.

## Convenciones

- **Idioma:** español en artefactos, mensajes al usuario, comentarios y nombres del dominio.
- **Archivos:** `kebab-case.js`. **Variables:** `camelCase`. **Constantes:** `MAYUSCULAS_CON_GUION_BAJO`. **Clases y tipos:** `PascalCase`.
- **ADR:** `ADR-NN-slug.md`, con la fecha en la cabecera.
- **Pruebas:** antes que el código. Son obligatorias para enrutado, presupuesto, política de aislamiento y confinamiento de rutas.
- **Tipos:** JSDoc, opcional. No hay linter ni formateador configurados: no inventes uno sin un ADR.
- El estado se guarda de forma atómica después de cada paso y los eventos van a un registro de solo adición.

## Dónde está cada cosa

| Qué | Dónde |
|-----|-------|
| Reglas del proyecto (constitución) | [`.sdd/memoria/constitucion.md`](.sdd/memoria/constitucion.md) |
| Especificaciones: qué se pidió y por qué | `.sdd/especificaciones/<id>/spec.md`, con su `verificacion.md` |
| Índice de especificaciones | [`.sdd/INDICE.md`](.sdd/INDICE.md) |
| Decisiones de arquitectura (ADR) | `.sdd/arquitectura/ADR-NN-*.md` |
| Glosario del dominio | `.sdd/dominio/glosario.md` |
| Historial de cambios | `CHANGELOG.md` |

## Cómo se cambia algo

1. **Todo cambio empieza por una especificación** en `.sdd/especificaciones/`. Dice qué y por qué; no nombra lenguajes, bibliotecas ni herramientas.
2. La especificación y el plan los **aprueba el dueño del proyecto**. Ningún agente ni comando marca una aprobación por su cuenta.
3. Las pruebas se escriben antes que la implementación.
4. Una decisión técnica que no sea trivial se documenta como ADR.
5. Al terminar, `verificacion.md` de la especificación dice, criterio a criterio, qué tiene prueba, qué quedó a medias y qué no se hizo.

**Tres carriles (propuesta E0-03, pendiente de la firma del dueño; mientras no la firme rige el punto 1):** CD, corrección directa con su prueba; EC, especificación corta; ADR, decisión de arquitectura y especificación. Quién cuida cada área está en [MAINTAINERS.md](MAINTAINERS.md).
