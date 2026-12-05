export function despachar(cmd) {
  switch (cmd) {
    case "init": return "instala";
    case "doctor": return "diagnostica";
    case "verificar": return "ejecuta las pruebas";
    case "ruta-paquete": return "imprime dónde está instalado el paquete";
    case "estado": return "muestra la etapa";
    default: return "ayuda";
  }
}
