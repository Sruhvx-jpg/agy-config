---
name: actix-web-pr-triage
description: >-
  Triage and review pull requests on actix/actix-web using maintainer Rob Ede's
  (robjtede) verified workflow: intake filtering, C-* crate and A-semver-*
  labeling, conventional title checks, MSRV/API/RFC/CodSpeed/changelog gates,
  verdict selection, and concise comment drafting with a mandatory human review
  gate before any mutating GitHub command. Trigger when triaging, labeling,
  reviewing, or drafting feedback for actix/actix-web PRs.
---

# Actix Web PR Triage

Top-down PR triage runbook for `actix/actix-web`, modeled on Rob Ede's
(`robjtede`) actual triage history and `actix/.github` policies. See
[references/rob-patterns.md](./references/rob-patterns.md) for the full label
table, CI checks, and concrete PR examples.

---

## 1. Triage Pipeline (Top-Down)

Run these steps in order for each PR:

1. **Fetch PR state (read-only)**:
   ```bash
   gh pr view <num> -R actix/actix-web \
     --json number,title,state,isDraft,author,baseRefName,labels,milestone,files,body,statusCheckRollup,reviewDecision,maintainerCanModify
   gh pr diff <num> -R actix/actix-web
   ```
2. **Run the Fast Intake Gate** (Section 2) to stop early on security leaks,
   duplicates, drafts, bots, or AI slop.
3. **Check Labels & Title** (Section 3): verify `C-*` crate labels, pick one
   `A-semver-*` label, and check conventional commit title format.
4. **Evaluate Technical & Policy Gates** (Section 4): scope fit, compatibility
   and MSRV, performance proof, RFC/security correctness, `CHANGES.md`, tests,
   and CI gates.
