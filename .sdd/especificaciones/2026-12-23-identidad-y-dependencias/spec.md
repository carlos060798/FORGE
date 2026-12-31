# Especificación: identidad del agente y tareas pendientes

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-23
> Origen: evaluación de Fragua del 2026-12-23, puntos 1 y 3 del plan de mejoras.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. Toca el guardián.

## 1. Contexto y motivación

La identidad del agente solo se leía del entorno, aunque el evento de la herramienta la puede traer. Y al retomar un trabajo, las tareas que no habían empezado no contaban; una tarea corría aunque su previa hubiera fallado, y los círculos de dependencias se ejecutaban sin aviso.

## 2. Criterios de aceptación

- **CA-001-01** Un agente de solo lectura nombrado en el evento queda sujeto a sus límites aunque el entorno no lo diga o diga otro: ni escribe archivos ni ejecuta órdenes que cambian algo.
- **CA-001-02** La memoria por agente se guarda con la identidad del evento cuando el entorno no trae ninguna.
- **CA-001-03** Un círculo de dependencias o una dependencia que no existe detiene la ejecución antes de empezar y se dice cuál es.
- **CA-001-04** Una tarea no se inicia si una previa suya no se completó. Se dice por qué, queda disponible para retomarla y la ejecución no se da por buena.
- **CA-001-05** Al retomar, las tareas que no habían empezado cuentan como pendientes y se ejecutan, salvo que alguna esté esperando una decisión: entonces no se inicia nada nuevo.
- **CA-001-06** Lo que la memoria del proyecto dice de los archivos de una tarea llega al implementador en los dos modos, sin secretos, como dato, y no cambia al reanudar.
- **CA-001-07** La memoria nombra los archivos por su ruta en el proyecto, venga como venga la ruta, y encuentra también las anotadas antes con la ruta completa.
- **CA-001-08** Por defecto la memoria se guarda en un solo sitio, el que se consulta. Las copias en otros formatos se escriben solo si se piden.
- **CA-001-09** Las pausas repetidas de una tarea, salvo las de presupuesto, generan la señal de mantenimiento; una comprobación de regresión que sale bien no cuenta como regresión.
- **CA-001-10** Cada gasto del motor dice agente, proveedor y modelo, y la consulta de consumo lo suma por agente y modelo hasta el total. Lo que no tiene importe no se cuenta como cero.

- **CA-001-11** Una prueba falla si aparece un ciclo de importaciones nuevo o un módulo que nadie usa. Lo conocido está en una lista con su motivo.

## 3. Fuera de alcance

- Unir los dos registros de eventos: es contrato público y pide versión mayor.
- Que un agente de solo lectura ejecute órdenes de Fragua: aflojaría el guardián.
- Lecciones aprobadas y carril de corrección directa.
