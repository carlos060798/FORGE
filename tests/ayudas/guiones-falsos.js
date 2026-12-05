// @ts-check
/**
 * Ayudas para ejecutar de verdad los guiones de las skills (no es una prueba): localiza un bash utilizable (en Windows, el de
 * Git; nunca el de WSL) y pone en un PATH temporal órdenes falsas de `gh`, `vercel`, `git` (solo para `push`; lo demás lo hace el
 * git real), `npm`, `curl`, `sleep` y `fragua`. Nada sale del equipo.
 */
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CLI = join(ROOT, "cli", "index.js");

/** @returns {string|null} un bash que ve git y sed, o null (la prueba se salta declarándolo) */
export function buscarBash() {
  /** @type {string[]} */ const candidatos = [];
  if (process.platform === "win32") {
    const r = spawnSync("git", ["--exec-path"], { encoding: "utf8" });
    if (r.status === 0) {
      const raiz = resolve(r.stdout.trim(), "..", "..", "..");
      for (const c of [join(raiz, "bin", "bash.exe"), join(raiz, "usr", "bin", "bash.exe")]) if (existsSync(c)) candidatos.push(c);
    }
  }
  candidatos.push("bash");
  for (const c of candidatos) {
    const r = spawnSync(c, ["-c", "export PATH=\"/usr/bin:/bin:$PATH\"; command -v git && command -v sed"], { encoding: "utf8" });
    if (r.status === 0) return c;
  }
  return null;
}

export const temporal = (/** @type {string} */ prefijo) => realpathSync(mkdtempSync(join(tmpdir(), prefijo)));

/** Credencial falsa: no debe aparecer en ninguna salida. */
export const CREDENCIAL = "ghp_FALSA0123456789abcdefghijklmnopqrstu";

const REGISTRAR = (/** @type {string} */ nombre) => `#!/usr/bin/env bash\nprintf '${nombre} %s\\n' "$*" >> "$FRAGUA_LLAMADAS"\n`;

/** @type {Record<string, string>} */
const FALSOS = {
  gh: `${REGISTRAR("gh")}case "$1 $2" in
  "auth status") echo "Sesion iniciada con $GH_TOKEN"; exit "\${GH_AUTH:-0}" ;;
  "api user") echo "persona"; exit "\${GH_API:-0}" ;;
  "repo view") if [ -n "\${GH_VISIBILIDAD_REMOTA:-}" ]; then echo "$GH_VISIBILIDAD_REMOTA"; exit 0; fi; echo "no encontrado" >&2; exit 1 ;;
  "repo create") echo "creado con $GH_TOKEN"; exit "\${GH_CREAR:-0}" ;;
esac
exit 1
`,
  git: `${REGISTRAR("git")}case "$1" in
  push|fetch|pull|ls-remote) echo "push falso $GITHUB_TOKEN"; exit "\${GIT_PUSH:-0}" ;;
  commit) if [ -n "\${GIT_COMMIT:-}" ]; then echo "commit falso: falla" >&2; exit "$GIT_COMMIT"; fi ;;
esac
exec "$GIT_REAL" "$@"
`,
  vercel: `${REGISTRAR("vercel")}if [ "$1" = rollback ]; then exit "\${VERCEL_ROLLBACK:-0}"; fi
if [ -n "\${VERCEL_SALIDA:-}" ]; then echo "fallo del despliegue falso" >&2; exit "$VERCEL_SALIDA"; fi
echo "https://demo-abc123.vercel.app"
`,
  npm: `${REGISTRAR("npm")}if [ "$1" = test ]; then exit "\${NPM_PRUEBAS:-0}"; fi
exit 0
`,
  curl: `${REGISTRAR("curl")}printf '%s' "\${CURL_CODIGO:-200}"\n`,
  sleep: `#!/usr/bin/env bash\nexit 0\n`,
  fragua: `${REGISTRAR("fragua")}exit "\${FRAGUA_SALIDA:-0}"\n`,
};

/**
 * Un entorno aislado: HOME y configuración de git propios, carpeta temporal propia (para ver que nada escribe fuera del proyecto)
 * y las órdenes falsas.
 * @param {{ falsos?: Record<string, string> }} [o] sustituciones de órdenes falsas
 */
