// @ts-check
/** E5-07: la unión entre pantalla y lógica se altera; una tarea de pantalla deja de dar «0 variantes». */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { generarAlteraciones } from "../core/ciclo/mutacion.js";

const despues = (/** @type {string} */ ruta, /** @type {string} */ codigo) => generarAlteraciones(ruta, codigo)
  .filter((a) => a.operador === "pantalla").map((a) => a.despues.trim());

describe("E5-07: pantalla y lógica", () => {
  test("en JavaScript se quita el enganche y se vacía lo que se pinta", () => {
    const codigo = 'boton.addEventListener("click", anadir);\nlista.textContent = resumen(notas);\nboton.disabled = vacio;\nform.onsubmit = guardar;\nul.appendChild(li);\ncaja.classList.add("error");\n';
    assert.deepEqual(despues("src/ui.js", codigo), [
      "void 0;", 'lista.textContent = "";', "boton.disabled = !(vacio);", "form.onsubmit = null;", "void 0;", "void 0;",
    ]);
  });

  test("lo que no toca la pantalla no cambia", () => {
    assert.deepEqual(despues("src/logica.js", "total.suma = a;\nservidor.listen(puerto);\nconst x = lista.add(1);\n"), []);
  });

  test("en TypeScript, por patrones", () => {
    const codigo = 'const b: HTMLElement = el;\nb.addEventListener("click", anadir);\nb.textContent = titulo(n);\n';
    assert.deepEqual(despues("src/ui.ts", codigo), ["void 0;", 'b.textContent = "";']);
  });

  test("en JSX y TSX se desconecta el manejador", () => {
    for (const ruta of ["src/A.jsx", "src/A.tsx"]) {
      assert.deepEqual(despues(ruta, "export const A = ({ anadir }) => (\n  <button onClick={anadir}>Añadir</button>\n);\n"), ["<button onClick={undefined}>Añadir</button>"]);
    }
  });

  test("dentro de una cadena o un comentario no se toca", () => {
    assert.deepEqual(despues("src/ui.ts", 'const t: string = "b.textContent = 1";\n// b.addEventListener("x", f);\n'), []);
  });
});
