# Verificación: modelos de Anthropic por nivel, a la generación vigente

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-01. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/modelos` (desde `tmp/integracion`).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 los tres niveles, en los dos juegos de nombres, resuelven a la 5.5 | **Tiene prueba** | `tests/modelos-vigentes.test.js` R001; en rojo antes del código (commit de pruebas) |
| CA-001-02 `modelos:` manda sobre el valor por defecto | **Tiene prueba** | misma suite |
| CA-001-03 los tres identificadores por defecto tienen precio en la tabla | **Tiene prueba** | misma suite (ya pasaba: la tabla traía los 5.5) |
| CA-002-01 `REVISADA` ≥ 2026-12-01 y la cabecera declara cómo se contrastó | **Tiene prueba** | misma suite |
| CA-002-02 fuente oficial citada | **Tiene prueba** | misma suite |
| CA-003-01 runtime, architecture, guía y effort-router con los nuevos | **Tiene prueba** | misma suite; `skills-generadas/` regenerada |
| CA-003-02 presets, registro y estimación del guardián | **Tiene prueba** | misma suite |
| CA-003-03 `fragua doctor` muestra los tres | **Tiene prueba** | misma suite (ejecuta la CLI con `FORGE_LLM_PROVIDER=anthropic`) |
| CA-003-04 CHANGELOG y MIGRACION | **Hecho** | `CHANGELOG.md`; `docs/MIGRACION-5.0.md` fila 5.7 |

## Lo que no se hizo ni se puede afirmar

- **Lectura directa de la página de precios y de modelos.** La sesión no tenía herramienta para leerlas; se contrastó con el resumen del buscador sobre esas páginas. Cifras e identificadores coinciden con la tabla ya incluida, pero conviene que alguien abra https://platform.claude.com/docs/en/about-claude/pricing y confirme antes de ratificar.
- **Gasto y calidad reales.** No se midió cuántos tokens gasta cada modelo nuevo en el ciclo ni si rinde igual; el menor precio por token no implica menor gasto.
- **Tramo de Haiku 5.5 por encima de 100 000 tokens de entrada** (0,50 / 2,50): sigue sin modelarse.
- **Otros sitios que citan los identificadores antiguos y no se tocaron a propósito:** informes e historia (`.sdd/especificaciones/*`, `docs/archivo`, `docs/informes`), ejemplos de datos de `docs-site/assets/data.js` y `scripts/test-bus.mjs`, el texto de ejemplo de `core/instalacion/construcciones-claude.js` (`usa claude-sonnet-4-6 aquí`, que forma parte de la línea base de construcciones) y pruebas que usan esos ids como datos de gasto (siguen siendo válidos: están en la tabla).
