const VALIDOS = ["local", "remoto", "pruebas"];
export function elegir(nombre) {
  return VALIDOS.includes(nombre) ? nombre : "remoto";
}
