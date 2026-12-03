export function reservado(nombre) {
  return /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])$/i.test(String(nombre).split(".")[0]);
}
