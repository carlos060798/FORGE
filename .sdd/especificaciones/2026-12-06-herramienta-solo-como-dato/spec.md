# Especificación: lo propio de cada herramienta de código es un dato, no código

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: orden del dueño (2026-12-06) e inventario `reports/auditoria-2026-12-05/7-inventario-ligaduras-a-una-herramienta.md`.
> Relacionada con: `2026-10-13-instalacion-agnostica`, `2026-11-10-metodologia-agnostica`, `2026-12-06-agnosticismo-y-contexto-medible`

## 1. Contexto y motivación

La regla del repositorio dice que ni el motor, ni el instalador, ni la metodología dependen de una herramienta de código y que lo propio de cada una es un dato de su perfil. Se cumple para casi todas. Para una sola, la que el instalador conoció primero, el instalador y el diagnóstico escriben a mano el nombre de su archivo de configuración, su carpeta, sus variables de entorno y sus versiones mínimas, y a partir de ahí tratan «tiene registro por plantilla» como si significara «es esa herramienta». Con una segunda herramienta del mismo tipo, o con una variable de entorno de esa herramienta presente mientras se instala otra, el comportamiento sería el equivocado sin avisar.

La forma del contenido de la metodología (comandos, skills y agentes en Markdown) puede seguir teniendo la forma de esa herramienta. Lo demás, no.

## 2. Objetivo

Que el instalador, el diagnóstico y la prueba del guardián lean del perfil cada cosa propia de una herramienta, sin cambiar nada de lo que recibe quien ya la usa, y que un número fijo y decreciente impida que vuelvan a escribirse a mano.

## 3. Requisitos y criterios de aceptación

### 3.1 Red de seguridad (antes de tocar nada)

- **CA-001-01** Una prueba ejecuta la instalación en el proyecto y la global, con una carpeta personal falsa y sin red, y compara con una referencia guardada antes de los cambios: el árbol de archivos creados, los bytes de los archivos de configuración que escribe y el texto de salida (normalizadas versión, fecha y rutas temporales).
- **CA-001-02** La misma prueba cubre una configuración previa de la persona (se conserva lo suyo) y un registro del guardián de una versión anterior (se migra y queda una copia previa), y la instalación desde dentro de la herramienta.
- **CA-001-03** Si lo que se instala cambia a propósito, la referencia se regenera con una orden explícita y el cambio se explica en el commit; la prueba no se relaja.

### 3.2 Carraca de ligaduras

- **CA-002-01** Una prueba cuenta, en `cli/` y `core/` y fuera de una lista explícita y razonada de módulos de adaptación, las líneas de código que nombran a mano el archivo de configuración de una herramienta, su carpeta, una comparación con su clave o sus variables de entorno.
- **CA-002-02** El número, por archivo, es un tope que no puede subir; cada paso posterior lo baja en el mismo commit. Un archivo nuevo fuera de la lista y con una ligadura falla y dice dónde (archivo:línea).
- **CA-002-03** El número del guardián queda registrado, sin exigir bajarlo.
- **CA-002-04** Una prueba hermana comprueba que las rutas del instalador y del diagnóstico salen del perfil y queda marcada como pendiente hasta que se cumpla.

### 3.3 Datos en el perfil

- **CA-003-01** El perfil admite, opcionales y vacíos en las herramientas que no los tienen: la ruta de la plantilla de configuración de hooks dentro del paquete, las versiones de la herramienta que importan al guardián, las variables de entorno que define la propia herramienta, la variable con la que dice qué agente actúa y las rutas antiguas de su archivo MCP.
- **CA-003-02** Una validación recorre todos los perfiles y rechaza lo mal formado (rutas absolutas o que salen del paquete, versiones sin forma, variables que no son nombres de variable, una identidad que no es una señal, una plantilla en un perfil que no se registra por plantilla, y a la inversa).
- **CA-003-03** Añadir estos datos no cambia ningún consumidor.

### 3.4 Quién los lee (pasos siguientes; cada uno con su prueba antes y sin cambiar lo que recibe quien ya usa la herramienta)

- **CA-004-01** La prueba del guardián y la orden `guardian` derivan la lista de herramientas probables, el archivo de registro y la variable de raíz del perfil; sobra la rama propia de una herramienta.
- **CA-004-02** La orden de la herramienta se busca en el PATH por lo que dice el perfil, y una variable de entorno de una herramienta no apaga el aviso de otra.
- **CA-004-03** El instalador lee del perfil el nombre del archivo de configuración y la plantilla del paquete, y los mensajes los interpolan; para la herramienta de referencia el texto no cambia.
- **CA-004-04** La raíz global y la carpeta propia salen del perfil con registro por plantilla, sin suponer que hay una sola.
- **CA-004-05** El diagnóstico comprueba el registro, los comandos, el archivo de instrucciones, las versiones, la identidad del agente y las rutas antiguas de MCP leyendo el perfil, con los mismos resultados para la herramienta de referencia.

## 4. Fuera de alcance

- El interior del guardián (se copia solo, sin `core/`) y su memoria propia de una herramienta, salvo decisión posterior del dueño.
- Renombrar módulos y constantes que hoy llevan el nombre de una herramienta, y retirar los reexports de compatibilidad.
- Los archivos propios del repositorio ligados a una herramienta (su configuración de trabajo, su manifiesto de plugin, sus hooks) y el valor por defecto cuando no se indica herramienta: son decisión del dueño.
- La forma del contenido de la metodología.
- El texto de los documentos, que lo revisan otros cambios cuando los mensajes ya sean los definitivos.

## 5. Compatibilidad

Lo que recibe quien ya usa la herramienta de referencia (archivos, bytes de su configuración, texto de la instalación y del diagnóstico) no cambia. Es lo que comprueba CA-001-01.
