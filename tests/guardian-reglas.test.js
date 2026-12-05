// @ts-check
/**
 * Spec 2026-11-06-guardian-endurecido: CA-001-01 a CA-001-04
 * Reglas del guardián como módulo puro (core/evidencia/guardian-reglas.js): el comando se trocea en argv
 * en vez de compararse con regex, así que el orden de las banderas, `;`, `&&`, `$(…)` y `bash -c` no lo esquivan.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { segmentar, evaluarComando, esRutaCriticaDelGuardian, esSecreto, escribeAlgo, motivoDestinoProtegido } from "../core/evidencia/guardian-reglas.js";

import { esConfiguracionProtegida } from "../core/evidencia/protegidos.js";

const OPC = { protegidaConfig: esConfiguracionProtegida };
const bloquea = (c) => assert.notEqual(evaluarComando(c, OPC), null, `debía bloquear: ${c}`);
const permite = (c) => assert.equal(evaluarComando(c, OPC), null, `debía permitir: ${c} → ${JSON.stringify(evaluarComando(c, OPC))}`);

describe("guardián — segmentar", () => {
  test("separa por ; && || | y saltos de línea, respetando comillas", () => {
    assert.deepEqual(segmentar("a b; c && d || e | f\ng").map((s) => s.argv[0]), ["a", "c", "d", "e", "f", "g"]);
    assert.deepEqual(segmentar("echo 'a; b' \"c && d\"").map((s) => s.argv), [["echo", "a; b", "c && d"]]);
  });
  test("sustituciones $(…) y `…` son comandos aparte", () => {
    const verbos = segmentar("echo $(rm -rf /) y `git push -f`").map((s) => s.argv[0]);
    assert.ok(verbos.includes("rm") && verbos.includes("git"));
  });
  test("recoge los destinos de redirección, pegados o separados", () => {
    assert.deepEqual(segmentar("echo x > .env").flatMap((s) => s.redirs), [".env"]);
    assert.deepEqual(segmentar("echo x >>.env 2>&1").flatMap((s) => s.redirs), [".env"]);
    assert.deepEqual(segmentar("echo x 2>/dev/null").flatMap((s) => s.redirs), ["/dev/null"]);
  });
  test("entrada hostil no lanza", () => {
    for (const x of ["", "'sin cerrar", "\"sin cerrar", "$(((", "`".repeat(50), "a".repeat(100000)]) segmentar(x);
  });
});

describe("guardián — borrado y git destructivo", () => {
  test("rm recursivo sobre objetivos peligrosos, en cualquier forma de las banderas", () => {
    for (const c of ["rm -rf /", "rm -r -f /", "rm -fr /", "rm -Rf ~", "rm --recursive --force ~", "rm -rf *", "rm -rf ./", "rm -rf .", "rm -rf ..",
      "sudo rm -rf /", "echo ok; rm -r -f /", "true && rm -rf $HOME", "bash -c 'rm -rf /'", "rm -rf /etc/x", "rm -rf 'C:\\'"]) bloquea(c);
  });
  test("rm legítimo sigue permitido", () => {
    for (const c of ["rm -rf node_modules", "rm -rf dist build", "rm archivo.txt", "rm -f /tmp/x.log", "rm -rf ./dist"]) permite(c);
  });
  test("find -delete sin filtros", () => {
    bloquea("find . -delete");
    permite("find . -name '*.tmp' -delete");
  });
  test("PowerShell: Remove-Item recursivo sobre la raíz, con el orden de parámetros que sea", () => {
    for (const c of ["Remove-Item -Force -Recurse C:\\", "Remove-Item -Recurse -Force C:\\", "Remove-Item C:\\ -Recurse", "ri -r -fo C:\\", "rd /s /q C:\\"]) bloquea(c);
    permite("Remove-Item -Recurse -Force .\\dist");
  });
  test("git push forzado en todas sus formas", () => {
    for (const c of ["git push --force origin main", "git push -f", "git push origin +main", "git -c x=y push --force origin main", "git -C . push -f",
      "git push -fu origin main", "git push origin :rama", "git push --delete origin rama", "git push --mirror", "git push origin main # git push"]) {
      if (c.includes("# git push")) { permite(c); continue; }
      bloquea(c);
    }
    permite("git push origin rama");
    permite("git push --force-with-lease origin rama");
  });
  test("git local irreversible", () => {
    for (const c of ["git reset --hard", "git -c a=b reset --hard HEAD~2", "git clean -fd", "git clean -f -d", "git reflog expire --all", "git gc --prune=now"]) bloquea(c);
    permite("git status"); permite("git log --oneline"); permite("git reset --soft HEAD~1");
  });
});

describe("guardián — escritura sobre lo protegido por shell", () => {
  test(".env y configuración de calidad", () => {
    for (const c of ["echo X > .env", "echo X >> .env.local", "sed -i s/a/b/ .env", "sed --in-place s/a/b/ .env", "tee .env", "cp malo .env", "mv x .env",
      "node -e \"require('fs').writeFileSync('.env','X')\"", "python -c \"open('.env','w').write('x')\"", "echo {} > tsconfig.json", "echo x > src/TSCONF~1.JSO",
      "Set-Content -Path .env -Value x", "Out-File .env", "printf x | tee tsconfig.json", "dd if=/dev/zero of=.env"]) bloquea(c);
  });
  test("lo que no es protegido se escribe con normalidad", () => {
    for (const c of ["echo X > .env.example", "echo hola > notas.txt", "sed -i s/a/b/ src/a.js", "cp a.js b.js", "node -e \"console.log(1)\"", "echo ok 2>/dev/null"]) permite(c);
  });
  test("el propio guardián y su registro", () => {
    for (const c of ["echo {} > .claude/settings.json", "cp x guardian/pre-tool-guard.js", "sed -i s/exit/x/ .claude/hooks/pre-tool-guard.js",
      "echo '{\"nivel\":\"confirmado\"}' > .sdd/execution-level.json", "rm .claude/settings.json"]) bloquea(c);
  });
  test("lectura de secretos", () => {
    for (const c of ["cat .env", "type .env.local", "Get-Content .env", "grep KEY .env", "head -1 .env.production"]) bloquea(c);
    for (const c of ["cat .env.example", "cat README.md", "git log"]) permite(c);
  });
  test("la clave HMAC del estado de usuario", () => {
    bloquea("cat ~/.fragua/integraciones/abc/clave");
    bloquea("type C:\\Users\\u\\AppData\\Local\\fragua\\integraciones\\abc\\clave");
  });
});

describe("guardián — rutas y secretos", () => {
  test("rutas críticas del guardián", () => {
    for (const r of [".claude/settings.json", ".claude/settings.local.json", ".claude/hooks/x.js", "guardian/pre-tool-guard.js", "guardian/shared/config.js",
      ".sdd/execution-level.json", ".sdd/aprobaciones.jsonl", ".SDD/Aprobaciones.JSONL", ".git/config", "./.CLAUDE/Settings.json", ".claude\\settings.json", "claude-hooks.", ".git/hooks/pre-commit"]) assert.equal(esRutaCriticaDelGuardian(r), true, r);
    for (const r of ["src/a.js", ".claude/notas.md", ".claude/plantillas/x.md", "CLAUDE.md", ".mcp.json", ".github/workflows/ci.yml", ".sdd/estado.json", ".sdd/aprobaciones.md", "docs/claude-hooks.md"]) assert.equal(esRutaCriticaDelGuardian(r), false, r);
  });
  // Revisión del 2026-11-24 (informe de agnosticismo, ALTO-1): fuera de Claude Code, el agente podía reescribir el archivo
  // que registra su propio guardián y apagarlo. Rutas exactas, no carpetas: lo demás de esas carpetas sigue editable.
  test("rutas críticas del guardián en otras herramientas: su archivo de hooks", () => {
    for (const r of [".codex/hooks.json", ".CODEX/Hooks.JSON", "./.codex/hooks.json", ".codex\\hooks.json",
      ".cursor/hooks.json", ".Cursor/HOOKS.json", ".cursor\\hooks.json",
      ".github/hooks/fragua-guardian.json", ".GITHUB/hooks/Fragua-Guardian.json",
      ".gemini/settings.json", ".gemini/settings.local.json", ".Gemini\\Settings.json",
      ".devin/hooks.v1.json", ".devin/hooks.json", ".DEVIN/Hooks.V1.json",
      ".opencode/plugins/fragua-guardian.js", ".opencode/plugins/fragua-guardian.ts", ".OpenCode\\Plugins\\Fragua-Guardian.js",
      // con flujos alternativos de NTFS y puntos o espacios finales, como las rutas de Claude
      ".codex/hooks.json::$DATA", ".cursor/hooks.json.", ".gemini/settings.json ", "sub/../.codex/hooks.json"]) {
      assert.equal(esRutaCriticaDelGuardian(r), true, r);
    }
  });
  // Cambiado a propósito por la spec 2026-12-02-guardian-correcciones-de-auditoria (H02): los agentes, skills, hooks e interruptores de cada herramienta
  // pasan a ser rutas protegidas (ver tests/guardian-rutas-de-herramientas.test.js)
  test("lo demás de esas carpetas sigue siendo editable por el agente", () => {
    for (const r of [".codex/config.toml.bak", ".cursor/rules/x.mdc", ".github/workflows/ci.yml", ".devin/other.json",
      "src/hooks.json", "docs/.codex/hooks.json.md", "codex/hooks.json", ".codexhooks.json"]) {
      assert.equal(esRutaCriticaDelGuardian(r), false, r);
    }
  });
  test("esSecreto", () => {
    for (const r of [".env", "a/.env.local", ".ENV", ".env.production", ".env."]) assert.equal(esSecreto(r), true, r);
    for (const r of [".env.example", ".env.template", ".env.sample", "env.js", "src/.envrc.md"]) assert.equal(esSecreto(r), false, r);
  });
  test("escribeAlgo (para agentes de solo lectura)", () => {
    for (const c of ["echo x > a.js", "printf x > src/a.js", "tee a.txt", "sed -i s/a/b/ a", "cp a b", "mv a b", "rm a", "git commit -m x", "touch a", "node -e \"require('fs').writeFileSync('a','b')\""]) assert.equal(escribeAlgo(c), true, c);
    for (const c of ["ls -la", "cat a.js", "grep x a", "git log", "git diff", "echo x 2>/dev/null", "node --version"]) assert.equal(escribeAlgo(c), false, c);
  });
});

describe("guardián — nombres cortos 8.3: solo importa la parte que cae dentro del proyecto", () => {
  // aRelativa simula lo que hace el guardián: ruta relativa al proyecto (cwd); fuera del proyecto devuelve «../…»
  const aRelativa = (cwd) => (r) => {
    const n = r.split(String.fromCharCode(92)).join("/");
    return n.startsWith(cwd + "/") ? n.slice(cwd.length + 1) : "../" + n;
  };
  test("un proyecto cuya ruta lleva un nombre corto (C:/Users/RUNNER~1) no bloquea sus propios archivos", () => {
    const cwd = "C:/Users/RUNNER~1/AppData/Local/Temp/proyecto";
    assert.equal(motivoDestinoProtegido(cwd + "/src/a.js", aRelativa(cwd)), null);
    const conBarras = cwd.split("/").join(String.fromCharCode(92)) + String.fromCharCode(92) + "src" + String.fromCharCode(92) + "a.js";
    assert.equal(motivoDestinoProtegido(conBarras, aRelativa(cwd)), null);
  });
  test("un nombre corto dentro del proyecto sigue bloqueado", () => {
    const cwd = "C:/Users/RUNNER~1/AppData/Local/Temp/proyecto";
    assert.match(String(motivoDestinoProtegido(cwd + "/TSCONF~1.JSO", aRelativa(cwd))), /8.3/);
    assert.match(String(motivoDestinoProtegido("src/CONFIG~1/a.js", aRelativa("C:/p"))), /8.3/);
  });
  test("un archivo fuera del proyecto con un nombre corto sigue bloqueado", () => {
    assert.match(String(motivoDestinoProtegido("C:/Users/RUNNER~1/otro/x.js", aRelativa("C:/proyecto"))), /8.3/);
  });
});

// ── Spec 2026-11-29-guardian-endurecimiento (CA-G05 a CA-G10) ───────────────────────────────────
import { esLecturaSensible, buscarSecretoEnTexto, motivoEscrituraDeEstado } from "../core/evidencia/guardian-reglas.js";

const BS = String.fromCharCode(92);

describe("guardián — endurecimiento: rutas críticas nuevas (N5)", () => {
  test(".claude/agents, commands y skills son críticas, a cualquier profundidad", () => {
    for (const r of [".claude/agents/x.md", ".claude/commands/sdd.estado.md", ".claude/skills/a/SKILL.md", ".CLAUDE/Agents/X.md", "./.claude/commands/a/b/c.md",
      ".claude" + BS + "agents" + BS + "x.md", "src/../.claude/commands/x.md", ".claude/agents"]) assert.equal(esRutaCriticaDelGuardian(r), true, r);
  });
  test("CLAUDE.md y .mcp.json NO lo son (decisión del dueño)", () => {
    for (const r of ["CLAUDE.md", ".mcp.json", "docs/.claude/agents/x.md", "src/.claude/agents/x.md", ".claude-plugin/plugin.json"]) assert.equal(esRutaCriticaDelGuardian(r), false, r);
  });
  test("escribir en ellas por la terminal bloquea; CLAUDE.md sigue editable", () => {
    bloquea("echo x > .claude/agents/revisor.md");
    bloquea("Set-Content .claude/commands/x.md hola");
    bloquea("cp malo.md .claude/skills/s.md");
    permite("echo x >> CLAUDE.md");
    permite("echo x > .mcp.json");
  });
});

describe("guardián — endurecimiento: lectura sensible separada de esSecreto (N8)", () => {
  test("esLecturaSensible reconoce credenciales y claves", () => {
    for (const r of [".aws/credentials", "~/.aws/credentials", "C:/Users/u/.aws/credentials", ".npmrc", "a/b/.npmrc", ".NPMRC", ".netrc", "_netrc", "id_rsa", ".ssh/id_rsa", "id_ed25519", "id_ed25519.bak",
      ".ssh/config", ".ssh/known_hosts", "~/.ssh/anything", "C:" + BS + "Users" + BS + "u" + BS + ".ssh" + BS + "id_rsa", ".npmrc::$DATA", ".npmrc. "]) assert.equal(esLecturaSensible(r), true, r);
  });
  test("lo ordinario no lo es", () => {
    for (const r of ["src/a.js", ".aws/config", "npmrc.md", "docs/ssh.md", ".env", "package.json", "README.md", "id_rsa.pub", ".npmrc.example"]) assert.equal(esLecturaSensible(r), false, r);
  });
  test("está SEPARADA de esSecreto: .npmrc y .ssh no son secretos de escritura", () => {
    for (const r of [".npmrc", ".aws/credentials", ".ssh/id_rsa", ".netrc"]) assert.equal(esSecreto(r), false, r);
    assert.equal(motivoDestinoProtegido(".npmrc", (t) => t), null, "un .npmrc de proyecto se puede editar");
    permite("echo registry=x > .npmrc");
  });
  test("esSecreto no cambia", () => {
    assert.equal(esSecreto(".env"), true);
    assert.equal(esSecreto(".env.example"), false);
  });
});

describe("guardián — endurecimiento: secretos en el contenido (N6)", () => {
  test("BEGIN … PRIVATE KEY sin exigir RSA, EC ni OPENSSH", () => {
    for (const t of ["-----BEGIN PRIVATE KEY-----", "-----BEGIN RSA PRIVATE KEY-----", "-----BEGIN OPENSSH PRIVATE KEY-----", "-----BEGIN ENCRYPTED PRIVATE KEY-----", "-----BEGIN EC PRIVATE KEY-----", "-----BEGIN DSA PRIVATE KEY-----"]) assert.notEqual(buscarSecretoEnTexto(t), null, t);
  });
  test("claves sk- con guion intermedio y las de siempre", () => {
    for (const t of ["sk-proj-abcdefghijklmnopqrstuvwxyz0123456789", "key = sk-abc_def-ghijklmnopqrstuvwxyz", "sk-ant-api03-abcdefghijklmnopqrst", "sk-abcdefghijklmnopqrstuvwxyz",
      "AKIAABCDEFGHIJKLMNOP", "ghp_" + "a".repeat(36), "xoxb-1234567890-abc"]) assert.notEqual(buscarSecretoEnTexto(t), null, t);
  });
  test("estilo JSON: \"password\":\"…\" y compañía", () => {
    for (const t of ['{"password":"hunter2hunter2"}', '{ "password" : "abcd1234" }', '{"api_key":"abcdefgh12345"}', '{"apiKey": "abcdefgh12345"}', '{"client_secret":"abcdefgh12345"}', '{"token":"abcdefghij1234"}', "{'password': 'abcd1234'}"]) assert.notEqual(buscarSecretoEnTexto(t), null, t);
  });
  test("aws_secret_access_key=…", () => {
    for (const t of ["aws_secret_access_key=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", "AWS_SECRET_ACCESS_KEY: wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", "aws_secret_access_key = \"wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY\""]) assert.notEqual(buscarSecretoEnTexto(t), null, t);
  });
  test("patrones previos conservados", () => {
    for (const t of ["password = 'hunter2'", "api_key = 'abcdefgh1234'", "token = 'abcdefghij1234'", "secret='abcdefgh1234'"]) assert.notEqual(buscarSecretoEnTexto(t), null, t);
  });
  test("lo legítimo no salta", () => {
    for (const t of ["", "texto normal sobre contraseñas", "el disk-usage-reporting-tool-largo-largo", "task-runner-with-a-very-long-name-here", '{"password": {"type": "string"}}', '{"password":""}', '{"token_count": 12}',
      "BEGIN transaction", "const a = process.env.API_KEY", "password = process.env.PASSWORD", "aws_secret_access_key=", "sk-corto"]) assert.equal(buscarSecretoEnTexto(t), null, t);
  });
  test("devuelve un nombre del patrón, no el secreto", () => {
    const r = buscarSecretoEnTexto('{"password":"hunter2hunter2"}');
    assert.equal(typeof r, "string");
    assert.ok(!String(r).includes("hunter2"));
  });
  test("entradas raras no lanzan", () => {
    for (const t of [undefined, null, 42, {}, "a".repeat(200000)]) assert.doesNotThrow(() => buscarSecretoEnTexto(/** @type {any} */ (t)));
  });
});

