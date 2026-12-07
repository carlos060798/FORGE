# Especificación: probar lo que se publica, y no callar lo que no protege

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: revisión final por agentes de la beta pública (bloqueante B1 y hallazgos M1, A1 y A2).

## 1. Contexto y motivación

La verificación se hacía sobre la rama de trabajo, no sobre lo que se publica. La copia pública deja fuera archivos, y una comprobación que los exigía fallaba solo allí: la integración continua del repositorio público, la publicación y `npm publish` se habrían detenido. Además, tres situaciones quedaban sin decir que algo que la persona pidió o espera no está actuando.

## 2. Objetivo

Lo que se va a publicar se puede probar tal como lo recibirá quien lo descargue, y un fallo que solo aparece allí se ve antes de enviarlo. Una revisión exigida no se salta en silencio, y no se calla que el guardián o la exportación de trazas no están actuando.

## 3. Requisitos y criterios de aceptación

### Requisito 001: la copia pública pasa sus propias pruebas

- **CA-001-01** Una comprobación que mira algo que la copia pública no lleva se omite allí y dice por qué; fuera de una copia marcada se sigue exigiendo.
- **CA-001-02** Hay una orden que genera la copia, la extrae como la recibiría quien la descarga (con los permisos de ejecución) y ejecuta dentro las pruebas. Falla si fallan, no envía nada, no mueve ramas del repositorio y no deja restos.
- **CA-001-03** La suite del repositorio ejecuta, dentro de una copia generada de lo confirmado, las comprobaciones que dependen de qué archivos hay, de modo que ese tipo de fallo no espere a publicar.
- **CA-001-04** La secuencia de publicación pide ejecutar las pruebas dentro de la copia antes de enviarla.

### Requisito 002: una revisión exigida no se salta

- **CA-002-01** Con `revision.modo: exigir`, `fragua run` y `fragua resume` no usan el modo clásico, que no revisa: salen con el código de configuración no válida (7) sin ejecutar pruebas ni llamar a un modelo, se haya pedido el modo clásico como se haya pedido y también con `--force`.
- **CA-002-02** Con `revision.modo: informar`, el modo clásico corre y dice que esa ejecución no se revisa. Sin revisión pedida no cambia nada.

### Requisito 003: se dice cuando algo no está actuando

- **CA-003-01** Al instalar con una versión de Claude Code anterior a la que entiende el registro del guardián, se dice que el guardián no protege y a qué versión actualizar.
- **CA-003-02** Si la variable que activa la exportación de trazas tiene un valor que no se reconoce, se dice que la exportación queda apagada y qué valores valen, sin cambiar el resultado de la orden. Sin la variable, o apagada expresamente, no se dice nada.

## 4. Fuera de alcance

Publicar o enviar ramas. Repartir las funciones grandes. Poner al día la documentación antigua. Hacer que el modo clásico revise.

## 5. Riesgos

La comprobación incluida en la suite cubre una lista de archivos de prueba, no todos: la comprobación completa es la orden del requisito 001. Quien ya use `revision.modo: exigir` con el modo clásico dejará de ejecutar hasta quitar una de las dos cosas.
