# Rob Ede (`robjtede`) Triage Patterns — Evidence Reference

Empirical reference compiled from `actix/actix-web` PR history (150 PRs sampled
by `UPDATED_AT` + 120 by `CREATED_AT` + 29 closed-unmerged external PRs),
`.github/` workflows, and `actix/.github` docs.

---

## 1. Repository Facts & CI Details

- **Default branch**: `main` (squash-merge workflow; PR title becomes commit
  subject).
- **Workspace MSRV**: `1.89` (edition `2021`, `Cargo.toml`).
- **Workspace crates (10 active)**: `actix-files`, `actix-http`,
  `actix-http-test`, `actix-multipart`, `actix-multipart-derive`,
  `actix-router`, `actix-test`, `actix-web`, `actix-web-codegen`, `awc`.
  (`actix-web-actors` still has a `C-web-actors` label in `.github/labeler.yml`
  but is not in `Cargo.toml` workspace members.)
- **Changelog config**: `.release-plz.toml` sets `changelog_update = false`.
  Changelogs are updated manually in `<crate>/CHANGES.md` under `## Unreleased`
  (13/13 sampled user-facing merged PRs updated `CHANGES.md`).
- **Formatting**: `.rustfmt.toml` uses nightly-only options
  (`group_imports = "StdExternalCrate"`, `imports_granularity = "Crate"`). Run
  `cargo +nightly fmt`.
- **Clippy**: `.clippy.toml` disallows single-letter `e` error bindings,
  `std::cell::RefCell::default()`, and `std::rc::Rc::default()`. CI denies
  `clippy::todo` and `clippy::dbg_macro`.
- **Workflow edits**: Managed by `gh actions-lock` and checked by `zizmor` in
  `.github/workflows/lint.yml`.
- **Semver check**: `.github/workflows/semver-checks.yml` runs
  `cargo semver-checks --workspace --release-type=patch --baseline-rev <base>`
  and exits `0` even on `status=100` (semver bump needed). Always read the step
  summary.
- **Benchmarks**: `.github/workflows/bench.yml` builds `cargo codspeed` for
  `actix-http`, `actix-router`, and `actix-web` (walltime + memory).
- **README sync**: `just update-readmes` syncs `actix-files`, `actix-http-test`,
  `actix-router`, `actix-multipart`, and `actix-test` via `cargo rdme --force`.
- **Open milestone**: `actix-web v5.0` (used for breaking PRs).

---

## 2. Full Label Reference

### Semver Labels (Manual — Top of Dropdown)
- `A-semver--none` — No crate release needed (note **double hyphen**).
  Examples: `#4439` (docs), `#4447` (RFC links), `#4482` (`Debug` output),
  `#4483` (internal refactor), `#4500` (CI), `#4521`/`#4529` (benchmarks),
  `#4526`/`#4549` (tests).
- `A-semver-patch` — Backward-compatible fix or perf improvement.
  Examples: `#4440`, `#4443`, `#4444`, `#4464`, `#4471`, `#4473`, `#4474`,
  `#4503`, `#4508`, `#4558`, `#4564`.
- `A-semver-minor` — Backward-compatible feature / new public API / additive
  behavior. Examples: `#4446` (`cookies-0_18`), `#4457` (asterisk target),
  `#4476`, `#4478`, `#4520`, `#4522`, `#4532`, `#4541`, `#4547`.
- `A-semver-major` — Breaks public API. Examples: `#2996` (drops `Send`/`Sync`),
  `#3336` (breaking `cookie` bump), `#4392` (`feat(web)!:`), `#4523`
  (`biscotti`).

### Crate Labels (Auto-Applied by `actions/labeler`)
Renamed from `A-*` to `C-*` in `#4500`.
`C-awc`, `C-files`, `C-http`, `C-http-test`, `C-multipart`,
`C-multipart-derive`, `C-router`, `C-test`, `C-web`, `C-web-actors`,
`C-web-codegen`.

