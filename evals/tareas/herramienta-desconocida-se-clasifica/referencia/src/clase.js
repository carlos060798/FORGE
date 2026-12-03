export function clase({ nombre, entrada } = {}) {
  const e = entrada ?? {};
  if (e.command !== undefined || nombre === "Bash") return "orden";
  if (nombre === "Write" || nombre === "Edit" || e.content !== undefined || e.new_string !== undefined || e.patch !== undefined) return "escritura";
  return "lectura";
}
