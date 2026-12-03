# Verificación: skills y comandos que no dañan

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, bash de Git. Rama `tmp/arq-f2` (desde `tmp/arquitecto`, `2db82c1`).
> Pruebas en rojo antes del código: commit `acb51f7`.

## Hallazgos comprobados antes de corregir

H03, H05, H10, H11, H14, H15 (skills y comandos) y H16 se comprobaron leyendo el código y, salvo H03, ejecutando las pruebas en rojo. Los siete eran ciertos. Además aparecieron defectos que la auditoría no recoge y se corrigieron porque estaban en los mismos pasos:

- `commands/sdd.constitucion.md` invocaba `skills/github-connect/github-connect.sh`, ruta que no existe (el guion está en `scripts/`), con opciones que el guion no admitía; pedía pegar los tokens de GitHub y Vercel en el chat y añadía claves sueltas a `.sdd/sdd.config.yaml`.
- `skills/vercel-deploy/scripts/vercel-deploy.sh` hacía `git add -A` y commit tragando el error, daba por buenas las pruebas aunque fallaran (el código de salida era el de `tail`), escribía en `/tmp` y publicaba sin confirmación.
- `deploy.sh` fallaba en un sitio estático (exigía `npm test` y `npm run build` sin `package.json`) y salía antes de anotar una reversión.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 estado y configuración intactos | **Tiene prueba** (dobles) | `tests/skills-guiones-seguros.test.js`: los tres guiones ejecutados con `gh`, `vercel`, `git push`, `npm`, `curl` y `fragua` falsos en un PATH temporal; comparación byte a byte |
| CA-001-02 registro de despliegues de solo adición y reversión anotada | **Tiene prueba** (dobles) | misma suite; también el bloque de `references/pasos-del-flujo.md` |
| CA-001-03 privado por defecto; visibilidad desconocida sale con 2 | **Tiene prueba** (dobles) | misma suite |
| CA-001-04 sin confirmación no publica; huella caducada tampoco | **Tiene prueba** (dobles) | misma suite. En los guiones de Vercel la confirmación es la opción `--confirmar`, sin huella |
| CA-001-05 secretos fuera; versionados o en historial detienen; sin añadir todo | **Tiene prueba** (dobles) | misma suite. La revisión de contenido es una lista corta de formas y solo mira el árbol de trabajo y el último commit; el historial anterior solo se revisa por nombre de archivo |
| CA-001-06 cada fallo detiene; `origin` ajeno y repositorio con otra visibilidad | **Tiene prueba** (dobles) | misma suite |
| CA-001-07 códigos 0 a 4 | **Tiene prueba** (dobles) | misma suite |
| CA-001-08 textos sin escritura sobre `.sdd/`, sin `/tmp`, sin errores tragados, sin «público por defecto» | **Tiene prueba** | misma suite (búsqueda de texto). `sdd.constitucion` aún **añade** líneas a la configuración en su PASO 5 (el perfil); no la trunca |
| CA-002-01 el esencial no manda a órdenes ausentes sin decir cómo instalarlas | **Tiene prueba** (texto) | `tests/ordenes-del-esencial.test.js` sobre instalaciones reales para Claude Code, Codex y Gemini CLI. La nota de anfitrión se excluye de la detección. **No** mide que un modelo lo siga |
| CA-002-02 la puerta de entrada resuelve sitio sencillo, idea y ayuda | **Tiene prueba** (texto) | misma suite. Sin sesión real |
| CA-003-01 configuración sin proveedor por defecto y por niveles | **Tiene prueba** | `tests/skills-configuracion-neutral.test.js` |
| CA-003-02 `fragua run` sin proveedor sale con 12 | **Tiene prueba** | misma suite, tras `fragua init` en un directorio temporal |
| CA-003-03 sin proveedor de reserva anunciado | **Tiene prueba** (texto) | misma suite |
| CA-004-01 a 004-03 exportación | **Tiene prueba** | `tests/skills-exportar-bundle.test.js`: el bloque ejecutado desde la skill instalada para Codex y desde la variante del plugin |
| CA-005-01 ningún ajuste sin lector | **Tiene prueba** | `tests/plugin-manifest.test.js`. Se quitó `userConfig` entero. `claude plugin validate .` (2.1.334): «Validation passed with warnings», salida 0 |
| CA-006-01 y 006-02 nada roto en lo instalado | **Tiene prueba** | `tests/skills-instaladas-referencias.test.js` sobre `fragua init --integracion codex --perfil completo`. Cubre las formas de ruta que la prueba busca, no cualquier mención |
| CA-007-01 apartados que nombran varias herramientas | **Tiene prueba** | `tests/skills-apartados-compuestos.test.js` |
| CA-007-02 `compatibility` declara dependencias | **Tiene prueba** parcial | la regla general (usa la CLI, la nombra) y las dependencias listadas en la prueba; no hay forma de detectar una dependencia que nadie escribió en esa lista |

## Cambios de comportamiento

