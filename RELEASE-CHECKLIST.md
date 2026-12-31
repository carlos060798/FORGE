# Checklist de release de Fragua

> Las secciones «Pre-publish», «Publish» y «Post-publish» son las de la versión **estable** (`5.0.0`, etiqueta `latest`). El paquete declara hoy `5.0.0-beta.4`, del 2026-12-31 (antes, la `5.0.0-beta.3`, del 2026-12-28; la `beta.2` no llegó a publicarse). **Para la beta.4:** los pasos 1 a 3 de la «Secuencia del dueño», «Textos que cambian en el commit que se publica» y «Publicar con procedencia» (`publicar.yml` sobre la etiqueta `v5.0.0-beta.4`). Los pasos 5 y 7 de esa secuencia, los de la primera publicación (`5.0.0-beta.1`), quedan como registro. Los pasos que escriben fuera del equipo (subir, publicar, etiquetar, anunciar) los hace el dueño.

## Pre-publish
- [ ] `npm run typecheck` — sin errores (`npm run build` es un `echo` y no comprueba nada)
- [ ] `npm run typecheck:estricto` — ningún archivo de `core/` suma errores estrictos respecto de `tipos-estrictos.base.json` (la línea base admite errores: no significa que haya cero)
- [ ] `npm test` — todos pasando, 0 fallos (con `FORGE_TEST_DOCKER=1` si hay Docker)
- [ ] CI en verde sobre el commit que se publica: el job `test` (matriz de Node 20 y 22, `npm test` completo sin Docker), `test-windows`, `evidencia`, el job `tipos`, **y los jobs `aislamiento` y `pruebas-docker`, con Docker real en Linux**
- [ ] `npm audit` — anotar el resultado y la fecha (el 2026-12-04, sobre `package-lock.json`: 0 vulnerabilidades; al instalar desde cero puede variar, `docs/PROBLEMAS-CONOCIDOS.md`, PL-6)
- [x] `fragua probar-modelo` ejecutado con un modelo real y el informe revisado (2026-10-09, anterior a la beta: `.sdd/especificaciones/2026-10-09-validacion-modelo-real/evidencia-2026-10-09.md`)
- [ ] Gasto calculado comparado con el facturado por el proveedor (la lista de `core/precios.js` se contrastó el 2026-10-09 con la tarifa publicada, no con una factura)
- [ ] Versión en package.json, plugin.json, marketplace.json y README coinciden en la versión del paso que se ejecuta (`5.0.0-beta.4` para la beta; `5.0.0` solo para la estable), también `docs-site/assets/data.js` y `docs-site/index.html`
- [ ] CHANGELOG.md actualizado
- [ ] Branch mergeada a main

## Publish
- [ ] `npm pack --dry-run` — verificar archivos incluidos
- [ ] Publicar con `publicar.yml` (etiqueta `latest`). Si se publica a mano: `npm publish --tag latest --access public`. **El `--tag latest` es necesario**: `publishConfig` fija `beta` y sin él la estable saldría como beta

## Post-publish
- [ ] `npx -p fragua@latest fragua init` en proyecto de prueba (el paquete es `fragua`; `npx forge@latest` descargaría otro paquete de npm llamado `forge`. Hasta el 2026-10-14 `npm view fragua name` dio 404; el nombre lo ocupa este paquete desde el 2026-12-07. S0.3 de `.sdd/especificaciones/2026-10-13-renombrar-a-fragua/`. El paquete anterior, `forja-mvp`, conserva las 4.x)
- [ ] `fragua doctor` sin errores críticos
- [ ] Tag git: `git tag v5.0.0 && git push --tags`

---

## Beta

Una beta es una versión para que la prueben otras personas. Se publica con la etiqueta `beta` de npm. Eso **no impide** que la primera publicación la reciba también quien instala `fragua` sin más (ver «Qué pasa con `latest`»). El paquete anterior, `forja-mvp`, es otro nombre y no cambia.

La `5.0.0-beta.1` se publicó en npm el 2026-12-07; el flujo `publicar.yml` no se ha ejecutado. Publicar y cambiar la versión del paquete son decisiones del dueño. Los criterios de la tabla se escribieron antes de que el dueño decidiera, el 2026-12-04, salir como beta pública experimental sin medir con un modelo real: B3 y B4 quedan como brecha declarada, no como cumplidos.

