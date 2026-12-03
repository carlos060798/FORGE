# Verificación: la raíz hallada por marcas no desprotege la carpeta de trabajo

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20. **Retrospectiva** (la especificación se escribió después del código, commits `9987e5f` y `f1c0157`) y **no es una revisión independiente**.
> Pruebas: `tests/guardian-cierre-de-seguridad.test.js`, bloque «la raíz hallada por marcas no desprotege la carpeta desde la que se trabaja». Las tres se ejecutaron el 2026-12-03: pasan.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | «escribir el registro de hooks de la carpeta de trabajo se bloquea aunque la raíz por marcas sea un ancestro» |
| CA-001-02 | Hecho | «y lo crítico del ancestro sigue bloqueado desde la subcarpeta (lo que ya cubría la raíz por marcas)» |
| CA-001-03 | Hecho | «control: una escritura ordinaria en la carpeta de trabajo pasa» |
| CA-001-04 | Sin prueba propia; comprobado a mano | El 2026-12-03 se evaluó la escritura del registro de protecciones desde una subcarpeta sin marcas: salió con 2 y no apareció nada en la carpeta de trabajo |
| CA-001-05 | Parcial | La primera parte la cubren las dos primeras pruebas; que la memoria no haga segunda lectura solo está en el código (`cli/comandos/guardian.js`) |

## Sin hacer o sin comprobar

- Los límites del apartado 4 de la especificación. En la misma comprobación a mano, el bloqueo de la segunda lectura tampoco dejó anotación en la carpeta superior.
- Sin probar en otro sistema ni dentro de una herramienta real.
- La corrección lanza el guardián dos veces cuando la primera lectura deja pasar y las dos raíces difieren; no se midió el coste.
