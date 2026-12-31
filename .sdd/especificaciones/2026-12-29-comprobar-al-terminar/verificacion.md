# Verificación: comprobar cuando el asistente dice que ha terminado

Autoevaluación del 2026-12-30 en Windows 11 y en Linux (contenedor `node:22`); macOS, sin probar. Sin revisión independiente y sin modelo. La especificación está sin aprobar. Pruebas: `tests/comprobar-al-terminar.test.js`.

**Falta la sesión real.** El gancho se prueba con las entradas que documentan Claude Code y Codex. Ninguna de las dos lo ha lanzado todavía, y no se ha visto cómo sigue el asistente tras una devolución.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 a 06 | Sí | El resultado de las pruebas se simula |
| CA-002-01 a 04 | Sí | |
| CA-003-01 a 03 | Sí | El límite de tiempo se comprueba como dato; no se esperó a que venciera |
| CA-004-01 a 04 | Sí | La persona (terminal y código) se simula |
| CA-005-01 a 05 | Sí | |
| CA-006-01 a 03 | Sí | CA-006-02 ejecuta la orden real y las pruebas de verdad, en el equipo. Con Docker se ejecutó a mano una vez: devolvió el cambio sin prueba (24 s) y calló con ella (50 s) |

Límites:

- Si entre dos turnos se traen cambios de otras personas, se comprueban junto con los del asistente.
- Quien ya ejecuta programas con la cuenta de la persona puede fabricar el permiso: protege de un repositorio ajeno y de descuidos, no de eso.
- El gancho de Codex usa la orden `fragua`: tiene que estar en el `PATH`.
