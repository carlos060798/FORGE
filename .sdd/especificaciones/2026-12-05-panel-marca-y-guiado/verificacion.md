# Verificación: el panel enseña lo que el ciclo hizo y Fragua se llama Fragua donde se lee

> **Autoevaluación de Claude, sin revisión independiente.** La especificación está en borrador y sin aprobar.

## Qué se reprodujo antes de corregir

Con `tests/fixtures/ciclo-guionizado.mjs` y las pruebas en el equipo, un ciclo terminó con código 0 y el panel respondió `GET /tareas` con una lista vacía. El motor escribe en `.sdd/motor/<sesión>/`; ni él ni ningún comando escriben `.sdd/estado-tareas.json` con la situación de cada tarea ni `.sdd/verificacion.json`.

## Criterios y cómo se comprobaron

La prueba es `tests/panel-marca-y-guiado.test.js` salvo donde se dice otra cosa. Arranca la orden y el panel de verdad sobre proyectos temporales, con el proveedor de pruebas, sin Docker y sin ningún modelo. Se confirmó en rojo (16 de 17) antes de corregir; la que ya pasaba era la CA-001-04, porque entonces el panel no mostraba nada.

| Criterio | Cómo | Resultado |
|---|---|---|
| CA-001-01 y CA-001-02 | Ciclo que termina bien; ciclo que queda esperando una decisión; la misma tarea abandonada con `resume --decision abortar` | Pasan |
| CA-001-03 | La vista se ejecuta con un documento mínimo y se mira el marcado que escribe en los tres estados | Pasa. **No se ha visto el panel en un navegador** |
| CA-001-04 | El panel arrancado con la carpeta de estado de otra persona | Pasa |
| CA-002-01 | La página y las cadenas de `ui/src/` | Pasa. Es una comprobación del texto |
| CA-002-02 | Cadenas de `guardian/` y del adaptador de salida; `guardian evaluar` real; ejemplos de las guías. La salida de las portadas y de la guía corta la repite `tests/textos-beta-publica.test.js` | Pasan |
| CA-002-03 | Generación desde la plantilla y desde una constitución | Pasa |
| CA-002-04 | No se tocaron variables, rutas, nombres de comandos ni las órdenes antiguas que reconoce la actualización | Sin prueba nueva; las de migración existentes no se han vuelto a ejecutar salvo las citadas abajo |
| CA-003-01 y CA-003-02 | `init --guided` por tubería con las tres respuestas a si programa | Pasan |
| CA-004-01 | La portada dice la situación; en un proyecto recién instalado `step plan` respondió «Transición inválida: idea → plan» | Pasa. La frase sobre el proyecto recién instalado no tiene prueba propia |
| CA-004-02 | Cierre de `init` sin opciones y con `--integracion`; ayuda (`tests/instalador-sin-claude.test.js`); `tests/primeros-pasos-sin-tropiezos.test.js` | Pasan |
| CA-004-03 | Instalación esencial: toda orden que su `AGENTS.md` nombra está instalada, o su línea dice que viene con el perfil completo; `tests/agents-md-anfitrion.test.js` sigue viendo la orden traducida a cada herramienta | Pasa, para la plantilla sin constitución |
| CA-004-04 | Texto de los bloques; además, el bloque del guardián se pegó en Windows PowerShell 5.1 con un `fragua.cmd` de prueba y devolvió el mensaje y el código 2 | Pasa. **No se probó con la política de guiones restringida ni con el `fragua.cmd` que crea npm** |
| CA-004-05 y CA-004-06 | Texto de la guía y las plantillas; no se ha abierto ningún formulario en el alojamiento del repositorio | Pasan |

## Pruebas existentes que cambian

- `tests/primeros-pasos-sin-tropiezos.test.js` y `tests/instalador-sin-claude.test.js`: la primera tarea que se propone es `/sdd.especificar`. Es la enmienda declarada en la especificación.
- `tests/pre-tool-guard.test.js` y `tests/guardian-antigravity.test.js`: el nombre en los mensajes del guardián.
- `tests/textos-beta-publica.test.js` y `tests/agnosticismo-defectos-pequenos.test.js`: queda una sola plantilla de fallos.
- `tests/instalacion-panel.test.js` (CA-007-03): su copia con la forma del paquete lleva ahora `core/` entero, porque el panel lee la sesión del ciclo con el motor.

## Pruebas y comprobaciones ejecutadas

En Windows 11 con Node 24, un archivo cada vez (`--test-concurrency=1`), sin Docker y sin ningún modelo real. **No se ejecutó la suite completa ni la rápida.**

- `panel-marca-y-guiado`: 17 de 17.
- Sin fallos, en la última ejecución de cada una: `textos-beta-publica` (58), `puesta-al-dia-revision` (167), `guardian-autonomo` (78), `pre-tool-guard` (54), `hooks-anfitrion` (50), `consistencia-cifras` (42), `recorrido-usuario-nuevo` (34), `guardian-antigravity` (28), `agents-md` (23), `ui-panel-seguro` (22), `guardian-autonomo-instalacion` (20), `asistente-guiado` (16), `simulaciones` y `plugin-manifest` (15), `garantias-documentadas` (14), `agents-md-anfitrion` y `agnosticismo-defectos-pequenos` (13), `mcp-guardian`, `guardian-anfitriones-matriz`, `doctor-guardian-autonomo` y `plantillas-claves-con-lector` (12), `docs-al-dia`, `copia-publica` y `plugin-hooks` (10), `init-plantillas` (9), `primeros-pasos-sin-tropiezos`, `un-solo-nombre` y `publicacion-paquete` (7), `instalador-sin-claude` (6), `documentacion-integrada`, `docs-sin-afirmaciones-retiradas` y `ui-servidor-host` (5), `paquete-enlaces`, `guia-scrum-kanban`, `instalacion-equivalencia` e `instalacion-panel` (4).
- `typecheck` sin errores; `typecheck:estricto` sin empeorar (905); estilo sin hallazgos; `generar-skills` y `generar-anfitriones` con `--verificar`; `emular`: 26 instalaciones, 0 con fallo.

## Límites

- «Las pruebas pasaron» sale de lo que anotó el motor. Con el proveedor de pruebas (respuestas de relleno) el panel dice lo mismo: no distingue ese caso, que la terminal sí avisa.
- No tienen prueba la tarea aceptada por una persona sin cumplir, el punto de guardado dañado ni que las vistas vuelvan a preguntar cada cinco segundos.
- Sin sesión del ciclo el panel sigue leyendo `.sdd/estado-tareas.json` y `.sdd/verificacion.json`; nada del motor escribe el segundo.
- La marca de la primera línea del `AGENTS.md` generado cambia. La instalación no la usa para reconocer el archivo (compara el contenido): quien tenga uno anterior sin tocar recibirá una propuesta en `.sdd/AGENTS.propuesto.md`.
- El nombre anterior **sigue** en lo que queda fuera del encargo: documentos de `fragua export`, resúmenes que publican las integraciones, descripciones de las herramientas del servidor MCP, cabeceras de la memoria de agentes y del resumen de sesión, y la orden antigua que la actualización reconoce.
- Quien responde que programa «un poco» sigue teniendo marcada la forma de experto.
- Nadie que no programe ha probado la instalación guiada ni el panel.
