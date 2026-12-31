// @ts-check
/**
 * verificar/lectura.js — Qué pruebas se ejecutaron, cuáles fallaron y por qué, leído de la salida del ejecutor
 *
 * El código de salida dice «algo falló» o «nada falló». No dice qué prueba, ni si llegó a ejecutarse alguna. Aquí hay dos lecturas:
 *
 *  - `leerResumen`: de la salida normal, la de la orden del proyecto. Solo sirve para DEGRADAR un «pasa»: todo saltado, archivos
 *    sin ninguna prueba o un proceso que termina antes de que las pruebas corran.
 *  - `ordenLegible` + `leerPruebas`: la misma orden con un informe que se puede leer prueba a prueba. La usan el rojo y la
 *    medición de errores puestos a propósito, que necesitan saber QUÉ prueba falló y si falló una comprobación.
 *
 * Cubre node --test, jest, vitest, pytest, unittest y go test. Con otro ejecutor devuelve null: no se adivina.
 * No ejecuta nada ni llama a ningún modelo. Quien escribe el código bajo prueba puede imitar estos informes si se lo propone:
 * la lectura protege de descuidos, no de un adversario (docs/PROBLEMAS-CONOCIDOS.md).
 */

import { comandoConCobertura, comandoConReporterTap, parsearCoberturaGo, parsearCoberturaNode, parsearCoberturaPython } from '../ciclo/mutacion.js';
import { dividirComando } from '../sandbox/sandbox-runner.js';

/** @typedef {{ id: string, archivo: string, nombre: string, estado: 'pasa'|'falla'|'saltada', comprobacion: boolean }} Prueba  `comprobacion`: falló una comprobación, no otra cosa */
/** @typedef {{ pruebas: Prueba[], noCargan: string[], sinPruebas: string[], cortados: string[] }} Lectura  rutas del proyecto (en Go, paquetes) */
/** @typedef {'node'|'jest'|'vitest'|'pytest'|'unittest'|'go'} Formato */
/** @typedef {{ formato: Formato, comando: string, marca: string }} Orden */

