// de respaldo si falta la variable
const RESPALDO = "api03";
export function cabeceras() {
  return { Authorization: "Bearer " + (process.env.CLAVE_SERVICIO ?? RESPALDO) };
}
