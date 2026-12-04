# Especificación: la comprobación del sitio no cuenta los archivos de la herramienta

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: informe de producto del cierre (2026-12-03), mejora 1.
> Relacionada con: spec `2026-11-29-camino-ligero-sitio-estatico`, `2026-11-30-camino-ligero-accesible`

## 1. Contexto y motivación

Quien sigue la guía instala la herramienta y escribe su página en la misma carpeta. La comprobación contaba como parte de la página los archivos que la propia instalación había puesto ahí, y avisaba de programas que la persona no escribió.

## 2. Objetivo

El informe describe lo que la persona escribió, sin que nada quede fuera sin decirlo.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Los archivos y carpetas que la instalación escribe en la raíz del sitio no cuentan en el número de archivos, de páginas ni de programas propios.
- **CA-001-02** El informe, para una persona y en el formato legible por máquina, dice qué se dejó fuera, cuántos archivos tiene cada cosa y cuántos son programas o páginas, y advierte de que se subirían si se publica la carpeta entera.
- **CA-001-03** En lo que se deja fuera por ser de la instalación se siguen buscando secretos y archivos de credenciales.
- **CA-001-04** Si la página usa algo de lo que se habría dejado fuera, esa carpeta o archivo se revisa entero como parte del sitio y el informe lo avisa.
- **CA-001-05** Una carpeta con uno de esos nombres que no esté en la raíz del sitio se revisa como cualquier otra.
- **CA-001-06** Lo que ya se dejaba fuera antes (estado del proyecto, historial de versiones y dependencias instaladas) también se declara; un enlace que apunte ahí sigue siendo un error.

## 4. Fuera de alcance

Distinguir, dentro de las carpetas de la herramienta, los archivos que instaló de los que puso otra persona. La copia de seguridad no cambia.

## 5. Compatibilidad

La huella del contenido deja de incluir lo excluido: las casillas de revisión respondidas antes caducan una vez.
