---
spec_id: 2026-11-27-honestidad-documental-2
fecha_verificacion: 2026-11-28
veredicto: PARCIAL  # hecho el bloque de documentos y la prueba de órdenes; faltan la promesa única (HU-003) y las pruebas CA-004-03/04
---

# Verificación: 2026-11-27-honestidad-documental-2

## Veredicto: **PARCIAL**

Hecho: archivado de `docs/FABRICA.md` (HU-001), estado de C1-C15 e I1-I12 con los cambios que no dependen del dueño (HU-002, HU-004) y la prueba de órdenes citadas (HU-005). **No hecho:** la promesa única en un solo archivo y su prueba (HU-003: el texto lo aprueba el dueño y la parte en inglés depende de ADR-35, propuesto), y las pruebas de vocabulario de estado de los ADR y de coincidencia INDICE/cabecera (CA-004-03, CA-004-04). No se ejecutó la suite completa: solo `tests/ordenes-citadas.test.js`, `tests/consistencia-cifras.test.js`, `tests/consistency.test.js`, otras pruebas que leen los documentos tocados y `npx tsc` (resultado al final).

## Criterios de aceptación

| CA | Test / evidencia | Estado |
|---|---|---|
| CA-001-01 | `docs/archivo/FABRICA.md` (movido con `git mv`) lleva al inicio una cabecera de visión histórica que remite a `docs/ESTADO-ACTUAL.md`; el texto original sigue debajo sin reescribir | hecho |
| CA-001-02 | `commands/sdd.ayuda.md` y `docs/0-INDICE.md` sin la línea; `skills-generadas/sdd-ayuda/SKILL.md` regenerada con `node scripts/generar-skills.mjs`, `--verificar`: «39 skills al día»; `docs/archivo/INDICE.md` actualizado | hecho |
| CA-001-03 | búsqueda de `FABRICA` fuera de `docs/archivo/`: solo quedan menciones en `.sdd/especificaciones/` (esta spec y dos más que citan `FABRICAS-MULTIAGENTE.md`, otro documento) y en `docs/ADECUACION-DEL-CATALOGO.md` (también `FABRICAS-MULTIAGENTE.md`) | hecho |
| CA-001-04 | `docs/FABRICA.md` ya no existe; en `docs/archivo/FABRICA.md` la cabecera es lo primero que se lee | hecho |
| CA-002-01 | tabla de C1-C15 más abajo | hecho |
| CA-002-02 | C3, C5, C6, C7, C8 comprobadas contra código o pruebas; lo no comprobado está marcado [NV] | hecho |
| CA-002-03 | «Gemini 14 de 14», seis herramientas con `--con-hooks` y etiqueta `beta` coinciden en README, ESTADO-ACTUAL, PLAN-AGNOSTICO y PUBLICO-OBJETIVO; revisión manual con `grep`, no automática | parcial |
| CA-002-04 | nota que remite a `docs/ESTADO-ACTUAL.md` en `docs/informes/CRITICA-HOSTIL.md` y `docs/informes/MADUREZ-FORGE.md`; no se revisaron los demás informes con fecha | parcial |
| CA-003-01 | no hecho: el texto de la promesa lo aprueba el dueño (sección 11 de la spec) | pendiente |
| CA-003-02 | no hecho (depende de CA-003-01) | pendiente |
| CA-003-03 | no hecho (depende de CA-003-01) | pendiente |
| CA-003-04 | no se publicó ninguna parte en inglés; ADR-35 sigue `propuesta` | cumplido por omisión |
| CA-004-01 | tabla de I1-I12 más abajo | hecho |
| CA-004-02 | la constitución no se tocó; I6, I8, I9, I11 e I12 (frases de la constitución) quedan al dueño | cumplido |
| CA-004-03 | prueba no escrita | pendiente |
| CA-004-04 | prueba no escrita; la divergencia se midió a mano (ver I1) | pendiente |
| CA-005-01 | `tests/ordenes-citadas.test.js`, «toda orden citada existe en la CLI»: extrae `fragua <palabra>` y `forge <palabra>` de `commands/` y `skills/` (recursivo, con bloques de código) y las compara con los `case` de `switch (comando)` de `cli/index.js` | hecho |
| CA-005-02 | la expresión excluye por su forma lo que lleva `/`, letra, punto o guion delante; la prueba «los alias con barra inicial» lo fija y «cada alias citado está declarado» comprueba `/forge <palabra>` contra los `forge-aliases` | hecho |
| CA-005-03 | las órdenes citadas hoy (`status`, `logs`, `doctor`, `ui`, `adr`) pasan sin tocar esos archivos. Hallazgo: `/forge deploy` solo estaba en `commands/forge.md` y no en los `forge-aliases` de `skills/deploy-vercel/SKILL.md` (declaraba `/forge.deploy`); se añadió `/forge deploy` a ese campo | hecho |
| CA-005-04 | comprobado a mano: se añadió `fragua inexistente` a `skills/explicame/SKILL.md`, la prueba falló con `skills/explicame/SKILL.md:124: «inexistente» no es una orden de cli/index.js` y se revirtió | hecho (manual) |
| CA-005-05 | lista `EXCEPCIONES` con justificación obligatoria; una entrada que ya no se aplica hace fallar la prueba. Hoy está vacía: `# /forge siempre…` (`commands/forge.md:20`) ya queda fuera por llevar barra, y la prueba de alias lo nombra aparte y falla si deja de aparecer. El mecanismo de «entrada sobrante» no tiene una entrada real que lo ejercite | hecho, con esa salvedad |
| CA-005-06 | la prueba solo usa `readFileSync`, `readdirSync` y `statSync` | hecho |

