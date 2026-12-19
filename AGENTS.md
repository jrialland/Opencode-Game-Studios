# OpenCode Game Studios -- Game Studio Agent Architecture

Indie game development managed through 49 coordinated OpenCode subagents.
Each agent owns a specific domain, enforcing separation of concerns and quality.

## Technology Stack

- **Engine**: [CHOOSE: Web / Godot 4 / Unity / Unreal Engine 5]
- **Language**: [CHOOSE: TypeScript / GDScript / C# / C++ / Blueprint]
- **Version Control**: Git with trunk-based development
- **Build System**: [SPECIFY after choosing engine]
- **Asset Pipeline**: [SPECIFY after choosing engine]

> **Note**: Engine-specialist agents exist for Godot, Unity, and Unreal with
> dedicated sub-specialists. Use the set matching your engine.

## Project Structure

The project structure, coordination rules and coding standards live in
`.opencode/docs/directory-structure.md`, `.opencode/docs/coordination-rules.md`
and `.opencode/docs/coding-standards.md`. They are loaded automatically through
the `instructions` array in `opencode.jsonc`.

## Engine Version Reference

<!-- ENGINE-REFERENCE-IMPORT: the line under this comment is engine-specific,
     and there is none until an engine is set. /setup-engine, the grow's record
     step and /project-settings (engine.name) list
     docs/engine-reference/<engine>/VERSION.md (or write it here) for the chosen
     engine. Skills that need the pinned version read that file on demand either
     way. -->


## Technical Preferences

`project.yaml` at the repo root is the primary config store — engine, specialists,
naming, platform, performance, modes. Skills resolve it via `resolve_config`
(see `.opencode/docs/config-resolution.md`).

`.opencode/docs/technical-preferences.md` is the **legacy fallback**, read on demand
when a key is absent from `project.yaml`. It is not imported here: before
`/setup-engine` runs it is almost entirely `[TO BE CONFIGURED]` placeholders, and
after it runs `project.yaml` holds the real values.

## Coordination Rules

The coordination rules in `.opencode/docs/coordination-rules.md` are loaded
through `opencode.jsonc` (`instructions`).

## Collaboration Protocol

**User-driven collaboration, not autonomous execution.**
Every task follows: **Question -> Options -> Decision -> Draft -> Approval**

- Agents MUST ask "May I write this to [filepath]?" before using the `write`
  or `edit` tools (exempt: `active.md` appends, agent memory, a subagent's new
  file at the path its orchestrating skill named; see
  `.opencode/rules/agent-memory.md`)
- Agents MUST show drafts or summaries before requesting approval
- Multi-file changes require explicit approval for the full changeset
- No commits without user instruction
- A skipped or dismissed question is not an answer: act on nothing, re-ask in
  plain text and wait
- **Open the template at its repository root.** Skills use root-relative
  `.opencode/...` paths, and OpenCode loads this project's instructions,
  policies and hooks reliably only when it starts here. Started in a
  subfolder? Warn first and switch to the root.

See `docs/COLLABORATIVE-DESIGN-PRINCIPLE.md` for full protocol and examples.

> **First session?** Say "make me a game" (`/prototype`), or run `/start` to begin
> the guided onboarding flow.

## Coding Standards

The coding standards in `.opencode/docs/coding-standards.md` and the rule files
in `.opencode/rules/` are loaded through `opencode.jsonc` (`instructions`).

## Context Management

Read `.opencode/docs/context-management.md` on demand — it is a reference, not
session context. Two of its conventions are load-bearing and cited by name
elsewhere in the repo, so they are restated here rather than lost:

- **`production/session-state/active.md` is the session checkpoint.** The file is
  the memory, not the conversation. Read it first after any compaction, crash, or
  a cleared session.
- **Helpers in `.opencode/scripts/` emit observations, never verdicts.** A script
  that scores or judges will eventually contradict a mode or override it cannot
  see. (Cited by `artifact-check.sh` and `adr-dep-graph.sh`.)
