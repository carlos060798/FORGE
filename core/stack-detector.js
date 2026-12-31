/**
 * stack-detector.js — Detección determinista del stack del proyecto
 */

import * as fs from 'fs';
import * as path from 'path';
import { usaPytest } from './pytest-deteccion.js';
import { LENGUAJES, leerDecision } from './decision-tecnica.js';

/** Sin forma de probar detectada, la orden falla: un «echo» a secas daba las pruebas por pasadas. */
export const SIN_ORDEN_DE_PRUEBAS = 'echo "No se detectó framework de tests: declara tu orden de pruebas" >&2 && exit 1';

const SIN_ORDEN_DE_SITIO = 'echo "Un sitio estático no tiene pruebas automáticas: usa fragua comprobar-sitio" >&2 && exit 1';

/**
 * La orden tal como entra en la huella firmada. Cambiar el texto de las órdenes sin pruebas no invalida una firma ya
 * registrada: cuentan como las de antes. @param {string} orden
 */
export function ordenParaFirma(orden) {
  if (orden === SIN_ORDEN_DE_PRUEBAS) return 'echo "No se detectó framework de tests"';
  return orden === SIN_ORDEN_DE_SITIO ? orden.replace('>&2 && exit 1', '>&2; exit 1') : orden;
}

/**
 * @typedef {'typescript'|'javascript'|'python'|'go'|'rust'|'java'|'csharp'|'ruby'|'php'|'dart'|'estatico'|'unknown'} Lenguaje
 *
 * @typedef {Object} StackInfo
 * @property {Lenguaje} lenguaje
 * @property {string} runtime
 * @property {string|null} framework
 * @property {string|null} base_datos
 * @property {string} test_cmd
 * @property {string|null} lint_cmd
 * @property {string|null} build_cmd
 * @property {string} install_cmd
 * @property {'alta'|'media'|'baja'} confianza
 * @property {string[]} señales
 */

/**
 * La decisión de tecnología (E4-03) manda sobre lo que digan los manifiestos. Sin ella, o si no se entiende (eso lo
 * detienen la firma y el arranque), se adivina como siempre.
 * @param {string} [cwd] @returns {StackInfo}
 */
export function detectStack(cwd = process.cwd()) {
  let decision = null;
  try { decision = leerDecision(cwd); } catch { /* ilegible */ }
  if (decision === null) return detectarPorManifiesto(cwd);

  const d = detectarPorManifiesto(cwd, decision.lenguaje);
  const señales = [`${decision.ruta}: ${decision.lenguaje}`, ...d.señales];
  let test_cmd = d.test_cmd;
  if (decision.orden_de_pruebas) {
    if (LENGUAJES[decision.lenguaje].ordenes.includes(decision.orden_de_pruebas)) test_cmd = decision.orden_de_pruebas;
    else señales.push('orden_de_pruebas de la decisión no está entre las conocidas: no se usa');
  }
  return { ...d, framework: decision.marco ?? d.framework, base_datos: decision.datos ?? d.base_datos, test_cmd, confianza: 'alta', señales };
}

