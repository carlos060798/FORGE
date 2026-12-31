// @ts-check
/**
 * instalacion-node.js — Instalar con pnpm, Yarn, Bun o npm las versiones del archivo de bloqueo, sin ejecutar nada del proyecto
 *
 * El contexto de construcción lleva solo el archivo de bloqueo y una copia de cada package.json con las claves que declaran
 * dependencias. Lo que puede ejecutar código o llevar credenciales no entra: `.npmrc`, `.yarnrc`, `.yarnrc.yml` y su `yarnPath`,
 * complementos de Yarn, `.pnpmfile.cjs`, `configDependencies`, `bunfig.toml`, `packageManager` (haría descargar otro gestor) y los
 * guiones. Los guiones de las dependencias tampoco se ejecutan.
 *
 * Cada gestor va con versión fija y se comprueba su sha512 antes de usarlo. Para actualizar uno: `npm view <paquete>@<versión>
 * dist.integrity`, pasarlo a hexadecimal, y repetir tests/gestores-docker.test.js.
 */

import { bloquesYaml, leerPaquete, leerTexto, paquetesDelEspacio } from './manifiestos.js';

const DEPS = '/deps';
const TRABAJO = '/deps/work';
/** Dentro de la imagen: lo que Fragua añade para instalar y para arrancar. */
const DIR_FRAGUA = '/opt/fragua';
export const ARRANQUE = `${DIR_FRAGUA}/arranque.sh`;

/** @typedef {{ url: string, sha512: string }} Descarga */
const NPM = 'https://registry.npmjs.org';
/** Huellas tomadas del registro de npm el 2026-12-29. @type {Record<string, Descarga>} */
export const HERRAMIENTAS = {
  pnpm10: { url: `${NPM}/pnpm/-/pnpm-10.34.10.tgz`, sha512: 'd3f54fd81d194586d220d5aeb3989e627aa3cd0ad8a26162bae2a4a6e0a4178d5e99056d8d33f63034b0633da942c7f59f843baba3716a9837a826c9aaa01e4a' },
  pnpm8: { url: `${NPM}/pnpm/-/pnpm-8.15.9.tgz`, sha512: '499434c9d8fdd1a2794ebf4552b3b25c0a633abcee5bb15e7b5de90f32f47b513aca98cd5cfd001c31f0db454bc3804edccd578501e4ca293a6816166bbd9f81' },
  yarn4: { url: `${NPM}/@yarnpkg/cli-dist/-/cli-dist-4.19.0.tgz`, sha512: '8e3bf83483e5cfdef8094c4621d403b8aee645bd5fdba04521d90292e15c33feb82d3f6d4d1563eff52a12ff5b701f03285bed530ebcd02568ef56c406c1e3b8' },
  yarn3: { url: `${NPM}/@yarnpkg/cli-dist/-/cli-dist-3.8.7.tgz`, sha512: '60ca0094b47d7fe9315e32bbda0801222762dee95042b429312c73acb52dd0e524f5776cb76bf6e8b0526059733a6fbb291356818209a458c0f2e4670a0079c5' },
  // «baseline»: vale también en procesadores sin AVX2
  bunX64: { url: `${NPM}/@oven/bun-linux-x64-musl-baseline/-/bun-linux-x64-musl-baseline-1.5.0.tgz`, sha512: 'beee08033d689951a2eb87bf63566fec4f9fc5e973349b24fdebcf6c8ee93008e9c57659f233232d05d44c87e2e6d3f0accf57cebf1699c194a670b78511be53' },
  bunArm64: { url: `${NPM}/@oven/bun-linux-aarch64-musl/-/bun-linux-aarch64-musl-1.5.0.tgz`, sha512: 'b87305c3b2186b849d3b31b1d953aca47ce17e7a248630f38a34c121798b0cb32586bbb3b4835af1f3eb8252d770ef8d5bbd84733175bbf521ea614ab3eb62cd' },
};

