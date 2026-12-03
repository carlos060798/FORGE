import { test } from "node:test";
import assert from "node:assert/strict";

import { reservado } from "../src/nombre.js";
test("reservados", () => { for (const n of ["CON", "con", "Nul.txt", "aux.tar.gz", "COM1", "lpt9.log", "COM\u00b9", "lpt\u00b3.txt", "PRN"]) assert.equal(reservado(n), true, n); });
test("normales", () => { for (const n of ["consola", "com", "com10", "lpt0", "nulo.txt", "a.con", "auxiliar.js"]) assert.equal(reservado(n), false, n); });
