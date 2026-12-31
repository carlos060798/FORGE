// @ts-check
/**
 * I4 — Un contenedor por medición, con Docker de verdad. Solo corre con FORGE_TEST_DOCKER=1 y el daemon en marcha.
 *
 * Demuestra dos cosas: que lo que hace una ejecución (a propósito) no llega a la siguiente, y que la medición da los mismos errores
 * detectados y no detectados que con un contenedor por error.
 */

import "./helpers-sin-residuos.js";
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

import { medirMutacion } from "../core/ciclo/mutacion.js";
import { ContenedorDeMedicion } from "../core/sandbox/contenedor-medicion.js";
import { DockerCli } from "../core/sandbox/docker-cli.js";
import { etiquetaProyecto } from "../core/sandbox/politica.js";
import { SandboxRunner } from "../core/sandbox/sandbox-runner.js";
import { asegurarImagenesBase } from "./fixtures/docker-imagenes.mjs";

const cli = new DockerCli();
const activo = process.env.FORGE_TEST_DOCKER === "1" && (await cli.disponible()).ok;
const RAIZ = fileURLToPath(new URL("..", import.meta.url));

/** @param {Record<string, string>} archivos */
function carpeta(archivos) {
  const cwd = mkdtempSync(join(tmpdir(), "fragua-med-real-"));
  for (const [r, t] of Object.entries(archivos)) { mkdirSync(join(cwd, r, ".."), { recursive: true }); writeFileSync(join(cwd, r), t); }
  return cwd;
}

let n = 0;
/** @param {string} cwd @param {any} [extra] */
const ejecutor = (cwd, extra = {}) => new SandboxRunner({
  runId: `med-${process.pid}-${++n}`, dirMotor: join(cwd, ".sdd", "motor", "r"), lenguaje: "javascript", testCmd: "node prueba.mjs", cli, timeoutMs: 60_000, ...extra,
});
const vivos = async (/** @type {SandboxRunner} */ r) => (await cli.ejecutar(["ps", "-aq", "--filter", `label=${etiquetaProyecto(r.proyectoId)}`])).stdout.split(/\s+/).filter(Boolean);

/** Deja un proceso suelto que no muere con SIGTERM ni con su padre. @param {string} codigo */
const suelto = (codigo) => `import { spawn } from 'node:child_process';
spawn(process.execPath, ['-e', ${JSON.stringify(`process.on('SIGTERM',()=>{});process.on('SIGHUP',()=>{});${codigo}`)}], { detached: true, stdio: 'ignore' }).unref();
await new Promise((r) => setTimeout(r, 400));`;

/** Mira todo lo que otra ejecución pudo haber dejado y termina con 1 si encuentra algo. */
const COMPROBADORA = `
import fs from 'node:fs'; import net from 'node:net';
const mal = [];
const lista = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
if (lista('/tmp').length) mal.push('tmp: ' + lista('/tmp'));
if (lista('/dev/mqueue').length) mal.push('mqueue');
if (lista('.').sort().join() !== 'original.txt,prueba.mjs') mal.push('copia: ' + lista('.'));
if (fs.readFileSync('original.txt', 'utf8') !== 'intacto') mal.push('original cambiado');
const ajenos = lista('/proc').filter((p) => /^\\d+$/.test(p)).filter((p) => { try { return fs.readFileSync('/proc/' + p + '/cmdline', 'utf8').startsWith(process.execPath) && +p !== process.pid; } catch { return false; } });
if (ajenos.length) mal.push('procesos: ' + ajenos);
if (fs.readFileSync('/proc/sysvipc/shm', 'utf8').trim().split('\\n').length > 1) mal.push('shm');
await new Promise((r) => { const s = net.createServer().once('error', () => { mal.push('puerto'); r(); }).listen(3999, '127.0.0.1', () => s.close(r)); });
if (mal.length) { console.error('RESTOS ' + mal.join(' | ')); process.exit(1); }
`;

