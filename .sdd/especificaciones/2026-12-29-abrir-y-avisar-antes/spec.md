# Especificación: ver lo construido y avisar antes de gastar

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con otras herramientas para personas no técnicas (brechas 1, 7 y parte de la 4).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

Fragua terminaba de construir y no decía cómo ver el resultado. En una carpeta dentro de muchas otras, el entorno aislado no podía leer el proyecto y se descubría después de pagar dos llamadas al modelo. Y una tarea en pausa no se podía ni mirar sin tener elegido un proveedor de modelos.

## 2. Criterios de aceptación

### HU-001 Ver lo construido

- **CA-001-01** Con una página, una sola orden la enseña en el navegador, da su dirección y esta responde bien. No ejecuta nada del proyecto y se cierra con Ctrl+C.
- **CA-001-02** La página solo se ve desde el mismo equipo. No se entrega nada de fuera de su carpeta, ni archivos o carpetas ocultos, ni los del estado de Fragua, ni claves, se escriba la ruta como se escriba o se llegue por un enlace.
- **CA-001-03** Con un programa se usa la forma de arrancar que declara el proyecto (configuración, plan o manifiesto). Si no la hay, se dice y se da un paso concreto.
- **CA-001-04** Antes de ejecutar un programa se enseña la orden exacta y se pide confirmación a la persona en su terminal. Un agente o una sesión sin terminal no pueden confirmarla, y no se ejecuta nada.
- **CA-001-05** Se espera a que el programa responda antes de abrir el navegador. Si termina antes o no responde, se dice.
- **CA-001-06** Al cerrar no queda en marcha ningún proceso de los que arrancó, también en Windows.
- **CA-001-07** Se puede pedir solo la dirección, sin abrir el navegador.
- **CA-001-08** Al terminar bien una construcción se nombra esa orden, solo si en ese proyecto hay algo que abrir.

### HU-002 Avisar antes de gastar

- **CA-002-01** Un proyecto dentro de muchas carpetas se puede construir y verificar con aislamiento, sin moverlo.
- **CA-002-02** Si aun así el entorno aislado no puede leer la carpeta, la construcción se detiene sin ninguna llamada al modelo y dice por qué y adónde mover el proyecto.
- **CA-002-03** El diagnóstico hace la misma comprobación cuando el proyecto va a usar aislamiento, y lo cuenta como problema.

### HU-003 Mirar una pausa

- **CA-003-01** Sin proveedor de modelos, retomar sin decidir muestra la tarea en pausa, el motivo y las opciones, sin ninguna llamada ni cambio.
- **CA-003-02** Decidir «continuar», o retomar sin nada en pausa, sigue exigiendo el proveedor con el mismo código de salida.

## 3. Fuera de alcance

- Publicar en internet, compilar el proyecto o instalar sus dependencias.
- Aislar el programa que se abre: corre en el equipo de la persona, por eso se confirma.
- Los textos del diagnóstico y de la instalación en la ruta guiada.
