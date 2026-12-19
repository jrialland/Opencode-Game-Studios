# Model Selection in OpenCode

The template is provider-agnostic. **No agent or command pins a model**; every
agent and skill inherits the model (and variant) selected for the current
OpenCode session. This replaces the old provider-specific alias tiers.

## How inheritance works

- **Agents** (`.opencode/agents/<name>.md`): when `model` is omitted, a
  subagent uses the parent session's model. The previous fixed alias pins in
  agent frontmatter are intentionally dropped.
- **Commands** (`.opencode/commands/<name>.md`): when `model` is omitted, the
  command runs on the active session model. The previous skill-level `model:`
  pins are dropped.
- **Skills** have no model field in OpenCode. `/prototype` therefore builds
  in the current session and has no separate `effort` selector; switch the
  model or its variant before Build it if you want a stronger or cheaper
  build.

## Pinning a model (optional)

OpenCode model references use `provider/model` with an optional `#variant`:

```yaml
# inside .opencode/agents/qa-lead.md frontmatter
model: provider/model#high
```

```yaml
# inside .opencode/commands/gate-check.md frontmatter
model: provider/model#high
```

Use the provider and model IDs configured in your OpenCode setup. The same
field is accepted in `opencode.jsonc` under `agents.<id>.model` and
`commands.<name>.model`.

## Choosing tiers

Use the model picker to choose strength for the work at hand:

| Work | Suggested choice |
| ---- | ---------------- |
| Quick lookups, status checks, simple formatting | The fastest/cheapest model you have configured |
| Implementation, design authoring, single-system analysis | Your balanced default |
| Cross-system review, phase gates, multi-document synthesis | Your strongest available model or a high reasoning variant |

Nothing in the skills depends on a particular model family; the workflow and
question-tool protocol work on any OpenCode model with tool calling.