5. **Output a Triage Card** (Section 5) with verdict, exact labels to add/remove,
   and any drafted comment/review (matching Rob's concise tone).
6. **Gate Every GitHub Mutation** (Section 6) with the two-option approval prompt
   before running `gh pr edit`, `gh pr comment`, `gh pr review`, or `gh pr close`.

---

## 2. Fast Intake Gate

Check in order; exit early when a rule matches:

- **Public security vulnerability**: Do not discuss exploit details publicly.
  Direct the author to GitHub private vulnerability reporting (`Security` ->
  `Report a vulnerability`) per `actix/.github/SECURITY.md`.
- **Duplicate / superseded**: Close (or recommend closing) with a link to the
  superseding PR or PR stack, noting why if an alternative won.
- **Draft PR**: Do not run a deep blocking review unless requested. Apply obvious
  `C-*` / `A-semver-*` labels if helpful, and defer until undrafted.
- **Dependabot / routine CI bumps**: Keep `dependencies` + `rust` or
  `github_actions`. Skip `A-semver-*` labels on routine dependency/CI bumps.
- **AI-assisted / unverified PRs**: AI assistance is allowed when disclosed and
  understood (`actix/.github/CONTRIBUTING.md`). Reject or flag unverified AI
  slop, overbroad diffs, or PR descriptions whose claims exceed the code.
- **Base branch & fork edits**: Confirm target is `main` (unless explicitly
  stacked). Note `maintainerCanModify: false` if follow-up edits may be needed.

---

## 3. Labels & Title

Fulfills the PR template line: `(Team) Label with affected crates and semver status.`

### Crate Labels (`C-*`)
`actions/labeler` auto-applies `C-*` labels (renamed from `A-*` in `#4500` so
`A-semver-*` sorts to the top). Verify they match `files` — especially when a PR
spans crates or the workflow did not run.

### Semver Labels (`A-semver-*`) — Pick Exactly One
Skip only on routine Dependabot/CI bumps.

| Label | When to apply |
| :--- | :--- |
| `A-semver--none` | **Double hyphen.** No crate release needed: docs, tests-only, benchmarks, CI, internal refactors with no behavior change, `Debug` tweaks. |
| `A-semver-patch` | Backward-compatible bug fixes, RFC/security hardening without new public API, performance improvements. |
| `A-semver-minor` | Backward-compatible new public API, opt-in features, new methods/macros, or additive dep support. |
| `A-semver-major` | Breaks public API, drops `Send`/`Sync`, breaking dep swap, or `feat(...)!:`. Hold/park for v5.0 (or ask for a non-breaking subset). |

Always read the **Semver Checks** CI job summary: `cargo semver-checks` exits
`100` without failing the workflow when a bump is required.

### Legacy & Secondary Labels
- **Never add** `C-feature` (removed) or `z-legacy-improvement`; remove them if
  seen on old PRs.
- Use secondary labels sparingly (`documentation`, `performance`, `unsafe`,
  `UB`, `blocked`, `blocked-on-upstream`, `bug-upstream`, `needs-investigation`,
  `needs-repro`, `backport-candidate`, `RFC / Proposal`, `O-linux`, `O-macos`,
  `O-windows`).

### Title Format
PRs are squash-merged into `main`, so the PR title becomes the commit subject.
- Format: `<type>(<scope>): <lowercase imperative summary>` (e.g.
  `fix(web): preserve opaque bytes in entity tags`, `feat(http): ...`,
  `perf(router): ...`, `docs(web): ...`, `chore(actix-web): ...`).
- Short scopes are standard (`web`, `http`, `files`, `router`, `awc`,
  `multipart`, `codegen`, `ws`, `logger`); full crate names also appear.
- Breaking changes use `!`: `feat(web)!: ...`.

---

## 4. Technical & Policy Gates

### A. Scope & Repo Fit
- **Separate crate test**: If a specialized protocol or feature can live outside
  `actix-web` using existing public APIs, suggest publishing a separate crate
  instead of adding core maintenance burden (call out any single missing public
  hook worth a tiny follow-up PR).
- **Existing alternative test**: Reject blunt or redundant APIs when existing
  hooks/methods already solve the case cleanly.
- **Minimal API surface**: Prefer self-contained fixes that add zero public API
  surface over larger redesigns.
- **Split / extract**: If a PR mixes a safe, immediately releasable fix with a
  design-heavy change or multiple unrelated ideas, split or extract the safe
  slice (preserving author attribution).

### B. Compatibility, MSRV & Auto Traits
- **MSRV (~1 year rule)**: Current workspace MSRV is `1.89` (`Cargo.toml`). Hold
  PRs that require a Rust release newer than ~1 year unless justified.
- **Auto traits**: Dropping `Send` or `Sync` is a blocker on v4. Check
  `cargo semver-checks` output carefully.
- **Additive over breaking**: Prefer opt-in side-by-side features (e.g.
  `cookies-0_18` alongside `0.16`) over breaking swaps on v4.

### C. Performance PRs (CodSpeed)
- Ask for **benchmarks in a separate PR first** (with fully qualified names) so
  CodSpeed (`actix-http`, `actix-router`, `actix-web`, walltime + memory)
  records a baseline before/after diff.
- Question isolated microbenchmark wins that may regress or over-copy on real
  workloads.

### D. Protocol / RFC & Security
- **Verify RFC claims**: Never accept a PR's RFC claim at face value. Check the
  actual spec (RFC 9110, 9112, 6455, etc.) and required companion headers.
- **Shared helper blast radius**: Check every caller of shared header/parsing
  helpers. Watch for:
  - Lossy UTF-8 decoding of opaque bytes (e.g. ETags).
  - `str::trim()` stripping Unicode whitespace instead of ASCII HTTP OWS.
  - Quoted-string parse/`Display` round-trip bugs.
- **Threat model triggers** (`actix/.github/THREAT_MODEL.md`): Escalate scrutiny
  on H1 smuggling/framing, H2 frame/stream exhaustion, parser/extractor/multipart/
  decompression limits, `actix-files` traversal/symlink/Windows semantics, `awc`
  SSRF/redirects/TLS, `unsafe` invariants, new default features, and
  build-script/proc-macro dependencies.

### E. Changelog, Docs & Tests
- **`CHANGES.md` required**: Every user-facing PR (`patch`/`minor`/`major`) must
  add a bullet under `## Unreleased` in `<crate>/CHANGES.md` for **each**
  affected published crate (`.release-plz.toml` sets `changelog_update = false`).
  Skip for `A-semver--none`.
- **Tests**: Verify regression coverage without redundant/overlapping tests.
  Prefer plain synchronous Rust tests when no async runtime is needed; check
  trybuild pass/fail layout for proc-macro PRs.
- **CI & repo checks**: Check `fmt` (`cargo +nightly fmt`), `clippy` (no
  single-letter `e` bindings, no `RefCell::default()`/`Rc::default()`, no
  `todo!`/`dbg!`), `lint-docs` (`RUSTDOCFLAGS=-D warnings`), `check-min`
  (`--no-default-features`), `cargo-deny`, `zizmor` + `gh actions-lock --verify`
  for workflow edits, and `just update-readmes` for crate root doc changes.

---

## 5. Verdict, Review State & Tone

### Choose One Review State
Rob rarely uses `CHANGES_REQUESTED` (~4% of reviews). Match that ratio:
- **`APPROVE`**: Clean, scoped, tested, changelog present, CI green (or trivial
  `main` merge needed). Keep it tiny: `thanks 👍🏻`, `nice one, thanks 👍🏻`,
  `good find, thanks 👍🏻`, `nice catch, thanks 👍🏻`, or empty body.
- **`COMMENT`** (default for feedback): Questions, design discussion, queue
  acknowledgment, or non-blocking cleanup. Explicitly label non-blocking items
  as non-blocking.
- **`REQUEST_CHANGES`**: Only for real correctness, RFC, security, or breaking
  API blockers.
- **`CLOSE`**: Out of scope, superseded, duplicate, or unverified AI slop.
  Acknowledge the use case, state the concrete technical reason, offer the next
  path (separate crate, smaller PR, v5.0, or superseding link), and thank the
  author.

### Tone Rules
- Direct, warm, casual, concise — zero corporate fluff.
- Verify PR description claims against the diff; politely correct overstated
  claims with the exact narrower behavior.
- For resolved multi-comment threads, end with a crisp bulleted conclusion.
- For non-trivial PRs needing thought, leave a 1-line queue note instead of
  silence.
- Do not nag over tiny nits a maintainer would fix directly in one commit when
  `maintainerCanModify` is true.

### Triage Card Output (To User)
```markdown
## PR #<num> — <title>
- **Verdict**: <Ready to approve | Needs comment | Needs changes | Hold (v5.0 / MSRV) | Defer (draft) | Close (reason)>
- **Labels**: add `[...]` | remove `[...]` (current: `[...]`)
- **Title**: <OK | suggest `<new title>`>
- **Changelog**: <OK | missing in `<crate>/CHANGES.md` | N/A>
- **Semver check**: <output from CI summary or local diff>
- **Key findings**:
  - **Blocking**: <or None>
  - **Non-blocking**: <or None>
- **Drafted GitHub action** (if any): <exact comment/review/edit>
```

---

## 6. Mandatory Human Review Gate

> **CAUTION:** Never run `gh pr edit`, `gh pr comment`, `gh pr review`,
> `gh pr close`, `gh pr merge`, or any mutating `gh api` call without explicit
> user approval.

1. Display the Triage Card and the exact planned `gh` command(s) (target PR,
   labels, review event, and full comment body).
2. Prompt the user with `ask_question` using these exact two options:
   - `Submit`
   - `Review from me`
3. If `Review from me`, revise and re-display until `Submit` is chosen.
4. Execute only the approved command(s) and return the result URL.
