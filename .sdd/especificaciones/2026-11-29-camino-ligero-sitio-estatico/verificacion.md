# Verificación: camino ligero para sitios estáticos

> **Estado:** parcial. Cubre el código del núcleo (RF-001 a RF-007). RF-008 (comandos, skills y documentación de enrutado) lo hace otro agente y se completa aparte. Esta verificación **no es una aprobación**: la spec y el ADR-41 siguen en borrador.
>
> **Cómo leer:** «Prueba» = hay una prueba automática que lo comprueba; «Parcial» = se comprueba una parte; «No verificado» = no se pudo comprobar aquí.

Pruebas del núcleo: `tests/sitio-detector.test.js`, `tests/sitio-comprobar.test.js`, `tests/sitio-informe-manuales.test.js`, `tests/sitio-cli.test.js`. Se escribieron en rojo en un commit aparte antes del código. Resultado en esta rama: 65 pruebas, 64 pasan y 1 se salta (ver CA-005-01, enlace de archivo). Además pasan los tipos (`npm run typecheck`) y las pruebas existentes que tocan lo cambiado (`referencia-cli`, `cli-ayuda`, `consistencia-cifras`, `contrato-publico`, `enlaces-no-verificados`, `runner-falla-cerrado`, `niveles`, `garantias-documentadas`, `sitio-docs`, `docs-sin-afirmaciones-retiradas`, `cli-run`, `orchestrator-runner`, `catalogo`, `integration`, `control-salida-hallazgos`). La suite completa la corre quien integra.

