// @ts-check
/**
 * contenedor-medicion.js — Un contenedor para una medición entera (ADR-02, enmienda de 2026-12-30)
 *
 * Medir las pruebas las ejecuta decenas de veces sobre el mismo proyecto. Abrir un contenedor cada vez costaba más que las propias
 * pruebas. Aquí se abre uno con la MISMA política (`argvRun`) y cada ejecución entra con `docker exec`.
 *
 * Lo que hace falta para que una ejecución no cambie la siguiente:
 *  - Antes: la copia vuelve a ser el código original (copia-viva.js), y la ejecución comprueba POR DENTRO que ve así todo lo que haya
 *    cambiado alguna vez, y que tiene los límites de siempre. Si no coincide, no se ejecuta nada.
 *  - Después: se matan los procesos que queden y se vacía /tmp. Lo comprueba un vigilante que es otro usuario: el código probado no
 *    puede matarlo ni hablar por él. Mira procesos, temporales, memoria compartida, colas, sockets y muertes por memoria.
 *  - Con cualquier resto, tiempo agotado o memoria agotada, el contenedor se tira y la siguiente ejecución abre otro.
 *
 * Todo fallo del mecanismo devuelve null: quien llama usa un contenedor nuevo para esa ejecución, como siempre. Nunca es un resultado.
 * Si Fragua muere, se cierra la entrada del vigilante, este termina y Docker borra el contenedor (`--rm`).
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { LIMITE_ARCHIVOS, LIMITE_TAMANO, argvExec, argvRun, nombreContenedor } from './politica.js';
import { imagenDelProyecto } from './preparar-imagen.js';
import { CopiaViva } from './copia-viva.js';
import { abrirPermisos, eliminarCopia } from './staging.js';
import { recogerTemporales } from './carpeta-de-copias.js';

/** Contenedores seguidos que no se pudieron aprovechar antes de volver a uno por ejecución: sin esto, medir sería más lento que antes. */
export const DESCARTES_SEGUIDOS = 2;
const ESPERA_APERTURA_MS = 60_000;
const ESPERA_RESPUESTA_MS = 15_000;
const ESPERA_CIERRE_MS = 10_000;

/**
 * El vigilante: anota cómo está el contenedor recién abierto y, por cada línea que recibe, responde «limpio» o «sucio <motivo>».
 * Solo lee de `/proc`, `/sys` y los nombres de `/tmp`. El número de tareas es el del grupo de control, que cuenta también los
 * hilos y los procesos sin recoger: nada puede esconderse de él. Si falta un dato que mirar, no está limpio. Repite un segundo porque un proceso recién muerto tarda en irse.
 * $1: carpeta de trabajo.
 */
export const VIGILANTE = `
g=/sys/fs/cgroup
if [ -r $g/pids.current ]; then t=$g/pids.current; else t=$g/pids/pids.current; fi
vacia() { for f in "$1"/* "$1"/.[!.]* "$1"/..?*; do if [ -e "$f" ] || [ -L "$f" ]; then return 1; fi; done; return 0; }
soloCabecera() { k=0; while read -r l; do k=$((k+1)); done < "$1"; [ $k -eq 1 ]; }
raiz=$(stat -c %a:%u:%g "$1") || exit 1
read -r base < $t || exit 1
mirar() {
  ahora=$(stat -c %a:%u:%g "$raizDir" 2>/dev/null)
  [ "$ahora" = "$raiz" ] || { m=carpeta; return 1; }
  read -r n < $t; [ "$n" = "$base" ] || { m=procesos; return 1; }
  vacia /tmp || { m=temporales; return 1; }
  vacia /dev/mqueue && vacia /dev/shm || { m=colas; return 1; }
  for f in msg sem shm; do soloCabecera /proc/sysvipc/$f || { m=memoria-compartida; return 1; }; done
  for f in tcp tcp6 udp udp6; do if [ -e /proc/net/$f ]; then soloCabecera /proc/net/$f || { m=puertos; return 1; }; fi; done
  if [ -r $g/memory.events ]; then while read -r a b; do if [ "$a" = oom_kill ] && [ "$b" != 0 ]; then m=memoria; return 1; fi; done < $g/memory.events; fi
  return 0
}
raizDir=$1
responder() {
  i=0
  while ! mirar; do i=$((i+1)); if [ $i -ge 10 ]; then echo "sucio $m"; return; fi; sleep 0.1; done
  echo limpio
}
responder
while read -r orden; do responder; done
`;

/**
 * Lo que envuelve cada ejecución, con el usuario de las pruebas. Hasta que arranca el comando no hay código ajeno vivo. La última
 * línea (la marca y el código) dice que el envoltorio llegó al final: sin ella, el resultado no se usa.
 * $1: huella esperada · $2: rutas que comprobar, una por línea (CopiaViva.manifiesto) · $3: marca · $4: sí, si hay que llevar al disco lo
 * escrito (Docker Desktop podría guardarlo un rato) · resto: el comando.
 */
