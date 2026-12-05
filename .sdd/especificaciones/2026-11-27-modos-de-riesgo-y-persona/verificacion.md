---
spec_id: 2026-11-27-modos-de-riesgo-y-persona
fecha_verificacion: pendiente  # la verificación independiente (agente revisor + fragua verificar --registrar) no se ha hecho
veredicto: PARCIAL  # primera entrega del núcleo (2026-11-28, rama tmp/modos); lo de abajo lo escribe quien implementa, no el revisor
---

# Verificación: 2026-11-27-modos-de-riesgo-y-persona

## Veredicto: **PARCIAL** (núcleo implementado; selector, `init --modo/--persona`, graduación y corpus diferidos)

Estado de la primera entrega (rama `tmp/modos`, 2026-11-28). Lo escribe **quien implementa**: falta la verificación independiente (agente `revisor`, `commands/sdd.verificar.md`, `fragua verificar --registrar`). ADR-28 sigue en **propuesta**: el diseño se implementó tal como lo describe la spec y necesita la aceptación del dueño.

Reglas de la verificación:
- Un criterio solo se marca ✅ con una prueba que **antes** falló (rojo) y luego pasa, y se cita el archivo de prueba.
- La decisión es por código de salida o por el estado resultante, nunca por texto de un modelo.
- `not_evaluable` nunca es ✅.

Rojo comprobado: todas las pruebas nuevas se ejecutaron antes del código y fallaron por la razón esperada (módulos `core/modos/*` inexistentes; después, con los módulos, por lectores sin cablear y plantillas sin cambiar). Las pruebas de `tests/presets.test.js` cambian a propósito (CA-007-02 borra `calidad.permitir_*`).

## Diseño implementado (resumen)

- `core/modos/tabla.js`: constantes congeladas en profundidad: `RIESGOS`, `PERSONAS`, `DATOS`, `SUELO_NUCLEO`, `MINIMOS`, `CAMPOS` (orden de cada campo), `UMBRALES_NV` (todos los umbrales [NV] en un solo sitio), `CODIGOS_SALIDA_MODO`, `PENDIENTES_POR_MODO`, `MARCAS`. Hueco reservado para el modo directo: campo `aislamiento` (`directo < contenedor`).
- `core/modos/resolver.js` (puro): `resolverModo({riesgo, datos, proyecto}, disparadores)` = `max(SUELO, mínimos(riesgo ∪ disparadores), proyecto)` por campo; `exigenciasPara` descarta la persona.
- `core/modos/lector.js`: lector estricto de `modo:` (`riesgo`, `datos`); persona en el repo = error.
- `core/modos/detectores.js`: detectores deterministas mínimos; `core/modos/selector.js`: punto de extensión del selector.
- `core/modos/estado.js`: persona y último modo registrado (firmado) en el estado del usuario.
- `core/modos/puerta.js`: `comprobarModo` / `exigirModo`, llamada al principio de `fragua run` y `fragua resume`.
- `core/modos/aprobacion.js` + `fragua aprobar modo <riesgo> --motivo`: bajada firmada (tipo «modo» en `.sdd/aprobaciones.jsonl`).
- Lectores cableados: `leerConfigCiclo` (mutación, umbral, tope, aislamiento, piso de nivel) y `leerPuertasDeYaml` (puertas obligatorias).

## Estado por criterio

