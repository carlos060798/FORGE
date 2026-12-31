// @ts-check
/** D2-12 (330, 323 §1.3): validación del brief técnico. Sin modelo. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { validarBrief } from "../core/diseno/brief.js";

const brief = (/** @type {string} */ cuerpo) => `# Brief\n\n\`\`\`yaml\n${cuerpo}\n\`\`\`\n`;
const BUENO = `producto: "Notas"\nusuarios: "quien anota"\ndispositivos: ambos\nprimer-ancho: 360\nmarca: ["#1F2A37", "#B4471F"]\ntipografia: auto\nnivel: AA\nmodo-oscuro: no\ndensidad: normal\nradio: 8\nidiomas: [es]`;
const codigos = (/** @type {string} */ t) => validarBrief(t).errores.map((e) => e.codigo);

describe("D2-12: brief técnico", () => {
  test("el bueno pasa; «auto» vale en cualquier campo", () => {
    assert.deepEqual(codigos(brief(BUENO)), []);
    assert.deepEqual(codigos(brief("producto: auto\ndensidad: auto\nradio: auto\nnivel: auto")), []);
  });
  for (const [de, a, codigo] of [
    ["nivel: AA", "nivel: B", "DIS-BRIEF-nivel"], ['"#B4471F"', '"#B44"X', "DIS-BRIEF-hex"], ["densidad: normal", "densidad: enorme", "DIS-BRIEF-densidad"],
    ["radio: 8", "radio: 7", "DIS-BRIEF-radio"], ["idiomas: [es]", "inventado: 1", "DIS-BRIEF-campo"],
    ["tipografia: auto", 'tipografia:\n  - familia: "Inter"', "DIS-BRIEF-fuente"],
  ]) test(`${codigo}`, () => assert.ok(codigos(brief(BUENO.replace(de, a))).includes(codigo), codigos(brief(BUENO.replace(de, a))).join()));
  test("sin bloque yaml: DIS-BRIEF-sin-bloque", () => assert.deepEqual(codigos("# Brief\ntexto libre\n"), ["DIS-BRIEF-sin-bloque"]));
});
