---
name: github-pr-maker
description: >-
  Draft, audit, and submit concise GitHub Pull Requests with ASD-STE100
  Simplified Technical English, concrete before/after proof, verified test
  results, and a mandatory human review gate. Trigger when creating,
  rewriting, or preparing a GitHub PR or PR description.
---

# GitHub PR Maker Skill

Authoring and submission standard for all GitHub Pull Requests. This skill
combines **ASD-STE100 (Issue 9)** Simplified Technical English from the
`documentation` skill with concrete engineering proofs and a strict human
approval gate.

---

## 1. PR Authoring Pipeline (Top-Down)

Follow these steps in order before you draft or submit a PR:

1. Check the branch diff against the target base (`git diff <base>...HEAD`).
2. Check the repository for `.github/PULL_REQUEST_TEMPLATE.md` and `CONTRIBUTING.md`.
3. Run relevant unit tests, race checks, linters, and benchmarks on the current commit.
4. Classify the PR as one type: Bug Fix, Performance Improvement, Feature, or Refactor.
5. Draft the title, summary, concrete proof, and verification block in ASD-STE100 prose.
6. Run the Verification Gate in Section 5 on the draft.
7. Show the complete draft (target repository, base branch, head branch, title, and body) to the user.
8. Ask for explicit approval via the two-option review gate before any mutating `gh` command.

---

## 2. Structure & Prose Rules

### Title Rules
* Use imperative mood (for example, `fix(queue): settle retried requests after abandon`).
* Match the commit style of the target repository.
* Keep the title to 72 characters or fewer.
* Cut vague filler words (*improve*, *various*, *cleanup*, *misc*).

### Template Priority (Repo Template First)
1. **Check the repository first**: Look for `.github/PULL_REQUEST_TEMPLATE.md`, `.github/PULL_REQUEST_TEMPLATE/*.md`, or `PULL_REQUEST_TEMPLATE.md`.
2. **Subscribe to the repository template**: If a template exists, use its exact headings, sections, and checklists. Fill every required item instead of inventing a conflicting layout.
3. **Fallback to the Base PR Template**: If the repository has no PR template, use the base template below.

### Base PR Template (Fallback Only)

```markdown
## Summary
<!-- 1 to 3 sentences: what changes and why (active voice, <= 25 words each). -->

## Problem / Motivation
<!-- Exact file, symbol, concrete data unit, and failure chain or cost trace. -->

## Changes
<!-- Top-down vertical bullets. Each bullet pairs one concrete change with its runtime effect. -->
- `<path/file>` (`<symbol>`): <what changed and why it resolves the problem>.

## Proof / Benchmarks
<!-- Before-and-after numbers, profiler lines, or repro steps. Delete this section if not applicable. -->

## Verification
<!-- Exact commands run on the final commit and their observed results. -->
- `<command>` — PASS
```

### How to Explain Changes (Structured & Coupled)
Keep the PR narrative tightly coupled so a reviewer traces every line of diff back to one clear reason:

1. **Couple Cause -> Change -> Proof 1-to-1**: Every bullet under `Changes` must tie directly to a defect or bottleneck in `Problem / Motivation` and a check in `Verification`. Never leave orphan changes unexplained.
2. **Order Top-Down by Call Flow, Not File Alphabet**: Start at the entry point or public boundary, then move to the coordinator, leaf helper, and tests.
3. **Pair Symbol + Concrete Effect**: Name the exact file and symbol, then state the runtime result. Never write vague file summaries (for example, `Updated buffered.go`).
4. **Group Related Edits Together**: Bundle tightly linked edits under one bullet (for example, one new field and its four write sites) instead of five repetitive bullets.
5. **Enforce Single-Scope Coupling**: One PR solves one cohesive problem. If an edit does not connect to the stated problem, split it into a separate PR.

#### Concrete Before / After (Explaining Changes)
* **Before (Uncoupled File Dump):**
  * Updated `banyand/queue/buffered.go` with new fields and refactored `hold` and `take`.
  * Added some tests in `banyand/queue/buffered_test.go`.