| Criterio | Prioridad | Estado | Prueba / motivo |
|---|---|---|---|
| CA-001-01 | P1 | ✅ (persona en repo) · ✅ (persona en estado de usuario) | `tests/modos-resolver.test.js` («persona en el repo es error…»), `tests/modos-persona.test.js` |
| CA-001-02 | P1 | ✅ | `tests/modos-resolver.test.js` («la persona no entra en el cálculo…») |
| CA-001-03 | P1 | ✅ | `tests/modos-resolver.test.js` (valor fuera de lista, clave desconocida, sangría); los dos lectores fallan: `tests/modos-lectores.test.js` |
| CA-001-04 | P1 | ✅ | `tests/modos-lectores.test.js` (instantáneas de `leerConfigCiclo`/`leerPuertas` tomadas con el código anterior) |
| CA-002-01 | P1 | ✅ | `tests/modos-propiedad-suelo.test.js` (2000 combinaciones, semilla fija) |
| CA-002-02 | P1 | ✅ | `tests/modos-propiedad-suelo.test.js` (monotonía por pares + tabla monótona) |
| CA-002-03 | P1 | ✅ | `tests/modos-resolver.test.js` (un caso por campo de `CAMPOS`) |
| CA-002-04 | P1 | ✅ | `tests/modos-resolver.test.js` (escribir lanza; entorno/resultado mutados no cambian la tabla) |
| CA-002-05 | P2 | ✅ | `tests/modos-resolver.test.js` (sin importaciones de E/S, entorno ni reloj; dos llamadas iguales) |
| CA-003-01 | P1 | ⚠️ parcial | `tests/modos-minimos.test.js`: matriz modo × {M6, M7, M9, M11, seguridad, aislamiento}, caso que falla y caso que pasa por celda. **No hechas**: M1, M2, M3, M4, M5, M8, M10 (no dependen del modo en este código; specs de las fases 2, 5 y 6) |
| CA-003-02 | P1 | ✅ (ya cumplido por el código existente) | `tests/modos-minimos.test.js` (`decidirTrasPuertas` con `no_ejecutable`) |
| CA-003-03 | P1 | ✅ | En mvp+ la puerta `seguridad` es obligatoria (`tests/modos-minimos.test.js`, `tests/modos-lectores.test.js`) y una puerta no ejecutable no aprueba |
| CA-003-04 | P1 | ⚠️ parcial | La etiqueta está en la evidencia y en `comprobarModo` (`tests/garantia-evidencia.test.js`, `tests/modos-minimos.test.js`). **Falta**: la plantilla inicial (`init`), diferida con el selector |
| CA-004-01 | P1 | ✅ | `tests/modos-resolver.test.js` |
| CA-004-02 | P1 | ✅ | `tests/modos-disparadores.test.js` (código 8; `fragua run` sale antes de crear `.sdd/estado.json` o `events.jsonl`, es decir, antes de llamar a un modelo) |
| CA-004-03 | P1 | ✅ | `tests/modos-propiedad-suelo.test.js` |
| CA-004-04 | P1 | ✅ | `tests/modos-disparadores.test.js` |
| CA-004-05 | P2 | ❌ diferido | Sin corpus ni tasa publicada |
| CA-004-06 | P1 | ✅ (regla) | `tests/modos-disparadores.test.js` sobre `disparadoresDeRespuestas`; el selector que la usa no existe |
| CA-005-01 | P1 | ✅ | `tests/modos-bajada.test.js` (código 9, estado sin avanzar; estado editado a mano = el más alto) |
| CA-005-02 | P1 | ✅ (con TTY inyectado) · TTY real [NV] | `tests/modos-bajada.test.js` (función y orden real sin terminal) |
| CA-005-03 | P1 | ✅ | `tests/modos-bajada.test.js` |
| CA-005-04 | P1 | ⚠️ parcial | La marca «modo rebajado: de X a Y, motivo, fecha» sale en `comprobarModo` y en `evidencia.honestidad` (bypass `modo_rebajado`): `tests/modos-bajada.test.js`. No hay prueba de esquema sobre la evidencia tras una bajada real |
| CA-005-05 | P1 | ✅ | `tests/modos-bajada.test.js` |
| CA-006-01 | P2 | ❌ diferido | Graduación en `doctor` no hecha (`PENDIENTES_POR_MODO` existe para ella) |
| CA-006-02 | P2 | ❌ diferido | — |
| CA-006-03 | P1 | ⚠️ parcial | Marca en evidencia y en `comprobarModo` (`tests/modos-minimos.test.js`, `tests/garantia-evidencia.test.js`). **Falta** en `init` y `doctor` |
| CA-007-01 | P1 | ✅ | `tests/plantillas-claves-con-lector.test.js` |
| CA-007-02 | P1 | ⚠️ parcial | Borradas de las plantillas: `comportamiento.*` salvo `numeracion_especificaciones` (declarativa, la lee un prompt), `calidad.permitir_*`, `longitud_archivo_maxima`. `agentes.*.activo/modelo` quedan como **declarativa** (no se borran: otras pruebas y el ejemplo de configuración las usan). `sesion.modo` y `perfil` (de `fragua config`) **no se tocaron**: la persona ya existe en el estado del usuario, pero `fragua config` sigue leyéndolas |
| CA-008-01 | P1 | ❌ diferido | La degradación por gasto no consulta el piso (toca `core/ciclo/presupuesto.js`/`session-budget.js`, editados por otros) |
| CA-008-02 | P1 | ✅ | `tests/modos-lectores.test.js` (código 10) |
| CA-009-01 | P1 | ❌ diferido | `init --modo/--persona`: otra entrega. Punto de extensión: `core/modos/selector.js` y `guardarPersona` |
| CA-009-02 | P1 | ❌ diferido | Alias `--preset`: hoy `--preset` copia la plantilla, que ya escribe `modo.riesgo` (`tests/plantillas-claves-con-lector.test.js`); sin aviso de obsolescencia |
| CA-009-03 | P1 | ❌ diferido | — |
| CA-009-04 | P2 | ❌ diferido | — |

