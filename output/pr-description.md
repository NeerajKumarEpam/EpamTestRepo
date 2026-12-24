# COD-17: Add labels to tasks

**Jira:** https://neerajkumarepam.atlassian.net/browse/COD-17 (parent epic COD-1)
**Proposed PR target (for the second gate):** repo `NeerajKumarEpam/EpamTestRepo`, base `main`, head a new dedicated branch cut from `origin/main`, proposed name `feature/neeraj/COD-17-task-labels`, title "COD-17: Add labels to tasks". The branch would contain only the five `task-tracker-lite/` files listed below. Status: target and draft approved at gate 2 on 2026-12-24. The local branch exists with one commit (`24e3b94`, five files). It is not pushed and no PR exists; push and PR creation each need separate user authorization. This text is the PR body and is not itself committed.

## Summary

Users can add and remove free-text labels on a task when creating or editing it, see them as text in a new Labels column, and filter the task list by one label alongside Search, Status filter, and Priority filter (FR-1, FR-2, FR-3). Labels live in a new `task_labels` table created by migration 003, so existing tasks are untouched and read as having no labels (NFR-1). Run `npm run migrate` before starting the backend or the e2e suite.

## Changes Made

Files under `task-tracker-lite/` (the COD-17 change):

- `backend/migrations/003_create_task_labels.sql` (new): one `CREATE TABLE IF NOT EXISTS task_labels` statement, primary key (`taskId`, `labelKey`). One statement because the runner executes only the first (FR-2, NFR-1, PC-2; IP-2, D-1).
- `backend/src/app.js`: label normalization and validation (trim, 30 code points, 10 unique labels, no control or invisible formatting characters, case-insensitive de-duplication keeping the first spelling); labels written with the task in one `BEGIN IMMEDIATE` transaction on POST, PUT, and DELETE; `labels` on every task response; `label` filter via a parameterized `EXISTS`; new `GET /api/labels` (FR-1..FR-3, NFR-1, PC-3; IP-4, IP-5, IP-6, D-2..D-6).
- `frontend/src/App.jsx`: chip editor in the form, "Label filter" select (option "All labels"), Labels column with a "No labels" empty state, request-order guards, and filter re-pointing after the choices reload (FR-1..FR-3, PC-4; IP-7, IP-8, D-8, DR-1..DR-3).
- `e2e/tests/tasks.spec.js`: 15 new Playwright tests T-1..T-15 and an optional `labels` argument on the `createTask` helper. The 15 existing tests are unchanged (FR-1..FR-3, NFR-1, PC-4; IP-9, D-7).
- `README.md`: one line for migration 003, the `labels` field, the `label` filter, and `GET /api/labels` (NFR-1, PC-2; IP-10).

Decisions to review (all approved at the plan gate on 2026-12-24 at the recommended defaults):

- **D-4 and its cost.** Only an absent or blank `label` means no filter. `?label=All` filters for a label named "All", and the UI option reads "All labels". The cost: `?priority=All` means no filter but `?label=All` is a label, so an API client that generalizes from `priority` silently gets a (probably empty) list.
- **Case rule.** Matching and uniqueness use JavaScript lowercase on NFC text, not full Unicode case folding ("ss" and the German sharp s do not match).
- **Limits.** 30 characters (code points) per label and 10 unique labels per task. These numbers are not in the Jira story. Invalid labels return 400 `VALIDATION_ERROR` and write nothing.
- **Testing scope.** Playwright only (D-7). There is no backend test runner and none was added (PC-1). Legacy-row and orphan-row checks were manual on a temporary database.
- `PUT` without `labels` keeps stored labels, `[]` clears, an array replaces (D-6).

Not part of this PR (they stay on the working branch or uncommitted): `output/` lifecycle artifacts, `.claude/`, the staged `.github/` deletions, and other working-tree changes. `origin/main` has no `output/` directory.

## Test Evidence

Observed 2026-12-24 on Windows 11, Node v24.19.0, from `task-tracker-lite/`, with a temp database via an absolute `SQLITE_DB_PATH`. `backend/data/` was empty before and after, so no real database was touched. Full detail: `output/verification.md`.