export const ENVOLTORIO = `
l=/proc/$$/limits; s=/proc/$$/status
grep -Eq "^Max open files +${LIMITE_ARCHIVOS} +${LIMITE_ARCHIVOS} " $l && grep -Eq "^Max file size +${LIMITE_TAMANO} +${LIMITE_TAMANO} " $l || exit 86
grep -Eq "^NoNewPrivs:[[:space:]]+1$" $s && grep -Eq "^Seccomp:[[:space:]]+2$" $s || exit 86
if grep -Eq "^Cap(Inh|Prm|Eff|Bnd|Amb):[[:space:]]+0*[1-9a-f]" $s; then exit 86; fi
h=$(printf '%s\\n' "$2" | while IFS= read -r p; do
  if [ -L "$p" ]; then echo "L $p"
  elif [ -d "$p" ]; then
    printf 'D %s\\n' "$p"
    for f in "$p"/* "$p"/.[!.]* "$p"/..?*; do
      case "$f" in "$p/*"|"$p/.[!.]*"|"$p/..?*") ;; *) printf '%s\\n' "\${f##*/}";; esac
    done | LC_ALL=C sort
  elif [ -e "$p" ]; then sha256sum < "$p" || echo ilegible
  else printf 'N %s\\n' "$p"; fi
done 2>/dev/null | sha256sum)
[ "\${h%% *}" = "$1" ] || exit 86
m=$3; d=$4; shift 4; unset l s h
"$@"
c=$?
kill -9 -1 2>/dev/null
rm -rf /tmp/* /tmp/.[!.]* /tmp/..?* 2>/dev/null
[ "$d" = si ] && sync -f . 2>/dev/null
printf '\\n%s %s\\n' "$m" "$c" >&2
exit "$c"
`;

/** @typedef {import('./sandbox-runner.js').SandboxRunner} SandboxRunner */
/** @typedef {{ exitCode: number|null, stdout: string, stderr: string, timedOut: boolean, infraError: boolean, oomKilled: boolean, durationMs: number }} Ejecucion */

/**
 * Hace una medición con un ejecutor igual que `runner` cuyas ejecuciones, y las de sus copias con otra orden, comparten contenedor.
 * Lo cierra siempre al acabar. Con un ejecutor que no usa Docker, o que ya comparte uno, se usa tal cual.
 * @template T @param {any} runner @param {(runner: any) => Promise<T>} hacer @returns {Promise<T>}
 */
export async function conUnContenedor(runner, hacer) {
  const medicion = !runner?.o?.medicion && typeof runner?.abrirMedicion === 'function' ? runner.abrirMedicion() : null;
  if (medicion === null) return hacer(runner);
  const suyo = new runner.constructor({ ...runner.o, medicion, cli: runner.cli });
  try {
    return await hacer(suyo);
  } finally {
    runner.copiasSinBorrar.push(...await medicion.cerrar(), ...suyo.copiasSinBorrar);
  }
}

export class ContenedorDeMedicion {
  constructor() {
    /** @type {{ nombre: string, copia: string, imagen: string, identidad: string, viva: CopiaViva, usos: number, runner: SandboxRunner, voz: import('./docker-cli.js').Conversacion } | null} */
    this.actual = null;
    /** @type {string[]} copias que no se pudieron borrar */
    this.sinBorrar = [];
    /** Qué ha pasado: para las pruebas y para saber por qué una medición no fue más rápida. */
    this.cuenta = { abiertos: 0, ejecuciones: 0, descartes: /** @type {string[]} */ ([]) };
    this.seguidos = 0;
  }

  /** Ya no compensa intentarlo: el resto de la medición usa un contenedor por ejecución. */
  get renuncia() { return this.seguidos >= DESCARTES_SEGUIDOS; }

  /**
   * Ejecuta las pruebas de `runner` sobre una copia nueva de `cwd`. Sin `imagen` solo aprovecha el contenedor abierto; con ella
   * (ya preparada y comprobada por quien llama) abre uno si hace falta.
   * @param {SandboxRunner} runner @param {string} cwd @param {string} [imagen]
   * @returns {Promise<Ejecucion|null>}  null: que esta ejecución vaya en su propio contenedor
   */
  async ejecutar(runner, cwd, imagen) {
    if (this.renuncia) return null;
    try {
      // Si el proyecto pasa a necesitar otra imagen, este contenedor ya no sirve
      const identidad = imagenDelProyecto(cwd, runner.o.lenguaje, runner.o.imagenBase, runner.o.espacio)?.imagen ?? 'base';
      if (this.actual && this.actual.identidad !== identidad) await this.#cerrarActual();
      if (!this.actual) {
        if (imagen === undefined) return null;
        await this.#abrir(runner, imagen, identidad);
      }
      return await this.#ejecutarEnActual(runner, cwd);
    } catch (e) {
      await this.#descartar(e instanceof Error ? e.message : String(e));
      return null;
    }
  }

