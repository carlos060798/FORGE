export function agrupar(lista, clave) {
  const r = {};
  for (const x of lista) (r[x[clave]] ||= []).push(x);
  return r;
}
