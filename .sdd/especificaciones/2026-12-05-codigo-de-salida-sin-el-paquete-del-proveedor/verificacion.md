# Verificación: al proveedor sin su paquete opcional se le da el código de «sin proveedor utilizable»

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20. **Retrospectiva** (la especificación se escribió después del código, commits `fb6074e` y `fbd01a9`) y **no es una revisión independiente**.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | `tests/sdk-anthropic-opcional.test.js` «con clave y sin el paquete opcional, la comprobación previa da el código de «proveedor no configurado» (12) y el mensaje dice cómo instalarlo» |
| CA-001-02 | Sin prueba propia; comprobado a mano | Las pruebas cubren la función, no su llamada desde las órdenes. El 2026-12-03, con un cargador que simulaba el paquete ausente y una clave falsa, `run` y `resume` salieron con 12 y el mensaje, y no crearon ningún archivo en el proyecto |
| CA-001-03 | Hecho | `tests/sdk-anthropic-opcional.test.js` «con el paquete presente, o con un proveedor que no lo necesita, no hay nada que decir» |
| CA-001-04 | Hecho | `tests/sdk-anthropic-opcional.test.js` «un fallo distinto al cargar el cliente no se traduce: se propaga» |
| CA-001-05 | Hecho | `tests/sdk-anthropic-opcional.test.js` «sin clave: ErrorClaveAusente en las dos vías, sin intentar cargar el SDK»; `tests/stub-explicito.test.js`, la prueba de las órdenes «con Anthropic elegido y sin clave sale con 6, antes de Docker y sin tocar el estado (CA-001-01)» |
| CA-001-06 | **Parcial** | `docs/referencia-cli.md` nombra las dos causas. La fila del 12 en `commands/sdd.implementar.md` solo habla de «no hay proveedor configurado ni credenciales» y manda decir las formas de elegirlo, que no es el remedio cuando falta el paquete. **No se corrigió** |

## Sin hacer o sin comprobar

- No se desinstaló el paquete de verdad: la carpeta de dependencias es compartida. La ausencia está simulada, en las pruebas y en la comprobación a mano.
- La ratificación del apartado 3 de la especificación.
