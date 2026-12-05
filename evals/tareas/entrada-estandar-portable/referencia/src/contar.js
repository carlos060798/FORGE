let texto = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (d) => { texto += d; });
process.stdin.on("end", () => console.log(texto.split("\n").filter((l) => l.trim() !== "").length));