## Decisiones tomadas por delegación (pendientes de ratificar)

1. **Sin `modo:` el modo es `personal`** (opción recomendada en §11), y entonces nada cambia: el mínimo de `motor.mutacion` en `personal` es `no` (el valor por defecto sigue siendo `informar`). La tabla de §6.3 se lee como «valor por defecto», no como suelo, para no romper los proyectos que tienen `mutacion: no`.
2. **Códigos de salida** [NV]: 7 configuración del modo (incluida la persona en el repo), 8 riesgo no declarado, 9 bajada sin aprobar, 10 piso de modelo. Distintos de 0/1/3/4 y de 5 (sin runner) y 6 (sin clave); en la integración se renumeraron de 5–8 a 7–10 por el choque con runner-falla-cerrado y stub-explicito [pendiente de ratificar por el dueño]. Nota: dentro de `fragua run`, los errores de modo de `leerConfigCiclo` (p. ej. motor clásico en mvp) salen hoy por el desenlace general (1); los de `comprobarModo` sí salen con su código.
3. **Umbrales [NV]** en `UMBRALES_NV`: `mutacion_minima` 0 / 0 / 0,5 / 0,6 / 0,7; piso `qa ≥ medio` desde mvp; techo del tope del proyecto 2 USD en todos los modos (el de hoy).
4. **mvp exige la puerta `seguridad` declarada** (fila «seguridad: secretos» de §6.3) y ejecución en contenedor (prohíbe `motor.modo: clasico`). `tipos`/`linter` «obligatoria si hay herramienta» no se aplica (no hay detección de herramienta).
5. **Disparadores declarados también paran**: `modo.datos: [pagos]` con `riesgo < mvp` sale con 6 (la spec dice «declarar o subir»; declarar sin subir no basta).
6. **Detectores mínimos**: no se usa `DATABASE_URL` (falsos positivos en herramientas personales) ni se lee `.env` (solo `.env.example/.sample/.template`).
7. **Bajada atada al estado registrado**: la aprobación firma `de→a` + la firma del estado del modo; no se reutiliza tras volver a subir. La bajada **no caduca** (§11, NECESITA_ACLARACION): dura hasta la siguiente subida.
8. **Registro de bajadas**: en el mismo `.sdd/aprobaciones.jsonl` que `aprobar spec` (archivo del repo, cada línea firmada con la clave local del usuario). RF-010 se cumple en el sentido de que la verificación exige esa clave; el archivo en sí está en el repositorio (límite ya documentado en `core/aprobaciones-identidad.js`).
9. **Sin `modo:` declarado ni registro previo no se escribe nada en el perfil del usuario** (el suelo de `personal` y `prototipo` es el mismo).
10. **`prototipo`** se acepta en el resolver (los detectores mínimos ya existen); su oferta en `init` sigue diferida.

## Lo no verificado

- TTY real de `fragua aprobar modo` (igual que `aprobar spec`).
- `npm test` completo, `npm run typecheck` en Linux y `node scripts/emular-instalacion.mjs`: no se ejecutaron en esta entrega (no se tocó el instalador).
- Mutación sobre `core/modos/` (umbral [NV]): no medida.
- Que `agentes:` de las plantillas no tenga efecto en ejecución (se marca declarativa con [NV]).

## Actualización del 2026-12-04

El selector, `init --modo/--persona`, la graduación, el texto de modo sin soporte y el corpus (CA-004-05, CA-006-01 a CA-006-03, CA-009-01 a CA-009-04) se verifican en `2026-12-04-modos-en-init-y-diagnostico/verificacion.md`. La tabla de arriba queda como historia de la primera entrega.
