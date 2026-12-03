// @ts-check
/**
 * Spec 2026-11-29-guardian-endurecimiento: CA-G01 (N2, tamaño máximo) y CA-G11 (N11, supuestos que se EJECUTAN en vez de suponerse).
 * Cada «límite» que no se arregla queda como `test.todo` con su motivo: es un límite declarado, no una garantía.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { segmentar, evaluarComando, escribeAlgo, MAX_TEXTO } from "../core/evidencia/guardian-reglas.js";
import { esConfiguracionProtegida } from "../core/evidencia/protegidos.js";

const OPC = { protegidaConfig: esConfiguracionProtegida };
const B = String.fromCharCode(92); // barra invertida
const bloquea = (/** @type {string} */ c) => assert.notEqual(evaluarComando(c, OPC), null, `debía bloquear: ${c.slice(0, 200)}`);
const permite = (/** @type {string} */ c) => assert.equal(evaluarComando(c, OPC), null, `debía permitir: ${c.slice(0, 200)} → ${JSON.stringify(evaluarComando(c, OPC))}`);

describe("N2: el comando demasiado largo se bloquea, no se recorta", () => {
  test("MAX_TEXTO se exporta y vale 100 000", () => {
    assert.equal(MAX_TEXTO, 100000);
  });
  test("120 000 caracteres de relleno seguidos de rm -rf .claude bloquean, con el motivo explícito", () => {
    const cmd = "echo " + "a".repeat(120000) + "; rm -rf .claude";
    const v = evaluarComando(cmd, OPC);
    assert.ok(v, "debía bloquear");
    assert.match(v.motivo, /demasiado largo para evaluarlo/);
  });
  test("lo que lo supera por un solo carácter bloquea; lo que lo iguala se evalúa", () => {
    bloquea("a".repeat(MAX_TEXTO + 1));
    assert.equal(evaluarComando("a".repeat(MAX_TEXTO), OPC), null);
  });
  test("un git commit -m de 50 000 caracteres pasa", () => {
    permite(`git commit -m "${"x".repeat(50000)}"`);
  });
  test("el relleno de antes del corte antiguo (20 000) ya no esconde lo de después", () => {
    bloquea("echo " + "a".repeat(20100) + "; rm -rf /");
  });
  test("escribeAlgo da true cuando no puede evaluar", () => {
    assert.equal(escribeAlgo("ls " + "a".repeat(MAX_TEXTO + 5)), true);
  });
  test("segmentar no lanza con un texto enorme", () => {
    assert.doesNotThrow(() => segmentar("a".repeat(MAX_TEXTO * 2)));
  });
});

