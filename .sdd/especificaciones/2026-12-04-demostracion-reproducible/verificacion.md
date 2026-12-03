# Verificación: demostración reproducible

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Equipo: Windows 11, Node 24.20.0, Git Bash, Docker Desktop 29.7.2. Rama `trabajo/docs` (base `c43bb6d`).

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 camino completo con código 0 | **Tiene prueba** y comprobado una vez en real | `tests/demostracion.test.js` con Docker falso. Con Docker de verdad, el guion ejecutado directamente (`--sin-preguntas`) terminó con código 0 en 399 s: ciclo en éxito en 322 s, mutación 5 de 5, `verificar --registrar` y `--comprobar-evidencia` correctos |
| CA-001-02 dice que no hay modelo | **Tiene prueba** | misma suite |
| CA-001-03 enseña el rechazo sin aprobación | **Tiene prueba** | misma suite |
| CA-001-04 sin terminal no crea aprobación y queda el evento | **Tiene prueba** | misma suite |
| CA-001-05 con persona no fuerza nada | **Parcial** | La persona se sustituye por un programa de prueba que registra la aprobación. **No se ha ejecutado con un terminal real y una persona tecleando el código** |
| CA-002-01 sin entorno aislado, código 4 | **Tiene prueba** | misma suite, con la orden de Docker fuera del PATH |
| CA-002-02 carpeta con contenido rechazada | **Tiene prueba** | misma suite |
| CA-002-03 estado del usuario en carpeta temporal | **Tiene prueba** | misma suite |

## Lo que pasó y conviene saber

- La prueba con Docker de verdad (`FORGE_TEST_DOCKER=1`) **falló una vez**: tardó 52 minutos y el proceso hijo no devolvió código (se agotó su tiempo), con otro agente usando Docker a la vez; la última salida era la del ciclo. La ejecución directa posterior del mismo guion terminó bien. La causa del primer intento **no se confirmó** y la prueba con Docker no se repitió.
- Hallazgo en el motor, no corregido aquí: `run --force` desde una etapa anterior a `plan` se ejecuta sin dejar ningún evento de ejecución forzada (la puerta de aprobación no actúa en esas etapas). Por eso la demostración avanza con `step --force --motivo` antes de ejecutar.
- Sin probar en Linux ni en macOS.
