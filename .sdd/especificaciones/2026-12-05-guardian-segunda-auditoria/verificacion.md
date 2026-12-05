# Verificación: hallazgos S01 a S06 de la segunda auditoría del guardián

> Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · Rama `trabajo/fix-seguridad`
> Prueba: `tests/guardian-segunda-auditoria.test.js`, en rojo en su propio commit antes del código (6 de 13 en rojo: uno por bloque) y en verde después.
> Reproducción previa: los 17 casos de la auditoría devolvían 0 con eventos simulados contra el hook; ahora devuelven 2 los que se cierran.

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 lector con sustitución | Hecho | «S01 · CA-001-01»: 8 órdenes (con y sin comillas, `$( )` y comillas invertidas, PowerShell) |
| CA-001-02 sustitución de carpeta conocida pasa | Hecho | «S01 · CA-001-02»: 5 controles; `rm -rf $(echo .claude)` sigue detenido |
| CA-002-01 `find -exec` y `xargs` hacia un secreto | Hecho | «S02 · CA-002-01»: 8 órdenes |
| CA-002-02 usos normales | Hecho | «S02 · CA-002-02»: 7 controles |
| CA-003-01 raíz empaquetada hacia la red | Hecho (parcial por diseño) | «S03»: 5 órdenes detenidas; **no cerrado** y declarado: empaquetar a un archivo y enviarlo después, una subcarpeta, `grep -r`/`rg` sobre el proyecto (`docs/hooks.md`, `docs/GARANTIAS-Y-LIMITES.md`, `SECURITY.md`) |
| CA-004-01 volcado del entorno | Hecho (parcial por diseño) | «S04»: `/proc/*/environ` (también para `Read`), formas directas desde código, `${!x}`. **No cerrado** y declarado: `env`/`Get-ChildItem Env:` solos y otras formas desde código |
| CA-005-01 `find -exec rm` sobre `.git`/`.claude` | Hecho | «S05»: 4 órdenes, 3 controles |
| CA-006-01 `git add` de un secreto | Hecho | «S06»: 7 órdenes; `git add .`/`-A` declarado |
| CA-007-01 nada se debilita | Hecho | Todos los `tests/guardian-*.test.js`, `pre-tool-guard` y `agent-enforcement` en verde; la medición de abajo no tiene ningún caso «debilitado» |

## Falsos positivos medidos

Se evaluaron con la versión de `b043b23` y con la nueva los 513 bloques de terminal de `commands/`, `skills/`, `agents/`, `docs/`, `anfitriones/`, `documentacion-oficial/` y `presets/`, más 44 órdenes cotidianas (git, npm, find, xargs, tar, curl, rsync, env…). Antes: 0 detenidos. Después: 1.

- `head -n 20 $(ls -t logs/*.log | head -1)` (cotidiana): falso positivo aceptado y documentado en `docs/hooks.md`; la ruta explícita pasa.
- Durante la medición aparecieron 3 bloques de skills con una sustitución delante de la ruta: dos se resolvieron con la regla del nombre literal detrás (`"$(fragua ruta-paquete)/craft/x.md"`); el de `skills/critica-diseno/SKILL.md` calculaba la ruta entera desde el estado y se cambió a imprimirla y leerla después (las variantes generadas siguen al día: `generar-skills --verificar` y `generar-anfitriones --verificar` en verde).

## Lo no verificado

- Los anfitriones distintos de Claude Code se cubren porque comparten `core/evidencia/guardian-reglas.js`; no se probaron dentro de cada herramienta.
- Un proyecto con hooks ya instalados recibe las reglas con `fragua update`.
