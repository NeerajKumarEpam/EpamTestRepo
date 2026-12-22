# COD-16: Set and filter tasks by priority

**Jira:** https://neerajkumarepam.atlassian.net/browse/COD-16 (parent epic COD-1)
**Proposed PR target (revised at the second gate):** repo `NeerajKumarEpam/EpamTestRepo`, base `main`, head a new dedicated branch cut from `main`, proposed name `feature/neeraj/COD-16-task-priority`. The branch will contain only the six `task-tracker-lite/` files listed below (verified: `task-tracker-lite/` is identical on `main` and on `feature/neeraj/copilot` HEAD, so the diff is exactly this change). This text is the PR body and is not itself committed. The branch was created from `origin/main`, committed (one commit, six files) and pushed on 2026-12-22 with the user's authorization. Status: target and draft approved at the second gate; no PR exists yet, and PR creation needs separate authorization.

## Summary

Users can set a Low, Medium, or High priority on a task when creating or editing it, see it as text in the task list, and filter the list by priority (FR-1 to FR-5). New tasks default to Medium, and existing rows read as Medium after a new migration (FR-2, NFR-2). The Playwright suite gains 10 priority tests (FR-6). Run `npm run migrate` after pulling this change.

## Changes Made

Files under `task-tracker-lite/` (the COD-16 change):

- `backend/migrations/002_add_task_priority.sql` (new): one statement, `ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium';`. It gives existing rows Medium without a data rewrite and uses a single statement because the runner executes only the first one (FR-2, NFR-2, PC-2; D-2, D-3 no CHECK).
- `backend/src/app.js`: one `PRIORITIES` constant and helper. POST binds a validated priority (default Medium). PUT validates before writing and keeps the stored value when omitted. GET filters with a parameterized `priority = ?`, ANDed with `q` and `status`. Invalid values, including non-strings and array/object query values, return 400 `VALIDATION_ERROR` (FR-1, FR-2, FR-4, FR-5, PC-3; D-1a, D-1b).
- `frontend/src/App.jsx`: "Priority" select in the form (reset to Medium after save), "Priority filter" select (All, Low, Medium, High), and a "Priority" text column (FR-1, FR-3, FR-4, NFR-1, PC-4).
- `e2e/tests/tasks.spec.js`: 10 new tests (create, default, edit, form reset, filter, combined filters, API default/update/filter, and 400 cases for create, update, and filter). The existing tests are unchanged (FR-6, NFR-2).
- `README.md`, `RUNBOOK_LOCAL_DEPLOY.md`: migration upgrade note and a warning that e2e tests delete all tasks in the database the backend uses (NFR-2, PC-2).
Not part of this PR (stay on `feature/neeraj/copilot` or uncommitted; `main` has no `output/` directory):

- `output/` lifecycle artifacts (requirements, architecture, plan, reviews, verification, changelog, this draft) and `.claude/` run logs and reports.
- Root `package.json` and `package-lock.json` (modified in the working tree before this work; not examined), `.github/`, `.gitignore`, `.env.example`, root `README.md`.

## Test Evidence

Observed 2026-12-22 on Windows 11, Node v24.19.0, from `task-tracker-lite/`, using a temp database via `SQLITE_DB_PATH`. The real `backend/data/task_tracker.sqlite` was unchanged (same SHA-256 and mtime before and after). Full detail: `output/verification.md`.

- `node --check backend/src/app.js`, `backend/src/server.js`, `backend/src/db/migrate.js`, `backend/src/db/sqlite.js`, `e2e/tests/tasks.spec.js`: exit 0 each.
- `npm run migrate` on a fresh temp DB: applied 001 and 002. A second run applied nothing. `priority` is `TEXT`, notnull 1, default `'Medium'`.
- Legacy-row check: a DB created at 001 with one row inserted, then `npm run migrate`: only 002 applied, and the row reads `Medium` (FR-2, NFR-2). A re-run applied nothing.
- `npm run build:frontend`: exit 0 (vite 5.4.21, 30 modules transformed).
- `npm run test:e2e`: 15 passed, 0 failed, 0 skipped, 0 flaky (27.8s, 2 workers). Single run only. The 15 tests are 5 existing and 10 new. The implementation plan said four existing tests, but five exist (`curd.spec.js` has one more).
- `git diff --check` in `task-tracker-lite/`: no output. No diff in any `package.json` or lock file under `task-tracker-lite/` (PC-1).
- Workflow validator `node .claude/scripts/validate-claude-sdlc.js`: failed once on the session file, fixed, re-run exit 0, and re-run again after the final session-state update: exit 0.
- Code review (`output/code-review.md`): no open Medium or higher findings and no release blockers. F-1, F-3, and F-4 were fixed and F-2 was accepted. The 15/15 run was on the post-fix tree.

## Known Limitations

- The migration runner executes only the first statement per file. For that reason 002 is one statement. A runner-created database has no `tasks_updated_at` trigger (observed), so `updatedAt` does not auto-update. Follow-up story; not fixed here.
- Migration is a manual prerequisite. Neither backend start nor `npm run test:e2e` runs it. On a pre-002 database, create, update, and `?priority=High` return 500 `INTERNAL_ERROR` while the plain list loads without priority. On a brand-new unmigrated database every request returns 500. The runbook does not distinguish these two cases.
- Inconsistent validation: `status` falls back silently on invalid input, while `priority` returns 400 (approved decision D-1).
- The filter selects have no visible labels (pre-existing; deferred).
- NFR-1 was verified at test level only (cell-text assertions). No visual, contrast, or screen-reader check was run.
- Verified on one browser configuration and one e2e run; flakiness was not assessed. The duplicate-column recovery note in the runbook was documented, not exercised.
- Out of scope: sorting by priority, other priority levels, a CHECK constraint or index, and a due-date filter.

## Reviewer Checklist

- [ ] The PR diff against `main` contains exactly the six `task-tracker-lite/` files above and nothing else (no `output/`, `.claude/`, `.github/`, or root `package*.json`).
- [ ] `002_add_task_priority.sql` is a single statement and sorts after `001_create_tasks.sql` (PC-2).
- [ ] `priority` is validated against the allow-list and parameterized in SQL, with 400 for invalid values (PC-3).
- [ ] The priority is visible as text in the list and the form and filter selects have labels (NFR-1, PC-4).
- [ ] Existing rows read Medium and the existing tests still pass (FR-2, NFR-2).
- [ ] No new dependencies (PC-1).
- [ ] The test evidence matches `output/verification.md` and the reviewer reproduces `npm run migrate` then `npm run test:e2e` on a temp `SQLITE_DB_PATH`.
- [ ] The follow-ups above are accepted as separate stories.
- [ ] Branch creation, commit, push, and PR creation were each authorized separately by the user.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
