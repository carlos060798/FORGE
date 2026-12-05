---
spec_id: 2026-12-04-verificar-sin-lenguaje
fecha_verificacion: 2026-12-02
veredicto: CUMPLE  # spec en borrador, pendiente de aprobación del dueño
---

# Verificación: verificar sin lenguaje cubierto (C-09)

Pruebas: `tests/verificar-sin-lenguaje.test.js` (7, con el Docker falso de `tests/fixtures/verificar-docker-falso.mjs`). Se vieron las 7 en rojo antes del código (commit de prueba) y en verde después.

| CA | Prueba | Estado |
|---|---|---|
| CA-001 | sin manifiesto: `veredicto: no_verificable`, código 5, ninguna llamada a «docker» | verificado |
| CA-002 | texto empieza por «NO VERIFICABLE», cita `package.json`, `requirements.txt`, `go.mod`; Ruby se nombra; sitio estático remite a `fragua comprobar-sitio` | verificado |
| CA-003 | `codigoDeSalida('no_verificable') === 5`; fila del 5 en `docs/referencia-cli.md` nombra `verificar` | verificado |
| CA-004 | con `--comando "make test"` tampoco se llama a «docker» | verificado |
| CA-005 | con `--registrar` no se crea `.sdd/verificaciones/` y `registro.error` lo dice | verificado |

Prueba existente cambiada: `tests/verificar.test.js` «lenguaje no admitido» exigía `falla` con 1, que es justo el comportamiento que esta spec corrige; ahora exige `no_verificable` con 5 y conserva «no ejecuta nada».

Límite: Rust tiene ejecutor en `run --motor clasico` pero no imagen de aislamiento en `verificar`: allí también es `no_verificable`.
