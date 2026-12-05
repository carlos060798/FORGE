---
id: 2026-11-29-camino-ligero-sitio-estatico
titulo: "Camino ligero para personas no técnicas: un sitio estático se comprueba leyéndolo, sin ejecutar nada, y lo que solo puede mirar una persona queda separado y atado al contenido"
tamano: grande  # micro | pequeño | mediano | grande
estado: borrador  # sin aprobar: la aprobación es del dueño del proyecto
creada: 2026-11-29
actualizada: 2026-11-29
autor: humano  # humano | importado
constitucion_version: 1.1.0
etiquetas: [camino-ligero, no-tecnicos, sitio-estatico, verificacion, evidencia, modos]
---

# Especificación: camino ligero para sitios estáticos

> **Estado: borrador, sin aprobar.** La aprobación y la ratificación son del dueño; ningún agente las marca. Depende de la decisión del dueño sobre ADR-41 (nivel de verificación sin aislamiento para sitios estáticos) y ADR-42 (eje de modos). Si ADR-41 no se acepta, esta especificación se reduce a documentación y guía, sin la orden nueva.
>
> **Etiquetas de evidencia:** `[V]` verificado leyendo el código de esta rama; `[D]` deducido; `[NV]` no verificado.

## 1. Contexto y motivación

Tres simulaciones de personas sin formación técnica (docente, estudiante de bachillerato, emprendedora) dieron el mismo resultado: hoy el marco no sirve a quien solo quiere una página web sencilla `[V]`.

- El ciclo verificado exige un entorno aislado y un conjunto de pruebas automáticas; una página estática no tiene ninguna de las dos cosas, así que `forge run` no puede decir nada de ella.
- El detector de proyecto la clasifica como «desconocida» y el ciclo se detiene con «no hay ejecutor para el lenguaje detectado» `[V]`.
- El flujo guiado promete «yo me encargo del resto» sin avisar de que alguien tiene que mirar el resultado en un navegador.

La restricción de fondo no se toca: **no se ejecuta código generado por un modelo en el equipo de la persona** fuera del entorno aislado. Una página estática no se ejecuta: se **lee**. Lo único que la ejecuta es el navegador de la persona cuando ella misma la abre. Por eso el camino ligero puede comprobar lo que se puede comprobar leyendo (estructura, enlaces, peso, secretos) y debe dejar **claramente separado** lo que solo una persona puede mirar (se ve bien en el móvil, el texto es correcto, las fotos se pueden usar).

## 2. Objetivo

Que una persona sin formación técnica pueda ir de una idea a un sitio estático con una comprobación honesta: lo que el código comprobó, lo que la persona confirmó, y lo que sigue pendiente, sin que ninguna parte se presente como más de lo que es.

## 3. Alcance

**Dentro:**

- Reconocer un proyecto de sitio estático.
- Una orden de comprobación que lee el sitio sin ejecutarlo, sin red y sin modelo.
- Un informe con un nivel de verificación propio que nunca se confunde con el aislado.
- Un registro de pruebas manuales atado al contenido revisado.
- Una copia de seguridad previa a los cambios.
- Los comandos y skills que enrutan a una persona no técnica hacia este camino (los cubre el agente de comandos de la fase 5, ver §6).

**Fuera:**

- Ejecutar el sitio, levantar un servidor o abrir el navegador por la persona.
- Publicar o borrar: la orden de comprobación nunca publica ni borra; quien lo haga en un comando exige confirmación explícita (ver §6).
- Un validador completo de estándares: la comprobación de estructura es básica y lo dice.
- Un canal alternativo de aprobación firmada (decisión del dueño: queda fuera del plan).
- Sitios con servidor propio, bases de datos o formularios que procesen datos en el propio sitio.

## 4. Requisitos

### RF-001 Reconocer el sitio estático

- **CA-001-01** Una carpeta con una página de inicio y ningún manifiesto de dependencias o de proyecto de otro tipo se detecta como sitio estático, con confianza alta y sus señales.
- **CA-001-02** Si existe cualquier manifiesto reconocido, la detección es la de siempre: el sitio estático no le quita el proyecto a un proyecto con código.
- **CA-001-03** Una carpeta sin página de inicio y sin manifiesto sigue siendo «desconocida».
- **CA-001-04** `forge run` sobre un sitio estático no lanza un ejecutor ni toca el contenedor: se detiene con el aviso de «no hay ejecutor», que además remite a la orden de comprobación, sin ejecutar nada.

