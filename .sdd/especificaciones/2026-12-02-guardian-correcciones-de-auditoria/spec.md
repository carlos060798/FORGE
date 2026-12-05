# Especificación: correcciones del guardián tras la auditoría del 2026-12-02

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Origen: `reports/Auditoría de cumplimiento 2026-12-02.md`, hallazgos H01, H02, H06, H07 y la parte de guardián de H17
> Relacionada con: specs `2026-11-29-guardian-autonomo`, `2026-12-02-guardian-entorno-y-exfiltracion`, `2026-12-03-hooks-y-guardian-neutrales`, `2026-12-03-enrutador-de-anfitriones`; ADR-39, ADR-48 y ADR-49 (propuestas)

## 1. Contexto y motivación

La auditoría comprobó que el guardián no protege lo que las garantías dicen:

| Hallazgo | Qué pasa hoy |
|---|---|
| H01 | El complemento para el anfitrión que lo admite no declara ningún hook: quien instale solo el complemento no tiene guardián, memoria, contexto ni convenciones |
| H02 | El agente puede escribir archivos que apagan el guardián o cambian qué se ejecuta en otras herramientas (comprobado en Codex 0.172.0 real: una tabla de configuración del proyecto deja vacía la lista de hooks) |
| H06 | La orden registrada usa una ruta relativa: desde una subcarpeta no arranca y las herramientas de fallo abierto dejan pasar |
| H07 | Una redirección reemplaza entero el estado del flujo |
| H17 | El guardián nombra variables y mensajes propios de una herramienta concreta |

Al comprobar H06 apareció además un hecho que la auditoría no recoge: Codex 0.172.0 en Windows ejecuta la orden del hook con un intérprete que **pierde el código de salida 2** (lo convierte en 1), y Codex deja pasar la acción con cualquier código distinto de 0 y de 2. Según el código fuente publicado de esa versión y la prueba del intérprete en este equipo, **el guardián registrado en Codex no bloqueaba en Windows**. No se observó dentro de una sesión con modelo.

## 2. Objetivo

Que quien instale el guardián por cualquiera de las vías que Fragua ofrece tenga la protección que los documentos describen: el complemento la trae, los archivos que la apagan no los escribe el agente, la orden registrada arranca desde cualquier carpeta del proyecto y el bloqueo llega a la herramienta, y el estado del flujo no se reemplaza entero.

## 3. Decisiones

- **D1. La lista de rutas protegidas sale de la tabla de perfiles.** Archivo de registro del guardián, archivos que pueden apagarlo, archivo de servidores de herramientas y carpetas de agentes, comandos y skills de cada herramienta: la misma política que ya se aplica a las equivalentes del anfitrión que la tenía. El guardián se copia solo a los proyectos, así que lleva su propia copia de la lista y una prueba la compara con la tabla.
- **D2. El archivo de instrucciones y la declaración de servidores del proyecto que el dueño dejó editables (decisión del 2026-11-29) siguen editables.**
- **D3. La orden registrada localiza la copia del guardián** subiendo desde la carpeta de la sesión (o desde la raíz que la herramienta documente, si la da) hasta encontrarla; si no la encuentra, bloquea. No depende de que un intérprete concreto expanda variables.
- **D4. Donde la herramienta pierde el código de salida, el bloqueo se entrega por la salida estructurada que la herramienta documenta.**
- **D5. El guardián del complemento nunca se calla.** Los hooks posteriores (que registran y avisan, no bloquean) sí se callan cuando el proyecto ya los registra de forma literal. Nada de lo que un proyecto escriba apaga la barrera del complemento.

## 4. Requisitos y criterios de aceptación

### Requisito 001: el complemento trae los hooks (H01)