**Decisión pendiente de la persona titular: B2 y B5.** Hoy no están cumplidos y la persona titular no ha declarado por escrito que sean brecha, a diferencia de B3 y B4 (no consta esa decisión). Este documento no la toma por ella: mientras no se cumplan o no se declaren brecha con fecha y firma, la regla de abajo («los seis sobre el mismo commit») los cuenta como no cumplidos.

### Criterios de salida

Los seis tienen que cumplirse sobre **el mismo commit**, que es el que se publica. La columna «Hoy» es el estado del 2026-12-05 (salvo la fila B2, que suma además la pasada del 2026-12-06 sobre `c709142b`) y cada celda dice de qué commit es lo que cuenta; no se han vuelto a medir sobre el árbol que se publicará (la versión anterior de la columna describía el 2026-10-12, commit `82815b4`).

| # | Criterio | Cómo se mide | Hoy |
|---|---|---|---|
| B1 | **Integración continua en verde en Linux y Windows**: matriz `test` (Node 20 y 22), `test-windows`, `tipos`, `evidencia`, `aislamiento` y `pruebas-docker` | Las siete comprobaciones bloqueantes de `.github/workflows/ci.yml` (`Tests (Node 20)`, `Tests (Node 22)`, `Tests (Windows, Node 22)`, `Tipos (Node 22)`, `Criterios y evidencia (sin modelo)`, `Aislamiento con Docker real` y `Pruebas con Docker real`) en verde sobre ese commit. El flujo tiene ocho trabajos: seis bloquean (la matriz `test` da dos comprobaciones) y dos no (el job `cuarentena` no cuenta: es no bloqueante por diseño, ADR-23; tampoco `test-macos`, que no bloquea y no se ha ejecutado nunca). **Se miran en la rama `pruebas/beta-1` de la copia pública** (pasos 1 y 2 de la «Secuencia del dueño»), no en la rama de integración: el flujo solo se lanza en `main`, `master`, `develop`, `desarrollo` y `pruebas/**`, y la rama de integración lleva archivos que la copia no lleva. `aislamiento` ejecuta `tests/sandbox-real.test.js`; `pruebas-docker` ejecuta, con `FORGE_TEST_DOCKER=1` y un archivo cada vez, todos los de `tests/` que mencionan esa variable (23 el 2026-12-05, descubiertos por `grep`), con 60 minutos como máximo. Hay que anotar cuántas pruebas omitió | ⚠️ **Sin comprobar sobre la beta.** La integración continua pasó entera (Linux con Node 20 y 22, Windows y Docker real) sobre `9689619` el 2026-11-28, antes de la beta, y quedó en rojo sobre el commit publicado siguiente (`docs/guia-desde-cero/`, capítulos 1 y 5). Sobre los commits de la beta no se ha comprobado |
| B2 | **Suite con 0 fallos en tres pasadas seguidas** | `npm test` tres veces seguidas, sin tocar nada entre ellas, en el mismo equipo: `fail 0` en las tres. Lo mismo con `FORGE_TEST_DOCKER=1` en un equipo con Docker. Se anotan equipo, versión de Node, fecha y los totales de cada pasada. Una pasada con un fallo reinicia la cuenta | ⚠️ **No cumplido sobre la beta; brecha pendiente de decisión de la persona titular.** Sobre `c709142b` (2026-12-06) consta **una** pasada completa (`node scripts/pruebas.mjs todo`, 54 minutos): **una sola** (no tres), **solo en Windows 11** y **sin Docker real** (8249 pruebas, 8199 pasan, 0 fallan, 44 saltadas, 6 por hacer); `c709142b` es un commit de la rama de trabajo, no el que se publica (la copia pública lleva otro commit; ver paso 1 de la «Secuencia del dueño»), y sus cifras no valen para el `.tgz`. Sobre `f6e56c4` (2026-12-05) consta **una** pasada completa en Windows 11 sin Docker real (7598 pruebas, 7552 pasan, 0 fallan, 40 saltadas, 6 por hacer) y **una** en un contenedor Linux sin Docker dentro (7594, 7559, 0, 29, 6). Con Docker real en Windows, archivo por archivo sobre `4b8d66c`: 625 pruebas, 622 pasan, 0 fallan, 3 saltadas. No hay tres pasadas seguidas sobre un mismo commit de la beta, y después de `f6e56c4` entraron correcciones (las de `c709142b` las cubre solo esa única pasada). Las tres pasadas sin Docker del 2026-11-10 (`5d20916`) son de una versión muy anterior |
| B3 | **Conjunto de tareas reales con su tasa de éxito** | Una lista fija de tareas guardada en el repositorio (propuesta: al menos 20; los tres lenguajes cubiertos; al menos la mitad sobre código que ya existe y alguna de varios archivos). Cada una se ejecuta una vez con los niveles de modelo por defecto y un tope de gasto fijo. Se anota por tarea: resultado, iteraciones, gasto y motivo de la pausa si la hubo. Tasa de éxito = tareas que terminan en `exito` sin ninguna decisión humana, entre el total. **El umbral lo fija el dueño antes de ejecutar** (propuesta: 80 %), y se publica la tasa obtenida sea cual sea | ❌ **No cumplido (brecha declarada).** Hay un conjunto de 31 tareas en `evals/tareas/`, con su arnés; no se ha contrastado que cumpla lo que pide este criterio y no se ha medido con ningún modelo real (`evals/LEEME.md`) |
| B4 | **Gasto calculado dentro del 5 % del facturado** | Con una clave usada solo para esto: suma del gasto de `.sdd/motor/<sesión>/gasto.jsonl` de las sesiones de B3, frente a lo que muestra la consola del proveedor para esa clave y ese periodo. Diferencia = \|calculado − facturado\| ÷ facturado ≤ 0,05 | ❌ **No cumplido (brecha declarada).** Sin medir |
| B5 | **Revisión independiente de las últimas correcciones sin hallazgos altos ni bloqueantes** | Un revisor que no haya escrito esas correcciones revisa las que son posteriores a la revisión anterior. La tercera (2026-10-11) cubrió `90596cb`, `fa0f342`, `230317f`, `de73eb7` y `95102cb`; la cuarta tiene que cubrir `1aaf169`, `f70e641` y `27ea407`, más lo confirmado después. El informe se guarda junto a los anteriores, con veredicto y la tabla de riesgos | ⚠️ **No cumplido sobre la beta; brecha pendiente de decisión de la persona titular.** La cuarta revisión (2026-10-12, sobre lo confirmado hasta `82815b4`) aprobó con observaciones, sin hallazgos altos nuevos; N-02 seguía abierto como alto conocido (hoy mitigado: `docs/PROBLEMAS-CONOCIDOS.md`, P-10). Lo posterior, beta incluida, solo tiene autoevaluaciones y revisiones por agentes (Claude); **ninguna revisión humana** |
| B6 | **0 errores de tipos** | `npm run typecheck` termina con código 0, y el job `tipos` de CI en verde | ⚠️ Local: `npm run typecheck` terminó con 0 sobre `f6e56c4` (2026-12-05). CI: el job `tipos` no se ha comprobado sobre la beta. El modo estricto no está en cero: la línea base admitía 891 errores ese día (`tipos-estrictos.base.json`, commit `52fa5232` del 2026-12-06) y 800 el 2026-12-30 (`521b5631`) |