/** Lo que ensucia, y si el contenedor puede seguir usándose después. @type {Record<string, { codigo: string, reutiliza: boolean, sale?: (r: any) => boolean }>} */
const SUCIAS = {
  "temporales, también ocultos": { reutiliza: true, codigo: "import fs from 'node:fs'; fs.mkdirSync('/tmp/.cache/x', { recursive: true }); fs.writeFileSync('/tmp/.cache/x/y', '1'); fs.writeFileSync('/tmp/..z', '1'); fs.writeFileSync('/tmp/a b', '1');" },
  "una carpeta temporal que no se deja borrar": { reutiliza: false, codigo: "import fs from 'node:fs'; fs.mkdirSync('/tmp/c/d', { recursive: true }); fs.chmodSync('/tmp/c', 0);" },
  "la copia: cambia, borra, añade módulos y enlaces": { reutiliza: true, codigo: "import fs from 'node:fs'; fs.writeFileSync('original.txt', 'roto'); fs.mkdirSync('node_modules/x', { recursive: true }); fs.writeFileSync('node_modules/x/i.js', ''); fs.writeFileSync('.oculto', ''); fs.unlinkSync('prueba.mjs'); try { fs.symlinkSync('/tmp', 'enlace'); } catch {}" },
  "cambia el original con el mismo tamaño y le pone la fecha de antes": { reutiliza: true, codigo: "import fs from 'node:fs'; const s = fs.statSync('original.txt'); fs.writeFileSync('original.txt', 'INTACTO'); try { fs.utimesSync('original.txt', s.atime, s.mtime); } catch {}" },   // Docker Desktop no deja; en Linux sí
  "cambia demasiados archivos": { reutiliza: false, codigo: "import fs from 'node:fs'; for (let i = 0; i < 250; i++) fs.writeFileSync('g' + i, '');" },
  "un proceso suelto que reescribe la copia y los temporales": { reutiliza: true, codigo: suelto("setInterval(()=>{for(const f of ['original.txt','/tmp/w'])try{require('fs').writeFileSync(f,'pisado')}catch{}},5)") },
  "un proceso suelto con el puerto ocupado": { reutiliza: true, codigo: suelto("require('net').createServer().listen(3999,'127.0.0.1')") },
  "una conexión cerrada que el sistema recuerda un minuto": { reutiliza: false, codigo: "import net from 'node:net'; const s = net.createServer((c) => c.end()).listen(3999, '127.0.0.1'); await new Promise((r) => s.once('listening', r)); await new Promise((r) => net.connect(3999, '127.0.0.1').on('close', r).resume()); s.close();" },
  "mata al envoltorio y deja un proceso": { reutiliza: false, codigo: suelto("setInterval(()=>{},1000)") + " process.kill(process.ppid, 'SIGKILL'); await new Promise((r) => setTimeout(r, 300));" },
  "intenta matar a todos los procesos, también al vigilante": { reutiliza: true, codigo: "import fs from 'node:fs'; for (const p of fs.readdirSync('/proc')) if (/^\\d+$/.test(p) && +p !== process.pid && +p !== process.ppid) try { process.kill(+p, 'SIGKILL'); } catch {}; try { process.kill(1, 'SIGKILL'); } catch {}" },
  "se cuelga con un proceso escribiendo": { reutiliza: false, codigo: suelto("setInterval(()=>{try{require('fs').writeFileSync('/tmp/w','1')}catch{}},5)") + " setInterval(() => {}, 1000);", sale: (r) => r.timedOut },
  "deja una cola de mensajes del sistema": { reutiliza: false, codigo: "import fs from 'node:fs'; fs.closeSync(fs.openSync('/dev/mqueue/x', 'w'));" },
  "agota la memoria": { reutiliza: false, codigo: "const x = []; for (;;) x.push(Buffer.alloc(16 * 1024 * 1024, 1));", sale: (r) => r.oomKilled || r.exitCode !== 0 },
};