- **CA-001-01** El complemento declara el guardián antes de cada herramienta y memoria, contexto y convenciones después, con rutas ancladas a la carpeta del complemento, y el paquete publicado incluye esa declaración.
- **CA-001-02** Ejecutadas desde una copia del complemento sin dependencias instaladas, y contra un proyecto ajeno, las órdenes bloquean la lectura de un archivo de secretos y dejan pasar una orden inofensiva.
- **CA-001-03** Si no puede evaluar, el guardián del complemento bloquea.
- **CA-001-04** Con el registro literal del proyecto presente, los hooks posteriores del complemento no duplican registros; el guardián sigue bloqueando. Un registro parecido pero no literal no calla nada.
- **CA-001-05** En un proyecto sin carpeta de Fragua, el complemento no crea archivos de memoria, de consumo ni de bloqueos.
- **CA-001-06** El agente no puede reescribir ni borrar los archivos del guardián del complemento cuando este vive fuera del proyecto.

### Requisito 002: rutas protegidas de todas las herramientas (H02)

- **CA-002-01** Para cada perfil, el archivo de registro del guardián, los que pueden apagarlo, el de servidores de herramientas (salvo la excepción de D2) y las carpetas de agentes, comandos y skills no se escriben por herramienta de archivo, parche, redirección, copia, movimiento ni borrado. Una herramienta nueva sin entrada hace fallar una prueba.
- **CA-002-02** La configuración de proyecto de Codex está protegida a cualquier profundidad (la herramienta carga la de cada carpeta entre la raíz y la de trabajo), y la copia del guardián también.
- **CA-002-03** Un parche que mueve un archivo sobre una ruta protegida se bloquea, también escrito como orden de terminal.
- **CA-002-04** Las formas de escribir que no se evaluaban (redirección de las dos salidas a un archivo, destino de una descarga, copia de la salida a un archivo) se evalúan.
- **CA-002-05** La orden de la propia herramienta que desactiva sus hooks se bloquea.
- **CA-002-06** Lo que se deja abierto queda escrito en la verificación.

### Requisito 003: la orden registrada arranca y bloquea (H06)

- **CA-003-01** La orden que se registra, ejecutada desde la raíz o desde una subcarpeta con cada intérprete disponible en el equipo, bloquea la lectura de un secreto y deja pasar una orden inofensiva.
- **CA-003-02** En Codex, el bloqueo llega aunque el intérprete pierda el código de salida.
- **CA-003-03** Fuera de un proyecto con copia del guardián, la orden bloquea y lo dice; los hooks posteriores no bloquean.
- **CA-003-04** Las rutas relativas de una acción se miden desde la carpeta de la sesión además de desde la raíz.
- **CA-003-05** La actualización pasa las órdenes anteriores a la nueva sin duplicarlas y sin perder el agente que la persona hubiera fijado en ellas, y renueva la copia del guardián cuando no coincide con la del paquete.
- **CA-003-06** El diagnóstico marca como aviso una orden relativa anterior y una copia que no coincide con la del paquete.

### Requisito 004: el estado del flujo no se reemplaza entero (H07)

- **CA-004-01** Una redirección que trunca `.sdd/estado.json`, o cualquier otra orden de terminal que lo reemplace entero (copia de la salida sin añadir, escritura completa, vaciado, descarga sobre él), se bloquea; también su borrado o sustitución con un parche.
- **CA-004-02** Leerlo, copiarlo fuera y las órdenes de la metodología que lo fusionan siguen permitidas: ningún bloque de órdenes de los comandos y skills queda bloqueado por esta regla.
- **CA-004-03** Ningún comando de la metodología lo escribe truncándolo.

### Requisito 005: sin acoplamiento evitable en el guardián (H17)

- **CA-005-01** La variable con la que el dueño permite editar el guardián existe con los dos prefijos del producto; si discrepan, no permite.
- **CA-005-02** El aviso de identidad de agente no nombra variables de un anfitrión en eventos de otras herramientas.

## 5. Fuera de alcance

Archivos de configuración de usuario fuera del proyecto; extensiones, reglas y complementos de otras herramientas que la tabla de perfiles no describe; un agente que arranca otra instancia de la herramienta sin hooks; probar nada dentro de una sesión con modelo; el reemplazo entero del estado con la herramienta de escritura de archivos (los comandos la usan para crear y actualizar el estado).
