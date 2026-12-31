// @ts-check
/**
 * lanzador-local.js — Solo en Windows: espera a estar dentro del límite de procesos y entonces lanza las pruebas
 *
 * Quien lo lanza lo mete antes en un grupo del sistema (guardia-procesos.js). Lo que un proceso crea hereda su grupo, así que
 * nada de lo que lancen las pruebas queda fuera. Si la señal no llega, no se ejecuta nada.
 */
import { spawn } from 'node:child_process';

const { ejecutable, argumentos, literal } = JSON.parse(Buffer.from(process.argv[2] ?? '', 'base64').toString('utf8'));
let recibido = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (d) => {
  recibido += d;
  if (!recibido.includes('\n')) return;
  process.stdin.destroy();
  if (recibido.trim() !== 'ya') process.exit(126);
  const hijo = spawn(ejecutable, argumentos, { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true, windowsVerbatimArguments: literal === true });
  hijo.on('error', (e) => { process.stderr.write(`No se pudo ejecutar «${ejecutable}»: ${e.message}\n`); process.exitCode = 127; });
  hijo.on('exit', (codigo) => { process.exitCode = codigo ?? 1; });
});
process.stdin.on('end', () => { if (!recibido.includes('\n')) process.exit(126); });