### RF-002 Comprobación que solo lee

- **CA-002-01** La orden recibe una carpeta (por defecto la actual) y **no ejecuta nada del sitio**: no lanza procesos, no abre red, no llama a ningún modelo (gasto cero).
- **CA-002-02** Comprobación básica de estructura de cada página: declaración de tipo de documento, idioma, título no vacío, vista adaptable a móvil, etiquetas abiertas sin cerrar o cierres sobrantes, e imágenes sin texto alternativo. Se presenta como «comprobación básica», no como validación de un estándar.
- **CA-002-03** Enlaces internos rotos: todo enlace, imagen, hoja de estilo o script local que apunte a un archivo que no existe se informa con el archivo y la línea; un enlace a un ancla de la misma página que no existe es un aviso.
- **CA-002-04** Un enlace local que sale de la carpeta del sitio (por `..`, ruta absoluta o enlace del sistema de archivos) **no se sigue** y se informa como error.
- **CA-002-05** Peso de las imágenes: por encima de un umbral es un aviso; por encima de un máximo, un error. Los umbrales están en el informe.
- **CA-002-06** Secretos: se buscan claves y credenciales en todos los archivos de texto del sitio con las mismas reglas que el resto del marco; cualquier hallazgo es un error y el informe **nunca reproduce el valor** (solo archivo, línea y tipo). Un archivo de credenciales o de entorno dentro del sitio también es un error.
- **CA-002-07** Formularios cuyo destino es externo al sitio, y scripts cargados de fuera del sitio, son avisos: el primero porque puede enviar datos de alumnos o clientes a un tercero, el segundo porque el navegador ejecutará código ajeno.
- **CA-002-08** Si el sitio contiene scripts propios, el informe avisa de que el navegador los ejecutará al abrir el sitio y que esa ejecución no está aislada por el marco.
- **CA-002-09** Se leen como máximo un número acotado de archivos y bytes; si se supera, la comprobación lo dice y **no da éxito** (falla cerrado).
- **CA-002-10** Un error de lectura de un archivo no se ignora: el archivo se informa como no comprobado y el veredicto automático no es éxito.

### RF-003 Veredicto, nivel e informe

- **CA-003-01** El veredicto automático es `pasa` solo si no hay ningún error; cualquier error da `falla`; una comprobación incompleta (CA-002-09, CA-002-10) tampoco da `pasa`. El veredicto lo da el código, nunca un modelo.
- **CA-003-02** El informe declara el nivel de verificación **`manual-local`** y nunca `aislado`; no entra en la cadena de evidencia de las verificaciones aisladas y `--comprobar-evidencia` no lo cuenta como tal.
- **CA-003-03** Todo informe dice, en el texto y en el formato legible por máquina, que **no tiene aprobación verificable**.
- **CA-003-04** El informe separa tres bloques: «comprobado automáticamente», «revisado por la persona» y «pendiente».
- **CA-003-05** La salida de proceso es 0 con `pasa` y 1 con `falla`; con la opción de exigir revisión, también es 1 si queda alguna casilla manual sin confirmar vigente.
- **CA-003-06** Todo texto que sale (rutas, motivos, líneas) pasa por la redacción de secretos y se acota.
- **CA-003-07** Con la opción de registrar, el informe se guarda en una carpeta propia del proyecto, con la huella de su contenido, sin sobrescribir y sin seguir enlaces; la huella no es una firma de persona y el informe lo dice.

### RF-004 Pruebas manuales atadas al contenido

