---
id: 2026-11-30-camino-ligero-accesible
titulo: "Camino ligero accesible: la persona puede declarar en el chat lo que revisó (sin firma), y los mensajes de entrada dicen el mismo siguiente paso y cómo arreglar cada error"
tamano: mediano  # micro | pequeño | mediano | grande
estado: borrador  # sin aprobar: la aprobación es del dueño del proyecto
creada: 2026-11-30
actualizada: 2026-11-30
autor: humano  # humano | importado
constitucion_version: 1.1.0
etiquetas: [camino-ligero, no-tecnicos, declaracion, mensajes, doctor, aprobar]
---

# Especificación: camino ligero accesible

> **Estado: borrador, sin aprobar.** La aprobación es del dueño; ningún agente la marca. Corrige los defectos nuevos que halló la simulación de personas del 2026-11-30 sobre el camino ligero de `2026-11-29-camino-ligero-sitio-estatico`. Decisión de diseño no trivial: ADR-45 (propuesta).
>
> **Etiquetas de evidencia:** `[V]` verificado leyendo o ejecutando el código de esta rama; `[D]` deducido; `[NV]` no verificado.

## 1. Contexto y motivación

La simulación de personas (docente, persona no técnica y desarrollador) sobre el estado integrado `[V]` encontró que el camino ligero funciona en lo que hace el código, pero no sirve a quien trabaja solo en el chat de su asistente:

- Responder una casilla de revisión (`--marcar`) exige un terminal real y sale con 2 sin él. La persona no técnica no tiene terminal; habla con el asistente.
- `fragua status` recién instalado manda a `fragua step discovery` mientras `init` y `doctor` mandan a `/sdd.especificar`: dos itinerarios en la misma entrada.
- `init` cita `docs/PRIMEROS-15-MINUTOS.md`, pero en el proyecto del usuario el archivo está en `.sdd/docs/`.
- `fragua aprobar spec` sin `.sdd/estado.json` dice «ejecuta primero init» aunque `init` ya se ejecutó (no crea ese archivo) y sale con 0 sin haber aprobado nada.
- `fragua doctor` sale con 0 aunque diga «N problema(s) detectado(s)»: un guion o la CI no lo distinguen de un diagnóstico sano. No hay un contrato documentado de su código de salida `[V]`.
- Quien usa Claude Code desde un editor (sin la CLI en el `PATH`) recibe «Claude Code CLI no detectado» aunque su asistente funcione.
- El informe de `comprobar-sitio` dice qué falla pero no cómo arreglarlo, y usa términos de HTML.

## 2. Objetivo

Que una persona sin terminal pueda decir, dentro del chat, qué revisó, **sin que eso se presente nunca como revisión comprobada ni como aprobación**, y que los mensajes de entrada digan lo mismo y lo digan en llano.

## 3. Alcance

**Dentro:** declaración en el chat de las casillas de revisión; siguiente paso único; ruta correcta de la guía; salida de `aprobar spec`; salida opcional estricta de `doctor`; aviso de la CLI de Claude; «cómo arreglarlo» en el informe; una guía `docs/CAMINO-LIGERO.md` para personas no técnicas.

**Fuera:** firmar o aprobar algo por la persona (principio II de la constitución); publicar o borrar; cambiar el significado de `--marcar` con terminal real; publicar el paquete (la instalación sigue siendo desde el clon); cualquier cambio de la cadena de evidencia.

## 4. Requisitos y criterios de aceptación

### RF-001 Declaración en el chat (alto)

Existe una vía distinta de `--marcar` para registrar la respuesta de una casilla sin terminal real. No es una aprobación ni una firma: es una **declaración** de la persona, transcrita por el asistente.

