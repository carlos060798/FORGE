// @ts-check
/**
 * GU-11 (2026-12-24): el guardián no tarda minutos en juzgar un programa largo de una orden, y acelerarlo no cambia lo que decide.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { cambiaArchivos, evaluarComando } from "../core/evidencia/guardian-reglas.js";

// La expresión tal como era: manda sobre la versión rápida
const ORIGINAL = /writeFile|appendFile|createWriteStream|copyFile|rename|unlink|rmSync|WriteAll|\.write\(|write_(text|bytes)|Set-Content|Add-Content|Out-File|rmtree|shutil|truncate|\.delete\b|\bos\.(remove|replace)\b|\bopen\b[^\n]*,\s*['"][wax+]|\bopen\b[^\n]*['"]\+?>/i;

test("la versión rápida decide lo mismo que la original", () => {
  const piezas = ["open", "Open(", "reopen", "opens", ",", " ", "\n", "'", '"', "w", "a", "+", ">", "'+>", ", 'w'", ",\n'w'", "x", "(", ")", "_open", ".delete", "os.remove", "\r\n", ";"];
  let semilla = 7;
  const azar = (/** @type {number} */ n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor(semilla / 65536) % n; };
  let si = 0;
  for (let i = 0; i < 60_000; i++) {
    let t = "";
    for (let k = azar(12) + 1; k > 0; k--) t += piezas[azar(piezas.length)];
    const esperado = ORIGINAL.test(t);
    if (esperado) si++;
    assert.equal(cambiaArchivos(t), esperado, JSON.stringify(t));
  }
  assert.ok(si > 5_000 && si < 55_000, `la muestra tiene de los dos casos (${si})`);
});

test("un programa largo de una orden se juzga en segundos, no en minutos", () => {
  const casos = {
    "python -c": `python -c "${"open('a');".repeat(1600)}"`,
    "python <<EOF": `python - <<'EOF'\n${"x = open('a').read()\n".repeat(1600)}EOF`,
    "node -e": `node -e "${"a=b;".repeat(8000)}"`,
  };
  for (const [nombre, orden] of Object.entries(casos)) {
    const t0 = performance.now();
    evaluarComando(orden);
    const ms = performance.now() - t0;
    assert.ok(ms < 8_000, `${nombre} (${orden.length} caracteres): ${Math.round(ms)} ms`);
  }
});
