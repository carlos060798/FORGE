# Verificación: lo propio de cada herramienta de código es un dato

> Estado: verificación sin aprobar. La spec sigue en borrador; ningún agente la marca aprobada.
> Fecha: 2026-12-06. Equipo: Windows 11, Node 24, Git Bash, sin Docker (`FORGE_TEST_DOCKER=0`).
> Alcance: pasos 0 a 7 del inventario `reports/auditoria-2026-12-05/7-inventario-ligaduras-a-una-herramienta.md` (sección 9). Los pasos 8 y siguientes no se han hecho (ver el final).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 la instalación (proyecto y global, carpeta personal falsa, sin red) se compara con una referencia guardada antes de los cambios | **Tiene prueba** (5 escenarios: proyecto, global, configuración de la persona, registro anterior del guardián, instalación desde dentro de la herramienta). Árbol y bytes: en cualquier plataforma. **Texto de salida: solo hay referencia de win32**; en otra plataforma la prueba se salta diciendo por qué | `tests/instalacion-claude-identica.test.js`, `tests/fixtures/instalacion-claude/referencia.json`, `tests/helpers-referencia-instalacion.js` |
| CA-001-02 cubre la configuración previa de la persona, el registro anterior del guardián y la instalación desde dentro | **Tiene prueba** (los tres escenarios de arriba) | misma prueba |
| CA-001-03 la referencia se regenera solo con una orden explícita | **Tiene prueba** (`FRAGUA_ACTUALIZAR_REFERENCIA=1`; sin ella, la prueba falla ante cualquier diferencia). **No se regeneró en ningún paso**: la referencia es la del commit `8fa28079` para los archivos y los bytes | misma prueba |
| CA-002-01 una prueba cuenta las ligaduras en `cli/` y `core/` fuera de una lista blanca razonada | **Tiene prueba** (`settings.json`, `.claude`, comparación con la clave `claude`, `CLAUDE_`; solo líneas de código, no comentarios; se excluyen las claves de proveedor, `proveedorActivo` y `.gemini/settings.json`) | `tests/neutralidad-de-herramienta.test.js` |
| CA-002-02 tope por archivo que no sube; un archivo nuevo con ligadura falla y dice dónde | **Tiene prueba**. Los topes bajaron paso a paso (ver abajo) | misma prueba |
| CA-002-03 el número del guardián queda registrado | **Tiene prueba** (20 líneas en `guardian/`, tope solo de registro) | misma prueba |
| CA-002-04 prueba hermana: las rutas del instalador y del diagnóstico salen del perfil | **Tiene prueba y se activa sola** al llegar a 0 (ver «Carraca» abajo para el número final). Una línea que contenía `PERFILES.claude` coincidía con la ruta `.claude`; se afinó la prueba (no cuenta lo precedido por un identificador) y esa línea usa ahora la herramienta por defecto | misma prueba |
| CA-003-01 el perfil admite, opcionales, los cinco datos nuevos | **Tiene prueba**. `senalesDeEntorno` se separó en dos: las que define la herramienta al arrancar (`senalesDeEntorno`) y las que solo existen dentro de un hook (`senalesEnHooks`); el aviso por señal usa solo las primeras | `tests/perfiles-datos-de-herramienta.test.js`, `core/enrutador/perfiles.js` |
| CA-003-02 una validación recorre todos los perfiles y rechaza lo mal formado | **Tiene prueba** (rutas absolutas o que salen del paquete, versiones sin forma o en orden inverso, variables que no son nombres, identidad que no es una señal, listas de señales repetidas entre sí, plantilla sin registro por plantilla y a la inversa, rutas antiguas iguales al archivo actual). Los 13 perfiles pasan sin errores | `core/enrutador/validar.js` (`validarPerfil`) y la misma prueba |
| CA-003-03 añadir los datos no cambia ningún consumidor | **Tiene prueba** (la de CA-001-01 se escribió antes y siguió en verde en el commit de los datos) | `tests/instalacion-claude-identica.test.js` |
| CA-004-01 la prueba del guardián y la orden `guardian` derivan lista, archivo y variable de raíz del perfil | **Tiene prueba**. La lista de herramientas probables se sigue **limitando a las cuatro que se instalan con guardián y MCP por defecto** (`CON_HOOKS_Y_MCP_POR_DEFECTO`, exportada ahora desde `herramientas-destino.js`): derivarla de «todo perfil con hooks» habría admitido Gemini, Cursor, Copilot y Windsurf sin haberlos probado ejecutándolos y habría movido lo que dicen las guías. Una sola fuente en lugar de dos listas | `tests/guardian-anfitriones-del-perfil.test.js`, `tests/guardian-probar.test.js` |
| CA-004-02 la orden se busca en el PATH por el perfil y la variable de una herramienta no apaga el aviso de otra | **Tiene prueba** con perfiles de mentira para el caso de Codex. **Codex no tiene `ejecutable` en su perfil** y no se le añadió (cambiaría lo que ve quien usa Codex): su aviso «falta la orden» no se puede comprobar con datos reales, solo con perfiles de prueba | `tests/ejecutable-y-senales-por-perfil.test.js`, `core/instalacion/senal-entorno.js` |
| CA-004-03 el instalador lee del perfil el archivo de configuración y la plantilla del paquete; los mensajes los interpolan | **Tiene prueba** (la de CA-001-01: mismo texto, mismos bytes) | `tests/instalacion-claude-identica.test.js` |
| CA-004-04 la raíz global y la carpeta propia salen del perfil con registro por plantilla, sin suponer una sola | **Tiene prueba**, con perfiles de prueba de dos herramientas con plantilla. Hoy solo hay una en los datos reales | `tests/carpeta-propia-por-perfil.test.js` |
| CA-004-05 el diagnóstico comprueba registro, comandos, instrucciones, versiones, identidad y rutas antiguas de MCP leyendo el perfil, con los mismos resultados para la herramienta de referencia | **Tiene prueba** (17 escenarios del texto de `fragua doctor`, referencia guardada antes de tocar `doctor.js`). **Solo hay referencia de win32**; en otra plataforma se salta diciendo por qué | `tests/doctor-claude-identico.test.js`, `tests/fixtures/doctor-claude/referencia.json` |

