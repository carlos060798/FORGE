# Especificación: entender lo que se firma y responder las casillas de una vez

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con herramientas para personas no técnicas, inventario I7 (B8) y brecha 12 (atascos 6 y 7).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización, firma ni comprobación.

## 1. Contexto y motivación

Quien no programa firmaba después de ver unas sesenta líneas de configuración, y cuando algo se paraba leía códigos internos y el consejo de forzar el paso. En una página web, confirmar lo que había mirado pedía seis órdenes largas y seis códigos.

## 2. Requisitos y criterios de aceptación

### RF-001 Entender antes de firmar

- **CA-001-01** En la ruta guiada, antes del código se lee en lenguaje claro: qué se va a construir, qué no, qué tocará en el equipo, cuánto puede gastar y qué queda sin comprobar.
- **CA-001-02** El resumen se calcula de los archivos y no llama a ningún modelo. Lo que no se sabe se dice; lo que no cabe se cuenta y se dice dónde leerlo.
- **CA-001-03** Permisos, ejecución sin aislamiento, red y gasto salen siempre, también con los valores por defecto. Un ajuste que el resumen no sabe explicar se nombra.
- **CA-001-04** El texto exacto se puede leer antes de confirmar, sin salir de la orden, y también con una opción.
- **CA-001-05** La firma sigue ligada al contenido completo. Si algo cambia mientras se prepara el resumen, no se firma.

### RF-002 Entender por qué se paró

- **CA-002-01** Cada motivo de pausa o de fallo se dice como qué pasó, por qué y qué hacer, sin códigos internos.
- **CA-002-02** Los textos salen de una sola tabla, y una prueba falla si aparece un motivo sin su texto.
- **CA-002-03** En la ruta guiada nunca se propone forzar un paso: se ofrece el que corresponde.
- **CA-002-04** El código interno y el detalle completo salen al pedirlos, y no cambian en los datos para programas.
- **CA-002-05** La ruta técnica no pierde información.

### RF-003 Responder las casillas de una vez

- **CA-003-01** Un asistente en la terminal enseña cada comprobación, pregunta si se hizo y qué se vio, y pide un solo código al final.
- **CA-003-02** «No» y «no lo sé» son respuestas válidas y nunca cuentan como hechas.
- **CA-003-03** Las respuestas quedan ligadas a la versión actual de los archivos, dejan de valer si cambian y se guardan todas o ninguna.
- **CA-003-04** Un agente, la integración continua o una orden sin terminal no pueden responder.
- **CA-003-05** Las órdenes sueltas siguen funcionando.

## 3. Decisiones

- **Valor de «no lo sé»:** la casilla sigue pendiente y se anota lo que se dijo. No es un rechazo: nadie vio un problema.
- **Lo ya confirmado** para la versión actual no se vuelve a preguntar.
- **Textos del modelo** (el motivo que da un agente) se citan como dicho por él, acotados y en una línea.

## 4. Fuera de alcance

- Calcular cuánto costará construir: es otra especificación.
- Traducir los mensajes de las herramientas externas o la salida de las pruebas.
- Los informes de entrega y de evidencia, que son documentos para archivar.