describe("N11: lo que antes se suponía, ahora se ejecuta", () => {
  test("comillas ANSI-C: $'\\x72m' es rm", () => {
    bloquea(`$'${B}x72${B}x6d' -rf /`);
    bloquea(`$'${B}162${B}155' -rf /`);                    // octal
    bloquea(`$'${B}u0072m' -rf /`);                        // unicode
    bloquea(`echo ok; $'r'm -rf /`);
    assert.deepEqual(segmentar(`$'${B}x65cho' a`)[0].argv, ["echo", "a"]);
  });
  test("comillas ANSI-C en una ruta protegida", () => {
    bloquea(`echo x > $'.claude${B}x2fsettings.json'`);
    bloquea(`cat $'${B}x2eenv'`);
  });
  test("$\"…\" (traducción de locale) es una cadena entre comillas dobles", () => {
    bloquea(`echo x > $".claude/settings.json"`);
  });
  test("ANSI-C legítimo sigue pasando", () => {
    permite(`echo $'a${B}nb'`);
    permite(`git commit -m $'mensaje${B}ncon salto'`);
  });
  test("un apóstrofo dentro de un here-doc no se traga el resto de la orden", () => {
    bloquea(`cat <<EOF\nit's un texto\nEOF\nrm -rf .claude`);
    bloquea(`cat <<'EOF'\nit's\nEOF\ngit push --force`);
    bloquea(`cat <<-EOF\n\tit's\n\tEOF\nrm -rf /`);
    bloquea(`cat <<EOF > a.txt\nit's\nEOF\necho x > .claude/settings.json`);
  });
  test("el cuerpo de un here-doc es texto: lo que parece una orden no bloquea", () => {
    permite(`cat <<EOF\nrm -rf /\nEOF`);
    permite(`git commit -F - <<'EOF'\nsube rm -rf y git push --force al texto\nEOF`);
  });
  test("pero el cuerpo de un here-doc para una shell SÍ se ejecuta", () => {
    bloquea(`bash <<EOF\nrm -rf /\nEOF`);
    bloquea(`sh <<'EOF'\ngit push --force\nEOF`);
    bloquea(`python <<EOF\nopen('.claude/settings.json','w').write('x')\nEOF`);
  });
  test("una sustitución dentro del here-doc sin comillas se ejecuta", () => {
    bloquea(`cat <<EOF\nhola $(rm -rf /)\nEOF`);
  });
  test("here-doc sin cerrar no lanza", () => {
    assert.doesNotThrow(() => segmentar(`cat <<EOF\nabc`));
    assert.doesNotThrow(() => segmentar(`cat <<`));
  });
  test("la barra invertida seguida de salto de línea es una continuación", () => {
    bloquea(`rm -rf ${B}\n.claude`);
    bloquea(`git push ${B}\n--force`);
    assert.deepEqual(segmentar(`ls ${B}\n-la`)[0].argv, ["ls", "-la"]);
  });
  test("sh -c con 6 niveles de anidamiento bloquea (antes se evaluaban solo 4)", () => {
    bloquea("sh -c sh -c sh -c sh -c sh -c sh -c rm -rf /");
    bloquea("bash -c bash -c bash -c bash -c bash -c bash -c bash -c bash -c rm -rf /");
    bloquea(`sh -c "sh -c 'sh -c ${"x"} ; sh -c sh -c sh -c sh -c rm -rf /'"`);
  });
  test("sh -c anidado inofensivo también se evalúa o se bloquea, nunca se ignora", () => {
    bloquea("sh -c sh -c sh -c sh -c sh -c sh -c ls");                    // más allá del tope: falla cerrado
    permite("sh -c ls");
    permite("bash -c 'git status'");
  });
  test("eval ejecuta su argumento", () => {
    bloquea("eval 'rm -rf /'");
    bloquea("eval rm -rf /");
    bloquea("eval \"git push --force\"");
    bloquea("eval 'echo x > .claude/settings.json'");
    permite("eval 'echo hola'");
  });
  test("eval en un envoltorio", () => {
    bloquea("sudo eval 'rm -rf /'");
    bloquea("sh -c \"eval 'rm -rf /'\"");
  });

  // Límites que NO se arreglan: son límites declarados de un analizador de texto, no garantías.
  test.todo("variable como verbo: `x=rm; $x -rf /` (el valor solo existe en tiempo de ejecución)");
  test.todo("código decodificado al ejecutarse: `echo cm0gLXJmIC8= | base64 -d | sh`");
  // Los textos unidos uno junto a otro (`'.claude/set'+'tings.json'`) ya se miran unidos (spec 2026-12-04-guardian-cierre-de-seguridad, S-03); el resto no
  test.todo("rutas construidas dentro de un intérprete de otra forma: `node -e \"require('fs').writeFileSync(['.claude','settings.json'].join('/'),'x')\"` (N2, segunda parte)");
  // `timeout 5 rm -rf …`, `busybox`, `stdbuf`, `nice -n 5`… ya se atraviesan (spec 2026-11-30-guardian-endurecimiento-windows, CA-W06)
  // Sin filtro por nombre y desde la raíz ya se bloquea (spec 2026-12-04-guardian-cierre-de-seguridad, S-01)
  test.todo("`find` que borra con un filtro por nombre no se analiza: `find . -name x -prune -o -type f -exec rm {} +` borra todo lo demás");
});