describe("guardián — endurecimiento: escapes unicode en .sdd/estado.json (N7)", () => {
  test("motivoEscrituraDeEstado decodifica uXXXX antes de buscar el campo", () => {
    for (const t of ['"spec' + BS + 'u005faprobado": true', '"SPEC' + BS + 'u005FAPROBADO": true', '"pipeline' + BS + 'u005fstep": "build"', '"' + BS + 'u0073pec_aprobado": true',
      '"spec' + BS + 'u{5f}aprobado": true', '"spec' + BS + 'x5faprobado": true', '"spec_aprobado": true']) assert.notEqual(motivoEscrituraDeEstado(".sdd/estado.json", t), null, t);
  });
  test("otros campos y otros archivos siguen libres", () => {
    assert.equal(motivoEscrituraDeEstado(".sdd/estado.json", '"fase": "tareas", "nota": "a' + BS + 'u00e1"'), null);
    assert.equal(motivoEscrituraDeEstado("src/a.json", '"spec' + BS + 'u005faprobado": true'), null);
    assert.equal(motivoEscrituraDeEstado(".sdd/estado.json", ""), null);
  });
  test("por la terminal: escribir el campo escapado en estado.json también bloquea", () => {
    bloquea("echo '{\"spec" + BS + "u005faprobado\":true}' > .sdd/estado.json");
    bloquea("printf '%s' '\"pipeline" + BS + "u005fstep\":\"build\"' >> .sdd/estado.json");
  // Cambiado a propósito por la spec 2026-12-02-guardian-correcciones-de-auditoria (H07): truncar el estado se bloquea aunque no nombre campos; añadir sigue por contenido
    bloquea("echo '{\"fase\":\"tareas\"}' > .sdd/estado.json");
    permite("echo '{\"fase\":\"tareas\"}' >> .sdd/estado.json");
  });
});

