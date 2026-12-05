# Especificación: modelos de Anthropic por nivel, a la generación vigente

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-01
> Relacionada con: spec `2026-12-02-higiene-proyecto-abierto` (R005 y §5, que dejó este cambio como propuesta); ADR-19 (niveles neutrales y tabla de precios); spec `2026-10-13-proveedores-agnosticos`
> Orden del dueño: ejecutar la decisión 6 del análisis del 2026-12-01 («contrasta los precios con la página oficial y haz el cambio en un commit aparte, marcado como cambio de coste»)

## 1. Contexto y motivación

`core/llm-providers/anthropic-provider.js` resolvía `alto → claude-opus-4-8`, `medio → claude-sonnet-4-6` y `economico → claude-haiku-4-5-20251001`. La tabla `core/precios.js` ya traía los tres identificadores de la generación 5.5, pero ningún nivel los usaba. Un proyecto sin `modelos:` en `sdd.config.yaml` se quedaba en la generación anterior.

## 2. Verificación contra la fuente (2026-12-01)

Se consultaron, el 2026-12-01, la página de precios (`https://platform.claude.com/docs/en/about-claude/pricing`) y la descripción general de modelos (`https://platform.claude.com/docs/en/about-claude/models/overview`; página del modelo `https://platform.claude.com/docs/en/models/opus-5-5/overview`).

**Limitación declarada:** esta sesión no tenía una herramienta para leer las páginas completas; se contrastó con el resumen que devuelve el buscador sobre esas mismas páginas y sobre las páginas de producto de Anthropic. Las cifras coinciden con la tabla ya incluida, pero **la lectura directa de la página queda por hacer** (ver `verificacion.md`).

| Modelo | Identificador | USD por millón, entrada / salida | Caché: lectura | Estado |
|---|---|---|---|---|
| Claude Opus 5.5 | `claude-opus-5-5` | 4 / 20 | 0,2 | coincide con `core/precios.js` |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | 2 / 10 | 0,1 | coincide; el precio de lanzamiento de Sonnet 5 pasó a ser el estándar |
| Claude Haiku 5.5 | `claude-haiku-5-5` | 0,1 / 0,5 hasta 100 000 tokens de entrada; 0,5 / 2,5 por encima | 0,01 hasta 100 000; 0,05 por encima | coincide hasta 100 000; el tramo superior sigue sin modelarse |

Los identificadores de la generación 5.5 no llevan fecha: según la documentación, a partir de la 4.6 el identificador sin fecha es una versión fija, no un puntero que cambie.

## 3. Objetivo

El proveedor de Anthropic resuelve los tres niveles a la generación 5.5; la tabla de precios cita la fecha y el método de verificación; lo que el usuario configure en `modelos:` sigue mandando; y `fragua doctor` y la documentación muestran los identificadores nuevos.

## 4. Decisiones y efecto

- `alto` y `opus` → `claude-opus-5-5`; `medio` y `sonnet` → `claude-sonnet-5-5`; `economico` y `haiku` → `claude-haiku-5-5`.
- **Cambia el comportamiento y el coste.** Un proyecto sin `modelos:` pasa a otro modelo sin tocar nada. El precio por token baja en los tres niveles (Opus 5 → 4 de entrada y 25 → 20 de salida; Sonnet 3 → 2 y 15 → 10; Haiku 1 → 0,1 y 5 → 0,5), pero **no se midió** cuántos tokens gasta cada modelo nuevo en el ciclo ni si rinde igual: el gasto real puede no bajar en la misma proporción.
- **Límite que se mantiene:** Haiku 5.5 cobra cinco veces más por encima de 100 000 tokens de entrada y Fragua no lo contempla (su contexto por defecto del ciclo no llega ahí). `core/precios.js` lo dice.
- Los identificadores antiguos siguen en la tabla de precios: un proyecto que los fije en `modelos:` o en `agentes:` conserva su cálculo de gasto.
- Quien quiera seguir en la generación anterior fija `modelos: { alto: claude-opus-4-8, medio: claude-sonnet-4-6, economico: claude-haiku-4-5-20251001 }`; se documenta en `docs/MIGRACION-5.0.md`.

## 5. Requisitos y criterios de aceptación

### Requisito 001: el proveedor

- **CA-001-01** `resolveModelId` de Anthropic devuelve `claude-opus-5-5`, `claude-sonnet-5-5` y `claude-haiku-5-5` para `alto`/`opus`, `medio`/`sonnet` y `economico`/`haiku`.
- **CA-001-02** Un `modelos:` del proyecto manda sobre el valor por defecto, en los dos juegos de nombres.
- **CA-001-03** Los tres identificadores por defecto tienen precio en la tabla de Anthropic de `core/precios.js` (ninguno se cobra al «más caro conocido»).

### Requisito 002: la tabla de precios

- **CA-002-01** `REVISADA` es del 2026-12-01 o posterior y la cabecera de `core/precios.js` dice cómo se contrastó (con la limitación de §2).
- **CA-002-02** `FUENTE` y las páginas de modelos siguen citadas.

### Requisito 003: documentación y ejemplos

- **CA-003-01** `docs/runtime.md`, `docs/architecture.md`, `docs/guia-desde-cero/06-ejemplos.md` y `skills/effort-router/SKILL.md` listan los identificadores nuevos como valores por defecto de Anthropic.
- **CA-003-02** Las plantillas de `presets/` y el registro de modelos del guardián (`guardian/model-registry.js`) usan los nuevos; la estimación de coste del guardián (`guardian/context-manager.js`) tiene precio para los tres.
- **CA-003-03** `fragua doctor` con Anthropic elegido muestra los tres identificadores nuevos.
- **CA-003-04** `CHANGELOG.md` anota el cambio como «Cambia el comportamiento» y de coste, y `docs/MIGRACION-5.0.md` dice cómo conservar los anteriores.

## 6. Fuera de alcance

Modelar el tramo de más de 100 000 tokens de Haiku 5.5; medir tokens y calidad de los modelos nuevos con el ciclo real; cambiar los modelos de OpenAI, Gemini u Ollama; retirar de la tabla los identificadores antiguos.
