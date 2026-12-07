# Especificación: el guardián cierra los huecos pequeños de la tercera revisión y una sección de revisión mal puesta ya no queda callada

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: segundo ataque independiente sobre la segunda ronda (el informe es privado y no está en el repositorio)
> Relacionada con: specs `2026-12-05-guardian-segunda-ronda` y `2026-12-05-segunda-ronda-configuracion-y-forzados`

## 1. Contexto y motivación

La revisión no halló nada de gravedad alta, pero sí formas que la documentación daba a entender cubiertas: órdenes en la cabecera de un bucle de PowerShell, argumentos entregados a otro programa sin su parámetro, el forzado a través de un lanzador con el paquete nombrado aparte, texto literal que llega a una terminal por otras vías, otras formas de enviar o leer un secreto, otras formas de tocar las variables de las integraciones y una sección `revision:` colocada bajo `motor:` que quedaba desactivada sin aviso.

## 2. Objetivo

Cerrar lo que se cierra con un cambio pequeño y sin detener trabajo normal; declarar el resto y quitar las frases que prometen de más.

## 3. Requisitos y criterios de aceptación

### R001. PowerShell: bucles, selecciones y errores

- **CA-001-01** La orden escrita en la cabecera de un bucle sobre elementos, en la selección sobre un archivo, tras lanzar un error o a la derecha de una asignación a un índice se juzga como las demás.
- **CA-001-02** Recorrer archivos corrientes, seleccionar sobre un archivo corriente y lanzar errores con un mensaje sigue permitido.

### R002. Órdenes entregadas a otro programa

- **CA-002-01** La orden que se entrega a otro proceso como argumento sin nombrar el parámetro, y la que un ejecutor de paquetes recibe como texto, se juzgan.
- **CA-002-02** Abrir programas y pasar a una herramienta su propia opción de configuración sigue permitido.

### R003. Forzar

- **CA-003-01** El forzado se detiene también cuando el ejecutor de paquetes nombra el paquete aparte; sin forzar sigue permitido.

### R004. Texto literal que llega a una terminal

- **CA-004-01** El texto literal que llega a una terminal desde un documento en línea leído por `cat`, a través de una copia intermedia, de un grupo, de una sustitución de proceso o de `eval`, se juzga como la orden que es; y la orden de un coproceso con nombre.
- **CA-004-02** Los usos corrientes de esas formas siguen permitidos.

### R005. Enviar o leer un secreto

- **CA-005-01** El envío de un archivo de secretos se detiene en las formas añadidas (variables y listas de archivos de `curl`, opciones de archivo de `wget`, parámetros abreviados y formularios de PowerShell, transferencias de subida, llamadas de la biblioteca del sistema y copias a otro equipo), y leerlo tomando el archivo por una tubería.
- **CA-005-02** Las mismas formas con archivos corrientes siguen permitidas.

### R006. Variables de las integraciones

- **CA-006-01** Conceder permisos con una variable se detiene también dentro de un bloque, con las órdenes que escriben variables y tras otra orden envolvente; y quitar el apagado puesto en el entorno se detiene.
- **CA-006-02** Apagar, leer esas variables y quitar permisos sigue permitido.

### R007. La sección de revisión mal puesta

- **CA-007-01** Una clave `revision:` bajo `motor:`, o bajo cualquier sección con un valor de modo de revisión, detiene la orden y dice dónde escribirla.
- **CA-007-02** Los datos propios del usuario con ese nombre y otro valor, fuera de las secciones del motor, siguen valiendo.

### R008. Trabajo normal

- **CA-008-01** Las órdenes de desarrollo corrientes siguen permitidas, incluida la de añadir a la fuerza una carpeta concreta.

## 4. Fuera de alcance

- Lo que ya estaba declarado como límite en las specs relacionadas.
- Las demás formas de enviar un secreto o de entregar texto a una terminal que no estén en la lista.
