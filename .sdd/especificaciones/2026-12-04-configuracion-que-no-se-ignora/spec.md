# Especificación: una exigencia escrita en la configuración no se ignora por su formato

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: revisión de seguridad previa a la beta pública (fase F1 del plan aprobado).

## 1. Contexto y motivación

La configuración del proyecto puede exigir cosas que protegen a quien trabaja: que las pruebas corran aisladas, un modo de riesgo, comprobaciones obligatorias, rutas que nadie toca, un tope de gasto más bajo, un proveedor de modelos concreto. Algunas formas de escribir el archivo, válidas o habituales en un editor, hacían que esas líneas no se leyeran. La orden seguía como si no existieran y no decía nada.

## 2. Objetivo

Una exigencia escrita se cumple o la orden se detiene diciendo qué línea no se entiende y qué hacer. Nunca se sigue como si no estuviera.

## 3. Requisitos y criterios de aceptación

### RF-001: lo que solo cambia la forma del archivo no cambia su significado

- **CA-001-01** La exigencia de aislamiento se cumple igual con marca de orden de bytes (una o varias al principio), con finales de línea de cualquier sistema, en la codificación de ancho doble con marca, y con el nombre de la sección entre comillas.
- **CA-001-02** El resto de secciones que protegen (modo de riesgo, comprobaciones obligatorias, rutas protegidas, modelo, perfiles y presupuesto) se leen igual en esas mismas formas.

### RF-002: lo que no se entiende detiene la orden

- **CA-002-01** Si una sección que protege está escrita de una forma que no se lee (en una sola línea, con referencias o fusiones, sangrada o dentro de otra, repetida, con otras mayúsculas, unida a su clave con un punto, con caracteres invisibles, o partida por una línea con su valor metida en medio), la orden se detiene y nombra el archivo, la línea y la forma esperada.
- **CA-002-02** En las secciones de aislamiento, presupuesto, motor y perfiles, una clave desconocida, repetida, sin valor o con el valor en otra línea detiene la orden.
- **CA-002-03** La exigencia de aislamiento solo admite sus dos valores documentados.
- **CA-002-04** Un archivo de configuración que existe y no se puede leer, o que solo existe con un nombre parecido al que se lee, detiene la orden.
- **CA-002-05** La lista de rutas protegidas se lee entera o la orden se detiene. Ningún paso que la usa sigue adelante sin ella.
- **CA-002-06** Un número que no se entiende en las secciones de aislamiento, presupuesto o motor detiene la orden en lugar de tomar el valor por defecto. Se mantiene lo que ya hacían los límites del contenedor: un tamaño de memoria no válido, o un límite en cero o negativo, avisa y toma el de por defecto.
- **CA-002-07** La orden que valida la configuración no da por bueno un archivo que detendría la ejecución.

### RF-003: lo que el proyecto distribuye sigue valiendo

- **CA-003-01** Todas las configuraciones que el proyecto distribuye, solas y combinadas como las combina la instalación, se leen sin error y con el mismo resultado en todas las formas de RF-001.

### RF-004: credenciales en las pruebas que corren en el equipo

- **CA-004-01** Las pruebas que corren en el equipo no reciben la cadena de conexión a la base de datos.
- **CA-004-02** Queda escrito qué variables con apariencia de dato sensible siguen llegando.

## 4. Fuera de alcance

- Impedir que alguien con permiso de escritura quite la exigencia editando el archivo (lo trata la especificación de la protección que no se baja).
- Detectar un nombre de sección mal escrito que no se parece al correcto salvo en mayúsculas o caracteres invisibles, o escrito con letras de otro alfabeto.
- Las secciones que no protegen nada (memoria, calidad declarativa, agentes, datos de instalación).
- Ampliar el filtro de credenciales.

## 5. Riesgos

- **Compatibilidad:** un archivo que hoy «funciona» porque parte de él se ignora pasará a detener la orden. Es intencionado y el mensaje dice qué corregir.
- El archivo no se interpreta por completo: se comprueba lo que puede esconder una sección que protege. Pueden quedar formas no previstas.