| Criterio | Estado | Dónde / observación |
|---|---|---|
| CA-001-01 | Prueba | `sitio-detector`: `index.html` sin manifiesto da `estatico` con confianza alta y la señal. |
| CA-001-02 | Prueba | `sitio-detector`: con `package.json` o `requirements.txt` la detección es la de siempre. |
| CA-001-03 | Prueba | `sitio-detector`: sin página de inicio sigue siendo `unknown`. |
| CA-001-04 | **Parcial** | `runnerForStack` lanza `ErrorRunnerNoDisponible` con `lenguaje: "estatico"` y remite a `comprobar-sitio`; el comando de pruebas del detector falla cerrado (`exit 1`). **No se ejecutó `forge run` de punta a punta con tareas sobre un sitio estático**: con `--proveedor stub` y sin tareas se detiene antes de llegar al ejecutor («No hay tareas»), y sin clave sale con 6. |
| CA-002-01 | Prueba | La comprobación solo usa lectura de archivos; no hay lanzamiento de procesos, red ni modelo en `core/sitio/` (se comprueba por lectura del código, y la prueba CA-005-03 confirma que no cambia nada). No hay una prueba que intercepte la red: **parcial**. |
| CA-002-02 | Prueba | `sitio-comprobar`: tipo de documento, idioma, título, vista móvil, etiquetas sin cerrar y cierres sobrantes con línea, imágenes sin `alt`; las etiquetas vacías, los comentarios y los scripts no dan falsos errores. Es comprobación **básica**: no es un validador. |
| CA-002-03 | Prueba | Enlace roto con archivo y línea; ancla inexistente como aviso; enlaces externos, de correo y teléfono no se siguen; un enlace a carpeta resuelve a su `index.html`. Se distinguen mayúsculas y minúsculas aunque Windows no lo haga (declarado en el mensaje). |
| CA-002-04 | Prueba | Un enlace con `..` o con ruta absoluta (también `/x` y `C:\x`) es error y no se sigue. Una ruta que empieza por `/` se trata como absoluta porque no funciona al abrir el archivo desde el equipo: es una decisión de diseño, no un hecho del estándar. |
| CA-002-05 | Prueba | Umbrales de peso inyectables; aviso a 500 KB y error a 2 MB por defecto (propuestas sin datos, **no verificado** que sean los adecuados). |
| CA-002-06 | Prueba | Secretos en texto, JSON y HTML; archivos `.env`, `id_rsa`, etc.; el valor **nunca** sale en el resultado ni en el informe. Sin falso positivo con atributos `integrity` ni clases largas. Se usan los patrones del guardián y la redacción de `core/ciclo/redactar.js`; cobertura = la de esas reglas (no detecta todo secreto posible). |
| CA-002-07 | Prueba | Formulario externo y script externo son avisos. |
| CA-002-08 | Prueba | Aviso de scripts propios con «navegador» y «aisla…». |
| CA-002-09 | Prueba | `maxArchivos` superado: `incompleto` y error `limite_superado`. El tope de bytes totales existe en el código y **no tiene prueba propia**. |
| CA-002-10 | Prueba | Archivo de texto que supera el tope de lectura: `archivo_no_comprobado` e `incompleto`. Un error de lectura del sistema de archivos tiene la misma ruta de código y **no tiene prueba propia**. |
| CA-003-01 | Prueba | `pasa` solo sin errores y con la lectura completa; `incompleto` sin errores tampoco da `pasa`. |
| CA-003-02 | Prueba | Nivel `manual-local`; no aparece «aislado» en el informe; registrar no crea `.sdd/verificaciones` ni `events.jsonl`. |
| CA-003-03 | Prueba | «Sin aprobación verificable» en el formato y en el texto. |
| CA-003-04 | Prueba | Tres bloques en el texto: comprobado automáticamente, revisado por la persona, pendiente. |
| CA-003-05 | Prueba | Salida 0 con `pasa`, 1 con `falla`; `--exigir-revision` da 1 con casillas pendientes. |
| CA-003-06 | Prueba | Un nombre de archivo con aspecto de secreto sale redactado en el informe y en el texto. |
| CA-003-07 | Prueba | `--registrar` guarda en `.sdd/sitio/informes/` con huella, sin sobrescribir; el archivo dice que la huella no es una firma. |
| CA-004-01 | Prueba | Lista por defecto de seis casillas; se crea y no se sobrescribe. |
| CA-004-02 | Prueba | Respuesta, quién, cuándo y huella guardados; una casilla confirmada se lee como confirmada. |
| CA-004-03 | Prueba | Si cambia el contenido, la casilla figura como caducada y no cuenta como confirmada. |
| CA-004-04 | **Parcial** | Sin terminal real, `--marcar` se rechaza con 2 y no escribe nada (con la comprobación inyectada en la prueba). **No se probó con un terminal real**: la detección usa `stdin.isTTY` y `stdout.isTTY`. Declarado: quien tenga escritura en `.sdd/sitio/` puede editar el archivo a mano; la huella ata la respuesta al contenido, no a la persona. |
| CA-004-05 | Prueba | El informe, en texto y en formato, no usa «verificado/verificada»; dice «confirmada por la persona (sin firma)». |
| CA-004-06 | Prueba | Archivo ilegible o de formato desconocido: todo pendiente y aviso. |
| CA-005-01 | **Parcial** | Carpeta fuera del proyecto o inexistente se rechaza (prueba). Un enlace del sistema de archivos de **archivo** que sale del sitio **no se pudo probar en esta Windows** (no se pueden crear): la prueba se salta con `noVerificado` y queda contada; falta Linux o la CI. Los enlaces de carpeta (uniones) no se recorren por diseño, pero **no hay prueba de ello**. |
| CA-005-02 | Parcial | Todas las escrituras pasan por `core/escritura-segura.js` y solo van a `.sdd/sitio/`. No hay una prueba que intente forzar una escritura fuera. |
| CA-005-03 | Prueba | Comprobar no modifica, crea ni borra nada del sitio. |
| CA-006-01 | Prueba | La copia va a `.sdd/sitio/copias/`, sin sobrescribir, sin `.sdd` ni `node_modules`; se rechaza una carpeta fuera del proyecto. La omisión de credenciales y de archivos con secretos está en el código y **no tiene prueba propia**. |
| CA-006-02 | Prueba | `--publicar`, `--borrar`, `--desplegar` y `--eliminar` son opciones desconocidas (salida 2). El sitio no cambia. |
| CA-007-01 | Prueba | `--help` y `-h` en la función y por la línea de órdenes (`fragua comprobar-sitio --help` sale con 0 y no crea nada); la ayuda general la lista; `docs/referencia-cli.md` la documenta (lo exige `referencia-cli.test.js`). |
| CA-007-02 | Prueba | Argumento desconocido, opción sin valor, carpeta inexistente o fuera del proyecto: salida 2, mensaje y sin traza. |
| CA-008-01 | Con prueba (texto) | `commands/forge.md`: la bienvenida dice qué mira el sistema y qué tiene que mirar la persona; el enrutado lleva a un sitio sencillo a `/sdd.crear-app` (sitio estático). `tests/camino-ligero-comandos.test.js`. Comprueba el texto, no que una persona lo entienda (no verificado). |
| CA-008-02 | Con prueba (texto) | `commands/sdd.crear-app.md`: opción «sitio estático», sin instalar ni ejecutar, con `comprobar-sitio` y pruebas manuales. |
| CA-008-03 | Con prueba (texto) | `skills/modo-guiado/SKILL.md`: excepción para el sitio estático (sin tests ni aislamiento porque nada se ejecuta; «sin aprobación verificable»; el resto del rigor sigue). |
| CA-008-04 | Con prueba (texto) | `skills/vercel-deploy` y `skills/deploy-vercel`: confirmación explícita, bloqueo con error automático (`comprobar-sitio`) o casilla pendiente (`--exigir-revision`), copia de seguridad (`--copia`). Es una instrucción al asistente, no un control del código: ninguna parte del código impide publicar; la orden `comprobar-sitio` no publica ni borra. |
| CA-008-05 | Con prueba (texto) | Una sola guía (`vercel-deploy`) y un alias (`deploy-vercel`) sin contradicción; los pasos que piden `npm test` y `npm run build` se saltan sin `package.json`. No se probó un despliegue real en Vercel ni el envío por MCP (no verificado). |
| CA-008-06 | Con prueba (ejecuta el comando) | `commands/sdd.modo.md`: la comprobación sale con 0 si existe `sesion:`, el cambio solo toca `sesion.modo` y no `motor.modo`; la prueba ejecuta los bloques del comando con `bash` sobre un archivo temporal (se salta si no hay `bash`). Alineados `core-concepts.md`, `sdd.implementar.md`, `limitations.md` y `sdd.qa.md`. No se reunieron los ejes (ADR-42, propuesta). |

## Lo que no se comprobó

- Que una persona real, sin formación técnica, entienda el informe y marque las casillas con criterio (necesita una prueba con personas).
- `forge run` de punta a punta sobre un sitio estático con tareas.
- La detección de terminal real en un terminal interactivo.
- Enlaces del sistema de archivos de archivo y de carpeta en una plataforma que los permita.
- Que los umbrales (500 KB, 2 MB, 2000 archivos, 2 MB de texto, 200 MB) sean los adecuados.
- La comprobación en un navegador: el código no abre el sitio ni ejecuta sus scripts.

## Decisiones que siguen siendo del dueño

ADR-41 (nivel `manual-local` sin aislamiento, solo para sitios que se leen y no se ejecutan), ADR-42 (corrección de `/sdd.modo`, sin unir ejes), los umbrales, y si el informe del camino ligero se encadena alguna vez a la cadena de evidencia. Nada de esto está aprobado.