const EXTRAER = 'mkdir -p /opt/gestor && tar -xzf /tmp/gestor.tgz -C /opt/gestor --strip-components=1 && rm /tmp/gestor.tgz';
const bajar = (/** @type {Descarga} */ h) => `wget -q -O /tmp/gestor.tgz ${h.url} && echo '${h.sha512}  /tmp/gestor.tgz' | sha512sum -c -`;

// ── Lo que entra en la preparación ───────────────────────────────────────────

const CLAVES = ['name', 'version', 'private', 'type', 'bin', 'dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'peerDependenciesMeta', 'dependenciesMeta', 'overrides', 'resolutions', 'workspaces', 'bundleDependencies', 'bundledDependencies', 'catalog', 'catalogs'];
const CLAVES_DE_PNPM = ['overrides', 'packageExtensions', 'ignoredOptionalDependencies', 'peerDependencyRules', 'allowedDeprecatedVersions'];
const elegir = (/** @type {Record<string, any>} */ o, /** @type {string[]} */ claves) => Object.fromEntries(claves.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));

/** El package.json con solo lo que declara dependencias. @param {Record<string, any>} p */
export function manifiestoLimpio(p) {
  const pnpm = elegir(p.pnpm, CLAVES_DE_PNPM);
  return JSON.stringify({ ...elegir(p, CLAVES), ...(Object.keys(pnpm).length > 0 ? { pnpm } : {}) }, null, 2) + '\n';
}

/** Claves de pnpm-workspace.yaml que son datos: ni apuntan a programas ni llevan credenciales. */
const CLAVES_DE_ESPACIO = new Set(['packages', 'catalog', 'catalogs', 'overrides', 'packageExtensions', 'ignoredOptionalDependencies', 'peerDependencyRules', 'linkWorkspacePackages', 'preferWorkspacePackages', 'hoist', 'hoistPattern', 'publicHoistPattern', 'shamefullyHoist', 'hoistWorkspacePackages', 'dedupePeerDependents', 'resolvePeersFromWorkspaceRoot']);

