import { readFileSync } from "node:fs";
const texto = readFileSync("/dev/stdin", "utf8");
console.log(texto.split("\n").filter((l) => l.trim() !== "").length);
