# Especificación: quien llega nuevo termina el recorrido sin quedarse atascado

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: recorrido de la beta hecho por un agente que se comportó como una persona nueva (fase F3 del plan de la beta).
> Enmienda: la CA-D06 de `2026-11-29-instalacion-y-primer-paso-2d`, la CA-006-01 de `2026-12-04-instalacion-que-bloquea-de-verdad` y la CA-001-01 de `2026-12-06-diagnostico-sin-contradicciones`, solo en cuándo la falta de proveedor cuenta como problema (CA-007-04).

## 1. Contexto y motivación

Una persona nueva que sigue las guías tropieza antes de ver nada: en la terminal que Windows abre por defecto las órdenes no arrancan; una de las plantillas anuncia una especificación que luego no se puede aprobar; las órdenes que los mensajes proponen copiar fallan; una opción mal escrita se ignora sin decirlo; fijar el proveedor de modelos como dicen los textos no funciona y el error que sale oculta la causa.

## 2. Objetivo

Cada orden que Fragua propone se puede copiar y funciona, cada camino que anuncia tiene salida, y lo que Fragua no entiende lo dice antes de escribir nada.

## 3. Requisitos y criterios de aceptación

### Las órdenes no arrancan en la terminal por defecto de Windows

- **CA-001-01** Las guías de entrada, en español y en inglés, avisan antes del primer bloque de órdenes de que la terminal por defecto de Windows puede negarse a ejecutar las órdenes de instalación y la de Fragua, y dan cómo seguir: la forma de la orden que sí arranca, u otra terminal del propio Windows.
- **CA-001-02** El aviso no propone como primera salida rebajar la política de seguridad del equipo.

### Las órdenes propuestas se pueden copiar

- **CA-002-01** Toda orden que un mensaje, una guía o la ayuda propone copiar con un motivo trae un motivo que cumple el mínimo exigido.

### La plantilla deja un camino que termina

- **CA-003-01** Instalar con una plantilla en un proyecto sin estado deja su especificación registrada como activa, en borrador y sin aprobar.
- **CA-003-02** Desde ahí, aprobar (la persona, en su terminal) y avanzar a la planificación funciona sin pasos que no existan.
- **CA-003-03** El cierre de la instalación dice que la especificación está sin aprobar, dónde está y qué hacer; si el proyecto ya tenía estado, dice que no la registró.
- **CA-003-04** La especificación de la plantilla lleva a la vista dónde correrán las pruebas, como cualquier especificación nueva; si el modo del proyecto no admite probar en el equipo, dice que van en contenedor.

### Fijar el proveedor de modelos

- **CA-004-01** Cambiar una clave conocida que aún no está en la configuración la crea dentro de su sección, sin repetir la sección ni tocar lo demás.
- **CA-004-02** Una clave que Fragua no conoce no se crea, y una credencial no se escribe en el archivo del proyecto.
- **CA-004-03** Leer un valor lo muestra sin comillas ni comentario; cambiarlo conserva el comentario de su línea.
- **CA-004-04** Si la configuración no se puede leer, ejecutar tareas dice por qué (archivo y línea), no que falte un proveedor.
- **CA-004-05** Las guías y los mensajes dicen cómo fijar el proveedor sin duplicar la sección.

### Las opciones mal escritas

- **CA-005-01** La instalación rechaza una opción o un argumento que no conoce antes de escribir nada, nombrándolo.
- **CA-005-02** Todas las opciones que la ayuda ofrece siguen aceptándose.

### Los juegos de configuración exigentes avisan

- **CA-006-01** Instalar con un juego que nace con requisitos sin cumplir lo dice al terminar: qué falta y qué pasa mientras falte.
- **CA-006-02** Las guías que ofrecen esos juegos lo advierten.

### Detalles

- **CA-007-01** La guía de primeros pasos distingue el caso sin proveedor del caso sin clave, cada uno con su código de salida.
- **CA-007-02** El ejemplo del ciclo sin modelo dice qué hace falta para reproducirlo.
- **CA-007-03** El estado no presenta como artefacto una carpeta vacía.
- **CA-007-04** Recién instalado, la falta de proveedor se avisa y se dice que hará falta para ejecutar tareas, pero no se cuenta como problema mientras no se haya ejecutado ninguna; el diagnóstico estricto sí la cuenta y sale con error.
- **CA-007-05** Los metadatos de dependencias del paquete llevan su nombre actual, sin cambiar ninguna versión.
- **CA-007-06** El registro de cambios tiene un solo bloque para la versión sin publicar.
- **CA-007-07** Los enlaces internos del archivo histórico llevan a algo que existe.

## 4. Fuera de alcance

Rechazar opciones desconocidas en otras órdenes distintas de la instalación. El comportamiento de forzar un avance o reiniciar el estado (lo trata otra especificación). Publicar la versión.

## 5. Riesgos

Una opción que algún guion pasaba de más y se ignoraba ahora detiene la instalación. Registrar la especificación de la plantilla como activa hace que el diagnóstico y la ejecución lean lo que ella pide. Conservar el comentario al cambiar un valor cambia también lo que escribe la instalación guiada: la línea cambiada mantiene su comentario.