- **github-connect:** privado por defecto; la primera ejecución solo muestra la vista previa (código 3) y publica con `--confirmar <huella>`; ya no hace `git add -A`, no borra un `origin`, no renombra pisando ramas, no hace un segundo commit y anota la conexión en `.sdd/github.yaml` en vez de reemplazar `.sdd/sdd.config.yaml`. Requiere git 2.26 o posterior (`--pathspec-from-file`).
- **vercel-deploy:** exige `--confirmar`; ya no hace commits; el resultado se añade a `.sdd/despliegues.jsonl` en vez de reemplazar `.sdd/estado.json`; `vercel-deploy.sh` solo delega en `deploy.sh`. `sdd.canary` lee primero ese registro y, si no, `ultimo_despliegue` del estado.
- **sdd.exportar:** las piezas van bajo `fragua/` (antes `sdd-lite/`, que no existía); desaparecen `--solo-codigo` y `--zip`, que el bloque nunca implementó; ya no dice incluir el código del proyecto; se niega a borrar una carpeta con ese nombre que no sea un paquete anterior.
- **Configuración de ejemplo:** `llm.model` y los agentes pasan a `medio`, `alto` y `economico`; `motor.nivel_maximo: alto`. Los presets conservan `opus/sonnet/haiku` (vocabulario: decisión del dueño).
- **Plugin:** ya no pregunta `nivel_decision`, `perfil_default` ni `verbosidad`.
- **Archivos retirados** (D7): `skills/github-connect/references/` `IMPLEMENTATION-CHECKLIST.md`, `INDEX.md`, `INTEGRATION.md`, `QUICK-START.md`, `README.md`, `RESUMEN_IMPLEMENTACION.txt`, `STRUCTURE.txt`; `skills/vercel-deploy/references/` `00-START-HERE.txt`, `CHECKLIST.md`, `EXEC-SUMMARY.txt`, `FLOW.txt`, `INDEX.md`, `INTEGRATION.md`, `MANIFEST.md`, `README.md`, `skill.yaml`; `skills/vercel-deploy/assets/estado.json.example` (sustituido por `despliegues.jsonl.example`).

## Pruebas existentes cambiadas a propósito

- `tests/plugin-manifest.test.js`: de «hay opciones» a «toda opción tiene lector».
- `tests/consistencia-cifras.test.js`: compara el nivel del agente, no la palabra.
- `tests/doctor-agnostico.test.js`: sustituye sobre los niveles nuevos.
- `tests/adaptacion-garantias.test.js`: el mínimo de archivos comparados baja de 100 a 90 (documentos retirados).
- `tests/skills-estandar.test.js`: `sdd-constitucion` sale de la lista de skills de más de 500 líneas.
- `tests/fixtures/anfitriones/claude/agents/{product-designer,tester}.md`.
- `tests/lentos.txt`: entra `tests/skills-guiones-seguros.test.js` (unos 200 s en este equipo, donde arrancar cada proceso de bash cuesta cerca de un segundo).

## Resultado de las puertas

- `node --test` de `tests/skills-*`, `contenido-neutral`, `enrutador-*`, `adaptacion-garantias`, `instalacion-*`, `instalador-invertido`, `plugin-manifest`, `consistency`, `ordenes-citadas` y `ordenes-del-esencial`: 459 pruebas, 458 pasan; falla `ordenes-citadas` (`skills/compresion-tokens/SKILL.md:4`, preexistente, de otro encargo).
- 42 archivos más que citan comandos, skills, agentes o la configuración: 1380 pruebas, 1376 pasan, 3 saltadas y 1 falla: `tests/modelos-vigentes.test.js` CA-003-01 (exige los identificadores de modelo en `skills/effort-router/SKILL.md`; ya no estaban en `2db82c1`, están en `references/`). **Preexistente, sin tocar.**
- `npm run typecheck`, `generar-skills --verificar`, `generar-anfitriones --verificar`: en verde.
- `npm run emular`: **sale con 2** porque `scripts/emular-instalacion.mjs` no tiene eventos para `antigravity` (preexistente: ni el guion ni los hooks se tocan aquí). Con `--solo` las otras doce integraciones: 24 instalaciones, 0 fallos.
- No se ejecutó `npm test` completo.

## Lo no hecho o no verificado

