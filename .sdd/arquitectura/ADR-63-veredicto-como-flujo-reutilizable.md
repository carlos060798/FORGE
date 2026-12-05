# ADR-63: El veredicto en integración continua es un flujo reutilizable que copia Fragua en un commit fijo

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Aceptada por el dueño en conversación el 2026-12-03 («recomendaciones», sobre el plan de cierre); anotada por Claude.
> Fecha: 2026-12-02
> Spec relacionada: 2026-12-04-veredicto-en-solicitudes-de-cambio
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

`fragua verificar` ya da un veredicto aislado y sin modelo. Para que una solicitud de cambio lo reciba hace falta llevarlo a la integración continua sin que el código ajeno se ejecute en la máquina del ejecutor, sin secretos, y con el paquete todavía sin publicar (brecha G-03).

## Decisión (propuesta)

1. Un flujo de GitHub Actions llamable (`workflow_call`) en este repositorio. El proyecto que lo usa lo fija a un commit.
2. El flujo copia dos árboles: el proyecto y Fragua en el commit que se le pasa (`fragua-ref`, obligatorio, 40 caracteres). En el ejecutor solo se instalan las dependencias de producción de Fragua, sin guiones.
3. La lógica vive en un guion (`scripts/verificar-en-ci.mjs`) probado en local; el archivo de flujo no decide nada. Las entradas pasan por variables de entorno.
4. El éxito exige código 0 y veredicto `pasa` a la vez; lo ilegible o contradictorio falla.
5. Solo lectura, sin secretos, sin comentar en la solicitud: el resultado va al resumen, a las salidas y a un artefacto.

## Alternativas consideradas

- **A. Instalar `fragua` desde el registro de paquetes**: es la forma preferible cuando exista la publicación; hoy no la hay.
- **B. Acción compuesta**: evitaría repetir el commit (recibe su propia copia del repositorio), pero obliga a quien la usa a escribir el trabajo entero y a acertar con los permisos y la copia del proyecto. Puede añadirse sobre el mismo guion.
- **C. Deducir el commit desde el contexto del flujo llamado**: no se ha podido comprobar sin subirlo; se prefiere la entrada explícita.
- **D. Comentar el resultado en la solicitud**: exige permiso de escritura y no funciona igual desde bifurcaciones.

## Consecuencias

- El commit se escribe dos veces y pueden quedar distintos; el que juzga es `fragua-ref`.
- Depende de GitHub Actions; otras plataformas pueden llamar al mismo guion, sin probar.
- La dependencia obligatoria del SDK de un proveedor se instala en el ejecutor aunque no se use (brecha C-10).
- El veredicto no resiste a una solicitud que debilite sus pruebas o el propio flujo: se declara en la documentación y se mitiga con la protección de ramas del proyecto.

## Cumplimiento de la constitución

Principios V (el código ajeno solo corre aislado), VI (decide el código de salida) y XI (la ejecución real en GitHub queda declarada como sin comprobar). Sin dependencias nuevas; las acciones van fijadas por commit.