export function entornoFalso(o = {}) {
  const base = temporal("fragua-guion-");
  const bin = join(base, "bin"), home = join(base, "home"), tmp = join(base, "tmp"), proyecto = join(base, "proyecto");
  for (const d of [bin, home, tmp, proyecto]) mkdirSync(d);
  for (const [nombre, texto] of Object.entries({ ...FALSOS, ...o.falsos })) {
    writeFileSync(join(bin, nombre), texto);
    chmodSync(join(bin, nombre), 0o755);
  }
  const gitconfig = join(base, "gitconfig");
  writeFileSync(gitconfig, "[user]\n\tname = Persona\n\temail = persona@example.invalid\n[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n");
  const registro = join(base, "registro.log");
  writeFileSync(registro, "");
  const env = {
    ...process.env, HOME: home, USERPROFILE: home, TMPDIR: tmp, GIT_CONFIG_GLOBAL: gitconfig, GIT_CONFIG_NOSYSTEM: "1",
    FRAGUA_LLAMADAS: registro.replaceAll("\\", "/"), GITHUB_TOKEN: CREDENCIAL, GH_TOKEN: "", VERCEL_TOKEN: "vercel_falso_123",
  };
  return {
    base, bin, tmp, proyecto, env,
    /** @returns {string[]} llamadas registradas a las órdenes falsas */
    llamadas: () => readFileSync(registro, "utf8").split("\n").filter(Boolean),
    olvidar: () => writeFileSync(registro, ""),
    /** git real (fuera de los falsos) en el proyecto @param {...string} args */
    git: (...args) => spawnSync("git", args, { cwd: proyecto, env, encoding: "utf8" }),
    /** @param {string} ruta @param {string} contenido */
    escribir(ruta, contenido) {
      mkdirSync(dirname(join(proyecto, ruta)), { recursive: true });
      writeFileSync(join(proyecto, ruta), contenido);
    },
    leer: (/** @type {string} */ ruta) => readFileSync(join(proyecto, ruta), "utf8"),
    archivosTemporales: () => readdirSync(tmp),
  };
}

const INICIO = `export PATH="/usr/bin:/bin:$PATH"
export GIT_REAL="$(command -v git)"
FALSOS="$(cygpath -u "$1" 2>/dev/null || printf %s "$1")"
export PATH="$FALSOS:$PATH"
shift
`;

/**
 * Ejecuta un guion (archivo) con las órdenes falsas delante en el PATH, desde el proyecto.
 * @param {string} bash @param {ReturnType<typeof entornoFalso>} e @param {string} guion ruta absoluta
 * @param {string[]} [args] @param {Record<string, string>} [env]
 */
export function ejecutar(bash, e, guion, args = [], env = {}) {
  const r = spawnSync(bash, ["-c", `${INICIO}guion="$1"; shift; exec "$BASH" "$guion" "$@"`, "guion", e.bin, guion.replaceAll("\\", "/"), ...args],
    { cwd: e.proyecto, env: { ...e.env, ...env }, encoding: "utf8", timeout: 120_000 });
  return { codigo: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}

/**
 * Ejecuta un trozo de guion (texto) de la misma forma.
 * @param {string} bash @param {ReturnType<typeof entornoFalso>} e @param {string} texto @param {Record<string, string>} [env]
 */
export function ejecutarTexto(bash, e, texto, env = {}) {
  const archivo = join(e.base, "trozo.sh");
  writeFileSync(archivo, texto);
  return ejecutar(bash, e, archivo, [], env);
}

/** Un `fragua` falso que ejecuta la CLI de verdad, o imprime otra raíz de paquete. @param {string|null} [raizFalsa] */
export function fraguaReal(raizFalsa = null) {
  const f = (/** @type {string} */ s) => s.replaceAll("\\", "/");
  return raizFalsa
    ? `#!/usr/bin/env bash\n[ "$1" = ruta-paquete ] && echo "${f(raizFalsa)}"\n`
    : `#!/usr/bin/env bash\nexec "${f(process.execPath)}" "${f(CLI)}" "$@"\n`;
}

/** Bloques ```bash de un Markdown, en orden. @param {string} texto */
export const bloquesBash = (texto) => [...texto.replace(/\r\n/g, "\n").matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);
