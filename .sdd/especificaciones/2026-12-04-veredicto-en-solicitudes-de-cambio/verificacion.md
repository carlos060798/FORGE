# Verificación: el veredicto de verificación en las solicitudes de cambio

> Fecha: 2026-12-02. Equipo: Windows 11, Node 24.20, Docker Desktop 29.7.2. Escrita por quien implementó; **no es una revisión independiente**.
> Pruebas: `tests/verificar-en-ci.test.js` (14 con `FORGE_TEST_DOCKER=1`).

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho en la forma del archivo | Prueba sobre el texto del flujo. La llamada desde otro repositorio **no verificada** |
| CA-001-02 | Hecho en la forma del archivo | Prueba sobre el texto del flujo |
| CA-001-03 | Parcial | Pruebas de que ninguna expresión va pegada en una orden, de que solo se instala el marco y de que el guion neutraliza la salida. El aislamiento es el de `fragua verificar`, ya probado aparte. En GitHub no verificado |
| CA-002-01 | Hecho | Pruebas con Docker falso; con Docker real, pasa y falla |
| CA-002-02 | Hecho en el guion | Pruebas con archivos temporales en lugar de los del ejecutor. La subida del informe no verificada |
| CA-002-03 | Hecho en el guion | Prueba con salida hostil. Cómo lo interpreta GitHub no verificado |
| CA-003-01 | Hecho | Pruebas, incluida una unión a una carpeta de fuera |
| CA-003-02 | Hecho en el guion | Prueba de los argumentos. Una medición por mutación real sobre una solicitud no verificada |
| CA-004-01 | Hecho | `docs/verificar-en-ci.md` y prueba |

El archivo de flujo pasa `actionlint` 1.7.7 (ejecutado en un contenedor) sin avisos.

## Sin hacer o sin comprobar

- **Nunca se ha ejecutado en GitHub Actions** (no se ha subido nada).
- Solicitudes desde bifurcaciones, tiempos, y repositorios de Python, Go o Rust dentro del flujo.
- El guion con Docker real en Linux.