const COLOR = /\u001b\[[0-9;]*m/g;
const limpio = (/** @type {string} */ t) => t.replace(COLOR, '').replace(/\r\n/g, '\n');
/** Para buscar resúmenes: ninguna línea de un resumen es tan larga, y una enorme haría lenta la búsqueda. @param {string} t */
const recortado = (t) => limpio(t).split('\n').map((l) => (l.length > 1000 ? l.slice(0, 1000) : l)).join('\n');
const conBarras = (/** @type {string} */ r) => r.replace(/\\+/g, '/').replace(/^\.\//, '');
const ES_ARCHIVO = /\.(?:[cm]?[jt]sx?)$/i;

/** Node 20 nombra el archivo con su ruta completa, la del contenedor: el final más largo que es una prueba del proyecto. @param {string} n @param {(ruta: string) => boolean} esPrueba */
function delProyecto(n, esPrueba) {
  if (!ES_ARCHIVO.test(n) || !/^(?:\/|[a-z]:\/)/i.test(n) || esPrueba(n)) return n;
  const partes = n.split('/');
  for (let i = 1; i < partes.length; i++) { const r = partes.slice(i).join('/'); if (r && esPrueba(r)) return r; }
  return n;
}

// ── Lectura de la salida normal ──────────────────────────────────────────────

/**
 * El resumen de la ejecución, o null si no se reconoce. `sinPruebas`: archivos que node:test cuenta como «una prueba» porque
 * terminaron sin declarar ninguna (vacíos, ayudas, o un proceso que se cerró antes). Con varios resúmenes (un repositorio con
 * varios paquetes) se suman.
 * @param {string} salida
 * @param {(ruta: string) => boolean} [esPrueba]  si es la ruta de un archivo de pruebas del proyecto. Sin ella, por su extensión
 * @returns {{ total: number, ejecutadas: number, saltadas: number, sinPruebas: string[] } | null}
 */
export function leerResumen(salida, esPrueba = (ruta) => ES_ARCHIVO.test(ruta)) {
  const t = recortado(String(salida ?? ''));
  const cifra = (/** @type {string} */ n) => {
    const m = [...t.matchAll(new RegExp(`^(?:ℹ|#)[ \\t]+${n}[ \\t]+(\\d{1,9})[ \\t]*$`, 'gm'))];
    return m.length === 0 ? null : m.reduce((s, x) => s + Number(x[1]), 0);
  };
  const total = cifra('tests');
  if (total !== null) {
    // Solo en la primera columna: una prueba de verdad que se llame como un archivo, dentro de un grupo, no cuenta. Un grupo
    // («▶ nombre», o `type: 'suite'` en TAP) tampoco es un archivo, aunque lleve su nombre
    const lineas = t.split('\n');
    const grupos = new Set(lineas.filter((l) => l.startsWith('▶ ')).map((l) => l.slice(2).trim()));
    /** @type {string[]} */ const nombres = [];
    lineas.forEach((l, i) => {
      const spec = l.startsWith('✔ ') ? /^✔ (.+) \([\d.]+m?s\)/.exec(l)?.[1] : undefined;
      const tap = l.startsWith('ok ') ? /^ok \d+ - ([^#]+)/.exec(l)?.[1].trim() : undefined;
      if (spec !== undefined && !grupos.has(spec)) nombres.push(conBarras(spec));
      if (tap !== undefined && !lineas.slice(i + 1, i + 5).some((x) => /^ {2}type: '?suite/.test(x))) nombres.push(conBarras(tap));
    });
    const sinPruebas = nombres.map((n) => delProyecto(n, esPrueba)).filter((n) => ES_ARCHIVO.test(n) && esPrueba(n));
    const saltadas = (cifra('skipped') ?? 0) + (cifra('todo') ?? 0);
    return { total, saltadas, ejecutadas: Math.max(0, total - saltadas - sinPruebas.length), sinPruebas };
  }
  const suma = (/** @type {string} */ linea, /** @type {RegExp} */ re) => [...linea.matchAll(re)].reduce((s, m) => s + Number(m[1]), 0);
  // jest: «Tests: 1 skipped, 2 passed, 3 total»; vitest: «Tests  2 passed | 1 skipped (3)»
  const jv = t.split('\n').filter((l) => /^[ \t]*Tests:?[ \t]/.test(l) && /\d (?:passed|failed|skipped|todo|total)/.test(l));
  // pytest: «== 1 passed, 2 skipped in 0.01s ==»
  const py = t.split('\n').filter((l) => /^=* ?\d+ (?:passed|failed|skipped|xfailed|xpassed|errors?|deselected)/.test(l) && /\bin \d[\d.]*s/.test(l));
  for (const linea of [jv.join('\n'), py.join('\n')]) {
    if (!linea) continue;
    const ejecutadas = suma(linea, /(\d{1,9}) (?:passed|failed|xfailed|xpassed|errors?)\b/g);
    const saltadas = suma(linea, /(\d{1,9}) (?:skipped|todo)\b/g);
    return { total: ejecutadas + saltadas, ejecutadas, saltadas, sinPruebas: [] };
  }
  const un = suma(t, /^Ran (\d{1,9}) tests?\b/gm);
  if (un > 0) {
    const saltadas = suma(t.split('\n').filter((l) => /^(?:OK|FAILED) \(/.test(l)).join('\n'), /skipped=(\d{1,9})/g);
    return { total: un, ejecutadas: un - saltadas, saltadas, sinPruebas: [] };
  }
  const mocha = suma(t, /^[ \t]*(\d{1,9}) (?:passing|failing)\b/gm);
  const pendientes = suma(t, /^[ \t]*(\d{1,9}) pending\b/gm);
  if (/^[ \t]*\d+ passing\b/m.test(t)) return { total: mocha + pendientes, ejecutadas: mocha, saltadas: pendientes, sinPruebas: [] };
  // Go solo nombra las saltadas con -v
  const go = [...t.matchAll(/^--- (PASS|FAIL|SKIP): /gm)].map((m) => m[1]);
  if (go.length > 0) {
    const saltadas = go.filter((x) => x === 'SKIP').length;
    return { total: go.length, ejecutadas: go.length - saltadas, saltadas, sinPruebas: [] };
  }
  return null;
}

/**
 * ¿Un «pasa» esconde que las pruebas no corrieron? null si no hay nada que objetar.
 * @param {string} salida
 * @param {(ruta: string) => boolean} declara  ¿ese archivo del proyecto declara alguna prueba?
 * @param {(ruta: string) => boolean} [esPrueba]  si es la ruta de un archivo de pruebas del proyecto
 * @returns {{ veredicto: 'sin_pruebas'|'falla', motivoCodigo: string, motivo: string } | null}
 */
export function pruebasQueNoCorrieron(salida, declara, esPrueba) {
  const r = leerResumen(salida, esPrueba);
  if (r === null || r.total === 0) return null;   // el caso de cero lo dice salidaSinPruebas
  if (r.ejecutadas === 0 && r.sinPruebas.length === 0) {
    return { veredicto: 'sin_pruebas', motivoCodigo: 'todas_saltadas', motivo: `La orden terminó bien, pero sus ${r.total} pruebas están saltadas: no se comprobó nada.` };
  }
  const declaran = r.sinPruebas.filter(declara);
  if (declaran.length > 0) {
    return {
      veredicto: r.ejecutadas === 0 ? 'sin_pruebas' : 'falla', motivoCodigo: 'pruebas_cortadas',
      motivo: `${declaran.slice(0, 5).join(', ')} terminó sin ejecutar las pruebas que declara: o algo cerró el proceso antes (por ejemplo, un process.exit en el código), o solo se declaran si se cumple una condición (por ejemplo, una variable de entorno).`,
    };
  }
  if (r.ejecutadas === 0) return { veredicto: 'sin_pruebas', motivoCodigo: 'archivos_sin_pruebas', motivo: `La orden terminó bien, pero ningún archivo contiene pruebas: ${r.sinPruebas.slice(0, 5).join(', ')}.` };
  return null;
}

// ── La misma orden, con un informe legible ───────────────────────────────────

/**
 * Informe para node --test: el TAP de siempre y, además, una línea por prueba con su archivo, que el TAP no dice si la prueba pasa.
 * Va dentro de la propia orden (`data:`): no se escribe ningún archivo en el proyecto. `MARCA` se sustituye por una marca al azar.
 */
const INFORME_NODE = `import{tap}from"node:test/reporters";import{relative}from"node:path";
export default async function*(origen){
const cola=[];const pila=[];const cortes=new Map();let n=0;let resumen=false;
const decir=(o)=>{n++;cola.push("# MARCA "+JSON.stringify(o)+"\\n")};
const ruta=(f)=>f?relative(process.cwd(),f).replaceAll("\\\\","/"):"";
async function*mirar(){for await(const e of origen){const d=e.data;
if(e.type==="test:start"){pila.length=d.nesting;pila[d.nesting]=d.name}
else if(e.type==="test:summary"&&d.file){resumen=true;cortes.set(ruta(d.file),false)}
else if((e.type==="test:pass"||e.type==="test:fail")&&d.details?.type!=="suite"){
const a=ruta(d.file);const deArchivo=d.nesting===0&&(d.name===d.file||d.name.replaceAll("\\\\","/")===a||ruta(d.name)===a);
if(!deArchivo&&!cortes.has(a))cortes.set(a,true);
const c=d.details?.error?.cause;const x=d.details?.error;
const hijas=x?.failureType==="subtestsFailed";
const s=c?.code==="ERR_ASSERTION"||/AssertionError/.test(String(c?.name??""))||/^(?:expect\\(|AssertionError)/.test(String(c?.message??""));
decir({a,n:[...pila.slice(0,d.nesting),d.name].join(" > "),e:d.skip!==undefined&&d.skip!==false||d.todo!==undefined&&d.todo!==false?"saltada":e.type==="test:fail"?"falla":"pasa",c:s,f:deArchivo,h:hijas})}
yield e}}
for await(const t of tap(mirar())){while(cola.length)yield cola.shift();yield t}
while(cola.length)yield cola.shift();
yield"# MARCA "+JSON.stringify({fin:n,cortados:resumen?[...cortes].filter(([,v])=>v).map(([k])=>k):[]})+"\\n"}`;

/** Sin comillas ni espacios: así viaja como una sola palabra. @param {string} t */
const enUrl = (t) => encodeURIComponent(t).replace(/['()*!~]/g, (c) => `%${c.charCodeAt(0).toString(16)}`);
const palabra = (/** @type {string} */ p) => (p !== '' && !/[\s"']/.test(p) ? p : !p.includes('"') ? `"${p}"` : `'${p}'`);
const unir = (/** @type {string[]} */ p) => p.map(palabra).join(' ');

/** ¿Alguna palabra es ese programa, por su nombre o por su archivo? @param {string[]} partes @param {string} nombre */
const llamaA = (partes, nombre) => partes.some((p) => new RegExp(`(?:^|[\\\\/])${nombre}(?:\\.[cm]?js)?$`).test(p));

/**
 * La orden del proyecto con un informe que `leerPruebas` entiende, o por qué no la hay.
 * @param {{ lenguaje?: string|null, testCmd: string, packageJson?: string|null, marca: string }} e  `marca`: palabra al azar, para no confundir el informe con lo que imprima el código
 * @returns {Orden | { motivo: string }}
 */
export function ordenLegible(e) {
  /** @type {string[]} */
  let partes;
  try { partes = dividirComando(e.testCmd); } catch (err) { return { motivo: err instanceof Error ? err.message : String(err) }; }
  const orden = (/** @type {Formato} */ formato, /** @type {string[]} */ p) => ({ formato, comando: unir(p), marca: e.marca });
  if (e.lenguaje === 'python') {
    if (llamaA(partes, 'pytest') || llamaA(partes, 'py\\.test')) return orden('pytest', [...partes, '-rA', '--tb=short', '--color=no']);
    if (partes.includes('unittest')) return orden('unittest', [...partes, '-v']);
    return { motivo: `«${e.testCmd}» no es pytest ni unittest` };
  }
  if (e.lenguaje === 'go') {
    if (partes[0] !== 'go' || partes[1] !== 'test') return { motivo: `«${e.testCmd}» no es go test` };
    return orden('go', ['go', 'test', ...(partes.includes('-json') ? [] : ['-json']), ...partes.slice(2)]);
  }
  const tap = comandoConReporterTap({ lenguaje: 'javascript', testCmd: e.testCmd, packageJson: e.packageJson });
  if ('comando' in tap) {
    const informe = `--test-reporter=data:text/javascript,${enUrl(INFORME_NODE.replaceAll('MARCA', e.marca))}`;
    return orden('node', dividirComando(tap.comando).map((p) => (p === '--test-reporter=tap' ? informe : p)));
  }
  // jest y vitest: la opción se añade al final, también a través del script del proyecto
  const gestor = ['npm', 'yarn', 'pnpm'].includes(partes[0]);
  let dentro = partes;
  if (gestor) {
    if (!(partes[1] === 'test' || partes[1] === 't' || (partes[1] === 'run' && partes[2] === 'test'))) return { motivo: `«${e.testCmd}» no es la orden de pruebas de package.json` };
    let script;
    try { script = JSON.parse(e.packageJson ?? 'null')?.scripts?.test; } catch { /* ilegible */ }
    if (typeof script !== 'string') return { motivo: 'no se pudo leer el script «test» de package.json' };
    // La opción llega a la última orden del script
    dentro = script.split(/&&|\|\||;|\|/).pop()?.trim().split(/\s+/) ?? [];
  }
  const separador = gestor && partes[0] === 'npm' && !partes.includes('--') ? ['--'] : [];
  if (llamaA(dentro, 'jest')) return orden('jest', [...partes, ...separador, '--json']);
  // Desde vitest 5 el informe va a un archivo si no se le dice otra cosa
  if (llamaA(dentro, 'vitest')) return orden('vitest', [...partes, ...separador, '--reporter=json', '--outputFile=/dev/stdout']);
  return { motivo: `no se sabe leer el resultado de «${e.testCmd}» prueba a prueba (se leen node --test, jest, vitest, pytest, unittest y go test)` };
}

/**
 * La orden que además dice qué líneas ejecutan las pruebas, si el ejecutor la trae consigo. En node es la misma lectura con una
 * opción más; en los demás es otra ejecución. null: no la hay (jest y vitest piden una dependencia).
 * @param {Orden} orden @param {{ lenguaje?: string|null, testCmd: string, packageJson?: string|null }} e
 * @returns {{ comando: string, legible: boolean, leer: (salida: string, modulo?: string) => ((ruta: string, linea: number) => boolean)|null } | null}
 */
export function ordenConCobertura(orden, e) {
  if (orden.formato === 'node') {
    const p = dividirComando(orden.comando);
    if (!p.includes('--experimental-test-coverage')) p.splice(p.indexOf('--test') + 1, 0, '--experimental-test-coverage');
    return { comando: unir(p), legible: true, leer: (s) => lineas(parsearCoberturaNode(limpio(s))) };
  }
  const c = comandoConCobertura({ lenguaje: e.lenguaje ?? undefined, testCmd: e.testCmd, packageJson: e.packageJson });
  if (!('comando' in c) || c.formato === 'node') return null;
  return { comando: c.comando, legible: false, leer: (s, modulo) => lineas(c.formato === 'go' ? parsearCoberturaGo(limpio(s), modulo) : parsearCoberturaPython(limpio(s))) };
}

/**
 * `cadaLinea`: el informe nombra las líneas que NO se ejecutan (node, Python). El de Go nombra las ejecutadas, y una que no sale en él
 * puede no ser una instrucción.
 * @param {Map<string, { sin?: Set<number>, ej?: Set<number> }>|null} mapa
 */
function lineas(mapa) {
  if (mapa === null) return null;
  return Object.assign((/** @type {string} */ ruta, /** @type {number} */ linea) => {
    const c = mapa.get(ruta) ?? [...mapa].find(([k]) => k.endsWith(`/${ruta}`))?.[1];
    return c === undefined ? false : c.ej ? c.ej.has(linea) : !(c.sin?.has(linea) ?? false);
  }, { cadaLinea: ![...mapa.values()].some((c) => c.ej) });
}

/** Añade un número a los nombres repetidos, para no confundir dos pruebas. @param {Omit<Prueba, 'id'>[]} l @returns {Prueba[]} */
function conId(l) {
  /** @type {Map<string, number>} */ const vistas = new Map();
  return l.map((p) => {
    const base = `${p.archivo}\u0000${p.nombre}`;
    const n = (vistas.get(base) ?? 0) + 1;
    vistas.set(base, n);
    return { ...p, id: n === 1 ? base : `${base}\u0000${n}` };
  });
}

/**
 * Las pruebas de una ejecución hecha con `ordenLegible`. null: no se pudo leer entera, y no se saca ninguna conclusión.
 * @param {Orden} orden
 * @param {{ stdout?: string, stderr?: string, exitCode?: number|null }} ejecucion
 * @param {(ruta: string) => boolean} [existe]  si esa ruta está en el proyecto: para pasar de la ruta del contenedor a la del proyecto
 * @returns {Lectura|null}
 */
export function leerPruebas(orden, ejecucion, existe = () => false) {
  const fuera = limpio(String(ejecucion.stdout ?? ''));
  const todo = `${fuera}\n${limpio(String(ejecucion.stderr ?? ''))}`;
  const leida = orden.formato === 'node' ? deNode(fuera, orden.marca)
    : orden.formato === 'jest' || orden.formato === 'vitest' ? deJson(fuera, existe)
      : orden.formato === 'pytest' ? dePytest(fuera)
        : orden.formato === 'unittest' ? deUnittest(todo)
          : deGo(fuera, String(ejecucion.stderr ?? ''));
  if (leida === null) return null;
  // Un informe que contradice al código de salida no vale
  const hayFallo = leida.noCargan.length > 0 || leida.pruebas.some((p) => p.estado === 'falla');
  if (ejecucion.exitCode === 0 ? hayFallo : !hayFallo) return null;
  return leida;
}

/** @param {string} salida @param {string} marca @returns {Lectura|null} */
function deNode(salida, marca) {
  /** @type {any[]} */ const l = [];
  for (const linea of salida.split('\n')) {
    if (!linea.startsWith(`# ${marca} `)) continue;
    try { l.push(JSON.parse(linea.slice(marca.length + 3))); } catch { return null; }
  }
  const fin = l.pop();
  if (typeof fin?.fin !== 'number' || fin.fin !== l.length) return null;
  const deArchivo = l.filter((x) => x.f);
  return {
    // Una prueba que solo falla porque falló una de dentro no dice nada propio: cuenta la de dentro
    pruebas: conId(l.filter((x) => !x.f && !x.h).map((x) => ({ archivo: x.a, nombre: x.n, estado: x.e, comprobacion: x.e === 'falla' && x.c === true }))),
    noCargan: deArchivo.filter((x) => x.e === 'falla').map((x) => x.a),
    sinPruebas: deArchivo.filter((x) => x.e !== 'falla').map((x) => x.a),
    cortados: fin.cortados,
  };
}

/** El primer mensaje de un fallo de jest o vitest, ¿es de una comprobación? @param {string} m */
const esComprobacionJs = (m) => /^(?:Error: )?(?:expect\b|assert\b|(?:\w+\.)*(?:Jest)?AssertionError\b|Expected\b|Received\b)/.test(limpio(m).trim());

/** El informe JSON de jest; vitest escribe el mismo. @param {string} salida @param {(ruta: string) => boolean} existe @returns {Lectura|null} */
function deJson(salida, existe) {
  let j = null;
  // El informe es la última línea que empieza por el objeto; lo que imprima el código va antes. vitest lo puede escribir en varias
  const inicios = [...salida.matchAll(/^\{/gm)].map((m) => m.index ?? 0).reverse();
  for (const i of inicios.slice(0, 20)) {
    const f = salida.lastIndexOf('}');
    try { const x = JSON.parse(salida.slice(i, f + 1)); if (Array.isArray(x?.testResults)) { j = x; break; } } catch { /* no era ese */ }
  }
  if (j === null) return null;
  /** @type {Omit<Prueba, 'id'>[]} */ const pruebas = [];
  /** @type {string[]} */ const noCargan = [];
  for (const s of j.testResults) {
    const partes = conBarras(String(s?.name ?? '')).split('/');
    let archivo = partes.join('/');
    for (let k = 0; k < partes.length; k++) { const r = partes.slice(k).join('/'); if (r !== '' && existe(r)) { archivo = r; break; } }
    const casos = Array.isArray(s?.assertionResults) ? s.assertionResults : [];
    if (s?.status === 'failed' && !casos.some((/** @type {any} */ c) => c?.status === 'failed')) { noCargan.push(archivo); if (casos.length === 0) continue; }
    for (const c of casos) {
      const estado = c?.status === 'passed' ? 'pasa' : c?.status === 'failed' ? 'falla' : 'saltada';
      const mensajes = Array.isArray(c?.failureMessages) ? c.failureMessages.map(String) : [];
      pruebas.push({ archivo, nombre: String(c?.fullName ?? c?.title ?? '').trim(), estado, comprobacion: estado === 'falla' && mensajes.some(esComprobacionJs) });
    }
  }
  return { pruebas: conId(pruebas), noCargan, sinPruebas: [], cortados: [] };
}

/** El resumen de `pytest -rA --tb=short`. @param {string} salida @returns {Lectura|null} */
function dePytest(salida) {
  const i = salida.lastIndexOf('short test summary info');
  if (i === -1) return null;
  const antes = salida.slice(0, i);
  // Cada bloque de fallo: «____ test_x ____» y sus líneas «E   ...». La primera dice qué falló
  /** @type {Map<string, boolean[]>} */ const bloques = new Map();
  const cab = [...antes.matchAll(/^_{2,} (\S.*?) _{2,}$/gm)];
  cab.forEach((m, k) => {
    const texto = antes.slice((m.index ?? 0) + m[0].length, cab[k + 1]?.index ?? antes.length);
    const e = /^E[ \t]+(\S.*)$/m.exec(texto)?.[1];
    if (e === undefined) return;
    bloques.set(m[1], [...(bloques.get(m[1]) ?? []), /^(?:assert\b|(?:\w+\.)*AssertionError\b|Failed: DID NOT RAISE)/.test(e)]);
  });
  /** @type {Omit<Prueba, 'id'>[]} */ const pruebas = [];
  /** @type {string[]} */ const noCargan = [];
  let saltadas = 0;
  for (const linea of salida.slice(i).split('\n').slice(1)) {
    const s = /^SKIPPED \[(\d+)\] (\S+?):\d+/.exec(linea);
    if (s) { for (let k = 0; k < Number(s[1]); k++) pruebas.push({ archivo: conBarras(s[2]), nombre: `saltada ${++saltadas}`, estado: 'saltada', comprobacion: false }); continue; }
    const m = /^(PASSED|FAILED|ERROR|XFAIL|XPASS) (\S+?\.py)(?:::(.*?))?(?: - (.*))?$/.exec(linea);
    if (!m) continue;
    const archivo = conBarras(m[2]);
    if (m[3] === undefined) { noCargan.push(archivo); continue; }
    const nombre = m[3];
    const suyos = bloques.get(nombre.replace(/::/g, '.')) ?? [];
    pruebas.push({
      archivo, nombre, estado: m[1] === 'FAILED' || m[1] === 'ERROR' ? 'falla' : m[1] === 'PASSED' ? 'pasa' : 'saltada',
      comprobacion: m[1] === 'FAILED' && suyos.length > 0 && suyos.every(Boolean),
    });
  }
  return pruebas.length + noCargan.length === 0 ? null : { pruebas: conId(pruebas), noCargan, sinPruebas: [], cortados: [] };
}

/** `python -m unittest -v`. El «archivo» es el módulo. @param {string} salida @returns {Lectura|null} */
function deUnittest(salida) {
  if (!/^Ran \d+ tests?\b/m.test(salida)) return null;
  /** @param {string} metodo @param {string} dentro */
  const partir = (metodo, dentro) => {
    const p = dentro.split('.');
    if (p[p.length - 1] === metodo) p.pop();
    const clase = p.pop() ?? '';
    return { archivo: p.join('.'), nombre: `${clase}.${metodo}` };
  };
  /** @type {Omit<Prueba, 'id'>[]} */ const pruebas = [];
  /** @type {string[]} */ const noCargan = [];
  // Con descripción, el nombre y el resultado van en líneas distintas; lo que imprima la prueba puede ir en medio
  let pendiente = null;
  for (const linea of salida.split('\n')) {
    const n = /^([\w.]+) \(([\w.]+)\)/.exec(linea);
    if (n) pendiente = n;
    const f = /(?:^|\.\.\. )(ok|FAIL|ERROR|expected failure|unexpected success|skipped .*)$/.exec(linea);
    if (!f || pendiente === null) continue;
    const [, metodo, dentro] = pendiente;
    pendiente = null;
    if (/_FailedTest/.test(dentro)) { noCargan.push(metodo); continue; }
    const estado = f[1] === 'ok' ? 'pasa' : f[1] === 'FAIL' || f[1] === 'ERROR' || f[1] === 'unexpected success' ? 'falla' : 'saltada';
    pruebas.push({ ...partir(metodo, dentro), estado, comprobacion: f[1] === 'FAIL' });
  }
  const total = Number([...salida.matchAll(/^Ran (\d+) tests?\b/gm)].pop()?.[1]);
  return total === pruebas.length + noCargan.length && total > 0 ? { pruebas: conId(pruebas), noCargan, sinPruebas: [], cortados: [] } : null;
}

/** `go test -json`. El «archivo» es el paquete. @param {string} salida @param {string} errores @returns {Lectura|null} */
function deGo(salida, errores) {
  /** @type {Map<string, { archivo: string, nombre: string, estado: 'pasa'|'falla'|'saltada'|null, salida: string }>} */ const pruebas = new Map();
  /** @type {Map<string, string>} */ const paquetes = new Map();
  /** @type {Map<string, string>} */ const textoDe = new Map();
  for (const linea of salida.split('\n')) {
    if (!linea.startsWith('{')) continue;
    /** @type {any} */ let e;
    try { e = JSON.parse(linea); } catch { continue; }
    if (typeof e?.Action !== 'string') continue;
    const paquete = String(e.Package ?? e.ImportPath ?? '').split(' ')[0];
    if (e.Test === undefined) {
      if (e.Action === 'output' || e.Action === 'build-output') textoDe.set(paquete, (textoDe.get(paquete) ?? '') + String(e.Output ?? ''));
      else if (['pass', 'fail', 'skip'].includes(e.Action)) paquetes.set(paquete, e.Action);
      continue;
    }
    const clave = `${paquete}\u0000${e.Test}`;
    const p = pruebas.get(clave) ?? { archivo: paquete, nombre: String(e.Test), estado: null, salida: '' };
    if (e.Action === 'output') p.salida += String(e.Output ?? '');
    else if (e.Action === 'pass') p.estado = 'pasa';
    else if (e.Action === 'fail') p.estado = 'falla';
    else if (e.Action === 'skip') p.estado = 'saltada';
    pruebas.set(clave, p);
  }
  if (paquetes.size === 0) {
    // Con una importación que no existe, go no llega a escribir el informe: solo dice dónde está
    const sitios = [...limpio(errores).matchAll(/^(\S{1,300}\.go):\d+:\d+: /gm)].map((m) => conBarras(m[1]).replace(/^\.\//, ''));
    return sitios.length > 0 && !/^\s*\{/m.test(salida) ? { pruebas: [], noCargan: [...new Set(sitios)], sinPruebas: [], cortados: [] } : null;
  }
  const todas = [...pruebas.values()];
  const conPanico = new Set(todas.filter((p) => /^(?:panic:|fatal error:)/m.test(p.salida)).map((p) => p.archivo));
  return {
    pruebas: conId(todas.filter((p) => p.estado !== null || conPanico.has(p.archivo))
      // La que contiene a otra que falla no dice nada propio
      .filter((p) => !(p.estado === 'falla' && todas.some((q) => q.archivo === p.archivo && q.estado === 'falla' && q.nombre.startsWith(`${p.nombre}/`))))
      .map((p) => ({ archivo: p.archivo, nombre: p.nombre, estado: p.estado ?? 'falla', comprobacion: p.estado === 'falla' && !conPanico.has(p.archivo) }))),
    // El paquete falla sin que falle ninguna de sus pruebas: no compila o no arranca
    noCargan: [...paquetes].filter(([k, v]) => v === 'fail' && !todas.some((p) => p.archivo === k && (p.estado === 'falla' || p.estado === null))).map(([k]) => k),
    sinPruebas: [], cortados: [],
  };
}