- `npm run migrate` on a fresh temp DB: exit 0, applied 001, 002, 003. Rerun applied nothing.
- `node --check backend/src/app.js`: exit 0.
- `npm run build:frontend`: exit 0 (vite 5.4.21, 30 modules transformed).
- `npm run test:e2e` (fresh servers started by Playwright): exit 0, 30 passed (54.6s), 0 failed, 0 skipped, 0 flaky lines. The 30 are 15 existing and 15 new (T-1..T-15). Single run only.
- `PRAGMA table_info(task_labels)` showed `taskId`, `label`, `labelKey`; `sqlite_master` showed `PRIMARY KEY (taskId, labelKey)`; `tasks` has no new column.
- Legacy-row check: a DB with only 001 and 002 and one inserted task, then `npm run migrate` (applied 003 only), then `GET /api/tasks`: the task returned with `labels: []` and priority `Medium`.
- Orphan-row check (new code path): POST with labels gave 2 `task_labels` rows, `DELETE /api/tasks/1` returned 204, then `task_labels` count 0 and `tasks` count 0.
- `git diff --check -- task-tracker-lite`: exit 0. No change to any `package.json` or lock file (PC-1).
- `node .claude/scripts/validate-claude-sdlc.js`: exit 0.
- Code review (`output/code-review.md`): no release blockers. F-1, F-2, F-6, F-9, and F-11 were fixed and re-checked by grep and by the verification run. F-7 and F-10 are optional nits and were not fixed.

Requirement traceability: FR-1 (T-1, T-3..T-6, T-12, T-13), FR-2 (T-1, T-2, T-3, T-12, legacy-row and orphan-row checks), FR-3 (T-7..T-11, T-14, T-15), NFR-1 (15 existing tests, T-2, legacy-row check), PC-1 (no manifest change), PC-2 (only `003` added), PC-3 (T-12..T-15), PC-4 (tests in `e2e/tests/`). Tasks IP-1..IP-13 are in `output/impl-plan.md`.

## Known Limitations

- **Migration is a manual prerequisite.** Neither backend start nor `npm run test:e2e` runs it. Without migration 003, list, create, update, delete, and `GET /api/labels` return a generic 500 `INTERNAL_ERROR`. A backend started before the change keeps serving old code until restarted.
- **Migration runner (follow-up, not fixed).** It executes only the first statement of each file, so 003 is one statement. A runner-created database may lack the `tasks_updated_at` trigger from 001 (unverified for this change), so `updatedAt` may not auto-update; tests do not assert it.
- **Orphan rows from old code.** Foreign keys are not enforced (`PRAGMA foreign_keys` stays off, D-6). If older code deletes a task, its `task_labels` rows remain. They are hidden because `GET /api/labels` joins to `tasks` and task ids are not reused. Only the new code path was checked.
- **F-3 (code review).** The task rows and the label hydration are two reads, not one snapshot, so a concurrent write could briefly show a row with wrong labels.
- **F-4.** An edit save sends the full `labels` array (replace semantics), so it overwrites label changes another client made during the edit.
- **F-5.** Some blank-looking characters (for example U+3164 and U+2800) pass validation and show as an empty-looking chip. Not a security issue.
- **F-8.** Untested paths: the hydration chunk loop (over 500 tasks), PUT with invalid labels on a missing id, a failed labels fetch in the UI, and a server 400 shown through `role="alert"`. T-13 packs many API cases into one test.
- **Not verified.** Visual layout of the filter grid (Search width about 318px of 948px is by calculation only), color contrast, screen-reader behavior, other browsers, test flakiness (one e2e pass), and atomicity under injected failure.
- D-4 inconsistency (`?priority=All` versus `?label=All`) and the case rule are accepted trade-offs, described above. Out of scope: label colors, management, multi-label filters, sorting by label, persisting the filter, and searching labels through `q`.
- The e2e suite deletes all tasks in the database the backend uses; use a temporary `SQLITE_DB_PATH`.

## Reviewer Checklist

- [ ] The PR diff against `main` contains exactly the five `task-tracker-lite/` files above and nothing else (no `output/`, `.claude/`, `.github/`, or root `package*.json`).
- [ ] `003_create_task_labels.sql` is a single statement and sorts after `002_add_task_priority.sql` (PC-2).
- [ ] `labels` and `label` are type-checked before any write, SQL values are bound with `?`, and the sort allow-list is unchanged (PC-3).
- [ ] Task and label writes share one transaction and DELETE removes labels explicitly (D-6).
- [ ] D-4 (`?label=All` is a label) and the case rule (JavaScript lowercase) are accepted.
- [ ] Limits of 30 characters and 10 labels are accepted as proposals, not Jira requirements.
- [ ] Labels render as text, and the form and filter controls have accessible labels (FR-2, PC-4).
- [ ] Existing rows read `labels: []` and the 15 existing tests still pass (NFR-1).
- [ ] No new dependencies (PC-1).
- [ ] Test evidence matches `output/verification.md`; the reviewer reproduces `npm run migrate` then `npm run test:e2e` on a temp `SQLITE_DB_PATH`.
- [ ] The follow-ups and limitations above (F-3, F-4, F-5, F-8, runner defect) are accepted as separate work.
- [ ] Branch creation, commit, push, and PR creation were each authorized separately by the user.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
