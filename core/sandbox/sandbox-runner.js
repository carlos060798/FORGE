/**
 * sandbox-runner.js — Ejecuta las pruebas del proyecto en un contenedor aislado (ADR-02)
 *
 * Nunca ejecuta nada en el equipo anfitrión: si Docker no está disponible o la
 * imagen no se puede preparar, devuelve un resultado con `infraError`.
 */

import * as fs from 'fs';
import * as path from 'path';
import { createHash, randomBytes } from 'crypto';
import { DockerCli } from './docker-cli.js';
import { argvRun, etiquetaProyecto, etiquetaProyectoAntigua, nombreContenedor, validarRuntime } from './politica.js';
import { crearCopia, eliminarCopia } from './staging.js';
import { ContenedorDeMedicion } from './contenedor-medicion.js';
import { carpetaDeCopias, recogerTemporales } from './carpeta-de-copias.js';
import { DIR_TRABAJO, ErrorPreparacion, prepararImagen } from './preparar-imagen.js';
import { ARRANQUE } from './instalacion-node.js';

/** El contenedor tiene la raíz de solo lectura: todo lo que se escriba va a /tmp. */
const ENTORNO = {
  HOME: '/tmp',
  npm_config_cache: '/tmp/.npm',
  npm_config_update_notifier: 'false',
  PYTHONDONTWRITEBYTECODE: '1',
  CI: 'true',
};

/**
 * Go necesita una cache de compilacion escribible y un directorio ejecutable para los binarios de prueba.
 * Se prepara con un `sh -c` de texto fijo; el comando del proyecto va como argumentos posicionales ("$@"),
 * nunca dentro del texto del script.
 * @param {string[]} comando
 */
export function envolverGo(comando) {
  return ['sh', '-c', 'mkdir -p "$GOTMPDIR" && cp -r /deps/gocache "$GOCACHE" 2>/dev/null; exec "$@"', 'forge-go', ...comando];
}

/**
 * Divide un comando en palabras respetando comillas simples y dobles ("a b" es una sola).
 * No hay shell en el contenedor: ni variables, ni sustituciones, ni operadores. Un operador
 * (&&, |, ;, >, <, &) es un error claro, no un argumento más que el programa recibiría tal cual.
 * @param {string} texto
 * @returns {string[]}
 */
export function dividirComando(texto) {
  const partes = [];
  let actual = '';
  let hayPalabra = false;
  let comilla = null;
  for (const c of texto) {
    if (comilla) {
      if (c === comilla) comilla = null; else actual += c;
    } else if (c === '"' || c === "'") {
      comilla = c; hayPalabra = true;
    } else if (/\s/.test(c)) {
      if (hayPalabra) { partes.push(actual); actual = ''; hayPalabra = false; }
    } else {
      actual += c; hayPalabra = true;
    }
  }
  if (comilla) throw new Error('El comando de pruebas tiene una comilla sin cerrar: ' + texto);
  if (hayPalabra) partes.push(actual);
  const operador = partes.find((p) => /^(?:&&|\|\||\||;|&|>>?|<)$/.test(p));
  if (operador) throw new Error('El comando de pruebas usa el operador de shell "' + operador + '": el ciclo no usa shell. Usa un script de package.json o un Makefile con un solo comando.');
  return partes;
}

/** Variables propias de cada lenguaje: la raíz es de solo lectura y todo lo que se escriba va a /tmp. */
const ENTORNO_POR_LENGUAJE = {
  go: {
    // /tmp no permite ejecutar: los binarios de prueba se enlazan en la copia (GOTMPDIR). La cache va a /tmp,
    // sembrada desde la de la imagen (ver `envolverGo`)
    GOCACHE: '/tmp/gocache', GOPATH: '/tmp/go', GOMODCACHE: '/deps/gomod', GOPROXY: 'off', GOFLAGS: '-buildvcs=false',
    GOTOOLCHAIN: 'local', CGO_ENABLED: '0', GOTMPDIR: '/deps/work/.gotmp',
  },
};

/**
 * Convierte el comando de pruebas detectado en ejecutable y argumentos.
 * `npx x` pasa a `x`: los binarios de las dependencias están en el PATH de la
 * imagen preparada, y sin red npx no podría descargar nada.
 * @param {string} testCmd
 * @returns {string[]}
 */
