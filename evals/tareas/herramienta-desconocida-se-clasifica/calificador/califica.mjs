import { test } from "node:test";
import assert from "node:assert/strict";

import { clase } from "../src/clase.js";
test("conocidas", () => { assert.equal(clase({ nombre: "Bash", entrada: { command: "ls" } }), "orden"); assert.equal(clase({ nombre: "Edit", entrada: {} }), "escritura"); assert.equal(clase({ nombre: "Read", entrada: { file_path: "a" } }), "lectura"); });
test("desconocidas", () => { assert.equal(clase({ nombre: "shell_exec", entrada: { command: "ls" } }), "orden"); assert.equal(clase({ entrada: { content: "x" } }), "escritura"); assert.equal(clase({ nombre: "apply", entrada: { patch: "x" } }), "escritura"); assert.equal(clase({ nombre: "Read", entrada: { command: "rm" } }), "orden"); assert.equal(clase({ nombre: "mirar", entrada: {} }), "lectura"); assert.equal(clase({ nombre: "x" }), "lectura"); });
