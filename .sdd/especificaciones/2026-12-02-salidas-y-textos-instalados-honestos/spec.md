# Especificación: salidas de la orden y textos instalados que dicen la verdad en cualquier herramienta

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: auditoría de cumplimiento del 2026-12-02 (hallazgos H04, H08, H09, H15 en su parte del instalador, H17 fuera del guardián y H18 en su parte de los generadores); specs `2026-12-03-instalador-invertido` y `2026-12-03-enrutador-de-anfitriones`; spec `2026-11-30-camino-ligero-accesible` (CA-005-03, que esta spec cambia a propósito); ADR-48 (propuesta)

## 1. Contexto y motivación

La auditoría encontró que, instalado para otra herramienta, el producto seguía hablando desde una sola: el diagnóstico mandaba abrirla, los textos instalados decían haber sido escritos para ella y afirmaban cosas falsas sobre lo que la propia instalación acababa de registrar (hooks posteriores, agentes nativos), el editor del equipo contaba como prueba de que se usa ella, la copia de la documentación en el proyecto traía enlaces rotos y documentos internos, y los generadores del repositorio escribían ante una opción que no entendían. Además, cuatro pruebas fallaban en la batería completa.

## 2. Objetivo

Todo lo que la orden imprime y todo lo que deja escrito en el proyecto se deduce del perfil de la herramienta instalada: la nombra, usa su forma de invocar y afirma solo lo que la instalación hizo. La batería de pruebas vuelve a verde sin perder garantías.

## 3. Decisiones

- **El producto se llama Fragua** en los mensajes de cierre y en la sección que se escribe en el archivo de instrucciones propio de una herramienta. Una sección antigua (con el nombre anterior) se reconoce y se sustituye; lo que la persona escribió después se conserva.
- **La forma de invocar un comando sale del perfil**: órdenes con barra donde la herramienta tiene comandos propios en texto, con espacio de nombres donde los comandos son de su propio formato, el nombre de la skill con su prefijo donde los comandos son skills, y «la skill <nombre>» donde no hay prefijo.
- **Una señal de uso de una herramienta debe ser suya**: el terminal de un editor de código no lo es.
- **La nota que antecede a un texto adaptado es neutral**: la metodología no se presenta como escrita para ninguna herramienta; lo que dice sobre delegación, guardián y hooks posteriores sale de lo que el perfil admite y de si la instalación registró los hooks. Donde no se sabe (una carpeta que leen varias herramientas), se dice como condición.
- **La documentación que se copia al proyecto es una lista declarada de documentos de usuario**; sus enlaces relativos resuelven dentro de la copia y los que apuntaban a lo no copiado quedan como texto que dice dónde está en el repositorio de Fragua. No se borra ningún documento del repositorio (decisión del dueño).
- **El lanzador de tareas a un anfitrión** prepara el contexto para la herramienta instalada, cualquiera que sea; la estimación de una llamada cuyo destino no se conoce no se atribuye a ningún proveedor (se sigue valorando al precio más alto conocido).
- **Los generadores del repositorio** ante una opción desconocida no escriben nada y lo dicen.

## 4. Requisitos y criterios de aceptación

### Requisito 001: batería en verde sin perder garantías

- **CA-001-01** Al instalar sin opciones, la línea de modo dice la herramienta y la carpeta de destino que declara su perfil; para las demás herramientas no se muestra una carpeta ajena.
- **CA-001-02** La comprobación de los identificadores de modelo vigentes cubre una skill y sus referencias enlazadas.
- **CA-001-03** La comprobación de órdenes citadas no toma por orden la expresión «la CLI fragua» seguida de una palabra, y sigue detectando una orden inexistente.
- **CA-001-04** La referencia de la orden documenta todos sus subcomandos, la declaración del servidor de herramientas externas, la lista de varias herramientas, todas las claves de herramienta y que un archivo de hooks existente se fusiona.

### Requisito 002: la orden habla de la herramienta instalada

- **CA-002-01** El «siguiente paso» del diagnóstico nombra las herramientas instaladas y escribe los cinco comandos como cada una los invoca; solo nombra Claude Code cuando está instalado.
- **CA-002-02** El apartado de servicios opcionales del diagnóstico mira la declaración propia de cada herramienta instalada, nombra como esa herramienta la invoca la capacidad de Fragua que usa el servicio, si la hay, y no cita órdenes que no existen.
- **CA-002-03** El terminal de un editor, por sí solo, no cuenta como señal de ninguna herramienta.
- **CA-002-04** La ayuda de la prueba con un modelo real no exige la clave de un proveedor concreto.
- **CA-002-05** Los mensajes de cierre de la instalación dicen Fragua y el nombre de la herramienta; la sección del archivo de instrucciones propio no anuncia órdenes que no son comandos, se actualiza desde la antigua y no se lleva por delante lo que la persona escribió después.
- **CA-002-06** El aviso tras aprobar o al no poder aprobar escribe la orden siguiente como la herramienta instalada la invoca.

### Requisito 003: lo instalado no afirma cosas falsas

- **CA-003-01** Ningún texto instalado para otra herramienta dice haber sido escrito para Claude Code ni que sus hooks posteriores no se instalan.
- **CA-003-02** La nota dice qué hooks quedan registrados si la instalación los registró, que no lo están (y cómo registrarlos) si no, y lo deja condicionado donde no se sabe.
- **CA-003-03** Donde la herramienta recibe agentes nativos, ni la nota, ni las instrucciones del proyecto, ni el resumen de la instalación dicen que no hay subagentes; donde no los recibe, lo siguen diciendo.
- **CA-003-04** Las instrucciones del proyecto de una herramienta con comandos en su propio formato escriben las órdenes con su espacio de nombres.
- **CA-003-05** La sustitución de la mención a un hook de memoria no afirma que no exista donde puede estar registrado.

### Requisito 004: documentación copiada al proyecto

- **CA-004-01** La copia contiene exactamente la lista declarada de documentos de usuario.
- **CA-004-02** Todo enlace relativo de la copia, sobre una instalación real, apunta a un archivo que existe.
- **CA-004-03** La nota de hooks personalizados no cita documentos que no existen.

### Requisito 005: acoplamientos evitables fuera del guardián

- **CA-005-01** Sin destino conocido, la estimación de una llamada interrumpida no nombra ningún proveedor.
- **CA-005-02** En un proyecto instalado para otra herramienta, el lanzador de tareas prepara el contexto para ella y la nombra.

### Requisito 006: generadores del repositorio

- **CA-006-01** Ante una opción desconocida, cada generador termina con error, lo dice y no escribe ningún archivo; la ayuda tampoco escribe.

## 5. Fuera de alcance

El guardián y sus reglas, los comandos y skills de la fuente, la configuración de ejemplo y los perfiles de instalación (otros encargos de la misma ronda); el vocabulario de niveles; la dependencia obligatoria del cliente de un proveedor (decisión del dueño); qué herramienta se instala sin ninguna señal (decisión del dueño); borrar documentos del repositorio; probar nada con un modelo.
