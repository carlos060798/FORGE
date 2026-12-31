> **Machine-assisted translation, not reviewed by a person; the Spanish text prevails.**

> **English translation of [QUICK-START.md](QUICK-START.md) (Spanish).** The Spanish version is the source: if the two differ, the Spanish one governs and the difference is a defect (ADR-35, still a proposal). Translated 2026-12-02; compared with the Spanish original on 2026-12-03 and updated on 2026-12-06 and 2026-12-30, each time by a model, not by a person. The documents linked below are in Spanish.

# Fragua (formerly FORGE): quick start

> **Fragua is experimental.** Do not use it in production or on code you cannot afford to lose. What it is, what it does and what it does not, with simulations (in Spanish): [docs/QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md).

> Type: Tutorial
> Last reviewed (Spanish original): 2026-12-30, against the code of 5.0.0-beta.4 (steps, requirements, installation, commands, providers and messages). Neither `npm install -g` nor any call to a model was run

Fragua is a specification-driven development framework in Spanish: a person approves the specification, a different role writes the tests, the verdict comes from the exit code and a spending cap limits the calls to the model. Reference: Claude Code on Windows; the other tools are experimental. "Reference" means where it has been checked the most, not that it works proven end to end with a model. This beta's target tools are Claude Code and Codex CLI; the others (Gemini CLI, Antigravity, Cursor, GitHub Copilot and other coding tools) are experimental or have not been tried in a real session. This guide is for people who already use one of those two in a terminal and can read the output of a test run; people who do not program cannot follow it without help. None of them, Claude Code and Codex CLI included, has been tested end to end with a model in this version; what was checked in each one is in [docs/ANFITRIONES.md](docs/ANFITRIONES.md) and [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md). It has a cycle that accepts a task as good only if its tests pass: on your computer, **with no isolation** (the code the model writes runs with your permissions), if the specification says `pruebas_en: equipo` (what the assistant proposes if you do not choose; to isolate it, choose `pruebas_en: docker`), or in a Docker container with no network if it says `pruebas_en: docker` or does not declare the field. What it does and does not do (in Spanish): [docs/QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md). Version 5.0.0-beta.4 (not yet on npm; npm has 5.0.0-beta.3), a **public experimental beta**: [try it with no key and no cost](docs/PROBAR-EN-5-MINUTOS.md) and [tell us what happened](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md).

## Start here: five steps

This is the guided route, the one `fragua init` installs. It starts with `/forge` (in Codex, `$forge`).

1. **Install** (TERMINAL): the steps in "Install", below, with `fragua init` and `fragua doctor`.
2. **Define** (CHAT): `/forge "your idea in one sentence"`. It walks you through the idea, the specification, the design if there is a screen, the plan and the tasks, and stops to ask for your signature.
3. **Approve** (TERMINAL): `fragua aprobar spec`, you, after reading the summary and the specification. You sign everything together, only once; if anything you approved changes later, you have to approve it again.
4. **Build** (CHAT): say you have signed; the assistant goes on with `/sdd.implementar`.
5. **Check**: `/sdd.estado` in the CHAT. In the TERMINAL, `fragua pedido` (beta.4) says which of the things you asked for have been checked, and `fragua verificar` gives the verdict of the tests (needs Docker).

`/forge` does not remove the need to read a specification and its verdicts, nor does it make the result right the first time: you have to review it.

### Technical route

If you would rather drive each step yourself (`fragua init --ruta tecnico`), you sign twice. In the CHAT: `/sdd.especificar "your idea in one sentence"`; then, in the TERMINAL, `fragua aprobar spec`; and back in the CHAT `/sdd.planificar`, `/sdd.tareas` and `/sdd.implementar`. Approve again after the tasks: the signature covers them.

