# ADR-40: Cómo se mantiene la fuente de comandos, agentes y skills para varias herramientas

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-11-29
> Spec relacionada: 2026-11-29-fuente-neutral-comandos
> Autor: Claude (pendiente de aceptación por el dueño)
> Evidencia: lectura de `core/instalacion/adaptar-anfitrion.js`, `core/instalacion/agentes-nativos.js`, `core/instalacion/skills-de-comandos.js`, `core/instalacion/perfiles.js`, `scripts/generar-skills.mjs` y medición con scripts de Node sobre `commands/`, `agents/` y `skills/` en la rama `tmp/f6b` (cifras y método en el spec, §3 y Anexo A). **[NV]** marca lo no verificado; ninguna herramienta distinta de Claude Code está probada en real.

## Contexto

`commands/` (39), `agents/` (14) y `skills/` (31) se escriben para Claude Code, que además los lee crudos desde el paquete (modo plugin). Para otras herramientas, el instalador los reescribe por sustitución de texto. Se midió: 24 de 94 archivos (26 %) contienen alguna construcción propia de Claude Code en el cuerpo, unas 113 ocurrencias en 18 270 líneas; tras la adaptación sobreviven 15 renglones en 7 artefactos instalables de unos 79, más una sustitución que produce una afirmación falsa (`sdd.construir`: «tu herramienta de código expone `$CLAUDE_PLUGIN_ROOT`»). Hay que decidir si el modelo actual (adaptar texto al instalar) se mantiene, se refuerza o se sustituye por una fuente neutral con bloques por herramienta.

## Decisión (propuesta)

1. **Mantener la adaptación por texto y no pasar a una fuente neutral con marcadores por anfitrión** (alternativa b, rechazada por ahora).
2. **Fijar con pruebas lo que se garantiza** (alternativa a): garantía por herramienta, lista de residuos con cifra que solo puede bajar, baseline de construcciones del fuente por archivo (trinquete) y una prueba de que lo que recibe Claude Code es idéntico al fuente.
3. **Opcionalmente, un catálogo declarativo de transformaciones por archivo y sección** (alternativa c), sin marcadores y sin tocar las fuentes, **solo si** el dueño decide probar alguna herramienta en real y quiere su texto limpio. Si no, la decisión es detenerse en (a).
4. **No se modifican `commands/`, `agents/` ni `skills/`** para quitar construcciones de Claude Code: eso cambiaría lo que Claude lee.
5. **Reabrir (b)** si aparecen defectos reales atribuibles a la sustitución de texto en una herramienta probada, o si el número de construcciones propias de Claude crece de forma sostenida (lo mostraría el trinquete).

## Alternativas consideradas

- **(a) Seguir con la adaptación por texto, con pruebas que fijen lo garantizado.** *Elegida como base.* Esfuerzo S a M, regresión de Claude nula, beneficio de prevención. Hace comprobable lo que `docs/ANFITRIONES.md` ya dice («la adaptación es textual»).
- **(b) Fuente neutral con bloques por herramienta y migración gradual.** *Rechazada por ahora.* Esfuerzo L a XL. Si los marcadores están en los archivos actuales, Claude Code los lee crudos y cambia lo que el modelo recibe; para evitarlo, la fuente neutral viviría aparte y `commands/`, `agents/` y `skills/` serían salida generada (como `skills-generadas/`), con un coste de contribución permanente y riesgo medio de regresión mientras dure la migración. Su beneficio sobre (c) es arquitectónico y no medible hoy, porque ninguna herramienta está probada en real.
- **(c) Catálogo declarativo por archivo y sección, sin marcadores.** *Opcional.* Esfuerzo M. Las fuentes no cambian; las secciones se localizan por encabezado. Lleva los 15 renglones a 0 o a una lista mínima. Riesgo: acoplamiento a los encabezados, cubierto por una prueba que falla si la entrada deja de aplicar.
- **(d) No hacer nada más allá de (a).** *Aceptable.* Si el dueño no va a probar herramientas reales en el corto plazo, limpiar 15 renglones no cambia ninguna fila de «sin probar».

## Consecuencias

### Positivas
- Se sabe qué se garantiza fuera de Claude Code y se detecta cuándo crece lo que no.
- Una sustitución que produzca una afirmación falsa sobre otra herramienta se detecta por prueba, no por casualidad.
- Claude Code queda protegido por una prueba de invarianza explícita.
- No se añade ninguna dependencia ni un paso de generación.

### Negativas
- Los 15 renglones residuales siguen ahí con (a) sola.
- Un baseline por archivo exige actualizarlo en cada cambio legítimo del fuente.
- La adaptación sigue siendo expresiones regulares: cada construcción nueva de Claude Code exige una regla o una entrada.

### Neutrales
- La mayor pérdida al pasar de herramienta (subagentes con contexto aislado, paralelismo, `Task`, `TodoWrite`, hooks) es semántica y no se resuelve con ninguna alternativa de texto.
- La sustitución de argumentos (`$ARGUMENTS`, `$1`) no es portable: según la documentación guardada solo la declaran opencode, los `custom prompts` de Codex (obsoletos) y las skills de la CLI de Kiro, y Gemini usa `{{args}}` en comandos TOML. Se mantiene fuera del alcance de este ADR.
- `docs/ANFITRIONES.md` no cambia de estado: sigue sin haber filas «probado».

## Qué no está resuelto y se declara

- Si lo adaptado funciona en cada herramienta (invocación, descubrimiento de skills, argumentos, delegación entre roles): **[NV]**, requiere la herramienta real.
- Si alguno de los 15 renglones residuales causa un fallo observable: no medido.
- El coste real de contribuir bajo un flujo de fuente generada (alternativa b): estimado, no medido.
- Las cifras de la medición cuentan coincidencias de expresiones regulares; un mismo renglón puede contarse dos veces, por eso el total de ocurrencias es aproximado y el recuento por archivo es exacto.
