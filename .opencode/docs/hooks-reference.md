# Studio Plugin and Hooks

Hooks are implemented by the OpenCode server plugin at
`.opencode/plugins/studios/` (id: `opencode-game-studios`). OpenCode loads it
automatically from `.opencode/plugins/`. There is no separate shell hook
configuration file.

## What the plugin does

| Area | OpenCode hook / event | Module | Behavior |
| ---- | --------------------- | ------ | -------- |
| Commit validation | `tool.hook("execute.before")`, tool `shell` | `validators/commit.ts` | Checks `git commit` commands: blocks staged invalid JSON data files; warns on unowned TODO/FIXME/HACK, hardcoded gameplay values, and missing GDD sections under `modes.workflow`. Ignores non-commit commands, heredocs, quoted mentions and other repositories. |
| Push & release checks | `tool.hook("execute.before")`, tool `shell` | `validators/push.ts` | Warns on pushes to protected branches (`main`, `master`, `release/*`) and on `git tag`, `git merge`, `gh release`, `butler push`, `steamcmd +run_app_build` via `write-guard.sh git`. Never blocks. |
| Read guard | `tool.hook("execute.before")`, tool `read` | `validators/read-guard.ts` | Refuses an unbounded read of a >40 KB doc under `design/`, `docs/architecture/` or `production/session-state/` and returns its headings; ranged reads (`offset`/`limit`) pass. `features.read_guard: off` disables; `features.read_guard_kb` changes the threshold. |
| Write guard | `tool.hook("execute.before")`, tools `edit`/`write`/`patch` | `validators/write-guard.ts` | Warns (never blocks) on overwriting files skills never overwrite, config values outside enums, prototype header/boundary violations, string tables during a localization freeze, and subagent writes outside the new-file exception. |
| Registry guard | `tool.hook("execute.before")`, tools `edit`/`write`/`patch` | `validators/registry-guard.ts` | Warns when a change to `design/registry/entities.yaml` or `docs/architecture/tr-registry.yaml` removes/renumbers an entry or sets an unsupported status. |
| Asset checks | `tool.hook("execute.after")`, tools `edit`/`write`/`patch` | `validators/assets.ts` | Blocks invalid JSON in data files under `assets/`, `Assets/` or `Content/` data dirs; warns on Godot asset filename naming (`assets/` lowercase with underscores). |
| Skill change advisory | `tool.hook("execute.after")` | `validators/skill-change.ts` | Warns to run `/skill-test static <name>` after editing `.opencode/skills/**`. |
| Session orientation | `session.hook("context")` (first request per session) | `validators/orientation.ts` | Computes branch/recent commits, review mode, stage mismatch, active session-state preview, and fresh-project/missing-doc hints, and persists them with `ctx.session.instructions.entry` under key `studio-orientation`. |
| Compaction | `session.compaction.ended` event | `validators/lifecycle.ts` | Appends to `production/session-logs/compaction-log.txt` and refreshes the persisted orientation entry with the recovery block. |
| Response end | `session.idle` event (root sessions) | `validators/lifecycle.ts` | Updates session log, archives `active.md` only when its content hash changed, and tallies subagent spawns into `production/session-logs/session-cost.md`. |
| Subagent audit | `session.created` / `session.idle` (child sessions) | `validators/lifecycle.ts` | Logs `Agent invoked:` / `Agent stopped:` records to `production/session-logs/agent-audit.log`; warns the parent when the file named by the subagent's return contract is not on disk. |
| Git Bash PATH | `shell.hook("create.before")` | `index.ts` | Adds Git for Windows' `bin` directory to `PATH` when present so `bash` helper scripts run on Windows. |

## Block vs warn

- **Block:** a validator returns `GuardResult.block`; `index.ts` throws an
  `Error` from `execute.before`, so OpenCode refuses the tool call and shows
  the message to the model to fix and retry (the read guard includes the
  doc's headings).
- **Warn:** a validator returns `warnings`; `index.ts` pushes them onto a
  per-session `NoticeQueue`. The next `session.hook("context")` drains the
  queue and appends the notices to the outgoing model context as a system
  text part, so the model sees the advisory on its next request without the
  tool call being blocked.
- **Fail open:** every hook handler wraps its work in try/catch and logs with
  `console.error`; an internal error never blocks ordinary tools. Only an
  explicit `block` is thrown.

## Session state and logs

Logs live under `production/session-logs/` (gitignored): `agent-audit.log`,
`session-cost.md`, `session-log.md`, `compaction-log.txt`. Subagent records
keep the fixed shape `YYYYMMDD_HHMMSS | <session_id> | Agent invoked: <agent>`
because `archiveSession` tallies them literally. `features.session_state: off`
in `project.yaml` disables audit, compaction logging and archival.

## Related helpers and skills

Validators call the shared repo helper scripts (also used directly by skills):
`.opencode/scripts/write-guard.sh`, `registry.sh`, `read-guard.sh`,
`yaml-helper.sh`. Pure validation logic that was only in the old hook scripts
(commit, push, asset checks, orientation, lifecycle) lives in TypeScript under
`.opencode/plugins/studios/validators/`.

## Deliberately not ported

- Windows toast notification hook — OpenCode TUI has its own attention
  notifications.
- Upstream release update check — the fork has its own release cadence.
- Bash status line — OpenCode's TUI owns the status bar.
- Instructions-loading diagnostic — debugging aid only; use OpenCode logs.
