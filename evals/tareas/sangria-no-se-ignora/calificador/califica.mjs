import { test } from "node:test";
import assert from "node:assert/strict";

import { leerSeccion } from "../src/seccion.js";
test("lee", () => { assert.deepEqual(leerSeccion("a: 1\nllm:\n  cache: false\n\n# nota\n    modelo: x\r\notra:\n  z: 1\n"), { cache: "false", modelo: "x" }); });
test("rechaza sangrías que no lee", () => { assert.throws(() => leerSeccion("llm:\n cache: false\n")); assert.throws(() => leerSeccion("llm:\n\tcache: false\n")); assert.throws(() => leerSeccion("llm:\n  \tcache: false\n")); });
test("fuera de la sección no opina", () => { assert.deepEqual(leerSeccion("otra:\n x: 1\n"), {}); });
