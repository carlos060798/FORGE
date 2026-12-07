# Especificación: el guardián recupera lo que la tercera ronda dejó pasar y deja de detener despliegues corrientes

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: revisión independiente de seguridad de la tercera ronda (el informe es privado y no está en el repositorio)
> Relacionada con: spec `2026-12-05-guardian-tercera-ronda`

## 1. Contexto y motivación

La revisión halló que la tercera ronda introdujo dos regresiones (un borrado alimentado por un grupo de órdenes y un añadido forzado al control de versiones nombrando todo de otra forma dejaron de detenerse), un falso positivo nuevo en despliegues corrientes y variantes de las formas recién cubiertas que seguían pasando.

## 2. Objetivo

Que nada de lo que se detenía antes de la tercera ronda pase ahora sin ser una relajación buscada y documentada; cerrar las variantes que admitan un cambio pequeño sin falsos positivos y declarar el resto.

## 3. Requisitos y criterios de aceptación

### R001. Borrar lo que entrega un grupo

- **CA-001-01** Borrar lo que llega por una tubería desde un grupo de órdenes se detiene aunque la última del grupo sea un recorrido acotado.
- **CA-001-02** Borrar lo que entrega un único recorrido acotado, sin grupo, sigue permitido.

### R002. Añadir a la fuerza

- **CA-002-01** Añadir a la fuerza con «todo» solo se permite cuando todas las rutas son concretas: sin comodines, sin variables, sin rutas especiales del control de versiones y sin listas leídas de un archivo.
- **CA-002-02** Añadir a la fuerza carpetas o archivos concretos sigue permitido.

### R003. Copiar a otro equipo

- **CA-003-01** Excluir, incluir o filtrar por un nombre de secreto, o indicar la clave con la que se conecta, no detiene la copia a otro equipo.
- **CA-003-02** Enviar un archivo de secretos o una clave como origen de la copia sigue detenido.

### R004. Variantes pequeñas de las formas de la tercera ronda

- **CA-004-01** El texto literal que llega a una terminal se juzga también cuando la sustitución de proceso entra por una redirección o va detrás de otra orden o palabra, cuando el grupo redirige sus errores y cuando el documento en línea lo pasa `tee`.
- **CA-004-02** Leer o enviar un archivo de secretos se detiene también al mostrarlo desde una tubería con los otros nombres de PowerShell, con un número de líneas, en la cabecera de un recorrido con tipo y con las formas abreviadas o pegadas de las opciones de envío.
- **CA-004-03** Quitar el apagado de las integraciones se detiene también con los otros nombres de las órdenes que quitan o renombran variables y con un patrón que lo alcance.
- **CA-004-04** La orden que `npx` o `npm exec` reciben como texto se juzga también cuando delante van sus opciones de carpeta o de espacio de trabajo.
- **CA-004-05** Los usos corrientes más parecidos a todo lo anterior siguen permitidos.

### R005. Sin regresiones

- **CA-005-01** Las órdenes que se detenían antes de la tercera ronda siguen detenidas, salvo las relajaciones buscadas, que se anotan en la verificación.

## 4. Fuera de alcance

- Los límites ya declarados en las specs relacionadas y en la documentación de problemas conocidos.
- Borrar o mover cada elemento que entrega un grupo mediante un bloque que recorre la tubería (pasaba ya antes de la tercera ronda).
