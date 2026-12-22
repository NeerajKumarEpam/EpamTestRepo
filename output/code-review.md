# Code Review: COD-16 Set and filter tasks by priority

## Status and scope

**Status: Review complete (read-only, by reading code); F-1 to F-4 fixed and re-checked (see Re-review).** Written by the orchestrator from the `sdlc-code-review` result. No release blockers were found. Nothing was executed by the reviewer: `node --check`, build, and e2e were not run in this phase, so every runtime claim below is unverified until `output/verification.md`.

- **Diff reviewed:** `git diff HEAD -- task-tracker-lite` plus untracked `backend/migrations/002_add_task_priority.sql`. Base HEAD `0d53407` with working-tree changes; nothing committed.
- **Files:** `backend/migrations/002_add_task_priority.sql`, `backend/src/app.js`, `frontend/src/App.jsx`, `e2e/tests/tasks.spec.js`, `README.md`, `RUNBOOK_LOCAL_DEPLOY.md` (all under `task-tracker-lite/`).
- **Compared against:** `output/requirements.md`, `output/impl-plan.md` (approved 2026-12-22; D-1a/D-1b = 400, D-3 = no CHECK), `.claude/rules/task-tracker-lite.md`.
- **Excluded:** root `package.json` and `package-lock.json` changes pre-date this work. No dependency change exists under `task-tracker-lite/`.

## Findings

| ID | Severity | Location | Finding | Disposition |
| --- | --- | --- | --- | --- |
| F-1 | Medium (non-blocking) | `e2e/tests/tasks.spec.js` (priority + search test) | Search "Alpha" + High: the only search match is also High, so the test passes even if priority is ignored when searching. FR-5 AND with search is weakly tested. Fix: use a search term matching several tasks (for example "Task" with High), assert High rows visible first, then the Low row absent. | Fix |
| F-2 | Low | `RUNBOOK_LOCAL_DEPLOY.md` new bullet | Claim "list/create/update fail with a generic 500" is probably wrong: the UI sends `priority=All` (no clause) and `SELECT *`, so the list should still load. Create, update, and `?priority=High` would 500. Fix wording; confirm during IP-8 on an unmigrated temp DB. | Fix |
| F-3 | Low | `backend/src/app.js` GET handler | The "empty or All means no filter" rule is written twice (validation guard and `where` clause). Normalize once. Behavior is correct today. | Fix (small) |
| F-4 | Low | `e2e/tests/tasks.spec.js` T-8 tests | Missing negative cases: `?priority[a]=b` (object), PUT with `null`/number priority, POST with explicit `Low`. | Fix |
| F-5 | Info | `frontend/src/App.jsx` | Redundant `if (priority)` (state is never empty); empty-form literal duplicated; options array rebuilt each render. Filter select has no visible label (pre-existing, deferred by DR-10). | Accept, no change |
| F-6 | Info | `app.js` PUT | Validation order is id (400), not found (404), title, then priority; a rejected priority changes nothing. A request with both an invalid title and priority reports the title error only. Matches DR-9.3. | Accept |

## Checklist results

- **Correctness:** Pass by reading. `NOT NULL DEFAULT 'Medium'` makes existing rows read Medium. POST defaults to Medium with an explicit bind. PUT keeps the stored value when omitted. GET ANDs priority with `q` and `status`.
- **Security:** Pass. SQL is parameterized and `priority` is never interpolated. Strict, case-sensitive allow-list. Non-strings (array, object, null, number) get 400, not 500. The error does not echo the submitted value. No secrets, no database file edits.
- **Error handling:** Pass. `{ error: { code, message, details } }` preserved; existing 404/500 paths unchanged; the UI shows a 400 through the existing `role="alert"` path.
- **Test coverage:** Mostly pass. T-1..T-8c are present, positive-first assertions are valid (the table unmounts while loading), locators are exact and row-scoped, titles are collision-safe, no `updatedAt` assertions, and the four existing tests are unchanged. Gaps are F-1 and F-4. The legacy-row check is manual (IP-3) and unverified here.
- **Accessibility:** Pass. Priority is cell text, with no color dependence; the form select has an `aria-label` and a visible label.
- **Clarity/DRY:** Acceptable (F-3, F-5).
- **Dependency safety:** Pass. PC-1 holds.
- **Scope creep:** None found. No sorting, CHECK, index, runner, or `status` changes.

## Per-requirement result (code and test review only; runtime unverified)

| Requirement | Result |
| --- | --- |
| FR-1 | Pass (form select on create and edit; tests present) |
| FR-2 | Pass by reading; legacy-row check manual and unverified |
| FR-3 | Pass (text cell, tests assert cell text) |
| FR-4 | Pass (filter select, All clears, API clause, test present) |
| FR-5 | Pass with a weak spot (F-1) |
| FR-6 | Pass on content; execution unverified until IP-8 |
| NFR-1 | Pass |
| NFR-2 | Pass by reading; runtime unverified |
| PC-1..PC-4 | Pass |

## Release blockers

None found by reading. Conditions before release: IP-8 must run with observed results; F-1 to F-4 are fixed or knowingly accepted.

## Re-review of fixes (orchestrator, 2026-12-22)

- **F-1 fixed:** `tasks.spec.js` "priority filter combines with search and status filter" now searches "Task" (matches all three titles) with High; Alpha and Bravo are asserted visible first, then Charlie (Low) absent. Priority is now the only reason Charlie is excluded.
- **F-3 fixed:** `app.js` GET computes `priorityFilter` once (null for undefined, empty, or `All`), validates it when non-null, and reuses it in the `where` clause.
- **F-4 fixed:** tests now include `?priority[a]=b`, PUT with `Urgent`/`null`/`5`, and an explicit `Low` create.
- **F-2:** runbook bullet reworded; `output/verification.md` observed that a pre-002 database lists (200, no priority) but create, update, and `?priority=High` return 500, and a brand-new unmigrated database returns 500 for everything. The wording is accurate for the pre-002 case and does not distinguish the two; accepted as is.
- **Execution evidence:** the post-fix tree passed 15 of 15 Playwright tests, `node --check`, and the frontend build (`output/verification.md`).
- **Result:** no open Medium or higher findings; no release blockers.

## Approval and next action

Review is not approval. No commit, push, PR, or external write is authorized by it. Next: PR preparation (local documents only).
