# Verificación: el informe de entrega no termina bien si no se puede entregar

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20. La hizo quien escribió el cambio: **no es una revisión independiente**.
> Pruebas en `tests/informe-entrega.test.js` (28 en verde), sin Docker real.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | «pasa y con aprobación comprobable: 0, sin impedimentos y sin nada en errores»; con la orden real y el Docker falso, «verificar --registrar con el Docker falso y después el informe» |
| CA-001-02 | Hecho | «pasa sin aprobación: 1, …» y «una aprobación solo declarada no vale» |
| CA-001-03 | Hecho | Las cuatro pruebas «con aprobación y …» y las de «nunca dice que pasó» |
| CA-001-04 | Hecho | «con el proveedor de pruebas no sale con 0 aunque pase y esté aprobado» |
| CA-001-05 | Hecho | «pasa sin aprobación: 1, el informe sale y se guarda igual, y la orden dice por qué» |
| CA-001-06 | Hecho | Las pruebas anteriores sobre el texto del informe siguen sin cambios en lo que comprueban |
| CA-001-07 | Hecho | «la referencia, la cadena de evidencia y el contrato publican la tabla» |

## Interpretación que conviene que el dueño confirme

La decisión habla de «no hay aprobación o el veredicto no permite entregar». Se incluyó como impedimento lo hecho con el proveedor de pruebas, porque el propio informe dice que no sirve como evidencia de una entrega.

## Sin hacer o sin comprobar

- No se probó con una aprobación hecha en un terminal por una persona: las pruebas escriben el registro firmado con la función que usa esa orden.
- No se ejecutó con Docker real ni la suite completa.
- La aprobación del dueño de esta especificación.
