# Personal Overrides Template

OpenCode keeps personal settings outside the repository rather than in a
committed local file:

- **Global instructions**: `~/.config/opencode/AGENTS.md` (personal workflow
  preferences, communication style, shortcuts).
- **Global config**: `~/.config/opencode/opencode.jsonc` (your default model,
  provider credentials, optional permissions).
- **Project personal settings**: `project.local.yaml` in the project root
  (gitignored) for per-project overrides that `project.yaml` accepts, such as
  `modes.review_mode`, `modes.automation` and `team.size`.
- **Project personal instructions**: if you need a private note for one
  checkout, ask your OpenCode setup or keep it in the global AGENTS.md; do not
  commit personal preferences into the shared `AGENTS.md`.

```markdown
# ~/.config/opencode/AGENTS.md - Personal Preferences

## Workflow Preferences
- Always run tests after code changes
- Prefer concise responses with file paths and line references
- When I say "review", run /code-review on the last changed files
- When I say "status", show git status and sprint progress

## Local Environment
- Python command: python (or py / python3)
- Shell: Git Bash on Windows
- Engine reference: check docs/engine-reference/ before using engine APIs
```

## Setup

1. Copy the preference block above into `~/.config/opencode/AGENTS.md`
   (create the file and directory if needed).
2. Edit it to match your preferences.
3. Put per-project overrides in `project.local.yaml`; it is already listed in
   `.gitignore` and copied into worktrees via `.worktreeinclude`.
4. Set your default model in `~/.config/opencode/opencode.jsonc`, for example:
   `{ "$schema": "https://opencode.ai/config.json", "model": "provider/model" }`.
