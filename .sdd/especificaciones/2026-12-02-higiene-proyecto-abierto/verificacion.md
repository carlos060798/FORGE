# Verificación: higiene de proyecto abierto

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24.20.0, Git Bash. Rama `tmp/fase-e` (desde `tmp/fase-c`).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 ADR de linter en `propuesta`, con alternativas y consecuencias; la dependencia no se añade | **Tiene prueba** | `tests/higiene-proyecto-abierto.test.js` R001; en rojo antes del documento (commit `4cec080`). `.sdd/arquitectura/ADR-46-linter-y-formateador.md`. Biome no se instaló ni se ejecutó: lo que el ADR dice de él sale de su documentación pública y no se contrastó con este repositorio |
| CA-002-01 umbral provisional en `docs/COBERTURA.md` con la orden que lo comprueba | **Tiene prueba** / **parcial** | La prueba comprueba que la sección existe y que lleva valores, la palabra «provisional», la medición de origen y la orden. **No hay medición nueva:** no se ejecutó `npm run coverage` (30 minutos y la máquina estaba ocupada con otro barrido). Las opciones `--test-coverage-*` se comprobaron el 2026-12-02 en Node 24.20.0 sobre `tests/mcp-argumentos.test.js` (umbral 99 % → salida 1, umbral 1 % → salida 0), no sobre la suite entera ni en Node 20 o 22 |
| CA-003-01 acuse de recibo de 14 días y canal privado; sin plazo de corrección | **Tiene prueba** | misma suite R003; `SECURITY.md`, con `SUPPORT.md`, `GOVERNANCE.md` y el README alineados. Es un compromiso que el dueño debe confirmar |
| CA-004-01 `--provenance` con `id-token: write` y etiqueta `beta`; el flujo no existe | **Tiene prueba** | misma suite R004; sección en `RELEASE-CHECKLIST.md`. El esbozo del flujo YAML no se ejecutó ni se validó con GitHub; la publicación de confianza de npm (sin token) quedó sin verificar y se dice |
| CA-005-01 propuesta de modelos recogida; el proveedor no cambia | **Tiene prueba** | misma suite R005; tabla en la spec §5. Los precios de la tabla salen de `core/precios.js` (revisión del 2026-10-09) y no se volvieron a contrastar con la página oficial |
| CA-006-01 las traducciones existen, dicen que son traducción y se enlazan con su original | **Tiene prueba** | misma suite R006 |
| CA-006-02 mismas órdenes, versión y cifras de componentes | **Tiene prueba** | misma suite R006 (`ordenes` compara el conjunto de órdenes de terminal entre comillas invertidas) |
| CA-006-03 la traducción conserva los avisos de estado | **Tiene prueba** | misma suite R006 |
| Que el sentido de la traducción sea el mismo | **No verificado** | Ninguna prueba entiende el sentido. La traducción la escribió un modelo y no la ha revisado una persona; manda el español |

## Lo que no se hizo, y por qué

- **Modelos por nivel:** no se aplicó. Es una decisión de coste del dueño (cambia el modelo y el gasto de todo proyecto sin `modelos:`) y los precios no están contrastados. Los niveles ya son configurables por `modelos:`.
- **`@sqlite.org/sqlite-wasm`:** no se retiró en esa entrega (ADR-33, decisión del dueño; **superado el 2026-12-02**: el dueño ordenó el retiro, spec `2026-12-02-retiro-sqlite-wasm`) ni se corrigieron CONTRIBUTING, SECURITY, `mapa-de-modulos.md` ni la guía desde cero: afirman que hay tres dependencias de ejecución declaradas y eso es cierto en `package.json`. Se confirmó de nuevo que ningún archivo de código importa el paquete (solo `docs-site/assets/data.js` lo nombra en prosa); el código usa `node:sqlite`.
- **Linter, flujo de publicación y umbral en la CI:** descritos, no creados.

## Suites ejecutadas

`tests/higiene-proyecto-abierto.test.js`: 14 pruebas, 14 pasan. Las suites de documentación afectadas por los cambios de README, SECURITY, SUPPORT y GOVERNANCE se ejecutan antes de entregar (resultado en el informe de la entrega). La suite completa no se ejecutó en esta rama.
