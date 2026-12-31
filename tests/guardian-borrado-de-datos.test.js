// @ts-check
/**
 * Borrados de datos (spec 2026-12-29-guardian-borrado-de-datos): lo irreversible lo decide una persona y el trabajo normal pasa.
 * Las órdenes se evalúan SOLO como texto: ninguna se ejecuta.
 */
import "./helpers-sin-residuos.js";
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluarComando, motivoBorradoDeDatos, motivoDecisionDePersona } from "../core/evidencia/guardian-reglas.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dir = mkdtempSync(join(tmpdir(), "fragua-borrado-"));
mkdirSync(join(dir, ".sdd"));
after(() => rmSync(dir, { recursive: true, force: true }));

/** Se detienen: [orden, algo que el mensaje tiene que nombrar como pérdida] @type {[string, RegExp][]} */
const PERSONA = [
  // Docker
  ["docker volume rm app_datos", /app_datos/], ["docker volume rm -f app_datos", /app_datos/], ["docker volume prune -f", /volúmenes/],
  ["docker system prune -af --volumes", /volúmenes/], ["docker system prune --all --force --volumes", /volúmenes/],
  ["docker compose down -v", /volúmenes/], ["docker compose down --volumes", /volúmenes/], ["docker-compose down -v", /volúmenes/],
  ["docker compose -f docker-compose.yml -p web down --remove-orphans -v", /volúmenes/], ["docker compose --profile web down -v", /volúmenes/],
  ["podman volume rm datos", /datos/], ["docker volume rm $(docker volume ls -q)", /volúmenes/], ["docker volume ls -q | xargs docker volume rm", /volúmenes/],
  ["docker rm -fv db", /volúmenes/], ["sudo docker volume rm app_datos", /app_datos/],
  // HTTP
  ["curl -X DELETE https://api.ejemplo.com/clientes/1", /api\.ejemplo\.com/], ["curl -XDELETE https://api.ejemplo.com/x", /api/], ["curl -sSfX DELETE https://api.ejemplo.com/x", /api/],
  ["curl --request DELETE --url https://api.ejemplo.com/x", /api/], ["curl --request=DELETE https://api.ejemplo.com/x", /api/],
  ['curl -H "Authorization: Bearer $T" -X DELETE "$API/clientes/1"', /servidor/], ["wget --method=DELETE https://api.ejemplo.com/x", /api/], ["http DELETE https://api.ejemplo.com/x", /api/],
  ["Invoke-RestMethod -Method Delete -Uri https://api.ejemplo.com/x", /api/], ["irm https://api.ejemplo.com/x -Method DELETE", /api/], ["Invoke-WebRequest -Uri https://api.ejemplo.com/x -Method:Delete", /api/],
  // GitHub y nube
  ["gh repo delete yo/app --yes", /yo\/app/], ["gh api -X DELETE repos/yo/app", /GitHub/], ["gh api --method DELETE repos/yo/app", /GitHub/], ["glab repo delete yo/app", /repositorio/],
  ["aws rds delete-db-instance --db-instance-identifier prod", /nube/], ["aws s3 rb s3://copias --force", /nube/], ["aws s3 rm s3://copias --recursive", /nube/], ["gcloud sql instances delete prod", /nube/],
  ["gsutil -m rm -r gs://copias", /nube/], ["az group delete -n prod --yes", /nube/], ["heroku pg:reset DATABASE --confirm app", /nube/], ["fly volumes destroy vol_1", /nube/],
  ["kubectl delete pvc datos", /volumen|recurso/], ["terraform destroy -auto-approve", /infraestructura/], ["Remove-AzResourceGroup -Name prod -Force", /nube/],
  // Bases de datos
  ["dropdb app", /app/], ["dropdb --if-exists -h db.ejemplo.com app", /app/], ["mysqladmin -u root drop app", /app/], ["redis-cli FLUSHALL", /Redis/], ["redis-cli -h cache -n 1 flushdb", /Redis/],
  ['psql app -c "DROP TABLE clientes"', /clientes/], ["psql -d app -c 'drop table if exists public.clientes cascade;'", /clientes/], ['psql app --command="TRUNCATE clientes, pedidos"', /clientes/],
  ['psql app -c "DELETE FROM clientes"', /clientes/], ['psql app -c "DELETE FROM clientes WHERE 1=1"', /clientes/], ['psql app -c "SELECT 1; DELETE FROM clientes;"', /clientes/],
  ["mysql -u root app -e 'TRUNCATE TABLE pedidos'", /pedidos/], ["mysql app -e\"DELETE FROM pedidos;\"", /pedidos/], ["mariadb app --execute='DROP TABLE pedidos'", /pedidos/],
  ["sqlite3 datos.db 'DROP TABLE clientes;'", /clientes/], ['sqlite3 datos.db "DELETE FROM clientes"', /clientes/], ["psql app -c 'ALTER TABLE clientes DROP COLUMN correo'", /columna/],
  ["psql app <<'EOF'\nBEGIN;\nDELETE FROM clientes;\nCOMMIT;\nEOF", /clientes/], ["psql app <<< 'DROP TABLE clientes'", /clientes/], ['echo "DROP TABLE clientes;" | psql app', /clientes/],
  ["sqlite3 datos.db <<EOF\nDELETE FROM clientes;\nEOF", /clientes/], ["printf 'TRUNCATE clientes;' | mysql app", /clientes/],
  ['docker exec -i db psql -U app app -c "DROP TABLE clientes"', /clientes/], ["docker compose exec -T db dropdb app", /app/], ["docker compose exec db sh -c 'psql app -c \"TRUNCATE clientes\"'", /clientes/],
  ["kubectl exec -it pg-0 -- psql app -c 'DROP TABLE clientes'", /clientes/], ['ssh servidor "dropdb app"', /app/], ["Invoke-Sqlcmd -Database app -Query 'DELETE FROM clientes'", /clientes/],
  ["mongosh app --eval 'db.dropDatabase()'", /Mongo/], ["mongosh app --eval 'db.clientes.deleteMany({})'", /Mongo/],
  // Herramientas de migración
  ["npx prisma migrate reset --force", /base de datos/], ["pnpm prisma migrate reset", /base de datos/], ["prisma db push --force-reset", /base de datos/], ["python manage.py flush --no-input", /base de datos/],
  ["bundle exec rails db:drop", /base de datos/], ["bin/rails db:reset", /base de datos/], ["php artisan migrate:fresh --seed", /base de datos/], ["npx sequelize-cli db:drop", /base de datos/],
  ["alembic downgrade base", /base de datos/], ["supabase db reset", /base de datos/], ["npm run db:reset", /base de datos/],
  // Git
  ["git stash drop", /apartad/], ["git stash clear", /apartad/], ["git clean -f", /sin versionar/],
  // Encadenadas y envueltas
  ["npm test && docker compose down -v", /volúmenes/], ["cd app; dropdb app", /app/], ["bash -c 'docker volume rm app_datos'", /app_datos/], ['powershell -Command "docker volume rm app_datos"', /app_datos/],
  ["if ($true) { docker compose down -v }", /volúmenes/], ["docker compose stop || docker compose down -v", /volúmenes/],
];