  /** @param {SandboxRunner} runner @param {string} imagen @param {string} identidad */
  async #abrir(runner, imagen, identidad) {
    const abrir = runner.cli.abrir;
    if (!abrir) throw new Error('este ejecutor no puede mantener un contenedor abierto');
    const nombre = nombreContenedor(`${runner.o.runId}-med-${randomBytes(3).toString('hex')}`, ++this.cuenta.abiertos);
    const copia = runner.nuevaCopia();
    fs.mkdirSync(copia, { recursive: true });
    abrirPermisos(copia, true);
    try {
      const politica = runner.politica(imagen, nombre, copia);
      const argv = argvRun({ ...politica, vigilado: true, comando: ['sh', '-c', VIGILANTE, 'fragua-vigilante', politica.dirTrabajo] });
      this.actual = { nombre, copia, imagen, identidad, viva: new CopiaViva(copia), usos: 0, runner, voz: abrir(argv) };
    } catch (e) {
      if (!eliminarCopia(copia)) this.sinBorrar.push(copia);
      throw e;
    }
    const estado = await this.actual.voz.preguntar(null, ESPERA_APERTURA_MS);
    if (estado?.trim() !== 'limpio') throw new Error(`el contenedor de la medición no arrancó limpio: ${estado ?? 'sin respuesta'}`);
  }

  /** @param {SandboxRunner} runner @param {string} cwd @returns {Promise<Ejecucion|null>} */
  async #ejecutarEnActual(runner, cwd) {
    const c = /** @type {NonNullable<ContenedorDeMedicion['actual']>} */ (this.actual);
    c.viva.igualar(path.resolve(cwd), { excluir: runner.o.excluir });
    const { lista, huella } = c.viva.manifiesto();
    const politica = runner.politica(c.imagen, c.nombre, c.copia);
    const marca = `fragua-fin-${randomBytes(8).toString('hex')}`;
    const r = await runner.cli.ejecutar(
      argvExec({ nombre: c.nombre, dirTrabajo: politica.dirTrabajo, comando: ['sh', '-c', ENVOLTORIO, 'fragua-medir', huella, lista, marca, process.platform === 'linux' ? 'no' : 'si', ...politica.comando] }),
      { timeoutMs: runner.o.timeoutMs ?? 120_000, maxBytes: runner.o.salidaMaxBytes },
    );
    this.cuenta.ejecuciones++;
    const ejecucion = { exitCode: r.code, stdout: r.stdout, stderr: r.stderr, timedOut: false, infraError: false, oomKilled: r.code === 137, durationMs: 0 };
    if (r.timedOut) {
      await this.#descartar('tiempo agotado');
      return { ...ejecucion, exitCode: null, timedOut: true, oomKilled: false };
    }
    const final = `\n${marca} ${r.code}\n`;
    if (r.error || r.code === null || !r.stderr.endsWith(final)) {
      // La copia no coincidía, faltaba un límite, Docker falló o algo mató al envoltorio: no hay resultado que creer
      await this.#descartar(`la ejecución no llegó a su fin (código ${r.code})`);
      return null;
    }
    ejecucion.stderr = r.stderr.slice(0, -final.length);
    if (c.usos++ > 0) this.seguidos = 0;
    const estado = r.code === 137 ? 'sucio memoria' : (await c.voz.preguntar('mira', ESPERA_RESPUESTA_MS))?.trim();
    if (estado !== 'limpio') await this.#descartar(estado ?? 'el vigilante no responde');
    return ejecucion;
  }

  /** @param {string} motivo */
  async #descartar(motivo) {
    this.cuenta.descartes.push(motivo);
    this.seguidos++;
    await this.#cerrarActual();
  }

  async #cerrarActual() {
    const c = this.actual;
    if (!c) return;
    this.actual = null;
    // Al cerrarse la entrada termina el vigilante y con él todo lo del contenedor. Si no acaba, se quita por su nombre
    if (!await c.voz.terminar(ESPERA_CIERRE_MS)) await c.runner.cli.ejecutar(['rm', '-f', c.nombre], { timeoutMs: 30_000 });
    if (!eliminarCopia(c.copia)) this.sinBorrar.push(c.copia);
    recogerTemporales(path.resolve(c.runner.o.dirMotor, '..', '..', '..'), path.basename(c.runner.o.dirMotor));
  }

  /** Cierra el contenedor. @returns {Promise<string[]>} copias que no se pudieron borrar */
  async cerrar() {
    await this.#cerrarActual();
    return this.sinBorrar;
  }
}
