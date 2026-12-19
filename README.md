# OpenCode Game Studios

> **Fork notice:** This project is a fork of
> [Claude Code Game Studios](https://github.com/Donchitos/Claude-Code-Game-Studios),
> adapted for OpenCode.

Describe a game. OpenCode asks a few questions, writes a one-page brief, and
builds a playable browser game from it. Then you change it, grow it and finish
it, one step at a time.

A template for indie game development on [OpenCode V2](https://opencode.ai/docs/):
49 specialized subagents, 78 skills (75 workflows plus three old names),
78 slash commands, 49 agent definitions, a native TypeScript hook plugin, 14
coding-standard rules, 62 document templates, and `studio-tests/` QA for the
framework itself.

---

## Make me a game

Open OpenCode in a copy of this repository at its root and say what you want:

```
/prototype a fishing game where the rare fish only bite at dusk
```

1. **A few questions.** One round, picked from the genre: the choices that
   shape the game, how it should feel, how it looks, how hard it is, the goal.
   Each has a usual answer, so "you pick" works. A vague idea ("a racing game")
   gets two or three one-line pitches to choose from first.
2. **A one-page brief.** `design/game-brief.md`: your words kept as you typed
   them, the look, the first minute, the challenge, the features and what is
   left for later. You read it and say Build it, or change something first.
3. **A first build.** A browser game in `prototypes/<name>/` that opens with a
   double-click: every figure drawn, no emoji art, no copy of another game, and
   not trivially easy. Your session builds it on its selected model and variant
   (`/prototype` has no separate effort selector in OpenCode; switch the
   model or variant before Build it for a stronger build).
4. **Checked before you get it.** A few scripted key presses in a headless
   browser show it opens with no errors and responds; text that is too small,
   overlapping or off screen and screens that freeze are fixed in one round; and
   every line of the brief is marked built, missing or broken from the
   screenshots and the code, or not assessed when it could not be checked. Your
   play is the real test: the handover card says what passed, what is still broken
   and what was guessed, and ends "Not yet played by a person".

Then it is yours to play. After that:

- **Change it by asking.** Each change is checked against what you said to
  keep and to avoid, and each one you accept is a checkpoint you can go back
  to. Ask to tune it and it gains a tweak panel with a slider for every value.
- **Share it.** A clean copy without the panel and the working files, ready
  for itch.io or a link.
- **Grow it.** When you like it, it becomes a real web project (Vite and
  TypeScript, its values in data files, tests and a build), and you add to it
  one feature a sitting: say the next feature, and it is built, checked and
  committed. After every feature the same seeded run is played again and any
  change is shown to you.
- **Finish it.** `/cut` proposes what to cut and a polish list, and a date
  when the game is to sell.

Already have a browser game? `/prototype --from <path>` brings a copy in as it
is, so it can be changed and grown the same way.

## What it has been shown to do

- **The first build.** In a blind comparison on three game ideas, the brief
  made from its questions was picked over a hand-written brief all three
  times. All six games built from the two kinds of brief were ones the tester
  said they would build on, so on the games themselves the two kinds of brief
  tied.
- **Growing.** One game was grown from its first build through six stories
  into a game the tester would keep building. That is one game, not yet a
  pattern.
- **Not yet shown:** the engine route (Godot, Unity, Unreal) and deepening one
  system with a design document. Both are built and pass the framework's own
  checks, but neither has had a test like the two above.

The games themselves are deliberately **not** shipped here: this is a template
you clone to start your own project.

---

## Table of Contents

- [Getting Started](#getting-started)
- [Engines](#engines)
- [Configuration](#configuration)
- [Project Structure](#project-structure)
- [Plugin Hooks, Permissions and Rules](#plugin-hooks-permissions-and-rules)
- [Studio Mode](#studio-mode)
- [Design Philosophy](#design-philosophy)
- [Customization and Testing](#customization-and-testing)
- [Platform Support](#platform-support)
- [License](#license)

---

## Getting Started

### Prerequisites

- [Git](https://git-scm.com/)
- [OpenCode V2](https://opencode.ai/docs/) — install via the current OpenCode docs.
- [Python 3](https://www.python.org/) — reads `project.yaml` for helper scripts; without it every setting silently falls back to its default
- **Bash** — runs `.opencode/scripts/*.sh` helpers; built into macOS and Linux, and on Windows it comes with [Git for Windows](https://git-scm.com/downloads/win). The studio plugin adds Git's `bin` folder to `PATH`; set `OPENCODE_GIT_BASH_PATH` if Git is installed elsewhere. Without Bash the plugin checks fail open
- **Chrome, Edge or Chromium** — `/prototype` plays and screenshots each game; without one those checks say they were not assessed
- **Recommended**: [Node.js](https://nodejs.org/) 24+ (to grow a game into a web project, for three.js, the web engine's build/tests, and the plugin's unit tests) and [jq](https://jqlang.github.io/jq/) (optional helper speedups)

### Setup

1. **Clone or use as template**:
   ```bash
   git clone <this-template-url> my-game
   cd my-game
   ```

2. **Open OpenCode at the repository root** (the folder holding `AGENTS.md`,
   `opencode.jsonc` and `project.yaml`):
   ```bash
   opencode
   ```
   Starting in a subfolder such as `src/` skips root-relative skill paths and
   may skip project config. The root `AGENTS.md` tells the agent to warn and
   switch to the root.

3. **Type `/prototype` and your idea**, or **run `/start`**, which asks where
   you are (make me a game, an idea or none yet, clear design, existing work)
   and guides you to the right workflow.

   Other ways in:
   - `/next-step` — names the one next step wherever you are
   - `/brainstorm` — explore game ideas from scratch
   - `/setup-engine godot 4.7` — configure an engine if you already know you want one
   - `/project-stage-detect` — analyze an existing project

### How OpenCode loads this template

- `AGENTS.md` is the root instruction file (OpenCode's persistent project guidance).
  Nested `AGENTS.md` files under `design/`, `docs/`, `src/` and `studio-tests/`
  load when the agent explores those folders.
- `opencode.jsonc` adds the extra instruction files, tool permissions/policies
  and experimental todo support. Unlike the old template there are no `@path`
  imports in `AGENTS.md`; OpenCode loads files listed in the `instructions` array.
- `.opencode/agents/`, `.opencode/skills/`, `.opencode/commands/` and
  `.opencode/plugins/studios/` are discovered automatically.

## Engines

| Engine | `engine.name` | Code root | Notes |
|--------|---------------|-----------|-------|
| **Web** | `Web` | `src/` | The default for a new project. A one-shot needs no engine at all; a grown game is a web project. `/setup-engine web` offers a starter: nothing extra, three.js, Phaser or PixiJS |
| **Godot 4** | `Godot` | `src/` | GDScript, C# or GDExtension |
| **Unity** | `Unity` | `Assets/` | Unity compiles only `Assets/` and `Packages/` |
| **Unreal Engine 5** | `Unreal` | `Source/<Module>/` | C++ and Blueprints |

`/setup-engine` pins the engine version and writes its reference docs
(`docs/engine-reference/<engine>/`). With no engine set, `/prototype` builds
in the browser first; you pick an engine after you have played the game. Each
engine's folders and default commands come from one table,
`.opencode/engines/engines.tsv`. If your code or tests live somewhere else, set
`engine.code_root` or `engine.test_root` in `project.yaml`.

## Configuration

`project.yaml` at the repo root is the single source of truth for how the
studio behaves on your project — engine, naming conventions, and a `modes`
block that controls how much process every skill enforces. `/start` writes it
for you; you rarely need to hand-edit it.

The one question that matters most is **`modes.rigor`** — `minimal`, `standard`,
or `full`. It's a single front door over six separate knobs (`workflow`,
`docs.density`, `qa.level`, `story_granularity`, `review_mode`, and `team.size`),
so `/start` asks it once instead of six times:

- **`minimal`** (default) — the light path. No GDDs required, terse docs, minimal QA evidence, solo review. `/prototype` (questions, a brief, a first build) → play and change it → grow it on PROCEED → one feature a sitting: name it, and it is built, checked and committed.
- **`standard`** — 5 required GDD sections, balanced doc depth, standard QA evidence, lean review.
- **`full`** — all 8 GDD sections, thorough docs, full QA evidence on every story type, full director review.

`modes.automation` controls how often the AI pauses to ask before it acts.
`project.goal` (a jam game, a hobby, a game to sell, and so on) is what you
want from the game; `/start` guesses it, and `/cut` reads it.

View or change any setting with `/project-settings`:

```
/project-settings                                   # view effective config
/project-settings modes.review_mode                 # view one setting
/project-settings modes.rigor=full                  # write to project.yaml (team-wide)
/project-settings --local modes.review_mode=solo    # write to project.local.yaml (just you)
```

Full schema and per-setting behavior: `.opencode/docs/effects-map.md`.

### opencode.jsonc

`opencode.jsonc` holds the OpenCode-native configuration:

- `instructions` — extra instruction files loaded every session:
  `.opencode/docs/directory-structure.md`, `coordination-rules.md`,
  `coding-standards.md`, and `.opencode/rules/*.md`.
- `permissions` — `external_directory: * -> ask` so reading/editing outside the
  project asks first.
- `policies` — hard denies (`tool.use`) for dangerous shell commands
  (`rm -rf`, force push, hard reset, force clean, `sudo`, `chmod 777`, recursive
  PowerShell delete), `.env` reads/edits and `.uasset`/`.umap` edits. Policies
  are evaluated after agent rules and saved approvals, so a subagent's allowlist
  cannot shadow them.
- `experimental.todo: true` — enables the `todowrite` tool.

Agents and commands are file-based under `.opencode/` and need no JSON entries.
Personal overrides go in `project.local.yaml` (gitignored) or your global
`~/.config/opencode/` config; see `.opencode/docs/settings-local-template.md`
and `.opencode/docs/opencode-local-template.md`.

## Project Structure

```
AGENTS.md                           # Master instructions
opencode.jsonc                      # OpenCode config: instructions, permissions, policies
project.yaml                        # Project settings: engine, modes, goal
.opencode/
  agents/                           # 49 agent definitions (OpenCode frontmatter + system prompt)
  skills/                           # 78 skills (SKILL.md + references/)
  commands/                         # 78 slash commands (thin dispatchers to skills)
  plugins/studios/                  # Native TypeScript plugin: hooks, orientation, lifecycle
    validators/                     # commit, push, read/write/registry guards, assets, lifecycle
    tests/                          # node --test unit tests for validators
  scripts/                          # Helper scripts (.sh); each .sh has --help
  rules/                            # 14 coding standards (loaded via instructions)
  genres/                           # Genre sheets and look guidance /prototype uses
  engines/                          # Engine table (engines.tsv) and web starter
  docs/
    workflow-catalog.yaml           # 7-phase pipeline definition (read by /next-step)
    templates/                      # 62 document templates (+ per-section guidance)
prototypes/                         # One-shots, one folder each (isolated from src/)
references/                         # Optional: images and sounds you like, for /prototype
src/                                # Game source code (Godot, Web). Unity uses Assets/,
                                    #   Unreal builds from Source/<Module>/
assets/                             # Art, audio, VFX, shaders, data files
design/                             # The game brief, GDDs, narrative docs, level designs
docs/                               # Technical documentation, ADRs, engine references
tests/                              # Test suites (unit, integration, performance, playtest)
tools/                              # Build and pipeline tools
production/                         # Sprint plans, milestones, release tracking
studio-tests/                       # QA for the skills and agents themselves
```

## Plugin Hooks, Permissions and Rules

### Studio plugin

`.opencode/plugins/studios/` is a native OpenCode TypeScript server plugin
(`id: opencode-game-studios`) loaded automatically. It replaces the old bash
event hooks and the old settings-file hook wiring:

| Hook area | OpenCode mechanism | Does |
|-----------|--------------------|------|
| Commit validator | `tool.execute.before` (`shell`) | Blocks staged invalid JSON data files; warns on unowned TODO/FIXME, hardcoded gameplay values, missing GDD sections |
| Push & release check | `tool.execute.before` (`shell`) | Warns on pushes to `main`/`master`/`release/*` and on tag/merge/release/deploy actions |
| Read guard | `tool.execute.before` (`read`) | Refuses whole-file reads of >40 KB design docs and replies with headings; ranged reads pass |
| Write & registry guard | `tool.execute.before` (`edit`/`write`/`patch`) | Warns before writes that break protected-file, config, prototype, freeze, subagent or registry rules |
| Asset & skill-change checks | `tool.execute.after` (`edit`/`write`/`patch`) | Blocks invalid JSON data files; warns on Godot asset naming; suggests `/skill-test` after skill edits |
| Session orientation | `session.hook("context")` + `instructions.entry` | Injects branch/commits, review mode, active checkpoint preview and gap hints; persisted for the session |
| Compaction | `session.compaction.ended` event | Logs compaction and refreshes orientation |
| Session idle | `session.idle` event | Updates session log, archives `active.md` when changed, tallies subagent spawns |
| Subagent audit | `session.created` / `session.idle` child events | Logs subagent start/stop; warns when a return-contract artifact is missing |

**Block vs warn:** blockers throw from `execute.before` (OpenCode shows the
message to the model to fix and retry). Warnings are queued per session and
appended to the model context on the next request without blocking the tool.
Hook failures fail open; only explicit validates block.

Full details: `.opencode/docs/hooks-reference.md`.

### Permissions and policies

`opencode.jsonc` blocks dangerous operations through `policies` (`tool.use`),
asks before external-directory access through `permissions`, and relies on
OpenCode's default allow for ordinary work. OpenCode asks for `.env` reads by
default; the template's policies deny them outright. Unlike the old
settings there is no per-command auto-allow list to maintain.

### Rule files

`.opencode/rules/` holds 14 coding standards for gameplay, core engine, AI,
network, UI, data files, shaders, scenes, tests, prototypes, narrative, design
docs, agent memory and skill authoring. OpenCode has no path-scoped rule loader,
so every rule loads through `opencode.jsonc` `instructions` and begins with an
"Applies to:" scope line. See `.opencode/docs/rules-reference.md`.

### Testing your customizations

`studio-tests/` is how you check that an edited or newly written skill still
holds up - a catalog of all 75 workflows and 49 agents, per-category rubrics,
behavioral specs, and templates for writing your own.

```
/skill-test static [name]     # structural linter
/skill-test category [name]   # category-specific quality rubric
/skill-test spec [name]       # behavioral spec assertions
/skill-test audit             # coverage report across skills and agents
/skill-improve [name]         # test-fix-retest loop
```

Run the plugin's own unit tests with:

```bash
node --test .opencode/plugins/studios/tests/*.test.ts
```

## Studio Mode

Everything above is the light path. For a team, a long project, or a person who
wants the paperwork, the same project also has **studio mode**: 49 specialized
agents in a studio hierarchy, a design document per system, architecture
decisions, epics and sprints, phase gates, and `team-*` pipelines that
coordinate several agents on one feature.

### What's Included

| Category | Count | Description |
|----------|-------|-------------|
| **Agents** | 49 | Specialized subagents across design, programming, art, audio, narrative, QA, and production |
| **Skills** | 78 | Slash commands for every workflow phase (75 workflows + old names `help`, `settings`, `changelog`) |
| **Commands** | 78 | One OpenCode slash command per skill in `.opencode/commands/` |
| **Plugin hooks** | 1 TypeScript plugin | Tool/session hooks, orientation, compaction, audit, guards |
| **Rules** | 14 | Coding standards loaded via `instructions` |
| **Templates** | 62 | Document templates for GDDs, UX specs, ADRs, sprint plans, HUD design, accessibility, and more |

### Studio Hierarchy

Tier 1 — Directors: `creative-director`, `technical-director`, `producer`
Tier 2 — Leads: `game-designer`, `lead-programmer`, `art-director`,
`audio-director`, `narrative-director`, `qa-lead`, `release-manager`,
`localization-lead`
Tier 3 — Specialists: `gameplay-programmer`, `engine-programmer`,
`ai-programmer`, `network-programmer`, `tools-programmer`, `ui-programmer`,
`systems-designer`, `level-designer`, `economy-designer`, `technical-artist`,
`sound-designer`, `writer`, `world-builder`, `ux-designer`, `prototyper`,
`performance-analyst`, `devops-engineer`, `analytics-engineer`,
`security-engineer`, `qa-tester`, `accessibility-specialist`,
`live-ops-designer`, `community-manager`

Engine specialists: Godot (`godot-specialist` + GDScript, C#, shader,
GDExtension), Unity (`unity-specialist` + DOTS, shader, Addressables, UI
Toolkit), Unreal (`unreal-specialist` + GAS, replication, UMG, Blueprints).

All agents run as OpenCode subagents (`mode: subagent`) with permission lists
derived from their old tool grants. Every agent inherits the session model;
pin `model: provider/model#variant` in an agent file if you want a specific
model.

### Slash Commands

Type `/` in OpenCode to see all 78 commands:

**Make a Game**: `/prototype` `/cut`

**Onboarding & Navigation**: `/start` `/next-step` `/project-stage-detect` `/setup-engine` `/adopt` `/project-settings`

**Game Design**: `/brainstorm` `/map-systems` `/design-system` `/quick-design` `/review-all-gdds` `/propagate-design-change`

**Art & Assets**: `/art-bible` `/asset-spec` `/asset-audit`

**UX & Interface Design**: `/ux-design` `/ux-review`

**Architecture**: `/create-architecture` `/architecture-decision` `/architecture-review` `/create-control-manifest`

**Stories & Sprints**: `/create-epics` `/create-stories` `/dev-story` `/sprint-plan` `/sprint-status` `/story-readiness` `/story-done` `/estimate`

**Reviews & Analysis**: `/design-review` `/code-review` `/balance-check` `/content-audit` `/scope-check` `/perf-profile` `/tech-debt` `/gate-check` `/consistency-check` `/security-audit`

**QA & Testing**: `/qa-plan` `/smoke-check` `/soak-test` `/regression-suite` `/test-setup` `/test-helpers` `/test-evidence-review` `/test-flakiness` `/skill-test` `/skill-improve`

**Production**: `/milestone-review` `/retrospective` `/bug-report` `/bug-triage` `/reverse-document` `/playtest-report`

**Release**: `/release-checklist` `/launch-checklist` `/write-changelog` `/patch-notes` `/hotfix` `/day-one-patch`

**Creative & Content**: `/vertical-slice` `/onboard` `/localize`

**Team Orchestration**: `/team-combat` `/team-narrative` `/team-ui` `/team-release` `/team-polish` `/team-audio` `/team-level` `/team-live-ops` `/team-qa`

Old names kept for compatibility: `/help` -> `/next-step`, `/settings` -> `/project-settings`, `/changelog` -> `/write-changelog`.

### It runs the game and looks at it

A passing test says nothing about a menu drawn off-screen, so a story that
changes anything the player sees is not closed until the game has been
launched, observed, and a screenshot retained in `production/qa/evidence/`. A
parse check is not a run. This holds at every rigor level.

### Collaborative, Not Autonomous

Every skill follows a strict collaboration protocol: ask, present 2-4 options,
the user decides, show the draft, get approval before writing. The `question`
tool is OpenCode's structured question widget; a skipped or dismissed question
is not an answer — the agent re-asks in plain text and waits. See
`docs/COLLABORATIVE-DESIGN-PRINCIPLE.md`.

## Design Philosophy

- **Playable first** — a game you can play before documents about it
- **MDA Framework** — Mechanics, Dynamics, Aesthetics analysis for game design
- **Self-Determination Theory** — Autonomy, Competence, Relatedness for player motivation
- **Flow State Design** — Challenge-skill balance for player engagement
- **Data-driven design** — values in data files, not hardcoded
- **Collaborative, not autonomous** — user makes the decisions
- **Separation of concerns** — each agent owns a specific domain

## Customization and Testing

- Edit skills in `.opencode/skills/<name>/SKILL.md`; slash commands in
  `.opencode/commands/<name>.md` dispatch to them (keep them in sync).
- Edit agents in `.opencode/agents/<name>.md`. Frontmatter supports
  `description`, `mode`, `model`, `steps`, `permissions`, `hidden`, `color`.
- Add project rules in `.opencode/rules/` (they load via the
  `.opencode/rules/*.md` glob in `opencode.jsonc`).
- Run `/skill-test static all` after editing skills/agents, and
  `node --test .opencode/plugins/studios/tests/*.test.ts` after editing the
  plugin.
- Upstream history files from the old harness were removed; see `LICENSE` for
  attribution.

## Platform Support

| Platform | Notes |
|----------|-------|
| **macOS** | Full support; Bash and Python 3 available |
| **Linux** | Full support; Bash and Python 3 available |
| **Windows** | Git Bash (Git for Windows) runs helper scripts; the plugin adds Git's `bin` to `PATH` or set `OPENCODE_GIT_BASH_PATH`; PowerShell is OpenCode's shell and drives the `shell` tool; WSL is not required |

## License

MIT — see [LICENSE](LICENSE).
