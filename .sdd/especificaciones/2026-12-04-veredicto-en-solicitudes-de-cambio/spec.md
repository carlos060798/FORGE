# Especificación: el veredicto de verificación en las solicitudes de cambio

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Brecha: «verificación como acción de integración continua» (plan maestro 2026-12-02, apartado 3.6)

## 1. Contexto y motivación

La verificación sin modelo ya da un veredicto sobre el código y sus pruebas en un entorno aislado. Solo se puede pedir desde el equipo de una persona. Quien recibe una solicitud de cambio hecha con cualquier agente de código quiere ese mismo veredicto antes de revisarla, sin depender de la herramienta que la escribió.

## 2. Requisitos y criterios de aceptación

### HU-001 Un flujo que otros proyectos reutilizan

- **CA-001-01** Un proyecto puede pedir el veredicto para sus solicitudes de cambio con un flujo reutilizable, fijando la versión exacta del marco que lo juzga. Sin una versión exacta no se ejecuta.
- **CA-001-02** El flujo no usa modelos, claves ni secretos, y pide solo permiso de lectura.
- **CA-001-03** El código de la solicitud de cambio no se ejecuta fuera del entorno aislado, y ningún dato que venga de la solicitud de cambio o del proyecto se interpreta como una orden del flujo.

### HU-002 El veredicto

- **CA-002-01** El flujo termina con éxito solo si la verificación pasa; falla si las pruebas fallan, si no se ejecutó ninguna, si el entorno aislado no está disponible o si no se pudo leer el resultado.
- **CA-002-02** El resultado queda visible en el resumen de la ejecución, como salidas que otro paso puede leer y como informe descargable.
- **CA-002-03** La salida de las pruebas se muestra sin que pueda hacerse pasar por instrucciones al sistema que ejecuta el flujo ni romper el formato del resumen.

### HU-003 Entradas

- **CA-003-01** Se puede indicar la carpeta a verificar y la orden de pruebas. Una carpeta fuera del proyecto, también por un enlace, se rechaza sin ejecutar nada.
- **CA-003-02** Se puede exigir un mínimo de cambios deliberados detectados en lo que la solicitud cambia. Si no se puede saber contra qué comparar, se rechaza en vez de verificar sin medirlo.

### HU-004 Honestidad

- **CA-004-01** La documentación dice qué demuestra el veredicto y qué no, en particular que una solicitud de cambio puede debilitar sus propias pruebas, y qué no se ha comprobado.

## 3. Fuera de alcance

Publicar comentarios en la solicitud de cambio, otras plataformas de integración continua, ejecutores propios del usuario y la publicación del marco como paquete.
