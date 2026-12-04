# ADR-61: Enmienda de la constitución: nombre, carpetas y dependencias al día (propuesta 1.2.0)

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Aceptada por el dueño en conversación el 2026-12-03 («recomendaciones», sobre el plan de cierre); anotada por Claude. El punto 9 se aplica adaptado a ADR-64: solo `fragua`.
> Fecha: 2026-12-04
> Spec relacionada: ninguna (brecha G-06 del plan maestro del 2026-12-02)
> Relacionada con: `.sdd/memoria/constitucion.md` (versión 1.1.0); ADR-33 (retirada de una dependencia); ADR-35 (enmienda del Principio XII, aparte y sin decidir); ADR-44 y ADR-48 (fuente neutral y enrutador); ADR-46, ADR-34 y ADR-60 (estilo)
> Autor: Claude (pendiente de decisión del dueño)

## Contexto

La constitución describe el proyecto de hace dos meses. Comprobado contra el árbol de la base `c43bb6d`:

| Dónde | Dice | Hoy |
|---|---|---|
| Título y texto | FORGE | El producto es **Fragua**; `fragua`, `forge` y `sdd-es` son la misma orden |
| Stack, «Despliegue» | npm (`forja-mvp`) y plugin de Claude Code | El paquete es `fragua`, **sin publicar**; además del plugin se generan variantes para otras herramientas |
| Estructura | `claude-hooks/` es la integración | La fuente es `guardian/`; `claude-hooks/` queda como compatibilidad durante una versión menor. Faltan en la lista el enrutador, las variantes generadas y las carpetas de apoyo |
| Principio II, razón | `core/state-machine.js:62-66` | La referencia a líneas ya no corresponde; además existe el registro firmado de aprobaciones |
| Principio IV, razón | «el paquete tiene dos dependencias» | Hay una obligatoria (`acorn`) y una opcional (el cliente del proveedor, opcional desde el 2026-12-04 por la spec `2026-12-04-sdk-anthropic-opcional`, en borrador y por decisión de trabajo pendiente de ratificar) |
| Principio V, razón | «hoy el motor ejecuta ese código directamente en el equipo» | El ciclo verificado ejecuta en un contenedor sin red; el modo clásico ejecuta en el equipo solo si se pide en la orden |
| TODOs diferidos y estándares | Sin cobertura medida ni umbral | Hay medición con el ejecutor propio y un umbral **provisional**; el estilo sigue sin decidirse |
| Restricciones | `forge run`, `forge resume` | Los mismos, con el nombre `fragua` por delante |

## Decisión (texto propuesto; no aplicado)

Versión **1.2.0** (enmienda menor: pone al día hechos; no añade, quita ni cambia la obligación de ningún principio).

1. **Título:** «Constitución del Proyecto: Fragua (antes FORGE)». En «Propósito y Misión», «Fragua» donde dice «FORGE».
2. **Stack, «Despliegue»:** «Paquete de npm `fragua` (sin publicar; el anterior, `forja-mvp`, conserva las 4.x), plugin de Claude Code y variantes generadas por herramienta».
3. **Principio II, razón:** «la máquina de estados lo exige (`core/state-machine.js`) y la aprobación deja un registro firmado (`core/aprobaciones-identidad.js`). La aprobación es el punto donde una persona asume la responsabilidad del alcance».
4. **Principio IV, razón:** «el paquete se instala con una orden y arrastra el mínimo posible: sus dependencias de ejecución son las que declara `package.json`, y cada una tiene que poder justificarse. Esa ligereza es un argumento declarado». Sin cifra en el texto, para que no vuelva a desfasarse.
5. **Principio V, razón:** «el motor lo hizo hasta la versión 5.0.0. Desde entonces el ciclo verificado lo ejecuta en un contenedor sin red; el modo clásico sigue ejecutando en el equipo y solo cuando se pide en la orden. Un modelo puede generar código dañino sin intención de nadie».
6. **Principio X, razón:** quitar la referencia a un plan archivado o dar su ruta en `docs/archivo/`.
7. **Estructura:**
   - `core/`: motor ejecutable, sin dependencia del anfitrión; `core/enrutador/`: lo propio de cada herramienta
   - `cli/`: punto de entrada de terminal (`fragua`)
   - `guardian/`: guardián y memoria de agentes; `claude-hooks/`: compatibilidad temporal; `hooks/`: registro de hooks del plugin
   - `commands/`, `agents/`, `skills/`, `plantillas/`, `craft/`, `design-systems/`, `presets/`: metodología y material
   - `skills-generadas/`, `anfitriones/`: variantes generadas, que no se editan a mano
   - `scripts/`: generación y comprobaciones; `ui/`: panel de solo lectura; `docs/`: documentación
   - `tests/`: pruebas; `.sdd/`: artefactos del propio repositorio
8. **Estándares de calidad:** «Cobertura: medida con el ejecutor propio; umbral provisional en `docs/COBERTURA.md`, que la integración continua no exige todavía». Linting y formato: sin cambio mientras no se acepte el ADR-46 (o el ADR-60 como suelo).
9. **Restricciones:** «NO romper `fragua run` ni `fragua resume` (`forge` y `sdd-es` equivalen) en su modo actual».
10. **Informe de impacto:** añadir la entrada 1.1.0 → 1.2.0 y actualizar los TODOs diferidos con lo anterior.

## Alternativas consideradas

- **A. Versión mayor (2.0.0).** El cambio de nombre es visible, pero ningún principio ni obligación cambia y las órdenes antiguas siguen: se descarta.
- **B. Reescribir la constitución.** Mezclaría ponerla al día con decidir cosas nuevas; las decisiones nuevas van en sus propios ADR.
- **C. Dejarla como está hasta publicar.** Los agentes la leen como fuente que manda: hoy les dice que la integración está en `claude-hooks/` y que el motor ejecuta en el equipo.

## Consecuencias

### Positivas
- La fuente que «manda si hay diferencias» deja de contradecir al código y a `AGENTS.md`.

### Negativas
- Exige revisar a la vez `AGENTS.md` (nombre del proyecto en el título y el texto), la plantilla y cualquier prueba que lea la constitución.

### Neutrales
- No cambia el producto.
- La constitución sigue **sin ratificar** hasta que el dueño lo haga; aceptar este ADR no la ratifica.

## Cómo se aplica (solo el dueño)

1. Decidir sobre este ADR. 2. Editar la constitución con el texto de arriba. 3. Ratificarla (o dejar dicho que sigue pendiente) y poner la fecha. 4. Actualizar `AGENTS.md`.

## Cuándo revisitar

Si se hace opcional la dependencia del proveedor, si se retira `claude-hooks/` o si se publica el paquete.