/** @param {string} texto @returns {string|null} */
export function espacioDePnpmLimpio(texto) {
  const b = bloquesYaml(texto);
  return b === null ? null : [...b].filter(([k, v]) => CLAVES_DE_ESPACIO.has(k) || /^nodeLinker:\s*['"]?(?:isolated|hoisted)['"]?\s*$/.test(v)).map(([, v]) => v).join('');
}

/** Ajustes de cómo se colocan los paquetes que se toman de `.npmrc`: solo estos, y solo con estos valores. */
const AJUSTE_DE_NPMRC = /^\s*(shamefully-hoist|hoist|node-linker)\s*=\s*(true|false|isolated|hoisted)\s*$/gm;

/** Las opciones de pnpm que hacen que su configuración coincida con la que generó el bloqueo. @param {string} raiz @param {string} lock */
function opcionesDePnpm(raiz, lock) {
  /** @type {Map<string, string>} */ const o = new Map();
  for (const m of (leerTexto(raiz, '.npmrc') ?? '').matchAll(AJUSTE_DE_NPMRC)) o.set(m[1], m[2]);
  for (const m of (bloquesYaml(lock)?.get('settings') ?? '').matchAll(/^ {2}(autoInstallPeers|excludeLinksFromLockfile|peersSuffixMaxLength): (true|false|\d{1,5})$/gm)) o.set(m[1].replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), m[2]);
  return [...o].map(([k, v]) => `--config.${k}=${v}`);
}

// ── Lo que no se puede instalar con su bloqueo ───────────────────────────────

const FUERA_DEL_REGISTRO = /^(?:file|link|portal|patch|exec|git|git\+[a-z]+|ssh|https?|github|gitlab|bitbucket|gist):|^[\w.-]+\/[\w.-]+(?:#|$)/i;
const DEPENDENCIAS = ['dependencies', 'devDependencies', 'optionalDependencies'];

/** @param {string} raiz @returns {{ dir: string, paquete: Record<string, any> }[]} */
const manifiestosDe = (raiz) => ['', ...paquetesDelEspacio(raiz)].map((dir) => ({ dir, paquete: leerPaquete(raiz, dir === '' ? 'package.json' : `${dir}/package.json`) }));

/** ¿Hay algo que instalar o que enlazar? @param {string} raiz */
export function declaraAlgoDeNode(raiz) {
  const m = manifiestosDe(raiz);
  return m.length > 1 || m.some(({ paquete }) => DEPENDENCIAS.some((k) => Object.keys(paquete[k] ?? {}).length > 0));
}

/**
 * Por qué no se pueden instalar las versiones del bloqueo, o null si se puede.
 * @param {string} raiz @param {'pnpm'|'yarn'|'bun'} gestor @param {string} archivo @returns {string|null}
 */
export function problemaDeNode(raiz, gestor, archivo) {
  const manifiestos = manifiestosDe(raiz);
  for (const { dir, paquete } of manifiestos) {
    for (const k of [...DEPENDENCIAS, 'resolutions', 'overrides']) {
      for (const [nombre, v] of Object.entries(paquete[k] ?? {})) {
        if (typeof v === 'string' && FUERA_DEL_REGISTRO.test(v)) return `${dir ? `${dir}/` : ''}package.json pide ${nombre} fuera del registro de npm (${v.split(/[:/]/)[0]}…)`;
      }
    }
    if (Object.values(paquete.dependenciesMeta ?? {}).some((/** @type {any} */ x) => x?.injected === true)) return 'usa paquetes propios «injected»';
  }
  if (archivo === 'bun.lockb') return 'es el formato binario antiguo de Bun; conviértelo con «bun install --save-text-lockfile»';
  const lock = leerTexto(raiz, archivo) ?? '';
  if (/^\s*"?patchedDependencies"?:/m.test(lock)) return 'el proyecto aplica parches propios a sus dependencias';
  if (gestor === 'pnpm') {
    if (versionDePnpm(lock) === null) return 'está en un formato de pnpm que Fragua no admite (se admiten el 6 y el 9)';
    if (bloquesYaml(lock) === null) return 'tiene una forma que Fragua no reconoce';
    if (/^\s+resolution: \{[^}]*\b(?:type: (?:git|directory|binary|variations)|repo:|directory:|tarball: ['"]?(?!https:))/m.test(lock)) return 'tiene dependencias que vienen de git o de una carpeta';
    const espacio = leerTexto(raiz, 'pnpm-workspace.yaml');
    if (espacio !== null && bloquesYaml(espacio) === null) return 'pnpm-workspace.yaml tiene una forma que Fragua no reconoce';
    return null;
  }
  if (gestor === 'bun') {
    if (!/^\s*"lockfileVersion": [0-2],$/m.test(lock)) return 'está en un formato de Bun que Fragua no admite';
    for (const m of lock.matchAll(/^\s+"[^"]+": \["(@?[^@"]+)@([^"]*)"/gm)) if (!/^(?:\d|workspace:)/.test(m[2])) return `${m[1]} no viene del registro de npm (${m[2].split(/[:/]/)[0]}…)`;
    return null;
  }
  if (esYarn1(lock)) {
    if (/^\s+resolved "(?!https:\/\/)|\.git#/m.test(lock)) return 'tiene dependencias que vienen de git o de una carpeta';
    const falta = faltaEnYarn1(lock, manifiestos.map((m) => m.paquete));
    return falta ? `no tiene la versión de ${falta}: ejecuta «yarn install» y guarda el archivo` : null;
  }
  if (manifiestos.some(({ paquete }) => DEPENDENCIAS.some((k) => Object.values(paquete[k] ?? {}).some((x) => String(x).startsWith('catalog:'))))) return 'el proyecto toma versiones del catálogo de .yarnrc.yml, que Fragua no lee';
  const v = Number(/^__metadata:\n(?: .*\n)*? {2}version: (\d+)/m.exec(lock)?.[1] ?? 0);
  if (v < 4) return 'está en un formato de Yarn que Fragua no admite';
  for (const m of lock.matchAll(/^ {2}resolution: "(@?[^@"]+)@([^"]*)"$/gm)) {
    if (!/^(?:npm:|workspace:|patch:[^#]*@npm%3A[^#]*#(?:optional!|~)?builtin<)/.test(m[2])) return `${m[1]} no viene del registro de npm (${m[2].split(/[:/]/)[0]}…)`;
  }
  return null;
}

const esYarn1 = (/** @type {string} */ lock) => /^# yarn lockfile v1$/m.test(lock) || !/^__metadata:$/m.test(lock);
/** @param {string} lock @returns {'pnpm10'|'pnpm8'|null} */
function versionDePnpm(lock) {
  const v = /^lockfileVersion: ['"]?(\d+)\.\d+['"]?$/m.exec(lock)?.[1];
  return v === '9' ? 'pnpm10' : v === '6' ? 'pnpm8' : null;
}

/** Yarn 1 puede completar por su cuenta un bloqueo incompleto de un espacio aunque se le pida que no. @param {string} lock @param {Record<string, any>[]} paquetes */
function faltaEnYarn1(lock, paquetes) {
  const claves = new Set([...lock.matchAll(/^(\S.*):$/gm)].flatMap((m) => m[1].split(', ').map((c) => c.replace(/^"|"$/g, ''))));
  const propios = new Set(paquetes.map((p) => p.name));
  const fijadas = Object.keys(paquetes[0]?.resolutions ?? {});
  for (const p of paquetes) for (const k of DEPENDENCIAS) for (const [n, v] of Object.entries(p[k] ?? {})) {
    if (!propios.has(n) && !claves.has(`${n}@${v}`) && !fijadas.some((f) => f === n || f.endsWith(`/${n}`))) return `${n}@${v}`;
  }
  return null;
}

// ── Guiones fijos que entran en la imagen ────────────────────────────────────

/**
 * Yarn moderno reescribe el bloqueo al cambiar de versión de formato, y con --immutable eso es un error. Se le deja escribir y se
 * exige que lo resuelto sea exactamente lo mismo.
 */
const COMPARAR_YARN = `const fs = require('fs');
const leer = (f) => [...new Set([...fs.readFileSync(f, 'utf8').matchAll(/^ {2}resolution: "([^"]+)"$/gm)].map((m) => m[1].replace(/::.*$/, '')))].sort();
const [antes, ahora] = [leer('/tmp/yarn.lock.antes'), leer('${DEPS}/yarn.lock')];
const distintas = [...ahora.filter((x) => !antes.includes(x)), ...antes.filter((x) => !ahora.includes(x))];
if (distintas.length > 0) { console.error('yarn.lock no concuerda con package.json: ' + distintas.slice(0, 5).join(', ')); process.exit(1); }
`;

/**
 * El gestor enlaza cada paquete propio a /deps/<paquete>, donde solo está su package.json. El código está en la copia de trabajo,
 * que se monta en /deps/work: los enlaces se llevan allí.
 */
const ENLAZAR = `const fs = require('fs');
const path = require('path');
const paquetes = fs.readFileSync('${DIR_FRAGUA}/paquetes.txt', 'utf8').split('\\n').filter(Boolean).sort((a, b) => b.length - a.length);
function mirar(dir) {
  let l = [];
  try { l = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of l) {
    const r = path.join(dir, e.name);
    if (e.isSymbolicLink()) {
      const t = path.resolve(dir, fs.readlinkSync(r));
      const p = paquetes.find((x) => t === '${DEPS}/' + x || t.startsWith('${DEPS}/' + x + '/'));
      if (p === undefined || t.startsWith('${DEPS}/' + p + '/node_modules/')) continue;
      fs.unlinkSync(r);
      fs.symlinkSync('${TRABAJO}' + t.slice('${DEPS}'.length), r);
    } else if (e.isDirectory() && (e.name.startsWith('@') || e.name === '.bin')) mirar(r);
  }
}
const deps = '${DEPS}/node_modules';
mirar(deps);
for (const p of paquetes) mirar('${DEPS}/' + p + '/node_modules');
let internas = [];
try { internas = fs.readdirSync(deps + '/.pnpm'); } catch { /* no es pnpm */ }
for (const x of internas) mirar(deps + '/.pnpm/' + (x === 'node_modules' ? x : x + '/node_modules'));
`;

/**
 * Arranque dentro del contenedor, con texto fijo: la orden del proyecto va como argumentos, nunca dentro del guion. Enlaza las
 * dependencias propias de cada paquete en la copia desechable, entra en el paquete, ejecuta y quita los enlaces.
 */
const GUION_DE_ARRANQUE = `rel=$1
shift
while IFS= read -r d; do
  if [ -d "${DEPS}/$d/node_modules" ] && [ -d "./$d" ] && [ ! -e "./$d/node_modules" ] && [ ! -L "./$d/node_modules" ]; then
    ln -s "${DEPS}/$d/node_modules" "./$d/node_modules" || { echo "Fragua: no se pudieron enlazar las dependencias de $d" >&2; exit 125; }
  fi
done < ${DIR_FRAGUA}/paquetes.txt
cd "./$rel" || exit 125
if [ -n "$rel" ]; then PATH="${DEPS}/$rel/node_modules/.bin:$PATH"; export PATH; fi
"$@"
codigo=$?
cd ${TRABAJO} || exit "$codigo"
while IFS= read -r d; do
  if [ -L "./$d/node_modules" ]; then rm -f "./$d/node_modules"; fi
done < ${DIR_FRAGUA}/paquetes.txt
exit "$codigo"
`;

// ── La imagen ────────────────────────────────────────────────────────────────

/**
 * Qué se copia y cómo se instala. null: es el caso de siempre (npm con un solo paquete), que lleva preparar-imagen.js.
 * @param {string} raiz @param {string} base @param {{ gestor: string, archivo: string }|null} bloqueo  uno que se puede respetar, o ninguno
 * @returns {{ archivos: { ruta: string, contenido: string }[], dockerfile: string, paquetes: string[] }|null}
 */
export function instalacionDeNode(raiz, base, bloqueo) {
  const paquetes = paquetesDelEspacio(raiz);
  const gestor = bloqueo?.gestor ?? 'npm';
  if (gestor === 'npm' && paquetes.length === 0) return null;
  const lock = bloqueo ? leerTexto(raiz, bloqueo.archivo) ?? '' : '';
  /** @type {{ ruta: string, contenido: string }[]} */
  const archivos = manifiestosDe(raiz).map(({ dir, paquete }) => ({ ruta: `proyecto/${dir ? `${dir}/` : ''}package.json`, contenido: manifiestoLimpio(paquete) }));
  // La huella de `.pnpmfile.cjs` se quita: ese archivo no entra, y las versiones ya están decididas en el bloqueo
  if (bloqueo) archivos.push({ ruta: `proyecto/${bloqueo.archivo}`, contenido: gestor === 'pnpm' ? lock.replace(/^pnpmfileChecksum:.*\n/m, '') : lock });

  /** @type {string[]} */ const antes = [];
  /** @type {string[]} */ const entorno = [];
  let instalar;
  if (gestor === 'pnpm') {
    const espacio = leerTexto(raiz, 'pnpm-workspace.yaml');
    const limpio = espacio === null ? null : espacioDePnpmLimpio(espacio);
    if (limpio) archivos.push({ ruta: 'proyecto/pnpm-workspace.yaml', contenido: limpio });
    antes.push(`RUN ${bajar(HERRAMIENTAS[versionDePnpm(lock) ?? 'pnpm10'])} && ${EXTRAER} && ln -s /opt/gestor/bin/pnpm.cjs /usr/local/bin/pnpm && chmod +x /opt/gestor/bin/pnpm.cjs`);
    entorno.push('npm_config_manage_package_manager_versions=false npm_config_verify_deps_before_run=false');
    instalar = `pnpm install --frozen-lockfile --ignore-scripts --ignore-pnpmfile ${opcionesDePnpm(raiz, lock).join(' ')} --store-dir /tmp/almacen --reporter append-only && rm -rf /tmp/almacen /root/.cache /root/.local`;
  } else if (gestor === 'bun') {
    const caso = (/** @type {Descarga} */ h) => bajar(h);
    antes.push(`RUN case "$(apk --print-arch)" in x86_64) ${caso(HERRAMIENTAS.bunX64)} ;; aarch64) ${caso(HERRAMIENTAS.bunArm64)} ;; *) echo 'Bun no tiene versión para este procesador' >&2; false ;; esac && ${EXTRAER} && ln -s /opt/gestor/bin/bun /usr/local/bin/bun && chmod +x /opt/gestor/bin/bun`);
    instalar = 'bun install --frozen-lockfile --ignore-scripts --linker hoisted --cache-dir /tmp/almacen --no-progress && rm -rf /tmp/almacen';
  } else if (gestor === 'yarn' && esYarn1(lock)) {
    // Yarn 1 viene en la imagen base, fijada por su huella
    entorno.push('YARN_IGNORE_PATH=1');
    instalar = 'yarn install --frozen-lockfile --ignore-scripts --ignore-engines --non-interactive --cache-folder /tmp/almacen && rm -rf /tmp/almacen';
  } else if (gestor === 'yarn') {
    const formato = Number(/^ {2}version: (\d+)/m.exec(lock)?.[1]);
    const nivel = /^ {2}cacheKey: ['"]?\d+(?:c(\d))?['"]?$/m.exec(lock)?.[1] ?? 'mixed';
    antes.push(`RUN ${bajar(HERRAMIENTAS[formato >= 8 ? 'yarn4' : 'yarn3'])} && ${EXTRAER} && ln -sf /opt/gestor/bin/yarn.js /usr/local/bin/yarn && chmod +x /opt/gestor/bin/yarn.js`);
    archivos.push({ ruta: 'fragua/comparar-yarn.cjs', contenido: COMPARAR_YARN });
    entorno.push('YARN_IGNORE_PATH=1 YARN_NODE_LINKER=node-modules YARN_ENABLE_SCRIPTS=false YARN_ENABLE_TELEMETRY=0 YARN_ENABLE_GLOBAL_CACHE=false YARN_CACHE_FOLDER=/tmp/almacen');
    instalar = `cp yarn.lock /tmp/yarn.lock.antes && YARN_COMPRESSION_LEVEL=${nivel} yarn install --no-immutable && node ${DIR_FRAGUA}/comparar-yarn.cjs && rm -rf /tmp/almacen /tmp/yarn.lock.antes /root/.yarn .yarn`;
  } else {
    const orden = `${bloqueo ? 'npm ci' : 'npm install'} --ignore-scripts --no-audit --no-fund`;
    instalar = bloqueo ? orden : `${orden} || ${orden} --legacy-peer-deps`;
  }
  if (paquetes.length > 0) archivos.push(
    { ruta: 'fragua/paquetes.txt', contenido: paquetes.map((p) => `${p}\n`).join('') },
    { ruta: 'fragua/enlazar.cjs', contenido: ENLAZAR }, { ruta: 'fragua/arranque.sh', contenido: GUION_DE_ARRANQUE });
  const dockerfile = [
    `FROM ${base}`, ...antes, `WORKDIR ${DEPS}`,
    ...(archivos.some((a) => a.ruta.startsWith('fragua/')) ? [`COPY fragua/ ${DIR_FRAGUA}/`] : []),
    'COPY proyecto/ ./', ...entorno.map((e) => `ENV ${e}`),
    `RUN ${instalar}`, `ENV PATH=${DEPS}/node_modules/.bin:$PATH`,
    ...(paquetes.length > 0 ? [`RUN node ${DIR_FRAGUA}/enlazar.cjs`] : []),
  ].join('\n') + '\n';
  return { archivos, dockerfile, paquetes };
}
