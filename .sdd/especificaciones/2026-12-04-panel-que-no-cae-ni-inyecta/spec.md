# Especificación: el panel no se cae, sirve sus archivos y muestra el proyecto como texto

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: plan de la beta pública, fase de seguridad (panel de observación).

## 1. Contexto y motivación

El panel muestra en el navegador lo que hay escrito en el proyecto: tareas, verificación, actividad y agentes. Una petición mal formada o un archivo con contenido inesperado podía detenerlo, en algunos sistemas no entregaba sus propios archivos, y parte de lo que leía del proyecto no se trataba como simple texto al dibujar la página.

## 2. Objetivo

El panel aguanta cualquier petición y cualquier contenido del proyecto, funciona igual en todos los sistemas y nada de lo que lee del proyecto puede convertirse en otra cosa que texto en la pantalla.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Una dirección mal formada, o que el panel no sabe interpretar, recibe una respuesta de error y el panel sigue atendiendo.
- **CA-001-02** Un archivo del proyecto con contenido inesperado (tipos distintos de los previstos, anidamiento desmesurado, una carpeta donde se esperaba un archivo) no detiene el panel, ni al pedirlo ni mientras lo vigila.
- **CA-002-01** La página del panel y todos los archivos que necesita se entregan en cualquier sistema.
- **CA-002-02** Ninguna dirección obtiene un archivo de fuera de las carpetas que el panel publica, tampoco a través de un enlace.
- **CA-002-03** La vista del flujo del proyecto se dibuja con los datos del proyecto.
- **CA-003-01** Todo texto que venga del proyecto se muestra como texto: no crea elementos, atributos ni estilos propios en la página.
- **CA-003-02** La página solo ejecuta y carga lo que entrega el propio panel, no puede incrustarse en otra página y cada respuesta declara su tipo sin dejar que el navegador lo adivine.
- **CA-003-03** Se conservan las comprobaciones de a quién se atiende (solo el propio equipo y sin otro origen), solo se admiten lecturas y un nombre de agente no sirve para buscar en otra carpeta.
- **CA-004-01** La orden que abre el panel arranca el panel del producto instalado, nunca un programa que venga con el proyecto.

## 4. Fuera de alcance

El panel sigue sin autenticación: cualquier proceso o cuenta del mismo equipo que pueda conectarse a él puede leer lo que muestra. No se cambia qué copia la instalación en el proyecto ni lo que dice el diagnóstico sobre esa copia. No se rediseña el panel.

## 5. Riesgos

Una política de carga estricta puede romper una vista que dependa de algo externo o escrito dentro de la página. Quien hubiera retocado a mano la copia del panel dentro de su proyecto deja de verla al abrirlo.
