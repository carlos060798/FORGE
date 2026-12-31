# Especificación: una sola puerta de entrada y mensajes que entiende quien no programa

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: brechas 2 y 8 de la comparación del 2026-12-29 (atascos A2, A3 y A6).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No cambia ninguna puerta, firma ni comprobación: solo lo que se dice y dónde.

## 1. Contexto y motivación

La guía de inicio promete una orden y una firma. La instalación, el diagnóstico y el estado mandan a otra orden, y la hoja de ruta pide dos firmas. Además, instalar enseña decenas de líneas técnicas y marca como hecho lo que nadie ha comprobado.

La firma única es cierta: la aprobación cubre a la vez la especificación, el plan, las tareas, el proveedor y el tope. Solo hace falta firmar otra vez si después cambia algo de eso.

## 2. Criterios de aceptación

- **CA-001-01** En la ruta guiada, instalar, el diagnóstico (corto y completo), el estado, el programa sin argumentos y la orden de aprobar sin nada que aprobar dan la misma primera orden, y los que hablan de firmas dicen una.
- **CA-001-02** Los documentos de inicio dicen la misma primera orden y el mismo número de firmas que el programa, y una prueba los compara.
- **CA-001-03** Con la preparación completa, una sola aprobación permite pasar de la especificación al plan, a las tareas y a construir. Si algo firmado cambia, se vuelve a pedir.
- **CA-001-04** La ruta técnica conserva sus pasos, sus dos firmas y su detalle.
- **CA-001-05** Quien va a firmar en la ruta guiada sin plan o sin tareas sabe, antes de firmar, que tendrá que hacerlo otra vez.
- **CA-002-01** En la ruta guiada, el resultado de instalar cabe en 15 líneas, en una carpeta vacía y en un proyecto existente, sin palabras internas (MCP, hook, PATH, sandbox, settings). Una opción muestra todo.
- **CA-002-02** Acortar no calla avisos: lo que la persona debe saber o hacer sale en la pantalla corta, y si la instalación no termina bien sale todo.
- **CA-002-03** Una orden desconocida propone la que hace lo que se quería, la más parecida o el siguiente paso real.
- **CA-002-04** Ni instalar ni el diagnóstico ponen la marca de éxito a lo que falta, se omite o no se ha comprobado.
- **CA-002-05** Los documentos de inicio dicen cómo seguir si la terminal de Windows bloquea la orden, sin bajar la seguridad del equipo.

## 3. Fuera de alcance

- Un instalador sin terminal.
- Abrir, publicar o volver atrás.
- Cambiar qué exige cada etapa.