* **After (Top-Down, Symbol-Scoped, Coupled to Cause & Proof):**
  * `banyand/queue/buffered.go` (`consume`, `holdAndReady`): Track `heldBytes` incrementally and merge `hold` and `batchReady` into one lock to remove the $O(N^2)$ scan and duplicate lock per log line.
  * `banyand/queue/buffered.go` (`take`, `deliver`): Copy batch pointers into a reusable `taking` slice, shift remaining items to index 0, and clear vacated slots to drop steady-state heap allocations to `0 B/op`.
  * `banyand/queue/buffered.go` (`deliver`): Re-check `p.abandoned` under `p.mu` before retry prepend so shutdown settles retried items instead of stranding them in `p.held`.
  * `banyand/queue/buffered_test.go`: Add `TestHeldBytesInvariant`, `TestTakeClearsAndRewindsHeld`, `TestDeliverRetryAfterAbandonSettlesKeep`, and `BenchmarkHoldAndReady`.

### ASD-STE100 Prose Caps
Apply these hard limits to all PR prose:

| Element | Rule / Limit |
| :--- | :--- |
| **Procedural sentence** | Max **20 words**, 1 action per sentence, imperative verb first. |
| **Descriptive sentence** | Max **25 words**, active voice. |
| **Paragraph length** | Max **6 sentences**, 1 topic per paragraph. |
| **Noun cluster** | Max **3 nouns** in a row (break longer groups with `of`, `for`, `with`, or hyphens). |
| **Banned grammar** | Zero semicolons (`;`), zero `-ing` progressive verbs, zero perfect tenses (`has`/`have`/`had`). |
| **Jargon** | Define specialized terms inline on first use (`TOCTOU (time-of-check to time-of-use race)`). |

### Hard Evidence Rules
* Report only commands, tests, and benchmarks that actually ran on the final commit.
* Never invent issue links, profiler numbers, or test outcomes.
* Never pad the PR body with AI disclaimers, marketing language, or unrequested tutorials.
* Keep every bullet tight so a maintainer can read the full PR in under 30 seconds.

---

## 3. Concrete Before / After Examples

### Example A — Performance Improvement PR

#### Before (Vague, Passive, Unproven, Bloated)
> **Title:** Improve buffered publisher performance and fix some issues
>
> This PR has been created to optimize the buffered publisher by making batch readiness checks much faster and reducing memory allocations. Previously, `batchReady` was iterating over the slice repeatedly; this was causing unnecessary CPU overhead and GC pressure. Some tests and a benchmark were also added to ensure everything works properly.

#### After (ASD-STE100, Concrete Trace, Exact Benchmark Table)
> **Title:** `perf(queue): track heldBytes in O(1) and rewind held slice in bufferedPublisher`
>
> #### Summary
> This PR removes an $O(N^2)$ per-batch byte scan, removes a duplicate mutex lock per event, and stops heap churn in `bufferedPublisher` (`banyand/queue/buffered.go`). It also closes a shutdown race when `abandon()` runs before a retry re-queues requests.
>
> #### Bottleneck
> Every log line popped from `p.queue` acquires `p.mu` twice (`hold()` and `batchReady()`). On each item, `batchReady()` sums `r.Bytes` across all of `p.held` from index 0:
> * For 100 small log lines (200 B each), `batchReady()` executes 4,950 loop iterations and 100 extra locks per batch.
> * `take()` slices `p.held = p.held[n:]` without a rewind, so `append()` allocates a new backing array and pins delivered `*BufferedRequest` pointers until GC runs.
>
> #### Changes
> * Add `heldBytes int64` to `bufferedPublisher` and fuse `hold()` and `batchReady()` into one lock (`holdAndReady`).
> * Reuse a scratch `taking` slice in `take()`, shift leftovers to index 0, and clear vacated slots with `clear()`.
> * Check `p.abandoned` under `p.mu` in `deliver()` before retry code prepends `keep` to `p.held`.
> * Add unit tests (`TestHeldBytesInvariant`, `TestTakeClearsAndRewindsHeld`, `TestDeliverRetryAfterAbandonSettlesKeep`) and `BenchmarkHoldAndReady`.
>
> #### Benchmark Results (`AMD Ryzen 7 6800HS`, 200 B requests)
> | `BatchCount` | Before | After | Speedup | Alloc |
> |---|---:|---:|---:|---|
> | 100 | `90.85 ns/op` | `17.07 ns/op` | 5.3x | `14 B/op` -> `0 B/op` |
> | 1000 | `678.0 ns/op` | `17.56 ns/op` | 38.6x | `18 B/op` -> `0 B/op` |
> | 4000 | `2957 ns/op` | `8.56 ns/op` | 345x | `25 B/op` -> `0 B/op` |
>
> #### Verification
> * `golangci-lint run ./banyand/queue/... ./banyand/observability/logging/...` — 0 issues
> * `go test -race -count=1 ./banyand/queue ./banyand/observability/logging` — PASS