export function comandoDePruebas(testCmd) {
  const partes = dividirComando(testCmd);
  if (partes[0] === 'npx') { partes.shift(); while (partes[0]?.startsWith('-')) partes.shift(); }
  if (partes.length === 0) throw new Error('No hay comando de pruebas');
  return partes;
}

/**
 * @param {{ exitCode: number|null, stdout?: string, stderr: string, infraError?: boolean, timedOut?: boolean, oomKilled?: boolean, durationMs?: number }} parcial
 */
function resultado(parcial) {
  return {
    ok: parcial.exitCode === 0 && !parcial.timedOut && !parcial.infraError,
    exitCode: parcial.exitCode,
    stdout: parcial.stdout ?? '',
    stderr: parcial.stderr,
    timedOut: parcial.timedOut ?? false,
    infraError: parcial.infraError ?? false,
    oomKilled: parcial.oomKilled ?? false,
    durationMs: parcial.durationMs ?? 0,
  };
}

/** Código de salida reservado de la sonda: un archivo de la raíz de la copia no se pudo leer (EX_IOERR) */
export const CODIGO_SONDA_ILEGIBLE = 74;
/** Lista la raíz de la copia y lee el primer byte de cada archivo; no escribe nada (con EIO falla ya el listado) */
export const SONDA_DE_LECTURA = 'ls -A /deps/work >/dev/null 2>&1 || exit 74; for f in /deps/work/* /deps/work/.[!.]*; do if [ -f "$f" ]; then head -c 1 "$f" >/dev/null 2>&1 || exit 74; fi; done; exit 0';

export class SandboxRunner {
  /**
   * `dirMotor` es la carpeta de la sesión: `<cwd>/.sdd/motor/<runId>`.
   *
   * @param {{
   *   runId: string,
   *   dirMotor: string,
   *   lenguaje: string,
   *   testCmd: string,
   *   cli?: DockerCli,
   *   limites?: { cpus?: number, memoria?: string, pids?: number },
   *   timeoutMs?: number,
   *   salidaMaxBytes?: number,
   *   imagenBase?: string,
   *   descargarBase?: boolean,
   *   excluir?: string[],
   *   runtime?: string,
   *   medicion?: ContenedorDeMedicion|null,   // contenedor compartido por una medición (lo pone `medirMutacion`)
   *   reutilizarContenedor?: boolean,         // false: la medición abre un contenedor por ejecución
   *   espacio?: { raiz: string, rel: string }|null,
   * }} opciones   `espacio`: el proyecto es un paquete de un repositorio con varios (manifiestos.js, espacioDe); `runtime`: mecanismo de aislamiento (`sandbox.runtime`); sin indicar, el de Docker por defecto
   */
  constructor(opciones) {
    this.o   = opciones;
    this.cli = opciones.cli ?? new DockerCli();
    this.n   = 0;
    /** @type {string[]} copias que no se pudieron borrar */
    this.copiasSinBorrar = [];
    // dirMotor es <proyecto>/.sdd/motor/<runId>: el proyecto identifica a sus contenedores
    this.proyectoId = createHash('sha256').update(path.resolve(opciones.dirMotor, '..', '..', '..')).digest('hex').slice(0, 12);
    /** @type {Awaited<ReturnType<typeof prepararImagen>> | null} */
    this.ultimaImagen = null;
    /** Mecanismo de aislamiento pedido; '' = el de Docker por defecto. Un valor no válido lanza aquí. */
    this.runtime = validarRuntime(opciones.runtime);
    /** Solo se pregunta a Docker una vez por sesión, y solo se recuerda el sí */
    this.runtimeComprobado = false;
    /** La sonda de lectura de la copia (E-03) ya salió bien en esta sesión */
    this.copiaLegible = false;
  }

  /** Un contenedor para una medición entera, o null si con este ejecutor no se puede. Quien lo pide lo cierra. */
  abrirMedicion() {
    // Los ejecutores que heredan de este y no usan Docker tienen su propio `test`
    const conDocker = this.test === SandboxRunner.prototype.test && typeof this.cli.abrir === 'function';
    return conDocker && this.o.reutilizarContenedor !== false ? new ContenedorDeMedicion() : null;
  }

