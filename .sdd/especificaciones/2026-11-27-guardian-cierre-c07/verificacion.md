---
spec_id: 2026-11-27-guardian-cierre-c07
fecha_verificacion: 2026-11-28
veredicto: IMPLEMENTADO_PENDIENTE_DE_VERIFICACION_INDEPENDIENTE  # lo escribe quien implementó; no sustituye la verificación independiente ni la ratificación del dueño
---

# Verificación: 2026-11-27-guardian-cierre-c07

## Veredicto: **IMPLEMENTADO en el repositorio, sin probar en un anfitrión real**

Lo escribe quien implementó (por delegación del dueño, pendiente de ratificar). Las pruebas ejecutan el comando registrado con `bash` desde otra carpeta, pero **no** ejecutan Claude Code: cómo interpreta el anfitrión `$CLAUDE_PROJECT_DIR` y el exit 2 sigue siendo [NV]. La spec conserva su estado.

Pruebas nuevas: `tests/guardian-cierre-c07.test.js` (76 pruebas; 43 en rojo antes del código, por los motivos que se esperaban: ruta relativa, exit 1/127 en vez de 2, `cd` que esquiva la ruta, `Grep` sobre `.env` que pasa, documentación sin el texto). Las pruebas que ejecutan el comando registrado se saltan, y lo dicen, si no hay `bash` en el PATH.

## Criterios de aceptación

