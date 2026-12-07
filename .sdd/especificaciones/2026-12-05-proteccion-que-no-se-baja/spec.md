# Especificación: la protección no se baja sin una persona

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: revisión de seguridad del propio proyecto; el dueño aprobó el plan de la beta pública, que la incluye en su fase de seguridad.
> Decisión relacionada: ADR-66.

## 1. Contexto y motivación

Quien trabaja con un agente confía en dos cosas: que el agente no pueda quitar por su cuenta las exigencias de protección del proyecto, y que lo que una persona aprobó para ejecutarse en su equipo sea lo que se ejecuta. Ninguna de las dos estaba garantizada: las exigencias vivían en un archivo que el agente podía cambiar, el estado que las respalda se podía borrar, la aprobación solo cubría el texto de la especificación y se podían pedir ejecuciones de tareas que nadie había leído.

## 2. Objetivo

Un agente no baja la protección sin que una persona lo haga o lo apruebe. Cuando las pruebas corren en el equipo, la aprobación cubre también lo que decide qué se ejecuta, y si algo cambia después no se ejecuta nada y se dice qué cambió.

## 3. Requisitos y criterios de aceptación

### R001: el agente no toca lo que protege

- **CA-001-01** Con las herramientas de escritura, edición y parche, un cambio que altere las secciones de la configuración del proyecto que exigen aislamiento o declaran el modo de riesgo se detiene. Cambiar otras partes del archivo, o crearlo cuando no existe, pasa.
- **CA-001-02** Desde la terminal, borrar, mover, restaurar, editar en su sitio o reemplazar ese archivo se detiene. Leerlo, crearlo cuando no existe y añadir al final líneas ajenas a esas secciones pasa, y las órdenes escritas en la metodología siguen pasando.
- **CA-001-03** La carpeta de estado de la persona (su clave, el modo registrado, la cabeza de la cadena de informes y su perfil) no se escribe, mueve ni borra con las herramientas del agente, tampoco con la autorización para editar el guardián.
- **CA-001-04** Las órdenes de Fragua que cambian esas secciones de la configuración se detienen cuando las pide un agente.
- **CA-001-05** Un programa escrito dentro de la propia orden que registre una aprobación o un modo de riesgo se detiene.

### R002: la aprobación para el equipo cubre lo que se ejecuta

- **CA-002-01** Al aprobar la especificación queda registrada también una huella de la configuración que se aplica, de la definición de las tareas y de las órdenes de prueba del proyecto, y la persona ve un resumen antes de confirmar.
- **CA-002-02** Con las pruebas en el equipo, si algo de eso cambia después de aprobar, no se ejecuta nada y el mensaje dice qué cambió y cómo volver a aprobar.
- **CA-002-03** El avance de las tareas, los comentarios y las líneas vacías de la configuración no invalidan la aprobación.
- **CA-002-04** Una aprobación registrada con el formato anterior no sirve para ejecutar en el equipo: se rechaza explicando cómo volver a aprobar. Para el resto del flujo sigue valiendo.
- **CA-002-05** Si la especificación ya estaba aprobada pero la huella quedó atrás, volver a aprobar la renueva.
- **CA-002-06** Las tareas que se entregan en un archivo aparte solo se ejecutan en el equipo si la persona aprobó ese archivo.
- **CA-002-07** Si la configuración o las órdenes de prueba cambian durante una ejecución en el equipo, las pruebas siguientes no se ejecutan.

### R003: la interfaz de red local no lanza trabajo libre

- **CA-003-01** Cuando las pruebas correrían en el equipo, o no se puede saber dónde correrían, la interfaz de red local rechaza las tareas que llegan en la petición, sin escribir nada y sin arrancar nada.
- **CA-003-02** Con las pruebas aisladas la petición sigue funcionando como antes.

### R004: decir lo que no se comprobó

- **CA-004-01** La comprobación de la cadena de informes dice con palabras cuándo no comprobó ningún informe, y se puede exigir que haya al menos uno, en cuyo caso la comprobación falla.
- **CA-004-02** Los límites que quedan están escritos en la documentación.

## 4. Fuera de alcance

- Un programa guardado en un archivo y ejecutado después puede registrar una aprobación sin que nadie la lea, o cambiar la configuración y el estado: eso solo lo impide separar al agente de la cuenta de la persona.
- Las pruebas que corren en el equipo pueden leer y escribir fuera de la copia sobre la que se ejecutan.
- La huella no cubre las dependencias instaladas, la configuración propia del ejecutor de pruebas, el contenido de los programas a los que llaman las órdenes de prueba ni las variables de entorno con las que la persona lanza Fragua.
- El guardián lee el texto de las órdenes: no ve lo que va en una variable, codificado o dentro de un programa en un archivo.
- Hacer que una cadena de informes vacía falle por defecto.

## 5. Riesgos

- Quien trabaja con las pruebas en su equipo tiene un paso más: aprobar de nuevo cuando ya existen las tareas y cada vez que cambia algo de lo que cubre la huella.
- Las aprobaciones ya registradas dejan de servir para ejecutar en el equipo hasta que la persona vuelva a aprobar.
- Detener cambios legítimos de la configuración hechos por un agente obliga a la persona a hacerlos a mano.
