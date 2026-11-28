---
spec_id: 2026-11-27-nivel-de-garantia-en-evidencia
fecha_verificacion: pendiente  # falta la verificación independiente
veredicto: PARCIAL  # primera entrega (2026-11-28, rama tmp/modos); lo escribe quien implementa
---

# Verificación: 2026-11-27-nivel-de-garantia-en-evidencia

## Veredicto: **PARCIAL**

Lo escribe quien implementa (rama `tmp/modos`, 2026-11-28); falta la verificación independiente. ADR-28 sigue en propuesta. Todas las pruebas citadas se ejecutaron antes del código y fallaron (módulo `core/modos/garantia.js` inexistente).

Diseño: `core/modos/garantia.js` (puro) calcula el nivel con la regla del mínimo a partir de hechos; `core/modos/evidencia.js` saca los hechos del resultado de `forge verificar` y añade `garantia` y `honestidad` al bloque `evidencia` (`core/evidencia/cadena.js`, `VERSION_EVIDENCIA = 2`). `comprobarEvidencia` rechaza un informe v2 sin `garantia` o con otro valor (hallazgo `garantia`).

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 | ✅ | `tests/garantia-evidencia.test.js` («obligatorio y de la lista cerrada», «sin garantia o con otro valor… no pasa»), `tests/modos-minimos.test.js` (M7 por modo) |
| CA-001-02 | ✅ | `tests/garantia-evidencia.test.js` («alterar garantia rompe la cadena») |
| CA-001-03 | ✅ | `tests/garantia-evidencia.test.js` (informe v1 sin error `garantia`; texto «garantía: no registrada (informe anterior)») |
| CA-001-04 | ✅ | `tests/garantia-evidencia.test.js` (resultado con `garantia: 'G3'` y `rojoVerde: true` sin contenedor ⇒ G1) |
| CA-002-01 | ✅ | `tests/garantia-evidencia.test.js` |
| CA-002-02 | ✅ | `tests/garantia-evidencia.test.js` |
| CA-002-03 | ✅ (regla) | `tests/garantia-evidencia.test.js`. **Consecuencia**: `forge verificar` no comprueba rojo→verde en la misma ejecución, así que hoy registra **G1**, no G2 (el escenario 1 de la spec da G1 hasta que lo haga) |
| CA-002-04 | ✅ | `tests/garantia-evidencia.test.js` (ni con firma asimétrica y CI declaradas; ninguna rama de `core/modos/` devuelve G3) |
| CA-002-05 | ✅ | `tests/garantia-evidencia.test.js` (tabla con todas las combinaciones) |
| CA-003-01 | ⚠️ parcial | Texto G0 sin «aprobado» en es/en (`textoDeGarantia`, `tests/garantia-evidencia.test.js`). **Falta**: prueba sobre las plantillas de informe de `commands/`/`skills/` |
| CA-003-02 | ❌ diferido | Las skills y comandos del anfitrión no dicen todavía «G0 — ejecuta `fragua verificar`» (`GARANTIA_ANFITRION` y el texto existen) |
| CA-003-03 | ❌ diferido | Requiere rojo→verde en `verificar` e imagen; no hecho |
| CA-004-01 | ✅ | `tests/garantia-evidencia.test.js` (`proveedor: stub`, marca «STUB — sin modelo real», G0 con contenedor) |
| CA-004-02 | ❌ diferido | No existe el informe de entrega (spec `informe-de-entrega`) |
| CA-004-03 | — | Fuera de esta spec (spec `stub-explicito`) |
| CA-005-01 | ⚠️ parcial | `evidencia.honestidad`: modo, persona, herramienta (`motor`), proveedor, `no_evaluables`, `bypasses`, firma; un modo ilegible va a `omitidos.modo` (`tests/garantia-evidencia.test.js`). Los bypasses `--force` y `clasico` no los registra `forge verificar` (no existen en esa orden); `stub` y `modo_rebajado` sí |
| CA-005-02 | ✅ | `honestidad.marcas` y el texto del resultado: «firma local, no verificable por terceros» (`tests/garantia-evidencia.test.js`) |
| CA-005-03 | ✅ (regla) | `tests/garantia-evidencia.test.js` («un bypass baja el nivel y queda listado») |

## Decisiones tomadas por delegación (pendientes de ratificar)

1. **Stub con contenedor y pruebas reales = G0** (propuesta de §11).
2. **Todo informe que no produce el motor es G0 por construcción** (propuesta de §9); hoy el único productor de evidencia es `forge verificar --registrar`.
3. **Tope duro en `forge verificar`**: se da por cumplido porque esa orden no llama a ningún modelo.
4. Nombres en inglés: «advisory / local / isolated / third-party verifiable» (los de la spec).
5. El nivel se muestra en la salida de `fragua verificar --registrar`; en `fragua status` no (§11 abierta).

## Lo no verificado

- Ejecución real con Docker (`FORGE_TEST_DOCKER=1`): las pruebas dan el hecho «contenedor» por el campo `imagen` del resultado, como lo rellena `forge verificar`.
- `npm test` completo.
