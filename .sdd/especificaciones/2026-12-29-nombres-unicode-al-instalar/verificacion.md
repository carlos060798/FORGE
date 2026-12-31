# Verificación: instalar órdenes cuyo nombre lleva tildes o eñes

Autoevaluación del 2026-12-29 en Windows 11, sin revisión independiente. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/e2-13-ciclo-instalacion.test.js` | Con el paquete real extraído y el nombre pasado a la forma descompuesta |
| CA-001-02 | Sí, la misma | |
| CA-001-03 | Sí, la misma y `tests/nombres-unicode.test.js` | |
| CA-001-04 | Sí | Se quita la pieza del paquete y el resumen lo dice |
| CA-001-05 | Sí | La prueba escribe ella misma el nombre descompuesto; no depende de `tar` |

No se hizo: ejecutarlo en macOS ni en Linux. La prueba del ciclo ya no fija el idioma al extraer; que eso baste en macOS lo dirá la integración continua.
