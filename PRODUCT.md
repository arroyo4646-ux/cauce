# Product

<!-- impeccable:product-schema 1 -->

## Platform

ios

## Stack

Delegated (unattended brief): SwiftUI + Liquid Glass on iOS 26 (Xcode 26 project), a zero-dependency Node.js bridge that reads the local OpenCode V2 SQLite database in read-only mode, and a dependency-free static web preview used as the living design proof. No third-party packages are required to run the bridge or the preview.

## Users

People who run OpenCode every day on a Mac, Linux workstation or home server and want to understand what their coding agent is actually consuming. They check the app in two situations: a quick glance while a task is running (how much has flowed, is anything stuck, what is it costing) and a longer evening review (which models, sessions and tools dominate, how efficient the cache is, when they work best). Secondary audience: developers evaluating whether their OpenCode setup is healthy.

## Product Purpose

Cauce turns raw OpenCode usage into a calm, precise, live picture of consumption. It answers: how many tokens are flowing right now, where they come from and go, what is cached, what each model and project costs, how fast the agent responds, and how usage is trending. Success is a user looking at the first screen for two seconds and knowing whether today is normal, heavy or expensive, then being able to explain why by drilling into the exact session.

## Positioning

An observatory, not a billing table. Cauce reads the OpenCode database locally, keeps prompts and message contents private, and presents every session as a living flow: a real-time streamgraph, a 24-hour tide clock, a cache-efficiency ledger, first-token latency measured per step, and a zoomable session pulse. The mechanism a neighbouring dashboard cannot truthfully copy is the combination of direct read-only OpenCode V2 ingestion, per-step telemetry and an instrument-grade native design built around Liquid Glass.

## Operating Context

- The user runs `opencode` (v2.6.x) on a workstation. Its state lives in `~/.local/share/opencode/opencode.db` (SQLite, WAL).
- A small bridge (`bridge/`) runs on that machine, opens the database read-only and serves a JSON snapshot over the local network on port 8787.
- The iOS app connects to the bridge base URL (with an optional bearer token) or runs fully offline with bundled demo data.
- Primary screens are used one-handed on iPhone in portrait, often at night or in dim rooms; iPad and light environments are supported through adaptive layout and a light palette.
- A static web preview mirrors the app for design review and can also talk to a locally running bridge.

## Capabilities and Constraints

Confirmed in this build:

- Live and demo modes; onboarding, connection test, settings, auto-refresh (5 / 15 / 30 s or manual), cached last snapshot for live offline reading.
- Four tabs: Ahora (today), Sesiones (all sessions plus session detail), Análisis (multi-range insights), Ajustes.
- Metrics: token totals by kind (input, output, reasoning, cache read, cache write); cost; sessions and subagent sessions; prompts; steps; tool calls and tool success; cache hit rate and cache leverage; reasoning share; tokens per step and per prompt; median first-token latency; median step duration; median output speed; busy time; tokens per busy minute; active days and streak; peak hour and weekday; estimated cache savings; deltas against the previous equivalent period.
- Visualizations: El Cauce hourly/daily streamgraph, radial 24-hour tide clock, 7×24 activity heatmap, model portfolio, tool ledger, session pulse timeline, monthly token goal as a liquid tube.
- Session list groups by day with search and filters (model, top-level vs sub-agent); session detail shows per-step telemetry and tool usage.
- Spanish UI copy (es-ES) with English code identifiers; USD costs; IANA timezone sent by the client.
- Privacy: the bridge never returns prompt text, message text, file contents or credentials; the database is opened read-only. Only aggregate/session metadata leaves the bridge.
- Demo data is synthetic and clearly labelled as example data. Real cost figures are shown exactly as OpenCode records them (zero when OpenCode records zero).
- Not included, by scope: writing to OpenCode, editing sessions, push notifications, App Store submission, account system, cloud hosting.

## Brand Commitments

- Name: **Cauce** (Spanish: riverbed, channel; "dar cauce" = give course). Wordmark in heavy rounded sans; monogram: a luminous current forming a "C" with a coral bead.
- Voice: Spanish, calm, exact, quietly evocative. Short sentences. No exclamation marks, no hype, no anthropomorphic assistant voice. Data terms stay literal ("tokens", "caché", "TTFT" only with a plain-language gloss).
- Binding brief from the user: impressive design and animations, Liquid Glass features, iOS, deep OpenCode consumption detail, advanced metrics, built with Impeccable, unattended.

## Evidence on Hand

- Real OpenCode V2.6.4 database inspected during discovery: 21 sessions, 1,831 assistant steps, 2,609 tool calls, model list and usage shape. These informed the data contract and the synthetic demo dataset; no raw private data is shipped.
- OpenCode V2 OpenAPI document (`/openapi.json`) inspected for route shapes and stats conventions.
- Impeccable skill installed under `.opencode/skills/impeccable`; design rules from `reference/ios.md`, `reference/operate.md` and `reference/craft-floor.md` apply.
- No App Store listing, real customers, pricing, benchmarks or testimonials exist; none are claimed.

## Product Principles

1. **Two seconds to truth.** The first screen answers "how much, how healthy, how expensive" before any tap.
2. **Every number can be traced.** Totals lead to models, sessions and individual steps with the same vocabulary and time window.
3. **Water, not chrome.** Motion expresses flow and state: the current moves, the tide clock sweeps, the bead responds to touch. Nothing moves to show off.
4. **Private by construction.** Read-only ingestion, no prompt content on the wire, local network only.
5. **Native first.** System navigation, SF type and symbols, real Liquid Glass, Dynamic Type, Reduce Motion and VoiceOver are part of the design, not a fallback.

## Accessibility & Inclusion

- Dynamic Type through `@ScaledMetric` and text styles; layouts wrap rather than truncate at accessibility sizes where practical.
- Minimum 44×44 pt touch targets, labelled controls, chart accessibility summaries and adjustable alternatives for scrubbing where feasible.
- All data encodings pair colour with a label or position; text contrast targeted at WCAG AA on both dark and light palettes.
- `accessibilityReduceMotion` stops continuous currents, breathing pulses and sweep animations and replaces entrances with fades; `accessibilityReduceTransparency` strengthens panel fills.
