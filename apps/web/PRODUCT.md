# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Primary users are local-first developers working on their own machine or workstation. They run
local model servers and coding agents, and judge the product by how quickly and privately they can
keep a coding loop running without sending work off the machine. Secondary use happens from the
paired desktop and mobile clients, but the web renderer is the shared surface for those workflows.

## Product Purpose

M3 Code is a minimal GUI for coding agents. It makes local models the default path while keeping
cloud providers usable when the user configures them. Success means a fast, quiet, predictable
coding session: agents start, threads stay responsive, and traffic stays within what the user or
their configured tools initiate.

## Positioning

A local-model-first coding-agent GUI with telemetry removed from the code and remote updates
disabled. The fork keeps protocol additions backward-compatible so the official T3 Code mobile
app continues to work against its server.

## Operating Context

Work happens across web, Electron desktop, and mobile clients connected to a server. Users manage
projects, threads, providers, local inference servers, environments, sharing, and extensions from
settings and the command palette. Local model servers include Ollama, LM Studio, llama.cpp, vLLM,
SGLang, and OpenAI-compatible endpoints; remote machines can be connected over SSH or private
networks. Plugins occupy declared slots such as sidebar tabs, right panels, toolbars, and modals.

## Capabilities and Constraints

- Telemetry, analytics, tracing, crash reporting, install/device identifiers, and background data
  collection are removed, not merely toggled off.
- Remote update checks and downloads are disabled across desktop, server, CLI, SSH runtimes, and
  mobile OTA; packaged builds carry no update feed.
- Web, desktop, and mobile must stay consistent; protocol changes are additive so the official
  T3 Code mobile client keeps working.
- Runtime speed, memory use, and stability are product requirements, not optional polish.
- M3 Code naming, icons, and the zero-telemetry promise are retained in all user-facing surfaces.
- Plugin management belongs in Settings; plugin slots and their bridge remain functional.

## Brand Commitments

- Name: M3 Code. It is an unofficial fork of T3 Code; source is MIT, trademarks are not.
- User-facing UI must share one design language with the existing settings pages. New panels must
  not introduce a distinct or jarring visual style.
- The no-telemetry / no-remote-update promise is a public commitment; future work must not reintroduce
  those paths behind flags.

## Evidence on Hand

- `README.md`: product overview, local-first positioning, zero-telemetry notice, build instructions.
- `AGENTS.md`: architecture, multi-surface rules, performance and testing constraints.
- `docs/internals/14_i18n.md`, `docs/internals/10_web-ui.md`, `docs/internals/16_performance-regressions.md`.
- `apps/web/src/components/settings/`: incumbent settings primitives and page vocabulary.
- Local screenshots of the sidebar empty state and the pre-migration plugin manager modal.

## Product Principles

1. Local first: a local model and local agent path must be available and preferred before cloud setup.
2. Privacy by removal: data collection and update paths are deleted from code, not hidden behind switches.
3. One product, three surfaces: web, desktop, and mobile share behavior and protocol-compatible state.
4. Performance is part of correctness: keep startup, wire payloads, and resident memory bounded.
5. Familiar structure over novelty: settings and tool surfaces use the established component vocabulary so controls are immediately trustable.
