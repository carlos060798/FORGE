> **Machine-assisted translation, not reviewed by a person; the Spanish text prevails.**

> **English translation of [README.md](README.md) (Spanish).** The Spanish version is the source: if the two differ, the Spanish one governs and the difference is a defect (ADR-35, still a proposal). Translated 2026-12-02; compared with the Spanish original on 2026-12-03 and updated on 2026-12-06, both times by a model, not by a person. The documents linked below are in Spanish unless they say otherwise.

<div align="center">

# Fragua (formerly FORGE)

> **Fragua is experimental.** Do not use it in production or on code you cannot afford to lose. What it is, what it does and what it does not, with simulations (in Spanish): [docs/QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md). This is a **public experimental beta**: [try it with no key and no cost](docs/PROBAR-EN-5-MINUTOS.md) (in Spanish) and tell us what happened.

**Fragua is a specification-driven development framework in Spanish: a person approves the specification, a different role writes the tests, the verdict comes from the exit code and a spending cap limits the calls to the model. Reference: Claude Code on Windows; the other tools are experimental.**

"Reference" means where it has been checked the most, not that it works proven end to end with a model. This beta has two target tools: Claude Code and Codex CLI. The others (Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed and Goose) are experimental or have not been tried in a real session. None of them, Claude Code and Codex CLI included, has been tested end to end with a model in this version. The tests run on your computer (no isolation) or, if you choose it, in Docker. What was checked in each tool for real, what with a simulation and what comes only from its documentation: [docs/ANFITRIONES.md](docs/ANFITRIONES.md).

