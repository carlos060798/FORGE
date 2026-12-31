# Plan de mejoras de Fragua

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> Tipo: Explicación
> Última revisión: 2026-12-30 (la fila F7 y las mejoras anotadas, contra el código de la 5.0.0-beta.4; el resto, 2026-12-05)
> Para quien va a probar la beta, programe o no.

> **Estado (2026-12-06): vigente.** Las herramientas objetivo de esta beta son Claude Code y Codex CLI; las demás son experimentales o no se han probado en una sesión real ([SOPORTE-POR-HERRAMIENTA.md](SOPORTE-POR-HERRAMIENTA.md)). Si algo difiere de [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md), manda esa página.

Fragua sale como **beta pública experimental**: se puede descargar, probar y criticar. Esta página dice en lenguaje llano en qué punto está, qué falta y qué pasa con lo que nos cuentes. Es una lista de intenciones, **sin fechas ni promesas**. Las cifras y los detalles técnicos están en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md); si algo difiere, manda esa página.

## Qué significa que sea experimental

- Las órdenes, los archivos y los formatos pueden cambiar de una versión a la siguiente.
- La mantiene **una persona**, en su tiempo disponible. No hay soporte garantizado.
- Puede fallar. No la uses sobre trabajo que no tengas guardado en otro sitio.
- Lo normal es que las pruebas del código generado se ejecuten **en tu propio equipo, sin aislamiento**. Si quieres aislarlas, se elige al escribir la especificación y hace falta Docker.
- El guardián que frena órdenes peligrosas es una red de seguridad, no una barrera.
- Si tenías una copia de Fragua anterior a esta beta, actualízala: esta versión trae correcciones de seguridad.

## Qué está probado

Probado con pruebas automáticas, casi todo solo en **Windows 11**. Windows 10 está admitido, pero no consta ninguna medición en él:

- Instalar Fragua en un proyecto, comprobar el entorno y revisar una página web sencilla.
- Que no se pase de la especificación al plan sin que alguien ejecute la aprobación.
- El recorrido completo de pruebas y código usando un **proveedor de pruebas**, que responde con un guion fijo en lugar de un modelo de inteligencia artificial.
- El aislamiento con Docker, en Windows 11, sobre un commit de la beta anterior a las últimas correcciones.
- Que los archivos para cada herramienta de código se instalan donde la documentación de esa herramienta dice que los lee (solo con Codex CLI y Gemini CLI se comprobó, sin modelo, que los descubren; ninguna se probó de principio a fin).

## Qué no está probado

| Asunto | Cómo está |
|---|---|
| Un **modelo real** | **No se ha medido ninguno**: no sabemos cuántas tareas resuelve, cuánto tarda ni si el gasto calculado coincide con la factura. Hubo ejecuciones sueltas, anteriores a la beta, en tareas pequeñas |
| **Linux** | Experimental. Las pruebas automáticas se pasaron el 2026-12-05 en un contenedor, sin Docker dentro; la integración continua pasa sobre la beta.4 desde el 2026-12-31, también con Docker real. No se ha usado de verdad |
| **macOS** | Sin probar por personas. La suite automática pasa en la integración continua (2026-12-31), en un trabajo que no bloquea |
| Herramientas de código | **Ninguna probada de principio a fin con un modelo.** El guardián de Claude Code solo se vio actuar en sesiones sin interfaz |
| GitHub, GitLab y Jira | Solo contra servicios **simulados**. Ninguna cuenta real |
| Camino para quien no programa | No se ha probado con personas |
| **Revisión independiente** | **No la hay para esta beta.** Quien escribió los cambios (agentes de inteligencia artificial) también los comprobó, y las especificaciones siguen sin aprobar por una persona |
| Usuarios de fuera | No consta ninguno. Tú puedes ser el primero |
| Publicación automática del paquete | Preparada y nunca ejecutada |
| Equipos de varias personas | No hay funciones de equipo |

Hay partes que declaramos expresamente como experimentales, entre ellas la integración con opencode: se ha puesto al día según su documentación, pero no se ha comprobado con la herramienta que su guardián actúe, y si la extensión no se carga la sesión sigue sin guardián.

## Fases

| Fase | Qué trae, en llano | Estado en esta versión |
|---|---|---|
| F0. Preparación | Punto de partida medido antes de tocar nada | Hecha |
| F1. Seguridad | Configuración que no se ignora en silencio, guardián reforzado, panel local corregido, y protección que un agente no baja sin ti: si pruebas en tu equipo, tu aprobación cubre también las tareas, la configuración y las órdenes de prueba | Incluida, con límites declarados que siguen abiertos ([GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md)). Probada con pruebas automáticas en Windows, sin revisión independiente |
| F2. Primer uso | Instalación que registra el guardián en Claude Code sin pasar por un intérprete de órdenes, pasos que piden pruebas de lo hecho, diagnóstico más claro | Incluida; falta confirmarla en una sesión real |
| F3. Salir en público | Textos, copia pública, publicación preparada | En curso: publicar y anunciar son pasos de la persona que mantiene el proyecto |
| F4. Herramientas y conexiones | Conexión con otras aplicaciones por red según el protocolo vigente, y puesta al día de lo que se instala para cada herramienta de código | Incluida; la conexión se probó en local y las herramientas se contrastaron con su documentación, **sin ejecutarlas** |
| F5. Integraciones | GitLab, permisos limitados en Jira, historias como incidencias de GitHub | Incluida, **solo probada con servicios simulados** |
| F6. Método y medición | No aprobar con dudas abiertas; revisión opcional del cambio y trazas para observabilidad (apagadas de serie); métricas de entrega con los datos que tú anotes; guía para Scrum y Kanban | Incluida; sin probar con un modelo real ni con un equipo |
| F7. Calidad y otras plataformas | Código más ordenado, Linux completo y pruebas en macOS | **No se ha hecho** en lo principal: las funciones centrales del guardián y del diagnóstico siguen sin partir ni caracterizar, las reglas del guardián han crecido mucho, el tipado estricto apenas mejoró (de 918 a 905 avisos al preparar la beta; 800 el 2026-12-30) y macOS sigue sin probar por personas. Sí se midió Linux, solo en un contenedor |

