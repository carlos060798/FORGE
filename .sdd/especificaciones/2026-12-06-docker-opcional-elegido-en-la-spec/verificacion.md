# Verificación: aislar las pruebas es opcional

> Autoevaluación de Claude, 2026-12-03. Sin revisión independiente. La spec sigue en borrador.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/pruebas-en-tu-equipo.test.js`. Que un asistente haga la pregunta no se ha probado con un modelo |
| CA-001-02 | Parcial | Se prueba la frase y que la orden la usa; la aprobación en terminal real no se automatiza |
| CA-002-01 | Con prueba | Ciclo completo con el proveedor de pruebas, sin Docker, en Windows. **Sin probar con un modelo real** |
| CA-002-02 | Con prueba | Credenciales, copia y tiempo máximo, en Windows |
| CA-003-01 | Con prueba | |
| CA-003-02 | Con prueba | |
| CA-003-03 | Con prueba | Modo `mvp` |
| CA-003-04 | Con prueba | |
| CA-003-05 | Con prueba | |
| CA-004-01 | Con prueba | Evento `custom` con `aviso: aislamiento_local` (el contrato publicado no cambia) y línea de estado |

## Límites

- La copia vive dentro del proyecto para encontrar sus dependencias subiendo carpetas. Proyectos que no resuelvan así sus dependencias pueden fallar.
- En Windows, un proceso que la prueba deje suelto tras terminar con normalidad puede seguir vivo.
- La medición por mutación en el equipo no se ha comparado con la de Docker.
- Python y Go en el equipo: sin probar.
- Algunos mensajes de fallo de infraestructura del ciclo siguen diciendo «entorno aislado».
- Linux y macOS: sin probar.