- [ ] **CA-001-01** `fragua comprobar-sitio --declarar <casilla> (--si | --no) --quien "<nombre>" --literal "<lo que dijo la persona>"` no exige terminal real, guarda la respuesta con la huella del contenido y sale con 0. Sin `--quien` o sin `--literal` (vacío o solo espacios) no guarda nada y sale con 2.
- [ ] **CA-001-02** El registro guarda `origen: "chat"` y el texto literal de la persona (sin secretos, acotado a 300 caracteres y sin caracteres de control). Una respuesta dada con `--marcar` en terminal real guarda `origen: "terminal"`; un registro anterior sin `origen` se lee como `terminal`.
- [ ] **CA-001-03** Una casilla declarada con «sí» se muestra como **«declarada por la persona en el chat (sin comprobar, sin firma)»**, en un bloque propio del informe, nunca como «confirmada», «revisada» ni «verificada». Una declarada con «no» cuenta como rechazada (decir que no es siempre seguro).
- [ ] **CA-001-04** Si el contenido del sitio cambia, la declaración caduca igual que una respuesta de terminal.
- [ ] **CA-001-05** El estado global distingue el caso nuevo: con todo lo automático en verde, sin casillas pendientes ni caducadas y alguna declarada, el estado es `declarado_en_chat` y el texto dice «lo automático pasa; la persona declaró en el chat que revisó, y nada de eso se comprobó»; solo `listo` exige que todas estén confirmadas en terminal.
- [ ] **CA-001-06** `--exigir-revision` sale con 1 si el estado no es `listo`, también con declaraciones; solo con `--aceptar-declaradas` se admite `declarado_en_chat` (sale con 0). Nunca se admite con casillas pendientes, caducadas o rechazadas.
- [ ] **CA-001-07** El informe y la ayuda dicen con claridad que el código **no puede saber** si fue la persona quien escribió la respuesta; la declaración es tan fiable como el asistente que la transcribe. Ese límite figura en `USO`, en el informe y en `docs/CAMINO-LIGERO.md`.
- [ ] **CA-001-08** `commands/sdd.crear-app.md` y `skills/modo-guiado` indican al asistente que solo use `--declarar` después de **preguntar a la persona casilla por casilla** y transcribiendo su respuesta; nunca por su cuenta ni con respuestas por defecto.

### RF-002 Siguiente paso único (medio)

- [ ] **CA-002-01** Con un proyecto recién instalado (sin `.sdd/estado.json`), `fragua status` muestra como siguiente paso `/sdd.especificar` (el camino de cinco comandos) y no `fragua step discovery`.
- [ ] **CA-002-02** Con un `estado.json` existente, `status` conserva su comportamiento actual.

### RF-003 Ruta de la guía (bajo)

- [ ] **CA-003-01** El texto final de `init` cita una ruta que existe en el proyecto instalado (`.sdd/docs/PRIMEROS-15-MINUTOS.md`) cuando la copia se hizo, y, si no se copió, dice que la guía está en el repositorio de Fragua.

### RF-004 `aprobar spec` sin estado (bajo)

- [ ] **CA-004-01** `fragua aprobar spec` sin `.sdd/estado.json` sale con código distinto de 0 y explica lo que falta de verdad: todavía no hay una spec, que se crea con `/sdd.especificar` (o `/forge`); no manda a ejecutar `init` otra vez.

### RF-005 `doctor` (bajo)

- [ ] **CA-005-01** `fragua doctor` mantiene el código 0 por defecto (no hay contrato que lo cambie y una instalación limpia sin clave tiene un «problema» legítimo). `fragua doctor --estricto` sale con 1 si hay algún problema accionable y con 0 si no.
- [ ] **CA-005-02** La ayuda de `doctor` y `docs/referencia-cli.md` no se tocan aquí salvo la ayuda propia del comando (la documentación general la actualiza otra tarea); `USO` lo dice.
- [ ] **CA-005-03** `init` no avisa de que falta la CLI de Claude cuando hay otra señal de que Claude Code se usa desde un editor o desde su entorno (`CLAUDECODE`, `CLAUDE_CODE_ENTRYPOINT` o `TERM_PROGRAM=vscode`); en ese caso lo dice como información, no como aviso.

### RF-006 Informe en llano (bajo)

- [ ] **CA-006-01** Cada error y aviso del informe lleva una línea «Cómo arreglarlo» en español llano para todos los códigos que `comprobar-sitio` puede producir; la prueba falla si aparece un código sin explicación.
- [ ] **CA-006-02** El texto del informe no pierde precisión: conserva el mensaje original, el archivo y la línea, y añade la explicación; el JSON incluye `comoArreglarlo`.

### RF-007 Guía para personas no técnicas

- [ ] **CA-007-01** `docs/CAMINO-LIGERO.md` explica en español llano qué es, qué NO garantiza, el paso a paso con la orden, qué significan «sin aprobación verificable» y «declarada por ti», que la instalación es desde el clon (el paquete no está publicado) y que Windows es la plataforma admitida y Linux experimental. No promete publicar ni borrar nada.

## 5. Riesgos y lo que no se puede probar

- **Un asistente puede invocar `--declarar` sin preguntar:** el código no lo puede impedir. Se mitiga mostrando el texto literal y el origen en el informe, y con la instrucción de los comandos (CA-001-08). `[NV]` que un asistente real la cumpla.
- **Una persona real entienda los textos nuevos:** `[NV]`, necesita una prueba con personas.
- **`--estricto` no tiene aún quien lo use:** la CI del repositorio no lo llama.

## 6. Decisión de diseño (ADR-45, propuesta)

La declaración en el chat es una **tercera clase de evidencia**, por debajo de «confirmada en terminal»: se registra, se muestra y se ata al contenido, pero nunca sube de categoría. El ADR-45 recoge por qué no se admite como equivalente a `--marcar`.
