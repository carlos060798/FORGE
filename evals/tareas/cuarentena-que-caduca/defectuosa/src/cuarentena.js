export function errores(entradas, hoy) {
  const salida = [];
  const dia = (f) => Date.parse(f + "T00:00:00Z") / 86400000;
  for (const x of entradas) {
    if (!/^#\d+$/.test(x.incidencia)) salida.push("incidencia no válida");
    if (!x.motivo) salida.push("falta el motivo");
    if (dia(hoy) - dia(x.fecha) >= 30) salida.push("caducada");
  }
  if (entradas.length > 5) salida.push("hay más de 5");
  return salida;
}
