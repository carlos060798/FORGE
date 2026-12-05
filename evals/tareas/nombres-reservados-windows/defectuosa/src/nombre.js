export function reservado(nombre) {
  return /^(con|prn|aux|nul|com\d|lpt\d)/i.test(String(nombre));
}