/** @param {string} cwd @param {string} [decidido]  lenguaje ya decidido: no se mira qué manifiesto hay @returns {StackInfo} */
function detectarPorManifiesto(cwd, decidido) {
  /** @type {string[]} */ const señales = [];
  const es = (/** @type {string[]} */ lenguajes, /** @type {() => boolean} */ hay) => (decidido ? lenguajes.includes(decidido) : hay());
  const exists = (/** @type {string} */ f) => fs.existsSync(path.join(cwd, f));
  const read = (/** @type {string} */ f) => { try { return fs.readFileSync(path.join(cwd, f), 'utf8'); } catch { return ''; } };
  const contains = (content, ...terms) => terms.some(t => content.toLowerCase().includes(t.toLowerCase()));

  if (es(['javascript', 'typescript'], () => exists('package.json'))) {
    const pkg = read('package.json');
    let pkgJson = {};
    try { pkgJson = JSON.parse(pkg); } catch { /* ignorar */ }
    // `null`, una lista o un texto son JSON válido pero no un manifiesto: sin esto, `null` rompía `fragua run` con un TypeError
    if (!pkgJson || typeof pkgJson !== 'object' || Array.isArray(pkgJson)) pkgJson = {};

    const isTS = decidido ? decidido === 'typescript' : exists('tsconfig.json') || exists('tsconfig.base.json');
    const lenguaje = isTS ? 'typescript' : 'javascript';
    if (isTS) señales.push('tsconfig.json presente');
    señales.push('package.json presente');

    const deps = {
      ...(pkgJson['dependencies'] ?? {}),
      ...(pkgJson['devDependencies'] ?? {}),
    };
    const hasDep = (...names) => names.some(n => n in deps);

    let framework = null;
    if (hasDep('next'))             { framework = 'Next.js';  señales.push('dep: next'); }
    else if (hasDep('nuxt', 'nuxt3'))     { framework = 'Nuxt';    señales.push('dep: nuxt'); }
    else if (hasDep('@angular/core'))     { framework = 'Angular'; señales.push('dep: @angular/core'); }
    else if (hasDep('react'))             { framework = 'React';   señales.push('dep: react'); }
    else if (hasDep('vue'))               { framework = 'Vue';     señales.push('dep: vue'); }
    else if (hasDep('svelte'))            { framework = 'Svelte';  señales.push('dep: svelte'); }
    else if (hasDep('@nestjs/core'))      { framework = 'NestJS';  señales.push('dep: @nestjs/core'); }
    else if (hasDep('fastify'))           { framework = 'Fastify'; señales.push('dep: fastify'); }
    else if (hasDep('hono'))              { framework = 'Hono';    señales.push('dep: hono'); }
    else if (hasDep('express'))           { framework = 'Express'; señales.push('dep: express'); }
    else if (hasDep('koa'))               { framework = 'Koa';     señales.push('dep: koa'); }

    let test_cmd = 'npm test';
    if (hasDep('vitest'))              { test_cmd = 'npx vitest run'; señales.push('dep: vitest'); }
    else if (hasDep('jest', '@jest/core')) { test_cmd = 'npx jest';      señales.push('dep: jest'); }
    else if (hasDep('mocha'))             { test_cmd = 'npx mocha';    señales.push('dep: mocha'); }
    else if (pkgJson['scripts']?.['test']) { señales.push('scripts.test definido en package.json'); }

    let lint_cmd = null;
    if (hasDep('eslint'))  { lint_cmd = 'npx eslint .';       señales.push('dep: eslint'); }
    else if (hasDep('biome')) { lint_cmd = 'npx biome check .'; señales.push('dep: biome'); }

    let build_cmd = null;
    if (hasDep('typescript', 'ts-node')) { build_cmd = 'npx tsc --noEmit'; }
    if (pkgJson['scripts']?.['build']) { build_cmd = 'npm run build'; }

    const install_cmd = exists('pnpm-lock.yaml') ? 'pnpm install'
      : exists('yarn.lock') ? 'yarn install'
      : exists('bun.lockb') ? 'bun install'
      : 'npm install';

    const base_datos = _detectDb(deps, señales);

    return { lenguaje, runtime: 'Node.js', framework, base_datos, test_cmd, lint_cmd, build_cmd, install_cmd, confianza: 'alta', señales };
  }

  if (es(['python'], () => exists('pyproject.toml') || exists('setup.py') || exists('requirements.txt'))) {
    señales.push(exists('pyproject.toml') ? 'pyproject.toml' : exists('setup.py') ? 'setup.py' : 'requirements.txt');
    const toml = read('pyproject.toml');
    const req = read('requirements.txt');
    const combined = toml + req;

    let framework = null;
    if (contains(combined, 'fastapi'))   { framework = 'FastAPI';    señales.push('dep: fastapi'); }
    else if (contains(combined, 'django'))    { framework = 'Django';     señales.push('dep: django'); }
    else if (contains(combined, 'flask'))     { framework = 'Flask';      señales.push('dep: flask'); }
    else if (contains(combined, 'starlette')) { framework = 'Starlette';  señales.push('dep: starlette'); }

    // Se leen líneas reales, no subcadenas (R1 de la revisión independiente): ver core/pytest-deteccion.js
    const test_cmd = usaPytest(cwd)
      ? 'python -m pytest'
      : 'python -m unittest discover';

    return {
      lenguaje: 'python', runtime: 'CPython', framework,
      base_datos: _detectPythonDb(combined, señales), test_cmd,
      lint_cmd: contains(combined, 'ruff') ? 'ruff check .' : contains(combined, 'flake8') ? 'flake8 .' : null,
      build_cmd: null,
      install_cmd: exists('poetry.lock') ? 'poetry install' : exists('Pipfile') ? 'pipenv install' : 'pip install -r requirements.txt',
      confianza: 'alta', señales,
    };
  }

  if (es(['go'], () => exists('go.mod'))) {
    señales.push('go.mod presente');
    const gomod = read('go.mod');
    let framework = null;
    if (contains(gomod, 'gin-gonic/gin'))   { framework = 'Gin';   señales.push('dep: gin'); }
    else if (contains(gomod, 'labstack/echo'))   { framework = 'Echo';  señales.push('dep: echo'); }
    else if (contains(gomod, 'gofiber/fiber'))   { framework = 'Fiber'; señales.push('dep: fiber'); }
    else if (contains(gomod, 'go-chi/chi'))      { framework = 'Chi';   señales.push('dep: chi'); }
    return { lenguaje: 'go', runtime: 'Go', framework, base_datos: null, test_cmd: 'go test ./...', lint_cmd: 'golangci-lint run', build_cmd: 'go build ./...', install_cmd: 'go mod download', confianza: 'alta', señales };
  }

  if (es(['rust'], () => exists('Cargo.toml'))) {
    señales.push('Cargo.toml presente');
    const cargo = read('Cargo.toml');
    let framework = null;
    if (contains(cargo, 'axum'))       { framework = 'Axum';      señales.push('dep: axum'); }
    else if (contains(cargo, 'actix-web')) { framework = 'Actix-web'; señales.push('dep: actix-web'); }
    else if (contains(cargo, 'rocket'))    { framework = 'Rocket';    señales.push('dep: rocket'); }
    return { lenguaje: 'rust', runtime: 'Rust', framework, base_datos: null, test_cmd: 'cargo test', lint_cmd: 'cargo clippy', build_cmd: 'cargo build --release', install_cmd: 'cargo fetch', confianza: 'alta', señales };
  }

  if (es(['java'], () => exists('pom.xml') || exists('build.gradle') || exists('build.gradle.kts'))) {
    const manifest = exists('pom.xml') ? 'pom.xml' : 'build.gradle';
    señales.push(`${manifest} presente`);
    const content = read(manifest);
    let framework = null;
    if (contains(content, 'spring-boot')) { framework = 'Spring Boot'; señales.push('dep: spring-boot'); }
    else if (contains(content, 'quarkus'))     { framework = 'Quarkus';     señales.push('dep: quarkus'); }
    else if (contains(content, 'micronaut'))   { framework = 'Micronaut';   señales.push('dep: micronaut'); }
    else if (contains(content, 'ktor'))        { framework = 'Ktor';        señales.push('dep: ktor'); }
    const isMaven = exists('pom.xml');
    return { lenguaje: 'java', runtime: 'JVM', framework, base_datos: null, test_cmd: isMaven ? 'mvn test -q' : './gradlew test', lint_cmd: null, build_cmd: isMaven ? 'mvn package -q' : './gradlew build', install_cmd: isMaven ? 'mvn dependency:resolve -q' : './gradlew dependencies', confianza: 'alta', señales };
  }

  const hasGemspec = (() => { try { return fs.readdirSync(cwd).some(f => f.endsWith('.gemspec')); } catch { return false; } })();
  if (es(['ruby'], () => exists('Gemfile') || hasGemspec)) {
    const gemfile = read('Gemfile');
    señales.push(exists('Gemfile') ? 'Gemfile presente' : '*.gemspec presente');
    let framework = null;
    if (contains(gemfile, 'rails'))   { framework = 'Rails';   señales.push('dep: rails'); }
    else if (contains(gemfile, 'sinatra')) { framework = 'Sinatra'; señales.push('dep: sinatra'); }
    else { framework = 'Ruby'; }
    return { lenguaje: 'ruby', runtime: 'Ruby', framework, base_datos: null, test_cmd: exists('spec') ? 'bundle exec rspec' : 'bundle exec rake test', lint_cmd: 'bundle exec rubocop', build_cmd: null, install_cmd: 'bundle install', confianza: 'alta', señales };
  }

  if (es(['php'], () => exists('composer.json'))) {
    señales.push('composer.json presente');
    const composer = read('composer.json');
    let framework = null;
    if (contains(composer, 'laravel/framework')) { framework = 'Laravel';  señales.push('dep: laravel/framework'); }
    else if (contains(composer, 'symfony/'))          { framework = 'Symfony'; señales.push('dep: symfony/'); }
    else { framework = 'PHP'; }
    return { lenguaje: 'php', runtime: 'PHP', framework, base_datos: null, test_cmd: exists('vendor/bin/phpunit') ? './vendor/bin/phpunit' : 'php artisan test', lint_cmd: exists('vendor/bin/phpstan') ? './vendor/bin/phpstan analyse' : null, build_cmd: null, install_cmd: 'composer install', confianza: 'alta', señales };
  }

  // Sitio estático (spec 2026-11-29-camino-ligero-sitio-estatico, CA-001-01..03): una página de inicio y NINGÚN manifiesto
  // de los de arriba. Solo se lee, no se ejecuta; `fragua run` no tiene ejecutor para él y remite a `fragua comprobar-sitio`.
  // Los comandos de pruebas e instalación fallan cerrado: ninguno puede dar un éxito falso si alguien los ejecuta.
  // Decidido y sin rama propia (C#, Dart): no se inventa una orden de pruebas
  if (decidido && decidido !== 'estatico') {
    return { lenguaje: /** @type {Lenguaje} */ (decidido), runtime: decidido, framework: null, base_datos: null, test_cmd: SIN_ORDEN_DE_PRUEBAS, lint_cmd: null, build_cmd: null, install_cmd: 'echo "No se detectó gestor de dependencias"', confianza: 'baja', señales };
  }

  if (es(['estatico'], () => exists('index.html'))) {
    señales.push('index.html presente', 'ningún manifiesto de proyecto');
    return { lenguaje: 'estatico', runtime: 'navegador', framework: null, base_datos: null, test_cmd: SIN_ORDEN_DE_SITIO, lint_cmd: null, build_cmd: null, install_cmd: 'echo "Un sitio estático no instala dependencias"', confianza: 'alta', señales };
  }

  return { lenguaje: 'unknown', runtime: 'unknown', framework: null, base_datos: null, test_cmd: SIN_ORDEN_DE_PRUEBAS, lint_cmd: null, build_cmd: null, install_cmd: 'echo "No se detectó gestor de dependencias"', confianza: 'baja', señales: ['Ningún manifest reconocido encontrado'] };
}

