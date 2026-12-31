# Especificación: los borrados de datos los decide una persona

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Relacionada con: `2026-11-06-guardian-endurecido`, `2026-12-28-beta4-tanda-4`
> Origen: brecha B6 del inventario interno del 2026-12-29.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

El asistente puede equivocarse y borrar datos que no se recuperan. El guardián ya detenía el borrado de archivos importantes, pero dejaba pasar sin decir nada el de volúmenes, repositorios, bases de datos y recursos remotos. Vaciar o borrar una tabla solo daba un aviso que casi nadie ve. A la vez avisaba al buscar esas palabras en el código o al escribirlas en una migración.

## 2. Decisiones

| Grado | Qué se hace | Cuándo |
|---|---|---|
| Irreversible | Lo decide la persona: se le pregunta donde la herramienta lo permite; si no, se bloquea | volúmenes, bases de datos y tablas enteras, filas sin una condición que las acote, repositorios, recursos de la nube, peticiones de borrado a un servidor ajeno, cambios apartados y archivos sin versionar |
| Acotado | Se avisa | filas que cumplen una condición; datos de prueba |
| Normal | No se dice nada | buscar o documentar esas palabras, escribirlas en una migración, parar los contenedores sin sus volúmenes, el servidor del propio equipo |

Borrar una base o un esquema enteros sigue bloqueado sin preguntar, como antes.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Una orden conocida que borra datos sin vuelta atrás no se ejecuta sin que la persona lo decida, escrita con opciones largas o cortas, encadenada, dentro de otra orden o de un contenedor, y en las terminales de tipo Unix y PowerShell.
- **CA-001-02** Lo mismo con las sentencias que recibe un cliente de base de datos, por su opción, como argumento o por la entrada.
- **CA-001-03** El mensaje dice qué se perdería y cómo seguir sin perderlo.
- **CA-001-04** Borrar filas con una condición avisa y no se detiene.
- **CA-002-01** El trabajo normal no se detiene. Se mide con los casos permitidos del banco del guardián, las órdenes de la documentación y una lista nueva de trabajo corriente: cero falsas alarmas.
- **CA-002-02** Ninguna orden que antes se detenía deja de detenerse.
- **CA-002-03** Una orden enorme o con envoltorios repetidos no agota el tiempo ni la memoria del guardián.

## 4. Fuera de alcance

- Garantizar que ningún borrado escape: es una lista de órdenes conocidas y una red de seguridad frente a errores. No sustituye a las copias de seguridad ni a los permisos.
- Hacer efectiva la lista declarativa de confirmaciones de la configuración del proyecto.
- Juzgar el contenido de los archivos que ejecuta otra orden o las consultas que recibe una herramienta externa.
- El bloqueo anterior al escribir el borrado de una base de datos entera en un archivo de texto, que otra especificación fijó a propósito.
