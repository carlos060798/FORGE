# ADR-99: Cómo se marca una tarea de pantalla

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-23
> Relacionada con: fichas D2-04, E3-05 y E5-03 del plan Fragua 2.0
> Autor: Claude. Describe lo que el código ya hace; no cambia nada.

## Contexto

Una tarea de pantalla recibe el bloque de diseño (`DESIGN.md` y el boceto). Las demás no deben pagar ese contexto, y la
decisión se toma sin modelo.

## Decisión

Una tarea es de pantalla (`esPantalla`, en `core/ciclo/bloque-diseno.js`) si cumple una de estas dos:

1. Alguno de sus `archivos` acaba en `.html`, `.htm`, `.css`, `.jsx`, `.tsx`, `.vue` o `.svelte`.
2. Lleva la marca de pantalla: el campo `pantalla` de la tarea o, si no hay campo, una línea `Pantalla: <id>` en el
   enunciado. El `<id>` son de 1 a 80 letras sin tilde, cifras, `_` o `-`. Un campo que no cumple esa forma no marca, y
   entonces tampoco se mira la línea.

El `<id>` de la marca elige el boceto (`.sdd/diseno/pantallas/<id>.html`) y las líneas de `.sdd/diseno/pantallas.md`. Con
solo la extensión, el bloque va sin elementos del boceto. Sin `DESIGN.md`, o con uno no válido, no hay bloque. El bloque no
pasa de 2 KB.

La prueba de humo (`core/ciclo/humo.js`) usa la misma marca, además de sus propias reglas sobre los archivos.

Pruebas: `tests/d2-bloque-diseno.test.js`.

## Consecuencias

- Una tarea que cambia una pantalla desde un archivo `.js` o `.ts` sin marca no recibe el bloque.
- Ningún comando, agente ni skill pide hoy escribir la línea `Pantalla: <id>`: la pone quien redacta la tarea.
