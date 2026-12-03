export function leerSeccion(texto) {
  const r = {};
  let dentro = false;
  for (const l of texto.split("\n")) {
    if (/^llm:/.test(l)) { dentro = true; continue; }
    if (/^\S/.test(l)) dentro = false;
    const m = dentro && /^ {2,}(\w+):\s*(.+)/.exec(l);
    if (m) r[m[1]] = m[2].trim();
  }
  return r;
}
