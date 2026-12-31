# Especificación: volver a algo que funcionaba y preparar una publicación limpia

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con herramientas para personas no técnicas, brechas 4 y 6.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

Una persona que no conoce el control de versiones no tenía forma de volver a algo que funcionaba: había una copia de la página, pero ninguna orden para recuperarla. Para publicar tenía que adivinar qué archivos no debía subir.

## 2. Requisitos y criterios de aceptación

### RF-001 Guardar puntos

- **CA-001-01** Se guarda un punto antes de construir y otro al terminar cada tarea, y la persona puede guardar uno cuando quiera. No poder guardarlo se avisa y no detiene la construcción. Sin cambios no se crea otro.
- **CA-001-02** Funciona con y sin repositorio, y en ningún caso cambia la rama, lo preparado para confirmar ni las confirmaciones.
- **CA-001-03** No se guardan secretos (por nombre o por contenido), archivos de entorno, bases de datos, dependencias, carpetas generadas, lo que el repositorio ignora ni los archivos del asistente o de Fragua. Lo que queda fuera se apunta con su motivo.
- **CA-001-04** El espacio está limitado: al llegar al tope se quitan los puntos más antiguos, primero los automáticos, y nunca los dos últimos.

### RF-002 Ver los puntos

- **CA-002-01** Una orden lista los puntos con número estable, fecha y descripción, y marca el que coincide con lo que hay. Incluye las copias de la página que ya existían.

### RF-003 Volver

- **CA-003-01** Tras dos cambios se vuelve al primero con una orden y una confirmación. Antes se enseña qué vuelve, qué aparece y qué se quita, y se guarda el estado actual; se puede deshacer igual.
- **CA-003-02** Solo confirma una persona en su terminal, con un código. Un asistente, un guion o la integración continua ven los cambios y no pueden aplicarlos.
- **CA-003-03** No se revierten las aprobaciones, el registro ni la configuración de Fragua. Las tareas terminadas después de ese punto siguen dadas por hechas, y se dice.
- **CA-003-04** Lo que no se guardó, entonces o ahora, no se toca y se nombra.

### RF-004 No perder trabajo

- **CA-004-01** Si el proceso muere en cualquier momento, la siguiente orden de Fragua deja los archivos como estaban antes de empezar.
- **CA-004-02** Si un archivo no se puede cambiar (abierto en otro programa, disco lleno), se deshace en el momento.
- **CA-004-03** Lo que cambió otra persona o programa durante la vuelta o después de un corte no se pisa.
- **CA-004-04** Un punto dañado, manipulado o de otro equipo no se usa.

### RF-005 Preparar la publicación

- **CA-005-01** Una orden deja una carpeta fuera del proyecto sin archivos de Fragua, del asistente ni del repositorio, sin archivos de entorno ni secretos.
- **CA-005-02** Con un secreto o un error de los que Fragua ya detecta, se niega, dice archivo y línea sin enseñar el valor, y no deja ninguna carpeta.
- **CA-005-03** No sobrescribe una carpeta que no preparó, ni una suya que alguien cambió.

### RF-006 Pasos siguientes

- **CA-006-01** Enseña los pasos de al menos dos servicios según lo que se publica, con enlace a su documentación oficial y la fecha en que se leyó. Fragua no publica.

## 3. Decisiones

- **Puntos automáticos:** sí. Sin ellos, quien no conoce la orden no tendría a qué volver.
- **Alcance de la vuelta:** los archivos del proyecto. Los datos de la aplicación guardados en una base de datos no vuelven atrás; los que guarde en archivos de texto del proyecto, sí, y salen en la lista previa.
- **Corte a mitad:** se deshace en vez de terminar, porque el estado anterior es el que la persona conocía.

## 4. Fuera de alcance

- Recuperar puntos en otro equipo.
- Garantías ante un corte de luz: los contenidos no se fuerzan al disco uno a uno.
- Publicar, crear cuentas o configurar servicios.
