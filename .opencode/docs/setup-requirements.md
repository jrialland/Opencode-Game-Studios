# Setup Requirements

This template needs a few tools for full functionality. Hooks and helpers
degrade gracefully when an optional tool is missing, but the required ones are
required.

## Required

| Tool | Purpose | Install |
| ---- | ------- | ------- |
| **Git** | Version control, branch management | [git-scm.com](https://git-scm.com/) |
| **OpenCode V2** | AI coding agent CLI | See [opencode.ai/docs](https://opencode.ai/docs/) for the current installer and setup. |
| **Python 3** | Reads `project.yaml` for every skill and helper script | [python.org](https://www.python.org/). Without it every setting falls back to its default (the plugin's JSON checks use Node/TypeScript and still run). |
| **Bash** | Runs `.opencode/scripts/*.sh` helper scripts | Built into macOS and Linux. On Windows install [Git for Windows](https://git-scm.com/downloads/win). The studio plugin adds the directory of `OPENCODE_GIT_BASH_PATH` (or `C:\Program Files\Git\bin`) to the shell `PATH` when present. Without Bash the plugin's helper checks fail open. |

## Recommended

| Tool | Used By | Purpose |
| ---- | ------- | ------- |
| **Node.js 24+** | Plugin tests, web engine builds, `/prototype` scripts | Runs `node --test .opencode/plugins/studios/tests/*.test.ts` and the web starter/grow pipeline. |
| **Chrome, Edge or Chromium** | `/prototype` and `/smoke-check` | Plays and screenshots the browser game; without one those checks report not assessed. |
| **jq** | Optional helper scripts | Faster JSON parsing where installed. |

### Installing jq

**Windows** (any of these): `winget install jqlang.jq`, `choco install jq`, `scoop install jq`
**macOS**: `brew install jq`
**Linux**: `sudo apt install jq` (Debian/Ubuntu), `sudo dnf install jq` (Fedora), `sudo pacman -S jq` (Arch)

## Platform Notes

### Windows
- Git for Windows provides Git Bash, which supplies `bash` and the POSIX tools
  the helper scripts assume.
- OpenCode's shell tool runs PowerShell by default; the plugin's
  `shell.hook("create.before")` prepends Git's `bin` directory to `PATH` so
  `bash .opencode/scripts/...` resolves to Git Bash rather than the WSL stub.
- If Git is installed outside `C:\Program Files\Git`, set
  `OPENCODE_GIT_BASH_PATH` to the `bash.exe` path. The plugin adds that file's
  directory to `PATH`, and test helpers use it to find bash.

### macOS / Linux
- Bash is available natively.
- Install jq via your package manager for optional helper speedups.

## Opening the Template

Start OpenCode in the repository root (the folder holding `AGENTS.md`,
`opencode.jsonc` and `project.yaml`). Skills use root-relative `.opencode/...`
paths, and OpenCode loads the project's `AGENTS.md`, `opencode.jsonc`
permissions/policies and `.opencode/plugins/studios/` reliably from there.
Starting in a subfolder may skip project config; the root AGENTS.md tells the
agent to warn and switch to the root.

## Verifying Your Setup

```bash
git --version
opencode --version
python --version   # or py -3 --version / python3 --version
bash --version
node --version
```

Then from the repository root:

```bash
bash .opencode/scripts/yaml-helper.sh resolve_config --keys automation,workflow
node --test .opencode/plugins/studios/tests/*.test.ts
```

`resolve_config` prints resolved settings (with defaults when Python is
missing); the plugin tests should all pass.
