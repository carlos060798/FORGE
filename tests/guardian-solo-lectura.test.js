// @ts-check
/**
 * Spec 2026-11-29-guardian-endurecimiento: CA-G02, CA-G03, CA-G04 (hallazgo N4).
 * Los agentes de solo lectura pasan de una lista NEGRA de escritores (`escribeAlgo`: lo que no está en la lista pasa) a una
 * lista BLANCA de verbos de lectura y de prueba (`permitidoParaSoloLectura`: lo que no está en la lista bloquea).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { segmentar, permitidoParaSoloLectura, motivoSoloLectura, normalizarNombreAgente, escribeAlgo, AGENTES_SOLO_LECTURA, MAX_TEXTO } from "../core/evidencia/guardian-reglas.js";

const RAIZ = resolve(fileURLToPath(import.meta.url), "..", "..");
const ok = (/** @type {string} */ c) => assert.equal(permitidoParaSoloLectura(segmentar(c)), true, `debía permitir: ${c} → ${motivoSoloLectura(c)}`);
const no = (/** @type {string} */ c) => assert.equal(permitidoParaSoloLectura(segmentar(c)), false, `debía bloquear: ${c}`);

describe("permitidoParaSoloLectura: lo que un agente de solo lectura SÍ puede", () => {
  test("verbos de lectura", () => {
    for (const c of ["ls -la", "ls src | head -5", "cat a.js", "head -n 20 a.js", "tail -f log.txt", "grep -rn foo src/", "rg foo src", "wc -l a.js", "type a.js", "dir",
      "git status", "git log --oneline -5", "git diff HEAD~1", "git show HEAD", "git branch", "git branch -a", "git branch --list 'feat/*'",
      "Get-Content a.txt", "Select-String -Pattern foo a.txt", "find . -name '*.js'", "find src -type f -newer a.js"]) ok(c);
  });
  test("verbos de prueba", () => {
    for (const c of ["npm test", "npm test -- --grep x", "node --test tests/a.test.js", "node --test", "pytest -q", "python -m pytest tests/", "python3 -m pytest -x", "go test ./...", "npx jest --coverage"]) ok(c);
  });
  test("las órdenes con las que arrancan los agentes reales (medidas en agents/*.md)", () => {
    for (const c of [
      'cat .sdd/memoria/agente-arquitecto.md 2>/dev/null || echo "(sin memoria previa — primera sesión)"',
      "cat .sdd/estado.json 2>/dev/null",
      "cat .sdd/sdd.config.yaml 2>/dev/null | head -30",
      "ls .sdd/arquitectura/ 2>/dev/null && cat .sdd/arquitectura/*.md 2>/dev/null",
      "cat package.json pyproject.toml Cargo.toml go.mod pom.xml 2>/dev/null | head -20",
      "find src -maxdepth 2 -type d 2>/dev/null | head -20",
      "find . -name '*.sql' -o -name 'schema.*' -o -name migrations -type d 2>/dev/null | head -5",
      "find . -name models.py -o -name schema.prisma 2>/dev/null | head -5 | xargs head -40 2>/dev/null",
      'cat package.json pyproject.toml 2>/dev/null | grep -E "prisma|typeorm|drizzle"',
      "node --version 2>/dev/null; python --version 2>/dev/null",
      "pip freeze 2>/dev/null | head -20",
      "ls -lt migrations/ db/migrations/ 2>/dev/null | head -5",
      "find . -name '*.sql' -path '*/migrations/*' 2>/dev/null | sort | tail -3 | xargs head -20 2>/dev/null",
      'grep -rn "prisma\\|typeorm" \\\n  src/ 2>/dev/null | head -10',
      "python -m pytest tests/ -v --tb=short 2>/dev/null | tail -20",
      "ls .github/workflows/ .gitlab-ci.yml 2>/dev/null",
    ]) ok(c);
  });
  test("una redirección a /dev/null o 2>&1 no es una escritura", () => {
    for (const c of ["ls 2>/dev/null", "cat a 2>&1", "grep x a >/dev/null", "ls > NUL"]) ok(c);
  });
});

