# Verification: COD-16 Set and filter tasks by priority

## Status

- **Result: PASS after one fix. Application checks passed on the first run. The workflow validator failed once (the orchestrator's own session file named the `copilot` branch), was fixed, and re-ran with exit 0 (see Failures and blockers).**
- **Source:** COD-16 (https://neerajkumarepam.atlassian.net/browse/COD-16). Inputs: `output/requirements.md`, `output/impl-plan.md` (approved 2026-12-22; IP-1, IP-3, IP-8), `output/code-review.md` (F-2).
- **Supersedes:** the COD-15 verification that was in this file. It remains in git history.
- **Executed:** 2026-12-22 on Windows 11, Node v24.19.0, Git Bash shell (PowerShell was used only for port checks). Run from `C:\Repos\EpamTestRepo\task-tracker-lite` unless stated.
- **Code state verified:** the working tree as it was when run (nothing committed). Changed files under `task-tracker-lite/`: `README.md`, `RUNBOOK_LOCAL_DEPLOY.md`, `backend/src/app.js`, `e2e/tests/tasks.spec.js`, `frontend/src/App.jsx`, and new `backend/migrations/002_add_task_priority.sql`. No source file was edited by this verification.
- **Not done (not authorized):** commit, push, PR, Jira/Confluence write, deployment.
- **Code-review follow-up:** `output/code-review.md` lists F-1 to F-4 as "Fix". The developer applied them before this verification run began, so the 15 e2e tests below ran against the post-fix tree. The orchestrator's re-check of those fixes is recorded in `output/code-review.md` (Re-review).

## Environment and safety

- Ports 3000 and 5173: no listener before the run (`Get-NetTCPConnection` returned nothing). After the run only `TimeWait` entries (owning process 0) remained, which are closed connections and not listeners.
- All database work used temp files in `C:\Users\NEERAJ~1\AppData\Local\Temp` via an absolute `SQLITE_DB_PATH`. The real `backend/data/task_tracker.sqlite` was not used: SHA-256 `90e6022da1e70f65f9f8d249ca122ec851997b4bbd41b6d5409bf6cd75d561b6`, mtime `2026-09-29 17:46:01 +0530`, size 20480, identical before and after the run.
- The `sqlite3` CLI was not needed. Queries used a temp Node script that loads the project's own `sqlite3` module (read-only). All helper scripts, temp DBs, logs, and the one backend I started by hand were stopped or deleted afterward (no `cod16-*` files remain in `%TEMP%`).
- Prerequisites (Node, `node_modules`, Playwright browsers, native `sqlite3`) were all present and working. Nothing was blocked.

## Commands and observed results

| # | Command (from `task-tracker-lite/` unless noted) | Exit | Observed result | Verdict |
| --- | --- | --- | --- | --- |
| 1 | `node --check backend/src/app.js` | 0 | no output | Pass |
| 2 | `node --check backend/src/server.js`, `backend/src/db/migrate.js`, `backend/src/db/sqlite.js` | 0 each | no output | Pass |
| 3 | `node --check e2e/tests/tasks.spec.js` | 0 | no output (`App.jsx` is covered by the build, row 12) | Pass |
| 4 | `SQLITE_DB_PATH=<TEMP>\cod16-verify.sqlite` (file removed first), then `npm run migrate` | 0 | `Applied migration 001_create_tasks.sql`, `Applied migration 002_add_task_priority.sql` | Pass |
| 5 | same shell, `npm run migrate` again | 0 | only `Using SQLite database file: ...`; no "Applied" lines | Pass (idempotent) |
| 6 | query on that DB | n/a | `schema_migrations` = `001_create_tasks.sql`, `002_add_task_priority.sql`. `PRAGMA table_info(tasks)` last column: `{"name":"priority","type":"TEXT","notnull":1,"dflt_value":"'Medium'"}` | Pass |
| 7 | Legacy-row recipe, fresh `cod16-legacy.sqlite`: temp ESM script imports `src/db/sqlite.js`, runs `migrations/001_create_tasks.sql` through `run()`, creates `schema_migrations`, records `001_create_tasks.sql`, inserts `INSERT INTO tasks (title) VALUES ('Legacy task')` | 0 | Pre-migrate: `PRAGMA table_info(tasks)` has no `priority`; `schema_migrations` = `001` only | Setup OK |
| 8 | `npm run migrate` on the legacy DB | 0 | `Applied migration 002_add_task_priority.sql` only; 001 not re-applied | Pass |
| 9 | query on legacy DB | n/a | `SELECT id, title, priority FROM tasks` returns `[{"id":1,"title":"Legacy task","priority":"Medium"}]`; `PRAGMA table_info` shows `priority TEXT notnull 1 default 'Medium'`; `schema_migrations` lists 001 and 002 | Pass (FR-2, NFR-2) |
| 10 | `npm run migrate` again on the legacy DB | 0 | no "Applied" lines; row still `Medium`; `count(*)` of `schema_migrations` = 2 | Pass |
| 11 | Runner-created trigger check on the fresh DB from row 4: `SELECT name FROM sqlite_master WHERE type='trigger'` | n/a | `[]`. **`tasks_updated_at` does NOT exist** on a runner-created database | Observation (follow-up, see below) |
| 12 | `npm run build:frontend` | 0 | `vite v5.4.21`, 30 modules transformed, `dist/assets/index-Bokvr013.js 149.11 kB (gzip 47.86 kB)`, built in 967ms | Pass |
| 13 | `SQLITE_DB_PATH=<TEMP>\cod16-verify.sqlite`, `npm run test:e2e` (Playwright started its own fresh backend and frontend) | 0 | `Running 15 tests using 2 workers` ... `15 passed (27.8s)`. Failed 0, skipped 0, flaky 0 | Pass |
| 14 | F-2 checks on unmigrated DBs (see section below) | n/a | observed statuses recorded below | Pass (evidence recorded) |
| 15 | `git diff --check -- .` (in `task-tracker-lite/`) | 0 | no output | Pass |
| 16 | trailing-whitespace grep on untracked `backend/migrations/002_add_task_priority.sql` (`git diff --check` ignores untracked files; `git diff --no-index` errored on this host with `Could not access 'task-tracker-lite/nul'`) | 1 (no match) | no trailing whitespace; file is the single statement `ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium';` | Pass |
| 17 | `node .claude/scripts/validate-claude-sdlc.js` (repo root), first run | **1** | `ERROR: .claude/session/active-session.json: must not reference the GitHub/Copilot setup` | FAIL (fixed, see 17b) |
| 17b | Same command, re-run by the orchestrator after setting `activeBranch` to `null` in `.claude/session/active-session.json` | 0 | `PASS: 9 Claude agents ... session continuity files; CLAUDE.md; self-containment from .github; whitespace check.` | Pass |
| 17c | Same validator command, re-run by the orchestrator after the final session-state update (phase `pr-preparation`) | 0 | `PASS: 9 Claude agents ... whitespace check.` | Pass |
| 18 | `git diff --stat` on `package.json`, `package-lock.json`, `backend/package.json`, `frontend/package.json`, `e2e/package.json` (under `task-tracker-lite/`) | 0 | empty: no dependency change there (PC-1) | Pass |

Playwright count detail (row 13): 15 tests = 5 existing (`curd.spec.js` create/edit/delete; `tasks.spec.js` title required, create and search, filter by status, overdue highlight) + 10 new priority tests. The plan said "four existing"; there is a fifth in `curd.spec.js`. `curd.spec.js` is unmodified in git. The test run was not repeated, so flakiness was not assessed beyond this single pass.

## F-2: runbook wording on unmigrated databases

`output/code-review.md` F-2 asked whether "list/create/update fail with a generic 500" is accurate. Observed against a backend started with `node src/server.js` on temp DBs, with curl:

| Database state | Request | HTTP | Body |
| --- | --- | --- | --- |
| A: brand new, no migrations (no `tasks` table) | `GET /api/tasks?priority=All` | 500 | `INTERNAL_ERROR`, "Failed to list tasks" |
| A | `POST /api/tasks` `{"title":"x"}` | 500 | `INTERNAL_ERROR`, "Failed to create task" |
| A | `GET /api/tasks?priority=High` | 500 | `INTERNAL_ERROR`, "Failed to list tasks" |
| A | `POST` with `priority:"High"` | 500 | `INTERNAL_ERROR`, "Failed to create task" |
| B: migrated through 001 only (pre-002) | `GET /api/tasks` | 200 | `{"tasks":[{"id":1,"title":"Legacy task",...}]}`, no `priority` field |
| B | `GET /api/tasks?priority=All` | 200 | same, no `priority` field |
| B | `GET /api/tasks?priority=High` | 500 | `INTERNAL_ERROR`, "Failed to list tasks" |
| B | `POST /api/tasks` `{"title":"x"}` | 500 | `INTERNAL_ERROR`, "Failed to create task" |
| B | `PUT /api/tasks/1` `{"title":"y"}` | 500 | `INTERNAL_ERROR`, "Failed to update task" |

Conclusion: the original F-2 suspicion is confirmed for a pre-002 database (case B): the plain list still loads (200, without priority), while create, update, and `?priority=High` return 500. The current `RUNBOOK_LOCAL_DEPLOY.md` line 60 says exactly this ("create, update, and `?priority=High` filtering fail with a 500 `INTERNAL_ERROR`; the plain list may still load, without priority values"), so it matches case B. For a brand-new database with no migrations at all (case A, the literal "fresh temp DB with no migrations"), every request including the plain list returns 500. The runbook's "may still load" phrase is accurate for B only; it is not wrong, but the runbook does not distinguish A from B. Whether that needs a wording tweak is a reviewer decision.

## Requirement-to-evidence map

Test names are from the Playwright run (all 15 passed). IDs T-1..T-8c are the plan's (`output/impl-plan.md` IP-6) and are matched here by test title only; test bodies were not re-audited in this phase (that is the code review's job).

| Requirement | Evidence (observed) | Result |
| --- | --- | --- |
| FR-1 select on create, change on edit | `priority is set on create and persists after reload` (T-1); `priority can be changed when editing and persists` (T-3) | Pass |
| FR-2 default Medium; existing rows read Medium | `new task defaults to Medium priority` (T-2); `form priority resets to Medium after a successful save` (T-4); `API: priority default, update, and filter` (T-7); legacy-row recipe, rows 7-10: legacy row reads `Medium`, column `TEXT NOT NULL DEFAULT 'Medium'`, 002 applied once | Pass |
| FR-3 readable text in list | T-1 and T-3 (row cell text assertions per the plan; titles passed) | Pass (by test title) |
| FR-4 filter by Low/Medium/High, clear with All | `filter by priority and clear with All` (T-5); `API: priority default, update, and filter` (T-7); `API: invalid priority filter is rejected with 400` (T-8c) | Pass |
| FR-5 persisted, returned by API, existing search/status/due-date preserved | T-1, T-3 (persist after reload); T-6 `priority filter combines with search and status filter`; T-7; T-8a `API: invalid priority on create is rejected with 400`; T-8b `API: invalid priority on update is rejected and changes nothing`; existing `create task and search`, `filter by status`, `overdue task is highlighted` and `curd.spec.js` all passed | Pass |
| FR-6 automated tests cover create/default, update, persistence, filtering | 10 new tests, 15/15 passed, 0 failed, 0 skipped | Pass |
| NFR-1 text, not color alone | Priority is rendered as text in a table cell per the plan; verified only through the cell-text tests above (T-1, T-3) passing. No visual or screen-reader check was run | Pass (test-level only) |
| NFR-2 existing rows valid, existing behavior unchanged | Legacy-row recipe (rows 7-10); the 5 existing e2e tests passed; migration idempotent (rows 5, 10) | Pass |
| PC-1 no new dependencies | No diff in any `package.json` or lock file under `task-tracker-lite/` (row 18). Root `package.json` and `package-lock.json` show as modified in git but pre-date this work per `output/code-review.md` and were not examined here | Pass for `task-tracker-lite/` |
| PC-2 schema via new migration, no DB edit | Only `002_add_task_priority.sql` added; real DB hash and mtime unchanged | Pass |

## Failures and blockers

1. **RESOLVED: `node .claude/scripts/validate-claude-sdlc.js` first exited 1** with `ERROR: .claude/session/active-session.json: must not reference the GitHub/Copilot setup`. Cause: the orchestrator had written `"activeBranch": "feature/neeraj/copilot"` into the session file, and the branch name contains "copilot". The orchestrator set `activeBranch` to `null` (the session README also says not to record unverified branch details) and re-ran the validator: exit 0, PASS (row 17b). The validator itself was not changed.
2. No application-level failure, skip, or blocked prerequisite.

## Follow-ups (report, not fix; per the plan)

- **Missing `tasks_updated_at` trigger (DR-11): confirmed.** A runner-created database has no trigger (row 11). The migration runner executes only the first statement of a file, so the trigger in `001_create_tasks.sql` was never created. `updatedAt` therefore does not auto-update on a runner-created DB. No test asserts on `updatedAt` (per the plan). Separate story.
- **Runner executes only the first statement per migration (DR-7).** This is the same root cause, and is why migration 002 is a single statement.
- The runbook does not distinguish a brand-new unmigrated DB (everything 500) from a pre-002 DB (list loads) (see F-2).

## Not verified

- NFR-1 beyond text assertions (no color-contrast, screen-reader, or visual review).
- Browsers: only the Playwright default configured project was run.
- Behavior of the duplicate-column recovery note (DR-12): documented only, not exercised.
- The `curl` checks in the F-2 section ran against `node src/server.js`, not the Playwright-managed server.
- Repeat runs for flakiness: a single e2e pass only.

## Next action

IP-10 (changelog and PR draft) is prepared locally and the validator re-run passed (row 17c). Next is the second human gate. No commit, push, or PR is authorized.
