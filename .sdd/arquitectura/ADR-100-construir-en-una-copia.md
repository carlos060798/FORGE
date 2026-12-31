# ADR-100: Dónde está cada cosa cuando se construye en una copia

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-30
> Relacionada con: especificación 2026-12-29-construir-en-una-copia; ADR-66 (la carpeta de estado de la persona)
> Autor: Claude

## Contexto

La persona quiere seguir editando mientras Fragua construye. Hace falta otra carpeta con el código, y decidir dónde viven las
tareas, el gasto, las firmas y la evidencia, que hasta ahora se buscaban junto al código.

## Decisión

1. **La copia es un `git worktree` en una rama propia** (`fragua/copia-<id>`), desde el último commit. Vive en la carpeta de datos
   de la persona (`<datos de Fragua>/copias/<id>/c`), fuera del proyecto: ni Git, ni el editor, ni las pruebas la recorren, y el
   guardián ya protege ese sitio.
2. **`.sdd/` vive solo en el proyecto.** `raizDeCodigo(proyecto)` y `raizDeSdd(copia)` (`core/copia/raiz.js`) son el único sitio que
   responde dónde está cada cosa. Un corte se retoma desde la carpeta de la persona, con el mismo candado y el mismo libro de gasto.
   El `.sdd` que Git ponga en la copia es una foto vieja: leerlo permitiría aprobar con un registro antiguo.
3. **Dos notas selladas** con la clave local dicen qué copia usa el proyecto y de qué proyecto es la copia. Si no cuadran, se para:
   nunca se sigue en la carpeta de la persona sin decirlo.
4. **Fragua guarda en su rama** el resultado de cada tarea, sin ganchos ni filtros del repositorio y sin red. En la rama de la
   persona no hace commits.
5. **Traer compara contenidos** con la huella tomada al crear la copia, no con `git merge`, que ejecutaría filtros y no admite una
   carpeta con cambios. La escritura es la de `fragua volver`: guarda antes lo que hay, es todo o nada y se deshace si se corta.
6. **Traer es la aprobación de unir** y la da una persona. Con pruebas en verde sobre ese mismo contenido basta la orden; si no, un
   código. Descartar pide siempre el código.
7. **Al borrar**, primero la carpeta, quitando los enlaces sin seguirlos, y después el registro de ese worktree en Git. Nunca
   `git worktree prune`, que afectaría a los de la persona.

## Dependencias, archivos ignorados y claves

La copia solo lleva lo que está en Git, menos las claves. Las dependencias instaladas se leen de la carpeta de la persona al montar
el contenedor. Lo que falta se nombra al empezar. Si una prueba necesita un valor secreto, se le da uno de ejemplo en la prueba.

## Alternativas descartadas

- **La copia dentro del proyecto**: las herramientas de la persona la recorrerían, y en Windows alarga las rutas.
- **`.sdd/` en la copia**: dos registros de gasto y de firmas que habría que unir.
- **Un `git clone`**: ocupa más y deja el resultado en otro repositorio.
- **Enlazar `node_modules`**: borrar la copia siguiendo el enlace vaciaría el original. Ya hubo un problema así.
- **`git merge` en la carpeta**: exige confirmar antes o puede dejar marcas de conflicto en archivos de la persona.

## Qué haría falta para que fuera el comportamiento por defecto

Lo decide el dueño. Antes convendría tener:

1. Construcciones reales en copias en Windows, Linux y macOS, también con repositorios grandes.
2. Una salida para quien no usa Git o no tiene commits: hoy se dice y no se construye. Es el caso normal de quien empieza.
3. Decidir qué pasa con lo no confirmado. Hoy no va en la copia, y a quien no hace commits le faltaría casi todo.
4. Probar con personas que no programan que entienden el paso de más: «está hecho, pero falta traerlo».
5. Un cambio mayor en `VERSIONING.md`: los guiones que esperan los archivos en la carpeta dejarían de encontrarlos.

## Consecuencias

- Todo lo que lea `.sdd/` a partir de la carpeta del código tiene que pasar por `raizDeSdd`. Una prueba vigila que una construcción no
  toque el `.sdd` de la copia.
- Con el proyecto en una subcarpeta del repositorio solo se trae lo que cambió dentro de ella.
- Los archivos de Git LFS quedan en la copia como punteros, porque no se ejecutan filtros.
- Si después de construir se edita la copia a mano, sus pruebas dejan de valer y traer pide el código.
