---
name: cfpd
description: Manage Commit For Personal Data (CFPD) pre-commit PII/secret guard per repository, or scan staged git changes. Invoke via /cfpd [status|scan|on|off|<repo>].
---

# CFPD Guard (`/cfpd`)

Manages per-repo CFPD state in `~/.gemini/config/repo-flags.json` and installs/removes `.git/hooks/pre-commit` pointing to `~/.gemini/config/scripts/cfpd-scanner`.

## Execution
Run:
```bash
node ~/.gemini/config/scripts/agy-tools.mjs cfpd <args>
```

- `/cfpd` (no args): run `node ~/.gemini/config/scripts/agy-tools.mjs cfpd status`, then use `ask_question` so the user can pick which repo(s) to toggle.
- `/cfpd on <repo>` / `/cfpd off <repo>` / `/cfpd <repo>`: run the command directly (supports `<repo> ->` pointer syntax). If exit code is 2 (ambiguous/typo), use `ask_question` with the returned candidates.
- `/cfpd scan`: run `node ~/.gemini/config/scripts/agy-tools.mjs cfpd scan` and report any findings cleanly.
