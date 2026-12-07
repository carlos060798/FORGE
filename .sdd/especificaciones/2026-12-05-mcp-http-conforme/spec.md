# Especificación: el servidor de herramientas por red cumple la revisión vigente del protocolo

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: fase F4 del plan de la beta pública (herramientas y servidor de herramientas).
> Referencia: especificación oficial del protocolo de contexto de modelos, revisión 2026-07-28 (marcada como vigente), leída el 2026-12-05 en <https://modelcontextprotocol.io/specification/versioning> y <https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http>. Para las revisiones con saludo, <https://modelcontextprotocol.io/specification/2025-11-25/basic/transports>.
> Cambia en parte decisiones de `2026-12-02-mcp-http` y `2026-12-02-mcp-desplegable`: ver ADR-71.

## 1. Contexto y motivación

El servidor de herramientas por red decía atender la revisión vigente del protocolo y no la cumplía: no comprobaba la cabecera de versión, respondía con códigos de error y de estado distintos de los exigidos, entregaba como respuesta un aviso al pedir una suscripción y no detenía el trabajo cuando el cliente se desconectaba. Un cliente conforme no puede distinguir bien por qué se le rechaza.

## 2. Objetivo

Lo que la especificación marca como obligatorio para un servidor de herramientas por red se cumple y se demuestra con peticiones reales. Lo que no se cubre queda escrito. Las revisiones con saludo, el uso por entrada y salida estándar y las reglas de exposición siguen como estaban.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** En la revisión vigente, si la versión de la cabecera y la del cuerpo no coinciden, la petición se rechaza como petición mal formada con el código de «cabeceras que no coinciden».
- **CA-001-02** Si falta un dato obligatorio de la petición, se rechaza como petición mal formada con el código de «parámetros no válidos».
- **CA-001-03** Si la versión pedida no se admite, el rechazo trae la lista de versiones con las que reintentar y la pedida. Vale también para una cabecera de versión no admitida en las revisiones con saludo.
- **CA-002-01** En la revisión vigente son obligatorias las cabeceras de versión, de método y, al llamar a una herramienta, de nombre. Falta de una, valor distinto del cuerpo o caracteres no admitidos: rechazo con el código de «cabeceras que no coinciden».
- **CA-002-02** El nombre que llega codificado como indica la especificación se descodifica antes de comparar. Una codificación mal hecha se rechaza. Las cabeceras de parámetros que ninguna herramienta declara se ignoran.
- **CA-003-01** En la revisión vigente, un método que el servidor no tiene responde «no encontrado» con el error de método desconocido. Las revisiones con saludo siguen respondiendo ese error dentro de una respuesta correcta.
- **CA-003-02** Un mensaje que no es una petición o un aviso bien formado se rechaza como petición mal formada. En la revisión vigente tampoco se admite que el cliente envíe respuestas.
- **CA-003-03** Un error cuyo identificador de petición no se pudo leer no inventa ninguno.
- **CA-003-04** No hay sesiones: nunca se emite un identificador de sesión, uno ajeno se ignora y consultar o borrar el punto de entrada responde «método no permitido».
- **CA-004-01** Una suscripción de la revisión vigente abre un flujo de avisos: el primero confirma la suscripción con su identificador y sin tipos concedidos (la lista de herramientas no cambia), y el flujo queda abierto con señales de vida.
- **CA-004-02** Al detener el servidor, cada suscripción abierta recibe su respuesta final antes de cerrarse.
- **CA-004-03** Hay un tope de suscripciones abiertas a la vez; cerrar una libera su sitio.
- **CA-005-01** En la revisión vigente, si el cliente se desconecta con una herramienta en marcha, el servidor lo trata como cancelación y la herramienta lo sabe.
- **CA-005-02** En las revisiones con saludo una desconexión no se interpreta como cancelación.
- **CA-006-01** El secreto, los orígenes y los nombres de equipo aceptados se exigen igual que antes, también en las suscripciones.
- **CA-006-02** El uso por entrada y salida estándar no cambia para los clientes que ya funcionaban.
- **CA-007-01** La documentación dice qué parte de la especificación se cubre, cuál no y cómo se comprobó.

## 4. Fuera de alcance

Autorización mediante servidor de autorización externo, cifrado propio, sesiones, reanudación de flujos, el transporte antiguo de dos puntos de entrada, mensajes agrupados de la revisión 2025-03-26, recursos, plantillas de conversación, peticiones del servidor al cliente y avisos de progreso. La configuración de cada herramienta de código para conectarse al servidor.

## 5. Riesgos

Un cliente que hablaba la revisión vigente a medias (sin la cabecera de versión) deja de funcionar: el rechazo le dice qué falta. Las suscripciones ocupan conexiones mientras viven; las acota el tope y exigen el secreto. Probar contra la especificación no prueba que un producto concreto conecte.