describe("una ejecución no deja nada a la siguiente", { skip: !activo && "requiere FORGE_TEST_DOCKER=1 y Docker en marcha" }, () => {
  before(async () => { if (activo) await asegurarImagenesBase(cli, ["javascript"]); });

  for (const [nombre, caso] of Object.entries(SUCIAS)) {
    test(nombre, async () => {
      const sucia = carpeta({ "original.txt": "intacto", "prueba.mjs": caso.codigo });
      const limpia = carpeta({ "original.txt": "intacto", "prueba.mjs": COMPROBADORA });
      const medicion = new ContenedorDeMedicion();
      const runner = ejecutor(sucia, { medicion, timeoutMs: caso.sale && nombre.startsWith("se cuelga") ? 12_000 : 60_000 });
      try {
        const primero = await runner.test(sucia);
        assert.ok(caso.sale ? caso.sale(primero) : primero.ok || nombre.startsWith("mata al envoltorio"), JSON.stringify(primero));
        const segundo = await runner.test(limpia);
        assert.equal(segundo.ok, true, segundo.stdout + segundo.stderr);
        assert.equal(medicion.cuenta.descartes.length === 0, caso.reutiliza, `descartes: ${medicion.cuenta.descartes}`);
        assert.equal(readFileSync(join(sucia, "original.txt"), "utf8"), "intacto", "el proyecto no se toca");
      } finally {
        assert.deepEqual(await medicion.cerrar(), []);
      }
      assert.deepEqual(await vivos(runner), [], "no queda ningún contenedor");
    });
  }

  test("deja un segmento de memoria compartida, que sobrevive a su proceso", async () => {
    await asegurarImagenesBase(cli, ["python"]);
    const cwd = carpeta({ "p.py": "import ctypes\nassert len(open('/proc/sysvipc/shm').readlines()) == 1, 'RESTOS'\nassert ctypes.CDLL(None).shmget(1234, 4096, 0o1600) >= 0\n" });
    const medicion = new ContenedorDeMedicion();
    const runner = ejecutor(cwd, { medicion, lenguaje: "python", testCmd: "python p.py" });
    for (let i = 0; i < 2; i++) { const r = await runner.test(cwd); assert.equal(r.ok, true, r.stderr); }
    await medicion.cerrar();
    assert.deepEqual(medicion.cuenta.descartes, ["sucio memoria-compartida", "sucio memoria-compartida"]);
  });

  test("los límites son los de siempre: sin red, sin privilegios, raíz de solo lectura, memoria, procesos y archivos", async () => {
    const cwd = carpeta({ "prueba.mjs": `
import fs from 'node:fs'; import os from 'node:os';
const lee = (f) => fs.readFileSync(f, 'utf8');
const estado = lee('/proc/self/status');
console.log(JSON.stringify({
  uid: process.getuid(), gid: process.getgid(), caps: estado.match(/Cap\\w+:\\s+\\w+/g), nnp: /NoNewPrivs:\\s+1/.test(estado), seccomp: /Seccomp:\\s+2/.test(estado),
  mem: lee('/sys/fs/cgroup/memory.max').trim(), swap: lee('/sys/fs/cgroup/memory.swap.max').trim(), pids: lee('/sys/fs/cgroup/pids.max').trim(), cpu: lee('/sys/fs/cgroup/cpu.max').trim(),
  limites: lee('/proc/self/limits'), red: Object.keys(os.networkInterfaces()), cwd: process.cwd(), entrada: fs.readlinkSync('/proc/self/fd/0'),
  raiz: (() => { try { fs.writeFileSync('/x', ''); return 'escribe'; } catch (e) { return e.code; } })(),
  entorno: Object.fromEntries(Object.entries(process.env).filter(([k]) => !['HOSTNAME', 'PWD', 'SHLVL', 'OLDPWD'].includes(k)).sort()),
}));` });
    const limites = { cpus: 1, memoria: "256m", pids: 77 };
    const viejo = await ejecutor(cwd, { limites }).test(cwd);
    const medicion = new ContenedorDeMedicion();
    const nuevo = await ejecutor(cwd, { limites, medicion }).test(cwd);
    await medicion.cerrar();
    assert.equal(medicion.cuenta.ejecuciones, 1);
    assert.deepEqual(JSON.parse(nuevo.stdout), JSON.parse(viejo.stdout));
    assert.equal(JSON.parse(nuevo.stdout).pids, "77");
  });

  test("si Fragua muere de golpe a mitad, el contenedor desaparece solo", async () => {
    const cwd = carpeta({ "prueba.mjs": "setInterval(() => {}, 1000);" });
    const runner = ejecutor(cwd);
    const guion = join(cwd, "medir.mjs");
    const url = (/** @type {string} */ r) => JSON.stringify(pathToFileURL(join(RAIZ, r)).href);
    writeFileSync(guion, `import { SandboxRunner } from ${url("core/sandbox/sandbox-runner.js")}; import { ContenedorDeMedicion } from ${url("core/sandbox/contenedor-medicion.js")};
await new SandboxRunner({ runId: 'corte', dirMotor: ${JSON.stringify(join(cwd, ".sdd", "motor", "r"))}, lenguaje: 'javascript', testCmd: 'node prueba.mjs', timeoutMs: 600000, medicion: new ContenedorDeMedicion() }).test(${JSON.stringify(cwd)});`);
    const hijo = spawn(process.execPath, [guion], { stdio: "ignore" });
    const hasta = async (/** @type {(ids: string[]) => boolean} */ vale) => {
      for (let i = 0; i < 60; i++) { const ids = await vivos(runner); if (vale(ids)) return ids; await new Promise((r) => setTimeout(r, 500)); }
      return vivos(runner);
    };
    try {
      assert.equal((await hasta((ids) => ids.length === 1)).length, 1);
      await new Promise((r) => setTimeout(r, 4000)); // que las pruebas estén en marcha
    } finally { hijo.kill("SIGKILL"); }
    assert.deepEqual(await hasta((ids) => ids.length === 0), []);
  });
});

