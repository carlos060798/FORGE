> **Machine-assisted translation, not reviewed by a person; the Spanish text prevails.**

> **English translation of [README.md](README.md) (Spanish).** The Spanish version is the source: if the two differ, the Spanish one governs and the difference is a defect (ADR-35, still a proposal). Translated 2026-12-02; compared with the Spanish original on 2026-12-03 by a model, not by a person. The documents linked below are in Spanish unless they say otherwise.

<div align="center">

# Fragua (formerly FORGE)

> **Fragua is experimental.** Do not use it in production or on code you cannot afford to lose. What it is, what it does and what it does not, with simulations (in Spanish): [docs/QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md).

**Specification-Driven Development (SDD), independent of the coding tool, with a cycle where the tests decide, on your computer (no isolation) or, if you choose it, in Docker. One neutral methodology that installs for Claude Code, Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed and Goose. None of them has been tested end to end with a model in this version**

[![Version](https://img.shields.io/badge/version-5.0.0--beta.1-blue)](CHANGELOG.md)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](package.json)

</div>

## Two doors

| If… | Go through |
|---|---|
| you do not program and want a simple web page (light path: tested separately from the beta, and installing it needs help) | [I want to create something](docs/QUIERO-CREAR-ALGO.md) |
| you program and want to try it on your repository or with your team (closed beta, by invitation) | [I want to bring it into my team](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) |

## What it is

Fragua takes an idea written in natural language to tested code, through a specification that **a person approves** before the agents write anything. It orchestrates 14 agents, 38 commands and 30 skills from a single neutral source; a host router generates what each tool understands (skills, commands, agents, guardian, MCP server and instruction file). What has been tested in each one and what has not is in [docs/ANFITRIONES.md](docs/ANFITRIONES.md). All state is kept in `.sdd/` so work can be resumed across sessions.

What sets it apart is a design decision: **the verdict on the code is given by the exit code of the tests, not by the opinion of a model.** If you choose to isolate them, they run in a container with no network.

---

## Status (read this first)

Fragua is **pre-beta**. The 5.0.0 beta is **closed, by invitation and for technical people** (owner's decision of 2026-12-03). The reference source, with figures, dates and commits, is **[docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)**; this table is a summary.

| What | Status |
|---|---|
| Who the beta is for | **Closed, by invitation, for people who program.** The light path, for people who do not, **is tested separately** and is not part of the beta; it has not been tried with people |
| Target tools | The list is **frozen** for this beta: no new tools are added |
| Package on npm | `5.0.0-beta.1`: `npm install -g fragua@beta`. **Not published** yet if `npm view fragua version` does not answer: then install by cloning the repository |
| Platform of this version | **Windows 10 and 11 with Node ≥ 20 is the only supported platform.** Linux: **experimental** (we try not to break it, no promise). macOS: **untested**. Language: Spanish only. Decision proposed, not yet taken: [ADR-43](https://github.com/carlos060798/FORGE/blob/main/.sdd/arquitectura/ADR-43-alcance-de-esta-version-windows-y-espanol.md) |
| Test suite on Windows | The result of the last full run, with its date, is in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md). The bar for publishing the beta (three runs in a row with no failures) is not recorded as met: [docs/LISTA-PREVIA-BETA.md](docs/LISTA-PREVIA-BETA.md) |
| Continuous integration on Linux | Linux is experimental: **not green yet** and there is no promise it will be. The last documented check is in [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md); no status badge is shown while it is not green |
| Isolation with real Docker | Tested on **Windows** (Docker Desktop). **Untested** on Linux and macOS |
| Real models | **None is measured:** there is no success rate, time or spending checked against an invoice. There were isolated runs with Anthropic on small tasks in JavaScript, Python and Go, and two are recorded with Gemini through the OpenAI-compatible route, transcribed by hand and not repeated; they are not a measurement. **Untested** with OpenAI or Ollama |
| GitHub, GitLab and Jira integrations | Tested only against simulated servers |
| Maintenance | One person. No guaranteed deadlines, except acknowledging a security report within 14 calendar days ([GOVERNANCE.md](GOVERNANCE.md), [SUPPORT.md](SUPPORT.md), [SECURITY.md](SECURITY.md)) |

## Who it is for, and who it is not

- **Yes (closed beta, by invitation):** technical people who write or review code and want a process with a specification, tests and traceability.
- **Not (yet):** people who want to create an application without programming ("no-code"). The cycle needs an API key, someone to approve a specification and to read its verdicts. Docker is optional.
- **Outside the beta, for a simple web page without knowing how to program:** there is a shorter path, with no Docker and no key. Your coding assistant writes the page and Fragua checks it without running it: [docs/CAMINO-LIGERO.md](docs/CAMINO-LIGERO.md). It is tested separately, has not been tried with people, someone has to help you install it, and it does not replace a person's review. What to type in each tool: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta).

## How it works

```
idea → discovery → ir → design → spec → [human approval] → plan → tasks → code → done
```

Every stage leaves an artifact in `.sdd/` and can be resumed (`/sdd.implementar continuar`).

**Human approval.** You cannot go from `spec` to `plan` without `fragua aprobar spec`, which requires a real terminal and typing a code; the transition also checks a signed record with the current hash of the spec. That check is applied in `fragua step` (`cli/runner.js`) and the state machine refuses to go from `spec` to `plan` if the caller does not supply the verifier; it has not been verified that any other path (for example, editing `.sdd/estado.json` by hand) is covered by another means. An honest caveat: this proves that someone ran the approval, **not** that they reviewed it, and an agent running as the same system user could forge it. `step --force --motivo` exists to skip it and leaves a signed event. See [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md).

**Verified cycle (the default in 5.0.0)** for code tasks:

1. One agent writes tests that must fail before the code exists.
2. Another implements and cannot touch the tests.
3. The tests run where you choose while writing the specification: on your computer (the normal option, **with no isolation**: the generated code runs with your permissions) or in Docker with no network (`pruebas_en: docker`). The choice counts once you approve the specification, and only what ran in Docker is presented as isolated.
4. The exit code of the tests decides, not a model.
5. Spending cap per session (2 USD by default) and a pause for you to decide when it cannot finish on its own.

Guide: [ciclo-verificado.md](docs/ciclo-verificado.md). What fails and how to recover: [QUE-PASA-SI-FALLA.md](docs/QUE-PASA-SI-FALLA.md).

## What is agnostic and what is not

Three levels, from most to least independent of the tool. **No tool has been tested end to end with a model in this version.** With Codex CLI 0.172.0 and Gemini CLI 0.71.1 installed it was checked, without a model, that they discover the skills, start or connect to the MCP server and register the hooks; Antigravity, Cursor and the others were not tested ([docs/ANFITRIONES.md](docs/ANFITRIONES.md)).

| Level | What it is | Status outside Claude Code |
|---|---|---|
| **Engine** | `fragua run`, `resume`, `verificar`, the MCP server and the HTTP API. The verified cycle and the Docker isolation | Agnostic: it does not depend on any tool. Only Anthropic is tested with real calls; OpenAI and Ollama against fake servers |
| **Methodology** | Commands, agents and skills | One neutral source and one variant per tool: Claude Code receives commands and subagents; Gemini CLI, `.toml` commands, skills and agents; Codex, Antigravity and the others, skills, `rol-*` roles and native agents where their format is confirmed. Without subagents, a role runs in the same conversation |
| **Guardian** | Rules that block destructive commands, secrets and writes by read-only agents | In Claude Code, through hooks. In Codex, Gemini CLI, Antigravity, Copilot, Cursor, Windsurf and opencode, with `--con-hooks`: Codex, Gemini CLI, Antigravity and Windsurf **fail open**; Kiro, Zed and Goose have no guardian. It is a safety net, not a boundary |

Limits and current issues outside Claude Code: [docs/limitations.md](docs/limitations.md). How to use it in another tool: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md).

## Requirements

| Requirement | Why |
|---|---|
| Node ≥ 20 | The hooks and the CLI. Claude Code's guardian is a Node process: **without Node it does not run**, and there is no Bash fallback. With the registration anchored to `$CLAUDE_PROJECT_DIR` that `fragua init` writes, a missing `node` or a moved file **blocks** (exit 2). A project installed earlier keeps the relative registration, which let things through, until `fragua update` or until you change it by hand (`fragua doctor` flags it); the anchored registration depends on the host defining `CLAUDE_PROJECT_DIR` and is not tested in each one. "Fails closed" holds only for an unreadable event, modules that fail to load, old copies of `shared/guardian-reglas.js` and an event without `tool_name`; the remaining limits are in [docs/hooks.md](docs/hooks.md) and [SECURITY.md](SECURITY.md). See [REVERIFICACION-SEGURIDAD](https://github.com/carlos060798/FORGE/blob/main/docs/informes/REVERIFICACION-SEGURIDAD.md). See [docs/runtime.md](docs/runtime.md) |
| Docker (optional) | Only if the specification says `pruebas_en: docker` (or does not declare the field), and for `fragua verificar`. With `pruebas_en: equipo`, which new specifications propose, the tests run on your computer, with no isolation |
| `ANTHROPIC_API_KEY` (or another) in your environment | Keys are never read from the project file |
| A project in JS/TS, Python or Go | Languages covered by the verified cycle |
| A coding tool | `fragua init --integracion <clave[,clave]>`. Claude Code (the compatibility value when nothing is indicated) receives commands, subagents and hooks. The others receive their variant; the guardian with `--con-hooks` and the MCP server with `--con-mcp`. Matrix and verification per tool: [docs/ANFITRIONES.md](docs/ANFITRIONES.md) |

## Installation

From npm (experimental): `npm install -g fragua@beta`. Do not use `npx forge`: it would download a different package called `forge`.

From the repository, or if `npm view fragua version` does not answer:

```bash
git clone https://github.com/carlos060798/FORGE && cd FORGE
npm install && npm install -g .
cd <your-project>
fragua init          # essential profile and lean preset; detects the tool from its folders
# or choose: fragua init --integracion codex,gemini --con-hooks --con-mcp
fragua doctor        # checks Node, Docker, key, hooks and provider
```

`fragua init` with no options installs the **essential** profile (only the main path in the `/` menu, with the skills it uses and a short configuration file) and the **lean** preset (the six essential agents, on the middle level, `medio`). Everything else is optional: `--perfil completo`, `--preset startup|enterprise`.

**Names:** the product is *Fragua*; the terminal command is `fragua`; state lives in `.sdd/`. `FRAGUA_*` variables (the old `FORGE_*` ones are still read). Details in [MIGRACION-5.0.md](docs/MIGRACION-5.0.md).

## First task

Inside Claude Code, in your project, in this order (in another tool the invocation changes: see [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)):

```
/sdd.especificar "an idea in one sentence"   →  fragua aprobar spec  (in a terminal)
/sdd.planificar
/sdd.tareas
/sdd.implementar                              →  tests-and-code cycle (computer or Docker)
/sdd.estado
```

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

Organized by what you need to do. Full index: [docs/0-INDICE.md](docs/0-INDICE.md).

| I need to… | Type | Read |
|---|---|---|
| Get started | Tutorial | [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md), [getting-started.md](docs/getting-started.md), [EJEMPLO-API-REST.md](docs/EJEMPLO-API-REST.md) |
| Solve a specific task | Guide | [configuration.md](docs/configuration.md), [extending-forge.md](docs/extending-forge.md), [guia-anadir-proveedor.md](docs/guia-anadir-proveedor.md), [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md), [MIGRACION-5.0.md](docs/MIGRACION-5.0.md) |
| Look up an exact fact | Reference | [referencia-cli.md](docs/referencia-cli.md), [api-reference.md](docs/api-reference.md), [api-http.md](docs/api-http.md), [servidor-mcp.md](docs/servidor-mcp.md), [GLOSARIO.md](docs/GLOSARIO.md) |
| Understand why it is this way | Explanation | [core-concepts.md](docs/core-concepts.md), [architecture.md](docs/architecture.md), [mapa-de-modulos.md](docs/mapa-de-modulos.md), [ciclo-verificado.md](docs/ciclo-verificado.md), decisions in [.sdd/arquitectura/](https://github.com/carlos060798/FORGE/tree/main/.sdd/arquitectura) |

## Guarantees and limits

- Every published guarantee links to an automated test: [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md).
- Known limits and who they affect: [PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md), [limitations.md](docs/limitations.md).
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
