// @ts-check
/**
 * verificar/demostracion.js — ¿Las pruebas demuestran el cambio? Rojo sin él, verde con él, y todo repetido
 *
 * Una pasada en rojo no basta: una prueba inestable, un archivo de configuración que cambió a la vez o un enlace borrado dan un
 * rojo que no se debe al cambio. Aquí:
 *
 *  1. `planDeRojo` decide qué vuelve a su versión anterior. Si cambió algo que no puede volver y que altera cómo se ejecutan las
 *     pruebas (configuración, enlaces), no hay conclusión posible y se dice qué fue.
 *  2. `demostrar` ejecuta 2 rojos y 2 verdes más, además del verde que ya pasó, y busca las MISMAS pruebas por su nombre: `R` son
 *     las que fallan en los dos rojos y pasan en todos los verdes. Solo se repite antes de un «sí»: si el primer rojo pasa, termina.
 *  3. `medirErrores` (./mutacion.js) pone errores en las líneas cambiadas y mira si `R` los nota.
 *
 * Todo lo que no permite afirmarlo es «falla» con su `motivoCodigo`: aquí no hay veredictos nuevos ni se degrada en silencio.
 * El código se ejecuta solo dentro del aislamiento (`sandbox.test`), nunca en el anfitrión.
 */

import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { problemaConOrdenDePruebas } from '../stack-detector.js';
import { leerRutasProtegidas } from '../ciclo/config.js';
import { clasificar, sinPruebasEjecutadas } from '../ciclo/router.js';
import { enmascarar, lenguajeDe } from '../ciclo/mutacion.js';
import { clasificarRuta, esRutaDePrueba, validarRuta } from '../ciclo/protocolo-archivos.js';
import { crearCopia } from '../sandbox/staging.js';
import { cambiosDesde } from './cambios.js';
import { leerPruebas, ordenConCobertura, ordenLegible } from './lectura.js';
import { esArchivoDePruebas } from './pruebas-cambiadas.js';

/** Salida que se guarda de cada ejecución que hay que leer prueba a prueba. */
const SALIDA_LEGIBLE_MAX = 16 * 1024 * 1024;

/** Lo que acompaña a las pruebas (ayudas, simulaciones, preparación): se queda como está, igual que ellas. @param {string} ruta */
const acompanaPruebas = (ruta) => esRutaDePrueba(ruta) || esArchivoDePruebas(ruta)
  || /(?:^|\/)(?:__mocks__|__fixtures__|fixtures|testdata|test-utils|test-helpers)\/|(?:^|\/)(?:conftest\.py|setup-?tests?\.[cm]?[jt]sx?|(?:jest|vitest)\.setup\.[^/]+)$/i.test(ruta);

