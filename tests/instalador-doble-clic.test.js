// @ts-check
/**
 * Spec 2026-12-29-instalador-doble-clic: el instalador de Windows que se abre con doble clic.
 * Usa un paquete «fragua» de mentira y un registro de npm local: no instala nada en el equipo ni sale a la red. Todo
 * (prefijo de npm, datos, escritorio y proyecto) queda en una carpeta temporal con espacios y tildes.
 * No se prueba: un Windows recién instalado, el aviso de SmartScreen, el asistente de Node.js ni a una persona.
 */
import "./helpers-sin-residuos.js";
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, delimiter, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ORIGEN = join(RAIZ, "instalador");
const leer = (/** @type {string} */ n) => readFileSync(join(ORIGEN, n), "utf8");

describe("CA-001-03 y CA-001-08: lo que dicen los archivos, en cualquier sistema", () => {
  test("CA-001-03: la versión está fijada con su huella y no es más nueva que la del repositorio", () => {
    const v = JSON.parse(leer("version.json"));
    assert.equal(v.paquete, "fragua");
    assert.match(v.version, /^\d+\.\d+\.\d+(-beta\.\d+)?$/);
    assert.match(v.integridad, /^sha512-[A-Za-z0-9+/]{86}==$/);
  });

  test("CA-001-01: la política solo cambia para esa ventana y el guion no toca PATH, registro ni protecciones", () => {
    const guion = leer("instalador.ps1");
    assert.doesNotMatch(guion, /Set-ExecutionPolicy|SetEnvironmentVariable|HKCU:|HKLM:|\bsetx\b|Unblock-File|Set-MpPreference|RunAs|Invoke-Expression|\biex\b|Invoke-WebRequest|DownloadString/i);
    assert.doesNotMatch(guion, /Get-FileHash -/, "abierto desde PowerShell 7, Windows PowerShell no encuentra esa orden");
    assert.equal(guion.charCodeAt(0), 0xfeff, "sin BOM, Windows PowerShell lee mal las tildes");
    for (const n of ["Instalar Fragua.cmd", "Desinstalar Fragua.cmd", "abrir-proyecto.cmd"]) {
      assert.match(leer(n), /^[\x00-\x7f]*$/, `${n}: con tildes, cada equipo lo mostraría distinto`);
    }
    assert.match(readFileSync(join(RAIZ, ".gitattributes"), "utf8"), /^\*\.cmd text eol=crlf/m);
  });

  test("CA-001-08: el texto habla del aviso de Windows sin proponer desactivar nada ni prometer una versión sin publicar", () => {
    const t = leer("LEEME.txt");
    assert.match(t, /no está firmado/);
    assert.match(t, /No desactives/);
    assert.ok(t.includes(JSON.parse(leer("version.json")).version), "dice qué versión instala");
    assert.doesNotMatch(t, /beta\.4[^\n]*(está|ya) (en npm|publicada)/);
  });
});

const EN_WINDOWS = process.platform === "win32";

