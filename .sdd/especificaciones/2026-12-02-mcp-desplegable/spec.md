# Especificación: servidor MCP por red usable por clientes corrientes y desplegable

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: spec `2026-12-02-mcp-http` (la modifica: CA-001-04 y CA-002-02); spec `2026-12-01-independencia-del-anfitrion` (R006); ADR-12, ADR-13 y ADR-50 (propuesta); hallazgo H13 de la auditoría del 2026-12-02
> Fuente del protocolo (leída el 2026-12-02): https://modelcontextprotocol.io/specification/2025-03-26/basic/transports , https://modelcontextprotocol.io/specification/2025-06-18/basic/transports y https://modelcontextprotocol.io/specification/2025-11-25/basic/transports (el identificador de sesión es opcional para el servidor; una consulta de lectura puede responderse con «método no permitido»; una versión de protocolo no admitida en la cabecera se rechaza; un origen presente y no válido se rechaza)

## 1. Contexto y motivación

El transporte por red del servidor MCP solo atiende la revisión sin estado 2026-07-28. Un cliente corriente de hoy abre con un saludo y recibe un rechazo: comprobado con una herramienta real, que lo marca como desconectado. Además solo escucha en la propia máquina y rechaza cualquier nombre de equipo que no sea el local, así que detrás de un intermediario que conserve el nombre público no responde, y no hay guía ni ejemplo para ponerlo en un servidor. La finalidad declarada por el dueño incluye «desplegable en servidor» y «usable por MCP».

## 2. Objetivo

Un cliente que abre con saludo puede listar y llamar la herramienta de verificación por red. Una persona puede exponer el servidor fuera de su máquina solo si lo pide de forma explícita y declara qué nombres de equipo acepta, sin rebajar ninguna de las defensas actuales, y tiene una guía con ejemplos que dice qué se probó y qué no.

## 3. Decisiones

- **Sin sesión.** Las revisiones con saludo se atienden sin identificador de sesión (la especificación del protocolo lo permite): cada petición se atiende sola, con el mismo servidor que habla por la entrada y salida estándar. La revisión sin estado no cambia.
- **Cómo se distingue la época de una petición:** es de la revisión sin estado si declara su versión en los metadatos del mensaje, si es un método que solo existe en ella, si trae la cabecera de enrutado propia de esa revisión o si su cabecera de versión es la de esa revisión. El saludo siempre es de las revisiones con saludo. Todo lo demás se atiende como revisión con saludo.
- **Por red sigue existiendo solo el perfil de verificación**, con sus cupos, tiempos e interruptor.
- **Por defecto, solo la propia máquina.** Escuchar en otra interfaz exige pedirlo de forma explícita al arrancar (no basta una variable de entorno) y además declarar la lista de nombres de equipo aceptados.
- **Expuesto** significa: se escucha fuera de la propia máquina o se declaró algún nombre de equipo propio. Expuesto exige un secreto puesto por la persona, de al menos 32 caracteres, y el servidor no lo imprime.
- **Sin cifrado propio ni autorización delegada (OAuth).** Va detrás de un intermediario que cifre; para terceros falta la autorización delegada. Son límites declarados.

## 4. Requisitos y criterios de aceptación

### Requisito 001: revisiones con saludo por red

