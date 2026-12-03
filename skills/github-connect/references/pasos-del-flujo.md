# Pasos del flujo de github-connect

Detalle de la skill `github-connect`: [volver a SKILL.md](../SKILL.md). El único código que ejecuta estos pasos es [el guion](../scripts/github-connect.sh): no copies fragmentos sueltos.

## Antes de la confirmación (solo lee)

1. **Argumentos:** una visibilidad que no sea `private` ni `public` termina con código 2 sin llamar a nada.
2. **Entorno:** `git`, `gh`, `GITHUB_TOKEN`, sesión aceptada, raíz de un repositorio git e identidad configurada (código 4).
3. **Destino:** usuario de GitHub; si hay un `origin` hacia otra dirección, o el repositorio ya existe con otra visibilidad, se para (código 1).
4. **Contenido:** lo versionado y el historial no pueden contener archivos vetados; lo pendiente se lista archivo a archivo, con los excluidos aparte.
5. **Vista previa y huella:** código 3 si no se pasó la huella o no coincide.

## Después de la confirmación

6. **Rama:** se renombra la actual a la rama pedida (sin pisar otra que ya exista).
7. **Commit:** se añaden por nombre solo los archivos listados; si el commit falla, se para sin subir nada.
8. **Repositorio y remoto:** se crea con la visibilidad pedida (`--private` salvo petición expresa) y se añade `origin` si no existía.
9. **Push:** si falla, código 1; el repositorio puede haber quedado creado y vacío, y se dice.
10. **Anotación:** la conexión se escribe en `.sdd/github.yaml`, que no se añade a git.
