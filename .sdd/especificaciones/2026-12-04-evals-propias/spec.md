# Especificación: evals propias del marco

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Brecha: P-05 del plan maestro (2026-12-02)

## 1. Contexto y motivación

El marco no tiene forma de saber si un cambio en sus instrucciones (agentes, comandos y skills) o un cambio de modelo hace que el trabajo salga mejor o peor. Las evaluaciones deterministas que existen solo cubren la barrera de seguridad, que no usa modelo. Los fallos reales ya recogidos en auditorías, revisiones y pruebas del repositorio son material para un conjunto de tareas que se pueda repetir.

## 2. Requisitos y criterios de aceptación

### HU-001 Un conjunto de tareas sacado de fallos reales

- **CA-001-01** El conjunto tiene entre 20 y 50 tareas. Cada una declara su origen (el fallo real del que sale, con un archivo del repositorio donde consta), las instrucciones de la metodología que mide (un agente, comando o skill que existe), un enunciado, los archivos de partida y un calificador.
- **CA-001-02** El calificador decide por código de salida, nunca por la opinión de un modelo.
- **CA-001-03** Cada tarea trae una solución correcta, que su calificador acepta, y una defectuosa que reproduce el fallo, que su calificador rechaza.

### HU-002 Gasto acotado

- **CA-002-01** Sin un tope de gasto válido no se ejecuta nada.
- **CA-002-02** No se inicia ninguna llamada cuyo coste máximo estimado no quepa en lo que queda del tope. Al llegar ahí la ejecución se detiene y queda marcada como incompleta.
- **CA-002-03** Una respuesta sin datos de consumo detiene la ejecución.

### HU-003 Varios intentos y resultados honestos

- **CA-003-01** Cada tarea se intenta varias veces; el informe da la proporción de aciertos por tarea y en total, el gasto y las llamadas.
- **CA-003-02** Un fallo del proveedor o del entorno de calificación no se cuenta como fallo del modelo: se anota aparte y la ejecución no se da por completa.
- **CA-003-03** Lo que el modelo escribe queda dentro de la copia desechable de la tarea; una escritura rechazada hace fallar el intento; el informe no contiene secretos.
- **CA-003-04** El código producido por un modelo solo se ejecuta en el entorno aislado. Si no está disponible, la ejecución se detiene y lo dice.

### HU-004 El arnés se puede comprobar sin modelo

- **CA-004-01** Hay un modo de autocomprobación que recorre todas las tareas con el proveedor de pruebas, sin red ni claves: la solución correcta pasa y la defectuosa falla. Su informe dice que comprueba el arnés y no la calidad de ningún modelo.
- **CA-004-02** Fuera de ese modo, con el proveedor de pruebas no se mide nada.
- **CA-004-03** De una ejecución con el proveedor de pruebas no se puede guardar ni comparar una línea base.

### HU-005 Línea base por versión y modelo

- **CA-005-01** Una ejecución completa se puede guardar como línea base, identificada por la versión del marco, el proveedor y el modelo. No se reemplaza sin pedirlo.
- **CA-005-02** Comparar con una línea base informa, por tarea, las que empeoran y las que mejoran, y termina con fallo si alguna empeora más que el margen. Una tarea cuya definición cambió se informa como no comparable.

## 3. Fuera de alcance

Medir conversaciones largas o el ciclo completo con varios roles; comparar costes entre proveedores; publicar resultados; ejecutar evaluaciones con un modelo real en la integración continua sin que una persona lo lance.