| CA | Prueba | Estado |
|---|---|---|
| CA-001-01 | «CA-001-01» (dos pruebas): el comando de `.claude/settings.json` y el que escribe `fragua init`, ejecutados con `bash -c` desde una carpeta distinta y con `CLAUDE_PROJECT_DIR`, devuelven 2 a un evento bloqueable y 0 a uno benigno | ✅ en el repositorio. [NV] en Claude Code real. La plantilla `.claude-plugin/.claude/settings.json` se cubre por lo que `init` instala a partir de ella |
| CA-001-02 | «CA-001-02»: archivo del guardián movido, y archivo con sintaxis rota: exit 2 (no 1) y mensaje «fragua doctor»; igual para el registro del repositorio apuntando a una carpeta sin `claude-hooks/` | ✅ |
| CA-001-03 | «CA-001-03»: con el `PATH` vaciado dentro del shell, exit 2 (no 127) y mensaje; el mismo comando sin vaciarlo devuelve 0 (la prueba no da 2 por otra causa). Además, sin `CLAUDE_PROJECT_DIR` bloquea (no cae a una ruta relativa) | ✅ |
| CA-001-04 | «CA-001-04»: `.claude/settings.json`, la plantilla del plugin y el `settings.json` que escribe `init` usan `"$CLAUDE_PROJECT_DIR/…/pre-tool-guard.js"`, no empiezan por `node <ruta relativa>` y llevan `exit 2` | ✅ |
| CA-001-05 | «CA-001-05»: los hooks de `PostToolUse` conservan su forma `node <ruta>` (su fallo sigue siendo no bloqueante) | ✅ |
| CA-002-01 | «HU-002» (4 pruebas): `doctor` ejecuta el comando registrado desde otra carpeta y da problema si no responde 0 al benigno y 2 al bloqueable; con el archivo ausente imprime «guardián NO funciona» y cuenta el problema | ✅ (necesita `bash`; sin él, `doctor` lo dice y cuenta un problema) |
| CA-002-02 | «CA-002-01/02»: ruta relativa → problema con la ruta que falló (`.claude/hooks/pre-tool-guard.js`) y el comando correcto para sustituirla | ✅ |
| CA-002-03 | «CA-002-01/03»: ya no hay ✓ por encontrar la cadena `pre-tool-guard`; solo «El guardián funciona … ✓» tras ejecutarlo. Un comando que no es la forma de Fragua **no se ejecuta** (la prueba comprueba que un `settings.json` con `node -e "…writeFileSync(marca)" # pre-tool-guard` no crea la marca) y cuenta como problema | ✅ |
| CA-003-01 | «CA-003-01» (20 órdenes que bloquean, 7 que pasan): `cd`/`pushd`/`Set-Location`/`sl` seguidos de `rm`, `mv`, `del`, `Remove-Item`, `ri`, redirecciones, dentro de `bash -c`, encadenados (`cd a; cd b`), con `..` y con `\`; si el destino del `cd` no se puede resolver (`$VAR`, `$(…)`, comillas invertidas, `cd` sin argumento, `cd -`, comodín) y a continuación hay una escritura con ruta relativa, se bloquea por defecto. `cd src && rm tmp.txt`, `cd $X && ls` y similares siguen pasando. Con el cwd en una subcarpeta y `CLAUDE_PROJECT_DIR`, las rutas críticas se miden contra el proyecto | ✅ |
| CA-003-02 | «CA-003-02» (19 formas + absoluta): `rm`, `mv`, `Remove-Item`, `del`, `node -e`, `python -c` (`os.remove`, `shutil.rmtree`, `os.unlink`), `perl`, `ruby` (`File.delete`), con ruta relativa, con `..`, con `./x/../x` y absoluta. Para `python`/`ruby` hubo que añadir marcas de escritura (`remove`, `rmtree`, `.delete`, `shutil`, `FileUtils`, `chmod`, `truncate`, `symlink`) | ✅ |
| CA-003-03 | «CA-003-03: Grep sobre .env» (8 que bloquean, 5 que pasan): `path` `.env*`, `sub/../.env`, `glob` `.env*`, `**/.env`, `{.env,.env.local}`, `path` + `glob`; `.env.example`, `*.js`, una carpeta y sin `path` pasan | ✅ **con un límite**: un `Grep` sobre una carpeta sin un `glob` que nombre el `.env` no se distingue de uno legítimo y pasa. `Glob` (solo nombres) no se tocó |
| CA-003-04 | «CA-003-04» ejecuta `tests/evals/guardian.test.js` (los casos de `tests/evals/casos-guardian.json`) dentro de la suite nueva | ✅ |
| CA-004-01 | «CA-004-01»: `SECURITY.md` y `docs/hooks.md` dicen «consultivo», «falla(n) abierto», «Kiro» y `CLAUDE_PROJECT_DIR`. Se añadió un texto de límites; el texto previo de esos documentos no se reescribió | ✅ |
| CA-004-02 | «CA-004-02»: la fila C-07 de `docs/informes/SEGURIDAD-CIBER.md` cita la ruta anclada. Pasa de «Parcial» a «Cerrado en el repositorio y en lo que instala `fragua init`; sin probar en el anfitrión real», con lo que sigue abierto. La fila C-04 (Grep) también se actualiza; `REVERIFICACION-SEGURIDAD.md` recibe una nota de actualización en la fila C-07 | ✅ |

## Decisiones tomadas por delegación (pendientes de ratificar)

1. **Forma del registro** (pregunta abierta 1): `node "$CLAUDE_PROJECT_DIR/<ruta>" || { [ $? -eq 2 ] || echo "…" >&2; exit 2; }`, no el `.sh`. Se eligió porque cambia solo el comando y mantiene el único hook que ya es el guardián. **Sin alternativa si falta la variable**: si el anfitrión no define `CLAUDE_PROJECT_DIR` el guardián bloquea todo (falla cerrado, visible), en lugar de volver a una ruta relativa. Depende del intérprete de comandos del anfitrión (bash; Git Bash en Windows) [NV].
2. **`Grep` se incluye en esta spec** (pregunta abierta 2), no en una de C-04.
3. **Hooks no críticos** (pregunta abierta 3): no cambian; solo el guardián lleva el envoltorio de exit 2.
4. **El guardián mide las rutas contra `CLAUDE_PROJECT_DIR`** (cambio no pedido literalmente): sin él, con Claude Code lanzado desde una subcarpeta, la ruta absoluta `…/.claude/settings.json` salía como `../.claude/settings.json` y no se reconocía como crítica. Si la variable no está, se usa el directorio de trabajo como antes. Los módulos `shared/` instalados antes (sin `raizDelProyecto`, `globTocaSecretos` o `motivoEscrituraDeEstado`) hacen que el guardián falle cerrado con el mensaje «ejecuta fragua update».
5. **`doctor` prueba con una clave escrita en el comando** (no con un `rm -rf /`) como evento «peligroso»: el guardián lo bloquea con exit 2 y no deja entradas en el registro de bloqueos del proyecto. Prueba que el script arranca y decide, no cada regla.
6. **`doctor` solo ejecuta la forma exacta que escribe Fragua**: un `settings.json` puede venir de un repositorio ajeno y no se ejecuta lo que dice. Cualquier otra forma es un problema.
7. **No se migran proyectos ya instalados**: `init` no sobrescribe un `settings.json` existente. `doctor` señala la ruta relativa y da el comando correcto, pero la migración la hace la persona.
8. **Este repositorio**: se cambió `.claude/settings.json` (y la plantilla) aunque `PARCHE-HOOK-PENDIENTE.md` reserva esos archivos al dueño. Es un cambio hacia más protección; **conviene que el dueño lo revise al ratificar**.

## Riesgos residuales y lo que no se probó

- [NV] Que Claude Code defina `CLAUDE_PROJECT_DIR` para los hooks, que trate el exit 2 como bloqueo y que en Windows use un `bash` (Git Bash). Se afirma en los informes del repositorio y no se contrastó con la documentación ni con el anfitrión.
- Un proyecto instalado antes de este cambio sigue con la ruta relativa hasta que alguien la cambie.
- Codex, Gemini CLI y Windsurf fallan abierto y Kiro no tiene guardián: se documenta, no se cierra (fuera de alcance).
- `cd` dentro de una subshell `(cd x)` se trata como si la carpeta cambiase para el resto de la orden: más estricto, no más laxo. Alias, funciones de shell, `eval` y scripts ejecutados después siguen sin resolverse (límite ya declarado).
- Un falso positivo posible: `cd "$DIR" && mkdir out` se bloquea porque el destino del `cd` no se resuelve (es lo que la spec pide).
- `Grep` sobre una carpeta sin `glob` que nombre el `.env` pasa.
