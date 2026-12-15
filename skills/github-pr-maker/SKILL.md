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
[documentation](../documentation/SKILL.md) skill with concrete engineering
proofs and a strict human approval gate.

---

## 1. PR Authoring Pipeline (Top-Down)

Follow these steps in order before you draft or submit a PR:

1. Load [documentation/SKILL.md](../documentation/SKILL.md) for all ASD-STE100 prose and grounding rules.
2. Check the branch diff against the target base (`git diff <base>...HEAD`).
3. Check the repository for `.github/PULL_REQUEST_TEMPLATE.md` and `CONTRIBUTING.md`.
4. Run relevant unit tests, race checks, linters, and benchmarks on the current commit.
5. Classify the PR as one type: Bug Fix, Performance Improvement, Feature, or Refactor.
6. Draft the title, summary, concrete proof, and verification block in ASD-STE100 prose.
7. Run the Verification Gate in Section 4 on the draft.
8. Show the complete draft (target repository, base branch, head branch, title, and body) to the user.
9. Ask for explicit approval via the two-option review gate before any mutating `gh` command.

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
- `<symbol>`: <what changed and why it resolves the problem>.

## Proof / Benchmarks
<!-- One line only: from X to Y, plus the tool or command that measured it. Delete if not applicable. -->

## Verification
<!-- Exact commands run on the final commit and their observed results. -->
- `<command>` — PASS
```

### How to Explain Changes (Structured & Coupled)
Keep the PR narrative tightly coupled so a reviewer traces every line of diff back to one clear reason:

1. **Couple Cause -> Change -> Proof 1-to-1**: Every bullet under `Changes` must tie directly to a defect or bottleneck in `Problem / Motivation` and a check in `Verification`. Never leave orphan changes unexplained.
2. **Order Top-Down by Call Flow, Not File Alphabet**: Start at the entry point or public boundary, then move to the coordinator, leaf helper, and tests.
3. **Pair Symbol + Concrete Effect**: Name the exact symbol and state its runtime result. Never write vague file summaries (for example, `Updated buffered.go`).
4. **Group Related Edits Together**: Bundle tightly linked edits under one bullet (for example, one new field and its four write sites) instead of five repetitive bullets.
5. **Enforce Single-Scope Coupling**: One PR solves one cohesive problem. If an edit does not connect to the stated problem, split it into a separate PR.
6. **Omit Raw File Paths**: Never list raw file paths or filenames in PR prose—reviewers already see changed files in the diff. Refer to functions, types, and symbols directly. If a repository template explicitly requires commit permalinks, link the symbol name (for example, `[store.Enqueue](...)`) instead of printing paths.
7. **Keep Benchmarks to One Line**: Do not paste large tables or deep profiler dumps. Write one line stating how numbers moved from X to Y and which tool measured it.
8. **Use Natural Headings**: Never print internal labels like `(Top-Down)` in PR headings.

### ASD-STE100 Prose Caps
Follow [documentation/SKILL.md](../documentation/SKILL.md) as the authoritative prose standard. Quick caps:

| Element | Rule / Limit |
| :--- | :--- |
| **Procedural sentence** | Max **20 words**, 1 action per sentence, imperative verb first. |
| **Descriptive sentence** | Max **25 words**, active voice. |
| **Paragraph length** | Max **6 sentences**, 1 topic per paragraph. |
| **Noun cluster** | Max **3 nouns** in a row (break longer groups with `of`, `for`, `with`, or hyphens). |
| **Banned grammar** | Zero semicolons (`;`), zero `-ing` progressive verbs, zero perfect tenses (`has`/`have`/`had`). |
| **Jargon** | Use less jargon—prefer plain words first. If a technical term is needed, explain it inline in `()` on first use. |

### Hard Evidence Rules
* Report only commands, tests, and benchmarks that actually ran on the final commit.
* Never invent issue links, profiler numbers, or test outcomes.
* Never pad the PR body with AI disclaimers, marketing language, or unrequested tutorials.
* Keep every bullet tight so a maintainer can read the full PR in under 30 seconds.

---

## 3. Human Review Gate & Submission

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

## 4. Verification Gate (Before Output)

* [ ] Diff matches `git diff <base>...HEAD` with zero unverified claims?
* [ ] Repository PR template checked first (and used verbatim if present; Base PR Template used only as fallback)?
* [ ] Changes explained top-down by call flow, pairing exact symbols with concrete runtime effects (zero raw file paths in prose)?
* [ ] Every change coupled 1-to-1 to a stated problem and a verification step (zero orphan edits)?
* [ ] Procedural sentences <= 20 words and descriptive sentences <= 25 words?
* [ ] Zero semicolons (`;`), zero `-ing` progressive verbs, zero perfect tenses, active voice used?
* [ ] Noun clusters <= 3 words (or broken cleanly with prepositions/hyphens)?
* [ ] Exact commands, test results, and benchmark tables copied from real runs on final commit?
* [ ] Zero PII, zero AI meta-chatter, and `CAUTION` placed before submission steps?
* [ ] Human review gate (`Submit` / `Review from me`) queued before any mutating `gh` command?
