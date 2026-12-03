# Verificación: iniciar desde una plantilla deja una configuración válida

> Estado: verificación sin aprobar. La spec sigue en borrador. Escrita por quien implementó; **no es una revisión independiente**.
> Equipo: Windows 11, Node 24.20, Docker disponible. Rama `trabajo/fix-entrega`, a partir de `b043b23`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 válida para la validación y el diagnóstico estricto | **Tiene prueba** | `tests/init-plantillas.test.js`: `init --template` real con las tres plantillas y los dos perfiles, después `config validate` y `doctor --estricto`. Sin Docker, la prueba solo admite ese problema |
| CA-001-02 la plantilla queda y lo demás es del perfil | **Tiene prueba** | Mismas pruebas (nombre del proyecto, agentes y niveles, sección `motor:`, secciones sin repetir) |
| CA-001-03 niveles neutrales | **Tiene prueba** | «CA-001-03» del mismo archivo |
| CA-001-04 agentes activados quedan instalados | **Tiene prueba** | Mismas pruebas, en `.claude/agents/`. Con otras herramientas, no verificado |
| CA-001-05 configuración propia conservada | **Tiene prueba** | «CA-001-05» (una clave cambiada y una sección propia) |

## Cambios que conviene saber

- Las plantillas pedían identificadores de modelos de un proveedor en una forma que ningún lector aplicaba; ahora piden niveles y, al usar la forma de la configuración, los agentes que activan sí se instalan.
- Sale de las plantillas la sección de sesión (su modo no era uno de los documentados) y la clave `proyecto.perfil` (ya está en la configuración del perfil).
- `init --template` sobre un proyecto con configuración ya no la sustituye entera.

## No verificado

- Configuraciones propias escritas de otra forma (en línea, con otra sangría).
- Linux y la suite completa.
