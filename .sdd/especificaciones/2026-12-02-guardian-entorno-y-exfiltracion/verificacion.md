# Verificación: Guardián, fuga por el entorno y exfiltración de secretos

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/guardian-exfil` (desde `tmp/auditoria`).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 mostrar una variable sensible se bloquea; usarla como argumento se permite | **Tiene prueba** | `tests/guardian-exfiltracion.test.js` (R001); en rojo antes del código (commit `daef9a8`). La regla se ajustó durante la implementación: la primera versión bloqueaba cualquier referencia y rompía `tests/pre-tool-guard.test.js` «no bloquea variable de entorno referenciada (no literal)» (`curl -H "Authorization: Bearer $API_TOKEN"`), que es el uso normal |
| CA-001-02 volcado del entorno encadenado con red o a un archivo | **Tiene prueba** | misma suite; `segmentar` anota la tubería (`entuba`) y `()` vacíos de PowerShell ya no cortan la orden |
| CA-001-03 `env`/`printenv` solos y variables corrientes se permiten | **Tiene prueba** | misma suite, 15 casos permitidos |
| CA-001-04 dentro de `bash -c`, `powershell -Command` y `eval` | **Tiene prueba** | misma suite |
| CA-002-01 curl, wget e Invoke-WebRequest con un archivo de secretos | **Tiene prueba** | misma suite (R002); las opciones cortas de curl distinguen mayúsculas (`-d` manda datos, `-D` guarda cabeceras; `-F` formulario, `-f` falla en silencio) |
| CA-002-02 el mismo envío con un archivo corriente se permite | **Tiene prueba** | misma suite |
| CA-002-03 ruta relativa al proyecto, con `@` y `nombre=@` quitados | **Tiene prueba** | misma suite, incluido `cd src && curl -d @../.env` |
| CA-003-01 dd, hexdump, certutil, openssl, tar, zip, 7z, Compress-Archive | **Tiene prueba** | misma suite (R003) |
| CA-003-02 git show/cat-file/log/diff/grep sobre un secreto del historial | **Tiene prueba** | misma suite |
| CA-003-03 la terminal rechaza las lecturas sensibles que ya rechaza `Read` | **Tiene prueba** | misma suite; `sed -i` queda fuera (edita, no lee). Cambio colateral: `~/.ssh/*.pub` deja de ser lectura sensible también para `Read` (clave pública) |
| CA-003-04 `.pub`, `.env.example`, archivos corrientes se permiten | **Tiene prueba** | misma suite |
| CA-004-01 reemplazar entero `.sdd/estado.json` (cp, mv, rm, git checkout --, git restore) | **Tiene prueba** | misma suite (R004) |
| CA-004-02 leerlo, copiarlo fuera y escribir otros campos sigue permitido | **Tiene prueba** | misma suite; `tests/guardian-reglas.test.js:235` (`echo '{"fase":"tareas"}' > .sdd/estado.json`) sigue pasando |
| CA-005-01 docs sin los límites cerrados y con G56 a G59 enlazadas a pruebas | **Hecho** | `docs/hooks.md`, `SECURITY.md`, `docs/GARANTIAS-Y-LIMITES.md`; `tests/garantias-documentadas.test.js` (excepciones `bloquea` declaradas con motivo) |
| CA-005-02 lo que no se cierra sigue escrito como límite | **Hecho** | `docs/hooks.md` «Límites que siguen abiertos», `docs/GARANTIAS-Y-LIMITES.md` |
| CA-005-03 batería de la auditoría como prueba y matriz de los siete anfitriones | **Tiene prueba** | `tests/guardian-exfiltracion.test.js` «el mismo veredicto en los siete anfitriones con hook» (7 casos bloqueados y 5 permitidos por anfitrión, a través de `traducirEvento` y el hook real) |

## Falsos positivos medidos (§5 de la spec)

Script sobre los 577 bloques de código de `agents/`, `commands/` y `skills/` (bash, sh, powershell, sin lenguaje): 4 bloques caían con las reglas nuevas. Uno era un falso positivo de la lista de nombres (`$KEYWORD_DETECTADA` contenía `KEY`): la lista pasó a mirar tramos entre guiones bajos. Tres imprimían de verdad un token (`echo $GITHUB_TOKEN`, `echo $VERCEL_TOKEN`, `echo $SECRETOS`): los dos primeros se corrigieron a una comprobación de presencia sin imprimir el valor; el tercero deja de coincidir con la lista por tramos. Resultado final: 0 bloques bloqueados por las reglas nuevas (20 lo estaban ya por reglas previas, igual que antes).

## Suites ejecutadas

`tests/guardian-*.test.js`, `tests/pre-tool-guard*.test.js`, `tests/hooks-contract.test.js`, `tests/agent-enforcement.test.js`, `tests/hook-instalado.test.js`, `tests/hooks-anfitrion.test.js`, `tests/actor.test.js`, `tests/skills-estandar.test.js`, `tests/adaptacion-garantias.test.js`: 579 pruebas, 574 pasan, 0 fallan, 5 saltadas. `npm run typecheck`: 0 errores. La suite completa se ejecuta antes de proponer la fusión (resultado en el CHANGELOG y en `docs/ESTADO-ACTUAL.md`).

## Lo que no se puede probar aquí

Que cada herramienta real (Cursor, Copilot, Gemini, Codex, Windsurf, opencode) llame al hook con la forma de evento que su documentación describe: la matriz usa los eventos tal como los documenta cada una, no capturados de la herramienta. Sigue siendo la prueba manual F5 del dueño.
