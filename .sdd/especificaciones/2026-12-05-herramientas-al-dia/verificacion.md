# Verificación: las herramientas de código al día, con fuente y fecha

> Autoevaluación de Claude, 2026-12-05. Sin revisión independiente. La spec sigue en borrador.

**Ninguna herramienta de código se ejecutó.** opencode, Cursor, Devin, Kiro, Goose y Zed no están en el PATH del equipo usado y no se instalaron; hay un lanzador de GitHub Copilot dentro de VS Code que no se ejecutó. Todo lo que sigue prueba lo que Fragua escribe y cómo se comporta lo generado contra un doble o contra la propia orden `fragua`, no cómo lo trata la herramienta.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba contra un doble | `tests/plugin-opencode.test.js`: el archivo generado se importa en Node con `tests/ayudas/opencode-doble.js`, que reproduce los dos cargadores a partir del código publicado (v2.4.5 y v1.19.6). El guardián que decide es la copia autónoma de verdad |
| CA-001-02 | Con prueba | Guardián ausente, `node` ausente o plantado en el proyecto, salida distinta de 0, tiempo agotado y argumentos en formas que no se pueden evaluar |
| CA-001-03 | Con prueba | Nombres y argumentos de las dos versiones, carpeta de trabajo de la acción, cabeceras de parche sangradas y filtro de búsqueda |
| CA-001-04 | Con prueba | La fusión sustituye la forma anterior; `fragua init`, `doctor` y `update` reales sobre un proyecto temporal |
| CA-001-05 | Solo documentado | La nota de la plantilla, `docs/USO-EN-OTRAS-HERRAMIENTAS.md` y `docs/COMPATIBILIDAD.md`. No hay forma de probarlo sin la herramienta |
| CA-002-01 | Con prueba | `tests/perfiles-al-dia.test.js` y `tests/mcp-anfitrion.test.js`: forma de opencode, Copilot, Cursor y Devin; se conserva lo que había, repetir no cambia nada y no se escribe el secreto. Que cada herramienta cargue el archivo: sin probar |
| CA-002-02 | Con prueba | Zed y Goose: fragmento impreso y ningún archivo (`tests/perfiles-al-dia.test.js`, `tests/instalador-invertido.test.js`) |
| CA-002-03 | Con prueba | `tests/perfiles-al-dia.test.js` «los archivos de servidores nuevos son rutas protegidas del guardián» |
| CA-003-01 | Con prueba de que está escrito | La prueba exige fecha y dirección oficial por herramienta. Que la página dijera eso lo sostiene la lectura del 2026-12-05, que ninguna prueba repite |
| CA-003-02 | Con prueba, en los datos corregidos | Prefijo de Devin, evento de opencode, dirección de Cursor, instrucciones de Zed, bloqueo de Kiro y servidores MCP; lo no confirmado sigue en `sinConfirmar` |
| CA-004-01 | Con prueba | Reglas sobre los perfiles y orden real para Claude Code y Copilot. Solo se avisa de carpetas que Fragua instala: una carpeta que la persona tenga por su cuenta no se mira, y `--global` no avisa |
| CA-004-02 | Con prueba | Reglas y orden real con un `.rules` previo |

## Cambios de comportamiento que conviene que el dueño mire

- `.cursor/mcp.json` figuraba entre los archivos que el agente podía editar, cuando ningún perfil lo describía. Ahora Fragua lo escribe y queda protegido, junto con los dos archivos de Devin (ADR-70, en propuesta). La decisión del 2026-11-29 nombraba `CLAUDE.md` y `.mcp.json`, que no cambian.
- `opencode.json` sigue editable aunque desde él se desactiva la extensión del guardián. Pendiente de decisión.
- Dos pruebas anteriores cambiaron de ejemplo porque Cursor dejó de servirlo: la del fragmento sin archivo usa Zed, y la de `--global` sin carpeta usa la carpeta común, y además comprueba el motivo nuevo de Cursor.

## Pruebas ejecutadas

En Windows, con `--test-concurrency=1` y sin fallos en la última ejecución de cada archivo: `plugin-opencode`, `perfiles-al-dia`, `agentes-nativos`, `agents-md-anfitrion`, `agnosticismo-defectos-pequenos`, `anfitriones-claude`, `clasificacion-eventos-anfitriones`, `doctor-agnostico`, `doctor-banner-mcp`, `doctor-guardian-autonomo`, `doctor-instalacion`, `doctor-mcp-perfil`, `doctor-sin-contradicciones`, `documentacion-integrada`, `enrutador-perfiles`, `enrutador-variantes`, `fusionar-hooks`, `fusionar-settings`, los `guardian-*` que tocan lo cambiado, `hook-instalado`, `hooks-anfitrion`, `hooks-contract`, `hooks-posteriores`, `hooks-proyecto-commonjs`, `init-plantillas`, `instalacion-anfitrion`, `instalacion-con-hooks`, `instalacion-equivalencia`, `instalacion-integraciones`, `instalacion-proyecto-hostil`, `instalador-invertido`, `instalador-sin-claude`, `integraciones-doctor`, `integraciones-doctor-cli`, `integration`, `mcp-anfitrion`, `mcp-guardian`, `mcp-verificar`, `modos-init-doctor`, `operaciones-y-memoria-veraces`, `orden-fragua`, `ordenes-del-esencial`, `perfil-esencial-medido`, `performance`, `plugin-hooks`, `portadas`, `pruebas-por-anfitrion`, `puentes`, `restos-de-la-auditoria`, `restos-retirados`, `salidas-honestas`, `simulaciones`, `skills-apartados-compuestos`, `skills-conformes`, `skills-exportar-bundle`, `skills-instaladas-referencias`, `skills-solo-claude`, `solo-la-orden-fragua`, `un-solo-nombre`. En el grupo de `guardian-*` quedan los 6 `todo` que ya existían. La suite completa no se ejecutó aquí.

## Límites

- El doble de opencode se escribió leyendo su código: si la lectura está mal, la prueba pasa igual.
- Con opencode 1 anterior a la 1.18.29 la extensión no sirve y no hay guardián.
- Si opencode no puede cargar la extensión o su configuración la desactiva, la sesión continúa sin guardián.
- En GitHub Copilot las claves de los argumentos de las herramientas siguen sin confirmar.
- En Devin siguen sin confirmar las claves de entrada de las herramientas de archivo.
- Kiro y Goose documentan hooks; Fragua no tiene adaptador para ellos ni protege `.agents/plugins/`.
- Varias carpetas que alguna herramienta también lee no están protegidas ni se instalan (`.goose/skills`, `.windsurf/skills`, `.codex/skills`).
- Fragua no instala en la carpeta personal de las siete herramientas revisadas, aunque su documentación admita una.
- La documentación de Cursor se leyó en `docs.grok.com`, adonde redirige `cursor.com`.
- Linux y macOS: sin probar.
