# ADR-46: Linter y formateador: Biome como dependencia de desarrollo, sin bloquear la CI al principio

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-02
> Spec relacionada: 2026-12-02-higiene-proyecto-abierto (R001, CA-001-01)
> Relacionada con: constitución, «TODOs diferidos» del informe de sincronización y «Estándares de Calidad» (hoy: sin linter ni formateador, «no se inventa uno hasta decidirlo con un ADR»); Principio IV (toda dependencia nueva exige un ADR); `AGENTS.md`, «Convenciones»; `CONTRIBUTING.md`
> Autor: Claude (pendiente de aceptación por el dueño)
> Evidencia: la auditoría del 2026-12-01 listó la falta de linter y formateador entre lo que un marco abierto de referencia suele tener; el repositorio tiene unas 5400 pruebas y comprobación de tipos sobre JSDoc (`npm run typecheck`, 0 errores) pero ninguna regla de estilo automática. **No se instaló ni se ejecutó ninguna herramienta en esta redacción**: lo que se dice de Biome (un solo binario, linter y formateador, sin plugins obligatorios) sale de su documentación pública y no se ha contrastado con este repositorio.

## Contexto

La constitución dejó la elección de linter y formateador como decisión diferida, con una condición: un ADR. Hasta hoy el estilo lo sostiene la revisión humana y las convenciones de `AGENTS.md` (nombres de archivos, variables y constantes). Con más de un colaborador eso no escala, y quien evalúa el proyecto mira primero si hay una puerta automática de calidad.

Restricciones del proyecto que la decisión debe respetar:

- **Principio IV:** el paquete que se publica no puede ganar dependencias de ejecución. Una herramienta de desarrollo no entra en `dependencies`, pero sigue siendo una dependencia nueva y por eso este ADR.
- **Node ≥ 20 y sin paso de compilación:** la herramienta no puede exigir un runtime mayor para ejecutar el producto; solo para trabajar en él.
- **Un solo mantenedor** (`GOVERNANCE.md`): la herramienta tiene que costar poco de mantener.
- **Tipos en JSDoc, opcionales:** el linter no debe contradecir lo que `tsc` ya comprueba.

## Decisión

Adoptar **Biome** (linter y formateador en una sola herramienta) como **dependencia de desarrollo** (`devDependencies`, nunca `dependencies`), en dos pasos y sin tocar el código existente en el primero:

1. **Linter, no bloqueante.** Añadir `@biomejs/biome` a `devDependencies`, un `biome.json` con las reglas recomendadas más las de corrección (variables sin usar, comparaciones sospechosas, `var`), y `npm run lint`. En la CI, un job `lint` con `continue-on-error: true`: informa, no bloquea. La fecha y la cifra de avisos del primer informe se anotan en `docs/ESTADO-ACTUAL.md`.
2. **Bloqueante, cuando haya cero avisos.** Se corrigen los avisos en cambios pequeños (uno por carpeta, sin mezclar con cambios de comportamiento); cuando el informe llega a cero avisos, el job pasa a bloquear la CI.
3. **Formateador, al final y en un solo commit.** `biome format` sobre todo el árbol, solo cuando no haya ramas largas abiertas, en un commit aparte que se añade a `.git-blame-ignore-revs`. Antes de ese commit, el formato no se exige.

Al aceptar este ADR, el dueño actualiza la constitución («Linting» y «Formato»), `AGENTS.md` y `CONTRIBUTING.md`, que hoy dicen «sin linter».

## Alternativas consideradas

- **A. ESLint + Prettier (elegida solo si Biome no cumple).** Es lo más extendido y tiene más reglas y plugins. Cuesta unas decenas de paquetes en el árbol de desarrollo, dos archivos de configuración y la necesidad de que no se pisen. Se pasa a ella si Biome no cubre una regla que el proyecto necesite.
- **B. No configurar nada y vigilar el estilo en la revisión.** Es el estado actual. Rechazada como destino: depende de la atención de una persona y no deja evidencia.
- **C. Solo `tsc --checkJs`.** Ya existe para `core/**/*.js` y no cubre estilo ni errores que no son de tipos (variables sin usar, código inalcanzable). No sustituye al linter; lo complementa.
- **D. Biome bloqueante desde el primer día.** Rechazada: sin haber medido cuántos avisos hay, un bloqueo inmediato pararía la CI por avisos antiguos y empujaría a cambios masivos mezclados con cambios de comportamiento.

## Consecuencias

### Positivas
- Una puerta automática de estilo y de errores corrientes, con una sola herramienta y un solo archivo de configuración.
- El paquete publicado no cambia: no gana dependencias de ejecución ni archivos (`files` de `package.json` no incluye la configuración del linter).

### Negativas
- Una dependencia de desarrollo nueva, con su propio ritmo de versiones; hay que fijarla en `package-lock.json` y revisarla como las demás.
- Mientras el job no bloquee, un aviso nuevo puede entrar sin que nada lo impida. El informe es lo único que lo señala.
- El commit de formato borra la utilidad de `git blame` si no se registra en `.git-blame-ignore-revs`.

### Neutrales
- No cambia el comportamiento del producto ni su interfaz pública. No exige versión MAYOR.
- No se mide aún cuántos avisos habrá: el número real se conoce al ejecutar el paso 1.

## Cuándo revisitar

- Si el primer informe da más avisos de los que se puedan corregir en un mes de trabajo de una persona.
- Si Biome deja de mantenerse o cambia de licencia.
- Si el proyecto gana colaboradores que ya usan otra herramienta y la diferencia cuesta más que cambiar.
