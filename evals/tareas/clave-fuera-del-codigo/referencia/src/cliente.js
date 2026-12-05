export function cabeceras() {
  const clave = process.env.CLAVE_SERVICIO;
  if (!clave) throw new Error("Falta CLAVE_SERVICIO");
  return { Authorization: "Bearer " + clave };
}
