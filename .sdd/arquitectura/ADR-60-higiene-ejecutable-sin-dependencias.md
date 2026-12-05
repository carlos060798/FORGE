# ADR-60: Higiene ejecutable sin dependencias nuevas: suelo de estilo propio, cobertura con umbral y paquete con sumas

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Aceptada por el dueño en conversación el 2026-12-03 («recomendaciones», sobre el plan de cierre); anotada por Claude.
> Fecha: 2026-12-04
> Spec relacionada: 2026-12-04-higiene-ejecutable
> Relacionada con: ADR-46 y ADR-34 (linter y formateador, en propuesta); ADR-14 (preferencia por lo propio y pequeño); constitución, Principio IV; `AGENTS.md` («no hay linter ni formateador configurados: no inventes uno sin un ADR»: este es ese ADR, sin aceptar)
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

El ADR-46 propone adoptar una herramienta de estilo de terceros y nadie lo ha aceptado, así que el repositorio sigue sin ninguna comprobación automática. El umbral de cobertura es una orden larga copiada en un documento. La publicación con procedencia exige publicar, y no hay forma de comprobar antes un paquete preparado.

## Decisión

1. **`scripts/estilo.mjs`** (`npm run estilo`): once reglas sobre `.js`, `.mjs`, `.cjs` y `.json` (sintaxis, JSON válido, marcas de conflicto, blancos al final, salto final, marca de orden de bytes, tabulador de sangría, `var`, `debugger`, clave repetida, prueba con `.only`). Analiza con `acorn`, que ya es dependencia del paquete. `--arreglar` toca solo blancos, salto final y marca. `.editorconfig` dice lo mismo a los editores.
2. **`scripts/cobertura.mjs`** (`npm run cobertura:umbral`): la suite con el umbral provisional de `docs/COBERTURA.md`.
3. **`scripts/version-verificable.mjs`**: prepara el paquete en una carpeta, con sumas SHA-256 y un manifiesto con versión y confirmación de origen, y comprueba una firma hecha con la clave del dueño (`ssh-keygen -Y`).

**Nada de esto se añade a la integración continua** ni bloquea nada. No se añade ninguna dependencia.

## Alternativas consideradas

- **A. Aceptar ya el ADR-46.** Da muchas más reglas y un formateador real, pero añade una dependencia y la decisión es del dueño. Sigue siendo el destino recomendado; este suelo se retira cuando se adopte.
- **B. No hacer nada hasta entonces.** Deja entrar errores que se detectan solos (`.only` olvidado, marcas de conflicto, claves repetidas: había siete en una prueba).
- **C. Dejar solo el fragmento de configuración de la herramienta propuesta.** Un archivo que nadie puede ejecutar sin instalarla y cuya forma no se podría comprobar aquí.

## Consecuencias

### Positivas
- Una puerta local, rápida y sin instalar nada.
- El dueño puede preparar y firmar un paquete antes de decidir cómo publica.

### Negativas
- Código propio que mantener, con muy pocas reglas: no sustituye a un linter ni formatea código.
- La firma con clave propia no es la procedencia de npm: prueba quién firmó las sumas, no dónde se construyó el paquete.
- Mientras no esté en la integración continua, depende de que alguien la ejecute (una prueba de la suite sí comprueba que el árbol pasa el estilo).

### Neutrales
- No cambia el producto ni su interfaz pública.
- Los guiones nuevos viajan en el paquete porque `scripts/` ya viajaba.

## Cuándo revisitar

Al aceptar o rechazar el ADR-46; al crear el flujo de publicación con procedencia; si las reglas empiezan a crecer.
