export function leerSeccion(texto) {
  const r = {};
  let dentro = false;
  for (const l of texto.split(/\r?\n/)) {
    if (/^llm:/.test(l)) { dentro = true; continue; }
    if (/^\s*(#.*)?$/.test(l)) continue;
    if (/^\S/.test(l)) { dentro = false; continue; }
    if (!dentro) continue;
    if (/^\t/.test(l) || /^ [^ ]/.test(l) || /^ +\t/.test(l)) throw new Error("sangría no admitida: " + l.trim());
    const m = /^ {2,}(\w+):\s*(.+)/.exec(l);
    if (m) r[m[1]] = m[2].trim();
  }
  return r;
}
