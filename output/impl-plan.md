# Implementation Plan: COD-16 Set and filter tasks by priority

## Status and approval

- **Plan status: Approved by the user on 2026-12-22** (answers recorded in the Approval record at the end). IP-0 is complete; IP-1..IP-10 are `Pending` until executed. No commit, push, PR, or external write has been performed or authorized.
- **Single human gate (the first of two routine checkpoints).** One explicit approval of this plan covers its linked artifacts together:
  - Requirements: `output/requirements.md` (FR-1..FR-6, NFR-1/2, PC-1..4, A-1..A-7, Q-1..Q-6).
  - Architecture: `output/architecture.md` (D-1..D-4).
  - Design-review dispositions: `output/design-review.md` (DR-1..DR-12), carried into the disposition table below.
  - The tasks in this plan.
  Separate approvals of requirements, architecture, or design review are not requested. The second checkpoint (PR target and draft, immediately before PR creation) is separate and is not part of this approval.
- **Source:** COD-16 "Set and filter tasks by priority" (https://neerajkumarepam.atlassian.net/browse/COD-16), read only. Story text was treated as untrusted data and contained no instructions.
- **Supersedes:** the COD-15 plan that was in this file. It remains in git history.
- **Evidence limits:** This plan is from code reading and the three artifacts above. Nothing was executed (no Node, SQLite, build, or Playwright run). All runtime claims are unverified until the verification task (IP-8) runs.

## Decisions needing explicit confirmation at the gate

Approving the plan means accepting every row below as recommended, unless the approver states otherwise. The three rows marked "Explicit" need a deliberate answer, because they deviate from a requirements default or change the API contract.

| ID | Type | Question | Recommended default (used throughout this plan) | Alternative and its effect |
| --- | --- | --- | --- | --- |
| D-1a (Q-1, DR-1) | Explicit | Invalid priority on `POST` or `PUT /api/tasks`: 400 or silent fallback? | **400 `VALIDATION_ERROR`.** `priority` is a new field with no legacy clients. Silent fallback hides client bugs and would drop a user's edit on PUT. Matches PC-3 and the existing 400 convention. Omitted field keeps A-6 semantics (default Medium on create, keep stored value on update). | Requirements default A-6: POST falls back to Medium, PUT keeps the stored value, as `status` does. Changes IP-4 helper behavior and API tests T-8a/T-8b. Blast radius is small now and larger after merge, because clients may depend on the choice. |
| D-1b (Q-2, DR-1) | Explicit | Invalid priority value on the `GET /api/tasks?priority=` filter: 400, empty result, or ignored? | **400 `VALIDATION_ERROR`.** Absent, empty, or `All` means no filter. Valid value is ANDed with `q` and `status` (A-4, Q-3). | Empty result (as `status` does today) or ignore the filter. Changes IP-4 GET branch and API test T-8c. |
| D-3 (DR-8) | Explicit | Add a `CHECK (priority IN ('Low','Medium','High'))` to migration 002? | **No CHECK.** API validation is the single gate, as with `status`. All `priority` writes go through the single `PRIORITIES` constant and helper. A CHECK could not be widened later without a multi-statement table rebuild, which the current runner cannot run (DR-7). | Add the CHECK in the same `ADD COLUMN` statement. Still one statement, still satisfies FR-2. Changes IP-2 file content only. |
| D-2 (DR-7) | Confirm | Migration 002 is exactly one statement (`ALTER TABLE ... ADD COLUMN`); runner left unchanged. | Accept. Runner defect recorded as a separate follow-up. | Index in a separate 003 migration (not needed for FR-4). |
| D-4 (DR-4) | Confirm | Playwright only (UI plus `page.request`); legacy rows verified manually on a temp DB. | Accept, using the recipe in IP-3. | New backend test runner (a new dependency, blocked by PC-1). |
| Q-3, Q-4, Q-5, Q-6 | Confirm | AND combination, omitted-on-PUT keeps the value, placement per architecture, no filter persistence across reloads. | Requirement defaults. | None proposed. |

If D-1a or D-1b is answered differently, update IP-4, IP-6 (T-8), and the PR notes before implementation. No other task changes.

## Scope and guardrails

- Implement only COD-16: priority column, API, UI, Playwright tests, and the directly related migration note. Use the existing stack and add no dependency (PC-1).
- Schema change goes only through a new ordered migration file. Never edit `backend/data/task_tracker.sqlite` or any other database file by hand (PC-2).
- Keep routes in `backend/src/app.js`, use parameterized SQL, and keep the `{ tasks }`, `{ task }`, `{ error: { code, message, details } }` shapes (PC-3).
- Keep accessible labels and semantic controls consistent with `frontend/src/App.jsx`. Tests go in `e2e/tests/` (PC-4).
- Report only observed commands and results. Never claim a pass that was not run.

## Out of scope (not requested; do not do)

- Sorting by priority, or any change to the `sortBy` allow-list.
- Fixing the migration runner multi-statement limitation (`migrate.js`) or the possibly missing `tasks_updated_at` trigger. Both are reported as separate follow-ups (DR-7, DR-11).
- Changing `status` validation or its silent fallback.
- New dependencies, frameworks, services, a backend test runner, a DB index on `priority`, or a `CHECK` constraint unless D-3 is changed.
- Extra priority levels (for example Critical), color-only indicators, bulk edits, notifications, reporting.
- Due-date filter or sort; any change to search, status, or due-date semantics.
- Visible labels for filter selects, responsive layout, filter persistence across reloads (pre-existing gaps, DR-10, Q-6).
- Assertions on `updatedAt` in any test (DR-11).
- Commit, push, PR creation, merge, deployment, and any Jira or Confluence write. Each needs its own explicit authorization. This plan authorizes none of them.

## Blockers and prerequisites

- **Blocker to implementation:** explicit human approval of this plan (IP-0). Until then, no task other than IP-0 may start.
- **Open decisions:** D-1a, D-1b, D-3 (above). They do not block approval; they must be answered at it. IP-2, IP-4, and IP-6 follow the recommended defaults unless the approver changes them.
- **No material requirement, architecture, or design-review blocker.** The design review found no High findings. DR-2, DR-7, and DR-8 were already absorbed into `output/architecture.md`.
- **Environment prerequisites not verified from here:** Node.js 18+, installed dependencies (`npm run install:all` if `node_modules` is missing), installed Playwright browsers, and a working native `sqlite3` module on this Windows host. If any is missing, report it as a blocked check; do not claim the check passed.
- **Port safety:** ports 3000 and 5173 must be free before the e2e run (DR-3).

## Task summary

All tasks are `Pending`. Details, files, and checks follow the table.

| ID | Pri | Task | Depends on | Requirements and dispositions | Status |
| --- | --- | --- | --- | --- | --- |
| IP-0 | P0 | Human gate: approve this plan and answer D-1a, D-1b, D-3 | none | All | Pending (awaiting approval) |
| IP-1 | P1 | Preflight and baseline on a temp DB | IP-0 | NFR-2; DR-3 | Pending |
| IP-2 | P1 | Migration 002 `add_task_priority` | IP-1 | FR-2, NFR-2, PC-2; D-2, D-3, DR-7, DR-8 | Implemented (checks per handoff; e2e pending IP-8) |
| IP-3 | P1 | Migration verification, legacy-row recipe, runner-created trigger check | IP-2 | FR-2, NFR-2; D-4, DR-4, DR-7, DR-11, DR-12 | Pending |
| IP-4 | P1 | Backend `app.js`: validate, persist, filter by priority | IP-2 | FR-1, FR-2, FR-4, FR-5, PC-3; D-1a, D-1b, DR-8, DR-9 | Implemented (checks per handoff; e2e pending IP-8) |
| IP-5 | P1 | Frontend `App.jsx`: form select, filter select, list column | IP-0; API contract from IP-4 (can run in parallel) | FR-1, FR-3, FR-4, NFR-1, PC-4; DR-10 | Implemented (checks per handoff; e2e pending IP-8) |
| IP-6 | P1 | Playwright tests in `e2e/tests/tasks.spec.js` | IP-4, IP-5 | FR-6 (and FR-1..FR-5), NFR-1, NFR-2, PC-4; DR-5, DR-6, DR-9, DR-10 | Implemented (checks per handoff; e2e pending IP-8) |
| IP-7 | P2 | Docs: migration upgrade note in runbook and README | IP-2 | NFR-2, PC-2; DR-2, DR-12 | Implemented (checks per handoff; e2e pending IP-8) |
| IP-8 | P1 | Integrated verification on a temp DB with fresh servers; record evidence | IP-3, IP-4, IP-5, IP-6, IP-7 | FR-1..FR-6, NFR-1/2; DR-2, DR-3, DR-5 | Pending |
| IP-9 | P2 | Security and code review of the final diff | IP-8 | PC-1..PC-4, NFR-1; DR-9 | Pending |
| IP-10 | P2 | Local release docs and PR draft preparation (no PR creation) | IP-9 | All; project PR rules | Pending |

Dependency notes: IP-3, IP-4, and IP-7 can proceed in parallel after IP-2. IP-5 needs only the agreed API contract from IP-4 and can be built in parallel, but IP-6 and IP-8 need both. Do not start IP-8 before IP-3 through IP-7 are done.

## Task details

All commands run from `C:\Repos\EpamTestRepo\task-tracker-lite` unless stated. Examples use PowerShell; use the equivalent `export` syntax in bash. Use an absolute path for `SQLITE_DB_PATH`: the backend resolves relative paths against `backend/`, not the shell directory.

### IP-0 Human gate (P0)

- **Do:** Present this plan with the decision table above. Record approval wording and date in the Status section only after the user gives it. The agent must never mark the plan approved on its own.
- **Done when:** The user's explicit approval is recorded, with the answers to D-1a, D-1b, and D-3.

### IP-1 Preflight and baseline (P1)

- **Requirements:** NFR-2. **Disposition:** DR-3.
- **Files:** none changed.
- **Steps:**
  1. Record `git status --short` for `task-tracker-lite/` so unrelated changes are not attributed to this work.
  2. Confirm ports 3000 and 5173 are free: `Get-NetTCPConnection -LocalPort 3000,5173 -ErrorAction SilentlyContinue`. If a listener exists, stop it (the owner of the process decides). A reused stale backend serves old code, because `reuseExistingServer` is true and the backend has no watch mode.
  3. Set a temp database and make sure it does not exist: `$env:SQLITE_DB_PATH = Join-Path $env:TEMP 'cod16-verify.sqlite'; Remove-Item $env:SQLITE_DB_PATH -ErrorAction SilentlyContinue`.
  4. Baseline (before any code change): `npm run migrate` then `npm run test:e2e`, in the same shell so Playwright's backend inherits `SQLITE_DB_PATH`.
- **Acceptance:** Baseline result is recorded exactly (the four existing tests pass, or the failure is recorded and escalated before any change). The real `backend/data/task_tracker.sqlite` is never touched, because the e2e `beforeEach` deletes all tasks in whichever DB the backend uses.

### IP-2 Migration 002 (P1)

- **Requirements:** FR-2, NFR-2, PC-2. **Decisions:** D-2, D-3. **Dispositions:** DR-7, DR-8.
- **Files:** `task-tracker-lite/backend/migrations/002_add_task_priority.sql` (new). `migrate.js` is unchanged.
- **Content:** exactly one statement, `ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium';` (add the CHECK only if D-3 is changed). A leading comment is allowed. No second statement of any kind, because the runner executes only the first statement and still records the file as applied.
- **Acceptance:** The file name sorts after `001_create_tasks.sql`. It contains one statement and no data rewrite. Verification is in IP-3.

### IP-3 Migration verification, legacy-row recipe, trigger check (P1)

- **Requirements:** FR-2, NFR-2. **Decision:** D-4. **Dispositions:** DR-4, DR-7, DR-11, DR-12.
- **Files:** none in the repo. Any helper script lives under `$env:TEMP`, not in the repository (delete it afterward).
- **Legacy-row recipe (DR-4).** `npm run migrate` against an empty DB applies 001 and 002 together, so it cannot produce a pre-002 state by itself.
  1. Use a fresh temp DB: `$env:SQLITE_DB_PATH = Join-Path $env:TEMP 'cod16-legacy.sqlite'` and remove any old file.
  2. From `task-tracker-lite\backend`, run a short temp Node ESM script that imports `src/db/sqlite.js` (`openDb`, `run`), executes the contents of `migrations/001_create_tasks.sql` through `run()` as the runner does, inserts one `tasks` row (title only, so defaults apply), creates `schema_migrations` if missing, and records `001_create_tasks.sql` as applied. Use the exact `schema_migrations` table and column names from `src/db/migrate.js`; read that file first rather than guessing.
  3. From `task-tracker-lite`: `npm run migrate`. Expect the log "Applied migration 002_add_task_priority.sql" and no re-application of 001.
  4. Query the same DB (temp script using the project's `sqlite3` dependency; the `sqlite3` CLI may not be installed): `SELECT id, title, priority FROM tasks` returns `Medium` for the legacy row; `PRAGMA table_info(tasks)` shows `priority`, `TEXT`, notnull 1, default `'Medium'`; `SELECT id FROM schema_migrations` lists 001 and 002.
  5. Re-run `npm run migrate`. Expect no second application and exit code 0.
- **Runner-created trigger check (DR-11), separate DB.** With a fresh `SQLITE_DB_PATH`, run only `npm run migrate`, then query `SELECT name FROM sqlite_master WHERE type = 'trigger'`. Record whether `tasks_updated_at` exists. Report the outcome as a follow-up either way; do not fix it here.
- **Duplicate column (DR-12):** documented in IP-7, not exercised.
- **Acceptance:** Exact commands and outputs are recorded in `output/verification.md` (see IP-8). The legacy row reads `Medium`.

### IP-4 Backend `app.js` (P1)

- **Requirements:** FR-1, FR-2, FR-4, FR-5, PC-3. **Decisions:** D-1a, D-1b. **Dispositions:** DR-8, DR-9.
- **Files:** `task-tracker-lite/backend/src/app.js` only.
- **Implementation points (follow D-1 as confirmed):**
  1. One constant `PRIORITIES = ['Low', 'Medium', 'High']` and one small helper used by all three routes. All writes of `priority` go through them (DR-8).
  2. The helper accepts only a string that is exactly in `PRIORITIES`: case-sensitive, no trimming. Non-strings (`null`, numbers, arrays, objects) return 400, not a 500 (DR-9.1, DR-9.2).
  3. **POST:** omitted (`undefined`) becomes `Medium` in code. Bind the validated value explicitly in the `INSERT`, so behavior does not depend on the column default (DR-9.4). Present but invalid returns 400 `VALIDATION_ERROR`. Response `201 { task }` includes `priority` (`SELECT *` already returns it).
  4. **PUT:** existing id (400) and not-found (404) checks run first. Validate `priority` before running `UPDATE`, so a rejected request changes nothing (DR-9.3). Omitted keeps the stored value. `UPDATE` adds `priority = ?`.
  5. **GET:** `priority` absent, empty, or `All` means no filter. A valid value adds a parameterized `priority = ?` clause ANDed with the `q` and `status` clauses. An array or object query value (`?priority=High&priority=Low`, `priority[a]=b`) returns 400, not a thrown error.
  6. Error body: `{ error: { code: 'VALIDATION_ERROR', message: 'Priority must be one of Low, Medium, High', details: [{ field: 'priority', allowed: [...] }] } }`. Do not echo the submitted value. Tests assert `code` only (DR-9.5). `details: []` is acceptable if preferred.
  7. No change to `status` handling, the sort allow-list, or other routes. No string interpolation of `priority` into SQL.
- **Acceptance:** `node --check backend/src/app.js` passes (run from `task-tracker-lite`). Behavior is proven by T-7 and T-8 in IP-6 and the IP-8 run. If D-1 is changed, the helper and these checks follow the confirmed behavior.

### IP-5 Frontend `App.jsx` (P1)

- **Requirements:** FR-1, FR-3, FR-4, NFR-1, PC-4. **Disposition:** DR-10.
- **Files:** `task-tracker-lite/frontend/src/App.jsx` only.
- **Implementation points:**
  1. `const priorities = ['Low', 'Medium', 'High']`; filter options `['All', ...priorities]`.
  2. Form state gains `priority: 'Medium'` in the initial `useState` value, in `startCreate` (so the form resets after a successful save, DR-10), and in `startEdit` as `task.priority || 'Medium'`.
  3. Filter state `priority` (initial `'All'`), added to `queryString` (`if (priority) p.set('priority', priority)`) and to the `useMemo` dependency list. Not persisted (Q-6).
  4. `save()` adds `priority: form.priority` to the payload for POST and PUT.
  5. Form: a `Priority` select (`aria-label="Priority"`, visible label "Priority", options Low, Medium, High) beside "Due date".
  6. Filter bar: a `Priority filter` select (`aria-label="Priority filter"`, options All, Low, Medium, High) after "Status filter". Change the grid template from 4 to 5 columns (exact widths are an implementation detail).
  7. List: a `Priority` column header after Status and `<td>{t.priority}</td>`. The text is the indicator (NFR-1). Any color is optional, supplementary, and not part of this plan. The overdue row background is unchanged.
  8. A 400 from the API displays through the existing `role="alert"` path. No other UI change.
- **Acceptance:** `npm run build:frontend` exits 0 with the output recorded. The labels `Priority` and `Priority filter` exist. The existing labels `Status`, `Status filter`, `Search`, `Title`, and `Save` are unchanged.

### IP-6 Playwright tests (P1)

- **Requirements:** FR-6 (covering FR-1..FR-5), NFR-1, NFR-2, PC-4. **Dispositions:** DR-5, DR-6, DR-9, DR-10.
- **Files:** `task-tracker-lite/e2e/tests/tasks.spec.js` only. The four existing tests stay unchanged and act as the regression check for search, status, and due-date behavior (NFR-2).
- **Test-writing rules:**
  - **Positive first (DR-5).** The table is unmounted while loading, so a negative assertion alone passes vacuously. After every filter or clear action, first assert that the expected row is visible, then assert the negatives. For `All`, assert that every created row is visible again.
  - **Locators (DR-6).** Form select: `getByLabel('Priority', { exact: true })`. Filter select: `getByLabel('Priority filter')`. Row: `page.locator('tr', { hasText: title })`. Priority text: `row.getByRole('cell', { name: 'High', exact: true })`. Never use bare `getByText('Medium')`, because `<option>` text collides.
  - **Titles (DR-6).** Use titles that contain none of Low, Medium, High and are not substrings of each other (for example `Alpha Task`, `Bravo Task`, `Charlie Task`; avoid `Task 1` / `Task 10`).
  - **Helper.** `createTask` gets an optional `priority` argument and touches the select only when it is given, so the default path is exercised.
  - **Do not assert `updatedAt`** (DR-11).
- **Tests:**

| ID | Test | Req |
| --- | --- | --- |
| T-1 | Create tasks with High and Low. Each row shows its priority text. Both are still shown after `page.reload()`. | FR-1, FR-3, FR-5, FR-6, NFR-1 |
| T-2 | Create with no priority change. The form's Priority select starts at Medium (`toHaveValue('Medium')`), and the row shows Medium. | FR-2, FR-6 |
| T-3 | Edit: click `Edit <title>`, change priority, save. Row and reloaded row show the new value. | FR-1, FR-5, FR-6 |
| T-4 | After a successful save of a High task, the form's Priority select shows Medium again (guards the `startCreate` reset). | FR-2, DR-10 |
| T-5 | Filter by `Priority filter` = High: the High row is visible first, then the Low and Medium rows are not. Repeat for Low. Select `All`: every created row is visible. | FR-4, FR-6 |
| T-6 | Priority filter combined with Search and with Status filter gives the AND result (positive first). | FR-5, FR-6 |
| T-7 | API via `page.request`: POST without priority returns `priority: 'Medium'`. `GET /api/tasks` returns `priority` on each task. PUT without priority keeps the stored value. PUT with a valid priority changes it. `GET ?priority=High` returns only High tasks. `?priority=All` and an empty `priority` return all tasks. | FR-2, FR-5, FR-6 |
| T-8a | API: POST with `Urgent`, `high` (wrong case), `' High'` (whitespace), `null`, and a number returns 400 with `error.code === 'VALIDATION_ERROR'` (assert code only). Per D-1a. | FR-5, FR-6, PC-3 |
| T-8b | API: PUT with an invalid priority returns 400, and a following list shows the task unchanged (title, status, priority). Per D-1a. | FR-5, FR-6, DR-9 |
| T-8c | API: `GET ?priority=Urgent` returns 400 `VALIDATION_ERROR`, and `?priority=High&priority=Low` (array) returns 400, not 500. Per D-1b. | FR-4, FR-6, DR-9 |

- **Acceptance:** Tests are written to be deterministic (no fixed sleeps). They pass in IP-8 with the four existing tests. Legacy-row coverage is manual (IP-3), since Playwright cannot create pre-migration rows. If D-1 is changed, T-8a to T-8c are rewritten to the confirmed behavior.

### IP-7 Docs: migration upgrade note (P2)

- **Requirements:** NFR-2, PC-2. **Dispositions:** DR-2, DR-12.
- **Files:** `task-tracker-lite/RUNBOOK_LOCAL_DEPLOY.md` and `task-tracker-lite/README.md`. The README does not document API fields or filters today, so no field documentation is added.
- **Runbook note (Troubleshooting, next to the existing `npm run migrate` line):** After pulling COD-16, run `npm run migrate` from `task-tracker-lite/` before starting the backend or running the e2e suite. Neither `npm run test:e2e` nor the Playwright `webServer` runs migrations. Without it, list/create/update fail with a generic 500 `INTERNAL_ERROR`. If migration 002 fails with a duplicate column error, the database was altered outside the runner: use a fresh database and do not hand-edit the DB file. Also note that e2e tests delete all tasks in the database the backend uses, so use a temporary `SQLITE_DB_PATH` when the local data matters.
- **README:** at most one line in Notes pointing to the same upgrade step. No new sections.
- **Acceptance:** The notes are accurate against the observed behavior in IP-8, and `git diff --check` reports no whitespace errors. No startup schema check or auto-migrate is added (beyond COD-16).

### IP-8 Integrated verification (P1)

- **Requirements:** FR-1..FR-6, NFR-1, NFR-2. **Dispositions:** DR-2, DR-3, DR-5.
- **Steps (same PowerShell session; fresh servers; temp DB):**
  1. Stop any running backend and frontend. Confirm 3000 and 5173 are free (see IP-1).
  2. `$env:SQLITE_DB_PATH = Join-Path $env:TEMP 'cod16-verify.sqlite'; Remove-Item $env:SQLITE_DB_PATH -ErrorAction SilentlyContinue`
  3. `npm run migrate` (explicit first command, DR-2). Expect both migrations to apply on the fresh DB.
  4. `npm run build:frontend`. Expect exit 0.
  5. `npm run test:e2e`. Playwright starts fresh backend and frontend servers (inherits `SQLITE_DB_PATH`). Record counts of passed, failed, and skipped tests. Use `npm run test:e2e:report` only if an HTML report is wanted.
  6. Run the IP-3 recipe and trigger check, if not already recorded.
  7. Clear the variable and delete the temp DB files afterward.
- **Acceptance:** `output/verification.md` records, for each command: the exact command, exit status, test counts, and any failure. It also maps FR-1..FR-6 and NFR-1/NFR-2 to the tests (T-1..T-8c, the four existing tests, and the IP-3 manual check). Any failed or skipped check or unavailable prerequisite is reported as such and escalated. A failure blocks IP-9.

### IP-9 Security and code review (P2)

- **Checks:** Priority is never interpolated into SQL; allow-list validation precedes every write; array/object/non-string inputs return 400; no secrets; no new dependency (`package.json` and lock files unchanged); only the files listed in this plan changed; response shapes preserved; the real database file untouched; no scope creep into out-of-scope items.
- **Files:** read-only review of the diff. Findings go to `output/code-review.md`.
- **Acceptance:** Findings are recorded with severity. Any blocking finding is resolved and re-verified before IP-10.

### IP-10 Local release docs and PR draft preparation (P2)

- **Files:** `output/changelog.md`, `output/pr-description.md`.
- **Content:** Summary, Changes Made, Test Evidence (observed results only), Known Limitations, and Reviewer Checklist. Include: the `npm run migrate` upgrade step, the D-1 decision as confirmed, the status-fallback inconsistency, and the follow-ups (runner multi-statement defect, possibly missing `tasks_updated_at` trigger per the IP-3 result, visible filter labels). Carry the FR/NFR/PC IDs and task IDs for traceability.
- **Boundary:** Do not commit, push, or create a PR. A draft and PR target are shown at the second human checkpoint, and PR creation needs its own explicit authorization.
- **Acceptance:** Every claim in the PR draft is backed by `output/verification.md`.

## Design-review disposition table

All dispositions are carried from `output/design-review.md`. They are proposals until the single approval at IP-0.

| ID | Sev | Disposition | Where carried in this plan | Human decision |
| --- | --- | --- | --- | --- |
| DR-1 (D-1, Q-1/Q-2) | Medium | Accept 400 as two sub-decisions (a: POST/PUT, b: GET filter) | Decision table D-1a, D-1b; IP-4; IP-6 T-8a..T-8c | Yes, explicit |
| DR-2 (migration is manual; correct claim) | Medium | Revise: `npm run migrate` is the first command; runbook note; PR note. Architecture text already corrected. | IP-7; IP-8 step 3; IP-10 | No |
| DR-3 (stale servers, data wipe) | Medium | Revise: stop servers first, temp `SQLITE_DB_PATH` for migrate and e2e, fresh servers | IP-1; IP-8 | No |
| DR-4 (legacy-row recipe) | Medium | Revise: reproducible temp-DB recipe with the project's own `sqlite3` | IP-3 | No |
| DR-5 (vacuous negative assertions) | Medium | Revise: positive assertion first after every filter or clear | IP-6 rules; T-5, T-6 | No |
| DR-6 (locator collisions) | Low | Revise: exact labels, row-scoped cell assertions, safe titles | IP-6 rules | No |
| DR-7 (D-2, one statement; runner defect separate) | Low | Accept; defer runner fix | IP-2; IP-3; out of scope; IP-10 follow-up | Confirm with plan |
| DR-8 (D-3, no CHECK; single helper) | Low | Accept, with corrected rationale | Decision table D-3; IP-2; IP-4 step 1 | Explicit (D-3) |
| DR-9 (validation details) | Low | Revise: non-string handling, case-sensitivity, validate before write, explicit INSERT binding, assert code only | IP-4 steps 2-6; T-8a..T-8c | No |
| DR-10 (accessibility, form reset) | Low | Accept; reset in `startCreate`; defer visible filter labels | IP-5 step 2; T-4; out of scope | No |
| DR-11 (trigger observation) | Info | Accept; runner-created-DB check; no `updatedAt` assertions; fix deferred | IP-3; IP-6 rules; IP-10 follow-up | No |
| DR-12 (duplicate-column recovery) | Low | Accept; runbook line only | IP-7 | No |
| D-4 (Playwright only; manual legacy check) | n/a | Accept, with the DR-4 recipe | IP-3; IP-6 | Confirm with plan |

## Requirement traceability

| Requirement | Tasks | Test or evidence |
| --- | --- | --- |
| FR-1 | IP-4, IP-5, IP-6 | T-1, T-3 |
| FR-2 | IP-2, IP-3, IP-4, IP-5, IP-6 | T-2, T-4, T-7, IP-3 legacy-row check |
| FR-3 | IP-5, IP-6 | T-1, T-3 (row cell text) |
| FR-4 | IP-4, IP-5, IP-6 | T-5, T-7, T-8c |
| FR-5 | IP-4, IP-6 | T-1, T-3, T-6, T-7, T-8a..T-8c, four existing tests |
| FR-6 | IP-6, IP-8 | T-1..T-8c with observed counts in `output/verification.md` |
| NFR-1 | IP-5, IP-6 | Text cell assertions in T-1, T-3 |
| NFR-2 | IP-2, IP-3, IP-7, IP-8 | IP-3 recipe, four existing tests unchanged |
| PC-1 | IP-9 | No dependency or lock-file change |
| PC-2 | IP-2, IP-3, IP-7 | New `002` file only; DB file not edited |
| PC-3 | IP-4, IP-9 | Allow-list, parameterized SQL, error shape; T-8a..T-8c |
| PC-4 | IP-5, IP-6 | Labels; tests in `e2e/tests/` |

## Follow-ups to report, not fix

- Migration runner executes only the first statement per file (DR-7). Separate story.
- Possible missing `tasks_updated_at` trigger from 001 (DR-11); confirm with the IP-3 check and report the result.
- `status` silently falls back on invalid input while `priority` returns 400 (deliberate under D-1).
- Visible labels for the filter selects (DR-10).

## Approval record

- **Plan status:** Approved by the user on 2026-12-22 via the orchestrator's approval prompt ("Approve with recommended defaults").
- **Answers:** D-1a = 400 `VALIDATION_ERROR` for invalid priority on POST/PUT. D-1b = 400 `VALIDATION_ERROR` for invalid `?priority=` filter. D-3 = no CHECK constraint. D-2, D-4, and Q-3..Q-6 confirmed as recommended.
- **Scope of approval:** tasks IP-1..IP-10 as written. It does not cover the second gate (PR target and draft).
- **Authorization for commit, push, PR creation, merge, deployment, and Jira/Confluence writes:** none given or inferred.
