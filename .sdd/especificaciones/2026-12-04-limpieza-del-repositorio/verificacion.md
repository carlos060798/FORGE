# Verificación: limpieza del repositorio

> Estado: verificación sin aprobar. La spec sigue en borrador. Escrita por quien implementó; **no es una revisión independiente**.
> Equipo: Windows 11, Node 24.20. Rama `trabajo/arquitecto`, a partir de `1d63417`.
> Bloques: `684a00f` (documentos), `13ac28c` (código), `b4d9444` (skill y orden), `ac10b53` (restos). Se pueden revertir por separado; al revertir uno hay que ajustar a mano la entrada del CHANGELOG y esta tabla.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 solo sale lo que nada necesita | **Revisado a mano** | Búsqueda de cada nombre en lo versionado antes de retirarlo. Ninguna prueba lo comprueba |
| CA-001-02 ningún enlace relativo roto | **Tiene prueba** | `tests/docs-enlaces-relativos.test.js` (cazó uno durante el bloque de código, corregido) |
| CA-001-03 los documentos vigentes dicen lo que necesitaban | **Revisado a mano** | `PUBLICO-OBJETIVO.md` recoge las condiciones para `latest`; `docs/archivo/INDICE.md` y `PLAN-MAESTRO.md` dicen cómo recuperar |
| CA-002-01 nada importa ni manda ejecutar lo retirado | **Parcial** | Búsqueda, `npm run typecheck` y las pruebas relacionadas. No hay una prueba dedicada a rutas armadas en tiempo de ejecución |
| CA-002-02 solo salen las pruebas de los módulos retirados | **Revisado a mano** | `tests/ast-compressor.test.js` y `tests/delta-encoding.test.js` solo lanzaban esos dos guiones. En `tests/empaquetado.test.js` sale una aserción sobre `scripts/test-bus.mjs`, que ya no existe |
| CA-003-01 se retiran la skill y el alias | **Hecho** | Variantes regeneradas; `/sdd.comprimir` recoge las frases que llevaban al alias |
| CA-003-02 nada manda usar lo retirado | **Revisado a mano** | Búsqueda en `commands/`, `skills/`, `skills-generadas/`, `anfitriones/`, `agents/`, `plantillas/` y `configuracion-ejemplo/`: sin resultados |
| CA-003-03 cifras y variantes iguales al disco | **Tiene prueba** | `tests/consistencia-cifras.test.js`, `tests/enrutador-variantes.test.js`, `tests/skills-auditoria.test.js`, `tests/traduccion-paridad.test.js` y los generadores con `--verificar` |
| CA-003-04 guía de migración | **Hecho** | `docs/MIGRACION-5.0.md`, sección 8 |
| CA-004-01 salen los restos | **Hecho** | Ocho archivos del servidor de diseño, un guion y cuatro plantillas |
| CA-004-02 la documentación vigente no los ofrece | **Revisado a mano** | Búsqueda fuera de la historia: solo los nombra la guía de migración |

**Corrección del 2026-12-05** (auditoría de entrega, E-01, E-05 y E-06): CA-003-03 y CA-004-02 no se cumplían del todo cuando se escribió esta tabla. La guía de 15 minutos y una tabla en inglés del sitio seguían dando las cifras antiguas, que la prueba de cifras no miraba, y el glosario nombraba dos módulos retirados. Corregido, y `tests/consistencia-cifras.test.js` cubre ahora esos dos casos y los módulos inexistentes en los documentos que reciben los proyectos.

## Listas y cifras de pruebas que cambiaron

Ninguna comprobación se quitó ni se relajó, salvo la aserción de `test-bus` ya citada.

- `tests/skills-conformes.test.js` y `tests/skills-solo-claude.test.js`: la lista de cinco skills pasa a cuatro.
- `tests/baseline-construcciones-claude.json`: salen las entradas de los dos archivos retirados.
- De 31 a 30 skills y de 39 a 38 órdenes: `skills-auditoria`, `skills-estandar`, `skills-conformes`, `enrutador-variantes`, `instalador-invertido` e `instalacion-integraciones`.
- `tests/integraciones-aislamiento.test.js`: sale la carpeta retirada del recorrido.
- `tests/ayudas/medir-menciones-producto.js`: sale la excepción del archivo retirado.

## Cifras

| | Antes (`1d63417`) | Después (`ac10b53`) |
|---|---|---|
| Archivos versionados | 1786 | 1710 |
| Bytes versionados (copia de trabajo) | 14 652 865 | 13 909 955 |
| `docs/`: archivos | 175 | 122 |
| `docs/`: bytes | 2 384 215 | 1 730 156 |
| Paquete: archivos | 646 | 631 |
| Paquete sin comprimir, bytes (ambos desde `git archive`) | 5 865 157 | 5 822 304 |

El paquete casi no baja porque lo más pesado que salió (`docs/archivo/`, `docs/informes/`, `tests/`, el servidor de diseño) no se publicaba.

## Comprobaciones

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | sin errores |
| `generar-skills`, `generar-anfitriones` y `generar-precios-guardian` con `--verificar` | al día |
| `npm run emular` | 26 instalaciones, 0 fallos |
| Pruebas relacionadas, por grupos | en verde |

## Conservado aunque el plan lo proponía

- `docs/archivo/`: `FABRICA.md` (criterio de `2026-11-27-honestidad-documental-2`), los planes que citan especificaciones o la constitución, `forge-v2/` e `INFORME-MEMORIA-OSS.md` (citados por decisiones de arquitectura).
- Informes: `CRITICA-HOSTIL`, `MADUREZ-FORGE`, `SDLC-NATIVO-FALTANTES`, `COMPARATIVA-DE-MERCADO` y `PARCHE-HOOK-PENDIENTE` (citados por especificaciones aprobadas por delegación); `SPIKE-SITIO-STARLIGHT` (tiene el único conversor, que una tarea pendiente necesita).
- `docs/analisis/`: `INFORME-GENERAL` (evidencia de una decisión de arquitectura y de varias specs) y `COMPETIDORES` (fuentes de la guía desde cero).
- La auditoría de cumplimiento entre los insumos: diez evaluaciones la declaran como origen y su prueba exige que exista.
- `utils/hybrid-indexer.js`, `core/contrato/validar.js`, `scripts/inventario-agentes.mjs`, `bin/mapear.sh`.
- Las skills `validacion-spec`, `indexador` y `deploy-vercel`: se activan desde otras partes de la metodología.
- `.claude-plugin/.claude/settings.json` (lo leen el instalador, el diagnóstico y varias pruebas), `.claude/agents/`, la sección `figma` de la configuración de ejemplo.
- Los programas de prueba de viabilidad de `2026-10-03-ciclo-verificado`: son la evidencia de sus informes.

## No verificado

- La suite completa, Linux y las pruebas con Docker real.
- `tests/skills-guiones-seguros.test.js`: solo el grupo de textos (CA-001-08); el resto no terminó en el plazo y no se repitió. No toca nada de lo retirado.
- Una actualización sobre una instalación que tenga la skill o la orden retiradas.
- El paquete instalado desde el archivo y el sitio de documentación en un navegador.
- Las cifras de los documentos con fecha (`docs/analisis/`, `docs/investigacion/`, `docs/informes/`, `docs/PLAN-AGNOSTICO.md`, la guía desde cero) no se reescribieron; la guía lleva una nota.
- Las especificaciones y decisiones que nombran algo retirado no se reescribieron, salvo la línea de referencias de ADR-24 y una nota en la verificación de `2026-12-04-documentacion-oficial-integrada`.
