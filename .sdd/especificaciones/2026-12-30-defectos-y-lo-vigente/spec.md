# Especificación: arreglar un defecto sin papeleo y saber qué hace hoy el sistema

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-30
> Origen: comparación con otras herramientas (brechas P9 y P13).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. La decisión que choca con la constitución está en ADR-102, en propuesta.

## 1. Contexto y motivación

Arreglar un fallo pequeño pide hoy lo mismo que construir algo nuevo: especificación, plan y tareas. Quien programa acaba saltándose Fragua, y no queda dicho qué fallaba ni qué prueba lo vigila.

Cada especificación cuenta un cambio. Con varias terminadas, nadie sabe qué hace hoy el sistema sin leerlas todas, y dos pueden decir cosas contrarias sin que se note.

## 2. Criterios de aceptación

### HU-001 Un defecto, un documento y una firma

- **CA-001-01** Con una frase queda escrito un documento corto: qué pasa, qué debería pasar y desde qué punto del historial se compara. No pide plan ni tareas.
- **CA-001-02** El defecto solo se cierra si una prueba lo reproduce: falla con el código de antes y pasa con el corregido, demostrado con el mismo examen que cualquier otro cambio. Sin eso no se cierra.
- **CA-001-03** Los veredictos, los avisos graves y quién puede aceptarlos son los de siempre.
- **CA-001-04** La firma es de una persona, en su terminal y con un código. Un agente puede dejarlo todo hecho menos eso, y al firmar no se repite lo ya comprobado si nada cambió.
- **CA-001-05** Queda una constancia corta que enlaza el defecto, las pruebas que lo demuestran y el cambio.
- **CA-001-06** Si el cambio deja de ser un defecto (muchos archivos o líneas, dependencias nuevas, varios requisitos), se dice por qué, se propone la ruta normal y no se cierra como defecto.
- **CA-001-07** Falta algo por aclarar en el documento: no se cierra, y se dice qué.
- **CA-001-08** El trabajo en curso de otra especificación no cambia, y firmar un defecto no autoriza a construir nada.

### HU-002 Qué hace hoy el sistema

- **CA-002-01** Hay una sola descripción de lo que rige hoy, por áreas, compuesta a partir de las especificaciones cerradas y firmadas. Se actualiza al cerrar una.
- **CA-002-02** Una especificación puede cambiar o retirar un requisito de otra. Lo cambiado y lo retirado dejan de aparecer como vigentes.
- **CA-002-03** Cada requisito dice de qué especificación viene.
- **CA-002-04** Dos especificaciones que cambian lo mismo, que se cruzan o que nombran algo que no existe son un conflicto: se enseñan las versiones y ninguna gana sola.
- **CA-002-05** Dos requisitos muy parecidos y distintos en la misma área se señalan como posible contradicción, sin afirmarlo.
- **CA-002-06** Nunca aparece como vigente lo que está en borrador, sin firmar, cerrado a la fuerza o cambiado después de cerrarse. Se dice qué quedó fuera y por qué.
- **CA-002-07** Se puede volver a componer y da lo mismo. Se puede comprobar que está al día, también en integración continua, con un código distinto de cero si no lo está.
- **CA-002-08** Antes de firmar se puede ver cómo quedaría lo vigente con una especificación todavía en borrador, sin escribir nada.

## 3. Fuera de alcance

- Impedir que una persona o su asistente editen el código antes de tener la prueba: se impide cerrar, no escribir.
- Saber si la prueba mide justo el defecto descrito: lo mira la persona al firmar.
- Decidir quién tiene razón en un conflicto.
- Demostrar en integración continua que una firma es auténtica: la clave está en el equipo de quien firmó.
- Incorporar las especificaciones de este repositorio: ninguna está cerrada con firma.
