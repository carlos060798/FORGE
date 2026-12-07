# Especificación: paso de revisión y de seguridad en el ciclo verificado

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: plan de la beta pública, fase F6 (método). Aplica el diseño del puerto de revisión (ADR-31, spec 2026-11-27-componente-revision-ia) dentro del ciclo.

## 1. Contexto y motivación

Fragua trae un agente revisor y uno de seguridad, pero solo se usan si una persona los invoca desde su herramienta. El ciclo verificado termina en cuanto las pruebas pasan: nadie mira el cambio. El puerto de revisión que diseña ADR-31 todavía no tiene código.

## 2. Objetivo

Que quien lo active tenga, tras un pase, una lectura del cambio por un revisor de calidad y otro de seguridad, con un resultado de forma fija, un gasto acotado y sin que el criterio de un modelo decida el flujo.

## 3. Requisitos y criterios de aceptación

### HU-001 Activación y compatibilidad

- **CA-001-01** Sin sección de revisión, o con el modo desactivado, el ciclo no cambia: mismos pasos y mismas llamadas.
- **CA-001-02** Activado, los pasos configurados se ejecutan después de que las pruebas pasen (y de la medición por mutación, si la hay) y antes de dar la tarea por terminada con éxito.
- **CA-001-03** Una sección de revisión con una clave desconocida, una sangría no admitida o un valor no válido detiene la orden antes de gastar.

### HU-002 Resultado estructurado

- **CA-002-01** La respuesta del modelo se valida contra un esquema. Si no lo cumple se pide una vez más; si sigue sin cumplirlo, ese paso queda incompleto y se conservan los hallazgos que sí eran válidos.
- **CA-002-02** Un hallazgo que señala un archivo o una línea que no se mostraron se descarta y se cuenta. Los repetidos se unen, se ordenan por severidad y confianza y se recortan al tope.
- **CA-002-03** Lo que se envía es el cambio de la tarea, redactado y entregado como dato no confiable, sin herramientas. Lo que no cabe o no es texto se omite, se dice y deja la revisión incompleta.

### HU-003 Quién decide

- **CA-003-01** El contenido de los hallazgos nunca cambia el resultado de la tarea, sea cual sea su severidad.
- **CA-003-02** En modo informativo, una revisión incompleta no pausa la tarea: queda a la vista con su causa.
- **CA-003-03** En modo exigente, una revisión que no se completa deja la tarea esperando a una persona. «continuar» repite solo la revisión; «aceptar» y «abortar» hacen lo de siempre.
- **CA-003-04** La decisión se toma con el estado y el código de causa de cada paso, nunca buscando palabras en la respuesta.

### HU-004 Gasto

- **CA-004-01** La revisión tiene un tope propio por tarea. No se inicia una llamada cuyo costo estimado de entrada no quepa en lo que queda de ese tope.
- **CA-004-02** Su gasto suma al de la sesión y el tope de la sesión sigue mandando.
- **CA-004-03** Al reanudar sobre el mismo cambio, los pasos ya completos no se repiten ni se vuelven a pagar.

### HU-005 Visibilidad

- **CA-005-01** Las órdenes de ejecutar, reanudar y estado muestran el resumen de la revisión, sin llamarla aprobación, y queda un registro del suceso.
- **CA-005-02** Se usa el proveedor de modelos configurado en el proyecto; ningún proveedor está fijado.

## 4. Fuera de alcance

- El puerto completo de ADR-31: motores externos, revisión de cambios propuestos en la integración continua, resolución de reglas.
- Un proveedor distinto del del proyecto solo para revisar.
- Que un hallazgo bloquee o pause: la constitución no deja que el juicio de un modelo decida el flujo.
- Medir la precisión de la revisión.
- El motor clásico.

## 5. Riesgos

- Un revisor puede no ver fallos o señalar fallos que no existen: es una ayuda consultiva, no una garantía.
- El texto del cambio puede intentar dar órdenes al revisor. Sin herramientas y sin efecto en el flujo, lo peor es una lista de hallazgos engañosa.
- Cuesta dinero adicional por tarea; por eso nace desactivado y con tope propio.
- La redacción de secretos reconoce formatos conocidos: no garantiza que ningún secreto salga hacia el proveedor (el mismo código ya viaja a él en el ciclo).