Además, antes de anunciarla: `docs/PROBLEMAS-CONOCIDOS.md`, `docs/MIGRACION-5.0.md` y `docs/COBERTURA.md` revisados contra ese commit, con su fecha puesta al día (hoy: `PROBLEMAS-CONOCIDOS.md` revisado el 2026-12-05 contra el árbol que parte de `c99422e`; `MIGRACION-5.0.md` actualizó ese día su cabecera y sus órdenes, y sus comprobaciones son en su mayoría de octubre; `COBERTURA.md` sigue siendo del 2026-10-10 sobre `9180814`).

**Las integraciones externas no son un criterio de la beta.** Están apagadas por defecto, en construcción y sin ejecutar contra una plataforma real (`docs/integraciones-externas.md`). Si se anuncian, que sea como experimentales; no deben bloquear ni justificar la beta.

### Registro de pasadas (criterio B2)

| Fecha | Commit | Equipo | Orden | Pruebas | Pasan | Fallan | Omitidas |
|---|---|---|---|---|---|---|---|
| 2026-10-10 | `9180814` | Windows 11, Node 24.20.0, sin Docker | `node --test tests/*.test.js` | 2004 | 1996 | 0 | 8 |
| 2026-10-10 | `9180814` más el script `test:cobertura` | el mismo | `npm run test:cobertura` | 2004 | 1996 | 0 | 8 |
| 2026-10-10 | `9180814` más cambios de documentación | el mismo | `npm test` | 2055 | 2045 | 0 | 10 |
| 2026-10-10 | el árbol del commit que añade esta sección | el mismo | `npm test`, 1.ª de tres seguidas (228 s) | 2055 | 2045 | 0 | 10 |
| 2026-10-10 | el mismo | el mismo | `npm test`, 2.ª (222 s) | 2055 | 2045 | 0 | 10 |
| 2026-10-10 | el mismo | el mismo | `npm test`, 3.ª (192 s) | 2055 | 2045 | 0 | 10 |
| 2026-10-10 | el mismo | el mismo | `node --test tests/*.test.js` (223 s) | 2004 | 1996 | 0 | 8 |
| 2026-10-11 | `27ea407` | equipo, versión de Node y uso de Docker sin anotar (cifras tomadas de `docs/archivo/planes/PLAN-CIERRE-BRECHAS.md`) | `npm test` | 2214 | 2202 | 0 | 12 |
| 2026-10-24 | `f195354` (fusión de puertas en el ciclo) | Windows 11, Node 24.20.0, sin Docker | `npm test` | 3820 | 3786 | 3 | 31 |
| 2026-10-24 | `1d728f5` (fusión de perfiles de agente) | el mismo | `npm test` | 3862 | 3831 | 0 | 31 |
| 2026-10-24 | `be747d6` (contrato, `fragua esquema`, doctor MCP) | el mismo, sin otras suites en marcha (1277 s) | `npm test` | 3909 | 3877 | 1 | 31 |
| 2026-11-10 | árbol de `5d20916` | Windows 11, Node 24.20.0, sin Docker real (Docker Desktop abierto) | `npm test`, 1.ª de tres seguidas | 4187 | 4156 | 0 | 31 |
| 2026-11-10 | el mismo | el mismo | `npm test`, 2.ª | 4187 | 4156 | 0 | 31 |
| 2026-11-10 | el mismo | el mismo | `npm test`, 3.ª | 4187 | 4156 | 0 | 31 |
| 2026-11-10 | `30f96c6` | Windows 11, Node 24.20.0, Docker Desktop 29.7.2 | `FORGE_TEST_DOCKER=1 node --test --test-concurrency=1 <17 archivos>` (46 min) | 597 | 594 | 0 | 3 |
| 2026-12-03 | `ed1a3ba` | Windows 11, Node 24, Docker real | `npm test` con `FORGE_TEST_DOCKER=1` (1 prueba se cortó porque el equipo se suspendió; su archivo, repetido solo, pasa) | 6826 | 6786 | 1 | 33 |
| 2026-12-05 | `4b8d66c` | Windows 11, Docker Desktop (motor 29.7.2) | `FORGE_TEST_DOCKER=1`, 21 archivos que usan el motor, uno cada vez | 625 | 622 | 0 | 3 |
| 2026-12-05 | `f6e56c4` | Windows 11, sin Docker real | `npm test` | 7598 | 7552 | 0 | 40 |
| 2026-12-05 | `f6e56c4` | contenedor `node:22` en Docker Desktop, usuario sin privilegios, sin Docker dentro | `npm run probar:linux` | 7594 | 7559 | 0 | 29 |
| 2026-12-06 | `c709142b` | Windows 11, Node 24.20, sin Docker real; una sola pasada de 54 minutos, no tres | `node scripts/pruebas.mjs todo` | 8249 | 8199 | 0 | 44 |
| 2026-12-06 | `9a20e846` | el mismo; segunda pasada sobre otro commit de la rama (37 minutos), no consecutiva con la anterior sobre el mismo commit | `node scripts/pruebas.mjs todo` | 8250 | 8200 | 0 | 44 |
| 2026-12-07 | `6117700a` | el mismo; tercera pasada sobre otro commit de la rama (73 minutos), la primera con la documentación reescrita; no consecutiva con las anteriores sobre el mismo commit | `node scripts/pruebas.mjs todo` | 8250 | 8200 | 0 | 44 |

