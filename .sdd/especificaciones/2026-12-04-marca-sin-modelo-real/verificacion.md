---
spec_id: 2026-12-04-marca-sin-modelo-real
fecha_verificacion: 2026-12-02
veredicto: CUMPLE  # spec en borrador
---

# Verificación: marca legible «sin modelo real» (C-03)

Pruebas: `tests/marca-sin-modelo-real.test.js` (5), vistas en rojo antes del código. Sin regresión en `stub-explicito`, `garantia-evidencia`, `api-http`, `orchestrator-runner`.

| CA | Prueba | Estado |
|---|---|---|
| CA-001 | evidencia con proveedor `stub`: `registro.sinModeloReal: true`, `G0`, y la primera línea de `textoDelResultado` lleva «SIN MODELO REAL / NO REAL MODEL»; sin stub, ni campo ni marca | verificado |
| CA-002 | respuestas por defecto del stub: texto con la marca en la primera línea; IR JSON con `sin_modelo_real: true` | verificado |
| CA-003 | `MARCA_SIN_MODELO_REAL` en `core/modos/garantia.js`, usada por el banner de `engine-cli`, el stub y el texto de `verificar` | verificado |

Límite: `fragua verificar` no llama a ningún modelo, así que por la CLI la marca solo aparece si quien registra pasa `modelos` con stub (hoy ningún camino real lo hace; ver verificación de `stub-explicito`). Las respuestas de guiones (`FORGE_STUB_GUION`) no llevan marca: las escribe la prueba.
