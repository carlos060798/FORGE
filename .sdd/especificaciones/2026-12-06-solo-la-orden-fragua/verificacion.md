# Verificación: la herramienta se invoca con una sola orden

> Estado: verificación sin aprobar. La spec sigue en borrador. Escrita por quien implementó; **no es una revisión independiente**.
> Equipo: Windows 11, Node 24.20. Rama `pruebas/fragua-5.0.0-beta.1`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 una sola orden declarada | **Tiene prueba** | `tests/solo-la-orden-fragua.test.js`, `tests/integration.test.js` |
| CA-001-02 la ayuda no dice que las antiguas sigan | **Tiene prueba** | `tests/solo-la-orden-fragua.test.js` |
| CA-001-03 ningún texto vigente pide teclear una antigua | **Tiene prueba** | Mismo archivo: busca «orden antigua + subcomando» en lo versionado, salvo la historia |
| CA-001-04 las instrucciones dentro de la herramienta no cambian | **Tiene prueba** | `tests/commands.test.js`, `tests/enrutador-variantes.test.js` |

## No verificado

- Una instalación global real en un equipo que ya tuviera las órdenes antiguas.
- La prueba de CA-001-03 solo halla la forma «orden + subcomando»; una mención suelta en prosa puede escaparse.
- La constitución sigue nombrando la orden antigua (enmienda pendiente, ADR-61).
