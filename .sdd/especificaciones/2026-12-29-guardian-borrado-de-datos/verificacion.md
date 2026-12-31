# Verificación: los borrados de datos los decide una persona

Autoevaluación del 2026-12-29 en Windows 11, sin revisión independiente y sin modelo. La especificación está sin aprobar. Ninguna orden destructiva se ejecutó: las pruebas la juzgan como texto.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/guardian-borrado-de-datos.test.js` | 91 órdenes que se detienen, con terminal Unix, PowerShell y sin saber cuál es |
| CA-001-02 | Sí | psql, mysql, sqlite3 y otros clientes; por opción, argumento, tubería y documento en línea |
| CA-001-03 | Sí | En el hook real: pregunta donde se puede y bloquea con código 2 donde no |
| CA-001-04 | Sí | Código 0 con aviso |
| CA-002-01 | Sí | 0 detenidas de 105 órdenes de trabajo nuevas, 0 de 19 casos permitidos del banco y 0 de 108 órdenes de la documentación. Es la medida sobre estas listas, no una tasa en uso real |
| CA-002-02 | Parcial | Las pruebas anteriores del guardián pasan; no hay una comparación orden a orden con la versión anterior |
| CA-002-03 | Sí | Se corrigió además un agotamiento de pila anterior con envoltorios repetidos |

No se hizo: pasada completa de la suite, Linux ni macOS, ni una sesión real con un asistente.