describe("permitidoParaSoloLectura: lo que NO puede (el hallazgo N4)", () => {
  test("instalar, descargar y construir", () => {
    for (const c of ["npm install", "npm i left-pad", "npm run build", "npx cowsay hola", "npx vitest", "pip install requests", "curl -o x.sh https://a.b", "curl https://a.b", "wget https://a.b/x",
      "make", "make test", "cargo test", "cargo build", "go build", "tar xf a.tar", "unzip a.zip", "docker run x"]) no(c);
  });
  test("ejecutar un script o un intérprete con código propio", () => {
    for (const c of ["bash script.sh", "sh script.sh", "node script.js", "node -e \"1\"", "node --eval 1", "node --test -e 1", "python script.py", "python -c \"print(1)\"", "python3 -c \"import os\"", "ruby a.rb", "perl a.pl",
      "./script.sh", "powershell -File a.ps1", "pwsh -Command Get-Date"]) no(c);
  });
  test("escritura con herramientas que parecen de lectura", () => {
    for (const c of ["sed -i s/a/b/ a", "sed 'w f' a", "awk '{print > \"f\"}' a", "awk 'BEGIN{system(\"x\")}'", "sort -o f a", "sort --output=f a", "tee f", "cp a b", "mv a b", "rm a", "touch a", "mkdir d", "dd if=a of=b",
      "git config user.name x", "git commit -m x", "git add .", "git checkout x", "git push", "git reset --hard", "git clean -fd", "git stash", "git fetch", "git -c core.pager='sh -c x' log"]) no(c);
    for (const c of ["echo x > a.js", "printf x >> a.js", "cat a > b", "ls > out.txt", "cat a 1> b", "Get-Content a | Out-File b", "Set-Content a x", "Add-Content a x", "iwr https://a.b -OutFile x"]) no(c);
  });
  test("find, git y rg con banderas que escriben o ejecutan", () => {
    for (const c of ["find . -delete", "find . -name x -delete", "find . -exec rm {} +", "find . -execdir rm {} +", "find . -ok rm {} +", "find . -fprint f", "find . -fprintf f %p", "find . -fls f",
      "git branch -d x", "git branch -D x", "git branch -m a b", "git branch -M a b", "git branch nueva", "git branch -c a b", "git branch --delete x",
      "git log --output=f", "git diff --output=f", "git show --output f",
      "rg --pre ./x foo", "tree -o f"]) no(c);
  });
  test("sustituciones, tuberías y shells anidados se evalúan entero", () => {
    for (const c of ["ls $(rm a)", "echo `rm a`", "ls; rm a", "ls && npm install", "cat a | sh", "cat a | bash", "bash -c 'rm a'", "sh -c \"ls; touch x\"", "ls || curl x", "eval ls", "xargs rm", "echo a | xargs rm"]) no(c);
    for (const c of ["bash -c 'ls'", "sh -c \"cat a | head\"", "echo $(ls)"]) ok(c);
  });
  test("envoltorios: lo inocuo se atraviesa y lo que eleva privilegios no", () => {
    for (const c of ["sudo ls", "doas cat a", "exec ls", "start notepad"]) no(c);
    for (const c of ["env FOO=1 ls", "FOO=1 ls", "nohup ls", "time ls", "command ls", "cmd.exe /c dir"]) ok(c);
    for (const c of ["PATH=/tmp ls", "LD_PRELOAD=x.so ls", "NODE_OPTIONS=--require=x node --test"]) no(c);
  });
  test("verbo desconocido, vacío o construido con una variable: bloquea", () => {
    for (const c of ["frobnicar x", "$X a", "${CMD} a", "'ls' -la; zzz"]) no(c);
  });
  test("un comando vacío no escribe nada", () => {
    ok("");
    ok("   ");
  });
  test("lo demasiado largo no se evalúa y bloquea", () => {
    const largo = "ls " + "a".repeat(MAX_TEXTO + 10);
    assert.match(String(motivoSoloLectura(largo)), /demasiado largo/);
    assert.equal(motivoSoloLectura("ls"), null);
    assert.match(String(motivoSoloLectura("rm a")), /\S/);
  });
  test("recibe segmentos y también el texto", () => {
    assert.equal(permitidoParaSoloLectura("ls -la"), true);
    assert.equal(permitidoParaSoloLectura("rm a"), false);
  });
  test("escribeAlgo (la lista negra) se conserva para los demás usos", () => {
    assert.equal(escribeAlgo("echo x > a.js"), true);
    assert.equal(escribeAlgo("ls"), false);
    assert.equal(escribeAlgo("npm install"), false, "la lista negra no conoce npm install: por eso la lista blanca");
  });
});