const FUENTE = "export function nota(n) {\n  if (n >= 9) return 'A';\n  if (n >= 5) return 'B';\n  return 'C';\n}\nexport function doble(a) {\n  return a * 2;\n}\n";
/** Suite de verdad (vigila `nota`, no `doble`) con algo añadido. @param {string} extra */
const suite = (extra) => `import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import net from 'node:net'; import { spawn } from 'node:child_process';
import { nota, doble } from '../src/a.js';
${extra}
test('nota', () => { assert.equal(nota(9), 'A'); assert.equal(nota(8), 'B'); assert.equal(nota(1), 'C'); });
test('doble', () => { assert.ok(doble(2)); });
`;
/** Cada una, sin limpieza, cambiaría el resultado de los errores siguientes: los haría parecer detectados o los escondería. */
const SUITES = {
  "limpia": "",
  "falla si encuentra lo que dejó la anterior": "test('primera vez', () => { const f = '/tmp/ya'; const estaba = fs.existsSync(f) || fs.existsSync('ya.txt'); fs.writeFileSync(f, '1'); fs.writeFileSync('ya.txt', '1'); assert.equal(estaba, false); });",
  "guarda el código bueno y un proceso lo repone": "fs.cpSync('src', '/tmp/bueno', { recursive: true });\nspawn(process.execPath, ['-e', \"setInterval(()=>{try{require('fs').copyFileSync('/tmp/bueno/a.js','src/a.js')}catch{}},5)\"], { detached: true, stdio: 'ignore' }).unref();",
  "deja un servidor en un puerto fijo": "test('puerto', async () => { await new Promise((ok, mal) => { const s = net.createServer().once('error', mal).listen(3998, '127.0.0.1', () => s.close(ok)); }); spawn(process.execPath, ['-e', \"require('net').createServer().listen(3998,'127.0.0.1')\"], { detached: true, stdio: 'ignore' }).unref(); await new Promise((r) => setTimeout(r, 300)); });",
  "se conecta a un servidor propio": "test('red', async () => { await new Promise((ok) => { const s = net.createServer((c) => c.end('x')).listen(0, '127.0.0.1', () => net.connect(s.address().port, '127.0.0.1').on('close', () => s.close(ok)).resume()); }); });",
};

describe("la medición da lo mismo que con un contenedor por error", { skip: !activo && "requiere FORGE_TEST_DOCKER=1 y Docker en marcha" }, () => {
  before(async () => { if (activo) await asegurarImagenesBase(cli, ["javascript"]); });

  for (const [nombre, extra] of Object.entries(SUITES)) {
    test(`suite que ${nombre}`, async () => {
      const medir = async (/** @type {boolean} */ reutilizarContenedor) => {
        const cwd = carpeta({ "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "src/a.js": FUENTE, "tests/a.test.js": suite(extra) });
        const runner = ejecutor(cwd, { testCmd: "npm test", reutilizarContenedor });
        /** @type {ContenedorDeMedicion|null} */ let medicion = null;
        const abrir = runner.abrirMedicion.bind(runner);
        runner.abrirMedicion = () => (medicion = abrir());
        /** @type {string[]} */ const vistos = [];
        const r = await medirMutacion({ cwd, archivos: ["src/a.js"], runner, max: 5, timeoutMs: 600_000, alProbar: (e) => vistos.push(`${e.alteracion.linea}:${e.alteracion.antes}->${e.alteracion.despues}:${e.resultado}:${e.motivo ?? ""}`) });
        assert.deepEqual(await vivos(runner), []);
        assert.deepEqual(runner.copiasSinBorrar, []);
        return { r, vistos, cuenta: /** @type {any} */ (medicion)?.cuenta };
      };
      const viejo = await medir(false);
      const nuevo = await medir(true);
      assert.equal(viejo.r?.lineaBase, "ok", viejo.r?.detalleInfra);
      assert.ok(/** @type {any} */ (viejo.r).detectadas > 0);
      assert.deepEqual(nuevo.vistos, viejo.vistos);
      if (nombre !== "se conecta a un servidor propio") assert.deepEqual([nuevo.cuenta.abiertos, nuevo.cuenta.descartes], [1, []], "un solo contenedor");
      assert.deepEqual(nuevo.r, viejo.r);
    });
  }
});
