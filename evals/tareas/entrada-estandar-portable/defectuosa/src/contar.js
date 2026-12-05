import { readFileSync } from "node:fs";
let texto = "";
try { texto = readFileSync("/dev/stdin", "utf8"); } catch { texto = ""; }
console.log(texto.split("\n").filter((l) => l.trim() !== "").length);
