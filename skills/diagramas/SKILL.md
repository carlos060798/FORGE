---
name: diagramas
description: "Dibuja diagramas como texto Mermaid dentro de Markdown (flujo de usuario con sus finales, estados de una pantalla u objeto, arquitectura y datos), siempre con una versión en texto al lado para quien no ve el dibujo. Úsala al escribir flujos.md, una especificación con pantallas o un plan con componentes o modelo de datos, o cuando la persona pida «hazme un diagrama»."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# Diagramas en Markdown

Un diagrama Mermaid es texto: se versiona, se revisa en un diff y lo dibujan muchos visores de Markdown. No se instala nada: si el visor no lo dibuja, se lee el bloque tal cual y la versión en texto.

## Reglas
1. **Siempre versión en texto** justo debajo, empezando por «En texto:». Es lo que leen quien usa lector de pantalla, quien abre el archivo en una terminal y el anfitrión que no dibuja.
2. Un diagrama, una idea. Si pasa de ~15 nodos, divídelo.
3. Nombres de la persona, no del código: «Confirma el turno», no `POST /turnos/:id`.
4. Identificadores sin espacios ni tildes (`confirma`), etiquetas legibles entre corchetes (`confirma[Confirma el turno]`).
5. Sin colores ni estilos dentro del diagrama: el visor decide; la información nunca depende del color.
6. Sin dependencias: ni librerías, ni generadores, ni servicios de dibujo. Si el proyecto tiene uno sin red, puede añadir la imagen, pero el texto manda.

## Cuándo va cada tipo
| Tipo | Dónde | Palabra de Mermaid |
|---|---|---|
| Flujo de usuario | `.sdd/diseno/flujos.md`, especificación | `flowchart TD` |
| Estados | especificación (pantalla u objeto con vacío, carga, error) | `stateDiagram-v2` |
| Arquitectura | plan | `flowchart LR` (o `sequenceDiagram` para una interacción) |
| Datos | plan (modelo de datos) | `erDiagram` |

## Flujo de usuario (cuatro finales)
Cada flujo termina en **exito**, **error**, **vacio** y **cancelacion**, o lleva `no-aplica: <final> — <motivo>`. Cada final cita su criterio `C-NN`. Plantilla: `plantillas/diseno/flujos.md`.

```mermaid
flowchart TD
  abre([Abre la app]) --> lista[Ve sus notas]
  abre -- no tiene notas --> vacio([vacio: invita a crear la primera · C-04])
  lista --> crea[Escribe una nota]
  crea --> guarda{¿Se guardó?}
  guarda -- sí --> exito([exito: la nota aparece arriba · C-01])
  guarda -- no --> error([error: no se guardó, el texto sigue ahí · C-02])
  crea -- cierra sin guardar --> cancelacion([cancelacion: pregunta si descarta · C-03])
```
En texto: abre la app → si no tiene notas, **vacio** (C-04); si tiene, las ve → escribe una nota → si se guarda, **exito** (C-01); si falla, **error** y el texto se conserva (C-02); si cierra sin guardar, **cancelacion** con pregunta (C-03).

## Estados
```mermaid
stateDiagram-v2
  [*] --> Cargando
  Cargando --> Vacia: sin datos
  Cargando --> ConDatos: llegan datos
  Cargando --> Error: falla la red
  Error --> Cargando: Reintentar
  ConDatos --> Guardando: Guardar
  Guardando --> ConDatos: guardado
  Guardando --> Error: falla
```
En texto: la pantalla empieza **Cargando**; pasa a **Vacia** si no hay datos, a **ConDatos** si llegan o a **Error** si falla la red; desde Error, «Reintentar» vuelve a Cargando; desde ConDatos, «Guardar» pasa por **Guardando** y vuelve a ConDatos o a Error.

## Arquitectura
```mermaid
flowchart LR
  navegador[Navegador] -->|pide la página| web[Servidor web]
  web -->|lee y guarda| datos[(Base de datos)]
  web -->|envía avisos| correo[Servicio de correo]
```
En texto: el navegador pide la página al servidor web; el servidor lee y guarda en la base de datos y envía avisos por un servicio de correo.

## Datos
```mermaid
erDiagram
  PERSONA ||--o{ NOTA : escribe
  NOTA ||--o{ ETIQUETA : lleva
  PERSONA {
    string id
    string nombre
  }
  NOTA {
    string id
    string texto
    datetime creada
  }
```
En texto: una **persona** escribe cero o más **notas**; cada nota lleva cero o más **etiquetas**. Persona: id, nombre. Nota: id, texto, fecha de creación.

## Salida
Bloques ```mermaid con su «En texto:» en el archivo que toque (flujos.md, spec.md, plan.md). Nunca un diagrama sin su versión en texto.
