# Especificación: lo instalado bloquea de verdad y el primer uso no despista

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: plan de la beta pública experimental, fase de primer uso (parte de instalación).
> Relacionada con: `2026-11-27-guardian-cierre-c07`, `2026-11-29-instalacion-y-primer-paso-2a`, `2026-12-06-diagnostico-sin-contradicciones` y `2026-12-06-docker-opcional-elegido-en-la-spec`.

## 1. Contexto y motivación

El guardián que la instalación registra en la herramienta de código principal se escribía como una orden que solo entiende uno de los intérpretes de órdenes: en un equipo con Windows sin ese intérprete no hacía su trabajo. Además, pedir una plantilla de configuración que no existe instalaba de todos modos; consultar el estado creaba carpetas; el diagnóstico de una instalación recién hecha mostraba problemas y líneas que confunden a quien llega por primera vez; la instalación seguía copiando al proyecto un panel que ya no se ejecuta y el diagnóstico lo anunciaba; y la página del panel pedía una hoja de estilos que el paquete instalado no lleva.

## 2. Objetivo

Quien instala queda con un guardián que no depende del intérprete de órdenes del equipo y que, ante cualquier fallo suyo, detiene la acción donde la herramienta lo permite, diciendo con claridad dónde no. Quien ya tenía la instalación anterior pasa a la nueva sin perder nada suyo. Y el primer uso (instalar, diagnosticar, consultar el estado) no engaña.

## 3. Requisitos y criterios de aceptación

### El registro del guardián

- **CA-001-01** La instalación registra el guardián de forma que no lo interpreta ningún intérprete de órdenes, y pide a la herramienta que detenga la acción si el guardián falla.
- **CA-001-02** Lo registrado, ejecutado como lo haría la herramienta desde otra carpeta, deja pasar una acción inofensiva y detiene una prohibida; en Windows se comprueba además lanzándolo desde los dos intérpretes de órdenes del equipo.
- **CA-001-03** Si el guardián falta o está dañado, lo registrado detiene la acción por sí mismo, sin depender de la herramienta.
- **CA-001-04** La instalación en la carpeta personal hace lo mismo, anclada en la carpeta personal.

### Quien ya tenía una instalación

- **CA-002-01** Instalar o actualizar sobre un registro anterior escrito por Fragua lo pasa al nuevo.
- **CA-002-02** Antes de cambiarlo se guarda una copia exacta del archivo; si no se puede guardar, no se cambia.
- **CA-002-03** Nada que no haya escrito Fragua cambia: permisos, otros ganchos y órdenes parecidas que la persona modificó.
- **CA-002-04** Repetir la orden no cambia nada ni crea más copias.
- **CA-002-05** El guardián que trae el complemento de la herramienta reconoce el registro nuevo y el anterior del proyecto.

### El diagnóstico del guardián

- **CA-003-01** Dice cuándo el registro instalado es el anterior y con qué orden se pasa al nuevo.
- **CA-003-02** Comprueba ejecutándolo que el registro nuevo deja pasar lo inofensivo y detiene lo prohibido, y no ejecuta nada que Fragua no haya escrito.
- **CA-003-03** Si puede saber la versión de la herramienta y es anterior a la que garantiza detener la acción ante cualquier fallo, lo cuenta como problema; si no puede saberla, dice cuál hace falta.

### Opciones que no existen

- **CA-004-01** Pedir una plantilla de configuración o de proyecto que no existe, o la opción sin valor, termina con error antes de escribir nada, ni en el proyecto ni en la carpeta personal.
- **CA-004-02** Lo mismo cuando la instalación pedida es la de la carpeta personal. Con una plantilla que existe no cambia lo que ya hacía.

### Consultar no escribe

- **CA-005-01** Consultar el estado, volcarlo o validarlo no crea archivos ni carpetas, ni en el proyecto ni en la carpeta personal.

### El diagnóstico recién instalado

- **CA-006-01** La falta del entorno aislado no cuenta como problema mientras ninguna especificación lo pida y el proyecto no lo exija; si lo piden, sí.
- **CA-006-02** No dice a la vez que la herramienta no está y que se detectó, no habla de archivos de prueba internos y resume en una línea las comprobaciones del paquete.
- **CA-006-03** Sin proveedor de modelos elegido no muestra tablas de modelos de proveedores que nadie eligió.
- **CA-006-04** Con la instalación en la carpeta personal, no reclama en el proyecto archivos del guardián que viven en la carpeta personal.
- **CA-006-05** Donde el modo de riesgo o el proyecto exigen aislamiento, no ofrece como salida probar en el equipo ni el motor sin aislamiento, porque contradicen lo exigido.
- **CA-006-06** No avisa de que ignora un valor que el proyecto no escribió; de uno que sí escribió por debajo del mínimo sigue avisando.

### El panel

- **CA-007-01** Pedir el panel al instalar no copia ninguna carpeta al proyecto y dice que el panel viene con el paquete y con qué orden se abre.
- **CA-007-02** Una copia que dejó una versión anterior ni se borra ni se cambia; instalar y diagnosticar dicen que no se usa, y sin ella no la mencionan.
- **CA-007-03** Todo lo que pide la página del panel lo entrega el propio panel con lo que viene en el paquete instalado: ninguna petición acaba en «no encontrado».

### Qué cambia de una especificación aprobada

`2026-11-27-guardian-cierre-c07` pide en CA-001-03 que, sin `node`, lo registrado termine con el código que bloquea. Sin intérprete de órdenes no hay quien lo haga desde el propio registro: ese caso pasa a depender de que la herramienta atienda la petición de bloquear cuando el gancho no puede arrancar, y solo las versiones recientes la entienden (ADR-67). Sus demás criterios se mantienen y se comprueban sobre la forma nueva. Aprobar esta especificación incluye aceptar ese cambio.

## 4. Fuera de alcance

- Confirmar en una sesión real de la herramienta que el guardián detiene una acción: queda pendiente del dueño.
- Los ganchos posteriores (memoria, contexto y convenciones), que registran y avisan pero no detienen nada.
- Las demás herramientas de código y sus registros.
- Las pruebas del ciclo y sus guardas.

## 5. Riesgos

- Una versión de la herramienta anterior a la que entiende el registro nuevo deja de tener guardián, o lo tiene sin la garantía de detener la acción cuando falla. La instalación y el diagnóstico lo dicen cuando pueden saber la versión; cuando no, dicen cuál hace falta.
- La copia previa queda junto al archivo original y puede contener lo mismo que él.
