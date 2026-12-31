# Especificación: lo que pediste frente a lo que se comprobó

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con otras herramientas para personas no técnicas (brecha 5).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

Fragua decía cuántas pruebas pasaban, no si lo que la persona pidió se cumple. Un criterio enlazado con una prueba contaba igual que uno comprobado, y lo que se ve en la pantalla solo lo podía mirar la persona. Una aplicación que dice «Guardado» y pierde el dato al volver a abrirla pasaba sin que nada lo notara.

## 2. Criterios de aceptación

### HU-001 La lista

- **CA-001-01** Hay una fila por criterio de la especificación activa, con las palabras de la persona y un solo estado: comprobado, no cumple, míralo tú o sin comprobar.
- **CA-001-02** «Comprobado» dice con qué: la prueba que pasó o los pasos que se hicieron.
- **CA-001-03** Un criterio sin prueba nunca sale comprobado. Tampoco si la prueba se salta, si no consta que pasara o si algo cambió desde que pasó.
- **CA-001-04** Lo que se ve en la pantalla solo sale comprobado si se comprobó en la pantalla.
- **CA-001-05** La lista sale al terminar de construir, en el informe de entrega y con una orden propia, también como datos para otro programa.
- **CA-001-06** Con algo que no cumple, la orden propia no sale bien y el informe no permite entregar.

### HU-002 Probarlo en un navegador

- **CA-002-01** Con una aplicación que dice «Guardado» y pierde el dato al volver a abrirla, el criterio sale «no cumple», con captura y explicado sin jerga. Con la aplicación correcta sale comprobado.
- **CA-002-02** Usa un navegador ya instalado, sin instalar nada. Si no hay, lo dice, esos criterios quedan «míralo tú» y no se bloquea nada.
- **CA-002-03** Los pasos son un formato cerrado, ligado a un criterio: abrir, escribir, pulsar, recargar, esperar texto, comprobar texto y capturar. No admiten código ni direcciones de fuera.
- **CA-002-04** Quien programa no puede escribir ni cambiar los pasos; los escribe quien prueba.
- **CA-002-05** Unos pasos que no demuestran el criterio no lo dan por comprobado: los que no comprueban nada, los que miran algo que ya estaba y los que no vuelven a abrir la página cuando se pide que algo se conserve.
- **CA-002-06** Lo que no se puede saber (un botón que no se encuentra, una página que necesita internet) queda «míralo tú», no «no cumple».

### HU-003 Sin riesgos para la persona

- **CA-003-01** Un programa solo se arranca si la persona confirma la orden, igual que para verlo. Un agente no puede.
- **CA-003-02** Nunca se usa el perfil del navegador de la persona ni sus sesiones. El perfil es temporal y se borra.
- **CA-003-03** La página no llega a ningún sitio de fuera del equipo. No queda ningún puerto abierto para controlar el navegador.
- **CA-003-04** Hay límites de tiempo y de memoria, y un solo navegador a la vez. Al acabar, o si algo falla, no queda ningún proceso, también en Windows.
- **CA-003-05** Las capturas se guardan solo en el equipo, fuera del proyecto, y se avisa de que pueden enseñar datos.
- **CA-003-06** El resultado no se puede fabricar desde el proyecto y deja de valer si cambian el código, el criterio o los pasos.

## 3. Fuera de alcance

- Instalar un navegador, probar en varios o en un móvil, y juzgar el aspecto.
- Criterios que pidan que algo desaparezca, arrastrar, subir archivos o entrar con una cuenta de otro servicio.
- Deshacer lo que la prueba escriba en los datos de la aplicación: se avisa antes de confirmar.