/** No cambian cómo se ejecutan ni el código ni sus pruebas. */
const INOCUO = [
  /\.(?:md|mdx|rst|adoc)$/i, /(?:^|\/)(?:LICEN[CS]E|NOTICE|CHANGELOG|AUTHORS|CODEOWNERS)[^/]*$/i,
  /^\.(?:github|gitlab|circleci|vscode|idea|husky|claude|cursor|codex|gemini|agents|sdd|kiro|windsurf|opencode)\//,
  /(?:^|\/)\.(?:gitignore|gitattributes|editorconfig|gitlab-ci\.yml|prettierrc[^/]*|prettierignore|eslintrc[^/]*|eslintignore|npmignore|dockerignore|mcp\.json|keep|gitkeep)$/,
  /(?:^|\/)(?:eslint|prettier|stylelint|commitlint|lint-staged)\.config\.[^/]+$/, /(?:^|\/)(?:biome\.jsonc?|Dockerfile[^/]*|(?:docker-)?compose[^/]*\.ya?ml)$/,
  /(?:^|\/)\.env\.(?:example|sample|template|dist)$/, /(?:^|\/)\.(?:nvmrc|node-version|python-version|lintstagedrc[^/]*|stylelintrc[^/]*|markdownlint[^/]*)$/, /(?:^|\/)node_modules(?:\/|$)/,
];
/** ¿Un archivo así puede cambiar lo que hacen el código o sus pruebas? Un documento o la carpeta de Fragua, no. @param {string} ruta */
export const cuentaComoCambio = (ruta) => !INOCUO.some((re) => re.test(ruta));
/** ¿Se puede poner un error en él? Datos, estilos y páginas, no. @param {string} ruta */
const esCodigo = (ruta) => ![null, 'html'].includes(lenguajeDe(ruta));
/** Lo mismo para lo que está sin confirmar: un archivo nuevo que no es código (un registro, un informe) no es un cambio. @param {string} ruta @param {boolean} nuevo */
export const cuentaSinConfirmar = (ruta, nuevo) => cuentaComoCambio(ruta) && !(nuevo && !esCodigo(ruta));
const DE_DEPENDENCIAS = /(?:^|\/)(?:package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?|requirements[^/]*\.txt|Pipfile(?:\.lock)?|poetry\.lock|uv\.lock|go\.(?:mod|sum)|go\.work(?:\.sum)?)$/;
/** Claves de package.json que no cambian cómo se carga ni se prueba el código. */
const CLAVES_INOCUAS = new Set(['name', 'version', 'description', 'keywords', 'author', 'contributors', 'license', 'repository', 'homepage', 'bugs', 'funding', 'files', 'private', 'publishConfig', 'packageManager', 'engines', 'lint-staged', 'eslintConfig', 'eslintIgnore', 'prettier', 'stylelint', 'commitlint', 'husky', 'browserslist', 'sideEffects', 'bin', 'man', 'types', 'typings', 'maintainers']);
const CLAVES_DE_DEPENDENCIAS = new Set(['dependencies', 'devDependencies', 'peerDependencies', 'peerDependenciesMeta', 'optionalDependencies', 'bundledDependencies', 'bundleDependencies', 'overrides', 'resolutions']);

/**
 * Qué clase de cambio lleva un manifiesto que no vuelve a su versión anterior.
 * @param {string} ruta @param {string|null} antes @param {string|null} ahora
 * @returns {'nada'|'dependencias'|'configuracion'}
 */
