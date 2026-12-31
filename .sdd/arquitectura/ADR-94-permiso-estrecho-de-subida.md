# ADR-94 — Permiso estrecho para subir una rama de trabajo sin la pregunta

Estado: propuesta (decidida por delegación, informe 540, 2026-12-09; falta la aceptación humana, J-01)
Fecha: 2026-12-14

## Contexto

Subir, publicar y desplegar los decide una persona. En los modos que no preguntan, `git push` se bloquea siempre, y un agente sin pantalla no tiene salida: el riesgo es que alguien quite el guardián entero. Subir una rama de trabajo precede a la revisión de una persona; publicar y desplegar no se deshacen.

## Decisión

Publicar y desplegar no tienen excepción. Subir la tiene, estrecha:

1. La concede la persona en un terminal real, fuera de integración continua y con un código tecleado: `fragua permitir subir --rama "agente/*" [--dias N]`.
2. Se guarda en su estado de usuario (`FRAGUA_HOME`), firmada y atada a la ruta real del proyecto. Ni una variable, ni el proyecto, ni MCP la conceden.
3. Solo vale para `git push <remoto> <rama>` (con `-u`, `-q`, `-v` o `--porcelain`), con un remoto por nombre que sigue apuntando a donde apuntaba al concederlo.
4. `main`, `master`, `trunk`, `develop`, `release*`, `production` y `gh-pages`, nunca. El patrón necesita un prefijo acabado en `/`.
5. Dura 24 horas; 30 días como máximo. `fragua permitir --quitar` la retira; `status` y `doctor` la enseñan.
6. Cada subida permitida deja una línea en `.sdd/observabilidad/guardian-permisos.jsonl`; si no se puede anotar, no se permite.
7. Falla cerrado: ilegible, caducado, de otro proyecto o con una configuración de Git que desvíe la subida es «no hay permiso».

## Consecuencias

En integración continua sin terminal no hay permiso: el agente prepara la rama y el paso siguiente del flujo la sube.

## Límite

La detección sigue siendo una lista de órdenes y, como en ADR-81, no frena a quien ya ejecuta código en el equipo. No se ha probado en una sesión real de ninguna herramienta.
