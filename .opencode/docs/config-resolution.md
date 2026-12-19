# Config Resolution

How a skill learns its effective settings. **One command, no prose chain.**

## The rule

Skills that need project settings carry a prelude near the top of `SKILL.md`
(OpenCode skills have no command-injection syntax, so the prelude is an
instruction the model runs with the `shell` tool before anything else):

````markdown
Run this command first and use its output as-is: `bash .opencode/scripts/yaml-helper.sh resolve_config --keys a,b`
````

The model runs that command with the `shell` tool from the project root (open
the template at its repository root; see `AGENTS.md`), reads the resolved
values, and **does not re-derive them**. Skills that resolve a per-system tier
pass the system name: `resolve_config combat`.

`yaml-helper.sh` is the single entry point:

- `resolve_config --keys ...` always exits 0 (a non-zero prelude command would
  abort the skill) and falls back to defaults when YAML cannot be read.
- Read-only lookups `resolve_setting`, `get_yaml_key`,
  `get_effective_yaml_key`, `validate_yaml_enum`, `validate_enum_value` and
  `is_locally_overridable` are also dispatchable directly.
- Run from a subdirectory, `resolve_config` changes to the repository root
  found from the script's own location only when the cwd has no
  `project.yaml`/`project.local.yaml`, so a nested project still reads itself.

## OpenCode permissions

The studio's `opencode.jsonc` leaves ordinary shell commands allowed by
default, so the helper runs without a per-skill allowlist. OpenCode has no
per-skill tool grant: tool access is governed by the selected
agent's `permissions` list and the top-level `policies` denies. Dangerous
commands (recursive force delete, force push, hard reset, force clean, sudo,
chmod 777) and `.env` reads/edits are hard-denied by `policies` in
`opencode.jsonc`.

## The block

```
=== OGS Resolved Config ===
review_mode: lean (production/review-mode.txt)
automation: guided (project.local.yaml)
workflow: standard (project.yaml)
docs.density: balanced (rigor:standard)
story_granularity: balanced (rigor:standard)
qa.level: standard (rigor:standard)
team.size: individual (rigor:standard)
project.stage: Systems Design (production/stage.txt)
automation_always_ask: scope_changes, file_deletions, schema_changes (default)
engine: Godot 4.7 (project.yaml)
```

Each line holds `key: value (source)`, where the source is the file the value
came from or the rule that supplied it. Values resolve in this order:
`project.local.yaml` -> `project.yaml` -> legacy files -> rigor expansion ->
defaults. See `.opencode/docs/effects-map.md` for the full schema.

## Fallback when the prelude cannot run

If Python 3 is unavailable or `yaml-helper.sh` cannot run, the command still
exits 0 and prints defaults with a `notes:` line naming the missing piece.
The model keeps going with those defaults; no configuration is silently
invented. Missing Python affects YAML reads only — skills still run.