- **Nada se probó contra GitHub ni Vercel reales.** Los dobles no prueban cómo se comportan `gh repo view --json visibility`, `vercel deploy` o `vercel rollback`.
- Los guiones se ejecutaron solo con el bash de Git en Windows. Linux y macOS (incluido su bash 3.2): sin probar.
- La confirmación **no es una aprobación humana registrada**: un modelo puede pasar `--confirmar`. De la spec `2026-11-27-github-connect-seguro` quedan sin hacer la cola de aprobación y el registro de auditoría (HU-004, salvo la vista previa y la huella locales) y la integración «apagada» (CA-005-02). Decisión del dueño (enmienda de ADR-22).
- `commands/sdd.desplegar.md` y `agents/operaciones.md` siguen pidiendo al modelo que anote `ultimo_despliegue` en `.sdd/estado.json` (flujo del modelo, no de un guion; relacionado con H07).
- La skill `modo-guiado` sigue nombrando órdenes fuera del esencial; lo declara en `compatibility` y la puerta de entrada pide aplicar la misma regla.
- La nota de anfitrión de Gemini CLI dice que `/sdd` «no cambia» aunque en el esencial no exista (`core/instalacion/adaptar-anfitrion.js`, ámbito de H09).
- `deploy-vercel` no se funde con `vercel-deploy` (H16, fuera de este encargo). La copia de documentos a `.sdd/docs/` y el texto de cierre de `init` (resto de H15) son de otro encargo.
- No se decidió nada sobre los comandos del perfil esencial (ADR-24).

## Frases de documentos que este cambio vuelve falsas o incompletas (para el arquitecto)

| Documento | Qué corregir |
|---|---|
| `docs/limitations.md:53` | ya no son tres skills de comandos con más de 500 líneas: quedan `sdd-planificar` y `sdd-compliance` |
| `docs/configuration.md:69` | la configuración de ejemplo dice `modelo: medio`, no `modelo: sonnet` |
| `docs/tools.md:41` | `github-connect`: muestra una vista previa y publica solo tras confirmar; privado por defecto |
| `docs/tools.md:55` | `vercel-deploy`: pide confirmación y anota en `.sdd/despliegues.jsonl` |
| `docs/INVENTARIO-AGENTES-Y-SKILLS.md:32,86,100,130` | tamaños y descripciones de las dos skills y de `sdd.exportar` |
| `docs/PLAN-AGNOSTICO.md:18,88` | `plugin.json` ya no tiene `userConfig` |

## Texto para CHANGELOG e INDICE

### (a) CHANGELOG

### Corregido (2026-12-02; spec `2026-12-02-skills-y-comandos-que-no-danan`, borrador; hallazgos H03, H05, H10, H11, H14, H15 y H16 de la auditoría del 2026-12-02)

- **Los guiones de publicación ya no pisan el proyecto.** `vercel-deploy` reemplazaba `.sdd/estado.json` y `github-connect` reemplazaba `.sdd/sdd.config.yaml`, creaba el repositorio público por defecto, hacía `git add -A` y tragaba errores. **Cambia el comportamiento:** ambos muestran primero qué publicarían (código 3) y solo publican con confirmación; el repositorio es privado salvo petición expresa; los archivos se añaden por nombre y los que parecen secretos quedan fuera o detienen; los despliegues se añaden a `.sdd/despliegues.jsonl` y la conexión se anota en `.sdd/github.yaml`. Probado con `gh`, `vercel` y `git push` falsos; **no contra los servicios reales**, y la confirmación no es una aprobación registrada.
- **La instalación por defecto ya no manda a órdenes que no trae sin decirlo:** cada comando del perfil esencial dice qué hacer y cómo instalarlas (`fragua update --perfil completo`), y la puerta de entrada resuelve el sitio sencillo, la idea nueva y la ayuda.
- **La configuración que recibe cada proyecto no propone proveedor** y asigna niveles (`alto`, `medio`, `economico`).
- **`sdd.exportar` crea lo que anuncia:** toma los archivos del paquete instalado, cuenta solo lo copiado y falla si falta algo. Desaparecen `--solo-codigo` y `--zip`, que no estaban implementados.
- **El manifiesto del plugin ya no pide ajustes que nada leía** (`userConfig`).
- **Skills:** retirados 16 documentos sueltos de las dos skills de publicación (resúmenes e índices con rutas locales y datos falsos); sin rutas ni órdenes que no existan en lo instalado; `compatibility` declara dependencias; un apartado que nombra varias herramientas solo lo reciben esas.

### (b) Fila de `.sdd/INDICE.md`

| 2026-12-02-skills-y-comandos-que-no-danan | Guiones de publicación que no pisan `.sdd/` y publican tras confirmar (privado por defecto), perfil esencial sin callejones, configuración sin proveedor, `sdd.exportar` veraz, plugin sin ajustes sin lector, referencias y apartados de skills (H03, H05, H10, H11, H14, H15, H16) | borrador (implementada; **sin aprobar**) | mediano | ✅ | — | — | ✅ | 2026-12-02 |

### (c) Frases para `docs/ANFITRIONES.md`

- «Cada comando del perfil esencial dice qué hacer cuando cita una orden que no está instalada. Comprobado por texto en instalaciones para Claude Code, Codex y Gemini CLI; no comprobado en una sesión de ninguna herramienta.»
- «Los apartados cuyo título nombra varias herramientas (`En Gemini CLI y Antigravity`) solo se instalan en esas herramientas y en las carpetas compartidas.»
- «Las skills `github-connect` y `vercel-deploy` publican solo tras una segunda ejecución con confirmación. Los guiones necesitan bash; probados con dobles en Windows (bash de Git), sin probar en Linux ni macOS ni contra los servicios reales.»
