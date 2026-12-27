> **Machine-assisted translation, not reviewed by a person; the Spanish text prevails.**

> **English translation of [README.md](README.md) (Spanish).** The Spanish version is the source: if the two differ, the Spanish one governs and the difference is a defect (ADR-35, still a proposal). Translated 2026-12-02; compared with the Spanish original on 2026-12-03 and updated on 2026-12-06, both times by a model, not by a person. The documents linked below are in Spanish unless they say otherwise.

<div align="center">

# Fragua (formerly FORGE)

> **Fragua is experimental.** Do not use it in production or on code you cannot afford to lose. What it is, what it does and what it does not, with simulations (in Spanish): [docs/QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md). This is a **public experimental beta**: [try it with no key and no cost](docs/PROBAR-EN-5-MINUTOS.md) (in Spanish) and tell us what happened.

**Fragua is a specification-driven development framework in Spanish: a person approves the specification, a different role writes the tests, the verdict comes from the exit code and a spending cap limits the calls to the model. Reference: Claude Code on Windows; the other tools are experimental.**

"Reference" means where it has been checked the most, not that it works proven end to end with a model. This beta has two target tools: Claude Code and Codex CLI. The others (Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed and Goose) are experimental or have not been tried in a real session. None of them, Claude Code and Codex CLI included, has been tested end to end with a model in this version. The tests run on your computer (no isolation) or, if you choose it, in Docker. What was checked in each tool for real, what with a simulation and what comes only from its documentation: [docs/ANFITRIONES.md](docs/ANFITRIONES.md).

