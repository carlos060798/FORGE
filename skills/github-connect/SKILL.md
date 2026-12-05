---
name: github-connect
description: "Conecta el proyecto a GitHub: vista previa, creación del repositorio (privado salvo que se pida otra cosa), remoto y push inicial, solo tras confirmar. Úsala cuando la persona pida conectar el proyecto a GitHub o guardarlo en un repositorio remoto."
compatibility: "Requiere bash, git (con user.name y user.email configurados), la CLI gh de GitHub, un GITHUB_TOKEN en el entorno y red."
allowed-tools: Bash Read Edit Grep
metadata:
  forge-tools: "[\"Bash\", \"Read\", \"Edit\", \"Grep\"]"
  forge-version: "2.0.0"
  forge-author: "SDD-ES Orchestrator"
---

# GitHub Connect Skill

## Propósito

Crear el repositorio en GitHub y subir el proyecto sin pasos a mano, sin publicar nada que la persona no haya visto antes.

## Antes de publicar: la persona decide

1. Ejecuta el guion **sin** `--confirmar`: muestra qué repositorio se creará, su visibilidad, la rama, los archivos que se añadirán y los que quedan excluidos, y termina con código 3. No crea ni sube nada.
2. Enseña esa vista previa a la persona con sus palabras y pide que lo confirme de forma expresa.
3. Solo entonces repite la misma orden con `--confirmar <huella>`. Si algo cambió entre medias, la huella ya no vale y se vuelve a mostrar la vista previa.

Nunca confirmes por tu cuenta. La huella evita publicar algo distinto de lo que se vio, pero **no es una aprobación registrada**: el guion no puede saber quién escribió la orden.

## Orden

Con el directorio de trabajo en la raíz del proyecto, ejecuta el guion que está en la carpeta de esta skill ([`scripts/github-connect.sh`](scripts/github-connect.sh)):

```bash
bash "<carpeta-de-esta-skill>/scripts/github-connect.sh" --nombre mi-proyecto --descripcion "Qué hace"
```

| Opción | Valor | Si no se indica |
|---|---|---|
| `--nombre` | nombre del repositorio | el de la carpeta |
| `--descripcion` | descripción | «Proyecto creado con Fragua» |
| `--visibilidad` | `private` o `public` | `private` |
| `--rama` | rama que se sube | `main` |
| `--confirmar` | huella de la vista previa | no se publica nada |

También admite la forma posicional: nombre, descripción y visibilidad. Pide `public` solo si la persona lo ha dicho con esas palabras.

| Código | Significado |
|---|---|
| 0 | Completado |
| 1 | Fallo: nada se anuncia como hecho |
| 2 | Uso incorrecto |
| 3 | Pendiente de confirmación (vista previa) |
| 4 | Falta una precondición (git, gh, credencial, identidad o repositorio git) |

La credencial va en el entorno (`GITHUB_TOKEN`). No pidas que la peguen en el chat.

## Qué hace y qué no

- Añade los archivos **por nombre**. Quedan fuera los que parecen secretos (`.env`, claves, credenciales, `forge.config.json`), los que contienen algo con forma de credencial y los de más de 5 MB. Si uno de esos ya está versionado o aparece en el historial, no publica nada.
- Un remoto `origin` hacia otra dirección no se borra; un repositorio que ya existe con otra visibilidad no recibe nada.
- Anota la conexión en su propio archivo, `.sdd/github.yaml` (ejemplo: [`assets/example-config.yaml`](assets/example-config.yaml)). No escribe en el estado ni en la configuración del proyecto.
- La revisión de secretos es una lista corta de nombres y formatos: no sustituye a una revisión, y no inspecciona el contenido de commits anteriores al último.
- No usa la cola de aprobación de las integraciones.

## Detalle

El orden de los pasos, en [`references/pasos-del-flujo.md`](references/pasos-del-flujo.md); qué decir ante cada fallo, en [`references/manejo-de-errores.md`](references/manejo-de-errores.md).

## Integración con SDD-ES

Se invoca desde el PASO 4 de `sdd.constitucion` cuando la persona responde que sí a guardar el proyecto en GitHub. También se puede pedir a mano («conéctame a GitHub»).
