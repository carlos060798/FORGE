# Manejo de errores de github-connect

Detalle de la skill `github-connect`: [volver a SKILL.md](../SKILL.md). El guion dice la causa en una línea y sale con el código de la tabla; no lo intentes «arreglar» saltándote la comprobación.

| Mensaje (resumen) | Código | Qué decir y hacer |
|---|---|---|
| Falta `GITHUB_TOKEN` o `gh` no acepta la credencial | 4 | La persona crea un token en https://github.com/settings/tokens y lo exporta en su terminal. No lo pidas en el chat |
| No es un repositorio git, o falta `user.name` / `user.email` | 4 | `git init` y configurar la identidad, con su permiso |
| Un archivo vetado está versionado o en el historial | 1 | Explica que se publicaría: hay que sacarlo, limpiar el historial y cambiar la credencial expuesta |
| Hay un `origin` hacia otra dirección | 1 | Pregunta a qué repositorio quiere subir; no borres el remoto |
| El repositorio ya existe con otra visibilidad | 1 | Elegir otro nombre, o que la persona cambie la visibilidad en GitHub |
| Falló el commit, la creación o el push | 1 | Muestra la salida; si el repositorio quedó creado y vacío, dilo |
| La huella no corresponde | 3 | Algo cambió: enseña la vista previa nueva y vuelve a preguntar |