[![Version](https://img.shields.io/badge/version-5.0.0--beta.3-blue)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](package.json)

</div>

## Start here

> Fragua is a beta in Spanish, for people who already program with Claude Code or Codex on Windows, that does not let you call a change done until you approve the specification and the tests really pass, with spending capped. You can force a step; it stays on display.

Fragua is meant for people who already use Claude Code or Codex CLI in a terminal, on Windows 10 or 11. The [requirements](#requirements) come before installing. Five steps:

1. **Install** (TERMINAL): `fragua init` and `fragua doctor` ([Installation](#installation)).
2. **Define** (CHAT): `/sdd.especificar "your idea"`. Or guided: `/forge "your idea"`.
3. **Approve** (TERMINAL): `fragua aprobar spec`, you, after reading the specification.
4. **Build** (CHAT): `/sdd.planificar`, `/sdd.tareas` and `/sdd.implementar`. After the tasks, approve again: the signature covers them.
5. **Check**: `/sdd.estado`, or `fragua verificar` (TERMINAL, with Docker).

### Choose your path

| What you need | Start here | What you get | What you do NOT get |
|---|---|---|---|
| To see it work with no key, no cost and no Docker | [Try Fragua](docs/PROBAR-EN-5-MINUTOS.md) | The check of a web page and the guardian answering an example command | What a model would do; how long the walkthrough takes has not been measured |
| You program and want to try it on your repository (no team features yet: it is used person by person) | [I want to bring it into my team](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) | A specification that you approve, tests written before the code and a verdict from the exit code | Isolation if you test on your computer; a result measured with a real model |
| You want a simple web page and someone handles the terminal with you (light path: nobody has tried it with people yet) | [I want to create something](docs/QUIERO-CREAR-ALGO.md) | A report that reviews the page without running it | An application; a promise that you can do it without help |

> **On Windows, before copying commands:** with the settings Windows ships with, PowerShell may refuse to run `npm` and `fragua` ("running scripts is disabled on this system"). Type `npm.cmd` where it says `npm` and `fragua.cmd` where it says `fragua`, or use **Command Prompt** (search for `cmd` in the Start menu). You do not need to change your computer's security settings.

## Check a change you already have

Did your assistant already write the code? You do not need to start with a specification, nor `fragua init`, nor a key. In the folder of a JavaScript, TypeScript, Python or Go project:

```bash
fragua comprobar
```

You need 5.0.0-beta.3 or later (`fragua --version`; [install it](#installation)), git, Docker running and tests with `node --test`, jest, vitest, pytest, unittest or `go test`. With another runner (mocha, Playwright…) the answer will be "no concluyente" (inconclusive). Python needs a `requirements.txt`. Tests run with no network: one that needs the internet will fail.

In twelve lines at most it tells you **DEMOSTRADO** (proven) or what is missing. Proven means three things: your tests fail without the change, pass with it and notice an error planted on purpose. Noticing one is enough; the others are listed. It also warns if the change deleted, skipped or trimmed tests. It compares with your last commit if you have uncommitted changes; if not, with the point where your branch left the main one, or with the previous commit. To choose another: `--desde <branch, tag or commit>`. The table with **SÍ** (yes) or **NO** for each guarantee comes with `--detalle`.

It does not say that the code does what you wanted. Agreeing in writing what you ask for before this check: **not yet**. If you only changed fixed values and your test does not notice a wrong one, it warns you. Two runs of your tests if they also pass without the change; otherwise usually five to eleven, and a few more if several planted errors are no use for measuring. Without git there is nothing to compare with: if the tests pass it ends with 0 and the first line says the change was not checked. It has not been measured on real projects; the cases it was tried on are in [current status](docs/ESTADO-ACTUAL.md) (in Spanish). Details (in Spanish): [`comprobar` reference](docs/referencia-cli.md#comprobar).

## Modes

| Mode | What it does | What it needs | Status |
|---|---|---|---|
| See it without a model | `npm run demostracion` walks the path; `node scripts/demostracion-rojo-verde.mjs` shows the red, the block and the green | Docker; no key | With the test provider: it says nothing about a model |
| Build with your API key | The verified cycle | The provider key in your environment | Only isolated runs with a real model |
| Build with your subscription | The cycle uses Claude Code or Codex | Your signed-in session; uses your plan quota | Experimental |
| Check only | `fragua comprobar` (checks whether the tests prove the change) or `fragua verificar` (only runs them) on a project with tests, built with [any method](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#6-comprobar-un-proyecto-hecho-con-otro-método) | Docker; no model | It does not read another method's specification |
| Light path | `fragua comprobar-sitio` reviews a page without running it | No key, no Docker | Not tried with people |

Under the hood the work is split into five functions: define, design, plan, build and verify. You do not need to know what each helper is called. `fragua status` says where you are ("Paso N de 5", step N of 5) and the next step.

## What it is

Fragua proposes a path from an idea written in natural language to code with its tests, through a specification that **a person approves** before the agents write anything. The limit of that approval: it proves that someone ran the command in a terminal with that computer's local key; it does not prove who reviewed the specification, it cannot be checked on another computer or serve as proof to a third party, and it is not evidence of internal control. It ships 18 agents, 38 commands and 42 skills in a single neutral source; a host router generates what each tool understands (skills, commands, agents, guardian, MCP server and instruction file). What has been tested in each one and what has not is in [docs/ANFITRIONES.md](docs/ANFITRIONES.md). All state is kept in `.sdd/` so work can be resumed across sessions.

The central design decision: **the verdict on the code is given by the exit code of the tests, not by the opinion of a model.** Passing tests only says that those tests pass, not that the code is correct. If you choose to isolate them, they run in a container with no network.

---

## Status (read this first)

> **Security notice.** If you have 5.0.0-beta.1, update: `npm install -g fragua@beta`. Do not use it inside a folder you do not trust, especially on Windows. What beta.2 fixes and which limit remains (in Spanish): [SECURITY.md](SECURITY.md#carpetas-ajenas).

5.0.0-beta.3 is a **public experimental beta** (owner's decision of 2026-12-04): anyone can download it, try it and give an opinion. It is not a stable release. The reference source, with figures, dates and commits, is **[docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)**; this table is a summary.

| What | Status |
|---|---|
| Who the beta is for | Anyone can download it and give an opinion, but it is meant for **people who already use Claude Code or Codex CLI in a terminal**. The verified cycle requires knowing how to program. The light path, for people who do not, is the least exercised part: it has not been tried with people |
| Target tools | **Target: Claude Code and Codex CLI.** The others are experimental or have not been tried in a real session. The list is **frozen** for this beta: no new tools are added |
| Package on npm | `5.0.0-beta.1`, published to npm on 2026-12-07; `5.0.0-beta.2` (security only) is prepared, and this page describes `5.0.0-beta.3`, not published: check as described in [Installation](#installation). Beta.1 was published to npm by hand and carries no provenance that can be checked; a version only carries it if it comes out of the publishing workflow, and you can see it with `npm view fragua@beta dist.attestations`; the commits in the history carry no signature |
| Review | **No independent review.** The verifications in the repository are self-assessments by Claude agents, and the specifications of this beta are still not approved |
| Authorship | **Most of the code and the texts was written with AI assistants** (Claude, by Anthropic), under the direction of the owner, who decides what goes in. Measured on 2026-12-06 on commit `4498c8d0` of the working branch: 1238 of its 1318 commits carry the line `Co-Authored-By: Claude`; that counts commits, not lines. There is no record of a person having reviewed the whole line by line |
| Platform of this version | **Windows 10 and 11 with Node ≥ 20 is the only supported platform.** Every measurement of this version was taken on Windows 11. Linux: **experimental** (we try not to break it, no promise). macOS: **untested**. Language: Spanish only. Decision proposed, not yet taken: [ADR-43](https://github.com/carlos060798/FORGE/blob/main/.sdd/arquitectura/ADR-43-alcance-de-esta-version-windows-y-espanol.md) |
| Test suite on Windows | The result of the last full run, with its date, is in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md). The bar for publishing the beta (three runs in a row with no failures) is not recorded as met: `docs/LISTA-PREVIA-BETA.md` (internal document, not published) |
| Continuous integration on Linux | Linux is experimental: **not checked as green on this beta** and there is no promise it will be. The last documented check is in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md); no status badge is shown |
| Isolation with real Docker | Tested on **Windows** (Docker Desktop). **Untested** on Linux and macOS |
| Cost | You choose. With an **API key** that spending is **separate from your subscription** to the coding tool. With **your subscription** (experimental, Claude Code or Codex) it uses your plan quota, is not measured in money and is capped by calls and tokens; check your provider's terms. Fragua's cap (2 USD per session) is its own estimate, not checked against any invoice, and with the cycle it does not cover the tasks that are not code ([G-11](docs/PROBLEMAS-CONOCIDOS.md#g-11--con-el-ciclo-el-tope-de-gasto-no-cubre-las-tareas-que-no-son-de-código-abierto)): also set a limit in your provider's account. The light path uses no key |
| Real models | **None is measured:** there is no success rate, time or spending checked against an invoice. There were isolated runs with Anthropic on small tasks in JavaScript, Python and Go, and two are recorded with Gemini through the OpenAI-compatible route, transcribed by hand and not repeated; they are not a measurement. **Untested** with OpenAI or Ollama |
| GitHub, GitLab and Jira integrations | Tested only against simulated servers |
| Maintenance | One person. No guaranteed deadlines, except acknowledging a security report within 14 calendar days ([GOVERNANCE.md](GOVERNANCE.md), [SUPPORT.md](SUPPORT.md), [SECURITY.md](SECURITY.md)) |

## Who it is for, and who it is not

Provisional scope, pending the owner's confirmation (T-18 in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)).

- **Target tools:** Claude Code and Codex CLI, on Windows 10 or 11. Claude Code is the reference; with Codex CLI 0.172.0 it was checked, without a model, that it discovers the skills, starts the MCP server and registers the hooks. Neither has been validated end to end with a model: there is a single recorded full run, with Claude Code and manual interventions ([evidence](docs/EVIDENCIA-DE-PRUEBAS.md)). The guardian was seen blocking in headless sessions, not in an interactive one.
- **Everything else is experimental:** Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose and the generic variant get their installation, but they are experimental or have not been tried in a real session. Linux is experimental and macOS is untested.
- **It is for** people who already use one of those two tools in a terminal, can read the output of a test run and accept that this is a beta. The cycle needs a provider (an API key, a local model or, experimentally, your subscription), someone to approve a specification and to read its verdicts. Docker is optional.
- **It is not for** production or for people who want to create an application without programming ("no-code"). **It is not recommended for use in a company either:** there are no team features, no threat model and no data-flow map; only partial descriptions in [docs/architecture.md](docs/architecture.md) and the known limits in [SECURITY.md](SECURITY.md).
- **If you do not program:** you cannot build something with Fragua without help. For a simple web page there is a shorter path, with no Docker and no key, in which your coding assistant writes the page and Fragua checks it without running it: [docs/CAMINO-LIGERO.md](docs/CAMINO-LIGERO.md). It has not been tried with people, someone has to help you install it, and it does not replace a person's review. What to type in each tool: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta).

## Requirements

Before the first command:

| Requirement | Why |
|---|---|
| Windows 10 or 11 | It is the reference platform; the measurements were taken on Windows 11. Linux is experimental and macOS is untested |
| Git | To install from the repository |
| Node ≥ 20 | The hooks and the CLI. Claude Code's guardian is a Node process: **without Node it does not run**, and there is no Bash fallback. With the shell-free registration that `fragua init` writes, anchored to `${CLAUDE_PROJECT_DIR}`, a moved or broken guardian **blocks** (exit 2); blocking when `node` is missing as well requires Claude Code 2.1.295 or later, and before 2.1.139 that registration does not work. A project installed earlier keeps its old command until `fragua update` (`fragua doctor` flags it). Not tested in a real session. "Fails closed" holds only for an unreadable event, modules that fail to load, old copies of `shared/guardian-reglas.js` and an event without `tool_name`; the remaining limits are in [docs/hooks.md](docs/hooks.md) and [SECURITY.md](SECURITY.md). See [docs/runtime.md](docs/runtime.md) |
| Docker (optional) | Only if the specification says `pruebas_en: docker` (or does not declare the field), and for `fragua comprobar` and `fragua verificar`, which always need it. With `pruebas_en: equipo`, which new specifications propose, the tests run on your computer, with no isolation |
| `ANTHROPIC_API_KEY` (or another) in your environment | Only for the cycle with a key; it is paid separately from your subscription to the tool. Keys are never read from the project file |
| A project in JS/TS, Python or Go | Languages covered by the verified cycle |
| A target tool: Claude Code or Codex CLI | Already installed and signed in with your account. `fragua init --integracion <clave[,clave]>`. Claude Code (the compatibility value when nothing is indicated) receives commands, subagents and hooks. The others receive their variant; in Codex, Antigravity and opencode the guardian and the MCP server are registered without being asked (`--sin-hooks` prevents it), and in the rest with `--con-hooks` and `--con-mcp`. Matrix and verification per tool: [docs/ANFITRIONES.md](docs/ANFITRIONES.md) |

## What it looks like (real output)

Copied from the terminal, with no model, no key and no Docker. The program prints in Spanish. "…" marks what was cut or what changes from one run to the next; a test (`tests/textos-beta-publica.test.js`) repeats each command and compares.

Without a person's approval you cannot go from the specification to the plan. This answer is that of a project at the specification stage, with the specification not yet approved (on a fresh install the command says something else: that it cannot jump from `idea` to `plan`):

<!-- salida-real: paso-sin-aprobacion -->

```text
$ fragua step plan
✗ Guard bloqueó la transición: La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec
```

The guardian, when asked about a command that would show a key:

<!-- salida-real: guardian-clave -->

```text
$ echo '{"tool_name":"Bash","tool_input":{"command":"echo $ANTHROPIC_API_KEY"}}' | fragua guardian evaluar
Fragua evitó esta acción (lectura de una variable de entorno sensible (clave, token o contraseña): el agente no necesita ver la clave para usarla).
…
Comando bloqueado: echo $ANTHROPIC_API_KEY
```

The full cycle with the tests on your computer and the **test provider**, which answers from a fixed script: it shows the machinery, not what a model would do. On a fresh install that command alone does not give this output: you need a project with a `package.json` and a test script, already at the code stage; the specification with `pruebas_en: equipo` and its `tareas.json`, approved by you; and the test provider requested from your environment (`FRAGUA_LLM_PROVIDER=stub`) with a script of answers (`FRAGUA_STUB_GUION`). It needs neither Docker nor a key. The project and the script of this example are set up by `tests/fixtures/ciclo-guionizado.mjs`:

<!-- salida-real: ciclo-sin-modelo -->

```text
$ fragua run --tasks tareas.json
…
⚠  Pruebas en tu equipo, sin aislamiento: el código que escribe el modelo se ejecuta con tus permisos. Lo elegiste en la especificación (pruebas_en: equipo). Para aislarlo, pon pruebas_en: docker y vuelve a aprobarla.
❯ Motor: ciclo en tu equipo, sin aislamiento · sesión … · tope $2.00
…
✓ Pipeline completado: 1 tareas en …
⚠ *** SIN MODELO REAL / NO REAL MODEL: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***
```

## Try it and give your opinion

- **No key and no cost** (the document is called "in five minutes", but nobody has measured how long it takes): [docs/PROBAR-EN-5-MINUTOS.md](docs/PROBAR-EN-5-MINUTOS.md) (in Spanish).
- **What is experimental, what is tested and what comes next:** [docs/PLAN-DE-MEJORAS.md](docs/PLAN-DE-MEJORAS.md) (in Spanish).
- **Time to first green:** not measured (there is no measurement on a clean machine with a real model). In your project, from the folder you cloned: `node scripts/medir-primer-verde.mjs --cwd <your-project>` computes it from your local records.
- **Your opinion:** [beta review form](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md). You can answer in English. A security flaw does not go there: [SECURITY.md](SECURITY.md).

## How it works

```
idea → discovery → ir → design → spec → [human approval] → plan → tasks → code → done
```

Every stage leaves an artifact in `.sdd/` and can be resumed (`/sdd.implementar continuar`).

**Human approval.** You cannot go from `spec` to `plan` without `fragua aprobar spec`, which requires a real terminal and typing a code; the transition also checks a record of the current hash of the spec, signed with a key local to your computer (an HMAC code that can only be checked with that same key, not a signature another person can validate). That check is applied in `fragua step` (`cli/runner.js`) and the state machine refuses to go from `spec` to `plan` if the caller does not supply the verifier; it has not been verified that any other path (for example, editing `.sdd/estado.json` by hand) is covered by another means. An honest caveat: this proves that someone ran the approval, **not** that they reviewed it, and an agent running as the same system user could forge it. `step --force --motivo` exists to skip it and leaves an event signed with that same local key. See [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md).

**Verified cycle (the default in 5.0.0)** for code tasks:

1. One agent writes tests that must fail before the code exists.
2. Another implements and cannot touch the tests.
3. The tests run where you choose while writing the specification: on your computer (what the assistant proposes if you do not choose, **with no isolation**: the generated code runs with your permissions) or in Docker with no network (`pruebas_en: docker`, which is also what happens if the specification does not declare the field). The choice counts once you approve the specification, and only what ran in Docker is presented as isolated.
4. The exit code of the tests decides, not a model.
5. Spending cap per session (2 USD by default) and a pause for you to decide when it cannot finish on its own. The cap is Fragua's own estimate, not checked against an invoice, and it does not cover the tasks that are not code: [G-11](docs/PROBLEMAS-CONOCIDOS.md#g-11--con-el-ciclo-el-tope-de-gasto-no-cubre-las-tareas-que-no-son-de-código-abierto).

Guide: [ciclo-verificado.md](docs/ciclo-verificado.md). What fails and how to recover: [QUE-PASA-SI-FALLA.md](docs/QUE-PASA-SI-FALLA.md).

## What is agnostic and what is not

Three levels, from most to least independent of the tool. **No tool has been tested end to end with a model in this version.** With Codex CLI 0.172.0 and Gemini CLI 0.71.1 installed it was checked, without a model, that they discover the skills, start or connect to the MCP server and register the hooks; Antigravity, Cursor and the others were not tested ([docs/ANFITRIONES.md](docs/ANFITRIONES.md)).

| Level | What it is | Status outside Claude Code |
|---|---|---|
| **Engine** | `fragua run`, `resume`, `verificar`, the MCP server and the HTTP API. The verified cycle and the Docker isolation | It does not depend on the coding tool: it is the terminal command. Only Anthropic is tested with real calls, in isolated runs; OpenAI and Ollama against fake servers |
| **Methodology** | Commands, agents and skills | One neutral source and one variant per tool: Claude Code receives commands and subagents; Gemini CLI, `.toml` commands, skills and agents; Codex, Antigravity and the others, skills, `rol-*` roles and native agents where their format is confirmed. Without subagents, a role runs in the same conversation |
| **Guardian** | Rules that try to block destructive commands, reads of secrets and writes by read-only agents | Through hooks. In Claude Code, Codex, Antigravity and opencode `init` registers it without being asked; in Gemini CLI, Copilot, Cursor and Windsurf, with `--con-hooks`. Gemini CLI and Windsurf **fail open**; in Codex and Antigravity the tool lets the action through if the hook fails; Fragua's command turns an error, a delay or an empty answer into a block; if the tool never gets to launch `node`, the action goes through. Kiro, Zed and Goose have no guardian. It is a safety net, not a boundary: it can be bypassed and in Claude Code it was seen blocking in headless sessions, not in an interactive one; in the other tools it has not been seen |

Limits and current issues outside Claude Code: [docs/limitations.md](docs/limitations.md). How to use it in another tool: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md).

## Installation

This whole section runs in a TERMINAL. Publishing to npm is a separate step that may not have happened when you read this. Ask the registry before installing:

```bash
npm view fragua version
npm view fragua repository.url
```

- If both answer and the address is `github.com/carlos060798/FORGE`, it is published: `npm install -g fragua@beta`.
- If they answer with an `E404` error, the package is **not published**: install from the repository.
- If the address is a different one, that package is not this one: install from the repository.

Do not use `npx forge`: it would download a different package called `forge`. In PowerShell, if it says running scripts is disabled, type `npm.cmd` and `fragua.cmd`.

From the repository (works whether it is published or not; it installs the version on the main branch, check it with `fragua --version`):

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd <your-project>
fragua init          # guided route (main path and design); detects the tool from its folders
# or choose: fragua init --integracion codex,gemini --con-hooks --con-mcp
fragua doctor        # checks Node, Docker, key, hooks and provider
```

**What you should see:** `fragua doctor` goes through Node, Docker, the key, the hooks and the provider and ends with a "Siguiente paso" (next step) section; your output will vary. That checks that the pieces are in place; it does not prove that your tool runs the hooks or that the cycle works with a model.

`fragua init` with no options installs the **guided** route (`guiado`): the main path in the `/` menu plus the design step (`/sdd.diseñar`, its skills and roles), a short configuration file and the six essential agents on the middle level (`medio`). `fragua init --ruta tecnico` installs everything. Raising the requirements is separate: `--modo mvp|producto`.

**The `mvp` and `producto` modes (formerly the `startup` and `enterprise` presets) start with unmet requirements:** they require you to declare a security gate (`puertas.seguridad`, in `.sdd/sdd.config.yaml`) and to run the tests in a container (Docker). Until the gate is declared, `fragua run` and `fragua verificar` accept nothing, and `producto` is not fully supported yet. To get started, do not raise the mode.

**Names:** the product is *Fragua*; the terminal command is `fragua`; state lives in `.sdd/`. `FRAGUA_*` variables (the old `FORGE_*` ones are still read). Details in [MIGRACION-5.0.md](docs/MIGRACION-5.0.md).

## How to remove it

```bash
fragua desinstalar              # in your project: only shows what it would delete, edit and leave
fragua desinstalar --confirmar  # does it
npm uninstall -g fragua         # removes the command from your computer (only if you installed it globally)
```

`fragua desinstalar` deletes from the project only what it recognises as written by this version of Fragua; a file you changed is left and listed. **It does not remove:** the `.sdd/` folder (specifications, decisions and records with your data), the global installation (that is the third line), the Claude Code plugin if you installed it as a plugin (remove it from Claude Code), the local approvals key or the API key in your environment. Details: [section 5 of the team guide](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto); what data stays and how to delete it: [data notice](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra) (both in Spanish).

## First task

In the CHAT of your coding tool, in your project, in this order; `fragua aprobar spec` goes in a TERMINAL (the names are Claude Code's; in another tool the invocation changes: see [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)). With a real model this path spends from your key or your plan quota and has not been validated in any tool:

```
/sdd.especificar "an idea in one sentence"   →  fragua aprobar spec  (in a terminal)
/sdd.planificar
/sdd.tareas                                   →  fragua aprobar spec  (again: signs the plan and the tasks)
/sdd.implementar                              →  tests-and-code cycle (computer or Docker)
/sdd.estado
```

It is the same first command that `fragua init` and `fragua doctor` suggest. If you prefer to be walked through it, `/forge "your idea"` guides you step by step.

One-page guide, with what to do at each pause: **[docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md)**.

Want to see the whole path first, with no key and no cost? In the folder you cloned: `npm run demostracion` (no real model; the cycle needs Docker; output in Spanish). [What it shows](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto) (in Spanish).

## What is included

| Piece | Count | Where |
|---|---|---|
| Agents | 18 (the `lean` preset enables 6; the cycle uses 3) | [docs/agents.md](docs/agents.md) |
| `/sdd.*` commands | 38 | [commands/](commands/) |
| Skills | 42 | [skills/](skills/), [docs/tools.md](docs/tools.md) |
| Hooks | Guardian, memory, context and conventions (`guardian/`) | [docs/hooks.md](docs/hooks.md), [docs/runtime.md](docs/runtime.md) |
| LLM providers | Anthropic, OpenAI and compatible, Ollama, Gemini, Stub (CI); experimental: `suscripcion-claude` and `suscripcion-codex` | [docs/configuration.md](docs/configuration.md) |

**Optional (off by default):** MCP server (`fragua mcp`; to put it on a server, [DESPLIEGUE.md](docs/DESPLIEGUE.md)), local HTTP API (`fragua api`), dashboard (`fragua ui`, `localhost:3001`) and **external integrations** with GitHub, GitLab and Jira Cloud (`fragua integraciones`). See [integraciones-externas.md](docs/integraciones-externas.md). All subcommands: [referencia-cli.md](docs/referencia-cli.md).

## Documentation

**Recommended route:** the door you chose above and, if you program, [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md). Everything else is reference: look it up when you need it, organized by what you need to do. Full index, with the route in its first section: [docs/0-INDICE.md](docs/0-INDICE.md). The current documentation is the one in `docs/`: the website in `docs-site/` does not ship in the package, still has pages marked as pending an update and is not announced with this beta.

| I need to… | Type | Read |
|---|---|---|
| Get started | Tutorial | [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md), [getting-started.md](docs/getting-started.md), [EJEMPLO-API-REST.md](docs/EJEMPLO-API-REST.md) |
| Solve a specific task | Guide | [configuration.md](docs/configuration.md), [extending-forge.md](docs/extending-forge.md), [guia-anadir-proveedor.md](docs/guia-anadir-proveedor.md), [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md), [MIGRACION-5.0.md](docs/MIGRACION-5.0.md) |
| Look up an exact fact | Reference | [referencia-cli.md](docs/referencia-cli.md), [api-reference.md](docs/api-reference.md), [api-http.md](docs/api-http.md), [servidor-mcp.md](docs/servidor-mcp.md), [GLOSARIO.md](docs/GLOSARIO.md) |
| Understand why it is this way | Explanation | [core-concepts.md](docs/core-concepts.md), [architecture.md](docs/architecture.md), [mapa-de-modulos.md](docs/mapa-de-modulos.md), [ciclo-verificado.md](docs/ciclo-verificado.md), decisions in [.sdd/arquitectura/](https://github.com/carlos060798/FORGE/tree/main/.sdd/arquitectura) |

## Limits and what has been checked

- What holds against a hostile project, with the automated test behind each row, and what does not: [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md). No independent review and no validation with a real model; it does not say that the code a model writes is correct.
- Known limits and who they affect: [PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md), [limitations.md](docs/limitations.md).
- What Fragua writes with your data (e-mail, name and system user of whoever approves), where the code and the prompts go and how to delete it: [data notice](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra) (in Spanish).
- Security explained without jargon: [SEGURIDAD-PARA-NOTECNICOS.md](docs/SEGURIDAD-PARA-NOTECNICOS.md). To report a vulnerability: [SECURITY.md](SECURITY.md).

## Community

| | |
|---|---|
| Contributing | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Code of conduct | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) |
| Where to ask for help | [SUPPORT.md](SUPPORT.md) |
| How decisions are made | [GOVERNANCE.md](GOVERNANCE.md) |
| Where it is going | [docs/roadmap.md](docs/roadmap.md) |
| Versioning and changes | [VERSIONING.md](VERSIONING.md), [CHANGELOG.md](CHANGELOG.md) |

## License

MIT. See [LICENSE](LICENSE). Third-party ideas, formats, cited sources and their licences are listed in [CREDITOS-TERCEROS.md](CREDITOS-TERCEROS.md) and [NOTICE](NOTICE) (in Spanish).

**No affiliation.** Fragua is an independent project: it is not a product of any of the providers and tools it names (Anthropic and Claude Code, OpenAI, Codex, Gemini and Gemini CLI, Antigravity, opencode, Copilot, Cursor, Windsurf, Kiro, Zed, Goose, Ollama and the rest), it is not affiliated with them and it is not endorsed by them. Those names and trademarks belong to their owners and are used here only to say what Fragua can be used with.
