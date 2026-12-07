# Especificación: las herramientas de código al día, con fuente y fecha

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: fase F4 del plan de la beta pública («plugin de opencode, perfiles de Copilot, Cursor, Devin, opencode, Kiro y Goose, skills duplicadas, aviso de Zed»).

## 1. Contexto y motivación

Fragua se adapta a cada herramienta de código con lo que su documentación decía cuando se escribió. Las herramientas cambian: una de ellas cambió la forma de sus extensiones, y el guardián que Fragua genera para ella sigue la forma anterior. En la versión vigente de esa herramienta la extensión antigua no se carga y la sesión continúa **sin guardián**, sin que nada lo diga. Otros datos (dónde van las skills, los agentes, los hooks y los servidores de herramientas) se leyeron en fechas distintas y algunos nunca se confirmaron.

## 2. Objetivo

Lo que Fragua instala en cada herramienta sigue su documentación y su código oficiales vigentes; cada dato dice de dónde salió y cuándo; lo que no se pudo confirmar se marca como no verificado y no sostiene ninguna garantía. Donde el guardián pueda decidir y no entienda lo que recibe, bloquea.

## 3. Requisitos y criterios de aceptación

### REQ-001: el guardián de opencode sigue la interfaz vigente

- **CA-001-01** La extensión generada la carga la versión mayor vigente de la herramienta y la versión anterior que admite la misma forma; en las dos, una acción que el guardián bloquea no se ejecuta y una inofensiva sí.
- **CA-001-02** Falla cerrado: si el guardián del proyecto no está, no se puede arrancar, tarda demasiado, sale con error o la acción llega en una forma que no se puede evaluar, la acción no se ejecuta y se dice por qué.
- **CA-001-03** Las herramientas de terminal, lectura, escritura, edición, parche y búsqueda de las dos versiones llegan a las reglas del guardián, incluida la carpeta de trabajo que la acción pida.
- **CA-001-04** Quien tiene la extensión anterior la recibe actualizada al actualizar Fragua, y el diagnóstico avisa mientras siga la anterior.
- **CA-001-05** Se declara lo que queda fuera: si la herramienta no puede cargar la extensión, o su configuración la desactiva, la sesión continúa sin guardián.

### REQ-002: el servidor de herramientas se declara como cada herramienta lo pide

- **CA-002-01** Donde la documentación oficial vigente fija archivo y forma, Fragua los escribe sin perder lo que la persona tenía y sin escribir ningún secreto.
- **CA-002-02** Donde no se pudo confirmar, no escribe nada y lo dice.
- **CA-002-03** Un archivo dedicado a declarar servidores que Fragua pasa a escribir queda protegido frente al agente, como los de las demás herramientas. El archivo general de una herramienta, que la persona edita para otras cosas, no cambia de trato.

### REQ-003: cada dato de herramienta tiene fuente y fecha

- **CA-003-01** Para GitHub Copilot, Cursor, Devin (antes Windsurf), opencode, Kiro, Goose y Zed, la documentación de compatibilidad dice qué dirección oficial se leyó y en qué fecha para cada dato, y qué no se pudo confirmar.
- **CA-003-02** Un dato que la fuente vigente contradice se corrige; uno que no se pudo confirmar queda marcado como no verificado en el perfil.

### REQ-004: ninguna herramienta recibe skills dos veces sin que se diga

- **CA-004-01** Al instalar para varias herramientas, ninguna recibe en una carpeta propia las mismas skills que ya lee de otra carpeta instalada; si no se puede evitar, se avisa y se dice qué carpetas son.
- **CA-004-02** Al instalar para Zed se avisa de lo que Fragua no activa en ella y de lo que ella leerá de las carpetas de otras herramientas, según su documentación vigente.

## 4. Fuera de alcance

Probar las herramientas con un modelo o instalar en el equipo de quien desarrolla las que no estén. Decidir si el agente puede seguir editando los archivos generales que hoy edita (decisión del dueño). El transporte por red del servidor de herramientas (otra especificación).

## 5. Riesgos

Todo sale de documentación y código publicados, leídos en una fecha: la herramienta puede cambiar al día siguiente. Una comprobación más estricta puede bloquear una acción legítima cuya forma no se conocía.
