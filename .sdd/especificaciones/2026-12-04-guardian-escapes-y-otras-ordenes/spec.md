# Especificación: el guardián juzga lo que la terminal va a ejecutar, también con escapes, y cubre otras órdenes que pasaban

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: auditoría del 2026-12-04 (escapes de la terminal, otras órdenes que pasaban y herramientas que el guardián no miraba) y fase F1 del plan de la beta pública
> Relacionada con: specs `2026-11-30-guardian-endurecimiento-windows`, `2026-12-04-guardian-cierre-de-seguridad`, `2026-12-05-guardian-segunda-auditoria`

## 1. Contexto y motivación

El guardián lee el texto de una acción antes de que ocurra. Es una red de seguridad, no un límite. La auditoría encontró que:

- los caracteres de escape de la terminal hacían que el guardián leyera una cosa y la terminal ejecutara otra;
- había órdenes que borran en bloque, que se esconden detrás de otra orden, que dejan un cambio permanente en la sesión de la persona o que escriben en los archivos que arrancan su sesión, y pasaban;
- las herramientas externas conectadas y las que no declaran campos conocidos pasaban sin mirar.

## 2. Objetivo

Lo que la terminal va a ejecutar se juzga aunque venga escrito con escapes, y las órdenes anteriores se detienen sin interrumpir el trabajo normal. Lo que un lector de texto no puede juzgar queda escrito como límite.

## 3. Requisitos y criterios de aceptación

### R001. Escapes

- **CA-001-01** Un archivo secreto, una ruta protegida o una orden destructiva escritos con el carácter de escape de cada terminal admitida, con comillas partidas o con un separador disfrazado se juzgan como su forma limpia.
- **CA-001-02** Las rutas de Windows con barras invertidas, entre comillas o sin ellas, siguen leyéndose como rutas.
- **CA-001-03** La orden que una terminal entrega a otra se lee con las reglas de la que la va a ejecutar.
- **CA-001-04** Las órdenes cotidianas que usan escapes legítimos siguen pasando.

### R002. Borrado en bloque

- **CA-002-01** Una orden que borra en bloque se detiene si alcanza la raíz, un disco, las carpetas del sistema, la carpeta personal, la de trabajo, el proyecto entero o sus superiores, también cuando se nombran con variables (con o sin valor de respaldo) o con las rutas de los entornos de tipo Unix dentro de Windows.
- **CA-002-02** Lo mismo con las herramientas de copia en espejo y con las llamadas de la biblioteca del sistema que borran carpetas con su contenido.
- **CA-002-03** Borrar carpetas de trabajo ordinarias sigue permitido.

### R003. Órdenes escondidas

- **CA-003-01** Una orden que ejecuta otra (incluida la que la lanza en el subsistema Linux, o la que lleva opciones con valor delante) se juzga como la orden que ejecuta.
- **CA-003-02** Una orden entregada codificada, que no se puede leer, se detiene.

### R004. Cambios permanentes y archivos de arranque

- **CA-004-01** Fijar de forma permanente una variable de entorno o una entrada de arranque del sistema se detiene. Las variables de la sesión en curso siguen permitidas.
- **CA-004-02** Escribir, mover o borrar los archivos que arrancan la sesión de la persona (perfiles de la terminal, carpeta de inicio, configuración personal de la herramienta de código y del control de versiones) se detiene, desde la terminal y desde la herramienta de escritura. Leerlos sigue permitido, y los archivos del mismo nombre dentro del proyecto siguen siendo del proyecto.
- **CA-004-03** Cambiar desde la terminal la configuración global del control de versiones se detiene; leerla, y cambiar la del proyecto, no.

### R005. Herramientas externas y desconocidas

- **CA-005-01** Una herramienta externa conectada que recibe una orden de terminal o rutas de archivo se juzga con las reglas de órdenes, secretos y archivos del guardián.
- **CA-005-02** Una herramienta desconocida cuyos campos de orden o de ruta usan nombres habituales se evalúa.
- **CA-005-03** La declaración de servidores de herramientas del proyecto sigue siendo editable (decisión previa del dueño); si al escribirla entera declara como servidor una orden que el guardián no dejaría ejecutar, no se escribe.
- **CA-005-04** Lo que no se puede juzgar queda escrito como límite.

### R006. Nada se debilita

- **CA-006-01** Las protecciones anteriores siguen deteniendo lo que detenían y las órdenes de la metodología siguen pasando.

## 4. Fuera de alcance

La protección de la carpeta de estado de la persona y de las claves de aislamiento y de modo del proyecto (va en otro trabajo). Resolver variables, sustituciones o programas ofuscados: el guardián no ejecuta nada.

## 5. Riesgos

Leer cada orden de más de una forma puede detener una orden legítima; cada caso cerrado lleva su control legítimo más parecido. Un analizador de texto no es la terminal: habrá formas de escribir una orden que no se reconozcan, y ningún texto debe presentar esto como una barrera.