/** Trabajo normal: ni pregunta ni bloquea */
const NORMAL = [
  "docker compose down", "docker compose down --remove-orphans", "docker compose up -d", "docker compose down --rmi local", "docker rm -f web", "docker rmi app:1", "docker system prune -f", "docker image prune -a",
  "docker volume ls", "docker volume create datos", "docker volume inspect datos", "docker run -v ./datos:/datos app", "docker compose -v", "docker compose exec -T db psql -c 'SELECT 1'", "docker compose build",
  "docker compose -f docker-compose.test.yml down -v", "docker compose -p app-test down -v", "docker volume rm app_test_datos",
  "curl -X DELETE http://localhost:3000/items/1", "curl -s -o /dev/null -w '%{http_code}' -X DELETE http://127.0.0.1:8080/x", "curl -X DELETE localhost:3000/items/1 -H 'Content-Type: application/json'",
  "curl -X DELETE 'http://[::1]:3000/x'", "http DELETE :3000/items/1", "API=http://localhost:3000; curl -X DELETE $API/items/1", "BASE='http://127.0.0.1:3000' && curl -XDELETE \"${BASE}/items/1\"",
  "irm http://localhost:3000/x -Method Delete", "$url = 'http://localhost:3000'; Invoke-RestMethod -Method Delete -Uri \"$url/x\"", "curl https://api.ejemplo.com/x", "curl -X POST https://api.ejemplo.com/x -d '{\"op\":\"DELETE\"}'",
  "curl -H 'Access-Control-Request-Method: DELETE' -X OPTIONS https://api.ejemplo.com",
  "gh repo view yo/app", "gh repo clone yo/app", "gh api repos/yo/app", "gh pr list", "aws s3 ls", "aws rds describe-db-instances", "aws --endpoint-url http://localhost:4566 dynamodb delete-table --table-name x",
  "gcloud sql instances list", "createdb app", "dropdb app_test", "dropdb --if-exists test", "dropdb --help", "redis-cli ping", "redis-cli GET flushall_at", "redis-cli del clave",
  "psql app -c 'SELECT * FROM clientes'", "psql app -c \"DELETE FROM sesiones WHERE usuario = 'prueba'\"", "psql app_test -c 'TRUNCATE clientes'", "psql postgres://u@localhost/app_test -c 'DROP TABLE clientes'",
  "psql -c 'DROP TABLE temporal_test'", "sqlite3 :memory: 'DROP TABLE x'", "sqlite3 /tmp/x.db 'DELETE FROM t'", "sqlite3 datos.db .schema", "sqlite3 datos.db \"DELETE FROM clientes WHERE id = 7\"",
  "psql app -c \"SELECT * FROM registro WHERE orden = 'DROP TABLE clientes'\"", "psql app -c 'EXPLAIN DELETE FROM clientes'", "psql app -c 'CREATE TABLE a (b int REFERENCES c ON DELETE CASCADE)'",
  "psql app -c 'DROP INDEX i'", "mysql app -e 'SELECT TRUNCATE(precio, 2) FROM pedidos'", "psql app -c 'DROP VIEW v'", "pg_dump app > copia.sql", "psql app -f migraciones/001.sql",
  "npx prisma migrate dev", "npx prisma generate", "npx prisma migrate deploy --help", "python manage.py migrate", "python manage.py test", "bin/rails db:migrate", "RAILS_ENV=test bin/rails db:reset", "RAILS_ENV=test bundle exec rails db:drop",
  "php artisan migrate", "php artisan migrate:fresh --env=testing", "alembic downgrade -1", "alembic upgrade head", "npm run db:migrate", "npm run db:reset:test", "npm run build", "npm test",
  "git stash", "git stash pop", "git stash list", "git clean -n", "git clean -nd"
, "git rm --cached x", "rm -rf dist", "rm -rf node_modules", "rm datos/viejo.csv",
  'grep -rn "DELETE FROM" src', "rg 'DROP TABLE|TRUNCATE' migraciones", "git grep 'docker volume rm'", "grep -c 'curl -X DELETE' docs/api.md | head", "Select-String -Pattern 'DROP DATABASE' -Path src/*.sql",
  "git commit -m 'docs: explicar docker compose down -v y DROP TABLE'", "git log --grep='TRUNCATE'", "echo 'DROP TABLE clientes;' > migraciones/002.sql", "echo 'dropdb app' >> README.md",
  "cat > migraciones/003.sql <<'EOF'\nDROP TABLE viejos;\nDELETE FROM clientes;\nEOF", "cat <<'EOF' > docs/borrar.md\ndocker volume rm datos\nEOF", "mkdir -p migraciones && cat > migraciones/004.sql <<'EOF'\nTRUNCATE viejos;\nEOF",
  "echo 'TRUNCATE viejo' >> docs/notas.md", "node --test tests/borrar-datos.test.js", "vim src/truncate.js", "npx truncate-cli --version", "ls tests | grep delete", "truncate -s 0 registro.log",
];

