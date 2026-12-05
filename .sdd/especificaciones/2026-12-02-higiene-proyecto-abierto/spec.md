# Especificación: higiene de proyecto abierto (fase E de la auditoría del 2026-12-01)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: informe «Auditoría de Fragua 2026-12-01», §7 (qué lo convertiría en un marco de referencia); constitución (hoy sin linter ni formateador; sin umbral de cobertura); ADR-33 (retirada de `sqlite-wasm`, propuesta); ADR-35 (entrada bilingüe, propuesta); ADR-46 (esta especificación, propuesta); `RELEASE-CHECKLIST.md`; `SECURITY.md`
> Fuentes externas leídas el 2026-12-01 en la auditoría: criterios de la insignia OpenSSF Best Practices (respuesta a los reportes de vulnerabilidad en un plazo publicado), documentación de npm sobre procedencia (`--provenance`, OIDC) y de GitHub Actions (`id-token: write`)

## 1. Contexto y motivación

La auditoría encontró que el proyecto no cumple piezas de higiene que un marco abierto de referencia suele tener y que la gente que lo evalúa mira primero: ningún linter ni formateador (la constitución lo deja como «TODO diferido»), una cobertura medida una sola vez (2026-10-10) y sin umbral, una política de seguridad que dice «sin plazo», una lista de publicación sin procedencia firmada y documentos de entrada solo en español. Esta especificación reúne lo que se puede dejar escrito, probado donde hay algo que probar y claramente marcado como propuesta donde falta una decisión del dueño. No instala nada, no publica nada y no cambia el comportamiento del motor.

## 2. Objetivo

Que cada pieza de higiene tenga un lugar, una fecha y un estado honesto: lo decidido y hecho, lo propuesto, y lo que no se puede afirmar todavía.

## 3. Decisiones y límites

- **Nada se aprueba aquí.** El ADR de linter queda en `propuesta`. La constitución y `AGENTS.md` siguen diciendo «sin linter»: no cambian hasta que el dueño acepte el ADR.
- **No se añade ninguna dependencia** (Principio IV): `biome` se describe, no se instala.
- **No se publica nada** ni se crea un archivo de GitHub Actions que pueda publicar. El flujo de publicación con procedencia se deja escrito como propuesta en `RELEASE-CHECKLIST.md`.
- **El umbral de cobertura es provisional** y no sale de una medición nueva: la suite entera tarda unos 30 minutos y se estaba ejecutando otro barrido en la misma máquina. Se calcula con la última medición documentada (2026-10-10) menos un margen, y el documento dice que hay que medir de nuevo antes de exigirlo.
- **El cambio de modelos por nivel NO se aplica.** Es una decisión de coste del dueño (los precios y las capacidades de `claude-opus-5-5`, `claude-sonnet-5-5` y `claude-haiku-5-5` difieren de los actuales); queda como propuesta en §5.
- **`@sqlite.org/sqlite-wasm` no se retira** (ADR-33, decisión del dueño). Los documentos que lo listan afirman solo que está declarado, y eso era cierto: no se corregían. **Superado el 2026-12-02:** el dueño ordenó retirarlo; ver la spec `2026-12-02-retiro-sqlite-wasm`.
- **El inglés de los documentos de entrada es una traducción**; la fuente y la referencia ante cualquier diferencia son las versiones en español (ADR-35, en propuesta). No se afirma ninguna capacidad que el español no afirme.

## 4. Requisitos y criterios de aceptación

### Requisito 001: linter y formateador (propuesta)

- **CA-001-01** Existe un ADR de linter y formateador en estado `propuesta`, con alternativas, consecuencias y el plan de adopción (dependencia de desarrollo, `npm run lint` no bloqueante en la CI al principio); y `package.json` **no** lo incluye todavía como dependencia.

### Requisito 002: cobertura

- **CA-002-01** `docs/COBERTURA.md` tiene una sección «Umbral» con un valor numérico de líneas, ramas y funciones, dice que es **provisional**, de qué medición sale y que hay que volver a medir; y da la orden que lo comprueba con las opciones de umbral de Node.

### Requisito 003: seguridad

- **CA-003-01** `SECURITY.md` publica un plazo de acuse de recibo de 14 días naturales y el canal privado; y sigue diciendo que no hay plazo de corrección ni acuerdo de nivel de servicio.

### Requisito 004: publicación con procedencia

- **CA-004-01** `RELEASE-CHECKLIST.md` documenta `npm publish --provenance` desde GitHub Actions con identidad federada (`id-token: write`), con la etiqueta `beta`, y deja claro que el flujo es una propuesta: el archivo del flujo **no existe** en el repositorio.

### Requisito 005: modelos por nivel (propuesta, no aplicada)

- **CA-005-01** Esta especificación recoge la propuesta (nivel → identificador actual → identificador propuesto, con los precios de `core/precios.js`) y `core/llm-providers/anthropic-provider.js` no cambia.

### Requisito 006: entrada bilingüe

- **CA-006-01** `README.en.md` y `QUICK-START.en.md` existen, dicen en su primera línea que son traducción y que manda el español, enlazan a su original, y los originales enlazan a ellos.
- **CA-006-02** Entre cada original y su traducción coinciden las órdenes de terminal citadas, la versión y las cifras de componentes (14 agentes, 39 comandos, 31 skills) (regla 2 de ADR-35).
- **CA-006-03** La traducción conserva los avisos de estado: pre-beta, no publicado en npm, solo Windows admitido.

## 5. Propuesta de modelos por nivel (no aplicada)

Hoy `core/llm-providers/anthropic-provider.js` resuelve `alto → claude-opus-4-8`, `medio → claude-sonnet-4-6` y `economico → claude-haiku-4-5-20251001`. Los niveles ya son configurables por `modelos:` en `sdd.config.yaml`, así que **quien quiera la generación nueva puede pedirla hoy sin cambiar código**. La tabla `core/precios.js` ya trae los tres identificadores de la generación 5.5.

| Nivel | Identificador actual | USD por millón (entrada / salida) | Propuesto | USD por millón (entrada / salida) |
|---|---|---|---|---|
| alto | `claude-opus-4-8` | 5 / 25 | `claude-opus-5-5` | 4 / 20 |
| medio | `claude-sonnet-4-6` | 3 / 15 | `claude-sonnet-5-5` | 2 / 10 |
| economico | `claude-haiku-4-5-20251001` | 1 / 5 | `claude-haiku-5-5` | 0,1 / 0,5 |

Qué decide el dueño: si el cambio por defecto compensa el cambio de comportamiento (un proyecto sin `modelos:` pasaría a otro modelo y a otro coste sin tocar nada), y si los precios de la tabla, que no se han vuelto a contrastar con la página oficial desde su fecha de revisión (2026-10-09), son los vigentes. Si lo acepta, el cambio es de una línea por nivel más las pruebas y documentos que citan los identificadores antiguos, y se anota en el CHANGELOG como cambio de comportamiento.

## 6. Fuera de alcance

Instalar `biome`; crear el flujo de publicación; fijar el umbral de la CI; cambiar los identificadores de modelo; retirar `@sqlite.org/sqlite-wasm`; traducir ADR, especificaciones, comandos, agentes, skills o los mensajes de la CLI (ADR-35 lo deja para otra entrega).