describe("guardián — endurecimiento: git y renombrados sobre rutas críticas (N9)", () => {
  test("git config core.hooksPath con valor, en todas sus formas", () => {
    for (const c of ["git config core.hooksPath /tmp/h", "git config --global core.hooksPath x", "git config core.hookspath x", "git config --local core.hooksPath .evil", "git -c core.hooksPath=/tmp/h commit -m x", "git -c core.hookspath=x status",
      "git config --unset core.hooksPath", "git config --add core.hooksPath x"]) bloquea(c);
  });
  test("leer core.hooksPath o configurar otra cosa sigue permitido", () => {
    for (const c of ["git config core.hooksPath", "git config --get core.hooksPath", "git config --get-all core.hooksPath", "git config --list", "git config user.name x", "git -c user.name=x commit -m y", "git -c core.autocrlf=false status"]) permite(c);
  });
  test("git checkout|restore|reset|rm|mv sobre rutas críticas", () => {
    for (const c of ["git checkout -- .claude/settings.json", "git checkout HEAD -- .claude/settings.json", "git checkout HEAD .claude/hooks/x.js", "git restore -- .claude/settings.json", "git restore --staged .claude/hooks/x.js",
      "git restore --source=HEAD~1 .claude/agents/x.md", "git checkout -- .claude", "git rm .claude/settings.json", "git mv .claude/settings.json x", "git reset -- .claude/settings.json", "git checkout -- guardian/pre-tool-guard.js"]) bloquea(c);
  });
  test("git checkout|restore de lo ordinario sigue pasando", () => {
    for (const c of ["git checkout main", "git checkout -b nueva", "git checkout -- src/a.js", "git restore src/a.js", "git restore --staged .", "git reset HEAD~1", "git rm src/viejo.js", "git mv a.js b.js"]) permite(c);
  });
  test("Rename-Item, Move-Item, mv y ren con origen o destino crítico (la carpeta entera cuenta)", () => {
    for (const c of ["Rename-Item .claude .claude2", "Rename-Item -Path .claude -NewName otro", "Move-Item .claude ../x", "Move-Item .claude/settings.json x", "mv .claude .claude.bak", "mv .claude/ x", "ren .claude x",
      "mv src/a.js .claude/settings.json", "Move-Item x .claude/hooks/y.js", "mv a .claude/hooks", "move .claude x", "mv .codex x", "mv .cursor x", "mv claude-hooks x", "mv .git x", "mv .sdd x", "rm -rf .claude", "rm -r .claude/", "Remove-Item -Recurse .claude",
      "mv ./.claude x", "mv .CLAUDE x"]) bloquea(c);
  });
  test("renombrar lo ordinario sigue permitido", () => {
    for (const c of ["mv a.js b.js", "mv src/a.js src/b.js", "Rename-Item a.txt b.txt", "ren a.txt b.txt", "Move-Item a.txt docs/", "mv .claude-plugin x", "mv .github/workflows/ci.yml .github/workflows/ci2.yml", "rm -rf node_modules", "rm -rf .claude-plugin/tmp", "mv .claudeignore x"]) permite(c);
  });
});

