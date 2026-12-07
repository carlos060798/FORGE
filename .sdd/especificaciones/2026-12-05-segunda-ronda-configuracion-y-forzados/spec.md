# Especificación: segunda ronda sobre la configuración y lo forzado

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: segunda revisión adversaria de la beta pública, hecha por un agente que no escribió los arreglos.

## 1. Contexto y motivación

Quedaban cinco sitios donde el producto hace menos de lo que la persona cree que pidió: la sección de revisión escrita de una forma casi correcta no hace nada y nadie lo dice; el modo antiguo de ejecución, que corre en el equipo, no mira la exigencia de aislamiento del proyecto; reiniciar el avance borra de la vista lo que se había forzado; el filtro de credenciales de las pruebas deja pasar variables claramente secretas; y un documento describe el panel como ya no se comporta.

## 2. Objetivo

Lo que el archivo de configuración pide para protegerte se cumple o la orden se detiene. Lo forzado sigue a la vista. Lo que no se impide se dice con esas palabras.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** La sección de revisión escrita con otra mayúscula, con tilde, en plural, en la forma abreviada con punto o metida dentro de otra sección detiene la orden, con la línea y lo que hay que escribir. Ninguna de esas formas deja la revisión desactivada en silencio.
- **CA-001-02** El mismo criterio vale para los nombres casi iguales (singular, plural o tilde) de las demás secciones que protegen: aislamiento, modo de riesgo, rutas protegidas, comprobaciones y presupuesto.
- **CA-001-03** Las configuraciones que el producto distribuye y los nombres propios del usuario que solo se parecen (un agente revisor, un dato suelto en plural) se siguen leyendo.
- **CA-001-04** La orden que valida la configuración dice lo mismo que la ejecución.
- **CA-002-01** Si el proyecto exige aislamiento, pedir el modo antiguo de ejecución detiene la orden con un código de resultado propio de la configuración, sin ejecutar pruebas ni llamar a ningún modelo; tampoco forzando ni al reanudar.
- **CA-002-02** Cuando el proyecto exige aislamiento, ningún mensaje propone el modo antiguo como salida.
- **CA-002-03** Sin esa exigencia, el modo antiguo se comporta como antes.
- **CA-003-01** Reiniciar el avance deja un registro firmado, queda a la vista en el estado y no borra de ahí lo que se había forzado antes. Se puede añadir un motivo; no es obligatorio.
- **CA-003-02** Forzar y reiniciar siguen sin exigir una persona delante, y los documentos lo dicen: lo puede pedir un agente, no registra ninguna aprobación y no habilita las pruebas en el equipo.
- **CA-004-01** Las variables claramente secretas que aún llegaban a las pruebas en el equipo (frases de paso, contraseñas con nombre corto, direcciones de bases de datos, cadenas de conexión y rutas o programas que entregan credenciales) dejan de llegar. La carpeta personal y la de datos de las aplicaciones se conservan.
- **CA-004-02** Los documentos dicen que el filtro sigue siendo incompleto.
- **CA-005-01** La documentación del acceso por programa describe el panel como se comporta: no responde a peticiones de otros orígenes.

## 4. Fuera de alcance

Exigir un terminal con una persona para forzar o reiniciar: rompería las ejecuciones sin terminal y la demostración, y no cerraría el camino mientras otras órdenes forzadas sigan disponibles. Impedir desde el guardián que un agente pida esas órdenes queda para quien lleva sus reglas. Detectar cualquier errata en el nombre de una sección.

## 5. Riesgos

Un proyecto que hoy use por su cuenta un bloque de primer nivel con un nombre casi igual a una sección del producto dejará de leerse hasta que lo renombre. Una prueba que necesite alguna de las variables que ahora se quitan fallará en el equipo.