### Secondary Labels (Sparse Use)
- **Status**: `blocked`, `blocked-on-upstream`, `duplicate`,
  `needs-investigation`, `needs-repro`, `wontfix`, `N/A`, `backport-candidate`.
- **Category**: `documentation`, `performance`, `tests-and-examples`, `unsafe`,
  `UB`, `bug-upstream`, `RFC / Proposal`, `websockets`.
- **OS**: `O-linux`, `O-macos`, `O-windows`.
- **Bot/deps**: `dependencies`, `github_actions`, `rust`.
- **Legacy (do not add)**: `C-feature` (deleted), `z-legacy-improvement`.

---

## 3. Observed Triage Statistics (150-PR Sample)

- **Merges**: 111 / 111 merged by `robjtede`.
- **Labeling split**: `github-actions` handles `C-*` (116 events); `robjtede`
  primarily adds `A-semver-*` (96 of 143 label events: 43 patch, 22 minor,
  17 major, 14 none) and missing `C-*`.
- **Review states**: 48 `APPROVED`, 21 `COMMENTED`, 3 `CHANGES_REQUESTED`.
- **Merged without `A-semver-*`**: 26 (2025–2026) — almost entirely Dependabot
  bumps, CI tweaks (`#4531`), and example chores (`#4557`).

---

## 4. Concrete PR Precedents

| Pattern | PR(s) | What Rob Did |
| :--- | :--- | :--- |
| Out-of-scope protocol | `#4534` -> `#4546` | Verified FastCGI worked outside `actix-web` (all 19 tests passing), closed warmly suggesting a separate crate, and offered to expose the one missing hook (`AppConfig::new`). |
| Blunt / redundant API | `#4429` | Asked what cases `format_log` handles better than existing `custom_request_replace`. |
| Split safe fix from design | `#4394` -> `#4401` | Extracted the immediately releasable GOAWAY fix; left connection max-age open for design. |
| Split into PR stack | `#4179`, `#4424` | Closed and rebuilt as stacked PRs (`#4278→#4280`, stack `#4542`), keeping attribution. |
| Shared helper & RFC rigor | `#4424` | Caught lossy UTF-8 ETag decoding, `trim()` stripping Unicode whitespace, `CacheControl` quote round-trip, and overstated PR description claim. |
| RFC cross-check | `#4295` | Verified RFC 6455 §4.4 vs RFC 9110, required `Upgrade` + `Connection` headers on 426, and posted a bulleted conclusion. |
| MSRV ~1 year hold | `#4419` | Held PR because Rust 1.93 was under a year old (and current dep already lacked the soundness issue). |
| Auto trait breakage | `#2996` -> `#3075` | Refused dropping `Send`/`Sync` on `Compress` for v4; extracted a non-breaking subset PR. |
| Perf bench-first | `#4518` -> `#4521`, `#4529` | Requested benchmarks (with fully qualified names) in a separate PR first to record CodSpeed diff. |
| Microbench skepticism | `#4404` | Questioned threshold where 1 extra capacity byte triggered copying the whole chunk, favoring isolated benchmarks over real workloads. |
| Non-blocking test cleanup | `#4238` | Explicitly labeled test-consolidation suggestions as non-blocking; preferred sync Rust tests when no async runtime is needed. |
| Minimal API preference | `#4312` | Left a 1-line queue note, then merged because it was self-contained and added zero API surface. |
| Fork edit / undraft blocked | `#4228`, `#2996` | Applied commit directly via cherry-pick with attribution when unable to undraft, or asked author to enable maintainer edits. |
| Hands-on finishing touches | `#4564`, `#4558`, `#4508`, `#4464` | Pushed small commits (merging `main`, avoiding `.to_lowercase()` alloc, tightening tests, using Tokio local runtime) directly to PR branch before squash-merging. |
| Title cleanup | `#4536` | Renamed `fix/opaque entity tags` -> `fix(web): preserve opaque bytes in entity tags`. |
