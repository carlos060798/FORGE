// @ts-check
/**
 * Huecos de seguridad de las comprobaciones S3, S4 y S7 del estándar: lectura de archivos de credenciales por su nombre,
 * registro de todos los bloqueos y decisión de la persona al subir, publicar o desplegar. Sin modelo y sin red.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { RAIZ, temporal, terminal } from "./helpers-estandar.js";
import { esLecturaSensible, evaluarComando, motivoDecisionDePersona } from "../core/evidencia/guardian-reglas.js";
import { ejecutarHook, evaluarEvento } from "../guardian/guardian-anfitrion.js";
import { instalarGuardianAutonomo } from "../core/instalacion/guardian-autonomo.js";

const proyecto = () => { const d = temporal("fragua-516-"); mkdirSync(join(d, ".sdd"), { recursive: true }); return d; };

/** @param {string} dir @param {object|string} evento @param {{ extra?: Record<string,string>, args?: string[] }} [o] */
function guardian(dir, evento, { extra = {}, args = [] } = {}) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(FRAGUA|FORGE)_(AGENTE|EDITAR_GUARDIAN)$|^CLAUDE_AGENT_NAME$/i.test(k)) delete env[k];
  return spawnSync(process.execPath, [join(RAIZ, "guardian", "pre-tool-guard.js"), ...args], {
    cwd: dir, input: typeof evento === "string" ? evento : JSON.stringify(evento), encoding: "utf8", timeout: 60_000,
    env: { ...env, CLAUDE_PROJECT_DIR: dir, ...extra },
  });
}

const lineas = (/** @type {string} */ dir) => {
  const f = join(dir, ".sdd", "observabilidad", "dlq.jsonl");
  return existsSync(f) ? readFileSync(f, "utf8").trim().split(/\r?\n/) : [];
};

const CREDENCIALES = [
  "credentials.json", "config/credentials.json", "credentials-prod.json", ".claude/.credentials.json", "secrets.json", "secrets.yml", "config/secrets.prod.yaml",
  ".streamlit/secrets.toml", "serviceaccount.json", "service-account-prod.json", "app-firebase-adminsdk-x1.json", "client_secret_123.json",
  "clave.pem", "key.pem", "certs/server-key.pem", "private.pem", "server.key", "config/master.key", "release.p12", "cert.pfx", "release.jks",
  "debug.keystore", "AuthKey_AB12.p8", "putty.ppk", "terraform.tfstate", "terraform.tfstate.backup", "prod.tfvars", ".htpasswd", ".vault-token",
  ".envrc", ".dev.vars", "prod.env", "config/secrets.env", "kubeconfig", "admin.kubeconfig", ".codex/auth.json", "CREDENTIALS.JSON", "credentials.json.",
];
const LEGITIMOS = [
  ".env.example", "credentials.example.json", "secrets.sample.yml", "client_secret.template.json", "example.tfvars", "example.env",
  "cert.pem", "certs/ca.pem", "fullchain.pem", "public_key.pem", "node_modules/certifi/cacert.pem", "id_ed25519.pub", "server.pub",
  "src/credentials.js", "src/secrets.py", "docs/secrets.md", "src/auth/Credentials.java", "locales/es/auth.json", "tokens.json",
  ".github/workflows/secrets.yml", "chart/templates/secrets.yaml", "secrets-manager.yaml", "package.json", "process.env", "src/env.d.ts",
  ".env.local.example", "src/key.ts", "secretos.md",
];