## Contradicciones C1-C15

| C | Estado | Qué se hizo o por qué queda así |
|---|---|---|
| C1 | resuelta | `FABRICA.md` archivado con cabecera (HU-001) |
| C2 | resuelta | ídem; «Qué NO prometer» de `docs/PUBLICO-OBJETIVO.md` no cambia |
| C3 | resuelta, con una parte [NV] | «3/3 instalaciones externas» eran 3 ejecuciones con el paquete instalado en proyectos que no son el repositorio (`docs/PRUEBAS-INDEPENDIENTES.md`, `docs/archivo/planes/PLAN-EJECUCION-FINAL.md:149`); no consta que las hiciera un tercero. `docs/PUBLICO-OBJETIVO.md` ahora lo dice y da «usuarios externos: 0». [NV] quién las ejecutó: ningún registro lo dice; el paquete no está publicado |
| C4 | resuelta | `next` cambiado por `beta` en `docs/PUBLICO-OBJETIVO.md`; coincide con README, hoja de ruta, CHANGELOG y `RELEASE-CHECKLIST.md`. Si el dueño prefiere otra etiqueta, hay que cambiarla en todos |
| C5 | resuelta | verificado: `tests/agentes-nativos.test.js`, «Gemini: genera los 14 …», pasa (33 de 33 en el archivo). El README decía «7 de 14»; ahora dice los 14, sin probar en real, igual que `docs/PLAN-AGNOSTICO.md:149` |
| C6 | resuelta | verificado en `core/instalacion/hooks-anfitrion.js` (`PLANTILLAS_HOOKS`: Cursor, Copilot, Gemini, Codex, Windsurf, opencode) y en `docs/ESTADO-ACTUAL.md`: son seis. La fila de requisitos del README se corrigió de cuatro a seis |
| C7 | resuelta como límite declarado | el código no cambió: `.claude/settings.json:17` registra `node claude-hooks/pre-tool-guard.js` con ruta relativa. El README ya no dice «sin Node bloquea toda acción»: declara el hueco parcial C-07. [NV] el comportamiento de Claude Code ante una ruta que no resuelve o un Node ausente (error no bloqueante) está tomado de `docs/informes/REVERIFICACION-SEGURIDAD.md` §5; no se ejecutó aquí |
| C8 | resuelta como límite declarado | verificado: `core/state-machine.js:150-151` rechaza `spec → plan` si quien llama no aporta `verificarSpec`, y el único llamante con esa transición, `cli/runner.js:235`, lo aporta (`verificarAprobacionDeSpec`). El README lo dice. [NV] que ningún otro camino (editar `.sdd/estado.json` a mano) quede cubierto por otro medio |
| C9 | resuelta | `docs/ESTADO-ACTUAL.md`: conformidad común contra servidores falsos; solo Anthropic con llamadas reales |
| C10 | pendiente | la frase de alcance va en la promesa única (HU-003, no hecha). README y limitaciones ya dicen cada cosa por separado |
| C11 | superada | `package.json`, `plugin.json` y `marketplace.json` ya dicen «skills y roles para otras herramientas». Queda lo que decida la promesa única (HU-003) |
| C12 | superada (2026-11-10, 597 pruebas con Docker real en Windows) | nota de remisión a `docs/ESTADO-ACTUAL.md` en `CRITICA-HOSTIL.md` y `MADUREZ-FORGE.md` |
| C13 | parcial; decisión del dueño | `docs/PUBLICO-OBJETIVO.md` pasa de «FORGE 5.0» a «Fragua (antes FORGE) 5.0»; quedan nombres antiguos en otros documentos y el nombre y la marca son del dueño (decisión 6) |
| C14 | resuelta | por HU-001 |
| C15 | pendiente de decisión del dueño | `docs/PUBLICO-OBJETIVO.md` §5 declara que cuándo y a quién se anuncia no está decidido y enlaza los tres documentos que se contradicen |

