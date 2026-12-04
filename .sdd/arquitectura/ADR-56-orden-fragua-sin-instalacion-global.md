# ADR-56: La orden `fragua` sin instalación global

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Aceptada por el dueño en conversación el 2026-12-03 («recomendaciones», sobre el plan de cierre); anotada por Claude.
> Fecha: 2026-12-04
> Spec relacionada: 2026-12-04-la-orden-fragua-disponible. Complementa ADR-49 (orden localizadora y hooks del plugin)
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

Órdenes, skills y la declaración del servidor MCP llaman a `fragua` por su nombre. El paquete no está publicado y quien no lo instala globalmente no tiene la orden. El guardián ya no depende de ella (ADR-39).

## Decisión (propuesta)

1. El paquete trae `bin/fragua` (guion de terminal, fin de línea de Unix fijado en `.gitattributes`) y `bin/fragua.cmd`. La documentación de Claude Code dice que los archivos de `bin/` de un complemento están en el PATH de su herramienta de terminal mientras está activo (consultada el 2026-12-04; en una instalación real y en Windows no está verificado).
2. `init --con-mcp` declara `node node_modules/fragua/cli/index.js` cuando el paquete en ejecución es el instalado en el `node_modules` del proyecto. Un `node_modules/fragua` que sea otra cosa nunca se declara.
3. `init` y `doctor` detectan que la orden no se encuentra y dicen qué hacer, primero sin instalar nada global. En `doctor` cuenta como problema.
4. No se toca el PATH de la persona ni se instala nada.

## Alternativas consideradas

- **A. Reescribir las órdenes instaladas para llamar a `node <ruta>`**: rechazada. Metería rutas de una máquina en archivos que se versionan.
- **B. Un lanzador dentro del proyecto y pedir que se añada al PATH**: rechazada. Sigue exigiendo tocar el PATH y daría a un repositorio ajeno un nombre de orden que suplantar.
- **C. Declarar siempre el servidor con la ruta absoluta de `node` y del paquete**: rechazada por lo mismo que A.

## Consecuencias

- Instalada solo en el proyecto, las órdenes y skills que dicen `fragua` siguen sin encontrarla: hay que usar `npx --no-install fragua`. Se dice; no se resuelve.
- La misma documentación dice que claude.ai y Cowork no instalan un complemento que tenga `bin/`. El paquete ya tenía esa carpeta (`comprimir.sh`, `mapear.sh`), así que no cambia, pero conviene que el dueño lo sepa.
- Un complemento copiado sin sus dependencias puede ejecutar las órdenes que no las necesitan; cuáles fallan no está verificado.

## Cuándo revisitar

Al publicar el paquete, y tras la primera prueba del complemento en una instalación real.