- **CA-001-01** El saludo responde `200` con un objeto JSON que lleva la versión acordada (la pedida si se admite; si no, la más reciente con saludo), las capacidades, la identidad del servidor y sus instrucciones, sin identificador de sesión.
- **CA-001-02** El aviso de «inicializado», cualquier otra notificación y una respuesta enviada por el cliente reciben `202` sin cuerpo.
- **CA-001-03** Listar, llamar y comprobar que sigue vivo (`ping`) responden `200` con la forma de las revisiones con saludo (sin los campos propios de la revisión sin estado), con y sin cabecera de versión; un método desconocido recibe el error estándar de método no encontrado.
- **CA-001-04** Una cabecera de versión de protocolo que el servidor no admite recibe `400` con un error que dice cuáles admite.
- **CA-001-05** Una consulta de lectura o un cierre de sesión reciben «método no permitido» (`405`); un envío agrupado de mensajes recibe `400` (límite declarado, igual que por entrada y salida estándar).
- **CA-001-06** La revisión sin estado se comporta como antes: sus cabeceras de enrutado siguen siendo obligatorias y una petición que se declara de esa revisión sin sus metadatos recibe `400`.
- **CA-001-07** El ciclo completo de un cliente con saludo (saludo, aviso de inicializado, listar, llamar) funciona usando solo peticiones por red.

### Requisito 002: las garantías del perfil siguen rigiendo

- **CA-002-01** Por red y con saludo solo se lista la herramienta de verificación.
- **CA-002-02** El interruptor de apagado y los cupos por hora rechazan una llamada hecha con saludo igual que una sin estado.

### Requisito 003: exposición explícita y sin rebajar defensas

- **CA-003-01** Sin opciones, escucha solo en la propia máquina, acepta solo los nombres locales con su puerto y el secreto puede ser uno aleatorio, como hasta ahora.
- **CA-003-02** Pedir otra interfaz sin lista de nombres de equipo no arranca, y el mensaje dice cómo declararla.
- **CA-003-03** Expuesto sin secreto puesto por la persona, o con uno de menos de 32 caracteres, no arranca.
- **CA-003-04** Un nombre de equipo declarado se acepta de forma exacta (sin distinguir mayúsculas) y los demás reciben `403` con un mensaje que dice cómo declararlos. Comodines, direcciones con esquema o ruta, y valores vacíos en la lista impiden arrancar.
- **CA-003-05** La variable de entorno con nombres de equipo no cambia por sí sola la interfaz en la que se escucha.
- **CA-003-06** Una petición con cabecera de origen recibe `403` salvo que ese origen exacto figure en una lista declarada; la lista no admite comodines ni el origen nulo.
- **CA-003-07** La interfaz pedida debe ser una dirección numérica o el nombre local; otra cosa no arranca.
- **CA-003-08** Expuesto, la línea de arranque no contiene el secreto.
- **CA-003-09** El límite de tamaño del cuerpo se mide en bytes; el secreto se compara en tiempo constante sea cual sea su longitud.

### Requisito 004: opciones de arranque

- **CA-004-01** La interfaz, la lista de nombres de equipo (repetible) y la lista de orígenes (repetible) solo valen con el transporte por red; repetir la interfaz es un error.
- **CA-004-02** Las listas admiten también variables de entorno separadas por comas; si se dan opciones al arrancar, mandan sobre la variable.

### Requisito 005: despliegue

- **CA-005-01** Una guía de despliegue explica el intermediario que cifra (con ejemplo), un ejemplo de servicio del sistema, un ejemplo de contenedor con usuario sin privilegios, que la verificación necesita el motor de contenedores en el servidor y qué no se probó; la guía de uso del servidor MCP la enlaza.
- **CA-005-02** Los ejemplos no contienen ningún secreto, no se ejecutan como administrador y solo usan opciones de arranque que existen.

### Requisito 006: aviso al configurar una herramienta

- **CA-006-01** El aviso que se da al configurar el transporte por red en una herramienta no afirma que el servidor solo atienda la revisión sin estado; dice lo que se comprobó y lo que no.

## 5. Fuera de alcance

Cifrado propio; autorización delegada (OAuth 2.1, RFC 9728); sesiones, flujo de eventos del servidor al cliente y reanudación; envíos agrupados de mensajes; el transporte HTTP+SSE antiguo; los perfiles `completo` y `guardian` por red; límite de intentos fallidos; cancelar desde otra petición una verificación en curso (la acota el tiempo máximo del servidor); acceso desde páginas web (no se emiten cabeceras de acceso entre orígenes).
