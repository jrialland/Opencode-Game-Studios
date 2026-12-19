#!/usr/bin/env bash
# agent-check.sh - observations about OpenCode agent and skill definitions.
#
# Usage: bash .opencode/scripts/agent-check.sh [--agent NAME] [--skill NAME] [ROOT]
#
# Reads .opencode/agents/*.md and .opencode/skills/**/*.md and prints:
#   AGENT:  frontmatter status, mode, steps, permissions count, allow/deny summary
#   NOTE:   description missing, mode not subagent, legacy harness fields
#           (tools, disallowedTools, maxTurns, memory, skills, isolation),
#           invalid steps, malformed permission entries
#   OVERLAP: description-word Jaccard pairs
#   DELEGATION: skill sections that hand work to named agents + marker counts
# Observations only; never a verdict. Node.js is required for this helper.
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
exec node "$HERE/agent-check.mjs" "$@"
