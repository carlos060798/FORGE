# Verificación: camino ligero accesible (2026-11-30)

> **Estado: verificación sin aprobar.** La spec y el ADR-45 siguen en borrador y propuesta: la aprobación es del dueño y ningún agente la marca. Esta verificación dice, criterio a criterio, qué tiene prueba, qué quedó a medias y qué no se hizo.
>
> **Etiquetas:** `[V]` verificado con una prueba que pasa; `[NV]` no verificado.

## Criterios

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| **CA-001-01** `--declarar` sin terminal, guarda y sale con 0; sin `--quien` o `--literal` sale con 2 y no crea el archivo | `[V]` | `tests/camino-ligero-accesible.test.js` (RF-001) |
| **CA-001-02** origen `chat` y literal guardados; `--marcar` guarda `terminal`; literal acotado a 300, sin control, sin secretos | `[V]` | ídem |
| **CA-001-03** bloque propio «declarada por la persona en el chat (sin comprobar, sin firma)»; nunca «confirmada» ni «verificada»; el «no» cuenta como rechazada | `[V]` | ídem |
| **CA-001-04** la declaración caduca si el sitio cambia | `[V]` | ídem |
| **CA-001-05** todo declarado ⇒ `declarado_en_chat`, nunca `listo`; todo marcado en terminal sigue dando `listo` | `[V]` | ídem |
| **CA-001-06** `--exigir-revision` sale con 1 con declaraciones; `--aceptar-declaradas` solo si todo está declarado | `[V]` | ídem |
| **CA-001-07** la ayuda y el informe dicen que el código no puede saber quién escribió la respuesta | `[V]` | ídem (comprueba el texto) |
| **CA-001-08** los comandos piden preguntar casilla por casilla antes de `--declarar` | `[V]` parcial | La prueba comprueba el **texto** de `commands/sdd.crear-app.md` y `skills/modo-guiado/SKILL.md`. Que un asistente real lo cumpla es `[NV]`: el código no puede impedir que lo invoque sin preguntar |
| **CA-002-01 / 02** `status` recién instalado manda a `/sdd.especificar`; con `estado.json` no cambia | `[V]` | ídem (RF-002, ejecuta la CLI real) |
| **CA-003-01** `init` cita una ruta que existe (`.sdd/docs/PRIMEROS-15-MINUTOS.md`); `doctor` también | `[V]` | ídem (RF-003, `init` real en carpeta temporal); `tests/doctor-docker.test.js` sigue verde |
| **CA-004-01** `aprobar spec` sin estado sale ≠ 0 y no manda a repetir `init` | `[V]` | ídem (RF-004) |
| **CA-005-01** `doctor` sale con 0 por defecto y con 1 con `--estricto` si hay problemas | `[V]` | ídem (RF-005, entorno sin clave) |
| **CA-005-02** la ayuda de `doctor` menciona `--estricto`; `referencia-cli.md` no se tocó | `[V]` | ídem; la documentación general la actualiza otra tarea (ver «Pendiente») |
| **CA-005-03** otra señal de Claude Code evita el aviso de CLI ausente | `[V]` | función pura `hayOtraSenalDeClaude` y su prueba. Que el aviso desaparezca en un `init` real desde un editor es `[NV]` (no se ejecutó dentro de un editor) |
| **CA-006-01 / 02** «Cómo arreglarlo» para todos los códigos del comprobador, en texto y en JSON | `[V]` | ídem (RF-006): la prueba extrae los códigos del fuente y falla si falta uno |
| **CA-007-01** `docs/CAMINO-LIGERO.md` | `[V]` parcial | La prueba comprueba que dice lo que no garantiza, «sin aprobación verificable», «declarada por ti», Windows y Linux experimental. Que una persona no técnica la entienda es `[NV]` |

## Decisiones que se tomaron y por qué

- **`doctor` sale con 0 por defecto.** No hay contrato documentado de su código de salida `[V]`, pero una instalación limpia sin clave tiene un «problema» legítimo (la clave) y haría fallar cualquier guion que ya lo llame. Se ofrece `--estricto` para quien quiera el 1.
- **La declaración es evidencia de segunda clase (ADR-45, propuesta).** No se admite `--marcar` sin terminal porque deshace la protección de que «confirmada» no pueda ser un agente.
- **Los mensajes originales del comprobador no se reescribieron.** Se añadió una línea «Cómo arreglarlo» debajo, para no perder precisión ni romper las pruebas que dependen del texto; la jerga de HTML se explica en esa línea.

## Lo que no se hizo / no se pudo verificar

- **`[NV]` Un asistente real respetando la regla de preguntar casilla por casilla.** Solo está el texto de la instrucción.
- **`[NV]` Una persona no técnica entendiendo el informe, las casillas y `docs/CAMINO-LIGERO.md`.** Necesita una prueba con personas.
- **`[NV]` Claude Code real, Docker apagado de verdad y un `init` desde un editor.**
- **No cubierto, declarado:** el límite de fondo de ADR-45: el código no puede saber quién escribió la respuesta declarada.
- **Instalación sigue siendo desde el clon** (paquete no publicado): no se resolvió y `docs/CAMINO-LIGERO.md` lo dice.
- **Pendiente para otra tarea:** que el README, `PRIMEROS-15-MINUTOS.md` y la guía enlacen a `docs/CAMINO-LIGERO.md`; `docs/referencia-cli.md` no documenta todavía `--declarar`, `--aceptar-declaradas` ni `doctor --estricto`; `commands/forge.md` no se tocó.
