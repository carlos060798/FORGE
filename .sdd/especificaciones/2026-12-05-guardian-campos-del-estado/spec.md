# Especificación: el guardián protege los campos del estado que deciden un avance o una aprobación y que aún no protegía

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: la segunda especificación en el mismo proyecto (spec `2026-12-04-segunda-especificacion`, ADR-79) añadió campos al estado que un agente puede escribir o quitar con la herramienta de escritura
> Relacionada con: specs `2026-11-27-aprobacion-verificable-en-todos-los-caminos` y `2026-12-04-segunda-especificacion`

## 1. Contexto y motivación

El guardián solo protegía `spec_aprobado` y `pipeline_step` en `.sdd/estado.json`. Desde la segunda especificación el estado lleva además `spec_del_ciclo` y `ciclo_desde`: sin ellos se pierde la comprobación de que la etapa es de otra especificación. El registro de avances forzados (`avances_forzados`) deja constancia de lo forzado y también se podía quitar. Y `plan_aprobado` y `product_design_aprobado`, que deciden o condicionan un avance, tampoco estaban protegidos.

La revisión de los campos del estado que lee la máquina de etapas (`core/state-machine.js`), las tareas y la especificación del ciclo, con lo que escriben los comandos `/sdd.*`, dio este reparto:

- Solo los escribe el motor (nunca un comando): `spec_del_ciclo`, `ciclo_desde`, `avances_forzados`. Se protegen igual que `spec_aprobado`.
- Los escriben a petición de la persona los propios comandos, con un programa en línea: `plan_aprobado` (`/sdd.planificar`) y `product_design_aprobado` (`/sdd.diseñar confirmar`). Se protegen de la edición directa (herramienta de escritura, redirecciones, `sed -i`), pero no del programa en línea, que el guardián no distingue del de la orden.
- Los escriben los comandos y deciden un avance, y no se protegen: `ir_generado` y `ir_path`, la especificación activa (`especificacion_activa`, `spec_activa`, `spec_draft_path`), `fase_actual`, `plan_activo` y `tareas_generadas`.

## 2. Objetivo

Que un agente no escriba ni quite con la herramienta de escritura ni desde la terminal los campos que solo el motor escribe, ni edite a mano las confirmaciones que escriben los comandos, sin detener `fragua step`, `fragua aprobar`, `/sdd.planificar`, `/sdd.diseñar confirmar` ni `/sdd.tareas`; y declarar lo que queda sin cubrir.

## 3. Requisitos y criterios de aceptación

### R001. Campos que solo escribe el motor

- **CA-001-01** Escribir, cambiar o quitar `spec_del_ciclo`, `ciclo_desde` o `avances_forzados` en `.sdd/estado.json` se detiene con la herramienta de escritura, desde la terminal y con un programa en línea, también cuando el nombre se escribe con escapes.
- **CA-001-02** Reemplazar entero el estado que ya guarda uno de esos campos se detiene aunque el texto nuevo no lo nombre.
- **CA-001-03** Leerlos, `fragua step`, `fragua aprobar` y `fragua status` siguen permitidos.

### R002. Confirmaciones que escriben los comandos

- **CA-002-01** Editar `plan_aprobado` o `product_design_aprobado` con la herramienta de escritura o con una redirección, `sed -i` o una copia sobre el estado se detiene; también reemplazar entero el estado que ya los guarda.
- **CA-002-02** El programa en línea que escriben `/sdd.planificar` (aprobar el plan) y `/sdd.diseñar confirmar` sigue permitido, y leer esos campos también.

### R003. Sin falsos positivos

- **CA-003-01** Escribir en `.sdd/estado.json` otros campos, crear el archivo cuando no existe y nombrar estos campos en otros archivos sigue permitido.

## 4. Fuera de alcance

- Que la persona confirme de verdad `plan_aprobado` y `product_design_aprobado`: son confirmaciones dadas en la conversación, sin firma.
- Los campos que los comandos escriben y que deciden un avance: `ir_generado`, `ir_path`, la especificación activa, `fase_actual`, `plan_activo` y `tareas_generadas`.
- Los archivos de tareas (`.sdd/estado-tareas.json` y `.estado-tareas.json`).
- Cualquier edición que no nombre el campo (un `old_string` como `false,`).
