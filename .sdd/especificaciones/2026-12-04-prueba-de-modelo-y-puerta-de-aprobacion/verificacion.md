# Verificación: la prueba de modelo vuelve a funcionar con la puerta de aprobación

> Fecha: 2026-12-02 (sesión de integración) · Spec en **borrador**, sin aprobar · Rama `trabajo/arquitecto`
> Ejecutado con el aislamiento real (Docker 29.7.2, Windows), cada archivo aislado.

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001 la prueba de modelo termina en revisión pendiente, no en el rechazo de la puerta | Hecho | `tests/probar-modelo.test.js` «con el proveedor de pruebas y Docker produce un informe…»: en rojo en la base (salida 1), en verde ahora (5 de 5 con el aislamiento real) |
| CA-002 el informe dice que la aprobación se omitió | Hecho | `tests/probar-modelo.test.js` «CA-002 el informe dice…» (en rojo antes del código) |
| CA-003 una ejecución normal sin spec aprobada sigue rechazándose | Hecho, sin cambios | La puerta no se tocó; lo cubren `tests/aprobacion-verificable.test.js` y `tests/aprobaciones-identidad.test.js` (**no se volvieron a ejecutar en esta sesión**) |

## Las otras cinco pruebas con el mismo motivo: defectos de las pruebas

| Prueba | Qué se hizo | Resultado aislado |
|---|---|---|
| `tests/api-http.test.js`, 4 casos con el aislamiento real | El proyecto de prueba lleva la aprobación legítima de prueba (`tests/helpers-spec-aprobada.js`) | 33 de 33 |
| `tests/sandbox-runtime.test.js` CA-004-02 real | Igual | 6 de 6 de los casos «real» |

## Qué queda abierto

- **D2 está sin ratificar**: la prueba de modelo usa la omisión explícita de la ejecución sobre su proyecto desechable. Si el dueño prefiere otra vía, se cambia.
- No se ha ejecutado la prueba de modelo con un modelo de pago.
