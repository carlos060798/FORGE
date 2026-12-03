# Verificación: evals propias del marco

> Fecha: 2026-12-02. Equipo: Windows 11, Node 24.20, Docker Desktop 29.7.2. Escrita por quien implementó; **no es una revisión independiente**.
> Pruebas: `tests/evals/arnes-evals.test.js`.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | Prueba del conjunto: 31 tareas, origen e instrucciones existentes, agentes, comandos y skills presentes |
| CA-001-02 | Hecho | Solo hay calificadores `estatico` (9) y `ejecucion` (22) |
| CA-001-03 | Hecho | Autocomprobación: 31 de 31 distinguen. Además, los 22 de ejecución comprobados dentro del entorno aislado real (`--autoprueba --aislado`) |
| CA-002-01 | Hecho | Prueba con la línea de órdenes y con la función |
| CA-002-02 | Hecho | Prueba con proveedor de mentira. La reserva usa una estimación de la entrada (3 caracteres por token) |
| CA-002-03 | Hecho | Prueba |
| CA-003-01 | Hecho | Prueba |
| CA-003-02 | Hecho | Pruebas (proveedor caído; entorno que falla a media ejecución) |
| CA-003-03 | Hecho | Pruebas de ruta vetada, salida de la copia y redacción |
| CA-003-04 | Hecho con dobles | La medición manda la ejecución al entorno aislado y se detiene antes de gastar si no está. Una medición con modelo real y Docker real no se ha lanzado |
| CA-004-01 | Hecho | Prueba por la línea de órdenes, sin claves |
| CA-004-02 | Hecho | Prueba |
| CA-004-03 | Hecho | Pruebas |
| CA-005-01 | Hecho | Pruebas |
| CA-005-02 | Hecho | Pruebas |

La medición completa por la línea de órdenes se probó contra un servidor local que imita la API de un proveedor.

## Sin hacer o sin comprobar

- **Ningún modelo real se ha medido.** No existe ninguna línea base. La autocomprobación no dice nada de la calidad de un modelo.
- No se ha visto la salida de un modelo frente a los calificadores: algunos de documentos pueden rechazar redacciones correctas o aceptar flojas. Conviene leer los primeros fallos de la primera medición antes de fiarse de la proporción.
- No se mide el ciclo completo, conversaciones ni trabajo entre roles (ADR-62).
- La estimación de coste por llamada no se ha contrastado con una factura (brecha P-06).
- No se ha ejecutado en Linux (la suite de Linux de esta jornada midió el commit base).