/**
 * CA-001-11 (E2-03): `npm test` sin un script `test` que ejecute algo falla siempre, se implemente lo que se implemente:
 * no es un rojo. Las órdenes de otros ejecutores no se miran.
 * @param {string} cwd @param {string} comando  orden de pruebas
 * @returns {string|null} la causa y qué hacer, o null si la orden sirve
 */
export function problemaConOrdenDePruebas(cwd, comando) {
  const orden = String(comando ?? '').trim();
  // Con --workspace o --prefix el script está en otro package.json
  if (!/^npm (test|t|run test)(\s|$)/.test(orden) || /\s(-w|--workspaces?|--prefix|-C)(\s|=|$)/.test(orden)) return null;
  const manifiesto = path.join(cwd, 'package.json');
  // Sin manifiesto, «npm test» solo sale de una decisión de tecnología: sin ella, quien llama puso la orden
  if (!fs.existsSync(manifiesto)) {
    try { if (leerDecision(cwd) === null) return null; } catch { return null; }
  }
  let guion;
  try { guion = JSON.parse(fs.readFileSync(manifiesto, 'utf8').replace(/^\uFEFF/, ''))?.scripts?.test; } catch { /* sin manifiesto legible no hay script */ }
  if (typeof guion === 'string' && guion.trim() && !guion.includes('Error: no test specified')) return null;
  return `El proyecto no tiene un script «test» que ejecute pruebas en package.json: «${comando}» falla siempre y eso no vale como prueba en rojo. `
    + 'Pon en package.json "scripts": { "test": "node --test" } (o la orden de tu ejecutor de pruebas), vuelve a aprobar la especificación si te lo pide y continúa.';
}

