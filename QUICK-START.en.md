> **Machine-assisted translation, not reviewed by a person; the Spanish text prevails.**

> **English translation of [QUICK-START.md](QUICK-START.md) (Spanish).** The Spanish version is the source: if the two differ, the Spanish one governs and the difference is a defect (ADR-35, still a proposal). Translated 2026-12-02; compared with the Spanish original on 2026-12-03 by a model, not by a person. The documents linked below are in Spanish.

# Fragua (formerly FORGE): quick start

> **Fragua is experimental.** Do not use it in production or on code you cannot afford to lose. What it is, what it does and what it does not, with simulations (in Spanish): [docs/QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md).

> Type: Tutorial
> Last reviewed (Spanish original): 2026-12-02 (coding tools and providers); the rest, 2026-11-10 against commit 55a9dd9

Fragua is a specification-driven development framework for Claude Code, Codex, Gemini CLI, Antigravity, Cursor, GitHub Copilot and other coding tools: one methodology that adapts to each. None has been tested end to end with a model in this version; what was checked in each one is in [docs/ANFITRIONES.md](docs/ANFITRIONES.md) and [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md). It has a cycle that accepts a task as good only if its tests pass: on your computer, **with no isolation** (the normal option), or in a Docker container with no network if you choose it in the specification (`pruebas_en: docker`). What it does and does not do: [docs/introduction.md](docs/introduction.md). Version 5.0.0-beta.1, experimental; on npm under the `beta` tag (if `npm view fragua version` does not answer, it is not published on npm yet).

## Requirements

Node ≥ 20, a coding tool (the examples use Claude Code; for others, [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)), Git, Docker only if you choose to isolate the tests (`pruebas_en: docker` in the specification) or use `fragua verificar` and the model provider's key in the environment: `ANTHROPIC_API_KEY` (the only one tested with a real model), or another provider's (`OPENAI_API_KEY`, `GEMINI_API_KEY`; Ollama, local, does not need one; see "Model provider"). Fragua does not pick a provider for you.

## Install (from the repository)

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version
cd /path/to/my-project
fragua init        # essential profile (6 commands) and lean preset
fragua doctor      # diagnosis; ends with "Next step"
```

The terminal command is `fragua`. Options of `init` (`--perfil completo`, `--preset`, `--template`, `--integracion`): [docs/getting-started.md](docs/getting-started.md).

## First use

Want to see the whole path first, with no key and no spend? In the folder you cloned: `npm run demostracion` (no real model; the cycle needs Docker). [What it shows](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto).

Follow [docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md): `/sdd.especificar`, `fragua aprobar spec` (in a real terminal), `/sdd.planificar`, `/sdd.tareas`, `/sdd.implementar`, `/sdd.estado`.

## Most frequently used terminal commands

```bash
fragua status                   # pipeline stage
fragua aprobar spec             # human approval of the spec
fragua run                      # task cycle; tests on your computer or in Docker as the spec says (may spend money)
fragua resume                   # resume or decide a pause
fragua verificar                # test verdict without a model
fragua logs --last 20           # token usage
fragua ui                       # dashboard on localhost:3001
fragua decisions list           # architecture decision record
```

Full list: `fragua help` and [docs/referencia-cli.md](docs/referencia-cli.md).

## Model provider

If you set none, the engine infers it from the credential present in your environment; with none, it stops. To set it, in `.sdd/sdd.config.yaml`:

```yaml
llm:
  provider: ollama   # anthropic | openai | ollama | stub
```

or the `FORGE_LLM_PROVIDER` variable. Only Anthropic has been tested with real calls; OpenAI, Ollama and Gemini, against fake servers, untested with the real model ([docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md)). Turn-based mode (`motor.implementador: turnos`) works with any of the four that declares tool support; if the chosen one does not support tools, `fragua run` stops with exit code 11 instead of switching to another mode or provider.

## More

[Current status](docs/ESTADO-ACTUAL.md) · [Limits](docs/limitations.md) · [Troubleshooting](docs/TROUBLESHOOTING.md) · [Configuration](docs/configuration.md)