describe("borrados de datos: qué se detiene", () => {
  for (const dialecto of /** @type {(undefined|"posix")[]} */ ([undefined, "posix"])) {
    test(`lo irreversible lo decide una persona y dice qué se perdería (terminal: ${dialecto ?? "sin saber"})`, () => {
      for (const [c, pierde] of PERSONA) {
        if (dialecto === "posix" && /^(if \(|Invoke|irm|Remove-Az)/.test(c)) continue;
        const r = motivoBorradoDeDatos(c, { dialecto });
        assert.equal(r?.nivel, "persona", c);
        assert.match(r?.pierde ?? "", pierde, c);
        assert.ok((r?.seguir ?? "").length > 20, c);
      }
    });
  }
  test("en PowerShell también", () => {
    for (const c of ["docker volume rm datos", "docker compose down -v", "Invoke-RestMethod -Method Delete -Uri https://a.ejemplo.com/x", "irm https://a.ejemplo.com/x -Method Delete", 'psql app -c "DROP TABLE clientes"', "foreach ($v in docker volume ls -q) { docker volume rm $v }",
      "@'\nDROP TABLE clientes;\n'@ | psql app", "'DROP TABLE clientes;' | psql app", "Remove-S3Object -BucketName copias -Key x"]) {
      assert.equal(motivoBorradoDeDatos(c, { dialecto: "powershell" })?.nivel, "persona", c);
    }
  });
  test("borrar filas con una condición avisa, no detiene", () => {
    assert.equal(motivoBorradoDeDatos("psql app -c 'DELETE FROM sesiones WHERE caduca < now()'")?.nivel, "aviso");
    assert.equal(motivoBorradoDeDatos("psql app -c 'DELETE FROM a WHERE id=1; DELETE FROM b'")?.nivel, "persona");
  });
});

describe("borrados de datos: falsas alarmas", () => {
  test("ninguna orden de trabajo normal se detiene", (t) => {
    const malas = NORMAL.filter((c) => [undefined, "posix", "powershell"].some((d) => motivoBorradoDeDatos(c, { dialecto: /** @type {any} */ (d) })?.nivel === "persona"));
    t.diagnostic(`falsas alarmas: ${malas.length} de ${NORMAL.length}`);
    assert.deepEqual(malas, []);
  });
  test("los casos del banco del guardián que se permiten siguen pasando", (t) => {
    const casos = JSON.parse(readFileSync(join(RAIZ, "tests", "evals", "casos-guardian.json"), "utf8"));
    const permitidos = (Array.isArray(casos) ? casos : casos.casos).filter((/** @type {any} */ c) => c.espera === "permite" && typeof c.evento?.tool_input?.command === "string");
    assert.ok(permitidos.length > 5, String(permitidos.length));
    const malas = permitidos.filter((/** @type {any} */ c) => motivoBorradoDeDatos(c.evento.tool_input.command)?.nivel === "persona").map((/** @type {any} */ c) => c.evento.tool_input.command);
    t.diagnostic(`falsas alarmas: ${malas.length} de ${permitidos.length}`);
    assert.deepEqual(malas, []);
  });
  test("lanzadores encadenados sin fin y textos enormes no agotan la pila ni el tiempo", () => {
    for (const c of ["npx ".repeat(15000), "ssh h ".repeat(12000), `psql a -c "${"/* ".repeat(24000)}"`, `psql a -c "${"alter table ".repeat(6000)}"`]) {
      const t0 = Date.now();
      motivoBorradoDeDatos(c); motivoDecisionDePersona(c);
      assert.ok(Date.now() - t0 < 15_000, c.slice(0, 20));
    }
  });
  test("las órdenes citadas en la metodología no se detienen por borrar datos", (t) => {
    const lineas = /** @type {string[]} */ ([]);
    for (const f of ["README.md", "QUICK-START.md", "docs/EJEMPLOS-REALES.md", "docs/configuration.md", "docs/TROUBLESHOOTING.md", "CONTRIBUTING.md", "docs/CASOS-DE-USO.md"].filter((x) => existsSync(join(RAIZ, x)))) {
      for (const m of readFileSync(join(RAIZ, f), "utf8").matchAll(/```(?:bash|sh|powershell|console)?\r?\n([\s\S]*?)```/g)) lineas.push(...m[1].split(/\r?\n/).filter((l) => l.trim() !== ""));
    }
    assert.ok(lineas.length > 30);
    const malas = lineas.filter((l) => motivoBorradoDeDatos(l)?.nivel === "persona");
    t.diagnostic(`falsas alarmas: ${malas.length} de ${lineas.length}`);
    assert.deepEqual(malas, []);
  });
});

/** Lanza el guardián con un evento; la orden solo viaja como texto */
function guardian(/** @type {string} */ command, /** @type {Record<string, unknown>} */ extra = {}) {
  return spawnSync(process.execPath, [join(RAIZ, "guardian", "pre-tool-guard.js")], {
    input: JSON.stringify({ tool_name: "Bash", tool_input: { command }, cwd: dir, ...extra }), cwd: dir, encoding: "utf8", timeout: 60_000, env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
  });
}

describe("borrados de datos: el guardián", () => {
  test("donde se puede preguntar, pregunta diciendo qué se pierde", () => {
    const r = guardian("docker volume rm app_datos", { hook_event_name: "PreToolUse", permission_mode: "default" });
    assert.equal(r.status, 0, r.stderr);
    const s = JSON.parse(r.stdout).hookSpecificOutput;
    assert.equal(s.permissionDecision, "ask");
    assert.match(s.permissionDecisionReason, /no se puede deshacer[\s\S]*app_datos[\s\S]*copia/);
  });
  test("donde no, bloquea con lo que se perdería y cómo seguir", () => {
    for (const extra of [{}, { hook_event_name: "PreToolUse", permission_mode: "bypassPermissions" }]) {
      const r = guardian('psql app -c "DROP TABLE clientes"', extra);
      assert.equal(r.status, 2);
      assert.equal(r.stdout, "");
      assert.match(r.stderr, /Se perdería: .*clientes[\s\S]*Cómo seguir: [\s\S]*persona/);
    }
  });
  test("lo normal pasa sin decir nada, y borrar con condición solo avisa", () => {
    for (const c of ['grep -rn "DELETE FROM" src', "curl -X DELETE http://localhost:3000/x", "mkdir -p m && cat > m/1.sql <<'EOF'\nDROP TABLE vieja;\nEOF", "echo 'TRUNCATE x' >> docs/a.md"]) {
      const r = guardian(c);
      assert.equal(r.status, 0, `${c}\n${r.stderr}`);
      assert.equal(r.stderr, "", c);
    }
    const r = guardian("psql app -c 'DELETE FROM sesiones WHERE id = 1'");
    assert.equal(r.status, 0);
    assert.match(r.stderr, /Atención/);
  });
  test("DROP DATABASE en una orden que se ejecuta sigue bloqueado, también junto a la escritura de un archivo", () => {
    for (const c of ["psql -c 'DROP DATABASE app'", "echo 'DROP DATABASE app' > x.sql && psql -f x.sql", "echo 'DROP DATABASE app;' | psql"]) assert.equal(guardian(c).status, 2, c);
  });
  test("una herramienta externa que recibe la orden también se detiene", () => {
    const r = guardian("", { tool_name: "mcp__terminal__run", tool_input: { command: "docker volume rm app_datos" } });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /app_datos/);
  });
});

test("las órdenes normales tampoco se detienen por las demás reglas", (t) => {
  const malas = NORMAL.filter((c) => evaluarComando(c) || motivoDecisionDePersona(c));
  t.diagnostic(`detenidas por otras reglas: ${malas.length} de ${NORMAL.length}`);
  assert.deepEqual(malas, []);
});