La idea es publicar versiones beta sucesivas a medida que las fases se cierren. El orden puede cambiar.

## Mejoras anotadas

Salen de pruebas de uso. Están **anotadas**, y salvo donde se dice otra cosa, no hechas. Cada una empezará por su especificación.

### Que no haya que cambiar de carpeta (anotada el 2026-12-08)

Qué se vio: Fragua se instaló en una subcarpeta y en el editor estaba abierta la carpeta de arriba. Los comandos `/sdd.*` no aparecieron. Además, el aviso «Siguiente paso: /sdd.planificar en Claude Code» se escribió en la terminal, como si fuera una orden.

Qué se quiere: la carpeta abierta en el editor es la raíz del proyecto, y allí quedan los comandos, el guardián y las especificaciones.

- Al instalar un proyecto nuevo, crear su carpeta y ofrecer abrirla en el editor.
- Si se instala en una subcarpeta de un repositorio, proponer su raíz y preguntar.
- Terminar la instalación diciendo qué carpeta abrir, y que los comandos `/sdd.*` van en el chat y no en la terminal.
- Que el diagnóstico avise cuando hay instalaciones en subcarpetas y ninguna en la raíz.
- Por comprobar: si al abrir la carpeta de arriba tampoco se carga el guardián de la subcarpeta. No se ha probado.

Fuera de esta beta: varios proyectos dentro de una misma carpeta con uno activo, porque cambia cómo funcionan las aprobaciones y el guardián.

### Lo que salió del consenso del 2026-12-08

Está **anotado, no aprobado**.

- Primero, cerrar huecos de gasto, evidencia y seguridad.
- Que, cuando algo se detenga, diga por qué. Hecho en parte.
- Que el plan que apruebas llegue a quien escribe el código. Hecho en parte.
- Menos pasos y una sola firma. La firma única ya existe: `fragua aprobar spec` cubre especificación, plan y tareas.
- Elegir la tecnología según lo que necesitas, o decidirla tú si sabes cuál quieres.
- Pantallas mejores, comprobadas de verdad.

### Lo que salió de la ronda «Fragua 2.0» (2026-12-08)

Una evaluación externa se comparó con el consenso anterior. El resultado es un plan en entregas, de garantías a diseño, **propuesto y no aprobado**.

- Siete correcciones pequeñas se aplicaron y van en npm desde la 5.0.0-beta.3: la exportación deja de prometer compatibilidad con Spec Kit y OpenSpec, el servidor de herramientas respeta las rutas que proteges, el panel comprueba el puerto y avisa si no abre el navegador, y otras cuatro de menor alcance.
- Lo demás sigue el orden de arriba: primero garantías, después textos y versión estable, y luego flujo, tecnología, diseño y catálogo.

## Cómo influye tu opinión (tu review)

1. Escribe en el [formulario de review de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md). Hace falta una cuenta de GitHub y lo que escribas es público. Vale en español o en inglés, y vale aunque todo haya ido bien.
2. **Lo primero que se atiende es la seguridad.** Un fallo de seguridad no va en el formulario ni en ningún sitio público: sigue [SECURITY.md](../SECURITY.md).
3. Después, lo que impida empezar: no se instala, no se entiende qué hacer, un mensaje deja sin salida.
4. Lo que contéis puede **cambiar el orden** de las fases F4 a F7, o hacer que una parte se rehaga o se quite.
5. Lo que no se vaya a hacer se dirá con su motivo, cuando se pueda contestar. Decide quien mantiene el proyecto, y no hay plazos.
6. En esta beta no se añaden herramientas de código nuevas: la lista está cerrada hasta probar las que ya hay.

Lo que más ayuda saber:

- ¿Conseguiste instalarlo? ¿Dónde te atascaste?
- ¿Entendiste qué había comprobado el programa y qué te tocaba mirar a ti?
- ¿Qué esperabas que hiciera y no hace?
- Si lo usaste con un modelo real: qué tarea, qué pasó y cuánto marcó tu factura.
- Si usas Linux, macOS o una herramienta distinta de Claude Code: qué funcionó y qué no.

Para probar sin gastar en modelo: [PROBAR-EN-5-MINUTOS.md](PROBAR-EN-5-MINUTOS.md).