export function cambioDeManifiesto(ruta, antes, ahora) {
  if (DE_DEPENDENCIAS.test(ruta)) return 'dependencias';
  if (antes === null || ahora === null) return 'configuracion';
  if (/(?:^|\/)package\.json$/.test(ruta)) {
    let a; let b;
    try { a = JSON.parse(antes); b = JSON.parse(ahora); } catch { return 'configuracion'; }
    const distintas = [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])].filter((k) => JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k]));
    // Un script que las pruebas no lanzan no cambia nada; los de «test» y los que se llaman entre sí, sí
    const pruebas = (/** @type {any} */ p) => JSON.stringify([p?.pretest, p?.test, p?.posttest]);
    const scriptsIguales = pruebas(a?.scripts) === pruebas(b?.scripts) && !/\b(?:npm|yarn|pnpm|bun|run-[sp]|wireit|turbo|nx|lerna)\b/.test(pruebas(b?.scripts));
    const otras = distintas.filter((k) => !CLAVES_INOCUAS.has(k) && !(k === 'scripts' && scriptsIguales));
    if (otras.some((k) => !CLAVES_DE_DEPENDENCIAS.has(k))) return 'configuracion';
    return otras.length > 0 ? 'dependencias' : 'nada';
  }
  if (/(?:^|\/)pyproject\.toml$/.test(ruta)) {
    // Las secciones de herramientas (pytest, coverage…) mandan en las pruebas; el resto son datos del paquete y dependencias
    const herramientas = (/** @type {string} */ t) => t.replace(/\r\n/g, '\n').split(/^(?=\[)/m).filter((s) => /^\[+tool\.(?!poetry\b|uv\b|ruff\b|black\b|mypy\b|pdm\b|hatch\b)/.test(s)).map((s) => s.trim()).join('\n');
    return herramientas(antes) === herramientas(ahora) ? 'dependencias' : 'configuracion';
  }
  return 'configuracion';
}

/**
 * El código sin comentarios ni espacios sobrantes: dos versiones iguales así hacen lo mismo.
 * @param {string} ruta @param {string} texto
 */
function soloCodigo(ruta, texto) {
  const lenguaje = lenguajeDe(ruta);
  if (lenguaje === null || lenguaje === 'html') return texto;
  const normal = texto.replace(/\r\n/g, '\n');
  const tapado = enmascarar(normal, /** @type {any} */ (lenguaje));
  let s = '';
  for (let i = 0; i < normal.length; i++) s += tapado[i] === ' ' && normal[i] !== '\n' ? ' ' : normal[i];
  return s.split('\n').map((l) => l.trimEnd()).filter((l) => l !== '').join('\n');
}

/**
 * Qué cambiar en la copia del rojo: el código de producción cambiado o borrado desde la referencia vuelve a su versión y el nuevo se
 * quita; las pruebas y lo que las acompaña se quedan como están. Sin ejecutar nada del repositorio (cambios.js).
 * @param {string} cwd @param {string} referencia
 */
export async function planDeRojo(cwd, referencia) {
  const vetadas = leerRutasProtegidas(cwd);
  const deProduccion = (/** @type {string} */ ruta) => !acompanaPruebas(ruta) && clasificarRuta(ruta, vetadas) === null && validarRuta(cwd, ruta, { vetadas }).ok === true;
  const c = await cambiosDesde(cwd, referencia, { esValida: deProduccion, conAusentes: true });
  if (c.ok === false) return { ok: /** @type {const} */ (false), error: c.error.replace(/--desde/g, '--rojo-desde').replace(' Indica los archivos con --archivos <a,b>.', '') };
  const nuevos = new Set(c.nuevos);
  /** @type {{ ruta: string, original: Buffer }[]} */ const revertir = [];
  /** @type {string[]} */ const sinOriginal = [];
  /** @type {string[]} */ let sinReponer = [];
  for (const ruta of [...c.archivos, ...c.demasiadoGrandes, ...c.ausentes]) {
    if (nuevos.has(ruta)) continue;
    const original = c.filtrados.includes(ruta) ? null : c.bytesDe(ruta);
    if (original === null) sinOriginal.push(ruta); else revertir.push({ ruta, original });
  }
  // Un archivo de datos con un filtro de git (un cuaderno, git-lfs) se queda como está: no puede ser la causa del rojo
  const deDatos = sinOriginal.filter((ruta) => c.filtrados.includes(ruta) && !esCodigo(ruta));
  if (deDatos.length < sinOriginal.length + revertir.length + nuevos.size) { sinReponer = deDatos; for (const ruta of deDatos) sinOriginal.splice(sinOriginal.indexOf(ruta), 1); }
  const leer = (/** @type {string} */ ruta) => { try { return fs.readFileSync(path.resolve(cwd, ruta), 'utf8'); } catch { return null; } };

  // Lo que cambió y se queda como está ahora también en el rojo
  const resto = await cambiosDesde(cwd, c.commit, { esValida: (ruta) => !acompanaPruebas(ruta) && !deProduccion(ruta), conAusentes: true });
  /** @type {string[]} */ const configuracion = [];
  /** @type {string[]} */ const dependencias = [];
  if (resto.ok === true) {
    for (const ruta of [...resto.archivos, ...resto.demasiadoGrandes, ...resto.ausentes]) {
      if (DE_DEPENDENCIAS.test(ruta)) { dependencias.push(ruta); continue; }
      if (!cuentaComoCambio(ruta)) continue;
      const clase = cambioDeManifiesto(ruta, resto.originalDe(ruta), leer(ruta));
      if (clase === 'dependencias') dependencias.push(ruta); else if (clase === 'configuracion') configuracion.push(ruta);
    }
  }
  // Documentos y código que solo cambia en comentarios o espacios: ninguna prueba puede notarlo
  const cuenta = cuentaComoCambio;
  const deCodigo = [
    ...[...nuevos].filter(cuenta), ...sinOriginal.filter(cuenta),
    ...revertir.filter((x) => cuenta(x.ruta)).filter((x) => { const ahora = leer(x.ruta); return ahora === null || soloCodigo(x.ruta, ahora) !== soloCodigo(x.ruta, x.original.toString('utf8')); }).map((x) => x.ruta),
  ];
  return {
    ok: /** @type {const} */ (true), referencia: String(referencia), commit: c.commit, revertir, quitar: [...nuevos], sinOriginal, sinReponer, soloFinDeLinea: c.soloFinDeLinea,
    configuracion, dependencias, enlaces: c.enlaces.filter(cuenta), sinListar: resto.ok === false ? resto.error : null, deCodigo, originalDe: c.originalDe,
  };
}

const lista = (/** @type {string[]} */ l) => l.slice(0, 5).join(', ') + (l.length > 5 ? ` y ${l.length - 5} más` : '');

/**
 * Lo que ya se sabe sin ejecutar nada; null si hay que ejecutar.
 * @param {any} plan @returns {{ motivoCodigo: string, motivo: string } | null}
 */
export function impedimentoDelPlan(plan) {
  if (plan.sinOriginal.length > 0) return { motivoCodigo: 'original_no_disponible', motivo: `no se pudo reconstruir la versión de la referencia de ${plan.sinOriginal.length} archivo(s) (${lista(plan.sinOriginal)}).` };
  if (plan.sinListar !== null) return { motivoCodigo: 'original_no_disponible', motivo: `no se pudo saber qué más cambió: ${plan.sinListar}` };
  if (plan.deCodigo.length === 0 && plan.enlaces.length === 0) return { motivoCodigo: 'no_aplicable', motivo: `no hay código de producción cambiado desde ${plan.referencia} (solo pruebas, configuración, documentos o comentarios): no hay nada que deba fallar sin el cambio.` };
  if (plan.enlaces.length > 0) return { motivoCodigo: 'cambio_sin_reponer', motivo: `cambiaron enlaces simbólicos (${lista(plan.enlaces)}), que no se reponen: un fallo sin el cambio podría deberse a eso.` };
  if (plan.configuracion.length > 0) return { motivoCodigo: 'cambio_sin_reponer', motivo: `también cambió la configuración (${lista(plan.configuracion)}), que no se repone: un fallo sin el cambio podría deberse a eso y no a tu código.` };
  return null;
}

/** El mismo aislamiento con otra orden, como hace la medición del ciclo. @param {any} sandbox @param {string} comando @param {number} [n] */
export function conOrden(sandbox, comando, n = 0) {
  if (typeof sandbox.conComando === 'function') return sandbox.conComando(comando);
  return new sandbox.constructor({ ...sandbox.o, testCmd: comando, runId: `${sandbox.o.runId}-lee${n}`, salidaMaxBytes: SALIDA_LEGIBLE_MAX, cli: sandbox.cli ?? sandbox.o.cli });
}

/** Las pruebas que fallan en una lectura, contando las de un archivo que no carga. @param {import('./lectura.js').Lectura} l @param {import('./lectura.js').Prueba[]} conocidas  las del verde */
function fallidas(l, conocidas) {
  const f = new Set(l.pruebas.filter((p) => p.estado === 'falla').map((p) => p.id));
  const bien = new Set(l.pruebas.filter((p) => p.estado !== 'falla').map((p) => p.id));
  for (const p of conocidas) if (l.noCargan.includes(p.archivo) && !bien.has(p.id)) f.add(p.id);
  return f;
}

/**
 * Con el verde ya visto, comprueba que las mismas pruebas fallan sin el cambio (dos veces), pasan con él (tres) y notan un error.
 * @param {{ cwd: string, plan: any, sandbox: any, comando: string, lenguaje: string, temporal?: string, topeMs?: number }} o
 * @returns {Promise<Record<string, any>>}  el bloque `rojoVerde` del resultado; `comprobado` solo si todo lo sostiene
 */
export async function demostrar({ cwd, plan, sandbox, comando, lenguaje, temporal, topeMs }) {
  const base = {
    referencia: plan.referencia, revertidos: plan.revertir.map((/** @type {any} */ x) => x.ruta), quitados: plan.quitar,
    comprobado: false, rojo: 'no_ejecutado', codigoRojo: /** @type {number|null} */ (null), aviso: /** @type {string|null} */ (null), avisoCodigo: /** @type {string|null} */ (null), pasadas: { rojos: 0, verdes: 1 },
  };
  const no = (/** @type {string} */ motivoCodigo, /** @type {string} */ motivo, /** @type {Record<string, any>} */ mas = {}) => ({ ...base, ...mas, comprobado: false, motivoCodigo, motivo });
  const antes = impedimentoDelPlan(plan);
  if (antes) return no(antes.motivoCodigo, antes.motivo);

  const madre = fs.mkdtempSync(path.join(temporal ?? os.tmpdir(), 'forge-rojo-'));
  try {
    const copia = path.join(madre, 'copia');
    crearCopia(cwd, copia, { privada: true });
    const fallo = reponer(copia, plan);
    if (fallo) return no('original_no_disponible', fallo);
    // CA-001-11: el mismo criterio que `fragua run`; se mira la copia, que es lo que se ejecutaría
    const sinOrden = problemaConOrdenDePruebas(copia, comando);
    if (sinOrden) return no('rojo_no_demostrado', sinOrden, { rojo: 'sin_pruebas' });

    let packageJson = null;
    try { packageJson = fs.readFileSync(path.join(cwd, 'package.json'), 'utf8'); } catch { /* no es de Node */ }
    const legible = ordenLegible({ lenguaje, testCmd: comando, packageJson, marca: `fragua-${randomBytes(8).toString('hex')}` });
    /** @type {any[]} */ const prestados = [];
    const prestado = (/** @type {string} */ orden) => { const s = conOrden(sandbox, orden, prestados.length); prestados.push(s); return s; };
    const lector = 'motivo' in legible ? sandbox : prestado(legible.comando);
    try {
      const existe = (/** @type {string} */ ruta) => validarRuta(cwd, ruta).ok === true && fs.existsSync(path.join(cwd, ruta));
      const leer = (/** @type {any} */ e) => ('motivo' in legible ? null : leerPruebas(legible, e, existe));

      // Primer rojo: si pasa, se acabó. Es el caso barato y el más frecuente cuando falta una prueba
      const r1 = await ejecutarRojo(lector, copia, comando);
      base.pasadas.rojos = 1;
      base.codigoRojo = r1.codigo;
      base.rojo = r1.rojo;
      if (r1.rojo !== 'falla') return no(r1.rojo === 'pasa' ? 'rojo_no_demostrado' : 'rojo_no_concluyente', motivoSinRojo(r1.rojo, plan.referencia));
      if ('motivo' in legible) return no('salida_no_reconocida', `las pruebas fallan sin el cambio, pero no se puede saber cuáles: ${legible.motivo}.`);
      const r2 = await ejecutarRojo(lector, copia, comando);
      base.pasadas.rojos = 2;
      if (r2.rojo !== 'falla') return no('resultado_inestable', 'sin el cambio, las pruebas fallaron una vez y la siguiente no: el resultado depende de la suerte, no de tu código.');

      const rojos = [leer(r1.ejecucion), leer(r2.ejecucion)];
      if (rojos[0] === null || rojos[1] === null) return no('salida_no_reconocida', 'no se pudo leer qué pruebas fallaron sin el cambio.');

      // El último verde dice además qué líneas ejecutan las pruebas, si el ejecutor lo trae: un error en una línea que nadie ejecuta no dice nada
      const cobertura = ordenConCobertura(legible, { lenguaje, testCmd: comando, packageJson });
      /** @type {((ruta: string, linea: number) => boolean)|null} */ let coberturaDe = null;
      /** @type {(import('./lectura.js').Lectura)[]} */ const verdes = [];
      for (let i = 0; i < 2; i++) {
        const conLineas = i === 1 && cobertura?.legible === true;
        const v = await (conLineas ? prestado(cobertura.comando) : lector).test(cwd);
        base.pasadas.verdes++;
        const cat = clasificar(v, { hayPruebas: true, pruebasIntactas: true });
        if (cat === 'infra_error') return no('rojo_no_concluyente', 'el entorno falló al repetir las pruebas con el cambio.');
        if (cat !== 'pass') return no('resultado_inestable', `con el cambio, las pruebas pasaron ${base.pasadas.verdes - 1} de ${base.pasadas.verdes} veces: el resultado depende de la suerte.`);
        const l = leer(v);
        if (l === null) return no('salida_no_reconocida', 'no se pudo leer qué pruebas se ejecutaron con el cambio.');
        if (l.cortados.length > 0) return no('pruebas_cortadas', `${lista(l.cortados)} terminó antes de ejecutar todas sus pruebas: algo cerró el proceso.`);
        verdes.push(l);
        if (conLineas) coberturaDe = cobertura.leer(String(v.stdout ?? ''));
      }
      const [f1, f2] = [fallidas(rojos[0], verdes[0].pruebas), fallidas(rojos[1], verdes[0].pruebas)];
      const pasanDespues = new Set(verdes[1].pruebas.filter((p) => p.estado === 'pasa').map((p) => p.id));
      let R = verdes[0].pruebas.filter((p) => p.estado === 'pasa' && pasanDespues.has(p.id) && f1.has(p.id) && f2.has(p.id));
      if (R.length === 0) return no('resultado_inestable', 'ninguna prueba falla las dos veces sin el cambio y pasa siempre con él: lo que falla no es siempre lo mismo.');

      // Si su archivo no carga sin el cambio, «fallan» también las que ya pasaban antes: esas no demuestran nada
      const deVerdad = new Set(rojos.flatMap((l) => /** @type {any} */ (l).pruebas.filter((/** @type {any} */ p) => p.estado === 'falla').map((/** @type {any} */ p) => p.id)));
      const porCarga = R.filter((p) => !deVerdad.has(p.id));
      const previas = porCarga.length > 0 ? await pasabanAntes({ cwd, plan, madre, lector, leer, pruebas: porCarga, todas: verdes[0].pruebas }) : { pasaba: () => false, dudoso: false };
      R = R.filter((p) => deVerdad.has(p.id) || !previas.pasaba(p));
      if (R.length === 0) return no('rojo_no_demostrado', 'sin el cambio no carga el archivo de pruebas, pero todas sus pruebas ya pasaban con el código de antes: ninguna demuestra lo que cambiaste. Si tocaste una para comprobar lo nuevo, ponle otro nombre.');

      if (cobertura?.legible === false && (lenguaje === 'go' || traeCoverage(cwd))) {
        const v = await prestado(cobertura.comando).test(cwd);
        let modulo = '';
        try { modulo = /^module\s+(\S+)/m.exec(fs.readFileSync(path.join(cwd, 'go.mod'), 'utf8'))?.[1] ?? ''; } catch { /* no es de Go */ }
        if (v.exitCode === 0) coberturaDe = cobertura.leer(`${v.stdout ?? ''}\n${v.stderr ?? ''}`, modulo);
      }
      const { medirErrores } = await import('./mutacion.js');
      const m = await medirErrores({ cwd, plan, R, lector, leer, coberturaDe, lenguaje, temporal, topeMs });
      const pruebas = R.slice(0, 20).map((p) => `${p.archivo}: ${p.nombre}`);
      const medida = m.medida;
      // Lo que limita el «sí» aunque un error se haya notado
      const datos = plan.deCodigo.filter((/** @type {string} */ ruta) => !esCodigo(ruta));
      const limites = [
        ...(datos.length > 0 && datos.length < plan.deCodigo.length ? [`También cambiaron archivos que no son código (${lista(datos)}): sin ellos las pruebas podrían fallar solo por eso.`] : []),
        ...(previas.dudoso ? ['Sin el cambio no carga el archivo de pruebas y no pude separar las nuevas de las que ya pasaban: mira que las nuevas comprueben algo.'] : []),
        ...(plan.sinReponer.length > 0 ? [`No pude reponer ${lista(plan.sinReponer)} (git les aplica un filtro): las pruebas se ejecutaron siempre con su versión actual.`] : []),
      ];
      if (m.motivoCodigo) return no(m.motivoCodigo, String(m.motivo), { pruebas, medida });
      // Un archivo que se ejecutó y del que no se saltó nada: que alguna de sus pruebas lleve una marca con condición no importa aquí
      const conSaltadas = new Set(verdes[0].pruebas.filter((p) => p.estado === 'saltada').map((p) => p.archivo));
      const enteros = [...new Set(verdes[0].pruebas.map((p) => p.archivo))].filter((a) => !conSaltadas.has(a));
      return { ...base, comprobado: true, motivo: null, pruebas, medida, graves: m.graves ?? [], enteros, aviso: [...limites, m.aviso].filter(Boolean).join(' ') || null, avisoCodigo: m.avisoCodigo ?? (limites.length > 0 ? 'causa_sin_separar' : null) };
    } finally {
      for (const s of prestados) if (s !== sandbox && Array.isArray(s.copiasSinBorrar) && Array.isArray(sandbox.copiasSinBorrar)) sandbox.copiasSinBorrar.push(...s.copiasSinBorrar);
    }
  } finally {
    try { fs.rmSync(madre, { recursive: true, force: true }); } catch { /* se barre con el temporal */ }
  }
}

/**
 * Qué pruebas pasaban ya antes del cambio: las de la referencia, con el código de la referencia. Cuesta una ejecución, y solo hace
 * falta si un archivo que ya existía no carga. `dudoso`: de alguna no se pudo saber.
 * @param {{ cwd: string, plan: any, madre: string, lector: any, leer: (e: any) => import('./lectura.js').Lectura|null, pruebas: import('./lectura.js').Prueba[], todas: import('./lectura.js').Prueba[] }} o
 * @returns {Promise<{ pasaba: (p: import('./lectura.js').Prueba) => boolean, dudoso: boolean }>}
 */
async function pasabanAntes({ cwd, plan, madre, lector, leer, pruebas, todas }) {
  const noSeSabe = { pasaba: () => false, dudoso: true };
  const c = await cambiosDesde(cwd, plan.commit, { esValida: (ruta) => acompanaPruebas(ruta) && validarRuta(cwd, ruta).ok === true, conAusentes: true });
  if (c.ok === false) return noSeSabe;
  const nuevos = new Set(c.nuevos);
  // Un archivo que falta puede haber cambiado de nombre: sus pruebas ya pasaban, con otra ruta
  if (c.ausentes.length === 0 && pruebas.every((p) => nuevos.has(p.archivo))) return { pasaba: () => false, dudoso: false };
  /** @type {{ ruta: string, original: Buffer }[]} */ const revertir = [];
  for (const ruta of [...c.archivos, ...c.demasiadoGrandes, ...c.ausentes].filter((x) => !nuevos.has(x))) {
    const original = c.filtrados.includes(ruta) ? null : c.bytesDe(ruta);
    if (original === null) return noSeSabe;
    revertir.push({ ruta, original });
  }
  const copia = path.join(madre, 'antes');
  crearCopia(cwd, copia, { privada: true });
  if (reponer(copia, { quitar: [...plan.quitar, ...nuevos], revertir: [...plan.revertir, ...revertir] })) return noSeSabe;
  const e = await lector.test(copia);
  const cat = clasificar(e, { hayPruebas: true, pruebasIntactas: true });
  if (cat === 'infra_error' || cat === 'timeout') return noSeSabe;
  const l = leer(e);
  // Antes no había ninguna prueba: todas son nuevas
  if (l === null) return e.exitCode === 5 || /^Ran 0 tests\b/m.test(`${e.stdout ?? ''}\n${e.stderr ?? ''}`) ? { pasaba: () => false, dudoso: false } : noSeSabe;
  const bien = l.pruebas.filter((p) => p.estado === 'pasa');
  const ids = new Set(bien.map((p) => p.id));
  const deLosQueFaltan = new Set(bien.filter((p) => c.ausentes.includes(p.archivo)).map((p) => p.nombre));
  // Dos pruebas con el mismo nombre se numeran por orden: si ahora hay otra cantidad, no se sabe cuál es cuál
  const cuenta = (/** @type {import('./lectura.js').Prueba[]} */ todo, /** @type {import('./lectura.js').Prueba} */ p) => todo.filter((q) => q.archivo === p.archivo && q.nombre === p.nombre).length;
  return {
    pasaba: (p) => ids.has(p.id) || (nuevos.has(p.archivo) && deLosQueFaltan.has(p.nombre)),
    dudoso: pruebas.some((p) => { const antes = cuenta(l.pruebas, p); return antes > 0 && antes !== cuenta(todas, p); }),
  };
}

/** ¿El proyecto declara el módulo que mide las líneas en Python? Sin él, pedirlo es una ejecución perdida. @param {string} cwd */
function traeCoverage(cwd) {
  return ['requirements.txt', 'requirements-dev.txt', 'pyproject.toml'].some((f) => { try { return /\bcoverage\b|\bpytest-cov\b/.test(fs.readFileSync(path.join(cwd, f), 'utf8')); } catch { return false; } });
}

/** Un archivo de solo lectura del proyecto también lo es en la copia, y hay que cambiarlo. @param {string} abs @param {string|Buffer} contenido */
export function escribirEnCopia(abs, contenido) {
  if (fs.existsSync(abs)) fs.chmodSync(abs, 0o644);
  fs.writeFileSync(abs, contenido);
}

/** Deja la copia con el código de la referencia. Devuelve por qué no pudo, o null. @param {string} copia @param {any} plan */
export function reponer(copia, plan) {
  const dentro = (/** @type {string} */ ruta) => {
    const abs = path.resolve(copia, ruta);
    if (!abs.startsWith(copia + path.sep)) throw new Error(`ruta fuera de la copia: ${ruta}`);
    return abs;
  };
  try {
    // Primero se quita lo nuevo: puede ocupar el sitio de lo que vuelve (una carpeta donde había un archivo, o el mismo nombre con otras mayúsculas)
    for (const ruta of plan.quitar) {
      const abs = dentro(ruta);
      if (fs.existsSync(abs)) fs.chmodSync(abs, 0o644);
      fs.rmSync(abs, { force: true });
    }
    for (const { ruta, original } of plan.revertir) {
      const abs = dentro(ruta);
      if (fs.existsSync(abs) && fs.statSync(abs).isDirectory()) fs.rmdirSync(abs);   // solo si quedó vacía
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      escribirEnCopia(abs, original);
    }
    return null;
  } catch (e) {
    return `no se pudo reconstruir el código de la referencia (${/** @type {any} */ (e)?.code ?? 'error'}).`;
  }
}

/** @param {any} lector @param {string} copia @param {string} comando */
async function ejecutarRojo(lector, copia, comando) {
  const ejecucion = await lector.test(copia);
  const cat = clasificar(ejecucion, { hayPruebas: true, pruebasIntactas: true });
  const rojo = cat === 'fail' && !sinPruebasEjecutadas(ejecucion, comando) ? 'falla' : cat === 'pass' ? 'pasa' : cat === 'fail' ? 'sin_pruebas' : cat;
  return { rojo, codigo: /** @type {number|null} */ (ejecucion.exitCode ?? null), ejecucion };
}

/** @param {string} rojo @param {string} referencia */
function motivoSinRojo(rojo, referencia) {
  return /** @type {Record<string, string>} */ ({
    pasa: `las pruebas también pasan con el código de antes (${referencia}): no demuestran el cambio.`,
    sin_pruebas: 'con el código de la referencia no se ejecutó ninguna prueba.',
    timeout: 'con el código de la referencia las pruebas superaron el tiempo máximo (no cuenta como rojo).',
    infra_error: 'el entorno falló al ejecutar el rojo (no cuenta como rojo).',
  })[rojo] ?? 'el rojo no es concluyente.';
}
