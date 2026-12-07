# Especificación: igual en cuatro herramientas, con contexto acotado, memoria útil y medición

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Enmienda 2026-12-05 (auditoría; sigue en borrador): CA-002-02 y CA-003-02 precisados, CA-004-03 añadido y CA-005-02 cambia de «dentro del tope de gasto» a «determinista, sin llamada» (ADR-77, decisión D4 del dueño).
> Enmienda 2026-12-06 (plan de cambios C2-05 y C2-02; sigue en borrador): CA-004-04, CA-005-04 y CA-006-03 añadidos.
> Origen: plan aprobado en conversación el 2026-12-05 («todo, para subir a 5 los puntos»), a partir de las dos revisiones de ese día.

## 1. Contexto y motivación

Las revisiones del 2026-12-05 encontraron que la protección no es igual en todas las herramientas anfitrionas, que la conversación del ciclo crece sin resumirse, que la memoria se guarda pero el ciclo no la vuelve a leer, que no hay forma de medir fiabilidad ni coste por tarea y que el aislamiento sin contenedores está declarado pero no hecho.

## 2. Objetivo

Que las cuatro herramientas anfitrionas objetivo reciban la misma protección en lo que cada una permite, que el ciclo gaste menos contexto y recuerde lo útil, y que la persona pueda medirlo.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Ningún texto de la metodología describe una conducta de la memoria distinta de la que el código tiene.
- **CA-002-01** En cada herramienta objetivo que ofrece un aviso posterior a una herramienta, la memoria de agentes se registra, y un fallo de ese aviso no bloquea.
- **CA-002-02** En la herramienta con subagentes que pueden no pasar por la protección previa (opencode), todos los agentes de solo lectura tienen denegadas por la propia herramienta la edición y la terminal, sin excepción por agente y en las dos formas de permiso que lee (`permissions` de la versión 2 y `permission` de la 1). `revisor` e `investigador` conservan la terminal en las demás herramientas, no en esta; `revisor` informa «pruebas no ejecutadas». Una prueba comprueba la edición y la terminal de cada uno.
- **CA-003-01** Un fallo o una demora de la protección produce un bloqueo explícito en toda herramienta donde la protección llegue a ejecutarse.
- **CA-003-02** La persona puede comprobar con una orden que la protección bloquea en su herramienta; en opencode, ejercitando las dos interfaces de la extensión (la 1 y la 2) y exigiendo el mismo veredicto.
- **CA-003-03** La identidad del agente se expresa con un nombre propio de Fragua en todos los puntos que la leen.
- **CA-004-01** El historial del ciclo se resume al pasar un tamaño, sin pagar dos veces al reanudar y sin perder información si el resumen falla.
- **CA-004-02** El implementador conoce las skills disponibles y carga su cuerpo solo cuando lo pide, dentro de su perfil.
- **CA-004-03** El contrato de trabajo que recibe el implementador por turnos nombra todas las herramientas de su perfil (las seis, incluida `leer_skill`), construidas desde el perfil y no escritas a mano en otro sitio; una prueba lo comprueba.
- **CA-004-04** Por muchas compactaciones que haya en una tarea, el primer mensaje del implementador contiene como mucho UN resumen (el último, que integra el anterior) y no pasa de su tamaño original más el tope de un resumen; una prueba encadena muchas compactaciones seguidas y mide el primer mensaje.
- **CA-005-01** El ciclo incluye en la petición lo recordado sobre los archivos de la tarea, con tamaño máximo y tratado como dato no confiable.
- **CA-005-02** Al terminar una tarea con éxito queda memoria de los archivos tocados, con su procedencia. El texto es determinista (archivo, tarea y descripción de la tarea redactada y recortada), no sale de ningún modelo y no cuesta ninguna llamada: el gasto de la sesión no cambia. Se escribe solo dentro del proyecto, sin seguir enlaces.
- **CA-005-03** El agente no puede reescribir la memoria que escribe la máquina.
- **CA-005-04** El índice de memoria tiene techo: tras cada escritura de la máquina no pasa de un número máximo de entradas ni de bytes, caducan las entradas vencidas y las de más de 90 días, y la entrada más reciente de cada archivo se conserva mientras quepan. La poda ocurre dentro de la propia escritura de la máquina (hook de memoria y ciclo), no por orden de un agente; una prueba llena el índice por encima del tope y comprueba el resultado.
- **CA-006-01** La persona puede ejecutar el conjunto de tareas varias veces y obtener tasa de éxito, éxito repetido, consumo y coste.
- **CA-006-02** La persona ve qué parte de la entrada se leyó de caché.
- **CA-006-03** La persona puede medir ejecutando el ciclo verificado completo (no una llamada por intento) y obtener, por tarea y en total, el historial máximo y las compactaciones leídos del registro de eventos del ciclo. Con el proveedor de pruebas corre sin claves ni entorno aislado y esas cifras dejan de ser «sin datos»; con un proveedor real exige el entorno aislado y se detiene antes de gastar si no está. El modo declara las tareas que no ejecuta y que con el proveedor de pruebas no mide ningún modelo.
- **CA-007-01** En los sistemas que lo permiten, existe aislamiento sin contenedores sin red; en los demás se dice que no existe.
- **CA-008-01** El repositorio comprueba que no se publican secretos antes de publicar.

## 4. Fuera de alcance

Medir con un modelo real, enviar cambios y publicar: lo hace el dueño.

## 5. Compatibilidad

Se añaden claves de configuración con valor por defecto. No cambia la interfaz de las órdenes existentes.