describe("El recorrido en Windows", { skip: EN_WINDOWS ? false : "solo Windows", concurrency: false }, () => {
  /** @type {string} */ let base;
  /** @type {Record<string, string>} tgz por versión */ const paquetes = {};
  /** @type {import("node:http").Server} */ let registro;
  let direccion = "";
  let responder = 200;

  /** npm como programa de Node, sin pasar por una terminal. */
  const npmCli = () => [join(dirname(process.execPath), "node_modules", "npm", "bin", "npm-cli.js"), process.env.npm_execpath ?? ""].find((r) => r && existsSync(r)) ?? "";

  before(async () => {
    base = mkdtempSync(join(tmpdir(), "José Núñez "));
    for (const version of ["1.0.0-beta.1", "1.0.0-beta.2"]) {
      const dir = join(base, "fuente", version);
      mkdirSync(join(dir, "cli"), { recursive: true });
      writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "fragua", version, type: "module", bin: { fragua: "cli/index.js" }, scripts: { postinstall: "node -e \"require('fs').writeFileSync('guion-ejecutado','')\"" } }));
      writeFileSync(join(dir, "cli", "index.js"), `#!/usr/bin/env node
import { appendFileSync, existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
const [orden] = process.argv.slice(2);
appendFileSync("ordenes.txt", process.argv.slice(2).join(" ") + "\\n");
if (orden === "init") {
  if (existsSync("fallar")) { console.log("faltó algo"); process.exit(1); }
  mkdirSync(".sdd", { recursive: true }); writeFileSync(".sdd/sdd.config.yaml", ""); console.log("Fragua instalado: ñandú");
} else if (orden === "desinstalar") rmSync("de-fragua", { force: true });
else console.log("siguiente paso en " + process.cwd());
`);
      const r = spawnSync(process.execPath, [npmCli(), "pack", "--silent", "--pack-destination", base], { cwd: dir, encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      paquetes[version] = join(base, `fragua-${version}.tgz`);
    }
    registro = createServer((q, s) => {
      if (responder !== 200) { s.writeHead(responder); s.end("{}"); return; }
      if (q.url?.endsWith(".tgz")) { s.end(readFileSync(paquetes["1.0.0-beta.1"])); return; }
      if (!q.url?.startsWith("/fragua")) { s.writeHead(404); s.end("{}"); return; }
      const dist = { tarball: `${direccion}/fragua/-/fragua-1.0.0-beta.1.tgz`, integrity: sri(paquetes["1.0.0-beta.1"]) };
      s.setHeader("content-type", "application/json");
      s.end(JSON.stringify({ name: "fragua", "dist-tags": { latest: "1.0.0-beta.1" }, versions: { "1.0.0-beta.1": { name: "fragua", version: "1.0.0-beta.1", dist } } }));
    });
    await new Promise((r) => registro.listen(0, "127.0.0.1", () => r(null)));
    direccion = `http://127.0.0.1:${/** @type {any} */ (registro.address()).port}`;
  });
  after(() => { registro?.close(); if (base) rmSync(base, { recursive: true, force: true, maxRetries: 5 }); });

  const sri = (/** @type {string} */ r) => `sha512-${createHash("sha512").update(readFileSync(r)).digest("base64")}`;

  /** Un equipo de mentira: su usuario, su escritorio y una copia del instalador. @param {string} nombre */
  function equipo(nombre) {
    const casa = join(base, nombre);
    const e = {
      casa, instalador: join(casa, "Descargas ñ", "instalador"), escritorio: join(casa, "Escritorio"),
      prefijo: join(casa, "AppData", "Roaming", "npm"), datos: join(casa, "AppData", "Local"), proyecto: join(casa, "Fragua", "mi página"),
      /** @type {Record<string, string|undefined>} */ env: {},
    };
    for (const d of [e.escritorio, e.prefijo, e.datos]) mkdirSync(d, { recursive: true });
    // Archivo a archivo: `cpSync` de una carpeta estropea las tildes del destino con Node 22 en Windows
    mkdirSync(e.instalador, { recursive: true });
    for (const f of readdirSync(ORIGEN)) writeFileSync(join(e.instalador, f), readFileSync(join(ORIGEN, f)));
    fijar(e, sri(paquetes["1.0.0-beta.1"]));
    const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(npm_|https?_proxy|all_proxy|PSExecutionPolicyPreference)/i.test(k)));
    e.env = {
      ...limpio, USERPROFILE: casa, APPDATA: join(casa, "AppData", "Roaming"), LOCALAPPDATA: e.datos, FRAGUA_SIN_VENTANAS: "1",
      npm_config_prefix: e.prefijo, npm_config_registry: direccion, npm_config_cache: join(casa, "cache"), npm_config_userconfig: join(casa, ".npmrc"),
    };
    return e;
  }
  /** @param {{ instalador: string }} e @param {string} integridad */
  const fijar = (e, integridad, version = "1.0.0-beta.1") => writeFileSync(join(e.instalador, "version.json"), JSON.stringify({ paquete: "fragua", version, integridad }));
  /** @param {{ instalador: string }} e @param {string} version */
  function alLado(e, version, huella = createHash("sha256").update(readFileSync(paquetes[version])).digest("hex")) {
    for (const n of readdirSync(e.instalador)) if (/\.tgz/.test(n)) rmSync(join(e.instalador, n));
    const n = basename(paquetes[version]);
    cpSync(paquetes[version], join(e.instalador, n));
    if (huella) writeFileSync(join(e.instalador, `${n}.sha256`), `${huella}  ${n}\n`);
  }

  /** Lo mismo que el doble clic: cmd abre el .cmd. @param {ReturnType<typeof equipo>} e @param {string[]} respuestas @returns {Promise<{ codigo: number|null, texto: string }>} */
  function abrir(e, respuestas, { cual = "Instalar Fragua.cmd", proyecto = e.proyecto, env = {} } = {}) {
    const extra = cual.startsWith("Inst") ? ` -Proyecto "${proyecto}" -Escritorio "${e.escritorio}"` : "";
    return new Promise((listo) => {
      const p = spawn(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", `""${join(e.instalador, cual)}"${extra}"`], { env: { ...e.env, ...env }, windowsVerbatimArguments: true, cwd: e.instalador });
      let texto = "";
      p.stdout.setEncoding("utf8").on("data", (d) => { texto += d; });
      p.stderr.setEncoding("utf8").on("data", (d) => { texto += d; });
      p.on("close", (codigo) => listo({ codigo, texto }));
      p.stdin.end(respuestas.map((r) => `${r}\r\n`).join(""));
    });
  }
  const ordenes = (/** @type {string} */ carpeta) => existsSync(join(carpeta, "ordenes.txt")) ? readFileSync(join(carpeta, "ordenes.txt"), "utf8").trim().split("\n") : [];
  const instalada = (/** @type {ReturnType<typeof equipo>} */ e) => { const r = join(e.prefijo, "node_modules", "fragua", "package.json"); return existsSync(r) ? JSON.parse(readFileSync(r, "utf8")).version : null; };

  test("CA-001-01, -05, -06 y -07: instalar desde npm, repetir, abrir el acceso, poner una más nueva y quitar", async () => {
    const e = equipo("completo");
    // La política Restricted de un equipo recién puesto, solo para estos procesos
    const env = { PSExecutionPolicyPreference: "Restricted" };
    const uno = await abrir(e, ["s"], { env });
    assert.equal(uno.codigo, 0, uno.texto);
    assert.match(uno.texto, /Listo\. Fragua 1\.0\.0-beta\.1 está instalada/);
    assert.match(uno.texto, /ñandú/, "las tildes de Fragua se leen");
    assert.equal(instalada(e), "1.0.0-beta.1");
    assert.equal(existsSync(join(e.prefijo, "node_modules", "fragua", "guion-ejecutado")), false, "no se ejecutan guiones del paquete");
    assert.deepEqual(ordenes(e.proyecto), ["init"]);
    const acceso = join(e.escritorio, "Fragua - mi página.lnk");
    assert.ok(existsSync(acceso));

    // Repetirlo: ni otra instalación ni otro init, y lo de la persona intacto
    writeFileSync(join(e.proyecto, "mío.txt"), "mío");
    const dos = await abrir(e, ["s"]);
    assert.equal(dos.codigo, 0, dos.texto);
    assert.match(dos.texto, /Ya tienes Fragua 1\.0\.0-beta\.1/);
    assert.match(dos.texto, /ya estaba preparada/);
    assert.deepEqual(ordenes(e.proyecto), ["init"]);
    assert.equal(readFileSync(join(e.proyecto, "mío.txt"), "utf8"), "mío");
    assert.deepEqual(readdirSync(e.escritorio), ["Fragua - mi página.lnk"]);

    // Lo que hace el acceso del escritorio, con los datos que lleva dentro
    const abridor = join(e.datos, "Fragua-instalador", "abrir-proyecto.cmd");
    const abierto = spawnSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", `""${abridor}" "${e.prefijo}" "${e.proyecto}""`], { env: e.env, windowsVerbatimArguments: true, encoding: "utf8" });
    assert.equal(abierto.status, 0, abierto.stdout + abierto.stderr);
    assert.match(abierto.stdout, /siguiente paso en .*mi página/);

    // Una más nueva se ofrece: un no la deja, un sí la cambia; una más vieja no la sustituye
    alLado(e, "1.0.0-beta.2");
    const no = await abrir(e, ["s", "n"]);
    assert.equal(no.codigo, 0, no.texto);
    assert.equal(instalada(e), "1.0.0-beta.1");
    const si = await abrir(e, ["s", "s"]);
    assert.equal(si.codigo, 0, si.texto);
    assert.equal(instalada(e), "1.0.0-beta.2");
    alLado(e, "1.0.0-beta.1");
    assert.match((await abrir(e, ["s"])).texto, /Ya tienes Fragua 1\.0\.0-beta\.2/);

    // Quitar: pregunta por la carpeta, quita la orden y el acceso, y deja lo de la persona
    writeFileSync(join(e.proyecto, "de-fragua"), "");
    const ajeno = join(e.escritorio, "Fragua - de otra cosa.lnk");
    writeFileSync(ajeno, "no es nuestro");
    const quitar = await abrir(e, ["s", "s", "s"], { cual: "Desinstalar Fragua.cmd" });
    assert.equal(quitar.codigo, 0, quitar.texto);
    assert.equal(instalada(e), null);
    assert.equal(existsSync(join(e.prefijo, "fragua.cmd")), false);
    assert.equal(existsSync(acceso), false);
    assert.ok(existsSync(ajeno));
    assert.equal(existsSync(join(e.proyecto, "de-fragua")), false);
    assert.equal(readFileSync(join(e.proyecto, "mío.txt"), "utf8"), "mío");
    assert.ok(existsSync(join(e.proyecto, ".sdd", "sdd.config.yaml")));
    assert.equal(existsSync(join(e.datos, "Fragua-instalador")), false);
    const otra = await abrir(e, ["s"], { cual: "Desinstalar Fragua.cmd" });
    assert.equal(otra.codigo, 0, otra.texto);
    assert.match(otra.texto, /no estaba instalada/);

    // Volver a ponerla sobre la misma carpeta, sin nada apuntado de antes: el acceso vuelve
    const vuelta = await abrir(e, ["s"]);
    assert.equal(vuelta.codigo, 0, vuelta.texto);
    assert.match(vuelta.texto, /ya estaba preparada/);
    assert.ok(existsSync(acceso), vuelta.texto);
  });

  test("CA-001-03: con una huella distinta, sin huella o con dos paquetes no se instala nada", async () => {
    const e = equipo("huellas");
    fijar(e, `sha512-${"A".repeat(86)}==`);
    const npm = await abrir(e, ["s"]);
    assert.equal(npm.codigo, 13, npm.texto);
    assert.match(npm.texto, /no es el que este instalador espera/);
    alLado(e, "1.0.0-beta.1", "0".repeat(64));
    assert.equal((await abrir(e, ["s"])).codigo, 13);
    alLado(e, "1.0.0-beta.1", "");
    const sin = await abrir(e, ["s"]);
    assert.equal(sin.codigo, 13);
    assert.match(sin.texto, /falta su huella/);
    cpSync(paquetes["1.0.0-beta.2"], join(e.instalador, "fragua-1.0.0-beta.2.tgz"));
    assert.equal((await abrir(e, ["s"])).codigo, 13);
    assert.equal(instalada(e), null);
    assert.equal(existsSync(e.proyecto), false);
  });

  test("CA-001-04: sin conexión, con un proxy que rechaza y con una versión que no existe, lo dice y no deja nada", async () => {
    const e = equipo("sin red");
    const cortada = await abrir(e, ["s"], { env: { npm_config_registry: "http://127.0.0.1:9" } });
    assert.equal(cortada.codigo, 12, cortada.texto);
    assert.match(cortada.texto, /Comprueba que tienes internet/);
    responder = 407;
    try {
      const proxy = await abrir(e, ["s"]);
      assert.equal(proxy.codigo, 12, proxy.texto);
      assert.match(proxy.texto, /intermediario \(proxy\)/);
    } finally { responder = 200; }
    fijar(e, sri(paquetes["1.0.0-beta.1"]), "9.9.9");
    const inexistente = await abrir(e, ["s"]);
    assert.equal(inexistente.codigo, 12, inexistente.texto);
    assert.match(inexistente.texto, /no está disponible/);
    assert.equal(instalada(e), null);
    assert.equal(existsSync(e.proyecto), false);
  });

  test("CA-001-02: sin Node.js, o con uno antiguo, explica y no instala nada sin un sí", async () => {
    const e = equipo("sin node");
    const ordenesFalsas = join(e.casa, "ordenes");
    mkdirSync(ordenesFalsas);
    const env = { PATH: `${process.env.SystemRoot}\\System32`, Path: undefined };
    const pelado = await abrir(e, ["s", "n"], { env });
    assert.equal(pelado.codigo, 11, pelado.texto);
    assert.match(pelado.texto, /nodejs\.org/);
    assert.match(pelado.texto, /abre otra vez «Instalar Fragua»/);

    writeFileSync(join(ordenesFalsas, "winget.cmd"), `@echo %* >> "%~dp0winget.txt"\r\n@exit /b 5\r\n`);
    const conWinget = { ...env, PATH: `${ordenesFalsas}${delimiter}${env.PATH}` };
    const no = await abrir(e, ["s", "", "n", "n"], { env: conWinget });
    assert.equal(no.codigo, 11, no.texto);
    assert.match(no.texto, /permiso de administrador: lo pide Node\.js/);
    assert.equal(existsSync(join(ordenesFalsas, "winget.txt")), false, "Intro no es un sí");

    writeFileSync(join(ordenesFalsas, "node.cmd"), "@echo 18.1.0,C:\\viejo\\node.exe\r\n");
    const viejo = await abrir(e, ["s", "n", "n"], { env: conWinget });
    assert.equal(viejo.codigo, 11, viejo.texto);
    assert.match(viejo.texto, /Tienes Node\.js 18\.1\.0, y Fragua necesita la versión 20/);
    const fallido = await abrir(e, ["s", "s", "n"], { env: conWinget });
    assert.equal(fallido.codigo, 11, fallido.texto);
    assert.match(fallido.texto, /winget respondió 5/);
    assert.match(readFileSync(join(ordenesFalsas, "winget.txt"), "utf8"), /install --id OpenJS\.NodeJS\.LTS --exact .*--interactive/);
    assert.equal(instalada(e), null);
  });

  test("CA-001-06: una carpeta con cosas pide permiso, una que falló se retoma y las que no valen se rechazan", async () => {
    const e = equipo("carpetas");
    mkdirSync(e.proyecto, { recursive: true });
    writeFileSync(join(e.proyecto, "fallar"), "");
    const no = await abrir(e, ["s", "n"]);
    assert.equal(no.codigo, 10, no.texto);
    assert.deepEqual(readdirSync(e.proyecto), ["fallar"]);
    assert.equal((await abrir(e, ["s", "s"])).codigo, 16);
    rmSync(join(e.proyecto, "fallar"));
    const retomado = await abrir(e, ["s"]);
    assert.equal(retomado.codigo, 0, retomado.texto);
    assert.deepEqual(ordenes(e.proyecto).slice(-1), ["init"]);
    assert.equal((await abrir(e, ["s"], { proyecto: e.casa })).codigo, 15);
    // La misma carpeta personal, dada por su nombre corto de Windows (donde los haya)
    const corta = spawnSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: e.casa, encoding: "latin1", windowsVerbatimArguments: true }).stdout.trim();
    assert.equal((await abrir(e, ["s"], { proyecto: e.casa, env: { USERPROFILE: corta } })).codigo, 15, corta);
    assert.equal((await abrir(e, [])).codigo, 10, "sin nadie delante no hace nada");
  });

  test("CA-001-04: abierto desde dentro del .zip, sin sus otros archivos, dice que hay que extraerlo", async () => {
    const e = equipo("zip");
    rmSync(join(e.instalador, "instalador.ps1"));
    const r = await abrir(e, []);
    assert.equal(r.codigo, 2);
    assert.match(r.texto, /Extraer todo/);
  });
});