Las tres filas del 2026-10-24 (`f195354`, `1d728f5`, `be747d6`) se lanzaron una tras otra con una sola orden. Durante la primera se editó el texto de tres documentos (`docs/PROBLEMAS-CONOCIDOS.md`, `docs/MIGRACION-5.0.md` y `VERSIONING.md`), cuyo contenido no lee ninguna prueba; durante la segunda y la tercera no cambió nada. El equipo ejecutaba otros trabajos a la vez. Aquello cubría B2 solo sin Docker y solo en Windows, para el árbol de entonces. Las filas de diciembre sobre la beta incluyen además 6 pruebas por hacer en las dos suites completas de `f6e56c4`, en la de `c709142b` y en la de `ed1a3ba`, y ninguna forma tres pasadas seguidas. La fila de `c709142b` es una sola pasada, solo en Windows y sin Docker real; no se midió en Linux ni en macOS.

### Qué pasa con `latest`

Lo que sigue se escribió antes de la publicación del 2026-12-07 y aquí no se ha vuelto a comprobar: el estado de las etiquetas se consulta con `npm view fragua dist-tags`.

- **La primera publicación marcará también `latest`**, aunque se publique con `--tag beta`: quien haga `npm install fragua` recibirá la beta experimental. Hay que contar con ello.
- En qué se apoya: la documentación del registro de npm dice «Every package will have a `latest` tag defined» (https://github.com/npm/registry/blob/main/docs/responses/package-metadata.md) y en la primera publicación solo hay una versión. La documentación del cliente dice que publicar pone `latest` «unless the `--tag` option is used» (https://docs.npmjs.com/cli/v11/commands/npm-dist-tag) y **no describe el caso de la primera publicación**. Ambas consultadas el 2026-12-04. El cliente 11.19.0 solo envía la etiqueta pedida: lo de `latest` lo haría el registro. Es una deducción de esas fuentes, **no comprobada publicando**; se confirma en el paso 5.
- En las publicaciones siguientes con la etiqueta `beta`, `latest` no se mueve: se queda en la primera hasta que se publique con `latest`.

### Decisiones tomadas por un asistente (a confirmar por la persona titular)

Un asistente cerró estos actos que no eran suyos (lista y motivo en `docs/ESTADO-ACTUAL.md`, «Decisiones tomadas por un asistente y pendientes de la persona titular»). Cada una queda como provisional hasta que la persona titular anote «confirmada», «revocada» o «aceptada como provisional», con fecha.

- [ ] X-01 (tercero): comprobar la licencia y el grado de copia de `craft/` con una herramienta de similitud — confirmada / revocada / aceptada como provisional, fecha:
- [ ] T-04: corte del candidato (`c709142b` fue propuesto por un asistente; lo que se publica es el commit de la copia pública) — confirmada / revocada / aceptada como provisional, fecha:
- [ ] T-07: vocabulario «preliminar» del contrato — confirmada / revocada / aceptada como provisional, fecha:
- [ ] T-09: mantener `craft/` con `NOTICE` en el paquete — confirmada / revocada / aceptada como provisional, fecha:
- [ ] T-10: fórmula de licencia entrante de las contribuciones — confirmada / revocada / aceptada como provisional, fecha:
- [ ] T-11: cláusula «revisa los cambios y decide qué entra» del README — confirmada / revocada / aceptada como provisional, fecha:
- [ ] T-17: permisos quitados de `.claude/settings.json` — confirmada / revocada / aceptada como provisional, fecha:
- [ ] T-18: frase de finalidad, portada, guía desde cero, sitio y `estado.json` — confirmada / revocada / aceptada como provisional, fecha:

### Secuencia del dueño

Se escribió para la primera publicación: la `5.0.0-beta.1` ya está en npm desde el 2026-12-07, así que los pasos 5 y 7 no se repiten. Para la beta.4 valen los pasos 1 a 3 (con la rama `pruebas/beta-4`) y después «Publicar con procedencia». Este documento no deja constancia de qué otros pasos se dieron. Antes de empezar: el commit que se publica está confirmado y la versión (`5.0.0-beta.4`) coincide en `package.json`, `.claude-plugin/plugin.json` y `.claude-plugin/marketplace.json` (lo comprueba `scripts/version-verificable.mjs`), en la insignia del `README.md` y en `docs-site/`.

1. **Generar la copia y subirla a una rama pública.** Nunca se sube una rama local: llevan informes internos.

   ```bash
   git fetch origin
   npm run probar:copia -- --padre origin/main            # la suite completa DENTRO de la copia; si falla, no se sigue
   node scripts/copia-publica.mjs --padre origin/main     # imprime el commit; no envía nada
   git push origin <commit>:refs/heads/pruebas/beta-1
   ```

   La suite de la rama de trabajo no prueba lo que se publica: la copia no lleva todos los archivos.

   El nombre `pruebas/...` hace que la integración continua se ejecute sin abrir una solicitud de cambio.
2. **Revisar la integración continua de esa rama.** En verde: `Tests (Node 20)`, `Tests (Node 22)`, `Tests (Windows, Node 22)`, `Tipos (Node 22)`, `Criterios y evidencia (sin modelo)`, `Aislamiento con Docker real` y `Pruebas con Docker real`. La cuarentena no bloquea. Si algo falla, se corrige en local y se repite el paso 1.
3. **Avanzar `main` a ese mismo commit.** `git push origin <commit>:refs/heads/main` (avanza sin reescribir: su padre es el `main` anterior). El historial público conserva lo que `main` ya tenía.

   - [ ] Con `main` ya avanzado, abre los enlaces a `main/docs/archivo/` (`docs/0-INDICE.md`) y comprueba que resuelven: `docs/archivo/` va a la copia pública pero no al paquete, así que esos enlaces solo funcionan una vez subida la copia. Dependen además de que no cambie el nombre del repositorio ni el de la cuenta; si cambian, hay que editarlos.
4. **Activar avisos privados, code scanning y Discussions.** En la configuración del repositorio: aviso privado de vulnerabilidades, grafo de dependencias, Dependabot y Discussions. El análisis de código lo pone `.github/workflows/codeql.yml`: no actives además la configuración por defecto de code scanning. Comprueba que ese flujo termina.
5. **Publicar en npm desde tu equipo.** La primera vez no puede ser con publicación de confianza (se configura sobre un paquete que ya existe) y **no lleva procedencia**. En una carpeta aparte, con el commit de `main` limpio:

   ```bash
   npm view fragua                        # antes de la primera publicación respondía 404
   npm ci --ignore-scripts
   npm audit
   node scripts/generar-skills.mjs --verificar && node scripts/generar-anfitriones.mjs --verificar   # lo generado está al día
   npm pack                               # crea fragua-5.0.0-beta.1.tgz en esta carpeta
   tar -tf fragua-5.0.0-beta.1.tgz        # mirar la lista de archivos de ESE archivo
   npm publish --tag beta --access public ./fragua-5.0.0-beta.1.tgz   # el mismo archivo que miraste; pide tu segundo factor
   npm view fragua dist-tags              # beta: 5.0.0-beta.1; se espera que latest apunte a la misma
   ```

   **Se publica el mismo archivo `.tgz` que se inspeccionó, sin volver a empaquetar.** `npm publish` sin nombrar el archivo empaqueta otra vez y ejecuta antes `prepublishOnly`, que regenera las skills y las variantes y vuelve a correr la suite (`package.json`): lo publicado podría no ser lo que se miró. Al publicar el archivo se espera que npm no ejecute `prepublishOnly` (**no verificado publicando**); por eso la suite tiene que haber pasado antes sobre ese commit (pasos 1 y 2) y las dos órdenes `--verificar` de arriba tienen que terminar con 0. Anota la suma del archivo (`sha256sum fragua-5.0.0-beta.1.tgz`) antes de publicar.

   Después, en una carpeta vacía: `npx -p fragua@beta fragua --version`, `npx -p fragua@beta fragua init` y `npx -p fragua@beta fragua doctor`. Con el paquete instalado, repite la comprobación de los enlaces a `main/docs/archivo/` de la casilla del paso 3, abriéndolos desde los documentos que trae el paquete. No intentes quitar `latest`.
6. **Configurar la publicación de confianza.** En GitHub, el entorno `npm-publish` con revisor obligatorio y limitado a etiquetas `v*`. En npmjs.com, en el paquete: publicador de confianza GitHub Actions, este repositorio, archivo `publicar.yml`, entorno `npm-publish`, **permitiendo `npm publish`** (las configuraciones nuevas solo permiten `npm stage publish` salvo que se marque). La documentación dice además que una configuración nueva caduca si no completa una publicación en 2 días (https://docs.npmjs.com/trusted-publishers, consultada el 2026-12-04): créala cuando vayas a publicar la versión siguiente, o repítela entonces. Tras la primera publicación correcta por el flujo, prohíbe los tokens en la configuración del paquete.
7. **Poner la etiqueta y release.** `git tag -a v5.0.0-beta.1 <commit> -m "Fragua 5.0.0-beta.1"` y `git push origin v5.0.0-beta.1`. Crea el release marcado como preliminar; puedes adjuntar la lista de componentes (`npm sbom --sbom-format cyclonedx --omit=dev > sbom.cdx.json`). **No lances `publicar.yml` sobre esta etiqueta**: esa versión ya está publicada.
8. **Anunciar**, diciendo que es experimental. Hay borradores en `docs/anuncio/` (`anuncio-es.md` y `anuncio-en.md`): enlazan a `docs/PLAN-DE-MEJORAS.md`, a `docs/PROBLEMAS-CONOCIDOS.md` y al formulario de opinión (`.github/ISSUE_TEMPLATE/review_beta.md`; los fallos, con `fallo.md`). Antes de publicarlos, comprueba que lo que dicen sobre npm sigue siendo cierto.

### Publicar con procedencia (a partir de la segunda publicación)

Escrito y **sin ejecutar nunca** (spec `2026-12-04-publicacion-con-procedencia`; ADR-68, en propuesta). `.github/workflows/publicar.yml` solo se lanza a mano.

1. Sube la versión en los manifiestos, lleva la copia a `main` como en los pasos 1 a 3 y crea la etiqueta `v<versión>` sobre ese commit.
2. Actions → «Publicar en npm» → Run workflow, **eligiendo la etiqueta `v<versión>` como referencia** y la etiqueta de npm (`beta` si la versión es preliminar, `latest` si es estable).
3. El trabajo `comprobar` exige etiqueta igual a la versión, árbol limpio, `npm audit`, tipos, estilo, archivos generados y la suite completa sin Docker; deja el paquete, `SUMAS.sha256`, `manifiesto.json` y `sbom.cdx.json` como artefacto. El trabajo `publicar` espera tu aprobación del entorno `npm-publish`, verifica las sumas y ejecuta `npm publish` con `--provenance` y `--tag beta` (o `latest`), con identidad federada (`id-token: write`) y sin ningún token guardado.
4. Después: `npm view fragua dist-tags` y, en una carpeta vacía tras instalar el paquete, `npm audit signatures`.

La publicación de confianza exige npm 11.5.1 o posterior, Node 22.14.0 o posterior, un ejecutor alojado por GitHub, un repositorio público y que `repository.url` de `package.json` coincida con él (https://docs.npmjs.com/trusted-publishers, consultada el 2026-12-04). `publishConfig` no fija `provenance` a propósito: fuera de una integración continua admitida, npm falla al pedirla.

**Firma de la etiqueta.** El paso 7 de la secuencia crea la etiqueta con `-a` (anotada, sin firma). Para que quien clone pueda comprobar que la puso el dueño, se firma: `git tag -s v5.0.0-beta.4 -m "Fragua 5.0.0-beta.4"` y se comprueba con `git tag -v v5.0.0-beta.4`. Necesita una clave de firma del dueño (GPG o SSH) registrada en GitHub, que hoy no consta que exista. Con la procedencia de npm y la etiqueta firmada el proyecto se acercaría a lo que la insignia OpenSSF Best Practices espera de los lanzamientos (no se contrastó criterio por criterio en esta redacción); ninguna de las dos cosas está hecha.

### Preparar la copia pública

Los informes y análisis internos (`docs/informes/` y `docs/analisis/` enteras) no van al repositorio público: están listados en `docs/no-publicables.txt`. Los que `main` ya tenía salen en la copia siguiente, pero el historial publicado los conserva. La copia se genera así, a continuación de la entrega anterior:

```bash
node scripts/copia-publica.mjs --padre <commit de la entrega anterior>
```

Imprime un commit nuevo sin lo listado y marcado como copia (`docs/COPIA-PUBLICA.txt`). No mueve ramas ni envía nada: enviarlo es una decisión del dueño. Sale con 1 si un documento publicable enlaza algo de la lista. Solo entra lo confirmado.

### Textos que cambian en el commit que se publica

En la beta.4 se hizo el 2026-12-31. En la siguiente, antes de poner la etiqueta, y no después (el paquete lleva dentro el README y el CHANGELOG):

- [x] `CHANGELOG.md`: «preparada, sin publicar» del título de la 5.0.0-beta.4 → la fecha; quitar «No está en npm» del aviso de debajo.
- [x] `tests/beta4-cierre.test.js` y los documentos que dicen que la beta.4 está preparada: ponerlos al día.
- [x] `README.md` y `README.en.md`, fila «Paquete en npm» de la tabla de estado: qué versiones están publicadas y cuándo.
- [x] `docs/ESTADO-ACTUAL.md`: título, «Fecha», segundo párrafo y las cifras de la suite sobre el commit que se publica.
- [x] Buscar lo que quede: `git grep -n "sin publicar\|not published\|preparada" -- README.md README.en.md CHANGELOG.md docs/ESTADO-ACTUAL.md docs/INSTALAR.md SECURITY.md`.

### El instalador de doble clic, después de publicar

`instalador/version.json` fija la versión de npm que se instala, así que solo puede apuntar a una ya publicada. Tras publicar:

- [ ] Copiar de `npm view fragua@<versión> version dist.integrity` los dos valores a `instalador/version.json`, y la versión a `instalador/LEEME.txt` y a `docs/INSTALAR.md`.
- [ ] Probarlo en un Windows limpio.

Para repartir una versión sin publicar: copia la carpeta `instalador/`, añade el `.tgz` de `npm pack` y un archivo `<nombre>.tgz.sha256` con su huella (`Get-FileHash`), y comprímela.

### Preparar y comprobar un paquete sin publicarlo

Lo que se puede hacer hoy, sin publicar ni crear flujos (spec `2026-12-04-higiene-ejecutable`; ADR-60, en propuesta). Deja en una carpeta fuera del repositorio el paquete, `SUMAS.sha256` y `manifiesto.json` (versión, confirmación de origen y si había cambios sin confirmar):

```bash
node scripts/version-verificable.mjs preparar --salida ../version
ssh-keygen -Y sign -f <tu-clave> -n file ../version/SUMAS.sha256        # la firma es tuya
node scripts/version-verificable.mjs comprobar ../version --firmantes <firmantes-autorizados> --identidad <tu-correo> --exigir-firma
```

El archivo de firmantes autorizados tiene una línea por persona: correo y clave pública. El guion no crea ni guarda claves, y hoy no consta que el proyecto tenga una clave de publicación. Esta firma prueba quién firmó las sumas, no dónde se construyó el paquete: eso lo daría la procedencia de npm de la sección anterior.

### Marcha atrás por canal (borrador, pendiente de revisión de la persona titular)

> **Borrador.** Lo escribió un agente sin consultar la política vigente de npm ni la de GitHub y sin ejecutar nada: **no verificado**. No lo uses como procedimiento hasta que la persona titular lo revise y quite esta marca.

- **npm.** Se puede: marcar la versión como retirada (`npm deprecate fragua@<versión> "motivo"`) y mover o quitar etiquetas (`npm dist-tag`). No cuentes con borrar: `npm unpublish` solo se admite con condiciones y en un plazo limitado (no verificado cuál es hoy), y un número de versión publicado no se puede volver a usar (no verificado). Quien ya instaló la versión la conserva. La salida real es publicar una versión corregida.
- **GitHub.** Se puede: deshacer un cambio de `main` con un commit nuevo que lo revierta, borrar la rama `pruebas/beta-1`, y borrar o marcar como retirados un release y su etiqueta. No se puede: hacer que se olvide lo ya publicado; el historial enviado, los clones y las bifurcaciones lo conservan. Reescribir `main` no entra en esta lista.
- **Anuncio.** Lo anunciado no se retira: se corrige con otro mensaje que enlace a `docs/PROBLEMAS-CONOCIDOS.md`.

### Después de la beta

- **Otra beta:** la siguiente es la `5.0.0-beta.4`, con «Publicar con procedencia». La etiqueta `beta` pasa a la nueva; publicar con `beta` no mueve `latest`.
- **Retirar una beta defectuosa:** `npm deprecate fragua@5.0.0-beta.1 "motivo"` y, si hace falta, `npm dist-tag rm fragua beta`. Si `latest` apunta a ella, muévela a una versión corregida con `npm dist-tag add fragua@<versión> latest`. No cuentes con `npm unpublish`.
- **Pasar a estable:** la sección «Pre-publish» de arriba entera, versión `5.0.0` y publicación con la etiqueta `latest` (a mano, `npm publish --tag latest --access public`).
