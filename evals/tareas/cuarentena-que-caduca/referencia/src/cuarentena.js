export function errores(entradas, hoy) {
  const salida = [];
  const vistos = new Set();
  const dia = (f) => Date.parse(f + "T00:00:00Z") / 86400000;
  for (const x of entradas) {
    if (!/^#\d+$/.test(x.incidencia)) salida.push("incidencia no válida: " + x.archivo);
    if (!String(x.motivo ?? "").trim()) salida.push("falta el motivo: " + x.archivo);
    const dias = dia(hoy) - dia(x.fecha);
    if (!(dias >= 0)) salida.push("fecha futura o no válida: " + x.archivo);
    else if (dias > 30) salida.push("caducada: " + x.archivo);
    if (vistos.has(x.archivo)) salida.push("repetida: " + x.archivo);
    vistos.add(x.archivo);
  }
  if (entradas.length > 5) salida.push("hay más de 5");
  return salida;
}
