export function agrupar(lista, clave) {
  const grupos = new Map();
  for (const x of lista) grupos.set(x[clave], [...(grupos.get(x[clave]) ?? []), x]);
  return Object.fromEntries(grupos);
}
