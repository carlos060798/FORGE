# Especificación: que se sepa antes de empezar lo que va a parar

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: dos pruebas de la beta.4 en proyectos nuevos (una API de incidencias y un taller de reservas con facturas).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

En las pruebas, el permiso de gasto de la suscripción se descubrió al ir a construir, después de firmar. Un proyecto en un lenguaje sin verificación no recibió ningún aviso hasta comprobarlo. Un proyecto sin dependencias fallaba por no tener un archivo de dependencias vacío. Y seguir al pie de la letra las instrucciones de diseño producía errores en la comprobación de diseño.

## 2. Criterios de aceptación

- **CA-001-01** Con un proveedor de suscripción elegido y sin permiso de la persona en este equipo, el estado, el diagnóstico y la salida de aprobar la especificación lo dicen junto con la orden exacta, sin llamar a ningún modelo. Con el permiso dado no dicen nada. La autorización no cambia.
- **CA-001-02** En un proyecto de un lenguaje que la verificación no admite, instalar, el diagnóstico y el estado lo dicen claramente y nombran los que sí admite.
- **CA-001-03** Un proyecto Python que declara su proyecto sin ninguna dependencia se puede verificar sin archivo de dependencias; con dependencias declaradas y sin ese archivo se detiene y dice qué hacer.
- **CA-001-04** Seguir al pie de la letra las instrucciones de crítica de diseño y los diagramas de las plantillas no produce hallazgos de formato en la comprobación de diseño.
- **CA-001-05** La versión del paquete es la misma en todos sus manifiestos y ningún texto dice que esa versión está publicada mientras no lo esté.
- **CA-001-06** Hay una guía de casos de uso, enlazada desde la portada, cuyas órdenes existen en el programa.

## 3. Fuera de alcance

- Verificar lenguajes nuevos.
- Publicar el paquete, firmar aprobaciones o gastar cuota de modelos.
- El resto de hallazgos de las pruebas.
