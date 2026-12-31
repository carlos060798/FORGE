> **Machine-assisted translation, not reviewed by a person; the Spanish text prevails.**

> **English translation of [README.md](README.md) (Spanish).** If the two differ, the Spanish one governs and the difference is a defect. Updated on 2026-12-30 by a model. The program and the linked documents are in Spanish.

<div align="center">

# Fragua (formerly FORGE)

> **Fragua is experimental.** Do not use it in production or on code you cannot afford to lose. It is a **public experimental beta**: [try it with no key and no cost](docs/PROBAR-EN-5-MINUTOS.md) and tell us what happened.

**Fragua is a specification-driven development framework in Spanish: a person approves the specification, a different role writes the tests, the verdict comes from the exit code and a spending cap limits the calls to the model. Reference: Claude Code on Windows; the other tools are experimental.**

[![Version](https://img.shields.io/badge/version-5.0.0--beta.4-blue)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](package.json)

</div>

## Start here

> Fragua is a beta in Spanish for Windows that does not let you call a change done until you approve what you asked for and the tests really pass, with spending capped. You can force a step; it stays on display.

In other words: your coding assistant (Claude Code or Codex) writes, and Fragua checks. Choose your entrance:

- **[I don't program](#i-dont-program).** I want a simple web page, or to understand what is being built for me. Step by step: [I want to create something](docs/QUIERO-CREAR-ALGO.md).
- **[I program](#i-program).** I want to know whether my tests prove a change, or to build with a specification and tests. Step by step: [I want to bring it into my team](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) (no team features yet: it is used person by person).

The full path, for both, has five steps. **TERMINAL** is the command window; **CHAT** is your assistant's.

1. **Install** (TERMINAL): `fragua init` and `fragua doctor` ([Installation](#installation)).
2. **Define** (CHAT): `/forge "tu idea"`. It prepares the specification, the plan and the tasks with you.
3. **Approve** (TERMINAL): `fragua aprobar spec`, you, after reading the summary. You sign everything together, only once; if anything you approved changes later, you have to approve it again.
4. **Build** (CHAT): say you have signed.
5. **Check** (TERMINAL): `fragua pedido` and `fragua verificar` (the latter, with Docker).

**Torn between several frameworks?** [Comparison with Spec Kit, OpenSpec, Superpowers, BMAD and Kiro](docs/QUE-ES-FRAGUA.md#comparación-con-otros-marcos) (Spanish), including where Fragua loses. **How does it work inside?** [The architecture in four diagrams](docs/architecture.md#la-arquitectura-en-cuatro-diagramas) (Spanish).

**Do you have 20 minutes?** [Try Fragua and tell me](docs/PROBAR-EN-5-MINUTOS.md#tareas-de-20-minutos) (Spanish): three tasks for people who do not program and three for people who do. What this version brings: [notes for 5.0.0-beta.4](docs/ACTUALIZAR.md#qué-trae-la-beta4) (Spanish).

> **On Windows, before copying commands:** PowerShell may refuse to run `npm` and `fragua` ("running scripts is disabled on this system"). Type `npm.cmd` and `fragua.cmd`, or use **Command Prompt** (search for `cmd` in the Start menu). You do not need to change your computer's security settings.

## I don't program

**What you can do today.** A **simple web page**: your assistant writes it and Fragua reviews it. This is called the light path and it asks for no signature, no key and no Docker. A **program** with accounts, data or payments needs someone who programs by your side: Fragua helps you agree on what gets built and see what was checked; it does not replace that person.

After [installing](docs/QUIERO-CREAR-ALGO.md), in the folder of your page:

| You want to… | Where | What you type |
|---|---|---|
| Tell your idea | CHAT | `/forge` and what you want, in your own words |
| See it | TERMINAL | `fragua abrir` |
| Know whether it has errors | TERMINAL | `fragua comprobar-sitio` |
| Answer what only a person can look at | TERMINAL | `fragua comprobar-sitio --responder`: asks one by one and requests a single code |
| Save a point and go back to it | TERMINAL | `fragua versiones guardar "Con fotos"` and `fragua volver 1` |
| Get it ready for the internet | TERMINAL | `fragua preparar-publicacion`: leaves a clean folder and tells you the steps; it does not publish |
| Know what comes next | TERMINAL | `fragua` |

**In a program**, before you sign you see a plain-language summary: what will be built and what will not, what it will touch on your computer, how much it can spend and what will be left unchecked. At the end, `fragua pedido` compares what you asked for with what was checked. If something stops, it says what happened, why and what to do.

**What you need:** Windows 10 or 11, [Node.js](https://nodejs.org) 20 or later, and Claude Code or Codex installed with your account. The first time, ask someone who handles the terminal for help: installing is the hardest part.

**What it costs:** Fragua is free. Your assistant may be a paid product, and what you spend talking to it is neither counted nor limited by Fragua. A program also spends your key or your plan quota: [what building costs](#what-building-costs).

**What it does not guarantee:** that the result is right, is safe or looks good on your phone. **It has not been tried with people who do not program.** We do not promise that you can do it without help or that the result is fit for a real business.

## I program

**Start with a change you already have.** No specification, no `fragua init` and no key, in the folder of a JavaScript, TypeScript, Python or Go project:

```bash
fragua comprobar
```

It answers **DEMOSTRADO** (proven) or what is missing. Proven means three things: your tests fail without the change, pass with it and notice an error planted on purpose. If the change deleted or skipped tests, or if they notice fewer than half of the errors, it exits with 1. It uses no model: it spends nothing.

- **You need** git, Docker running and tests with `node --test`, jest, vitest, pytest, unittest or `go test`. The tests run with no network, normally in a single container for the whole exam.
- **No Docker?** `fragua comprobar --sin-aislar` runs the same examination on your computer, **with your permissions and with network access**. You decide it each time, with a code; an agent cannot unless you have approved `pruebas_en: equipo`.
- **Dependencies:** the versions in your npm, pnpm, Yarn, Bun, uv or Poetry lockfile, or a `requirements.txt`. It accepts repositories with several Node packages. [What it does not accept](docs/PROBLEMAS-CONOCIDOS.md#c-13--qué-proyectos-no-cubre-abierto).
- **When your assistant finishes:** `fragua update --comprobar-al-terminar` makes Claude Code or Codex get the change back if it fails or is not proven, three times at most. Off by default and not tried in a real session.

It does not say that the code does what you asked for. How it picks the reference and what each warning means: [`comprobar` reference](docs/referencia-cli.md#comprobar).

**Then, build with a specification.** Your assistant prepares it, you approve it and `fragua run` runs the cycle: one role writes tests that must fail, another implements without being able to touch them, and the exit code decides.

- **Without touching your folder:** `fragua run --copia` works on its own Git branch; `fragua copia` shows what changed, and you bring it in or discard it.
- **If it is cut off:** `fragua resume` picks up where it was. **If a fact is missing:** `fragua resume --nota "<dato>"`.
- **What your tests do not notice:** at the end you see how many errors planted on purpose went unnoticed, and on which line.
- **A result agreed before the change:** with `fragua ejemplos` you sign what must come out for given data, in JavaScript, TypeScript or Python; if the code does not give it, it is not approved.
- **A small bug, with no plan or tasks:** `fragua defecto`. It only closes with a test that fails before the fix and passes after it, and with your signature.
- **What applies today:** `fragua vigente` gathers by area the requirements of what you closed and approved. It does not check that the code still meets them.
- **What you asked for, criterion by criterion:** `fragua pedido`. With `--probar` it uses the application in your Chrome or Edge, with no window.

**What you need:** Windows 10 or 11, Node 20 or later, Git, Claude Code or Codex CLI, and a provider to build with (an API key, a local model or, experimentally, your subscription). Docker, to isolate the tests and for `comprobar` and `verificar`. More: [requirements](docs/INSTALAR.md#requisitos).

**What it does not guarantee:** that the code is correct or safe: only that those tests pass. There is no success rate, time or spending measured with a real model. The guardian, which tries to stop dangerous commands from your assistant, is a safety net and can be bypassed; in Codex and Antigravity the tool lets the action through if the hook fails; Fragua's command turns an error, a delay or an empty answer into a block; if the tool never gets to launch `node`, the action goes through ([details](docs/hooks.md)).

## Modes

| Mode | What it does | What it needs | Status |
|---|---|---|---|
| Light path | `fragua comprobar-sitio` reviews a page without running it | No key, no Docker | Not tried with people |
| Check only | `fragua comprobar` checks whether the tests prove the change; `fragua verificar` only runs them. Works for a project built with [any method](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#6-comprobar-un-proyecto-hecho-con-otro-método) | Docker (`comprobar`, also with `--sin-aislar`); no model | Tested with small cases, not on real projects |
| Build with your API key | The verified cycle | The provider key in your environment | Only isolated runs with a real model |
| Build with your subscription | The cycle uses Claude Code or Codex | Your signed-in session and your permission: `fragua config set llm.provider suscripcion-claude` | Experimental |
| See it without a model | `npm run demostracion` walks the path; `node scripts/demostracion-rojo-verde.mjs` shows the red, the block and the green | Docker and the cloned repository; no key | Fixed answers: it says nothing about a model |

Under the hood the work is split into five functions: define, design, plan, build and verify. You do not need to know what each helper is called. Complete examples: [use cases](docs/CASOS-DE-USO.md).

### What building costs

- **With an API key** you pay per use, **separate from your subscription** to the tool. Fragua's cap: 2 USD per session.
- **With your subscription** you spend your plan quota; it is not measured in money. Cap: 60 calls and 600,000 tokens per project and day, and the last call may go over.
- **Before signing and before building** you see an estimate: expected calls, cap and, with the subscription, whether it fits today. When it reaches the cap it stops and keeps what was done.
- The amount is Fragua's own estimate, not checked against any invoice ([G-11](docs/PROBLEMAS-CONOCIDOS.md#g-11--con-el-ciclo-el-tope-de-gasto-no-cubría-las-tareas-que-no-son-de-código-corregido)). Also set a limit in your provider's account.
- One reference: the only full run on record, a notes application, spent 874,436 tokens ([how it went](docs/TUTORIAL-SISTEMA-DE-NOTAS.md)); with today's cap it would take two days. The light path uses no key.

## What it looks like (real output)

Copied from the terminal, with no model and no key. "…" marks what was cut or what changes from one run to the next; a test (`tests/textos-beta-publica.test.js`) repeats each command and compares. The first example needs Chrome, Edge or Chromium; the second, Docker.

An example page that says "Guardado" (saved) and loses the data when you reopen it:

<!-- salida-real: pedido-no-cumple -->

```text
$ fragua pedido --probar
Probando 1 criterio(s) en …, sin ventana. Puede tardar un par de minutos.
…
Lo que pediste y lo que se comprobó: 0 comprobados, 1 no cumple, 0 para mirarlo tú, 1 sin comprobar.
  ✗ NO CUMPLE  Lo que apunto sigue ahí al volver a abrir la página.
      Al volver a abrir la página, «Comprar pan …» ya no está. La aplicación había mostrado «Guardado», pero no lo había guardado.
…
  · SIN COMPROBAR  Puedo borrar una tarea.
      Ninguna prueba lo comprueba.
```

A one-line change, with its test:

<!-- salida-real: comprobar-demostrado -->

```text
$ fragua comprobar
…
DEMOSTRADO: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito.
Comparado con: HEAD, el último commit (tienes cambios sin confirmar)
Código cambiado: src/total.js
Pruebas que lo demuestran: tests/total.test.js: total
Errores puestos a propósito: detectan 1 de 1
```

A project at the specification stage that tries to go on without your approval:

<!-- salida-real: paso-sin-aprobacion -->

```text
$ fragua step plan
✗ Todavía no se puede pasar a ese paso.
  Por qué: Falta algo de lo anterior. La spec debe aprobarse antes de planificar (se aprueba con fragua aprobar spec).
  Qué hacer: En Claude Code, pide /forge para preparar el plan y las tareas: después lo firmas todo junto, una sola vez.
```

More: the guardian, in [try it with no key and no cost](docs/PROBAR-EN-5-MINUTOS.md#4-pregunta-al-guardián), and the full cycle with fixed answers, in [the same guide](docs/PROBAR-EN-5-MINUTOS.md#si-programas-el-ciclo-completo-sin-modelo).

## Installation

**Which version you install.** This page describes 5.0.0-beta.4 (2026-12-31). `npm view fragua dist-tags` says which one npm gives.

| Way | Version | What changes |
|---|---|---|
| npm: `npm install -g fragua@beta` | The latest beta | What this page describes. If `fragua --version` answers `5.0.0-beta.3`, update: that one lacks `abrir`, `pedido`, `ejemplos`, `defecto`, `vigente`, `versiones`, `copia` and `--sin-aislar` |
| Repository (below) | That of the branch you download | It may be ahead of npm |

See which one you have with `fragua --version`. **If it answers `5.0.0-beta.1`, do not use it:** it has a [security problem](SECURITY.md#carpetas-ajenas); install the one on npm.

This whole section runs in a TERMINAL. Before installing from npm, check that the registry names this repository:

```bash
npm view fragua version
npm view fragua repository.url
```

- If they answer and the address is `github.com/carlos060798/FORGE`: `npm install -g fragua@beta`.
- If they answer `E404` (not published) or the address is another one, install from the repository.

From the repository:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
```

And then, in your project:

```bash
cd <your-project>
fragua init          # asks whether you want a page or a program; for Codex: --integracion codex
fragua doctor        # checks Node, Docker, the provider and what was installed, and says the next step
```

That checks that the pieces are in place, not that your assistant uses them well. There is a [double-click installer for Windows](docs/INSTALAR.md#sin-terminal-doble-clic-windows), unsigned and not tried on a freshly installed computer. The other ways, what it writes and each requirement: [INSTALAR.md](docs/INSTALAR.md). Do not use `npx forge`: it would download another package.

`fragua init` installs the **guided** route, in plain language; `fragua init --ruta tecnico` installs everything.

**The `mvp` and `producto` modes (formerly the `startup` and `enterprise` presets) start with unmet requirements:** they require you to declare a security gate (`puertas.seguridad`, in `.sdd/sdd.config.yaml`) and to test in Docker. To get started, do not raise the mode.

## First task

In the CHAT of your tool, in your project; `fragua aprobar spec` goes in a TERMINAL. The names are Claude Code's; in Codex, `$forge` ([other tools](docs/USO-EN-OTRAS-HERRAMIENTAS.md)). It spends from your key or your plan quota:

```
/forge "an idea in one sentence"   →  fragua aprobar spec  (in a terminal, only once)   →  "I have signed"
```

If you program and would rather drive each step (`fragua init --ruta tecnico`), you sign twice:

```
/sdd.especificar "an idea in one sentence"   →  fragua aprobar spec  (in a terminal)
/sdd.planificar
/sdd.tareas                                   →  fragua aprobar spec  (again: signs the plan and the tasks)
/sdd.implementar                              →  tests-and-code cycle (computer or Docker)
/sdd.estado
```

What to do at each pause: [first steps](docs/PRIMEROS-15-MINUTOS.md) and [what happens if it fails](docs/QUE-PASA-SI-FALLA.md).

## How to remove it

```bash
fragua desinstalar              # in your project: only shows what it would delete, edit and leave
fragua desinstalar --confirmar  # does it
npm uninstall -g fragua         # removes the command from your computer (only if you installed it globally)
```

It deletes only what it recognises as written by Fragua. **It does not remove** the `.sdd/` folder (specifications, decisions and records with your data), the Claude Code plugin, the local approvals key or your API keys. Details: [section 5 of the team guide](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto) and [data notice](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra).

## Status: what is tested and what is not

It is not a stable release. Figures, dates and commits: [ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md), which governs if anything differs.

| What | Status |
|---|---|
| Platform | **Windows 10 and 11 with Node ≥ 20 is the only supported platform**; every measurement was taken on Windows 11. Linux: experimental. macOS: **untested** |
| Tools | Target: Claude Code and Codex CLI. The others are experimental or have not been tried in a real session. **None** has been tested end to end with a model in this version ([what was checked in each one](docs/ANFITRIONES.md)) |
| People | **It has not been tried with people outside the project**, nor with people who do not program |
| Real models | Only isolated runs on small tasks. What is new in beta.4 (summary, estimate, notes, copy, browser steps) has been tested with fixed answers, not with a model |
| Services | GitHub, GitLab and Jira, only against simulated servers. The steps to publish on the internet come from each service's documentation and have not been followed |
| Review | **No independent review.** The verifications are self-assessments by AI assistants, and the specifications of this beta are still not approved |
| Authorship | **Most of the code and the texts was written with AI assistants** (Claude, by Anthropic), under the direction of the owner. Measured on 2026-12-06 on commit `4498c8d0`: 1238 of 1318 commits carry the line `Co-Authored-By: Claude`. There is no record of a person having reviewed the whole line by line |
| Maintenance | One person, with no guaranteed deadlines ([SUPPORT.md](SUPPORT.md)) |

**It is not for** production or for a company that needs guarantees: there are no team features and no threat model. Time to first green: not measured; `node scripts/medir-primer-verde.mjs --cwd <your-project>`, from the cloned repository, computes it from your records.

## How it works

**What it solves.** A coding assistant writes fast, but it marks its own exam. Fragua separates the roles: the assistant proposes, the tests say whether they pass, and the person agrees and decides. Problem by problem, with what stays unsolved: [what it tackles](docs/QUE-ES-FRAGUA.md#qué-problema-ataca) (in Spanish). Inside: [the architecture in four diagrams](docs/architecture.md#la-arquitectura-en-cuatro-diagramas) (in Spanish).

```
idea → discovery → ir → design → spec → [human approval] → plan → tasks → code → done
```

Fragua proposes a path from an idea to code with its tests, through a specification that **a person approves** before anything is written. The limit of that approval: it proves that someone ran the command in a terminal with that computer's local key; it does not prove who reviewed the specification, it cannot be checked on another computer or serve as proof to a third party, and it is not evidence of internal control ([details](docs/ciclo-verificado.md#qué-prueba-tu-aprobación)).

**The verdict is given by the exit code of the tests, not by the opinion of a model.** The tests run where you choose in the specification: on your computer, **with no isolation** (the generated code runs with your permissions; it is what the assistant proposes if you do not choose), or in Docker with no network (`pruebas_en: docker`). Everything is kept in `.sdd/`, inside your project. The engine does not depend on the coding tool: [what changes in each one](docs/ANFITRIONES.md#qué-depende-de-la-herramienta-y-qué-no).

| Piece | Count | Where |
|---|---|---|
| Agents | 18 agents (the `lean` preset enables 6; the cycle uses 3) | [docs/agents.md](docs/agents.md) |
| `/sdd.*` commands | 38 | [commands/](commands/) |
| Skills | 42 | [skills/](skills/), [docs/tools.md](docs/tools.md) |
| Hooks | Guardian, memory, context and conventions (`guardian/`) | [docs/hooks.md](docs/hooks.md), [docs/runtime.md](docs/runtime.md) |
| LLM providers | Anthropic, OpenAI and compatible, Ollama, Gemini, Stub (CI); experimental: `suscripcion-claude` and `suscripcion-codex` | [docs/configuration.md](docs/configuration.md) |

**Optional (off by default):** MCP server (`fragua mcp`, [on a server](docs/DESPLIEGUE.md)), local HTTP API (`fragua api`), dashboard (`fragua ui`), [continuous integration](docs/verificar-en-ci.md) and [integrations with GitHub, GitLab and Jira](docs/integraciones-externas.md).

## Documentation

**Recommended route:** the entrance you chose above and, if you program, [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md). Everything else is reference: [full index](docs/0-INDICE.md). The current documentation is the one in `docs/`: the website in `docs-site/` does not ship in the package; it was brought up to date on 2026-12-31 and, if anything differs, `docs/` prevails.

- **Understand:** [what Fragua is](docs/QUE-ES-FRAGUA.md), [without jargon](docs/PARA-NO-TECNICOS.md), [concepts](docs/core-concepts.md), [architecture](docs/architecture.md), [modules](docs/mapa-de-modulos.md), [verified cycle](docs/ciclo-verificado.md) and [decisions](https://github.com/carlos060798/FORGE/tree/main/.sdd/arquitectura).
- **Look up:** [commands](docs/referencia-cli.md), [configuration](docs/configuration.md), [API](docs/api-reference.md), [HTTP API](docs/api-http.md), [MCP server](docs/servidor-mcp.md) and [glossary](docs/GLOSARIO.md).
- **Solve:** [common problems](docs/TROUBLESHOOTING.md), [getting started](docs/getting-started.md), [extending Fragua](docs/extending-forge.md), [adding a provider](docs/guia-anadir-proveedor.md) and [migrating from FORGE](docs/MIGRACION-5.0.md).
- **Limits:** [guarantees and limits](docs/GARANTIAS-Y-LIMITES.md), [known problems](docs/PROBLEMAS-CONOCIDOS.md), [limitations](docs/limitations.md), [improvement plan](docs/PLAN-DE-MEJORAS.md) and [security without jargon](docs/SEGURIDAD-PARA-NOTECNICOS.md).

## Community and license

**Your opinion is what we lack most:** [beta form](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md); you can answer in English. A security flaw does not go there: [SECURITY.md](SECURITY.md). Also: [contributing](CONTRIBUTING.md), [conduct](CODE_OF_CONDUCT.md), [help](SUPPORT.md), [how decisions are made](GOVERNANCE.md), [where it is going](docs/roadmap.md), [versioning](VERSIONING.md) and [changes](CHANGELOG.md).

MIT ([LICENSE](LICENSE)). What comes from third parties is in [CREDITOS-TERCEROS.md](CREDITOS-TERCEROS.md) and in [NOTICE](NOTICE).

**No affiliation.** Fragua is an independent project: it is not a product of any of the providers and tools it names (Anthropic and Claude Code, OpenAI, Codex, Gemini and Gemini CLI, Antigravity, opencode, Copilot, Cursor, Windsurf, Kiro, Zed, Goose, Ollama and the rest), it is not affiliated with them and it is not endorsed by them. Those names and trademarks belong to their owners and are used here only to say what Fragua can be used with.
