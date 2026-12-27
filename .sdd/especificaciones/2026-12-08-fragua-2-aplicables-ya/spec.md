# Especificación: cambios «aplicables ya» de la ronda Fragua 2.0

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-08
> Origen: plan de la ronda «Fragua 2.0» (propuesta externa evaluada, consenso y dictamen del jurado), fichas AY-01, AY-02, AY-03, AY-04, AY-05, AY-10 y AY-11.

> **Aviso importante.** Estos siete cambios **se aplicaron en el árbol de trabajo antes de que esta especificación se aprobara**, por encargo expreso, con la prueba escrita antes y comprobada en rojo. No hay commit. **El dueño decide si se conservan**, si se cambian o si se deshacen; hasta entonces esta especificación sigue en borrador y nada de lo aplicado cuenta como aprobado. AY-05 además necesitaba el sí del dueño para adelantarse a la puerta de garantías: ese sí no consta.

## 1. Contexto y motivación

Una evaluación externa de Fragua y nuestra propia revisión encontraron defectos pequeños, que ninguna postura discute en el fondo: el contrato publicado no admite un veredicto que el código ya emite, una orden ejecuta un módulo del proyecto, el servidor de herramientas no respeta las rutas que la persona protegió, los textos prometen una compatibilidad que no existe, y el arranque del panel y el detector de cortes tienen fallos de borde.

## 2. Objetivo

Corregir esos defectos sin tocar el guardián, sin dependencias nuevas, sin decisiones de arquitectura nuevas y sin cambiar ninguna conducta que no sea la del defecto.

## 3. Requisitos y criterios de aceptación

- **CA-001-01 (AY-01)** El contrato público admite todos los veredictos que el código de `verificar` emite, incluido `no_verificable` con el código 5. Suben dos esquemas (`resultado-verificar` a 1.5 y `veredicto` a 1.1), cada uno con su copia congelada, y el mapa de vocabularios lo recoge. La prueba recorre la lista de veredictos que exporta el código, no una lista escrita a mano.
- **CA-001-02 (AY-02)** `aprobar` trata como no válido un estado que no es un objeto (un valor suelto, una lista o nulo) igual que uno ilegible: sale con 1, deja el archivo intacto y su aviso no invita a borrarlo. Cada rama de error de la orden tiene su prueba.
- **CA-001-03 (AY-03)** La orden de decisiones carga solo el módulo del paquete instalado, nunca uno que traiga el proyecto.
- **CA-001-04 (AY-04)** El servidor de herramientas, en su perfil completo, aplica las rutas protegidas del proyecto al escribir y también al leer, con el mismo lector que ya usa `verificar`; si no puede leer esa lista, no lee ni escribe nada.
- **CA-001-05 (AY-05)** Ni las órdenes, ni sus mensajes, ni los documentos que viajan en el paquete, ni lo que escribe la exportación prometen compatibilidad con Spec Kit u OpenSpec. Una lista cerrada de frases, escrita antes del cambio, lo comprueba; prohíbe frases, no palabras: los valores de las opciones se quedan. Los documentos históricos que las nombran lo avisan arriba.
- **CA-001-06 (AY-10)** El panel valida el puerto, escucha solo en la dirección local, anuncia la dirección con el puerto real cuando ya escucha y avisa si no puede abrir el navegador.
- **CA-001-07 (AY-11)** El detector de cortes forzados no acusa una línea que empieza por un nombre que solo comienza como una salida (por ejemplo, una función «quitar…»), y sigue acusando las salidas de verdad.

## 4. Decisiones que quedan al dueño

1. Conservar, cambiar o deshacer cada uno de los siete cambios.
2. AY-04: la lista protegida también impide **leer** por el servidor de herramientas. Es lo que el código ya hacía con esa lista; se eligió por coherencia. Si se prefiere que solo impida escribir, es un cambio de una línea y de una prueba.
3. AY-05: aceptar o no que se adelantara a la puerta de garantías.
4. AY-01: el contrato es «preliminar hasta 5.0.0»; documentar `no_verificable` registra una incompatibilidad que ya estaba publicada (antes salía como fallo con 1).

## 5. Fuera de alcance

- AY-06 (ya hecha), AY-07, AY-08 y AY-09.
- Cambiar el formato de la exportación o el nombre de sus archivos (es otra ficha del plan).
- El guardián y sus archivos.