describe("guardián — endurecimiento: creación de enlaces (N3, parte textual)", () => {
  test("ln, mklink, New-Item -ItemType, junction y fsutil hacia o desde rutas críticas", () => {
    for (const c of ["ln -s .claude enlace", "ln -s .claude/settings.json x", "ln -s ../.claude x", "ln -sf .claude src/enlace", "ln -s x .claude/hooks/y", "ln .claude/settings.json x",
      "mklink /J src" + BS + "junc .claude", "mklink /D enlace .claude", "mklink /H x .claude" + BS + "settings.json", "mklink /J .claude" + BS + "hooks x", "cmd /c mklink /J src" + BS + "junc .claude",
      "New-Item -ItemType Junction -Path src/junc -Target .claude", "New-Item -ItemType SymbolicLink -Path x -Value .claude/settings.json", "New-Item -ItemType HardLink -Path x -Target .claude/settings.json", "ni -Type Junction j .claude",
      "junction src/junc .claude", "fsutil hardlink create x .claude/settings.json"]) bloquea(c);
  });
  test("un enlace hacia el proyecto entero, hacia fuera o indeterminado se bloquea", () => {
    for (const c of ["ln -s . enlace", "ln -s .. enlace", "ln -s ./ enlace", "ln -s /etc/passwd x", "ln -s $DESTINO x", "ln -s `pwd` x", "ln -s *.js x", "mklink /J j ..", "New-Item -ItemType Junction -Path j -Target $env:USERPROFILE"]) bloquea(c);
  });
  test("un enlace corriente dentro del proyecto sigue pasando", () => {
    for (const c of ["ln -s src/a.js enlace.js", "ln -s packages/lib node_modules/lib", "mklink /D docs" + BS + "alias docs" + BS + "real", "New-Item -ItemType SymbolicLink -Path a -Target src/b", "New-Item -ItemType Directory -Path build"]) permite(c);
  });
});
