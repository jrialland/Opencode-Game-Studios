# Local Configuration Template (OpenCode)

The shared studio configuration lives in `opencode.jsonc` at the project root
(instructions, tool policies, `experimental.todo`) and in `project.yaml`
(engine, modes, goal, settings). Personal overrides do not edit those files.

## Layers

| Layer | File | Use for |
| ----- | ---- | ------- |
| Shared project | `opencode.jsonc`, `project.yaml` | Team-wide policies, instruction files, project modes |
| Personal project | `project.local.yaml` (gitignored) | `modes.review_mode`, `modes.automation`, `team.size`, and other locally-overridable settings |
| Personal global | `~/.config/opencode/opencode.jsonc`, `~/.config/opencode/AGENTS.md` | Your default model, provider auth, personal instructions and keybinds |

OpenCode merges global config, project `opencode.jsonc`, then
`.opencode/opencode.jsonc` (if present), then system/managed config. A project
cannot override a hard `policies` deny from managed configuration.

## Adding a personal permission or model

Edit your global config, not the repository:

```jsonc
// ~/.config/opencode/opencode.jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "model": "provider/model",
  // extra personal permissions are ordered rules; last match wins
  "permissions": [
    { "action": "shell", "resource": "git status *", "effect": "allow" }
  ]
}
```

Do not weaken the project's dangerous-command denies in `opencode.jsonc`
`policies`; they are evaluated after permission rules and saved approvals. If
you need a local exception for one repository, use an OpenCode profile/global
setting you control, not a committed change to the shared policies.

## Local notes

`project.local.yaml` is copied into worktrees via `.worktreeinclude`. Local
instructions belong in your global `~/.config/opencode/AGENTS.md`, not in a
committed file.