- **CA-004-01** Existe una lista por defecto de casillas de revisión humana (abre bien en el móvil, los textos no tienen errores, los enlaces importantes funcionan en el navegador, las imágenes se pueden usar, no hay datos personales de menores, el destino de cada formulario es de confianza). La orden la crea si no existe y no sobrescribe una existente.
- **CA-004-02** Cada casilla guarda la respuesta (sí o no), quién la dio, cuándo y la huella del contenido que se revisó.
- **CA-004-03** Una casilla **caduca** si el contenido del sitio cambia: el informe la muestra como pendiente por caducidad, nunca como confirmada.
- **CA-004-04** Marcar una casilla exige un terminal real; sin terminal se rechaza (un agente no marca por la persona).
- **CA-004-05** El informe **nunca** usa la palabra «verificado» para una casilla manual: dice «confirmado por la persona (sin firma)» o «pendiente».
- **CA-004-06** Un archivo de pruebas manuales ilegible o con formato desconocido no se interpreta como confirmado: todas las casillas se tratan como pendientes y se avisa.

### RF-005 Seguridad y confinamiento

- **CA-005-01** Todas las rutas leídas y escritas se confinan a la carpeta del sitio y al proyecto; una ruta fuera, o un enlace del sistema de archivos que salga, se rechaza.
- **CA-005-02** La orden nunca escribe fuera de la carpeta propia del camino ligero dentro del proyecto, ni en la carpeta de especificaciones, ni en la de estado.
- **CA-005-03** Los archivos del sitio no se modifican ni se borran: la comprobación es de solo lectura sobre el sitio.

### RF-006 Copia de seguridad y acciones irreversibles

- **CA-006-01** La orden puede crear una copia de seguridad del sitio antes de un cambio, en una carpeta propia del proyecto, sin sobrescribir, sin seguir enlaces y sin copiar lo que no es del sitio.
- **CA-006-02** La orden de comprobación **no publica ni borra** nada, en ninguna opción.

### RF-007 Orden, ayuda y trazabilidad

- **CA-007-01** La orden está registrada en la ayuda general y tiene ayuda propia (`--help`), sin ejecutar nada al pedirla.
- **CA-007-02** Un argumento desconocido, una carpeta inexistente o una opción sin valor termina con un mensaje claro y un código distinto de éxito, sin trazas.

### RF-008 Lo que cubren comandos, skills y documentación (no es código de este bloque)

> Los cubre el agente de comandos de la fase 5; se listan aquí para que la verificación los cuente.

- **CA-008-01** El enrutado inicial lleva a una persona no técnica hacia el camino ligero y no promete «yo me encargo del resto»: dice qué mira el sistema y qué tiene que mirar ella.
- **CA-008-02** La creación de aplicaciones ofrece la opción «sitio estático».
- **CA-008-03** El modo guiado aclara qué no cambia en un sitio estático con pruebas manuales.
- **CA-008-04** Publicar o borrar exige confirmación explícita de la persona, y nada se publica si hay un error automático o una casilla manual pendiente sin que la persona lo acepte expresamente.
- **CA-008-05** Las dos guías de despliegue no se contradicen y no exigen pruebas ni compilación a un sitio estático.
- **CA-008-06** El comando de cambio de modo no altera el modo del motor y sale con el código correcto.

## 5. Rigor que no se sacrifica

Aunque la persona no sea técnica, no se rebajan: ningún secreto en archivos ni en lo que se publica; nada irreversible sin confirmación; tope de gasto duro; el registro de lo confirmado atado al contenido; nunca decir «verificado» de lo que se miró a ojo; y avisar cuando algo se ejecuta sin aislamiento (los scripts del propio sitio, en el navegador de la persona).

## 6. Decisiones abiertas (del dueño)

1. **ADR-41:** ¿se acepta un nivel de verificación `manual-local` sin aislamiento, solo para sitios estáticos que se leen y no se ejecutan? Si no, la fase queda en documentación y guía.
2. ¿El informe del camino ligero debe encadenarse algún día a la cadena de evidencia? Hoy se mantiene fuera para que nunca se confunda con una verificación aislada.
3. ADR-42: ¿se unifica el eje de modos? (ver el ADR).
4. Umbrales de peso de imagen (propuesta: aviso a 500 KB, error a 2 MB) y topes de lectura.

## 7. Plan de verificación

Las pruebas se escriben antes que el código (commit aparte). `verificacion.md` dirá, criterio a criterio, qué tiene prueba, qué quedó a medias y qué no se hizo. Lo que solo se puede comprobar con una persona real delante de un navegador queda marcado como no verificado.