---

### Example B — Bug Fix PR

#### Before (Blurry Cause, Missing Exact State Path)
> **Title:** Fix silent errors in queue sub
>
> There was a bug where health check errors were not being properly returned to callers, which could result in data loss when the disk gets full. Fixed the error helper call so the real status is returned now.

#### After (Direct Cause, Concrete Failure Chain, Exact Fix)
> **Title:** `fix(queue/sub): propagate CheckHealth error and status in SendResponse`
>
> #### Summary
> This PR fixes silent write loss in `banyand/queue/sub` when `CheckHealth()` rejects a batch (for example, `STATUS_DISK_FULL` or `STATUS_SERVER_BUSY`).
>
> #### Root Cause
> 1. `banyand/queue/sub/helpers.go:47` passes an empty error string (`""`) to `replyWithErrType`.
> 2. `sub.go:372` sends `SendResponse{Error: "", Status: STATUS_UNSPECIFIED}` to the publisher.
> 3. `banyand/queue/pub/batch.go:411` treats `resp.Error == ""` as success and drops the rejected write without retry or error.
>
> #### Changes
> * Call `s.replyWithErrStatus` with `le.Error()` and `le.Status()` in `banyand/queue/sub/helpers.go`.
> * Add regression test `TestCheckHealthPropagatesErrorAndStatus` in `banyand/queue/sub/sub_test.go`.
>
> #### Verification
> * `go test -race -count=1 ./banyand/queue/sub ./banyand/queue/pub` — PASS

---

## 4. Human Review Gate & Submission

> **CAUTION:** Do not execute `gh pr create`, `gh pr edit`, or any mutating `gh` command before the user approves the exact draft. Unapproved submissions publish directly to upstream repositories.

Follow this exact review loop before submission:

1. Show the target repository, base branch, head branch, PR title, and full PR body.
2. Prompt the user with `ask_question` using these exact two options:
   * `Submit`
   * `Review from me`
3. If the user selects `Review from me`, collect feedback, revise the draft, display the full revised draft, and repeat Step 2.
4. Only after the user selects `Submit`, push the branch and run `gh pr create`:
   ```bash
   gh pr create \
     --repo <owner/repo> \
     --base <base-branch> \
     --head <fork-owner:head-branch> \
     --title "<approved title>" \
     --body "<approved body>"
   ```
5. Return the created PR URL immediately.

---

## 5. Verification Gate (Before Output)

* [ ] Diff matches `git diff <base>...HEAD` with zero unverified claims?
* [ ] Repository PR template checked first (and used verbatim if present; Base PR Template used only as fallback)?
* [ ] Changes explained top-down by call flow, pairing exact file/symbol with concrete runtime effect?
* [ ] Every change coupled 1-to-1 to a stated problem and a verification step (zero orphan edits)?
* [ ] Procedural sentences <= 20 words and descriptive sentences <= 25 words?
* [ ] Zero semicolons (`;`), zero `-ing` progressive verbs, zero perfect tenses, active voice used?
* [ ] Noun clusters <= 3 words (or broken cleanly with prepositions/hyphens)?
* [ ] Exact commands, test results, and benchmark tables copied from real runs on final commit?
* [ ] Zero PII, zero AI meta-chatter, and `CAUTION` placed before submission steps?
* [ ] Human review gate (`Submit` / `Review from me`) queued before any mutating `gh` command?