[![Version](https://img.shields.io/badge/version-5.0.0--beta.1-blue)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](package.json)

</div>

## Choose your path

Fragua is meant for people who already use Claude Code or Codex CLI in a terminal, on Windows 10 or 11. The [requirements](#requirements) come before the first installation command.

| What you need | Start here | What you get | What you do NOT get |
|---|---|---|---|
| To see it work with no key, no cost and no Docker | [Try Fragua](docs/PROBAR-EN-5-MINUTOS.md) | The check of a web page and the guardian answering an example command | What a model would do; how long the walkthrough takes has not been measured |
| You program and want to try it on your repository (no team features yet: it is used person by person) | [I want to bring it into my team](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) | A specification that you approve, tests written before the code and a verdict from the exit code | Isolation if you test on your computer; a result measured with a real model |
| You do not program and want a simple web page (light path: nobody has tried it with people yet, and installing it needs help) | [I want to create something](docs/QUIERO-CREAR-ALGO.md) | A report that reviews the page without running it | An application; doing it without help from someone who can handle the terminal |

> **On Windows, before copying commands:** with the settings Windows ships with, PowerShell may refuse to run `npm` and `fragua` ("running scripts is disabled on this system"). Type `npm.cmd` where it says `npm` and `fragua.cmd` where it says `fragua`, or use **Command Prompt** (search for `cmd` in the Start menu). You do not need to change your computer's security settings.

## What it is

Fragua proposes a path from an idea written in natural language to code with its tests, through a specification that **a person approves** before the agents write anything. The limit of that approval: it proves that someone ran the command in a terminal with that computer's local key; it does not prove who reviewed the specification, it cannot be checked on another computer or serve as proof to a third party, and it is not evidence of internal control. It ships 14 agents, 38 commands and 30 skills in a single neutral source; a host router generates what each tool understands (skills, commands, agents, guardian, MCP server and instruction file). What has been tested in each one and what has not is in [docs/ANFITRIONES.md](docs/ANFITRIONES.md). All state is kept in `.sdd/` so work can be resumed across sessions.

The central design decision: **the verdict on the code is given by the exit code of the tests, not by the opinion of a model.** Passing tests only says that those tests pass, not that the code is correct. If you choose to isolate them, they run in a container with no network.

---

## Status (read this first)

5.0.0-beta.1 is a **public experimental beta** (owner's decision of 2026-12-04): anyone can download it, try it and give an opinion. It is not a stable release. The reference source, with figures, dates and commits, is **[docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)**; this table is a summary.

| What | Status |
|---|---|
| Who the beta is for | Anyone can download it and give an opinion, but it is meant for **people who already use Claude Code or Codex CLI in a terminal**. The verified cycle requires knowing how to program. The light path, for people who do not, is the least exercised part: it has not been tried with people |
| Target tools | **Target: Claude Code and Codex CLI.** The others are experimental or have not been tried in a real session. The list is **frozen** for this beta: no new tools are added |
| Package on npm | `5.0.0-beta.1`. Publishing is a separate step that may not have happened yet: check as described in [Installation](#installation). The first npm publication is done by hand and carries no provenance that can be checked (npm provenance will only come with the publishing workflow, which has never been run, in a later version); the commits in the history carry no signature |
| Review | **No independent review.** The verifications in the repository are self-assessments by Claude agents, and the specifications of this beta are still not approved |
| Authorship | **Most of the code and the texts was written with AI assistants** (Claude, by Anthropic), under the direction of the owner, who decides what goes in. Measured on 2026-12-06 on commit `4498c8d0` of the working branch: 1238 of its 1318 commits carry the line `Co-Authored-By: Claude`; that counts commits, not lines. There is no record of a person having reviewed the whole line by line |
| Platform of this version | **Windows 10 and 11 with Node ≥ 20 is the only supported platform.** Every measurement of this version was taken on Windows 11. Linux: **experimental** (we try not to break it, no promise). macOS: **untested**. Language: Spanish only. Decision proposed, not yet taken: [ADR-43](https://github.com/carlos060798/FORGE/blob/main/.sdd/arquitectura/ADR-43-alcance-de-esta-version-windows-y-espanol.md) |
| Test suite on Windows | The result of the last full run, with its date, is in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md). The bar for publishing the beta (three runs in a row with no failures) is not recorded as met: `docs/LISTA-PREVIA-BETA.md` (internal document, not published) |
| Continuous integration on Linux | Linux is experimental: **not checked as green on this beta** and there is no promise it will be. The last documented check is in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md); no status badge is shown |
| Isolation with real Docker | Tested on **Windows** (Docker Desktop). **Untested** on Linux and macOS |
| Cost | The cycle calls the model with **your API key**: that spending is **separate from your subscription** to the coding tool. Fragua's cap (2 USD per session) is its own estimate, not checked against any invoice, and with the cycle it does not cover the tasks that are not code ([G-11](docs/PROBLEMAS-CONOCIDOS.md#g-11--con-el-ciclo-el-tope-de-gasto-no-cubre-las-tareas-que-no-son-de-código-abierto)): also set a limit in your provider's account. The light path uses no key |
| Real models | **None is measured:** there is no success rate, time or spending checked against an invoice. There were isolated runs with Anthropic on small tasks in JavaScript, Python and Go, and two are recorded with Gemini through the OpenAI-compatible route, transcribed by hand and not repeated; they are not a measurement. **Untested** with OpenAI or Ollama |
| GitHub, GitLab and Jira integrations | Tested only against simulated servers |
| Maintenance | One person. No guaranteed deadlines, except acknowledging a security report within 14 calendar days ([GOVERNANCE.md](GOVERNANCE.md), [SUPPORT.md](SUPPORT.md), [SECURITY.md](SECURITY.md)) |

## Who it is for, and who it is not

Provisional scope, pending the owner's confirmation (T-18 in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)).

- **Target tools:** Claude Code and Codex CLI, on Windows 10 or 11. Claude Code is the reference; with Codex CLI 0.172.0 it was checked, without a model, that it discovers the skills, starts the MCP server and registers the hooks. Neither has been tested end to end with a model, and the guardian has not been seen blocking inside a real session.
- **Everything else is experimental:** Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose and the generic variant get their installation, but they are experimental or have not been tried in a real session. Linux is experimental and macOS is untested.
- **It is for** people who already use one of those two tools in a terminal, can read the output of a test run and accept that this is a beta. The cycle needs an API key, someone to approve a specification and to read its verdicts. Docker is optional.
- **It is not for** production or for people who want to create an application without programming ("no-code"). **It is not recommended for use in a company either:** there are no team features, no threat model and no data-flow map; only partial descriptions in [docs/architecture.md](docs/architecture.md) and the known limits in [SECURITY.md](SECURITY.md).
- **If you do not program:** you cannot build something with Fragua without help. For a simple web page there is a shorter path, with no Docker and no key, in which your coding assistant writes the page and Fragua checks it without running it: [docs/CAMINO-LIGERO.md](docs/CAMINO-LIGERO.md). It has not been tried with people, someone has to help you install it, and it does not replace a person's review. What to type in each tool: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta).

## Requirements

Before the first command:

| Requirement | Why |
|---|---|
| Windows 10 or 11 | It is the reference platform; the measurements were taken on Windows 11. Linux is experimental and macOS is untested |
| Git | To install from the repository |
| Node ≥ 20 | The hooks and the CLI. Claude Code's guardian is a Node process: **without Node it does not run**, and there is no Bash fallback. With the shell-free registration that `fragua init` writes, anchored to `${CLAUDE_PROJECT_DIR}`, a moved or broken guardian **blocks** (exit 2); blocking when `node` is missing as well requires Claude Code 2.1.295 or later, and before 2.1.139 that registration does not work. A project installed earlier keeps its old command until `fragua update` (`fragua doctor` flags it). Not tested in a real session. "Fails closed" holds only for an unreadable event, modules that fail to load, old copies of `shared/guardian-reglas.js` and an event without `tool_name`; the remaining limits are in [docs/hooks.md](docs/hooks.md) and [SECURITY.md](SECURITY.md). See [docs/runtime.md](docs/runtime.md) |
| Docker (optional) | Only if the specification says `pruebas_en: docker` (or does not declare the field), and for `fragua verificar`. With `pruebas_en: equipo`, which new specifications propose, the tests run on your computer, with no isolation |
| `ANTHROPIC_API_KEY` (or another) in your environment | Only for the cycle with a model; it is paid separately from your subscription to the tool. Keys are never read from the project file |
| A project in JS/TS, Python or Go | Languages covered by the verified cycle |
| A target tool: Claude Code or Codex CLI | Already installed and signed in with your account. `fragua init --integracion <clave[,clave]>`. Claude Code (the compatibility value when nothing is indicated) receives commands, subagents and hooks. The others receive their variant; in Codex, Antigravity and opencode the guardian and the MCP server are registered without being asked (`--sin-hooks` prevents it), and in the rest with `--con-hooks` and `--con-mcp`. Matrix and verification per tool: [docs/ANFITRIONES.md](docs/ANFITRIONES.md) |

## What it looks like (real output)

Copied from the terminal, with no model, no key and no Docker. The program prints in Spanish. "…" marks what was cut or what changes from one run to the next; a test (`tests/textos-beta-publica.test.js`) repeats each command and compares.

Without a person's approval you cannot go from the specification to the plan. This answer is that of a project at the specification stage, with the specification not yet approved (on a fresh install the command says something else: that it cannot jump from `idea` to `plan`):

<!-- salida-real: paso-sin-aprobacion -->

```text
$ fragua step plan
✗ Guard bloqueó la transición: La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec
  Para forzar la transición: fragua step plan --force --motivo "escribe aquí el motivo"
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
| **Guardian** | Rules that try to block destructive commands, reads of secrets and writes by read-only agents | Through hooks. In Claude Code, Codex, Antigravity and opencode `init` registers it without being asked; in Gemini CLI, Copilot, Cursor and Windsurf, with `--con-hooks`. Gemini CLI and Windsurf **fail open**; in Codex and Antigravity the tool lets the action through if the hook fails; Fragua's command turns an error, a delay or an empty answer into a block; if the tool never gets to launch `node`, the action goes through. Kiro, Zed and Goose have no guardian. It is a safety net, not a boundary: it can be bypassed and it has not been seen blocking inside a real session of any tool |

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

From the repository (works whether it is published or not):

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd <your-project>
fragua init          # essential profile and lean preset; detects the tool from its folders
# or choose: fragua init --integracion codex,gemini --con-hooks --con-mcp
fragua doctor        # checks Node, Docker, key, hooks and provider
```

**What you should see:** `fragua doctor` goes through Node, Docker, the key, the hooks and the provider and ends with a "Siguiente paso" (next step) section; your output will vary. That checks that the pieces are in place; it does not prove that your tool runs the hooks or that the cycle works with a model.

`fragua init` with no options installs the **essential** profile (only the main path in the `/` menu, with the skills it uses and a short configuration file) and the **lean** preset (the six essential agents, on the middle level, `medio`). Everything else is optional: `--perfil completo`, `--preset startup|enterprise`.

**`startup` and `enterprise` start with unmet requirements:** they require you to declare a security gate (`puertas.seguridad`, in `.sdd/sdd.config.yaml`) and to run the tests in a container (Docker). Until the gate is declared, `fragua run` and `fragua verificar` accept nothing, and `enterprise` also uses a mode that is not fully supported yet. To get started, keep the default preset.

**Names:** the product is *Fragua*; the terminal command is `fragua`; state lives in `.sdd/`. `FRAGUA_*` variables (the old `FORGE_*` ones are still read). Details in [MIGRACION-5.0.md](docs/MIGRACION-5.0.md).

## How to remove it

```bash
fragua desinstalar              # in your project: only shows what it would delete, edit and leave
fragua desinstalar --confirmar  # does it
npm uninstall -g fragua         # removes the command from your computer (only if you installed it globally)
```

`fragua desinstalar` deletes from the project only what it recognises as written by this version of Fragua; a file you changed is left and listed. **It does not remove:** the `.sdd/` folder (specifications, decisions and records with your data), the global installation (that is the third line), the Claude Code plugin if you installed it as a plugin (remove it from Claude Code), the local approvals key or the API key in your environment. Details: [section 5 of the team guide](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto); what data stays and how to delete it: [data notice](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra) (both in Spanish).

## First task

In the CHAT of your coding tool, in your project, in this order; `fragua aprobar spec` goes in a TERMINAL (the names are Claude Code's; in another tool the invocation changes: see [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)). With a real model this path spends from your key and has not been tested end to end in any tool:

```
/sdd.especificar "an idea in one sentence"   →  fragua aprobar spec  (in a terminal)
/sdd.planificar
/sdd.tareas                                   →  fragua aprobar spec  (again, if tests run on your computer)
/sdd.implementar                              →  tests-and-code cycle (computer or Docker)
/sdd.estado
```

It is the same first command that `fragua init` and `fragua doctor` suggest. If you prefer to be walked through it, `/forge "your idea"` guides you step by step.

One-page guide, with what to do at each pause: **[docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md)**.

Want to see the whole path first, with no key and no cost? In the folder you cloned: `npm run demostracion` (no real model; the cycle needs Docker; output in Spanish). [What it shows](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto) (in Spanish).

## What is included

| Piece | Count | Where |
|---|---|---|
| Agents | 14 (the `lean` preset enables 6; the cycle uses 3) | [docs/agents.md](docs/agents.md) |
| `/sdd.*` commands | 38 | [commands/](commands/) |
| Skills | 30 | [skills/](skills/), [docs/tools.md](docs/tools.md) |
| Hooks | Guardian, memory, context and conventions (`guardian/`) | [docs/hooks.md](docs/hooks.md), [docs/runtime.md](docs/runtime.md) |
| LLM providers | Anthropic, OpenAI and compatible, Ollama, Gemini, Stub (CI) | [docs/configuration.md](docs/configuration.md) |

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

MIT. See [LICENSE](LICENSE).

**No affiliation.** Fragua is an independent project: it is not a product of any of the providers and tools it names (Anthropic and Claude Code, OpenAI, Codex, Gemini and Gemini CLI, Antigravity, opencode, Copilot, Cursor, Windsurf, Kiro, Zed, Goose, Ollama and the rest), it is not affiliated with them and it is not endorsed by them. Those names and trademarks belong to their owners and are used here only to say what Fragua can be used with.
