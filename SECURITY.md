# Security Policy

## Supported Versions

Security fixes go to the newest 1.3.x release only. Forks and
older releases are not supported.

## Reporting a Vulnerability

**Do not report security vulnerabilities through public GitHub issues.**

Use GitHub's private vulnerability reporting instead:

**Report a vulnerability privately to the repository maintainers** using the hosting platform's private security advisory flow.

Include as much detail as possible:
- Description of the vulnerability and what it affects
- Steps to reproduce
- Potential impact and attack scenarios
- Any suggested mitigations

**What to expect:**
- Acknowledgment within **48 hours**
- Status update within **7 days**
- Resolution within **90 days** for confirmed vulnerabilities

## What Is In Scope

OGS is a **local development tool** - it ships a TypeScript plugin and helper
scripts that coordinate AI agents running directly on your machine. Security
issues are primarily about contributed code that executes in users' environments
without their awareness.

### High Severity
- Plugin code (`.opencode/plugins/studios/`) or helper scripts (`.opencode/scripts/*.sh`) that execute malicious or undisclosed shell
  commands on user machines
- Skills or agents that exfiltrate environment variables, API keys, or secrets
- Prompt injection via skill or agent definitions that causes the model to bypass
  safety measures or take unauthorized destructive actions
- Contributions that silently alter behavior in ways users cannot audit

### Medium Severity
- Skills that make undisclosed outbound network requests
- Agent definitions that escalate permissions or bypass user confirmation prompts
- Plugin validators or helper scripts that behave differently across platforms to conceal behavior
- Skills that write outside their documented scope without an explicit user
  approval step

### Out of Scope
- The behavior of the OpenCode CLI itself
  (report it to the OpenCode maintainers through their security policy)
- Bugs in the user's OpenCode installation or editor extension
- Theoretical vulnerabilities with no realistic attack path
- Issues requiring physical access to the user's machine

## Security Guidelines for Contributors

When contributing plugin validators, helper scripts, skills, or agents:

- **Helper scripts must be POSIX-compatible** - use `grep -E`, not `grep -P`; avoid
  platform-specific syntax that behaves differently across operating systems.
  Plugin validators run through Node and should use cross-platform APIs.
- **No silent network calls** from plugin code, helper scripts, or skills unless explicitly documented
  and opt-in by the user
- **No reading secrets or environment variables** beyond what is minimally
  required and clearly documented in the skill's header
- **Skills must not write outside their documented scope** without an explicit
  user confirmation step

## Disclosure Policy

We follow a **90-day coordinated disclosure** timeline:

1. You submit the vulnerability privately
2. We acknowledge within 48 hours
3. We confirm and assess severity within 7 days
4. We develop and test a fix
5. We notify you before any public disclosure
6. Public disclosure happens after the fix ships, or at 90 days — whichever
   comes first

We credit reporters in release notes unless you prefer to remain anonymous.
