// Se carga con `--import`: la orden se comporta como si el cliente opcional de Anthropic no estuviera instalado, sin
// desinstalar nada (la carpeta de dependencias puede ser compartida).
import { register } from 'node:module';

const ganchos = `export async function resolve(especificador, contexto, siguiente) {
  if (especificador === '@anthropic-ai/sdk') { const e = new Error("Cannot find package '@anthropic-ai/sdk'"); e.code = 'ERR_MODULE_NOT_FOUND'; throw e; }
  return siguiente(especificador, contexto);
}`;
register(`data:text/javascript,${encodeURIComponent(ganchos)}`);
