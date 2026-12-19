# Subagents and Team Coordination

OpenCode runs subagents as background child sessions through the `subagent`
tool. Each subagent gets its own context window, runs with the `mode:
subagent` agent definition from `.opencode/agents/<name>.md`, and reports back
to the parent session when it goes idle.

## Use a subagent when

- A task can be delegated with a complete brief (the orchestrating skill names
  the artifact path the subagent must write).
- Work spans subsystems or documents that can be handled independently.
- A review needs a fresh context separate from the author.

## Team pipelines

The `team-*` skills (`/team-combat`, `/team-narrative`, `/team-audio`,
`/team-level`, `/team-ui`, `/team-qa`, `/team-release`, `/team-polish`,
`/team-live-ops`) coordinate several subagents on one feature. They name each
agent ID, the artifact it must produce, and the phase gates where the user is
asked with the `question` tool.

## Rules

- Spawn subagents with the `subagent` tool: agent ID plus a complete brief.
  Subagents run in the background; the parent receives a message when the
  child finishes.
- Subagents inherit the session model unless their definition pins one.
- Subagent writes are limited by the write guard's exception: only a new file
  at the path the orchestrating skill named, under `production/`, `docs/` or
  `tests/`.
- There is no experimental "agent teams" environment flag in OpenCode;
  parallelism comes from independent `subagent` calls.
