---
spec_id: 2026-12-04-verificar-rojo-verde
fecha_verificacion: 2026-12-02
veredicto: CUMPLE  # spec en borrador
---

# Verificación: rojo y verde en la misma ejecución (C-04)

Pruebas: `tests/verificar-rojo-verde.test.js` (6, Docker falso), vistas en rojo antes del código. Regresión sin fallos: `verificar`, `verificar-mutacion`, `verificar-cambios`, `garantia-evidencia`, `mcp-verificar`, `puertas-verificar` (122 pruebas).

| CA | Prueba | Estado |
|---|---|---|
| CA-001 | dos ejecuciones en la misma orden; `src/calc.js` revertido, `src/nuevo.js` quitado; el proyecto real no cambia | verificado |
| CA-002 | pruebas que pasan sin el cambio ⇒ `falla` (1) con «también pasan»; sin código cambiado ⇒ `falla` | verificado |
| CA-003 | bloque `rojoVerde` en el JSON y línea «Rojo→verde: comprobado» en el texto | verificado |
| CA-004 | `--registrar --rojo-desde` ⇒ `G2` y `honestidad.rojo_verde: comprobado`; sin la opción ⇒ `G1`. El hecho sale de un `WeakSet` interno de `core/verificar/index.js`, no del resultado | verificado |
| CA-005 | referencia inexistente y combinación con `--comprobar-evidencia`: código 1, ninguna ejecución | verificado |

**Con Docker real (2026-12-02, a mano):** proyecto Node con un fallo corregido desde el tag `base`: `PASA`, «Rojo→verde: comprobado contra base (rojo: falla; revertidos: src/calc.js)», «Garantía: G2 aislado», salida 0, 43 s.

Límites: archivos de producción borrados desde la referencia no se restauran; contenido original leído como UTF-8 (binarios no soportados); más de 200 archivos modificados ⇒ no concluyente. CA-003-03 de `nivel-de-garantia-en-evidencia` pide además que el informe G2 referencie al G0 anterior por `anterior`: el encadenamiento existente lo hace con el último informe, no se añadió referencia específica al informe G0.
