# Especificación: construir en una copia de trabajo

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: inventario interno de brechas (6). Decisión técnica: ADR-100, en propuesta.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma, y no cambia el comportamiento por defecto.

## 1. Contexto y motivación

Fragua escribe en la misma carpeta en la que trabaja la persona. Mientras construye, los dos pueden cambiar el mismo archivo, y lo que ella tiene sin confirmar queda mezclado con lo generado. Otras herramientas construyen en una copia y dejan el resultado en una rama.

## 2. Criterios de aceptación

### HU-001 Construir sin tocar mi carpeta (RF-001)

- **CA-001-01** Con cambios sin confirmar en el proyecto, una construcción completa, otra cancelada y otra reanudada no tocan esos archivos, ni la rama, ni lo preparado en Git.
- **CA-001-02** El resultado queda en una rama propia de Fragua. Al empezar se dice qué no lleva la copia: lo que no está confirmado, las claves y lo que Git ignora.
- **CA-001-03** Se pide con una opción o con un ajuste del proyecto, y otra opción lo salta. Sin pedirlo, se construye en la carpeta, como hasta ahora. Si ya hay tareas hechas sin guardar en un commit, se dice y no se crea la copia, porque saldría sin ellas.

### HU-002 Decidir qué hago con ello (RF-002)

- **CA-002-01** La persona ve qué cambió y lo trae con una orden. Si las pruebas pasaron sobre lo mismo que se trae, no se pregunta más. No se hace ningún commit, y un asistente no puede traerlo.
- **CA-002-02** Traer no pisa nada: si los dos cambiaron el mismo archivo, lo dice y no toca nada. Lo que había se guarda antes y se puede recuperar. Los finales de línea no cuentan como cambio y se conservan los de la persona.
- **CA-002-03** Sin unas pruebas en verde sobre lo mismo hace falta un código. Un fallo a mitad deja la carpeta como estaba.
- **CA-002-04** Descartar enseña lo que se pierde, pide un código y dice cómo recuperarlo. Las tareas descartadas quedan por hacer.
- **CA-002-05** Un corte al borrar la copia no hace que parezca que a lo construido le faltan archivos.

### HU-003 Lo demás sigue igual (RF-003)

- **CA-003-01** El estado, el gasto, las aprobaciones y la evidencia viven en el proyecto. El `.sdd` que Git ponga en la copia no se lee ni se escribe.
- **CA-003-02** Un corte se retoma desde la carpeta de la persona, sin repetir lo pagado.
- **CA-003-03** Una segunda sesión a la vez se rechaza, y tampoco se puede traer ni descartar mientras se construye.
- **CA-003-04** Abortar una tarea cortada restaura la copia, no la carpeta de la persona.
- **CA-003-05** Los puntos de vuelta son de la copia mientras está abierta, y lo dicen.
- **CA-003-06** Dentro de la copia no se construye, ni se firma, ni se mira el estado: se remite al proyecto.
- **CA-003-07** Comprobar la carpeta avisa de que lo construido está en la copia, y se puede comprobar allí. Lo que se registra es evidencia del proyecto.

### HU-004 Seguridad y limpieza (RF-004)

- **CA-004-01** No se copian claves, ni siquiera las que Git tenga guardadas, y no traerlas no cuenta como haberlas borrado.
- **CA-004-02** Si en la copia hay algo que no se trae solo (una clave, por ejemplo), traer se detiene y lo nombra, sin enseñar su valor.
- **CA-004-03** Al borrar no se siguen enlaces ni uniones de Windows. Las copias que ya no usa nadie se ven y se borran con un código. No se toca ningún worktree ni carpeta que no haya creado Fragua.
- **CA-004-04** Una nota o una ficha de la copia falsificada, dañada o de otro proyecto no se obedece.
- **CA-004-05** La firma no se amplía por estar en la copia: si allí cambian la orden o los guiones de las pruebas, hay que firmar otra vez en los mismos casos que en la carpeta. El guardián no deja a un asistente escribir en la copia.

### HU-005 Donde no se puede, se dice (RF-005)

- **CA-005-01** Sin Git, sin commits o con submódulos se dice y no se construye en la carpeta en su lugar.
- **CA-005-02** Funciona en una subcarpeta del repositorio, con espacios, eñes y rutas largas.
- **CA-005-03** No se ejecuta ningún gancho ni filtro del repositorio.

## 3. Fuera de alcance

- Que sea el comportamiento por defecto. Lo que haría falta está en ADR-100, y lo decide el dueño.
- Varias tareas o varios agentes a la vez, cada uno en su copia.
- Mezclar dentro de un mismo archivo lo que cambiaron los dos. Se puede hacer con Git desde la rama.
- Enviar la rama a un servidor o abrir una solicitud.
- Que un asistente traiga lo construido.
