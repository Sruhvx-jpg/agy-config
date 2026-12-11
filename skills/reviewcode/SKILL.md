---
name: reviewcode
description: Toggle or inspect the per-repository Code Review Gate that forces diff approval before file edits/writes. Invoke via /reviewcode [status|on|off|<repo>].
---

# Code Review Gate (`/reviewcode`)

Manages per-repo `reviewCode` flags in `~/.gemini/config/repo-flags.json`, enforced by the `code-review-gate` `PreToolUse` hook.

## Execution
Run:
```bash
node ~/.gemini/config/scripts/agy-tools.mjs reviewcode <args>
```

- `/reviewcode` (no args): run `node ~/.gemini/config/scripts/agy-tools.mjs reviewcode status`, then use `ask_question` so the user can pick which repo(s) to toggle.
- `/reviewcode on <repo>` / `/reviewcode off <repo>` / `/reviewcode <repo>`: run directly (supports `<repo> ->` pointer syntax). If exit code is 2 (ambiguous/typo), confirm via `ask_question`.
