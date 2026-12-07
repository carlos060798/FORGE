# ADR-73: Las historias de la especificación se crean como incidencias de GitHub, sin actualizarlas

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-integraciones-gitlab-jira-historias
> Autor: Claude (pendiente de aceptación por el dueño)
> Enmienda: ADR-22 (el conjunto de operaciones de las integraciones deja de ser solo leer, comentar, proponer y comprobar alcance)

## Contexto

Las historias de una especificación se copian a mano a las incidencias del equipo. Publicarlas es una escritura nueva en una plataforma: necesita las mismas barreras que las demás y no puede duplicar, porque la API de incidencias de GitHub no documenta una clave de idempotencia.

## Decisión (propuesta)

1. `fragua integraciones historias <especificación>` simula: solo lee. `--preparar` deja en la cola exactamente las incidencias que faltan; se crean con `aprobar --huella`, como cualquier publicación.
2. Dos operaciones fijas en un módulo aparte del puerto común (`proveedores/github-historias.js`): comparar y crear. Se auditan como `comparar_historias` y `crear_historias`. Ningún modelo las tiene como herramienta.
3. Crear exige el modo `proponer`, `FRAGUA_INTEGRACIONES_ESCRITURA=github` en el entorno de la persona y el destino en la lista.
4. La identidad de una historia es una marca oculta con la especificación y su identificador. Cuenta si la puso la cuenta del token o un propietario, miembro o colaborador. Se revisan todas las incidencias, abiertas y cerradas; si no se puede, o no se sabe de quién es el token, no se crea ninguna.
5. Fragua no actualiza, cierra ni borra incidencias. Si una difiere, lo dice.
6. Una tanda de creaciones cuenta como una operación en el tope; su tamaño está acotado a 50.

## Alternativas consideradas

- **Buscar la marca con la búsqueda de GitHub**: el índice llega con retraso y dos ejecuciones seguidas duplicarían.
- **Guardar en el repositorio qué número tiene cada historia**: un archivo del árbol lo controla quien escribe el repositorio, y otra copia del proyecto no lo tendría.
- **Actualizar las incidencias cuando cambia la especificación**: pisaría lo que el equipo escriba en ellas. Queda para una decisión del dueño.
- **Un modo propio, entre `comentar` y `proponer`**: crear incidencias necesita menos permiso en GitHub (Issues) que proponer cambios. Se reutiliza `proponer` para no añadir un quinto modo; queda como decisión del dueño.

## Consecuencias

- Dos personas que aprueben a la vez desde equipos distintos pueden duplicar: el candado es local.
- Si GitHub no presenta como miembro a quien creó una incidencia (por ejemplo, pertenencia privada a la organización), otra persona puede crear una segunda; la comparación la lista como ajena.
- En repositorios con más de 5 000 incidencias y solicitudes de cambio no se puede crear ninguna.
- No se ha probado contra una cuenta real de GitHub.

## Cumplimiento de la constitución

Principios VI (lo que se publica sale de un archivo y de la configuración, no de un modelo) y XI (límites declarados). Sin dependencias nuevas.
