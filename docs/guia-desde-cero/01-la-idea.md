# 1. La idea

> Escrito para: una persona que no conoce el proyecto, que quizá ya usa un asistente de programación con inteligencia artificial y quiere saber, sin adornos, qué problema intenta resolver Fragua, cómo lo hace y qué no debe esperar de él.

Fecha de los hechos: 2026-11-28, sobre el commit `5e83456`. Versión descrita: `5.0.0-beta.1` (beta, sin publicar en npm).

> **Actualización 2026-11-29 (rama local `tmp/unificar`, sin publicar).** Este capítulo se escribió sobre `5e83456`. Desde entonces se integraron en esa rama el arreglo del guardián en proyectos `commonjs` (D2), el endurecimiento del guardián (fases 1A y 1B), la fusión de `settings.json` en `init`, `--help` por subcomando, la constitución provisional y la corrección de los fixtures de las pruebas (D13). Las salidas «reales» de los ejemplos **no se volvieron a ejecutar** salvo donde se dice lo contrario; donde una salida cambió, lo indica una nota «Actualización». Los puntos abiertos del guardián siguen en [el capítulo 4](04-ciclo-y-seguridad.md#4-lo-que-esta-seguridad-no-hace).

**Cómo leer las etiquetas.** Este capítulo usa las del análisis DOFA del proyecto (`docs/analisis/DOFA-2026-11-28.md`, análisis interno, no publicado: donde este capítulo cita el DOFA, no hay una fuente que puedas abrir): **[V]** verificado ejecutando o leyendo el código; **[C]** lo declara un crítico o un documento y no se repitió; **[D]** deducido por lectura; **[O]** opinión. Cuando algo lo comprobé yo ejecutando un comando, lo digo. Lo que no lleva etiqueta es una explicación, no una medición.

---

## Índice

1. [Versión corta](#1-versión-corta)
2. [El problema](#2-el-problema)
3. [La idea central, con una analogía](#3-la-idea-central-con-una-analogía)
4. [Qué es el desarrollo guiado por especificaciones](#4-qué-es-el-desarrollo-guiado-por-especificaciones)
5. [Por qué importa el código de salida](#5-por-qué-importa-el-código-de-salida)
6. [Quién decide qué](#6-quién-decide-qué)
7. [Qué parte es texto y qué parte es motor](#7-qué-parte-es-texto-y-qué-parte-es-motor)
8. [Qué NO es y qué NO promete](#8-qué-no-es-y-qué-no-promete)
9. [Para quién sirve y para quién no](#9-para-quién-sirve-y-para-quién-no)
10. [Qué puedes esperar hoy](#10-qué-puedes-esperar-hoy)
11. [Versión larga](#11-versión-larga)
12. [Lo que todavía no sabemos](#12-lo-que-todavía-no-sabemos)

---

## 1. Versión corta

Fragua es un conjunto de archivos de texto y una herramienta de línea de comandos que acompaña a un asistente de programación con IA (el anfitrión nativo es Claude Code). Obliga a escribir primero una especificación, que una persona aprueba, y después hace que un agente escriba pruebas y otro escriba el código. Las pruebas se ejecutan en un contenedor sin red, y el éxito o el reintento lo decide el código de salida de esas pruebas, no la opinión del modelo. Está en beta, con un solo mantenedor y sin publicar. Su idea central es defendible y poco común entre las alternativas revisadas, pero hoy es difícil de reproducir sin Claude Code, una clave de API y Docker, y tiene incoherencias propias que se detallan abajo.

---

## 2. El problema

Un asistente de programación con IA escribe código rápido. El problema no es la velocidad. Es que el código suele quedar «casi correcto».

Dos cifras del contexto que usa el propio proyecto (`docs/PUBLICO-OBJETIVO.md`, que las toma de resúmenes de prensa sobre la encuesta de Stack Overflow de 2025): el 66 % de los encuestados se queja de soluciones «casi correctas, pero no del todo», y solo el 33 % confía en la precisión de la IA. **[C]**: son cifras de terceros leídas en artículos, no en la fuente original, y no prueban nada sobre Fragua; solo describen el dolor que el proyecto dice atacar.

Tres formas concretas de ese dolor:

1. **El modelo corrige su propio examen.** Si el mismo modelo escribe el código y las pruebas, tiende a escribir pruebas que su código pasa. Una prueba que nunca pudo fallar no informa de nada.
2. **El veredicto es una opinión.** Cuando el asistente dice «listo, funciona», es texto generado. Puede ser cierto o no. No es un resultado reproducible.
3. **Nadie fijó qué se quería.** Una instrucción vaga produce una implementación vaga. Cuando falla, no hay un documento contra el que comparar.

Y una cuarta, de otra naturaleza: **el código generado se ejecuta en tu equipo**. Un modelo puede producir código dañino sin que nadie lo pretenda. La constitución del proyecto lo reconoce como principio (Principio V) y dice que, antes del ciclo verificado, el motor ejecutaba ese código directamente en el equipo del usuario.

### Diagrama 1: el problema, sin el marco y con él

Qué se debe ver: a la izquierda, el modelo ocupa todos los puestos (escribe, prueba y juzga); a la derecha, esos puestos se reparten y el último (el juicio) lo da un programa, no el modelo.

```mermaid
flowchart LR
    subgraph SIN["Sin el marco"]
        A1["Idea vaga"] --> A2["Modelo escribe codigo"]
        A2 --> A3["Modelo escribe pruebas"]
        A3 --> A4["Modelo dice: funciona"]
        A4 --> A5["Persona confia o revisa todo"]
    end
    subgraph CON["Con el marco"]
        B1["Idea"] --> B2["Especificacion escrita"]
        B2 --> B3["Persona aprueba"]
        B3 --> B4["Agente 1 escribe pruebas"]
        B4 --> B5["Agente 2 escribe codigo"]
        B5 --> B6["Contenedor sin red ejecuta pruebas"]
        B6 --> B7["Codigo de salida decide"]
    end
```

Este diagrama es una simplificación mía de lo que describen `README.md` y `docs/core-concepts.md`. «Sin el marco» no es una medición de cómo trabaja nadie: es el caso extremo que el proyecto quiere evitar.

---

## 3. La idea central, con una analogía

### La analogía

Piensa en un taller que fabrica piezas.

- Antes de empezar, el cliente firma un **plano** (la especificación).
- Un empleado **fabrica la pieza**, otro distinto **escribe las pruebas de medición** y el que fabrica **no puede cambiar los instrumentos** de medida.
- La pieza se mide en una **cámara cerrada**, donde no entra ni sale nada, y el instrumento solo da una luz verde o una roja.
- Si la luz es roja, la pieza vuelve al empleado. Si pasa de un número de intentos o de un presupuesto, el taller se detiene y llama al jefe.

Fragua es esa organización del taller aplicada a un asistente de IA. La luz verde o roja es el código de salida.

### Dónde la analogía miente

Una analogía honesta dice dónde falla:

- **El plano lo puede escribir mal el cliente.** Si la especificación está mal, la pieza será perfecta y no servirá. Fragua no sabe si pediste lo correcto.
- **El instrumento puede estar mal calibrado.** Si las pruebas son flojas, la luz verde no vale nada. El propio proyecto lo admite: que las pruebas pasen no prueba que el código sea correcto (`docs/limitations.md`, primera fila) **[V]** como declaración del proyecto.
- **Los empleados no son personas.** Son instrucciones en archivos Markdown que un modelo interpreta. Pueden desviarse de su rol. El proyecto lo dice así: «los agentes son archivos Markdown, no procesos».
- **La cámara cerrada solo está probada en un tipo de taller.** El aislamiento con Docker real se probó en Windows con Docker Desktop; en Linux y macOS, no.

### En una frase

> Que otro rol escriba las pruebas y que un contenedor sin red, no un modelo, decida si el código del modelo funciona, con un tope de gasto y tu aprobación.

Es la frase de valor del propio proyecto (`docs/PUBLICO-OBJETIVO.md`, sección 4).

---

## 4. Qué es el desarrollo guiado por especificaciones

Primero, los términos, que usaré sin volver a explicarlos:

| Término | Qué significa aquí |
|---|---|
| **Especificación (spec)** | Un documento que dice qué debe hacer el software y por qué, con criterios que se pueden comprobar, antes de escribir código. |
| **Desarrollo guiado por especificaciones (SDD, del inglés Spec-Driven Development)** | Trabajar en este orden: especificación, plan, tareas, código. La spec manda. |
| **Agente** | Aquí, un conjunto de instrucciones (un archivo de texto) que le dice al modelo qué papel jugar: arquitecto, tester, implementador. |
| **Anfitrión** | La herramienta donde corre el asistente. El nativo es Claude Code. |
| **Hook** | Un pequeño programa que el anfitrión ejecuta antes o después de usar una herramienta. Fragua lo usa para bloquear cosas. |
| **Contenedor** | Un entorno aislado (Docker) donde se ejecuta código sin tocar tu equipo. «Sin red» significa que dentro no hay internet. |
| **Código de salida** | El número con que termina un programa. Por convención, 0 es «todo bien» y cualquier otro número es «algo falló». |
| **`.sdd/`** | La carpeta del proyecto donde Fragua guarda cada artefacto: especificaciones, estado, registros. |

### El recorrido

Según el README, una idea pasa por estas etapas: `idea → discovery → ir → design → spec → [aprobación humana] → plan → tasks → code → done`. Cada etapa deja un archivo en `.sdd/` y se puede retomar.

Las etapas explicadas:

- **idea**: lo que quieres, en una frase.
- **discovery**: se exploran preguntas.
- **ir** (Interpreted Requirement, requisito interpretado): la idea convertida en una estructura con funciones, restricciones y ambigüedades.
- **design**: diseño del producto.
- **spec**: la especificación.
- **plan**: cómo se construirá.
- **tasks**: la lista de tareas.
- **code**: implementación.
- **done**: terminado.

La máquina de estados que las gobierna tiene nueve valores y ocho transiciones, todas hacia delante **[V por lectura]** (`docs/core-concepts.md`).

### Diagrama 2: el recorrido, de la idea a la verificación

Qué se debe ver: una línea de etapas y un bucle al final donde decide el código de salida. La aprobación de la spec es la única que exige firma verificable con `fragua aprobar spec`, pero **no es el único punto de decisión humana**: la máquina de estados también exige que el diseño de producto esté aprobado (`product_design_aprobado`, salto `design` → `spec`; `core/state-machine.js`) y el ciclo se detiene y pide una decisión en doce motivos de pausa (capítulo 4). El diagrama simplifica.

```mermaid
flowchart LR
    idea["idea"] --> discovery["discovery"]
    discovery --> ir["ir"]
    ir --> design["design"]
    design --> spec["spec"]
    spec --> aprobar{"Persona aprueba la spec"}
    aprobar -->|"si"| plan["plan"]
    aprobar -->|"no"| spec
    plan --> tasks["tasks"]
    tasks --> code["code: ciclo verificado"]
    code --> prueba{"Codigo de salida de las pruebas"}
    prueba -->|"0"| done["done"]
    prueba -->|"distinto de 0"| code
```

Dos matices del diagrama:

- El bucle real tiene más salidas que «distinto de 0 vuelve a code»: topes de iteraciones, tope de gasto y «éxito sospechoso» detienen el ciclo y piden una decisión humana (`docs/core-concepts.md`, sección «El ciclo verificado»).
- Mostrar la etapa `code` con un solo bloque simplifica mucho. El detalle está en `docs/ciclo-verificado.md`, que este capítulo no repite.

### Ejemplo 1: el estado de un proyecto recién instalado (salida real)

Ejecuté `init` y `status` en una carpeta temporal fuera del repositorio. Esta es la parte útil de lo que devolvió `status` (quité los colores del terminal):

```text
Paso actual:    idea — Idea inicial
Actualizado:    n/a

Siguiente paso: discovery
  → fragua step discovery
```

Y después de `fragua step discovery`:

```text
✓ Pipeline avanzado: idea → discovery
  Descubrimiento
  Siguiente: fragua step ir
```

Lo que enseña: el estado es un dato que la herramienta lleva, no una impresión del modelo. Se puede consultar sin llamar a ningún modelo.

### Ejemplo 2: el marco rechaza un salto (salida real)

En la misma carpeta intenté saltar de `discovery` a `spec`:

```text
✗ Transición inválida: discovery → spec. Transiciones válidas desde discovery: [ir]
  Para forzar la transición: fragua step spec --force --motivo "por qué"
```

Lo que enseña: las reglas del recorrido las aplica código, no una petición educada al modelo. Y también enseña un límite: existe `--force` con un motivo, que deja un evento firmado. Saltarse el proceso es posible; lo que no se puede es hacerlo sin que quede registro (`docs/core-concepts.md`). La aprobación de la spec añade su propia comprobación (sección 6).

---

## 5. Por qué importa el código de salida

Esta es la parte que, según el análisis, distingue a Fragua. Conviene explicarla despacio.

### El problema de dejar que el modelo decida

Para saber si una tarea está terminada hay dos maneras:

1. **Preguntarle al modelo** si cree que funciona. La respuesta es texto. Dos ejecuciones pueden dar dos respuestas. No se puede probar ni auditar.
2. **Ejecutar las pruebas y mirar el número con que terminan.** Con la misma entrada y el mismo entorno, el resultado se repite.

Fragua toma la segunda. Es el Principio VI de su constitución: las decisiones que dirigen el flujo (éxito, reintento, parada) se basan en códigos de resultado y en el estado de control, no en buscar texto en una salida ni en el juicio de un modelo. Y el código lo cumple de forma comprobable: las rutas del ciclo salen de funciones puras sobre el código de salida y el estado (`core/ciclo/router.js`, según `docs/core-concepts.md`) **[V por lectura]**.

### Qué cambia en la práctica

| Con un veredicto del modelo | Con un veredicto por código de salida |
|---|---|
| «Creo que funciona» | Las pruebas terminaron con 0 o con otro número |
| Depende de cómo se redacte la pregunta | No depende de la redacción |
| No hay nada que repetir | Se puede repetir la ejecución |
| Un modelo puede convencerse a sí mismo | El veredicto lo calcula un programa sobre una ejecución real; un pase aún puede ser engañoso en parte (por eso existen el motivo `exito_sospechoso` y la medición por mutación), y que pase no prueba que el código sea correcto |

### Los cuatro pilares que lo sostienen

Para que el código de salida signifique algo hacen falta cuatro cosas, y el proyecto las implementa como reglas del motor (`README.md`, `docs/core-concepts.md`):

1. **Otro rol escribe las pruebas.** El implementador no puede crearlas ni modificarlas (garantía G3 en `docs/GARANTIAS-Y-LIMITES.md`).
2. **Rojo obligatorio.** Se comprueba que las pruebas *fallan* antes de que exista la implementación. Unas pruebas que ya pasan se rehacen una vez; si siguen pasando, se pide revisión humana.
3. **Aislamiento.** Las pruebas corren en un contenedor sin red. Si Docker no está disponible, el ciclo se detiene con el código 4 y no degrada a ejecutar en tu equipo.
4. **Tope de gasto y paradas.** Hay un tope por sesión (2 USD por defecto) y pausa para que una persona decida cuando el ciclo no puede terminar solo.

Hay un quinto elemento opcional: la medición de las pruebas por mutación (se alteran líneas del código y se mide cuántas alteraciones detectan las pruebas). Por defecto solo informa.

### Lo que el código de salida NO resuelve

Esto pesa tanto como lo anterior:

- **Unas pruebas pobres dan un verde sin valor.** Un comando que siempre sale con 0 pasa. El propio proyecto lo declara para las «puertas de calidad»: «Un comando que siempre sale con 0 pasa» (`docs/GARANTIAS-Y-LIMITES.md`).
- **Verde no es correcto.** El proyecto lo dice así: «Que las pruebas pasen no prueba que el código sea correcto; un pase se puede falsear parcialmente» (`docs/limitations.md`).
- **El juicio se desplaza, no desaparece.** Si el modelo no decide, alguien decide qué pruebas valen. Esa persona eres tú, al aprobar la spec y al revisar.

### Qué dicen las comparaciones, con su reserva

Según el informe de competidores (2026-11-28), entre los marcos de desarrollo guiado por especificaciones revisados ninguno presenta la verificación por código de salida en un contenedor sin red como rasgo central. Dos reservas importantes, porque este es el punto donde más se podría exagerar:

- **[C]** Esa comparación sale de resúmenes de buscador, no de las páginas oficiales de cada herramienta. El informe lo dice expresamente.
- El mismo informe señala que el sandbox de Claude Code y los entornos de Devin «se acercan», aunque ninguno cierra el bucle «genera, ejecuta, decide el reintento por código». Tampoco hay mediciones que contrasten la ventaja.

### Diagrama 3: quién decide qué

Qué se debe ver: tres columnas de responsabilidad. La persona decide el alcance y aprueba; el modelo propone texto y código; el código de salida da el veredicto. Ninguna decisión de «éxito» pasa por el modelo.

```mermaid
flowchart TB
    subgraph PERSONA["Persona"]
        P1["Dice que quiere"]
        P2["Aprueba la spec"]
        P3["Decide cuando el ciclo se detiene"]
    end
    subgraph MODELO["Modelo de IA"]
        M1["Redacta spec, plan y tareas"]
        M2["Escribe pruebas"]
        M3["Escribe codigo"]
    end
    subgraph CODIGO["Codigo de Fragua"]
        C1["Aplica el orden de etapas"]
        C2["Ejecuta pruebas en contenedor"]
        C3["Decide exito o reintento"]
        C4["Corta por tope de gasto o iteraciones"]
    end
    P1 --> M1
    M1 --> P2
    P2 --> C1
    C1 --> M2
    M2 --> M3
    M3 --> C2
    C2 --> C3
    C3 --> C4
    C4 --> P3
```

Una advertencia sobre la caja «Aprueba la spec»: es el punto más delicado. Lo desarrollo en la sección siguiente.

---

## 6. Quién decide qué

### La aprobación humana, tal como funciona

No se puede pasar de `spec` a `plan` sin ejecutar `fragua aprobar spec`, que exige una terminal interactiva y teclear un código de un solo uso. Deja un registro (quién, cuándo, qué y el hash del archivo) en `.sdd/aprobaciones.jsonl` y la transición comprueba ese registro firmado (`README.md`, `docs/core-concepts.md`).

### Sus límites, declarados por el propio proyecto

- Prueba que alguien ejecutó la aprobación, **no** que la revisó.
- La clave con que se firma es un archivo legible por el mismo usuario del sistema operativo que ejecuta el agente. Un agente con tus permisos podría fabricar el registro. La firma es local y no la puede verificar un tercero (`docs/GARANTIAS-Y-LIMITES.md`) **[V como declaración; el DOFA, D10, anota que falta probarlo en un terminal real]**.
- Existe `step --force --motivo` para saltarla; deja un evento firmado.

### Una incoherencia del propio proyecto

La constitución de Fragua (Principio II) dice que ningún agente ni comando marca una aprobación por su cuenta. El DOFA documenta que el 2026-11-28 se aprobaron 11 especificaciones en un solo bloque «por delegación del dueño, pendiente de ratificación», anotado por un agente tras una respuesta en el chat **[V]**. Además, la constitución sigue «pendiente de ratificación» desde 2026-10-03 **[V]**. El proyecto ya lo reconoce en una especificación en borrador (`gobierno-delegacion`).

Esto importa para este capítulo por una razón: el marco predica una disciplina («la aprobación es humana») que su propio repositorio no cumple del todo. No invalida la idea, pero es un dato sobre madurez que el lector debe tener.

### Ejemplo 3: una constitución en miniatura (ejemplo ilustrativo)

La «constitución» es el documento de principios de un proyecto. Este es el ejemplo que da la propia documentación (`docs/core-concepts.md`), un fragmento de una constitución ficticia:

```markdown
# Constitución — TaskFlow

## Stack
- Backend: Node.js 20 + Fastify
- Tests: Vitest

## Prohibido
- NUNCA: `eval(`
- NUNCA: `console.log`
```

Salida ilustrativa del efecto: un hook lee los patrones tras «NUNCA» y, si un archivo recién escrito contiene uno, termina con código 2 y un mensaje al agente. Dos reservas reales: es un hook que corre *después* de escribir (el archivo ya está escrito; no se revierte), y es una comparación de texto, no un análisis del código (`docs/core-concepts.md`). Es una mitigación, no una barrera.

---

## 7. Qué parte es texto y qué parte es motor

Este es un punto que confunde a quien llega: Fragua mezcla dos cosas de naturaleza muy distinta.

- **Texto que el modelo interpreta.** Los comandos `/sdd.*`, los agentes y las skills son archivos Markdown. No son código ejecutable. Dicen al modelo qué hacer, y el modelo puede desviarse.
- **Código que se ejecuta.** El motor (`core/`), la línea de comandos (`cli/`) y los hooks son programas de Node. Estos sí se comportan igual cada vez.

Las garantías fuertes del proyecto viven en la segunda parte. La documentación lo dice con una fórmula: la garantía es de **contención, no de detección**. Aunque el modelo obedezca por completo a un archivo hostil, no tiene con qué leer lo vetado, salir a la red ni ejecutar un comando propio (`docs/GARANTIAS-Y-LIMITES.md`).

### Diagrama 4: mapa de texto y motor

Qué se debe ver: dos zonas. La de texto (blanda: el modelo la interpreta) y la de motor (dura: se ejecuta igual siempre). El veredicto y el aislamiento están en la zona dura.

```mermaid
flowchart TB
    subgraph TEXTO["Texto: lo interpreta el modelo (puede desviarse)"]
        T1["39 comandos sdd"]
        T2["14 agentes"]
        T3["31 skills"]
        T4["Plantillas"]
    end
    subgraph MOTOR["Motor: codigo que se ejecuta igual cada vez"]
        K1["Maquina de estados"]
        K2["Ciclo verificado"]
        K3["Sandbox en Docker sin red"]
        K4["Tope de gasto"]
        K5["fragua verificar"]
    end
    subgraph GUARDIAN["Guardian: hooks de Claude Code"]
        G1["Bloquea comandos destructivos y algunos secretos"]
    end
    TEXTO -->|"el modelo propone"| MOTOR
    GUARDIAN -.->|"red de seguridad, no limite"| TEXTO
```

Tres cifras de ese mapa, y de dónde vienen: 39 comandos, 14 agentes y 31 skills son las que da el README; el perfil esencial instala 6 comandos, los 6 agentes activos y las 9 skills que usan (medido por `tests/perfil-esencial-medido.test.js`); hasta el 2026-12-04 llegaban también los 14 agentes y las 31 skills.

### El guardián, sin inflarlo

El guardián es un hook que bloquea ciertos comandos antes de ejecutarlos. El README dice que «bloquea secretos». El DOFA (D5) comprobó que eso está inflado **[V]**:

- Se bloquean `cat .env` y `rm -rf /`.
- Pasaban `cat .en*`, `cat .e?v`, `curl -d @.env`, `cat ~/.ssh/id_rsa` y la herramienta de lectura sobre `~/.ssh/id_rsa`. Actualización 2026-12-01 (repetido con el hook actual): `cat .en*`, `cat .e?v` y la herramienta de lectura sobre `~/.ssh/id_rsa` **ya se bloquean**; siguen pasando `curl -d @.env` y `cat ~/.ssh/id_rsa` por Bash.

La documentación de garantías ya lo llama «red de seguridad, no un límite»; la defensa fuerte la dan el aislamiento del contenedor y el motor del ciclo, no el hook. Hay un segundo matiz: `doctor` comprobó en mi ejecución que el guardián «bloquea uno peligroso (2)» y deja pasar uno benigno, lo cual es cierto y no contradice lo anterior: lo que pasa son variantes que el guardián no reconoce.

### Ejemplo 4: la garantía en una frase concreta (de la documentación del proyecto)

La garantía G3 dice que el implementador no puede crear ni modificar las pruebas. En términos de uso:

1. El agente de pruebas escribe `tests/suma.test.js`.
2. El implementador intenta cambiar ese archivo para que pase.
3. El motor lo rechaza. El archivo queda como estaba.

Esto es una descripción ilustrativa en tres pasos, no una captura. Lo respalda una prueba automática del repositorio (`tests/proyecto-hostil.test.js`, según la tabla de garantías), no una ejecución con un modelo real que yo haya hecho. El propio documento aclara que esas pruebas usan un modelo guionizado que obedece al ataque, y que no hay medición con ningún modelo real de si el delimitador reduce la obediencia.

---

## 8. Qué NO es y qué NO promete

Esta sección tiene el mismo peso que las secciones anteriores. Está construida a partir de `docs/limitations.md`, `docs/GARANTIAS-Y-LIMITES.md` y el DOFA.

### Qué NO es

| No es | Por qué lo decimos |
|---|---|
| Un generador «no-code» | El README dice «No (todavía)» a quien espera no-code: necesitas Docker, una clave de API y leer los veredictos del ciclo. Ojo: el DOFA (D12) señala que el comando `/forge` se dirige a un «citizen developer» y promete «yo me encargo del resto», lo que contradice ese mensaje **[V]**. |
| Un servicio | No hay servidor de Fragua. Lo único que sale de tu equipo son las llamadas al proveedor del modelo (`docs/introduction.md`). |
| Un reemplazo de la revisión humana | El proyecto recomienda revisar el diff y ejecutar las pruebas tú antes de hacer commit (`docs/limitations.md`). |
| Un producto maduro | Un solo mantenedor, paquete sin publicar, ninguna herramienta de terceros probada (DOFA, D8) **[V]**. |
| Una herramienta para tareas de cinco minutos | Para una tarea puntual, el recorrido spec, plan y tareas cuesta más que el cambio (`docs/limitations.md`). |
| Una capa de seguridad completa | El guardián es una red de seguridad; hay rodeos conocidos (D5). |

### Qué NO promete

- **Corrección del código.** Pasar las pruebas no prueba que sea correcto.
- **Ahorro de horas ni «cero errores».** `docs/PUBLICO-OBJETIVO.md` indica que no existen mediciones propias de errores ni de horas, y que las cifras de documentos antiguos («0 bugs», «40h a 15h») no tienen respaldo en el repositorio.
- **Funcionar igual en todos los sistemas.** El aislamiento con Docker real se probó en Windows con Docker Desktop. Sin probar en Linux ni macOS.
- **Funcionar con cualquier modelo.** Solo Anthropic se ha probado con llamadas reales. OpenAI, Ollama y Gemini, contra servidores falsos.
- **Funcionar con cualquier herramienta de código.** Ninguna herramienta distinta de Claude Code está probada en una instalación real.
- **Integraciones externas.** GitHub, GitLab y Jira solo se probaron contra servidores simulados.
- **Que lo gastado coincida con tu factura.** El gasto calculado nunca se comparó con una factura.
- **Cumplimiento normativo.** No hay certificación ni evidencia de que satisfaga a un auditor.
- **Cualquier lenguaje.** Solo JavaScript/TypeScript, Python y Go en el ciclo.
- **Independencia de la revisión.** El DOFA (D14) apunta que 381 de unos 411 commits están bajo un mismo usuario local y que la verificación habitual es «autoevaluación» **[C]**. La suite de pruebas la escribe, en buena parte, el mismo tipo de sistema que valida.

### Debilidades vigentes el 2026-11-28 (con el estado al 2026-11-29)

Lista del DOFA, en el orden en que importan a quien llega por primera vez. Todas **[V]** salvo indicación:

1. **La integración publicada estaba en rojo (D13).** En `origin/desarrollo` (`5e83456`) fallaban 40 pruebas en Linux y en Windows, casi todas de `fragua run` y `fragua resume`. La causa eran los **fixtures de las pruebas** (no preparaban una aprobación firmada frente a la puerta nueva; mensaje del commit `8604ee2`), no un defecto del producto, y no tiene relación con el alias `especificacion_activa`. Está reparado en local, **sin publicar**: el estado de la CI sobre un commit nuevo **no está verificado**. El commit anterior (`9689619`) estaba en verde.
2. **El primer paso del camino documentado probablemente se detenía (D3).** *Actualización 2026-11-29: en `tmp/unificar`, si falta la constitución, `/sdd.especificar` crea una provisional marcada «BORRADOR — sin ratificar» y sigue; no ratifica nada. Sin probar dentro de Claude Code real.* Lo que se vio el 2026-11-28: `/sdd.especificar` ordena ejecutar `/sdd.constitucion` primero, y ese comando no se instala en el perfil esencial. Lo comprobé en parte: en mi carpeta temporal tras `init` los comandos instalados fueron `forge`, `sdd.especificar`, `sdd.estado`, `sdd.implementar`, `sdd.planificar` y `sdd.tareas`, y la carpeta `.sdd/memoria` no contenía ningún archivo (no hay `constitucion.md`). Lo que no sé es qué hace el modelo dentro de Claude Code ante esa orden **[D]**.
3. **`fragua ui` no arrancaba en Windows (D7).** Corregido en `tmp/unificar` (`pathToFileURL`), sin publicar.
4. **El guardián quedaba roto tras `init` en proyectos `"type": "commonjs"` (D2).** Corregido e integrado en `tmp/unificar` (`init` copia `guardian/package.json` con `"type": "module"`); sin publicar.
5. **Documentación desactualizada o contradictoria (D6).** Cifras viejas, una ayuda que enseña una sintaxis que ya no existe, y `fragua --help` que no lista `aprobar`. Un ejemplo que vi yo: la constitución del repositorio habla de «dos dependencias» y el DOFA cuenta tres.
6. **Riesgo por nombres sin publicar (A7).** La documentación usa `npx fragua …` en varios sitios (el 2026-11-29 `fragua --help` ya no recomienda `fragua mcp`, pero otros documentos siguen con `npx fragua`; se corrige en la fase de documentación); como el paquete no está publicado, `npx` ejecutaría lo que exista con ese nombre en npm. El README avisa de que `npx forge` descarga otro paquete.
7. **El marco no se aplica a sí mismo del todo (D4).** 53 especificaciones: 25 en borrador, 17 en implementación, 11 aprobadas y ninguna completada.
8. **Superficie grande (D9) y tiempos (D11).** Medidos por el DOFA en una máquina Windows: `--help` 0,5 s, `doctor` 7,4 s, `init` 23,9 s en su primera ejecución. Varían según la máquina.

---

## 9. Para quién sirve y para quién no

Fuente principal: el README y `docs/PUBLICO-OBJETIVO.md` (fecha 2026-10-13; sus puntuaciones de ajuste son una estimación del propio proyecto, no una medición).

### El README, en una línea

- **Sí:** quien programa o supervisa código y quiere un proceso con especificación, pruebas y trazabilidad.
- **No (todavía):** quien espera «no-code».

### El detalle de `PUBLICO-OBJETIVO.md`

| Segmento | Ajuste (0 a 5, estimación del proyecto) | Por qué |
|---|---|---|
| Desarrollador individual con Claude Code, proyecto pequeño | 4 | Es donde están las ejecuciones probadas, hechas por el autor; no consta ningún usuario externo |
| Educadores y aprendices | 3 | Enseña spec, pruebas y veredicto; Docker y claves son fricción |
| Equipos pequeños | 2 | Sin proyectos grandes ni monorepos probados |
| Consultoras y agencias | 2 | Varios stacks no entran en el modo ciclo |
| Equipos con requisitos de auditoría | 2 | No hay evidencia de que satisfaga a un auditor |
| Mantenedores de código abierto | 1 | Integración con GitHub sin probar con cuenta real |
| Empresas reguladas | 1 | Faltan SSO, políticas, soporte y CI en Linux probado |

### Perfil ideal, según el proyecto

Un desarrollador que usa Claude Code a diario, en Windows con Docker Desktop, con un proyecto pequeño de JavaScript/TypeScript, Python o Go que ya tiene pruebas automáticas. El trabajo que quiere resolver: «que el código que genera el modelo lo juzgue algo que no sea el mismo modelo, y poder dejar la tarea sin que gaste de más».

### Quién debería esperar

- Equipos en Linux o macOS, o con CI propio (CI de Linux sin verde a 2026-11-09 según `docs/limitations.md`).
- Usuarios de OpenAI u Ollama como proveedor principal.
- Quien dependa de integraciones con GitHub, GitLab o Jira.
- Monorepos, proyectos grandes, Java, Rust o C#.
- Quien exija cifras de ahorro: no existen.
- Empresas reguladas.

### Señales de que no es lo tuyo

- Quieres cambiar una línea y seguir: usa tu herramienta de código directamente.
- No puedes o no quieres instalar Docker.
- No tienes una clave de API de un proveedor de modelos (con una excepción: hay vías parciales sin clave de Anthropic, como Ollama, el proveedor de pruebas, `--motor clasico` y `fragua verificar`; DOFA, D1).
- Esperas que un asistente te lleve de la mano sin leer nada.

### Un matiz que sirve a otro público

El DOFA (F7, O5) señala que `fragua verificar` funciona sin modelo, se expone por MCP y la metodología puede exportarse a Spec Kit y OpenSpec **[C]**. Es decir, la verificación se puede usar separada del resto. Esto *no* está comprobado por mí; lo cito como un camino posible, no como una capacidad que haya ejecutado.

---

## 10. Qué puedes esperar hoy

### Diagrama 5: línea de «qué puedes esperar hoy»

Qué se debe ver: una escala de confianza, de lo más comprobado (a la izquierda) a lo no probado (a la derecha). La mayor parte de las promesas de «funciona en cualquier sitio» caen a la derecha.

```mermaid
flowchart LR
    A["Comprobado por ejecucion<br/>init, status, step, doctor<br/>en una carpeta temporal"]
    B["Comprobado por pruebas automaticas<br/>ciclo con modelo guionizado<br/>y Docker falso"]
    C["Probado en un solo entorno<br/>Docker real en Windows<br/>modelo real: Anthropic"]
    D["Sin probar<br/>Linux y macOS con Docker real<br/>otras herramientas de codigo<br/>GitHub GitLab Jira reales"]
    A --> B --> C --> D
```

### Lo que sí puedes esperar (con las reservas dichas)

- Una herramienta de línea de comandos que instala metodología y guardián en un proyecto y lleva un estado visible. **Lo comprobé** con `init`, `status`, `step` y `doctor` en una carpeta temporal.
- Un ciclo de implementación con pruebas escritas por otro rol, ejecutadas en un contenedor sin red. Está probado con Docker real **solo en Windows 11 con Docker Desktop**, y con 24 ejecuciones pequeñas con Anthropic en octubre de 2026, hechas por el autor (`docs/introduction.md`, `docs/PUBLICO-OBJETIVO.md`) **[C]**.
- Un tope de gasto de 2 USD por sesión por defecto. El cálculo nunca se comparó con una factura.
- Una suite de unas 4900 pruebas locales **[V por el DOFA]**. El 2026-11-28 pasó la CI sobre el commit `9689619`: Linux (Node 20 y 22), Windows y Docker real. **No cubre macOS.**

### Lo que no deberías esperar hoy

- Instalar con `npm install -g fragua`: el paquete no está publicado. Hoy se instala clonando el repositorio.
- Que el camino del README funcione sin tropiezos a la primera (D3, D6, D13).
- Que una persona sin conocimientos técnicos lo use sola.
- Soporte con plazos: una persona mantiene el proyecto y no hay plazos garantizados.

### Ejemplo 5: lo que cuesta empezar (salida real)

El `doctor` en una carpeta recién inicializada, en una máquina sin clave de API configurada, dio estas dos advertencias de clave. *Actualización 2026-11-29:* la reauditoría contó entonces al menos ocho líneas con aviso (MCP opcionales ausentes, `CLAUDE_AGENT_NAME`, la comprobación `hooks-contract`…); tras la fase 2D, en una instalación limpia de Claude sin clave, volví a ejecutar `init` y `doctor` y salen estas dos de la clave (más un aviso de latencia si Docker tarda en responder, que me ocurrió una vez); lo demás pasa a información **[V, ejecutado en una carpeta temporal]**:

```text
⚠  ANTHROPIC_API_KEY no está definida — los agentes LLM no funcionarán con el proveedor anthropic
⚠    Solución: export ANTHROPIC_API_KEY=... (o cambia de proveedor con FORGE_LLM_PROVIDER)
```

Lo que enseña: antes de generar una sola línea hay requisitos de entorno (clave y Docker). La herramienta los dice con claridad y propone un siguiente paso, lo cual el DOFA (F6) cuenta como fortaleza: la mayoría de los errores de la CLI dicen qué hacer **[V]**. También enseña la otra cara: sin esos requisitos no llegas al ciclo.

---

## 11. Versión larga

Fragua es un marco de trabajo para desarrollar software con un asistente de inteligencia artificial sin dejar que ese asistente se juzgue a sí mismo.

**El problema.** Los asistentes de programación producen código con rapidez, pero con frecuencia «casi correcto». Cuando el mismo modelo escribe el código, escribe las pruebas y declara el resultado, el veredicto es una opinión. Además, el código generado suele ejecutarse en el equipo de quien lo pidió, y la petición original suele ser vaga.

**La respuesta de Fragua.** Combina una metodología y un motor. La metodología es desarrollo guiado por especificaciones: se escribe y se aprueba una especificación antes del plan, de las tareas y del código. Los pasos se guardan en archivos de la carpeta `.sdd/`, de modo que se puede retomar el trabajo. La metodología se entrega como archivos Markdown (comandos, agentes y skills) que un modelo interpreta. El motor es código de Node: una máquina de estados, un ciclo de implementación, un aislamiento con Docker sin red y un tope de gasto.

**El ciclo.** Un agente escribe pruebas y se comprueba que fallan. Otro implementa y no puede tocar las pruebas. Las pruebas corren en el contenedor y el código de salida decide: éxito, reintento o parada para pedir una decisión humana. Un fallo del entorno, un tope de iteraciones o el gasto agotado detienen el ciclo, y mientras nadie decide no se gasta nada.

**Qué lo distingue.** Entre los marcos de especificaciones que revisó el análisis de competidores, ninguno presenta como rasgo central este bucle de «generar, ejecutar aislado, decidir por código de salida». Esa afirmación viene de resúmenes de buscador, no de las páginas oficiales, y no hay mediciones que la contrasten. El resto de la metodología (especificación, plan, tareas) sigue un patrón que comparten otros marcos, y el modo de planificar ya lo traen los asistentes base. La metodología completa en español es un nicho: el análisis no halló un marco equivalente, también con reservas.

**Qué no es.** No es «no-code». No garantiza que el código sea correcto: unas pruebas pobres dan un verde sin valor. Su guardián es una red de seguridad con rodeos conocidos. La aprobación humana demuestra que alguien ejecutó la aprobación, no que la leyera, y un agente con tu mismo usuario podría falsificarla.

**Estado.** Versión `5.0.0-beta.1`, sin publicar en npm, un solo mantenedor. Con modelo real solo se probó Anthropic. El aislamiento se probó con Docker real solo en Windows. La CI del 2026-11-28 pasó sobre un commit y quedó en rojo sobre el siguiente (40 pruebas fallan en `fragua run` y `fragua resume`). El propio repositorio no aplica del todo su regla de aprobación humana: aprobó 11 especificaciones en bloque por delegación y su constitución sigue pendiente de ratificación.

**Para quién.** Un desarrollador que ya usa Claude Code, en Windows con Docker, con un proyecto pequeño en JavaScript, TypeScript, Python o Go que ya tenga pruebas. No para equipos regulados, ni para quien esté en Linux o macOS esperando garantías, ni para quien busque ahorros medidos.

**Conclusión del análisis, y la mía.** El DOFA concluye que la idea central es defendible y poco común, y que lo demás coincide con el patrón de otros marcos. La apuesta realista, dice, es una capa de verificación y seguridad más una metodología en español, no un marco general. Estoy de acuerdo con esa lectura, con una condición: hay que repetirla junto con sus reservas. Hoy es una beta honesta en sus límites, difícil de reproducir sin Claude Code, una clave y Docker, con deuda de coherencia en su gobierno.

---

## 12. Lo que todavía no sabemos

Lista de lo que este capítulo **no pudo comprobar** o que está declarado sin prueba. Si algo de esto cambia, este capítulo queda desactualizado.

### Sobre el funcionamiento

1. **El flujo `/sdd.*` dentro de Claude Code.** No se ejecutó. No sé si, ante la orden «ejecuta /sdd.constitucion primero», el modelo se detiene o continúa (DOFA, D3) **[D]**.
2. **Docker real fuera de Windows.** El aislamiento no está probado en Linux ni en macOS.
3. **La instalación documentada** (`git clone` y `npm install -g .`). No se ejecutó. Yo usé `node cli/index.js` directamente.
4. **El comportamiento en macOS.** La CI no lo cubre.
5. **El ciclo verificado con un modelo real, hoy.** No lo ejecuté. Las 24 ejecuciones de octubre las hizo el autor y no se repitieron aquí **[C]**.
6. **La aprobación en un terminal real.** El DOFA (D10) señala que falta la prueba. Yo no ejecuté `fragua aprobar`.
7. **Si el delimitador de «dato no confiable» reduce la obediencia de un modelo real.** El estudio correspondiente (`modelo-real.md`, S0.4) no se ejecutó (`docs/GARANTIAS-Y-LIMITES.md`).
8. **Que el gasto calculado coincida con la factura.** Nunca se comparó.

### Sobre la comparación con otras herramientas

9. **Que ningún otro marco use verificación por código de salida como rasgo central.** Sale de resúmenes de buscador, no de las páginas oficiales (DOFA F1, informe de competidores) **[C]**.
10. **Cifras de terceros:** estrellas de Spec Kit (más de 96 000), OpenSpec, BMAD (unas 49 000), precios de Kiro y Cursor. Pueden estar desactualizadas o contradecirse entre fuentes. No las uso como hechos propios.
11. **El estado actual de estrellas y precios** de cualquier competidor.
12. **Cualquier herramienta de terceros con Fragua.** Ninguna está probada en una instalación real.

### Sobre el mercado y el público

13. **Cuántos usuarios querrían un ciclo con verificación en Docker.** No hay cifra fiable (`docs/PUBLICO-OBJETIVO.md`: «no verificado»).
14. **Las dos cifras de Stack Overflow (66 % y 33 %).** Las leí a través del documento del proyecto, que a su vez las toma de artículos; no abrí la encuesta.
15. **Las puntuaciones de ajuste por segmento (0 a 5).** Son estimaciones del propio proyecto, sin método publicado **[O]**.
16. **Las oportunidades y amenazas del DOFA** (el estándar abierto de skills, la absorción por los productos base) son hipótesis de un crítico con resúmenes de buscador **[C]**.

### Sobre la autoría y la revisión

17. **Revisión independiente.** No se ha hecho (`docs/GARANTIAS-Y-LIMITES.md`; DOFA D14). La mayoría del contenido es generado por IA y autoverificado **[C]**.
18. **Licencia.** `LICENSE` y `GOVERNANCE.md` nombrarían a titulares distintos (A8) **[C]**. No lo comprobé.

### Una advertencia final sobre este mismo capítulo

Los fragmentos «salida real» salen de comandos que ejecuté en una carpeta temporal con `node cli/index.js` sobre el repositorio de análisis (`tmp-analisis`), (el DOFA toma `5e83456` como base; no comprobé que esta copia coincida con ese commit). Si el código cambia, esas salidas pueden cambiar. Los fragmentos marcados como «ilustrativo» o «descripción en tres pasos» no son capturas.


---
**Navegación:** [Índice](00-indice.md) · [La estructura →](02-estructura.md)