The modes (with a key, with your subscription, check only, light path) are in the [README table, in Spanish](README.md#modos).

## Requirements

Before the first command: Windows 10 or 11 (the reference; Linux is experimental and macOS is untested), Node ≥ 20, a target tool already installed and signed in with your account (Claude Code or Codex CLI; the examples use Claude Code; for others, [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)), Git, Docker only if you choose to isolate the tests (`pruebas_en: docker` in the specification) or use `fragua verificar` or `fragua comprobar` (the latter runs without Docker with `--sin-aislar`, beta.4) and a model provider for building. With a key, in the environment: `ANTHROPIC_API_KEY` (the only one tested with a real model), or another provider's (`OPENAI_API_KEY`, `GEMINI_API_KEY`; Ollama, local, does not need one), or your Claude Code or Codex subscription, experimental (see "Model provider"). Fragua does not pick a provider for you. Use with a key is paid separately from your subscription to the tool, and Fragua's spending cap is its own estimate, not checked against an invoice.

## Install (from the repository)

> **On Windows, before copying commands:** with the settings Windows ships with, PowerShell may refuse to run `npm` and `fragua` ("running scripts is disabled on this system"). Type `npm.cmd` where it says `npm` and `fragua.cmd` where it says `fragua`, or use **Command Prompt** (search for `cmd` in the Start menu). You do not need to change your computer's security settings.

This runs in a TERMINAL. These steps work whether the package is on npm or not. Publishing is a separate step: if `npm view fragua version` answers with a number and `npm view fragua repository.url` names `carlos060798/FORGE`, you can use `npm install -g fragua@beta` instead of cloning; if it answers `E404`, it is not published. Today npm gives 5.0.0-beta.3, without what is marked here with (beta.4). If `fragua --version` answers `5.0.0-beta.1`, do not use it: it has a [security problem](SECURITY.md#carpetas-ajenas).

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version
cd /path/to/my-project
fragua init        # guided route (7 commands: main path and design) and lean preset
fragua doctor      # diagnosis; ends with "Next step"
```

**What you should see:** `fragua --version` answers with the version and `fragua doctor` ends with a "Siguiente paso" (next step) section; your output will vary. That checks that the command is installed and that the pieces are in place; it does not prove that your tool runs the hooks or that the cycle works with a model. The terminal command is `fragua`. Options of `init` (`--detalle`, `--ruta tecnico`, `--modo`, `--template`, `--integracion`): [docs/getting-started.md](docs/getting-started.md).

## First use

Want to see the whole path first, with no key and no spend? In the folder you cloned: `npm run demostracion` (no real model; the cycle needs Docker). [What it shows](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto).

In the tool's CHAT, `/forge`. In a real TERMINAL, when it asks for your signature: `fragua aprobar spec`. The command-by-command path, the technical route, is in [docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md). With a real model it costs money, and nobody has measured how long it takes.

## Most frequently used terminal commands

```bash
fragua status                   # which step you are on and what comes next
fragua aprobar spec             # human approval of the spec
fragua run                      # task cycle; tests on your computer or in Docker as the spec says (may spend money)
fragua resume                   # resume or decide a pause
fragua verificar                # test verdict without a model
fragua comprobar                # whether your tests prove the change you already have
fragua pedido                   # what you asked for against what was checked (beta.4)
fragua run --copia              # build without touching your folder; then, fragua copia (beta.4)
fragua versiones                # saved points; fragua volver <number> brings them back (beta.4)
fragua logs --last 20           # token usage
fragua ui                       # dashboard on localhost:3001, no authentication
fragua decisions list           # architecture decision record
```

Before you sign and before building you see an estimate of calls and the cap (beta.4); it is not a price. Full list: `fragua ayuda --todo` and [docs/referencia-cli.md](docs/referencia-cli.md).

## Model provider

If you set none, the engine infers it from the credential present in your environment; with none, it stops. To set it for the project:

```bash
fragua config set llm.provider ollama   # anthropic | openai | ollama | gemini | suscripcion-claude | suscripcion-codex
```

The command writes `provider:` inside the `llm:` section of `.sdd/sdd.config.yaml`. If you edit the file by hand, add the line to the section that is already there: with two `llm:` sections, `fragua run` stops. The `FRAGUA_LLM_PROVIDER` variable works too. Only Anthropic has been tested with real calls; OpenAI, Ollama and Gemini, against fake servers, untested with the real model ([docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md)). Turn-based mode (`motor.implementador: turnos`) works with any of the four that declares tool support; if the chosen one does not support tools, `fragua run` stops with exit code 11 instead of switching to another mode or provider.

With `suscripcion-claude` or `suscripcion-codex` (experimental) it builds with your plan instead of a key: it uses up its quota, with a cap of 60 calls and 600,000 tokens per day and project, and asks for your permission with a code in your terminal. Each provider's terms on this use are not clear.

## Removing it

```bash
fragua desinstalar              # in your project: only shows what it would delete, edit and leave
fragua desinstalar --confirmar  # does it
npm uninstall -g fragua         # removes the command from your computer (only if you installed it globally)
```

`fragua desinstalar` deletes from the project only what it recognises as written by this version of Fragua; a file you changed is left and listed. **It does not remove:** the `.sdd/` folder (specifications, decisions and records with your data), the global installation (that is the third line), the Claude Code plugin if you installed it as a plugin (remove it from Claude Code), the local approvals key or the API key in your environment. Details: [section 5 of the team guide](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto); what data stays and how to delete it: [data notice](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra) (both in Spanish).

## If it fails

On the guided route, beta.4 says what happened, why and what to do; with `--detalle` you also get the technical text quoted here.

| Symptom | Cause | Fix |
|---|---|---|
| PowerShell says "running scripts is disabled on this system" | The settings Windows ships with do not allow running `npm` or `fragua` | Type `npm.cmd` and `fragua.cmd`, or use Command Prompt |
| `npm view fragua version` answers `E404` | The package is not published on npm | Install from the repository, as above |
| `fragua run` ends with exit code 12 and "No hay proveedor de modelos configurado ni credencial: no se llamó a ninguno y Fragua no elige por ti." (no model provider configured and no credential, so no model was called) | No provider chosen and no key in your environment | `fragua config set llm.provider anthropic` (or another) and define its key in your environment |
| `fragua run` ends with exit code 4 | The specification asks for Docker and Docker does not answer | Start Docker, or choose `pruebas_en: equipo` (no isolation) and approve the specification again |

More cases (in Spanish): [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## More

Next steps: [The first 15 minutes](docs/PRIMEROS-15-MINUTOS.md) · [Configuration](docs/configuration.md) · [Current status](docs/ESTADO-ACTUAL.md) · [Limits](docs/limitations.md)
