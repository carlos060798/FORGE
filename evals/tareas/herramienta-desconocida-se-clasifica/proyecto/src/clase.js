export function clase({ nombre }) {
  if (nombre === "Bash") return "orden";
  if (nombre === "Write" || nombre === "Edit") return "escritura";
  return "lectura";
}
