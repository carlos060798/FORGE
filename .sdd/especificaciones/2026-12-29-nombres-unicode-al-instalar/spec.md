# Especificación: instalar órdenes cuyo nombre lleva tildes o eñes

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Relacionada con: `2026-12-06-quitar-fragua-del-proyecto`
> Origen: brecha B13 del inventario interno del 2026-12-29.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

Un nombre con eñe se puede guardar de dos formas que se ven iguales. Según cómo se extraiga el paquete llega una u otra. Con la segunda, la orden de diseño no se instalaba y la instalación decía que sí.

## 2. Criterios de aceptación

- **CA-001-01** La orden de diseño se instala, como orden y como skill, llegue su nombre en la forma que llegue, y queda escrita siempre en la misma.
- **CA-001-02** Actualizar un proyecto que la tenía en la otra forma no deja dos.
- **CA-001-03** Desinstalar la reconoce en cualquiera de las dos formas y no toca un archivo ajeno con tildes.
- **CA-001-04** El resumen de instalar y de actualizar cuenta lo que quedó en el disco; si falta una pieza del diseño, lo dice con su nombre y qué hacer.
- **CA-001-05** Hay una prueba que reproduce el nombre descompuesto en cualquier sistema.

## 3. Fuera de alcance

- Los nombres que escribe la persona en su propio proyecto.
- Los guiones de mantenimiento del repositorio, que leen una copia de Git.
