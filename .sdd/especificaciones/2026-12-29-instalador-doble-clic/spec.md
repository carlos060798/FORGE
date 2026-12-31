# Especificación: instalar en Windows con doble clic

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: brecha 3 de la comparación con las herramientas para personas no técnicas (`20-no-tecnicos.md`).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen.

## 1. Contexto y motivación

Instalar es el paso que más conocimientos pide a quien no programa: una terminal, órdenes que hay que copiar y un sistema que puede negarse a ejecutarlas. El guion que existe exige tener ya el proyecto clonado.

## 2. Criterios de aceptación

- **CA-001-01** Una persona llega de un doble clic a tener Fragua instalada para su usuario, una carpeta preparada y un acceso para volver a ella, sin escribir órdenes, sin permisos de administrador para Fragua y con los guiones deshabilitados en el sistema. La configuración de seguridad del equipo no cambia.
- **CA-001-02** Si falta el programa del que depende Fragua, o es antiguo, se explica qué se instalaría y no se instala nada sin una confirmación escrita. Sin instalador del sistema disponible, se ofrece la página oficial y se dice qué hacer después.
- **CA-001-03** Solo se instala una versión fijada cuya huella coincide con la escrita en el instalador, o un paquete que esté al lado con su huella. Si no coincide o falta la huella, no se instala nada.
- **CA-001-04** Sin conexión, con un proxy que rechaza la petición o con una versión que no existe, termina con un mensaje entendible que dice qué hacer, y sin dejar la instalación a medias.
- **CA-001-05** Funciona con nombres de usuario y carpetas con espacios y tildes.
- **CA-001-06** Repetirlo no cambia los archivos de la persona ni sustituye una versión igual o más nueva.
- **CA-001-07** Se puede desinstalar del mismo modo; los archivos de la persona y sus carpetas se conservan.
- **CA-001-08** El texto que lo acompaña explica con honestidad el aviso de Windows ante un archivo sin firmar, no propone desactivar ninguna protección y no dice que esté publicada una versión que no lo está.

## 3. Fuera de alcance

- Firmar el instalador, publicarlo o ponerlo en una página de descarga.
- Instalar el asistente de código o crear cuentas.
- Un equivalente para macOS y Linux: no se puede comprobar aquí, y en macOS el aviso del sistema ante un archivo sin firmar exige otro recorrido.