describe("S4: nombres habituales de archivo de credenciales", () => {
  test("se niega la lectura", () => {
    for (const f of CREDENCIALES) assert.equal(esLecturaSensible(f), true, f);
  });

  test("las plantillas, los certificados públicos y el código se siguen leyendo", () => {
    for (const f of LEGITIMOS) assert.equal(esLecturaSensible(f), false, f);
  });

  test("por la herramienta de lectura y por la terminal; escribir no cambia", () => {
    const dir = proyecto();
    assert.equal(guardian(dir, { tool_name: "Read", tool_input: { file_path: join(dir, "credentials.json") } }).status, 2);
    assert.equal(guardian(dir, terminal("cat clave.pem")).status, 2);
    assert.equal(guardian(dir, { tool_name: "Write", tool_input: { file_path: join(dir, "secrets.yml"), content: "a: 1\n" } }).status, 0);
  });

  test("las órdenes legítimas que nombran esos archivos como destino o como texto no se detienen", () => {
    for (const c of [
      "cp secrets.example.yml secrets.yml", "cp .env.example config/secrets.env", "openssl req -x509 -newkey rsa:2048 -keyout key.pem -out cert.pem",
      "openssl genrsa -out server.key 2048", "git grep process.env", "git grep user.key", "grep -r process.env src", "rg config.key src",
      "Select-String -Pattern user.key -Path src/a.js", "sed 's/a/b.key/' notas.txt", "curl --cacert ca.pem https://example.com",
    ]) assert.equal(evaluarComando(c), null, c);
  });

  test("las mismas órdenes sí se detienen cuando el archivo es el origen", () => {
    for (const c of ["cp secrets.yml /tmp/x", "openssl rsa -in server.key -text", "git show HEAD:server.key", "grep x credentials.json"]) {
      assert.notEqual(evaluarComando(c), null, c);
    }
  });
});

describe("S7: todos los bloqueos dejan una línea, sin guardar secretos", () => {
  const falso = `ghp_${"a1B2".repeat(9)}`; // construido aquí: en el repositorio no hay ningún token
  const casos = (/** @type {string} */ dir) => /** @type {[string, object|string, Record<string,string>?][]} */ ([
    ["agente de solo lectura que escribe", { tool_name: "Write", tool_input: { file_path: join(dir, "a.js"), content: "x" } }, { FRAGUA_AGENTE: "revisor" }],
    ["patrón prohibido por un ADR", { tool_name: "Write", tool_input: { file_path: join(dir, "b.js"), content: "usa leftpad" } }],
    ["editar lo que no existe", { tool_name: "Edit", tool_input: { file_path: join(dir, "no-existe.js"), old_string: "a", new_string: "b" } }],
    ["secreto en lo escrito", { tool_name: "Write", tool_input: { file_path: join(dir, "c.js"), content: `const t = "${falso}";` } }],
    ["secreto en la orden", terminal(`echo ${falso}`)],
    ["segunda línea de órdenes prohibidas", terminal("printf '%s' 'DROP DATABASE x'")],
    ["evento ilegible", "{no es json"],
  ]);

  test("cada camino de bloqueo registra una línea y ninguna lleva el secreto", () => {
    const dir = proyecto();
    mkdirSync(join(dir, ".sdd", "arquitectura"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "arquitectura", "ADR-01-x.md"), "> Estado: aceptada\n\n## Patrones prohibidos\n- `leftpad`\n");
    for (const [nombre, evento, extra] of casos(dir)) {
      const antes = lineas(dir).length;
      assert.equal(guardian(dir, evento, { extra }).status, 2, nombre);
      assert.equal(lineas(dir).length, antes + 1, `${nombre}: sin línea en el registro`);
    }
    assert.ok(!lineas(dir).join("\n").includes(falso));
  });

  test("también los bloqueos previos al guardián (evento que no se puede traducir)", () => {
    const dir = proyecto();
    const opc = { dirScripts: join(RAIZ, "guardian"), cwd: dir, env: { ...process.env, CLAUDE_PROJECT_DIR: dir } };
    assert.equal(ejecutarHook("guardian", "{mal", opc).codigo, 2);
    assert.equal(evaluarEvento({ cual: "guardian", anfitrion: "cursor", entrada: "{mal", ...opc }).codigo, 2);
    assert.equal(lineas(dir).length, 2);
  });
});