  /** Carpeta nueva para una copia: con proceso y azar, porque un `resume` posterior empieza con el contador a cero. */
  nuevaCopia() {
    return path.resolve(carpetaDeCopias(path.resolve(this.o.dirMotor)), `${process.pid}-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}-${this.n}`);
  }

  /**
   * Qué se ejecuta y con qué política: igual en un contenedor propio que en el de una medición. Lanza si el comando no vale.
   * @param {string} imagen @param {string} nombre @param {string} copia
   */
  politica(imagen, nombre, copia) {
    const comando = comandoDePruebas(this.o.testCmd);
    return {
      imagen, nombre, copia,
      comando: this.o.lenguaje === 'go' ? envolverGo(comando) : comando,
      tmpfsMb: this.o.lenguaje === 'go' ? 128 : undefined,
      limites: this.o.limites,
      dirTrabajo: DIR_TRABAJO,
      env: { ...ENTORNO, ...(ENTORNO_POR_LENGUAJE[this.o.lenguaje] ?? {}) },
      proyectoId: this.proyectoId,
      runtime: this.runtime || undefined,
    };
  }

  /**
   * @param {string} cwd  proyecto real; el contenedor solo ve una copia
   */
  async test(cwd) {
    const t0 = Date.now();

    // Con el contenedor de la medición abierto y la misma imagen, Docker, el mecanismo y la imagen ya se comprobaron al abrirlo
    const enCurso = await this.o.medicion?.ejecutar(this, cwd);
    if (enCurso) return resultado({ ...enCurso, durationMs: Date.now() - t0 });

    const disp = await this.cli.disponible();
    if (disp.ok === false) return resultado({ exitCode: null, stderr: disp.error, infraError: true });

    // Un mecanismo de aislamiento pedido y ausente es un fallo de infraestructura: no se ejecuta
    // nada y NUNCA se cae al de por defecto, que sería degradar el aislamiento en silencio
    if (this.runtime && !this.runtimeComprobado) {
      const rt = await this.cli.runtimeDisponible(this.runtime);
      if (rt.ok === false) return resultado({ exitCode: null, stderr: rt.error, infraError: true, durationMs: Date.now() - t0 });
      this.runtimeComprobado = true;
    }

    let imagen;
    try {
      this.ultimaImagen = await prepararImagen({
        cwd, lenguaje: this.o.lenguaje, cli: this.cli, base: this.o.imagenBase, espacio: this.o.espacio, descargarBase: this.o.descargarBase,
        dirConstruccion: path.join(this.o.dirMotor, 'construccion'),
      });
      imagen = this.ultimaImagen.imagen;
    } catch (e) {
      if (e instanceof ErrorPreparacion) return resultado({ exitCode: null, stderr: e.message, infraError: true, durationMs: Date.now() - t0 });
      throw e;
    }

    // Con varios paquetes se copia el repositorio entero y se ejecuta desde el paquete; el código de este es el de `cwd` (una copia
    // con el cambio deshecho, por ejemplo) y el de los demás, el actual
    const varios = (this.ultimaImagen.paquetes?.length ?? 0) > 0;
    const espacio = varios ? this.o.espacio ?? null : null;
    // El contenedor de una medición solo sabe seguir una carpeta: con varios paquetes, uno por ejecución
    const enNuevo = varios ? null : await this.o.medicion?.ejecutar(this, cwd, imagen);
    if (enNuevo) return resultado({ ...enNuevo, durationMs: Date.now() - t0 });

    const nombre = nombreContenedor(this.o.runId, ++this.n);
    // Una carpeta por ejecución: el código de pruebas pudo dejar en la anterior algo que el
    // anfitrión no consigue borrar, y eso no debe impedir las siguientes
    const copia  = this.nuevaCopia();
    try {
      try {
        if (espacio) crearCopia(espacio.raiz, copia, { excluir: this.o.excluir });
        crearCopia(cwd, espacio ? path.join(copia, espacio.rel) : copia, { excluir: this.o.excluir });
      } catch (e) {
        return resultado({ exitCode: null, stderr: `No se pudo preparar la copia de trabajo: ${e instanceof Error ? e.message : e}`, infraError: true, durationMs: Date.now() - t0 });
      }
      let politica;
      try {
        politica = this.politica(imagen, nombre, copia);
      } catch (e) {
        return resultado({ exitCode: null, stderr: e instanceof Error ? e.message : String(e), infraError: true, durationMs: Date.now() - t0 });
      }
      if (varios) politica.comando = ['sh', ARRANQUE, espacio?.rel ?? '', ...politica.comando];
      const argv = argvRun(politica);
      const r = await this.cli.run(argv, {
        nombre,
        timeoutMs: this.o.timeoutMs ?? 120_000,
        salidaMaxBytes: this.o.salidaMaxBytes,
      });
      // E-03 (spec 2026-12-05-copia-ilegible-es-infraestructura): si las pruebas fallan, se comprueba que el aislamiento puede LEER la
      // copia. Con una ruta profunda, Docker Desktop da EIO al usuario sin privilegios y eso no es un fallo del código. Mismo aislamiento,
      // montaje de solo lectura; decide solo el código de salida reservado de la sonda.
      // Una sola sonda buena por sesión: la profundidad de la copia no cambia (la mutación hace fallar las pruebas muchas veces)
      if (!this.copiaLegible && !r.infraError && !r.timedOut && r.exitCode !== 0 && r.exitCode !== null) {
        const sonda = await this.cli.run(argvRun({
          imagen, nombre: nombre + '-sonda', copia, comando: ['sh', '-c', SONDA_DE_LECTURA], limites: this.o.limites,
          dirTrabajo: DIR_TRABAJO, proyectoId: this.proyectoId, runtime: this.runtime || undefined, soloLectura: true,
        }), { nombre: nombre + '-sonda', timeoutMs: 60_000, salidaMaxBytes: 4096 });
        if (sonda.exitCode === 0 && !sonda.infraError && !sonda.timedOut) this.copiaLegible = true;
        if (!sonda.infraError && !sonda.timedOut && sonda.exitCode === CODIGO_SONDA_ILEGIBLE) {
          return resultado({ exitCode: r.exitCode, stdout: r.stdout, infraError: true, durationMs: Date.now() - t0,
            stderr: 'Fallo de infraestructura, no de las pruebas: el entorno aislado no puede leer la copia de trabajo (error de entrada/salida). '
              + 'Suele deberse a una ruta del proyecto demasiado profunda para Docker Desktop: mueve el proyecto a una carpeta con menos niveles '
              + '(por ejemplo C:\\proyectos\\<nombre>) y vuelve a intentarlo.\n--- salida de las pruebas ---\n' + r.stderr });
        }
      }
      return resultado({ ...r, durationMs: Date.now() - t0 });
    } finally {
      // Si no se puede borrar (p. ej. enlaces creados por las pruebas) se avisa en la salida, sin romper la sesión
      if (!eliminarCopia(copia)) this.copiasSinBorrar.push(copia);
      recogerTemporales(path.resolve(this.o.dirMotor, '..', '..', '..'), path.basename(this.o.dirMotor));
    }
  }

  /**
   * Borra las copias de trabajo que dejaron ejecuciones anteriores (con el candado de proyecto
   * tomado nadie más las usa). Devuelve las que no se pudieron borrar.
   * @returns {string[]}
   */
  barrerCopias() {
    const base = path.resolve(this.o.dirMotor, 'staging');
    let nombres = [];
    // Si staging es un enlace (p. ej. una junction), listarlo vaciaria su destino: no se toca
    try { if (fs.lstatSync(base).isSymbolicLink()) return [base]; } catch { return []; }
    try { nombres = fs.readdirSync(base); } catch { return []; }
    const restantes = [];
    for (const n of nombres) {
      const dir = path.join(base, n);
      if (!eliminarCopia(dir)) restantes.push(dir);
    }
    return restantes;
  }

  /** Elimina los contenedores que hayan quedado de ejecuciones anteriores de este proyecto. */
  barrerHuerfanos() {
    return this.cli.barrerHuerfanos([etiquetaProyecto(this.proyectoId), etiquetaProyectoAntigua(this.proyectoId)]);
  }
}
