# Verificación: decidir cuando no hay nada que decidir no termina bien

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20. La hizo quien escribió el cambio: **no es una revisión independiente**.
> Orden real en carpetas temporales con el proveedor de pruebas, sin Docker.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | `tests/resume-decision-sin-nada.test.js`, «resume sin registro de una ejecución anterior» |
| CA-001-02 | Hecho | La misma, «resume con todas las tareas terminadas» |
| CA-001-03 | Hecho | La misma, con `continuar`, `abortar` y la opción sin valor |
| CA-001-04 | Hecho | La misma, «sin decisión sigue saliendo con 0» |
| CA-001-05 | Hecho | La misma, «la referencia dice que una decisión sin nada que decidir sale con 1»; `tests/cli-mensajes-veraces.test.js` |

## Sin hacer o sin comprobar

- Por la interfaz de red local (que lanza la misma orden) no se probó este caso.
- No se ejecutó la suite completa.
- La aprobación del dueño de esta especificación.