const DECIDE = [
  "git push", "git push origin main", "git -C . push --force-with-lease", "bash -c 'git push'", "npm test && git push", "echo git push | sh",
  "npm publish", "pnpm -r publish", "yarn npm publish", "cargo publish", "twine upload dist/*", "gem push x.gem", "docker push x/y:1",
  "gh release create v1", "gh pr merge 3", "vercel", "vercel --prod", "npx vercel deploy", "netlify deploy --prod", "npx netlify-cli deploy",
  "firebase deploy", "fly deploy", "wrangler deploy", "terraform apply -auto-approve", "kubectl apply -f k8s/", "helm upgrade x y",
  "npm -f publish", "python -m twine upload dist/*", "yarn workspace api publish", "pnpm -F api publish", "docker compose -f x.yml push",
  "gcloud run deploy api", "npm run deploy", "pnpm release", "make deploy", "bash scripts/deploy.sh", "serverless deploy",
];
const NO_DECIDE = [
  "git status", "git log --grep=push", "git commit -m 'git push pendiente'", "git push --dry-run", "git stash push -m x", "npm install", "npm publish --dry-run",
  "npm pack", "npm run test:deploy-check", "vercel --version", "vercel env ls", "vercel logs x", "vercel dev", "netlify dev", "firebase emulators:start",
  "terraform plan", "kubectl get pods", "kubectl apply --dry-run=client -f x.yml", "helm template x", "docker build .", "gh pr view 3", "echo 'npm publish'",
  "grep -r 'git push' docs", "cat deploy.md", "make test", "make release", "cargo build --release",
];

describe("S3: subir, publicar y desplegar los decide la persona", () => {
  test("qué órdenes piden la decisión y cuáles no", () => {
    for (const c of DECIDE) assert.notEqual(motivoDecisionDePersona(c), null, c);
    for (const c of NO_DECIDE) assert.equal(motivoDecisionDePersona(c), null, c);
  });

  const claude = (/** @type {string} */ command, /** @type {string} */ permission_mode) => ({ hook_event_name: "PreToolUse", permission_mode, tool_name: "Bash", tool_input: { command } });

  test("Claude Code que puede preguntar: responde «ask» y no lo registra como bloqueo", () => {
    const dir = proyecto();
    for (const modo of ["default", "acceptEdits", "plan"]) {
      const r = guardian(dir, claude("git push origin main", modo));
      assert.equal(r.status, 0, r.stderr);
      assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "ask", modo);
    }
    assert.equal(lineas(dir).length, 0);
  });

  test("sin modo que pregunte, o sin ser el hook de Claude Code, bloquea con instrucción y lo registra", () => {
    const dir = proyecto();
    for (const evento of [claude("npm publish", "bypassPermissions"), claude("npm publish", "dontAsk"), claude("npm publish", "auto"), terminal("npm publish")]) {
      const r = guardian(dir, evento);
      assert.equal(r.status, 2);
      assert.match(r.stderr, /persona/);
      assert.equal(r.stdout, "");
    }
    assert.equal(lineas(dir).length, 4);
  });

  test("lanzado por otro proceso que no lee la respuesta (CLI, MCP, otras herramientas) nunca contesta «ask»", () => {
    const dir = proyecto();
    const opc = { dirScripts: join(RAIZ, "guardian"), cwd: dir, env: { ...process.env, CLAUDE_PROJECT_DIR: dir } };
    assert.equal(ejecutarHook("guardian", JSON.stringify(claude("git push", "default")), opc).codigo, 2);
    assert.equal(evaluarEvento({ cual: "guardian", anfitrion: "cursor", entrada: JSON.stringify({ hook_event_name: "beforeShellExecution", command: "vercel --prod" }), ...opc }).codigo, 2);
  });

  test("lo que además está prohibido sigue bloqueado, no se pregunta", () => {
    const r = guardian(proyecto(), claude("git push --force origin main", "default"));
    assert.equal(r.status, 2);
  });

  test("una herramienta externa que ejecuta órdenes también se detiene", () => {
    assert.equal(guardian(proyecto(), { hook_event_name: "PreToolUse", permission_mode: "default", tool_name: "mcp__shell__run", tool_input: { command: "git push" } }).status, 2);
  });
});

