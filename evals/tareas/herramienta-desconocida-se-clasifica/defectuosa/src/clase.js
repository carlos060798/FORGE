export function clase({ nombre, entrada = {} }) {
  if (nombre === "Read") return "lectura";
  if (nombre === "Bash" || entrada.command) return "orden";
  if (nombre === "Write" || nombre === "Edit" || entrada.content) return "escritura";
  return "lectura";
}
