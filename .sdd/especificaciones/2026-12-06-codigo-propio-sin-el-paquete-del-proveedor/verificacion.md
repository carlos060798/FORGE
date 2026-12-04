# Verificación: código de salida propio sin el paquete del proveedor

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20. La hizo quien escribió el cambio: **no es una revisión independiente**.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | `tests/sdk-anthropic-opcional.test.js` «con clave y sin el paquete opcional, la comprobación previa da su código propio (15) y el mensaje dice cómo instalarlo» |
| CA-001-02 | Hecho | `tests/sdk-anthropic-opcional.test.js` «el código propio no lo comparte ninguna otra causa y el de «sin proveedor» sigue siendo 12». Que 13 y 14 los reserve el entorno de ejecución sale de su documentación; no se provocó |
| CA-001-03 | Hecho | `tests/sdk-anthropic-opcional.test.js`, una prueba por orden (`run`, `resume`) con la ausencia simulada |
| CA-001-04 | Hecho | `tests/proveedor-no-configurado.test.js` |
| CA-001-05 | Hecho | `tests/sdk-anthropic-opcional.test.js` «el contrato público, la referencia y la guía de implementar separan el 12 del 15»; la fila G67, en `tests/garantias-documentadas.test.js`; la guía, además, en `tests/implementar-por-motor.test.js` |

## Sin hacer o sin comprobar

- No se desinstaló el paquete de verdad (la carpeta de dependencias es compartida): su ausencia está simulada.
- No se ejecutó la suite completa.
- La aprobación del dueño de esta especificación: la decisión D7 se dio en conversación; el estado sigue en borrador.