## Carraca (líneas con ligadura a una herramienta en `cli/` y `core/`, fuera de la lista blanca)

| Momento | Total | Por archivo |
|---|---|---|
| Al crear la carraca (paso 1) | 56 | `doctor.js` 27, `instalar.js` 16, `prueba-guardian.js` 8, `integridad-guardian.js` 3, `comun.js` 1, `cli/index.js` 1 (commit `cfc79db4`) |
| Tras los pasos 3 a 7 | **11** | `doctor.js` 1, `instalar.js` 4, `cli/index.js` 1, `integridad-guardian.js` 3, `prueba-guardian.js` 2 |

Lo que queda y por qué:

- `doctor.js` 1 e `instalar.js` 4: el nombre `CLAUDE_MD_VERSION` (constante exportada que importan pruebas y el diagnóstico) y su etiqueta. Es el paso 9 del inventario (renombrar), fuera de este alcance.
- `cli/index.js` 1: el texto de ayuda de `update` nombra `settings.json`. Cambiarlo cambia la referencia de la CLI en la documentación, que es de otro agente.
- `prueba-guardian.js` 2: el caso peligroso `rm -rf .claude`, que se queda a propósito: comprueba que el guardián protege esa carpeta en cualquier herramienta.
- `integridad-guardian.js` 3: módulo nuevo de otro agente.
- `guardian/` 20: registrado, sin exigir bajarlo (CA-002-03).

## Lo que no se pudo verificar

- **Texto de salida y de `fragua doctor` en macOS y Linux**: las referencias de texto son de win32. Los archivos y los bytes sí se comprueban en cualquier plataforma. En otra plataforma las pruebas se saltan con el motivo; hay que generar la referencia allí con `FRAGUA_ACTUALIZAR_REFERENCIA=1` **antes** de cambiar nada que afecte a ese texto.
- **Las versiones 2.1.139 y 2.1.295 de Claude Code** (la que entiende el registro con `args` y la que bloquea ante fallos) se pasaron al perfil tal como estaban escritas en el código; no se probaron contra esas versiones reales de la herramienta en esta sesión.
- **El límite de 4.000 caracteres de `.claude/CLAUDE.md`** que el diagnóstico avisa sigue escrito a mano: el `limiteBytes` del perfil es `null` y no lo respalda, y su origen no está verificado.
- **Codex**: sin `ejecutable` en el perfil (ver CA-004-02).
- **Las demás herramientas con hooks** (Gemini, Cursor, Copilot, Windsurf): no se admiten en `fragua guardian probar`; no hay prueba de ejecución real.

## Lo que no se hizo

- Paso 8 (`core/evidencia/guardian-reglas.js`): no se hizo a propósito. Es la pieza que protege los nombres de configuración de todas las herramientas; el agente de seguridad la acaba de reforzar y `.claude` debe seguir protegido aunque nadie use Claude Code. Está en la lista blanca de la carraca con esa razón (A9).
- Pasos 9 y siguientes del inventario: renombrar constantes y módulos, texto de ayuda de la CLI, interior del guardián, archivos propios del repositorio y valor por defecto (esto último es decisión del dueño; el valor por defecto sigue siendo `claude` y ahora se lee de una sola constante).
- `avisarVersionDeClaude()` de `instalar.js` sigue leyendo las dos versiones de las constantes de `guardian-claude.js` y no del perfil; su texto no cuenta en la carraca.

## Texto para CHANGELOG

Ver el informe del agente G; el CHANGELOG lo consolida quien integra.
