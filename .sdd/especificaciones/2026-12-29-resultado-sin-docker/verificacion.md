# Verificación: un resultado útil sin Docker

Autoevaluación del 2026-12-30 en Windows 11 y en Linux (contenedor `node:22`). Sin revisión independiente y sin modelo. La especificación está sin aprobar. Pruebas: `tests/comprobar-sin-aislar.test.js`.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01, 02, 03 | Sí | Ejecuciones reales en proyectos temporales |
| CA-002-01 | Parcial | La persona (terminal y código) se simula: nadie tecleó el código en una ventana real |
| CA-002-02, 04, 05 | Sí | |
| CA-002-03 | Sí | Con una aprobación firmada de verdad en un proyecto de prueba; al cambiar la especificación deja de valer |
| CA-003-01 | Sí | Límite: un programa que escriba dentro de un paquete instalado cambia el del proyecto, porque es un enlace |
| CA-003-02, 03, 04, 07 | Sí | |
| CA-003-05 | Sí, en los dos sistemas | En Linux fallaba con el `sh` de Debian y se corrigió |
| CA-003-06 | Sí, en Linux | Dejaba una carpeta vacía y se corrigió. Windows no entrega señales entre procesos: ahí lo cubre CA-003-05 |

No se hizo: macOS, proyectos Python, Go o de más de un gestor sin aislar, ni una suite completa. En Linux y macOS el número de procesos se cuenta cada segundo: un estallido más corto no se ve.
