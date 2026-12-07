# Verificación: lo instalado bloquea de verdad y el primer uso no despista

> Autoevaluación de Claude, 2026-12-05. Sin revisión independiente. La spec sigue en borrador y ADR-67 en propuesta.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/instalacion-que-bloquea.test.js`: forma del registro, plantilla del paquete y registro de este repositorio |
| CA-001-02 | Con prueba, imitando a la herramienta | El mismo archivo: lanzado como `command` + `args`, desde Windows PowerShell y desde Git Bash, y en una carpeta con espacios, ñ, comilla simple y almohadilla. Ninguna sesión de Claude Code |
| CA-001-03 | Con prueba | Guardián ausente, dañado y sin sus módulos: código 2 |
| CA-001-04 | Con prueba | Instalación en una carpeta personal temporal |
| CA-002-01 a 04 | Con prueba | Orden anclada anterior y orden relativa, con `init` y con `update`; copia que no se puede guardar; segunda migración |
| CA-002-05 | Con prueba | `guardian/plugin-hook.js` con el registro nuevo y el anterior |
| CA-003-01 a 03 | Con prueba | Las versiones de la herramienta se simulan con un `claude` falso en el `PATH` |
| CA-004-01 y 02 | Con prueba | Orden real; la carpeta del proyecto y la personal quedan vacías |
| CA-005-01 | Con prueba | `status`, `state` y `validate` sobre carpeta vacía y proyecto instalado |
| CA-006-01 a 06 | Con prueba | Orden real recién instalada, sin plantilla y con cada preset, con Docker inalcanzable a propósito |
| CA-007-01 a 03 | Con prueba | `tests/instalacion-panel.test.js` |

## Comprobado a mano (no está en la suite)

2026-12-05, Windows 11, con la orden de intérprete anterior y un evento que debe bloquearse entregado como texto: con Git Bash termina en 2; con Windows PowerShell 5.1, en 1 (error de sintaxis en `||`, el guardián no llega a ejecutarse). `powershell -Command` con un programa que sale con 2 termina en 1.

## Instalación desde el paquete

2026-12-05, Windows 11, Node 24. `npm pack`, instalación global en un prefijo temporal con caché propia de npm, carpeta personal falsa y Docker inalcanzable a propósito. El paquete lleva `.claude-plugin/.claude/settings.json`.

| Comprobación | Windows PowerShell 5.1 | Git Bash |
|---|---|---|
| `init` | 0 | 0 (sin plantilla, `lean`, `startup`, `enterprise`) |
| `init --preset no-existe` | 7, no crea nada | no ejecutado |
| `status` | en carpeta vacía no crea nada; instalado, el mismo número de elementos | mismo número de elementos con cada plantilla |
| `doctor` | 1 problema (sin proveedor) | 1, 1, 3 y 3 problemas (sin plantilla, `lean`, `startup`, `enterprise`) |
| Registro instalado, acción inofensiva | 0 | 0 |
| Registro instalado, acción prohibida entregada como texto | 2 | 2 |
| Registro instalado sin el archivo del guardián | 2 | 2 |
| Registro anterior: `doctor` lo señala y `update` lo migra con copia | sí; después, acción prohibida: 2 | no ejecutado |

## Pruebas ejecutadas

Un archivo cada vez, en Windows, con Docker inalcanzable. Sin fallos salvo donde se dice; entre paréntesis, las que pasan:

- Nuevas: `instalacion-que-bloquea` (47), `instalacion-panel` (4).
- Guardián instalado: `fusionar-settings` (9), `guardian-carpeta` (9), `guardian-cierre-c07` (76), `restos-de-la-auditoria` (7), `pruebas-por-anfitrion` (22), `hook-instalado` (1), `guardian-orden-anclada` (25), `plugin-hooks` (10).
- Instalación y orden de terminal: `instalacion-2a` (6, tras ajustar cómo lee el registro), `instalacion-equivalencia` (4), `instalacion-integraciones` (28), `instalacion-skills-comandos` (9), `instalacion-con-hooks` (7), `instalacion-proyecto-hostil` (6), `init-plantillas` (9), `escritura-global` (19, 3 omitidas), `referencia-cli` (4), `cli-mensajes-veraces` (5), `cli-ayuda` (8), `cli-config` (20), `un-solo-nombre` (7), `orden-fragua` (9), `windows-primero` (6), `primeros-pasos-sin-tropiezos` (7), `perfil-esencial-medido` (11), `contrato-publico` (38).
- Diagnóstico y configuración: `doctor-agnostico` (25), `doctor-banner-mcp` (8), `doctor-mcp-perfil` (3), `doctor-sin-contradicciones` (7), `doctor-docker` (10), `doctor-guardian-autonomo` (12), `doctor-instalacion` (8), `guardian-modelos-neutrales` (18), `modelos-vigentes` (9), `modos-init-doctor` (18), `modos-lectores` (10), `modos-minimos` (46), `config-sangria` (7), `configuracion-protegida` (7), `estado-fragua` (11), `entorno-fragua` (18), `sandbox-runtime` (29), `proveedor-desconocido` (15), `salidas-honestas` (38), `puesta-al-dia-revision` (167, 1 omitida), `restos-retirados` (2), `ordenes-citadas` (5), `pruebas-en-tu-equipo` (12).
- Estado y registro de eventos: `actor` (8), `ciclo-fundamentos` (18), `state-machine-guards` (8), `state-machine-caminos-felices` (21), `state-machine-aprobacion` (11), `aprobacion-verificable` (49), `aprobaciones-identidad` (25), `endurecimiento-f3` (10), `integraciones-aislamiento` (12), `integraciones-auditoria` (16), `integraciones-github` (49), `integraciones-gitlab` (50), `orchestrator-runner` (3), `proyecto-hostil` (61, 1 omitida), `saneamiento` (20), `tope-duro-comun` (20).
- Documentación: `garantias-documentadas` (14), `docs-al-dia` (10), `docs-enlaces-relativos` (2), `docs-sin-afirmaciones-retiradas` (5), `documentacion-integrada` (5), `entradas-registradas` (4), `consistency` (57), `consistencia-cifras` (41), `copia-publica` (10).

`npm run typecheck`, `npm run estilo`, las dos comprobaciones de generados sin errores y `npm run emular` (26 instalaciones emuladas, 0 fallos).

**No ejecutadas** (el lote se detuvo antes de llegar): `instalador-invertido`, `hooks-contract`, `release-safety`, `integraciones-doctor`, `integraciones-doctor-cli`, `guardian-sin-tool-name`, `guardian-hook-enlaces`, `guardian-cierre-de-seguridad`, `guardian-endurecido`, `instalacion-anfitrion` y `guardian-autonomo-instalacion`. Tampoco el resto de la suite ni la suite completa.

## Límites

- **Nada se ha comprobado en una sesión real de Claude Code.** Las pruebas imitan la forma sin intérprete según la documentación. Falta que el dueño confirme en Windows que una acción prohibida queda bloqueada.
- Que se bloquee cuando falta `node` o vence el tiempo depende de la herramienta (`onFailure`, 2.1.295 o posterior). Entre la 2.1.139 y la 2.1.294 no se bloquea; antes de la 2.1.139 no se ha verificado nada.
- La versión de la herramienta solo se conoce si `claude` está en el `PATH`. Con la extensión de un editor, el diagnóstico solo puede decir cuál hace falta.
- Los ganchos posteriores siguen registrados con rutas relativas en el proyecto; fallan sin bloquear.
- `sandbox.requerido: true` no hace que el motor clásico (`fragua run --motor clasico`) se rechace: el diagnóstico deja de ofrecerlo, pero el motor no se ha cambiado aquí.
- Linux y macOS: sin probar.