function _detectDb(deps, señales) {
  const hasDep = (...names) => names.some(n => n in deps);
  if (hasDep('prisma', '@prisma/client'))    { señales.push('dep: prisma');   return 'Prisma ORM'; }
  if (hasDep('drizzle-orm'))                 { señales.push('dep: drizzle-orm'); return 'Drizzle ORM'; }
  if (hasDep('pg', 'postgres'))              { señales.push('dep: pg');       return 'PostgreSQL'; }
  if (hasDep('mysql2', 'mysql'))             { señales.push('dep: mysql2');   return 'MySQL'; }
  if (hasDep('better-sqlite3', 'sqlite3'))   { señales.push('dep: sqlite3');  return 'SQLite'; }
  if (hasDep('mongodb', 'mongoose'))         { señales.push('dep: mongodb');  return 'MongoDB'; }
  if (hasDep('ioredis', 'redis'))            { señales.push('dep: redis');    return 'Redis'; }
  return null;
}

function _detectPythonDb(content, señales) {
  const c = content.toLowerCase();
  if (c.includes('sqlalchemy')) { señales.push('dep: sqlalchemy'); return 'SQLAlchemy'; }
  if (c.includes('psycopg'))    { señales.push('dep: psycopg');    return 'PostgreSQL'; }
  if (c.includes('pymongo'))    { señales.push('dep: pymongo');    return 'MongoDB'; }
  if (c.includes('sqlite'))     { señales.push('dep: sqlite');     return 'SQLite'; }
  if (c.includes('redis'))      { señales.push('dep: redis');      return 'Redis'; }
  return null;
}
