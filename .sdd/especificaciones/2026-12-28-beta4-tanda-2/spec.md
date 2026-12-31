# Especificación: cerrar el ciclo y no perder lo ya hecho

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-28
> Origen: consenso de los informes de la beta.3 (mejoras M7, M8, M10, M11 y parte de M20) y decisión D1 del dueño.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No toca el guardián ni las firmas ya registradas.

## 1. Contexto y motivación

Tras corregir algo y volver a firmar, las tareas ya terminadas dejaban de contar, no se repetían y el cambio no se podía cerrar sin forzarlo. El estado no enseñaba lo terminado. Las instrucciones de tres órdenes se contradecían o fallaban al seguirlas. No se podía abortar una tarea sin firma ni proveedor vigentes. Una instalación con un modo exigente nacía avisando de su propia configuración, y el diagnóstico no decía el perfil del servidor de herramientas que de verdad estaba declarado.

## 2. Criterios de aceptación

- **CA-001-01** Al firmar de nuevo se listan las tareas terminadas y la persona dice cuáles siguen valiendo; las confirmadas cuentan para cerrar. Sin una respuesta explícita no se firma nada.
- **CA-001-02** Una tarea terminada cuya definición cambió no se ofrece para confirmar, impide cerrar y se dice cómo rehacerla. Una tarea cambiada o que la persona dijo que ya no vale se repite en la siguiente ejecución.
- **CA-001-03** El estado muestra las tareas terminadas a partir de lo anotado al construir, sin escribir nada en la lista firmada, y el motivo por el que no se puede cerrar.
- **CA-001-04** Una tarea que espera decisión se puede abortar, con sus archivos restaurados y sin ninguna llamada a un modelo, aunque la firma o el proveedor no estén vigentes.
- **CA-001-05** Las instrucciones de planificar, de tareas y de implementar se pueden seguir al pie de la letra: en preparación no piden lo que ellas mismas descartan, ningún bloque termina en fallo cuando todo va bien, la construcción larga se lanza en segundo plano, el código de salida se lee según la terminal y el cierre se verifica y se anota.
- **CA-001-06** Tras instalar con un modo, pedir el estado no muestra avisos sobre la configuración que la propia instalación escribió.
- **CA-001-07** El diagnóstico dice el perfil del servidor de herramientas que está declarado en el proyecto, no uno supuesto.

## 3. Fuera de alcance

- Quién puede decidir en una pausa y el guardián (otra especificación).
- Retirar la interfaz por red.
- Que el motor cierre solo al terminar.
