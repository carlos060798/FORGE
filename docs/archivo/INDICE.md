# Archivo: documentos superados

Estos documentos ya no describen Fragua. Aquí quedan solo los que una especificación, una decisión de arquitectura o la constitución citan como origen, evidencia o criterio. **Nada de la suite de pruebas ni del código los lee.** Si buscas el estado actual, empieza por [../ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md).

Advertencia: los enlaces dentro de estos archivos apuntan a rutas de cuando se escribieron (por ejemplo, `PLAN-CIERRE-BRECHAS.md` en la raíz). Muchos ya no existen. El contenido sirve como registro de lo que se decidió en su momento.

## Planes de trabajo (`planes/`)

| Documento | Qué era | Sustituido por |
|---|---|---|
| `planes/PLAN-CIERRE-BRECHAS.md` | Plan maestro de cierre de brechas del motor agéntico, con las revisiones independientes | [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y `.sdd/especificaciones/` |
| `planes/PLAN-EJECUCION-FINAL.md` | Lista de tareas para terminar el proyecto (versión 4.x) | ESTADO-ACTUAL.md y [RELEASE-CHECKLIST.md](../../RELEASE-CHECKLIST.md) |
| `planes/PLAN-ESCALADO.md` | Plan de FORGE agnóstico y orquestador | Las especificaciones de instalación agnóstica en `.sdd/especificaciones/` |
| `planes/PLAN-INCREMENTAL.md` | Qué tomar de herramientas parecidas y por dónde empezar | Sin sustituto: decisiones ya tomadas en el código |
| `planes/PLAN-MAESTRO.md` | Plan frente al mercado y trabajo agrupado (versión 4.2) | ESTADO-ACTUAL.md |
| `planes/PLAN-MIGRACION-NUCLEO-REAL.md` | Plan de migración a un framework agnóstico | Las especificaciones de 2026-10-13 y 2026-10-14 |
| `planes/PLAN-MOTOR-AGENTICO.md` | Plan maestro del motor agéntico (antes «FORGE v2») | ESTADO-ACTUAL.md y `.sdd/INDICE.md` |

## Otros

| Documento | Qué era | Quién lo cita |
|---|---|---|
| `forge-v2/` | Los documentos de partida de «FORGE v2», reemplazados ([forge-v2/LEEME.md](forge-v2/LEEME.md)) | La especificación del ciclo verificado y varias decisiones de arquitectura |
| `INFORME-MEMORIA-OSS.md` | Investigación sobre gestión de memoria en el ecosistema de Claude Code | La decisión de arquitectura sobre el motor |
| `FABRICA.md` | Visión histórica «sin escribir código», archivada el 2026-11-28; no describe el producto. Su cabecera lo dice | La especificación `2026-11-27-honestidad-documental-2`, que pide conservarla aquí |
| `FORGE-5.0-GUIA.md` | Guía «para qué sirve y qué trae la 5.0», escrita antes de la beta `5.0.0-beta.1` y archivada el 2026-12-06; su cabecera dice que es histórica. Sustituida por [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) | `docs/MERCADO-CLASIFICACION.md`, `docs/PUBLICO-OBJETIVO.md` y la especificación `2026-10-13-instalacion-agnostica`; en `docs/` queda una redirección de una línea |

## Lo retirado el 2026-12-04

Salieron del árbol (spec `2026-12-04-limpieza-del-repositorio`, en borrador) las comparativas e informes de las versiones 4.x, las guías de la memoria y la compresión que nunca tuvieron código, la evaluación para publicar, el plan de salida al mercado y tres planes ya cerrados (`PLAN-DE-CIERRE.md`, `PLAN-FLUJO-AI-NATIVO.md`, `PLAN-V280-V300.md`). Siguen en la historia del repositorio: `git show 1d63417:docs/archivo/<nombre>`, y la lista con `git ls-tree -r --name-only 1d63417 docs/archivo`.

Las especificaciones y la constitución que citan documentos de este archivo, presentes o retirados, no se han reescrito: son registros, y cambiarlos sin el dueño no procede.