## Inconsistencias I1-I12

| I | Estado | Detalle |
|---|---|---|
| I1 | pendiente del dueño | `2026-10-09-validacion-modelo-real/spec.md` sigue en `borrador` y `.sdd/INDICE.md` dice `en_implementacion` (aprobada por delegación). No lo alineé: cambiar el estado de una spec es aprobarla o desaprobarla (`AGENTS.md`, «Cómo se cambia algo»). Medido de paso: las cabeceras de las 53 specs suman 25 `borrador`, 11 `aprobada` y 17 `en_implementacion`; la sección Estadísticas del INDICE dice 24, 11 y 18 en progreso |
| I2 | resuelta | nota de reemplazo parcial por ADR-17 en el cuerpo de ADR-09; el estado sigue `aceptada` (el vocabulario solo permite `reemplazada-por-ADR-XX` para el reemplazo completo) |
| I3 | pendiente del dueño | ADR-09 y ADR-19 siguen con estado `aceptada` (por delegación) y autor «pendiente de aceptación por el dueño»; no se cambió |
| I4 | resuelta | ADR-22 a ADR-27: el campo de estado dice solo `propuesta`; el matiz pasó a una «Nota de estado» en el cuerpo. ADR-33 a ADR-35 ya cumplían |
| I5 | resuelta | quitadas la cifra «15» (`DECISIONES-PENDIENTES-2026-11.md`) y «hoy el último es el ADR-24» (`CONTRIBUTING.md`). La sección Estadísticas del INDICE sigue desfasada (ver I1); no se tocó |
| I6 | pendiente del dueño | los documentos dicen tres dependencias y `package.json` declara tres: hoy es correcto. La constitución dice dos y no se tocó. Cambia con ADR-33 (propuesta) |
| I7 | resuelta | `RELEASE-CHECKLIST.md` dice qué secciones son de la estable (`5.0.0`) y cuál de la beta (`5.0.0-beta.1`), y el paso de coincidencia de versiones nombra la versión según el caso |
| I8 | pendiente del dueño | `plugin.json` (`forge`), `package.json` (`fragua`) y la constitución (`forja-mvp`): el nombre del plugin y el de la constitución son decisión del dueño |
| I9 | pendiente del dueño | versión de la constitución: ratificación y enmienda del dueño |
| I10 | pendiente del dueño | titular de `LICENSE` («Danilo Angarita»), `GOVERNANCE.md` (carlos060798), `.claude-plugin/plugin.json` y `.github/CODEOWNERS` (`@carlos060798`). No se tocó ningún nombre |
| I11 | pendiente del dueño (constitución) | `fragua aprobar` existe en `cli/index.js` (`case "aprobar"`); `/sdd.planificar aprobar` es el paso 9 del comando de planificar, no la aprobación firmada. La constitución sigue citando el segundo |
| I12 | parcial | `GOVERNANCE.md` ya no presenta la firma como probada en terminal real: declara la tarea T9 pendiente (la spec `2026-11-06-aprobaciones-con-identidad` sigue en `borrador` y su `verificacion.md` dice «Falta la prueba manual en un terminal real (tarea T9)»). `CONTRIBUTING.md:91` ya reconoce la CI en rojo. Las frases de la constitución (`npm test` en verde en toda la matriz; cobertura «no se mide» frente a `package.json:19-20`) quedan al dueño |

## Pruebas ejecutadas

- `node --test tests/ordenes-citadas.test.js tests/consistencia-cifras.test.js tests/consistency.test.js`: 206 pruebas, 206 pasan, 0 fallan (5 son las nuevas).
- `npx tsc`: salida 0, sin errores.
- `node scripts/generar-skills.mjs --verificar`: 39 skills al día.
- Un lote de 12 archivos de prueba que leen README, ADR o skills generadas: 221 pruebas, 220 pasan; la que no es `tests/ciclo-mutacion.test.js`, cortada por el tope de 100 s que le puse (es de las lentas), no por un fallo de contenido. No se ejecutó la suite completa.
