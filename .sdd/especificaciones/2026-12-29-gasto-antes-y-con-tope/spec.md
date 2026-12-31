# Especificación: saber el gasto antes de firmar y que el tope valga para todas las llamadas

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con otras herramientas, brecha 10 de personas no técnicas (N10) y brecha 11 de programadores (P11, G-11).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

Una construcción de 8 tareas gastó 874.436 tokens cuando el tope diario es de 600.000, y nadie lo supo antes de empezar. El tope se comprobaba con lo ya gastado: la última llamada podía pasarse, un segundo intento no se comprobaba, y con la suscripción una respuesta sin consumo declarado contaba cero.

## 2. Requisitos y criterios de aceptación

### RF-001 Ninguna llamada con el tope agotado

- **CA-001-01** Antes de cada llamada del ciclo, de sus repeticiones y de `doctor` se aparta lo máximo que puede costar. Si no cabe, no se hace.
- **CA-001-02** Varios procesos a la vez no superan el tope, ni en dinero ni en el cupo diario de la suscripción.
- **CA-001-03** Si el proveedor no informa del consumo, o su programa falla, se cuenta una estimación y no cero.
- **CA-001-04** Lo que apartó un proceso que murió no bloquea para siempre: en dinero se suelta y en la suscripción se da por gastado.

### RF-002 Al llegar al tope

- **CA-002-01** La tarea queda en pausa con motivo `presupuesto`, lo hecho se guarda y al seguir no se repite lo pagado. El mensaje dice qué hacer.
- **CA-002-02** Ampliar el tope lo decide una persona en su terminal y con un código; un agente o un guion no puede.
- **CA-002-03** Una sesión que agotó el cupo de un día se puede retomar al siguiente.

### RF-003 Estimación antes de gastar

- **CA-003-01** `fragua aprobar spec` y `fragua run` enseñan, antes de la firma y de la primera llamada, el tope y las llamadas previstas como intervalo, marcadas como estimación, en dos líneas como mucho.
- **CA-003-02** Con la suscripción dicen si cabe en lo que queda hoy. Si no cabe, proponen repartirlo y no cambian el tope.
- **CA-003-03** Las cifras salen de tareas terminadas del proyecto o de construcciones registradas. Sin datos se dice; no se da un importe inventado.
- **CA-003-04** `--detalle` explica de dónde sale cada cifra.
- **CA-003-05** No poder estimar no impide firmar ni construir.

## 3. Decisiones

- **Construcciones registradas:** un sistema de reservas en Python (4 tareas, 12 llamadas) y un sistema de notas (8 tareas, 29 llamadas, 874.436 tokens). Se usan mientras el proyecto tenga menos de tres tareas terminadas.
- **Intervalo:** el de la tarea que menos y que más gastó, por el número de tareas. Es fácil de explicar y no presume de una precisión que no hay con tan pocos datos.
- **Dinero:** solo con importes del propio proyecto, porque depende del modelo.
- **Comprobar lo máximo y no lo gastado:** un tope muy ajustado se detiene algo antes. A cambio, no se supera.

## 4. Fuera de alcance

- Contrastar las cifras con una factura.
- Que `FRAGUA_BUDGET_USD` pida un código: es la forma documentada de fijar el tope en automático.
- Un tope común a varios proyectos: el cupo sigue siendo por proyecto y día.
