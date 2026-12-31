// @ts-check
/**
 * modos/detectores.js — Disparadores de riesgo DETERMINISTAS (spec 2026-11-27-modos-de-riesgo-y-persona, HU-004, RF-007).
 *
 * Conjunto mínimo de esta entrega, sin modelo (Principio VI) y sin ejecutar nada del proyecto. Solo lee, acotado:
 *   - manifiestos: package.json (dependencies, devDependencies, optionalDependencies, peerDependencies),
 *     requirements.txt, pyproject.toml → dependencias de pagos o de autenticación;
 *   - plantillas de entorno (.env.example, .env.sample, .env.template; NUNCA .env, que puede tener secretos):
 *     solo los NOMBRES de variable → STRIPE_* / PAYPAL_* (pagos), *AUTH* / JWT_* (auth);
 *   - archivos de despliegue público (vercel.json, netlify.toml, fly.toml, render.yaml, app.yaml, Procfile) → publico;
 *   - migraciones (.sql en migrations/, migration/, db/migrations/) con `DROP` → borrado (no sube el modo por sí solo).
 *
 * Límites conocidos (falsos negativos seguros, falsos positivos posibles): no mira el código fuente, ni lockfiles,
 * ni otros lenguajes; `DATABASE_URL` no se usa (casi todo proyecto tiene una base de datos: daría falsos positivos
 * en herramientas personales) [NV: sin corpus todavía; CA-004-05 pendiente].
 */

import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 512 * 1024;
const MAX_MIGRACIONES = 200;

/** Dependencias por disparador. Nombre exacto, o prefijo si acaba en «/» (ámbito) o «*». */
const DEPENDENCIAS = Object.freeze({
  pagos: ['stripe', '@stripe/', 'paypal*', '@paypal/', 'braintree', 'square', 'mercadopago', '@lemonsqueezy/', 'razorpay', 'adyen*', '@adyen/'],
  auth: ['passport*', 'next-auth', '@auth/', 'jsonwebtoken', 'jose', 'bcrypt', 'bcryptjs', 'argon2', '@clerk/', 'auth0', '@auth0/', 'lucia', 'better-auth', 'firebase-admin', '@supabase/auth-helpers*',
    'django-allauth', 'pyjwt', 'authlib', 'flask-login', 'python-jose', 'passlib'],
});
const ENTORNO = Object.freeze({ pagos: /^(STRIPE|PAYPAL|BRAINTREE|MERCADOPAGO|ADYEN)_/i, auth: /(AUTH(?!ORS?(?:_|$))|JWT_|OAUTH(?!ORS?(?:_|$))|SESSION_SECRET)/i });
const PLANTILLAS_ENTORNO = Object.freeze(['.env.example', '.env.sample', '.env.template']);
const DESPLIEGUE = Object.freeze(['vercel.json', 'netlify.toml', 'fly.toml', 'render.yaml', 'app.yaml', 'Procfile']);
const CARPETAS_MIGRACIONES = Object.freeze(['migrations', 'migration', join('db', 'migrations')]);

/** @typedef {{ dato: string, fuente: string, detalle: string }} Disparador */

/** Lee un archivo normal del proyecto, acotado; null si no existe o no es normal. @param {string} ruta */
function leer(ruta) {
  try {
    const st = lstatSync(ruta);
    if (!st.isFile() || st.isSymbolicLink() || st.size > MAX_BYTES) return null;
    return readFileSync(ruta, 'utf8');
  } catch { return null; }
}

/** @param {string} nombre @param {string} patron */
function coincide(nombre, patron) {
  const n = nombre.toLowerCase();
  if (patron.endsWith('/') || patron.endsWith('*')) return n.startsWith(patron.replace(/\*$/, ''));
  return n === patron;
}

/** @param {string} nombre @returns {string[]} */
function datosDeDependencia(nombre) {
  return Object.entries(DEPENDENCIAS).filter(([, l]) => l.some((p) => coincide(nombre, p))).map(([d]) => d);
}

/**
 * @param {string} cwd
 * @returns {Disparador[]}  ordenados y sin duplicados por (dato, fuente, detalle)
 */
export function detectarDisparadores(cwd) {
  /** @type {Disparador[]} */ const r = [];
  const anadir = (/** @type {string} */ dato, /** @type {string} */ fuente, /** @type {string} */ detalle) => r.push({ dato, fuente, detalle: detalle.slice(0, 80) });

  const pkg = leer(join(cwd, 'package.json'));
  if (pkg !== null) {
    let j = null;
    try { j = JSON.parse(pkg); } catch { j = null; }
    if (j && typeof j === 'object') {
      for (const seccion of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
        const deps = j[seccion];
        if (!deps || typeof deps !== 'object') continue;
        for (const nombre of Object.keys(deps)) for (const d of datosDeDependencia(nombre)) anadir(d, 'package.json', nombre);
      }
    }
  }
  for (const archivo of ['requirements.txt', 'pyproject.toml']) {
    const t = leer(join(cwd, archivo));
    if (t === null) continue;
    for (const linea of t.split(/\r?\n/)) {
      const limpia = linea.replace(/#.*$/, '').trim();
      const m = /^["']?([A-Za-z0-9][A-Za-z0-9._-]*)/.exec(limpia);
      if (m) for (const d of datosDeDependencia(m[1])) anadir(d, archivo, m[1]);
    }
  }
  for (const archivo of PLANTILLAS_ENTORNO) {
    const t = leer(join(cwd, archivo));
    if (t === null) continue;
    for (const linea of t.split(/\r?\n/)) {
      const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(linea);
      if (!m) continue;
      for (const [dato, re] of Object.entries(ENTORNO)) if (re.test(m[1])) anadir(dato, archivo, m[1]);
    }
  }
  for (const archivo of DESPLIEGUE) if (leer(join(cwd, archivo)) !== null) anadir('publico', archivo, 'archivo de despliegue');
  for (const carpeta of CARPETAS_MIGRACIONES) {
    let entradas = [];
    try { entradas = readdirSync(join(cwd, carpeta)).sort().slice(0, MAX_MIGRACIONES); } catch { continue; }
    for (const f of entradas) {
      if (!f.toLowerCase().endsWith('.sql')) continue;
      const t = leer(join(cwd, carpeta, f));
      if (t !== null && /\bDROP\s+(TABLE|DATABASE|SCHEMA|COLUMN)\b/i.test(t)) anadir('borrado', `${carpeta.split('\\').join('/')}/${f}`, 'DROP');
    }
  }
  const vistos = new Set();
  return r.filter((d) => { const k = `${d.dato}|${d.fuente}|${d.detalle}`; if (vistos.has(k)) return false; vistos.add(k); return true; })
    .sort((a, b) => (a.dato + a.fuente + a.detalle < b.dato + b.fuente + b.detalle ? -1 : 1));
}