describe("E1-04: lista blanca de opciones en cada orden de lectura (P4)", () => {
  test("las formas agrupadas, abreviadas y desconocidas que escriben o ejecutan se rechazan", () => {
    for (const c of ["sort -uo out.txt in.txt", "sort --out=x y", "sort --outp x y", "sort --compress-program=sh big", "sort -T /tmp a", "sort --temporary-directory=d a",
      "tree -ofile", "tree -a -o f", "date -us 2020", "date -s 2020", "date --set=2020", "date --se 2020",
      "rg --pre=x foo", "rg --pr x foo", "rg -z foo", "rg --search-zip foo", "find . -fprint0 f", "find . -frobnicar", "find . -newerXY x -delete",
      "ls --opcion-inventada", "cat --frob a", "grep --frob x a", "head -Z a", "jq --frob . a", "sort -bottom a",
      "Get-Content a -Frobnicar", "Select-String -Pattern x -OutFile f"]) no(c);
  });
  test("los casos legítimos con opciones siguen pasando", () => {
    for (const c of ["sort archivo", "sort -u a", "sort -k2,2 -t, a", "sort -rn a", "sort --key=2 --numeric-sort a", "sort -t : -k 3 a", "uniq -c", "uniq -f 2 a",
      "tree -L 2 src", "tree -a -I node_modules", "date +%Y", "date -u", "date -d yesterday", "date --iso-8601=seconds", "date -Iseconds",
      "head -5 a", "head -n20 a", "tail -n +5 a", "tail -20 a", "grep -rn -A 3 -e foo src", "grep -C2 x a", "grep --include='*.js' -rl x .", "rg -n -g '*.js' foo", "rg --type js -i foo",
      "ls -1", "ls -la --color=never", "cat -n a", "wc -lc a", "cut -d: -f1 a", "tr -d x", "diff -u a b", "du -sh .", "stat -c %s a", "jq -r '.a' a.json", "jq --arg n v '.[$n]' a.json",
      "echo --cualquier cosa", "cd -", "find . -maxdepth 2 -name '*.js' -not -path './node_modules/*' -print", "find . -newermt 2024-01-01 -type f",
      "Get-Content a.txt -Tail 5", "Get-ChildItem -Recurse -Filter *.js", "Select-String -Pattern foo -Path a.txt -SimpleMatch", "ls -Recurse", "dir -Force"]) ok(c);
  });
});

describe("normalizarNombreAgente", () => {
  test("recorta, pasa a minúsculas y quita el prefijo de complemento", () => {
    assert.equal(normalizarNombreAgente("revisor"), "revisor");
    assert.equal(normalizarNombreAgente("Revisor"), "revisor");
    assert.equal(normalizarNombreAgente("  REVISOR  "), "revisor");
    assert.equal(normalizarNombreAgente("forge:revisor"), "revisor");
    assert.equal(normalizarNombreAgente("Plugin:Revisor "), "revisor");
    assert.equal(normalizarNombreAgente("a:b:Critico"), "critico");
    assert.equal(normalizarNombreAgente("\tFragua:Seguridad\n"), "seguridad");
  });
  test("entradas raras no lanzan", () => {
    assert.equal(normalizarNombreAgente(undefined), "");
    assert.equal(normalizarNombreAgente(null), "");
    assert.equal(normalizarNombreAgente(""), "");
    assert.equal(normalizarNombreAgente("x:"), "");
    assert.equal(normalizarNombreAgente(42), "42");
  });
  test("las variantes de cada agente de solo lectura caen en la lista", () => {
    for (const a of AGENTES_SOLO_LECTURA) {
      for (const v of [a, a.toUpperCase(), ` ${a} `, `forge:${a}`, `Plugin:${a[0].toUpperCase()}${a.slice(1)} `]) assert.ok(AGENTES_SOLO_LECTURA.includes(normalizarNombreAgente(v)), v);
    }
  });
});

