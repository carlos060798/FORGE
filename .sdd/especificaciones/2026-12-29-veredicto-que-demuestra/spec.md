# Especificación: que la integración continua y el servidor MCP digan si las pruebas demuestran el cambio

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con otras herramientas del 2026-12-29, brecha 2 para programadores.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

En el equipo de la persona, Fragua ya comprueba si las pruebas fallan sin el cambio y pasan con él. En una solicitud de cambio y para otro asistente conectado, solo decía si las pruebas pasan: una prueba vacía recibía un sí.

## 2. Criterios de aceptación

Integración continua:

- **CA-001-01** En una solicitud de cambio, el resultado y el código son los mismos que da la comprobación local: una prueba vacía queda en rojo y un cambio con su prueba, en verde. Un resultado que no pasa conserva su nombre y su código.
- **CA-001-02** Solo cuenta lo que cambia la solicitud: lo que otras personas unieron antes a la rama de destino no la demuestra.
- **CA-001-03** Sin una base con la que comparar, o con el historial recortado, no se aprueba ni se ejecuta nada, y se dice qué falta y cómo arreglarlo.
- **CA-001-04** Una referencia preparada para inyectar órdenes u opciones se rechaza.
- **CA-001-05** Quien solo quiera ejecutar las pruebas puede pedirlo, y el resultado dice que no se comprobó si demuestran el cambio.

- **CA-001-06** Una solicitud que solo toca documentación, con las pruebas pasando, no queda en rojo: el resultado dice que no hay código cambiado que demostrar y nunca que quedó demostrado. La comprobación local y el servidor para otros asistentes no cambian.
- **CA-001-07** Qué es documentación lo dice una lista cerrada. Configuración, dependencias, flujos, archivos propios de Fragua, pruebas, formatos desconocidos y documentos que se ejecutan o que el código usa siguen como antes, también si se borran o cambian de nombre.

Servidor para otros asistentes:

- **CA-002-01** Si se pide, da el mismo resultado y código que la comprobación local.
- **CA-002-02** No admite referencias, órdenes ni rutas fuera del proyecto, no descarga ni construye nada y solo ejecuta código dentro del contenedor.
- **CA-002-03** Sin un «antes» con el que comparar, no ejecuta nada y lo dice.

Los dos:

- **CA-003-01** Un repositorio ajeno, aunque esté preparado para ello, no ejecuta ningún programa en el equipo que comprueba.
- **CA-003-02** Los archivos de integración continua usan permisos de solo lectura, ningún secreto y acciones fijadas por huella, también en solicitudes desde bifurcaciones.

## 3. Fuera de alcance

- Ejecutarlo en GitHub o en GitLab: exige subir una rama.
- Cambiar cómo se calcula el veredicto.
- Comentar en la solicitud: pediría permiso de escritura.
- Que el cliente del servidor elija con qué se compara.