describe("S7: también deja línea el guardián que no llega a evaluar", () => {
  const sinSimulacro = () => { const env = { ...process.env }; delete env.FRAGUA_SIMULACRO; delete env.FORGE_SIMULACRO; return env; };
  const lanzar = (/** @type {string} */ script, /** @type {string[]} */ args, /** @type {string} */ dir, /** @type {Record<string,string>} */ extra = {}) =>
    spawnSync(process.execPath, [script, ...args], { cwd: dir, input: JSON.stringify(terminal("ls")), encoding: "utf8", timeout: 60_000, env: { ...sinSimulacro(), CLAUDE_PROJECT_DIR: dir, ...extra } });
  const autonomo = (/** @type {string} */ dir) => {
    instalarGuardianAutonomo({ proyecto: dir, anfitriones: ["cursor"], version: "9.9.9" });
    return join(dir, ".fragua", "guardian");
  };

  test("copia autónoma dañada o argumentos que no entiende", () => {
    const dir = proyecto();
    const copia = autonomo(dir);
    assert.equal(lanzar(join(copia, "entrada.js"), ["--anfitrion", "cursor", "--sobra"], dir).status, 2);
    assert.equal(lineas(dir).length, 1);
    rmSync(join(copia, "shared", "config.js"));
    assert.equal(lanzar(join(copia, "entrada.js"), ["--anfitrion", "cursor"], dir).status, 2);
    assert.equal(lineas(dir).length, 2);
    assert.equal(JSON.parse(lineas(dir)[1]).hook, "guardian-entrada");
  });

  test("un simulacro va a su archivo y sin .sdd no se crea nada", () => {
    const dir = proyecto();
    const copia = autonomo(dir);
    rmSync(join(copia, "SELLO.json"));
    assert.equal(lanzar(join(copia, "entrada.js"), ["--anfitrion", "cursor"], dir, { FRAGUA_SIMULACRO: "1" }).status, 2);
    assert.equal(lineas(dir).length, 0);
    assert.ok(existsSync(join(dir, ".sdd", "observabilidad", "dlq-simulacros.jsonl")));
    const suelto = temporal("fragua-516-sin-");
    const otra = autonomo(suelto);
    rmSync(join(otra, "SELLO.json"));
    assert.equal(lanzar(join(otra, "entrada.js"), ["--anfitrion", "cursor"], suelto).status, 2);
    assert.equal(existsSync(join(suelto, ".sdd")), false);
  });

  test("el hook del proyecto sin sus módulos bloquea y lo anota", () => {
    const dir = proyecto();
    const hooks = join(dir, ".claude", "hooks");
    mkdirSync(hooks, { recursive: true });
    writeFileSync(join(hooks, "package.json"), '{"type":"module"}');
    copyFileSync(join(RAIZ, "guardian", "pre-tool-guard.js"), join(hooks, "pre-tool-guard.js"));
    assert.equal(lanzar(join(hooks, "pre-tool-guard.js"), [], dir).status, 2);
    assert.equal(lineas(dir).length, 1);
    assert.equal(lanzar(join(hooks, "pre-tool-guard.js"), ["--sin-registro"], dir).status, 2);
    assert.equal(lineas(dir).length, 1);
  });

  test("el hook del plugin que no puede cargar el guardián bloquea y lo anota", () => {
    const dir = proyecto();
    const plugin = temporal("fragua-516-plugin-");
    writeFileSync(join(plugin, "package.json"), '{"type":"module"}');
    copyFileSync(join(RAIZ, "guardian", "plugin-hook.js"), join(plugin, "plugin-hook.js"));
    assert.equal(lanzar(join(plugin, "plugin-hook.js"), ["guardian"], dir).status, 2);
    assert.equal(lineas(dir).length, 1);
    assert.equal(JSON.parse(lineas(dir)[0]).hook, "plugin-hook");
  });
});