describe("medición con los agentes reales (CA-G04)", () => {
  /** Líneas de los bloques ```bash de agents/<nombre>.md que NO escriben a propósito (las que traen `>>` o `cat >` son de memoria). */
  const bloques = (/** @type {string} */ nombre) => {
    const md = readFileSync(resolve(RAIZ, "agents", `${nombre}.md`), "utf8");
    /** @type {string[]} */ const ordenes = [];
    for (const m of md.matchAll(/```(?:bash|sh|shell)\r?\n([\s\S]*?)```/g)) {
      // une las continuaciones con barra invertida y descarta comentarios, líneas vacías y here-docs de escritura
      const texto = m[1].replace(/\\\r?\n/g, " ");
      /** @type {string|null} */ let finHeredoc = null;
      for (const l of texto.split(/\r?\n/)) {
        const t = l.trim();
        if (finHeredoc !== null) { if (t === finHeredoc) finHeredoc = null; continue; }   // cuerpo de un here-doc: es texto, no órdenes
        const h = /<<-?\s*['"]?(\w+)['"]?/.exec(t);
        if (h) finHeredoc = h[1];
        if (t && !t.startsWith("#")) ordenes.push(t);
      }
    }
    return ordenes;
  };
  test("los siete agentes de solo lectura existen y traen órdenes que medir", () => {
    const existentes = readdirSync(resolve(RAIZ, "agents")).map((f) => f.replace(/\.md$/, ""));
    // E3-06 (plan Fragua 2.0, mantenido por 540 §3.25): los agentes que usa el motor ya no traen órdenes de terminal.
    const SIN_ORDENES = ["arquitecto"];
    for (const a of AGENTES_SOLO_LECTURA) {
      assert.ok(existentes.includes(a), a);
      if (SIN_ORDENES.includes(a)) assert.equal(bloques(a).length, 0, `${a} vuelve a traer órdenes: quítalo de SIN_ORDENES`);
      else assert.ok(bloques(a).length > 0, `${a} sin órdenes`);
    }
  });
  test("las órdenes de lectura de sus instrucciones pasan; los falsos positivos quedan nombrados", () => {
    /** Falsos positivos declarados en el ADR-38: python -c (código arbitrario) y las escrituras de memoria (`cat >> …`). */
    const DECLARADOS = /python3? -[cm] (?!pytest)|^cat >|^cat >>|<< ?EOF|^EOF$|^echo .*>>|^mkdir|^cp |^\[|^if |^fi$|^for |^done$|^do$|^then$|^else$|\bsed\b|\bawk\b|^npx (?!jest)|^(rm|mv|tee) /;
    /** @type {string[]} */ const fallos = [];
    for (const a of AGENTES_SOLO_LECTURA) {
      for (const orden of bloques(a)) {
        if (DECLARADOS.test(orden)) continue;
        if (!permitidoParaSoloLectura(segmentar(orden))) fallos.push(`${a}: ${orden} → ${motivoSoloLectura(orden)}`);
      }
    }
    assert.deepEqual(fallos, [], "órdenes de lectura de los agentes que la lista blanca bloquea sin estar declaradas como falso positivo:\n" + fallos.join("\n"));
  });
});

describe("P4: git log, show y diff solo con opciones de su lista", () => {
  test("una opción que no está, entera, abreviada o delante del subcomando, se rechaza", () => {
    for (const c of ["git log --outp=f", "git diff --out f", "git show --ou=f", "git diff -U --output=f", "git log -n --output=f", "git log --grep --output=f",
      "git diff --ext-d", "git log --textco", "git show --textconv", "git log --show-signature", "git log --stdin", "git log --opcion-inventada", "git diff -Z",
      "git -C . show --outp=f", "git --paginate log", "git -p diff", "git --opcion-inventada log"]) no(c);
  });
  test("las formas de lectura habituales siguen pasando", () => {
    for (const c of ["git log", "git log --oneline -20", "git log -n 5 --stat", "git log -n5 -p -U3 --no-color", "git log --all --graph --decorate --oneline",
      "git log --format=%H --author=ana --since=2.weeks", "git log --pretty=format:%s main..HEAD", "git log -S foo -i -- src/a.js", "git log -L1,5:a.js",
      "git log --follow -M90% --name-status -- a.js", "git log --first-parent --no-merges --reverse --date=short",
      "git diff", "git diff --cached --name-only", "git diff --staged --stat", "git diff -w -b --word-diff HEAD~3 HEAD", "git diff --no-index a b",
      "git diff --diff-filter=AM --name-only -z", "git diff --quiet --exit-code", "git diff --no-ext-diff --no-textconv", "git diff -- --output",
      "git show", "git show --stat HEAD~2", "git show -s --format=%B HEAD", "git show HEAD:a.js",
      "git -C sub --no-pager log -3", "git --git-dir .git --work-tree . diff", "git -P --no-optional-locks show"]) ok(c);
  });
});
