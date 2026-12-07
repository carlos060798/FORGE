# Especificación: el guardián juzga las órdenes que van detrás de una asignación o dentro de un bloque, y cierra la segunda ronda de formas que pasaban

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: revisión adversaria del 2026-12-05 sobre la rama de la beta (el informe es privado y no está en el repositorio) y fase F1 del plan de la beta pública
> Relacionada con: specs `2026-12-04-guardian-escapes-y-otras-ordenes` y `2026-12-05-proteccion-que-no-se-baja` (ADR-66)

## 1. Contexto y motivación

El guardián es una red de seguridad que lee el texto de una acción antes de que ocurra. La revisión encontró formas corrientes de escribir una orden que dejaban sin efecto protecciones que la documentación presenta como puestas: en PowerShell, anteponer una asignación o meter la orden en un bloque; en `curl`, pegar el archivo a la opción. También encontró otras órdenes que escriben o leen lo protegido sin que se reconocieran, la aprobación de una publicación externa al alcance del agente y un adaptador que solo miraba una de las rutas de un evento.

## 2. Objetivo

Las protecciones que ya existen valen igual para esas formas. Lo que un lector de texto no puede juzgar queda escrito como límite, sin frases que prometan más.

## 3. Requisitos y criterios de aceptación

### R001. PowerShell: asignaciones, bloques y listas

- **CA-001-01** Una orden que se detendría sola se detiene también precedida de una asignación (simple, compuesta, con tipo, encadenada o múltiple), de `return`, o dentro de un bloque entre llaves (condiciones, bucles, `try`, los que recorren una tubería, los trabajos y las mediciones).
- **CA-001-02** Leer una tabla como datos, vaciar o recorrer elementos en un bloque, y asignar textos a variables sigue permitido.
- **CA-001-03** Una lista de rutas entre comillas pasada como argumento se lee como sus rutas; borrar desde un recorrido de la raíz, la carpeta personal o el proyecto entero se detiene.
- **CA-001-04** Importar datos desde un archivo de secretos cuenta como leerlo; formatear o vaciar un disco o la papelera se detiene.

### R002. Archivos enviados como cuerpo

- **CA-002-01** El archivo de secretos que `curl` envía se detiene con la opción suelta, con el valor pegado, con las opciones cortas agrupadas y en las opciones que cargan cabeceras, datos o configuración desde un archivo.

### R003. Terminal de tipo Unix

- **CA-003-01** La orden de una terminal con `-c` se juzga esté donde esté la bandera; el texto literal que llega por una tubería a una terminal o a un intérprete se juzga como la orden que es.
- **CA-003-02** Redirigir como entrada un archivo de secretos cuenta como leerlo, igual que los lectores que faltaban.
- **CA-003-03** Los envoltorios que faltaban se atraviesan; un borrado cuyo destino pone entero una sustitución entre comillas se detiene como sin comillas; las variables de la unidad personal y del sistema cuentan.
- **CA-003-04** Sincronizar con borrado, mover la carpeta personal, la raíz o el sistema, y añadir al control de versiones todo a la fuerza se detienen.

### R004. Otros escritores

- **CA-004-01** Los programas y órdenes que escriben su salida en un archivo nombrado no escriben en la configuración ni en los archivos del guardián, en la configuración del proyecto ni en los archivos que arrancan la sesión.
- **CA-004-02** Restaurar el proyecto entero desde el control de versiones se detiene; restaurar un archivo del código o sacar cambios del área preparada sigue permitido.

### R005. Publicaciones externas

- **CA-005-01** Desde la herramienta de un agente no se aprueba una publicación externa, no se enciende el interruptor general ni se quita su archivo, no se conceden los permisos de escritura por una variable puesta en la orden y no se cambia la sección `integraciones:` de la configuración. Apagar, preparar, ver y listar siguen permitidos.

### R006. Adaptadores

- **CA-006-01** Cuando un evento trae varias rutas distintas en claves conocidas, se juzgan todas.

### R007. Trabajo normal

- **CA-007-01** Buscar un texto que se parece al nombre de un archivo de secretos, copiar plantillas de ejemplo, leer los archivos que listan una búsqueda o el control de versiones por una extensión inofensiva y borrar el contenido de una carpeta de trabajo desde un recorrido no se detienen.
- **CA-007-02** Ningún ejemplo de la documentación ni de los comandos de la metodología que pasaba antes deja de pasar sin estar anotado en la verificación.

### R008. Forzar lo pide la persona

- **CA-008-01** Desde la herramienta de un agente no se fuerza un paso, no se reinicia a la fuerza ni se ejecuta o reanuda el ciclo con `--force`, se llame a la orden de Fragua por su nombre, a través de `npx` o por sus archivos; el mensaje dice que forzar lo pide la persona en su terminal. Sin `--force` esas órdenes siguen permitidas, y no cambia lo que hacen la integración continua ni la demostración, que no pasan por el guardián.

## 4. Decisiones

- La aprobación de publicaciones externas se detiene en el guardián en vez de exigir una terminal en la orden de Fragua: es la misma forma en que ya se protege cambiar las exigencias de protección desde la herramienta de un agente, no cambia el contrato de la orden para quien la usa en su terminal, y no promete que teclee una persona. Donde no hay guardián (herramientas sin hooks, órdenes indirectas) la aprobación no distingue quién la teclea; la documentación lo dice.

## 5. Fuera de alcance

- Seguir valores de variables, funciones, alias, programas escritos en archivos o texto generado al ejecutarse.
- Juzgar lo que llega por una tubería a un intérprete desde un origen que no es un texto literal.
- Aplicar parches (`patch`, `git apply`, `git stash`), tareas programadas y registros de paquetes: siguen declarados como límite.
