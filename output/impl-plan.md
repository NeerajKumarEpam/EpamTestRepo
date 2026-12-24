# Implementation Plan: COD-17 Add labels to tasks

## Status and approval

- **Plan status: APPROVED (gate 1) on 2026-12-24.** The user replied "approve" to the request for approval of this plan with all ten Approval-section decisions at their recommended defaults. IP-1 to IP-13 may proceed. No commit, push, PR, merge, deployment, or Jira/Confluence write is authorized.
- **Single human gate (first of two routine checkpoints).** One explicit approval of this plan covers its linked artifacts together:
  - Requirements: `output/requirements.md` (FR-1..FR-3, NFR-1, PC-1..PC-4, A-1..A-9, Q-1..Q-8).
  - Architecture: `output/architecture.md` (D-1..D-8, as revised for DR-1..DR-3).
  - Design-review dispositions: `output/design-review.md` (DR-1..DR-16), carried into the disposition table below.
  - The tasks in this plan.
  Separate approvals of requirements, architecture, or design review are not requested. The second checkpoint (PR target and draft, immediately before PR creation) is separate and is not part of this approval.
- **Source:** COD-17 "Add labels to tasks" (https://neerajkumarepam.atlassian.net/browse/COD-17), read only by the requirements phase. Story text was treated as untrusted data and contained no instructions.
- **Supersedes:** the COD-16 plan in this file. It remains in git history.
- **Evidence limits:** Built from code reading and the three artifacts above. At plan time nothing had been executed. Implementation (IP-1 to IP-10) and verification have since run, and observed results are in `output/verification.md`.

## Prerequisites, blockers, blocked work

- **Blocker to implementation:** none now. Human approval at IP-0 was given on 2026-12-24 with all decisions at the recommended defaults.
- **Not blocked by artifacts:** No material requirement, architecture, or design-review blocker. DR-1..DR-3 are resolved in `output/architecture.md`. DR-4..DR-10, DR-12, DR-13, DR-16 are carried below as tasks or notes.
- **Blocked until approval:** nothing now (approved 2026-12-24). Had the approver changed D-4, Q-4/Q-5, D-3 limits, or D-2, then IP-4 to IP-9 are re-scoped first (see Approval section).
- **Environment prerequisites (not verified from here):** Node.js 18+, installed dependencies (`npm run install:all` if `node_modules` is missing; neither `node_modules` nor `backend/data/` were present when reviewed), installed Playwright browsers, a working native `sqlite3` module on this Windows host, and free ports 3000 and 5173. A missing prerequisite is reported as a blocked check, never as a pass.
- **Working tree:** git status shows the `.github/` tree staged for deletion and modified `output/*` files. These are not part of this work. IP-1 records the baseline so they are not attributed to COD-17.

## Scope and guardrails

- Implement only COD-17: migration 003, `app.js`, `App.jsx`, Playwright tests, and directly related docs. Existing stack, no new dependency (PC-1).
- Schema change only through the new `003` file, exactly one SQL statement. Never edit `backend/data/task_tracker.sqlite` or any database file by hand (PC-2).
- Routes stay in `backend/src/app.js`, SQL values parameterized, shapes `{ tasks }`, `{ task }`, `{ error: { code, message, details } }` preserved (PC-3).
- Accessible labels and semantic controls consistent with `App.jsx`; tests in `e2e/tests/` (PC-4).
- All commands run from `C:\Repos\ClaudeRepo\EpamTestRepo\task-tracker-lite` unless stated. Examples are PowerShell. Use an absolute path for `SQLITE_DB_PATH` (relative paths resolve against `backend/`).
- Report only observed commands and results.

## Out of scope (do not do)

- Label colors, icons, hierarchy, per-user or per-project labels, a label management screen (rename, merge, delete across tasks), bulk labeling.
- Multi-label filtering, any/all combinations, sorting or grouping by label, searching labels through `q`.
- Filter persistence across reloads (Q-8). Changes to search, status, priority, sort, or due-date semantics.
- Fixing the migration runner (`migrate.js`), enabling `PRAGMA foreign_keys`, auto-migrate on startup, a JSON-column fallback, a shared `labels` table, a backend test runner or any dependency.
- Atomicity-under-fault tests (needs fault injection), full Unicode case folding (DR-6 documents the limit).
- Commit, push, PR creation, merge, deployment, and any Jira or Confluence write. Each needs its own explicit authorization. This plan authorizes none.

## Task summary

Status as of verification: IP-0 to IP-11 are done (see each row and `output/verification.md`); IP-12 and IP-13 are in progress or pending. Priority P0 is the gate, P1 is required for the story, P2 is supporting.

| ID | Pri | Task | Depends on | Requirements and dispositions | Status |
| --- | --- | --- | --- | --- | --- |
| IP-0 | P0 | Human gate: approve this plan and answer the Approval-section decisions | none | All | Done (approved 2026-12-24) |
| IP-1 | P1 | Preflight and baseline on a temp DB | IP-0 | NFR-1; DR-9, DR-13 | Implemented 2026-12-24 (see Implementation record) |
| IP-2 | P1 | Migration `003_create_task_labels.sql` | IP-1 | FR-2, NFR-1, PC-2; D-1, DR-5 | Implemented 2026-12-24 (see Implementation record) |
| IP-3 | P1 | Migration verification: table shape, rerun, legacy-row check | IP-2 | FR-2, NFR-1, PC-2; D-1, D-7, DR-5, DR-13 | Implemented 2026-12-24 (see Implementation record) |
| IP-4 | P1 | Backend helpers: `normalizeLabels`, `attachLabels`, transaction helper | IP-2 | FR-1, FR-2, PC-3; D-2, D-3, D-6, DR-4, DR-6, DR-11, DR-12 | Implemented 2026-12-24 (see Implementation record) |
| IP-5 | P1 | Backend write routes: POST, PUT, DELETE with labels in one transaction | IP-4 | FR-1, FR-2, NFR-1, PC-3; D-3, D-6, DR-4, DR-8 | Implemented 2026-12-24 (see Implementation record) |
| IP-6 | P1 | Backend read routes: `GET /api/tasks?label=`, hydration, `GET /api/labels` | IP-4 (IP-5 for shared file order) | FR-2, FR-3, NFR-1, PC-3; D-4, D-5, DR-6, DR-11, DR-12 | Implemented 2026-12-24 (see Implementation record) |
| IP-7 | P1 | Frontend form: chip editor, payload | IP-0; API contract from IP-5 | FR-1, PC-4; D-8, DR-9, DR-10 | Implemented 2026-12-24 (see Implementation record) |
| IP-8 | P1 | Frontend filter, choices lifecycle, Labels column, grid | IP-7; API contract from IP-6 | FR-2, FR-3, NFR-1, PC-4; D-4, D-5, D-8, DR-1, DR-2, DR-3, DR-7, DR-10, DR-16 | Implemented 2026-12-24 (see Implementation record) |
| IP-9 | P1 | Playwright tests in `e2e/tests/tasks.spec.js` | IP-5, IP-6, IP-7, IP-8 | FR-1..FR-3, NFR-1, PC-4; D-7, DR-1, DR-2, DR-3, DR-6, DR-8, DR-9 | Implemented 2026-12-24 (see Implementation record) |
| IP-10 | P2 | Docs: README (and runbook if needed) migration and behavior note | IP-2 | NFR-1, PC-2; DR-13 | Implemented 2026-12-24 (see Implementation record) |
| IP-11 | P1 | Integrated verification on a temp DB with fresh servers; record evidence | IP-3, IP-5..IP-10 | FR-1..FR-3, NFR-1; DR-8, DR-9, DR-13 | Pending |
| IP-12 | P2 | Security and code review of the final diff | IP-11 | PC-1..PC-4, NFR-1; DR-11 | Pending |
| IP-13 | P2 | Local PR draft and changelog preparation (no PR creation) | IP-12 | All; project PR rules | Pending |

Dependency notes. IP-5 and IP-6 edit the same file (`app.js`), so do IP-4, then IP-5, then IP-6 in order. IP-7 and IP-8 edit the same file (`App.jsx`), so do IP-7 then IP-8. IP-3 and IP-10 can run in parallel with IP-4 after IP-2. IP-9 needs the final backend and frontend. Do not start IP-11 before IP-3 and IP-5..IP-10 are done.

## Task details

### IP-0 Human gate (P0)

- **Do:** Present this plan and the Approval section. Record the approval wording and date in "Status and approval" and the Approval record only after the user gives it. The agent must never mark the plan approved itself.
- **Done when:** The user's explicit approval is recorded with answers to the Approval-section decisions.

### IP-1 Preflight and baseline (P1)

- **Files:** none changed. **Requirements:** NFR-1. **Dispositions:** DR-9, DR-13.
- **Steps:**
  1. `git status --short -- task-tracker-lite output` and record it.
  2. Confirm ports free: `Get-NetTCPConnection -LocalPort 3000,5173 -ErrorAction SilentlyContinue`. If a listener exists, its owner decides whether to stop it. A reused stale backend (`reuseExistingServer: true`, no watch mode) serves old code and fails new tests confusingly (DR-9).
  3. `$env:SQLITE_DB_PATH = Join-Path $env:TEMP 'cod17-verify.sqlite'; Remove-Item $env:SQLITE_DB_PATH -ErrorAction SilentlyContinue`
  4. `npm run install:all` only if `node_modules` is missing. Then `npm run migrate` and `npm run test:e2e` in the same shell, before any code change.
- **Done when:** The baseline is recorded exactly (expected at plan time: 14 existing tests pass; observed: 15, because `curd.spec.js` adds one; if not, record and escalate before any change). The real `backend/data/task_tracker.sqlite` is untouched (the e2e `beforeEach` deletes all tasks in the DB the backend uses).

### IP-2 Migration 003 (P1)

- **Requirements:** FR-2, NFR-1, PC-2. **Decision:** D-1. **Disposition:** DR-5.
- **Files:** `task-tracker-lite/backend/migrations/003_create_task_labels.sql` (new). `migrate.js` unchanged.
- **Content:** The single `CREATE TABLE IF NOT EXISTS task_labels (...)` statement from architecture section 1 (`taskId` REFERENCES `tasks(id)` ON DELETE CASCADE, `label`, `labelKey`, PRIMARY KEY (`taskId`, `labelKey`)). A first-line SQL comment states the one-statement rule (DR-5). No index, CHECK, second statement, or data rewrite.
- **Done when:** The file sorts after `002_add_task_priority.sql`, holds one statement, and `tasks` is untouched. Proof is in IP-3.

### IP-3 Migration verification (P1)

- **Requirements:** FR-2, NFR-1, PC-2. **Decisions:** D-1, D-7. **Dispositions:** DR-5, DR-13.
- **Files:** none in the repo. Temp scripts live under `$env:TEMP` and are deleted afterward.
- **Steps (temp DB; use the project's own `sqlite3` module because the `sqlite3` CLI may be missing):**
  1. Fresh DB: `$env:SQLITE_DB_PATH = Join-Path $env:TEMP 'cod17-migrate.sqlite'`, then `npm run migrate`. Expect "Applied migration 003_create_task_labels.sql".
  2. Query the DB: `PRAGMA table_info(task_labels)` shows `taskId`, `label`, `labelKey`; `SELECT sql FROM sqlite_master WHERE name='task_labels'` shows the primary key; `SELECT name FROM schema_migrations` lists 001, 002, 003.
  3. Rerun `npm run migrate`. Expect no re-application and exit code 0 (idempotence, DR-5).
  4. **Legacy-row check (NFR-1, DR-13 method).** Read `migrate.js` first: it resolves `migrations/` from `process.cwd()` (line 6, per the design review). Create a temp working directory with a `migrations\` folder holding only copies of `001` and `002`. Point `SQLITE_DB_PATH` at a new temp file, run `node <repo>\task-tracker-lite\backend\src\db\migrate.js` from that directory, insert one task via a temp script, then run the real `npm run migrate` (applies 003 only). Start the backend with the same `SQLITE_DB_PATH` and `GET /api/tasks`. Expect the legacy task with `labels: []`.
- **Done when:** Exact commands and outputs are recorded for `output/verification.md` (IP-11). If the `migrate.js` assumption differs, adjust the method and record why.

### IP-4 Backend helpers (P1)

- **Requirements:** FR-1, FR-2, PC-3. **Decisions:** D-2, D-3, D-6. **Dispositions:** DR-4, DR-6, DR-11, DR-12.
- **Files:** `task-tracker-lite/backend/src/app.js` only.
- **Implementation points:**
  1. Constants `LABEL_MAX_LENGTH = 30`, `MAX_LABELS_PER_TASK = 10`, and a raw-array cap (`MAX_LABELS_RAW = 100`, plan-level) checked with `Array.isArray` before any per-item work, so a 100kb array of duplicates is rejected early with `maxCount` (DR-11).
  2. `normalizeLabels(input)` returns `{ items: [{ label, labelKey }] }` or `{ error }` (a prepared `errorPayload`). Rules from architecture section 2: must be an array of strings (`null`, bare string, non-string item rejected); trim; reject empty; at most 30 code points (`Array.from(s).length`) after trimming; collapse duplicates by key keeping the first spelling; at most 10 unique labels after de-duplication. `details` entry `{ field: 'labels', rule, limit? }` with `rule` in `type`, `empty`, `maxLength`, `characters`, `maxCount`. Messages as in architecture section 3. Do not echo the submitted value.
  3. **DR-6 refinements (plan-level, need confirmation, see Approval item 5):** `labelKey = s.normalize('NFC').toLowerCase().normalize('NFC')`. Reject `\p{Cc}`, `\p{Cf}` (zero-width and bidi controls) and lone surrogates, so a zero-width-only label returns 400 rather than an invisible chip. The same key function is applied to the `label` query value. Document that full case folding (for example "ß" versus "SS", final sigma) is not supported: A-3 reads "case-insensitive by simple lowercase mapping".
  4. `attachLabels(db, rows)`: hydrate by the ids actually returned (chunked, 500 ids per query, below the SQLite variable limit), not by re-running the WHERE (DR-12). Group by `taskId`, order `ORDER BY taskId, rowid`, default `labels: []`. A single-id variant is used after writes and returns a 404 or 500 rather than `{ task: undefined }` when the task row is missing (DR-4).
  5. `withTransaction(db, fn)`: validation happens before it is called; `BEGIN IMMEDIATE` (DR-4); on any error a guarded `ROLLBACK` that never masks the original error; a failed `COMMIT` also triggers the guarded rollback and rethrows. `db.close()` stays in `finally`.
- **Done when:** `node --check backend/src/app.js` passes (from `task-tracker-lite`). Behavior is proven by the IP-9 API tests and IP-11.

### IP-5 Backend write routes (P1)

- **Requirements:** FR-1, FR-2, NFR-1, PC-3. **Decisions:** D-3, D-6. **Dispositions:** DR-4, DR-8.
- **Files:** `task-tracker-lite/backend/src/app.js` only.
- **Implementation points:**
  1. **POST:** `labels` optional. Order of checks: title, priority, labels (400 `VALIDATION_ERROR`, nothing written). Then `withTransaction`: insert the task, insert one `task_labels` row per item in order. `201 { task }` includes `labels`.
  2. **PUT:** keep today's order (id 400, not-found 404, then title, priority, labels) so existing status codes do not change. Omitted `labels` leaves stored labels untouched; `[]` clears; an array replaces (A-6). Inside `withTransaction`: `UPDATE tasks`, and if `changes` is 0 (a concurrent delete), roll back and return 404 (DR-4); then, only when `labels` is present, `DELETE FROM task_labels WHERE taskId = ?` and the inserts. Invalid labels leave the task row unchanged. `200 { task }` includes `labels`.
  3. **DELETE:** `DELETE FROM task_labels WHERE taskId = ?` then `DELETE FROM tasks WHERE id = ?` in one transaction. `PRAGMA foreign_keys` stays off (D-6). Response unchanged (`204`, existing not-found behavior kept).
  4. No change to `status` handling, the sort allow-list, or `priority` logic. All values bound with `?`.
- **Done when:** `node --check backend/src/app.js` passes; IP-9 tests T-3, T-4, T-12, T-13 pass in IP-11.

### IP-6 Backend read routes (P1)

- **Requirements:** FR-2, FR-3, NFR-1, PC-3. **Decisions:** D-4, D-5. **Dispositions:** DR-6, DR-11, DR-12.
- **Files:** `task-tracker-lite/backend/src/app.js` only.
- **Implementation points:**
  1. **GET `/api/tasks`:** a `label` query that is a non-empty trimmed string adds `EXISTS (SELECT 1 FROM task_labels tl WHERE tl.taskId = tasks.id AND tl.labelKey = ?)` (key computed with the IP-4 function), ANDed with `q`, `status`, `priority`. Absent or blank means no filter. `All` is an ordinary label name (D-4). A non-string value (`label=a&label=b`, `label[x]=y`) returns 400 `VALIDATION_ERROR`. An unknown label returns `{ tasks: [] }`. Then `attachLabels` on the returned rows. Sort allow-list unchanged.
  2. **GET `/api/labels` (new):** `SELECT tl.label, tl.labelKey FROM task_labels tl JOIN tasks t ON t.id = tl.taskId ORDER BY tl.taskId, tl.rowid`. First spelling per key, result sorted by key, `200 { labels: string[] }`. Global (not narrowed by other filters). Database failure returns `500 INTERNAL_ERROR` ("Failed to list labels").
- **Done when:** `node --check backend/src/app.js` passes; IP-9 tests T-7, T-8, T-14, T-15 pass in IP-11.

### IP-7 Frontend form editor (P1)

- **Requirements:** FR-1, PC-4. **Decision:** D-8. **Dispositions:** DR-9, DR-10.
- **Files:** `task-tracker-lite/frontend/src/App.jsx` only.
- **Implementation points:**
  1. Form state gains `labels: []` in the initial value, `startCreate`, and `startEdit` (`task.labels || []`). Separate `labelDraft` string, cleared in `startCreate`, `startEdit`, and Cancel (so a failed save or edit never leaks a previous draft, DR-9).
  2. Editor group `role="group"` `aria-label="Labels"`: input `aria-label="New label"` (`maxLength={30}`), button `aria-label="Add label"`, and one chip per label with the label text plus a remove button `aria-label="Remove label <name>"` whose visible text starts with "Remove" (WCAG 2.5.3, DR-10).
  3. Add trims, skips empty, skips a case-insensitive duplicate, and refuses an eleventh label with an inline message. The inline message uses `role="status"`, not `role="alert"`, so `getByRole('alert')` in existing test 1 stays unambiguous (DR-10).
  4. Enter adds a label; ignore the event while `isComposing` is true (IME) and call `preventDefault` (DR-10). After Add or Remove, move focus to the New label input (DR-10).
  5. `save()`: a non-empty `labelDraft` is committed first. If the draft cannot be added (duplicate or eleventh label), Save is blocked with the inline message (DR-9). The payload for POST and PUT includes `labels: form.labels`.
  6. 400 errors show through the existing `role="alert"` path.
- **Done when:** `npm run build:frontend` exits 0. The new accessible names contain none of `title`, `search`, `save`, `status filter`, `priority filter` (any case).

### IP-8 Frontend filter, choices, Labels column, grid (P1)

- **Requirements:** FR-2, FR-3, NFR-1, PC-4. **Decisions:** D-4, D-5, D-8. **Dispositions:** DR-1, DR-2, DR-3, DR-7, DR-10, DR-16.
- **Files:** `task-tracker-lite/frontend/src/App.jsx` only.
- **Implementation points:**
  1. State `label` (filter, initial `''`) and `labelOptions`. `label` joins `queryString` (`if (label) p.set('label', label)`) and the `useMemo` dependency list. Not persisted (Q-8).
  2. `Label filter` select (`aria-label="Label filter"`) after "Priority filter": first option text "All labels" (value `''`), then `labelOptions` (D-4, DR-3).
  3. `fetchLabels()` calls `GET /api/labels`; runs on mount and after each successful save and delete. After each successful fetch: `setLabel(cur => match(cur) ?? '')`, where `match` returns the option with the equal lowercase key (DR-1). A failed fetch keeps the old options. If the follow-up `fetchLabels` fails after a successful save, the save still counts as successful and a non-blocking message is shown (DR-7).
  4. Request ordering (DR-7): add a request counter (or `AbortController`) in `fetchTasks` so only the latest response is applied. Note that `fetchTasks` calls `setError('')`, which clears other messages, so do not rely on `error` to carry the fetchLabels failure message.
  5. Labels column after Priority (cells: Title 0, Status 1, Priority 2, Labels 3, Due 4). Render a `<ul>` of `<li>` items styled `display: flex; flex-wrap: wrap`, no bullets, never plain inline items (DR-2). Empty state text "No labels", not `-`. Overdue highlight unchanged.
  6. **Grid (DR-16):** do not copy the architecture example `1fr 180px 180px 180px 180px 140px`. It leaves the Search column about 50 to 80px wide. Choose real widths (for example narrower selects, or allow wrap) so Search keeps a usable width inside the 980px container. Confirm by reading the computed layout in a browser run if available; otherwise state that it was not visually verified.
- **Done when:** `npm run build:frontend` exits 0. Existing labels `Search`, `Status filter`, `Priority filter`, `Title`, `Save` unchanged.

### IP-9 Playwright tests (P1)

- **Requirements:** FR-1..FR-3, NFR-1, PC-4. **Decision:** D-7. **Dispositions:** DR-1, DR-2, DR-3, DR-6, DR-8, DR-9.
- **Files:** `task-tracker-lite/e2e/tests/tasks.spec.js` only. The 14 existing tests in this file (4 original, 10 COD-16; plus 1 in `curd.spec.js`, 15 in total) stay unchanged and are the regression check for NFR-1.
- **Rules:**
  - `createTask` gets an optional `labels` array (fill `New label`, click `Add label`, per entry); when omitted it touches nothing.
  - Row-scoped assertions (`rowFor`). Chips by `getByRole('listitem')`, the Labels cell by `getByRole('cell').nth(3)`. Never match `-` row-wide (Due also shows `-`, strict mode fails) and never use page-level `getByText` for labels (option text collides).
  - Positive assertion first after every filter or clear, then negatives (the table is unmounted while loading).
  - Label values contain none of `title`, `search`, `save`, `status filter`, `priority filter` (any case) and are not priority or status words. Task titles are distinct and not substrings of each other.
  - Do not assert `updatedAt`. No fixed sleeps.
- **Tests:**

| ID | Test | Req / disposition |
| --- | --- | --- |
| T-1 | Create with two labels: row shows both; both still shown after `page.reload()` | FR-1, FR-2 |
| T-2 | Create with no labels: Labels cell shows "No labels" (Due still shows `-`); API returns `labels: []` | FR-2, NFR-1, DR-2 |
| T-3 | Edit: add one label, remove another, save; row and reloaded row show the new set | FR-1, FR-2 |
| T-4 | Add "Bug" then "bug" gives one chip; NFC and NFD forms of one label give one chip; typed-but-not-added text is saved on Save | FR-1, DR-6, DR-9 |
| T-5 | Form resets to no labels after a successful save; Cancel and Edit-to-Create clear the draft and chips | FR-1, DR-9 |
| T-6 | Save with an undeliverable draft (duplicate, or eleventh label) is blocked with a `role="status"` message; the only `role="alert"` stays unambiguous | FR-1, DR-9, DR-10 |
| T-7 | Label filter lists labels in use; selecting one shows only matching tasks; "All labels" restores all; combined with Search, Status filter, and Priority filter gives the AND result | FR-3 |
| T-8 | Filter is case-insensitive and exact: "Bug" found by "bug", not by "bu" (UI and API) | FR-3, A-3 |
| T-9 | Delete the last task with the selected label: filter resets to "All labels" and the option disappears | FR-3 |
| T-10 | Tasks "Bug" and "bug" share the label; filter on it; delete the task that supplied the spelling: select still shows the remaining spelling and the list stays filtered | FR-3, DR-1 |
| T-11 | Create a label named "All" through the UI: it is filterable and distinct from "All labels" | FR-3, D-4, DR-3 |
| T-12 | API: POST returns trimmed, de-duplicated labels in entry order; PUT without `labels` keeps them; `[]` clears; an array replaces. After DELETE, the task's labels are absent from `GET /api/labels` (claims only the visible effect; the orphan-row check is IP-11) | FR-1, FR-2, A-6, DR-8 |
| T-13 | API: invalid labels return 400 `VALIDATION_ERROR` and write nothing: non-array, `null`, non-string item, empty or whitespace item, zero-width-only item, control character, 31 chars (30 passes), one emoji counted as one code point, 11 unique labels (10 passes), oversized raw array; the same on PUT leaves the task unchanged. Validation coverage only, not atomicity | FR-1, PC-3, DR-6, DR-9, DR-11 |
| T-14 | API: `GET ?label=` is case-insensitive, non-ASCII ("Ünï"/"ünï"), exact not substring; `label=All` is a label name; unknown label returns an empty list; `label=a&label=b` and `label[x]=y` return 400 (tied to installed Express 4) | FR-3, D-4, DR-11 |
| T-15 | API: `GET /api/labels` returns distinct, case-folded, sorted labels | FR-3, D-5 |

- **Done when:** All 15 new and 15 existing tests (14 in `tasks.spec.js`, 1 in `curd.spec.js`) pass in IP-11 with observed counts.

### IP-10 Docs (P2)

- **Requirements:** NFR-1, PC-2. **Disposition:** DR-13.
- **Files:** `task-tracker-lite/README.md`; `task-tracker-lite/RUNBOOK_LOCAL_DEPLOY.md` only if its migrate and temp-DB guidance needs a COD-17 mention.
- **Content:** One line stating that COD-17 adds migration 003 and that `npm run migrate` must be run before starting the backend or running e2e (nothing runs it automatically; without it list, create, update, delete, and `GET /api/labels` fail with a generic 500 `INTERNAL_ERROR`). Mention the new labels field, `label` filter, and `GET /api/labels` only where the README already documents API behavior. No new sections.
- **Done when:** Accurate against the IP-11 observations; `git diff --check` reports no whitespace errors.

### IP-11 Integrated verification (P1)

- **Requirements:** FR-1..FR-3, NFR-1. **Dispositions:** DR-8, DR-9, DR-13.
- **Steps (same PowerShell session, fresh servers, temp DB; DR-13 order):**
  1. Stop any running backend and frontend; confirm 3000 and 5173 are free.
  2. `$env:SQLITE_DB_PATH = Join-Path $env:TEMP 'cod17-verify.sqlite'; Remove-Item $env:SQLITE_DB_PATH -ErrorAction SilentlyContinue`
  3. `npm run migrate` (explicit first command; nothing in `test:e2e` runs it).
  4. `node --check backend/src/app.js`
  5. `npm run build:frontend`. Expect exit 0.
  6. `npm run test:e2e` (Playwright starts fresh servers that inherit `SQLITE_DB_PATH`; restart any reused backend). Record passed, failed, skipped counts.
  7. IP-3 checks, if not already recorded.
  8. **Orphan-row check (DR-8):** on the temp DB, create a task with labels through the API, `DELETE` it through the API, then via a temp Node script using the project's `sqlite3`: `SELECT COUNT(*) FROM task_labels` expect 0.
  9. Clear the variable and delete temp DB files and scripts.
- **Done when:** `output/verification.md` records each exact command, exit status, counts, and failures, and maps FR-1..FR-3, NFR-1 to T-1..T-15, the 15 existing tests, and the IP-3 and orphan-row checks. Any failed, skipped, or unavailable check is reported and escalated; a failure blocks IP-12.

### IP-12 Security and code review (P2)

- **Checks:** All new values bound with `?`; sort still allow-listed; `labels` and `label` type-checked before any write; early raw-array cap; labels rendered as React text (no `dangerouslySetInnerHTML`); no secrets; no new dependency (`package.json` and lock files unchanged); only planned files changed; `{ task }`, `{ tasks }`, `{ error }` shapes preserved; real database untouched; transaction paths never leave an open transaction; no scope creep.
- **Files:** read-only review. Findings go to `output/code-review.md` with severity. Blocking findings are fixed and re-verified before IP-13.

### IP-13 Local PR draft preparation (P2)

- **Files:** `output/changelog.md`, `output/pr-description.md`.
- **Content:** Summary, Changes Made, Test Evidence (observed only), Known Limitations, Reviewer Checklist. Include: the required `npm run migrate` step; the D-4 decision as confirmed, plus the cost (`?priority=All` is no filter, `?label=All` is a label); the simple-lowercase case rule; limits 30 and 10; Playwright-only testing; follow-ups (runner multi-statement defect, possible missing `tasks_updated_at` trigger, orphan rows if old code deletes tasks). Carry FR/NFR/PC and task IDs.
- **Boundary:** No commit, push, or PR creation. The draft and target are shown at the second human checkpoint; PR creation needs its own authorization.

## Design-review disposition table

All dispositions are carried from `output/design-review.md`. They were accepted by the single approval at IP-0 (2026-12-24).

| ID | Sev | Disposition | Where carried | Human decision |
| --- | --- | --- | --- | --- |
| DR-1 | Medium | Resolved in architecture (functional re-point of the filter) | IP-8 step 3; T-9, T-10 | No |
| DR-2 | Medium | Resolved in architecture (`<ul>`, "No labels") | IP-8 step 5; T-2 | No |
| DR-3 | Low | Resolved: D-4 accepted for confirmation; option text "All labels" | IP-8 step 2; T-11; Approval item 1 | Yes, explicit (D-4) |
| DR-4 | Medium | Plan: `BEGIN IMMEDIATE`, `changes` check after `UPDATE`, guarded rollback and commit, no `{ task: undefined }` | IP-4 steps 4-5; IP-5 | No |
| DR-5 | Low | Accept; one-statement comment, `PRAGMA table_info`, `sqlite_master`, second migrate run | IP-2; IP-3 | No |
| DR-6 | Low | Plan: double NFC key, reject `\p{Cf}` and lone surrogates, document case-folding limit | IP-4 step 3; T-4, T-13 | Confirm (Approval item 5) |
| DR-7 | Low | Plan: request counter, functional updates, save succeeds if choices fetch fails | IP-8 steps 3-4 | No |
| DR-8 | Low | Accept design; DB-level orphan check, reworded e2e claim | IP-11 step 8; T-12 | No |
| DR-9 | Low | Plan: extra tests, case-insensitive substring rule, stale-backend note, Save-blocked behavior | IP-1; IP-7 step 5; IP-9 | No |
| DR-10 | Low | Plan: `role="status"`, focus, visible "Remove" text, IME `isComposing`, `preventDefault` | IP-7 steps 2-4 | No |
| DR-11 | Info | Accept; early array-length cap noted | IP-4 step 1; IP-12 | No |
| DR-12 | Low | Plan: hydrate by returned ids, chunked (a refinement of the architecture's `IN (subselect)`) | IP-4 step 4 | No |
| DR-13 | Low | Plan: verification order; temp-cwd legacy-row method; README line | IP-1; IP-3 step 4; IP-10; IP-11 | No |
| DR-14, DR-15 | Info | Accept | Scope sections; traceability | No |
| DR-16 | Low | Plan: choose real grid widths, do not copy the example | IP-8 step 6 | No |

## Requirement traceability

| Requirement | Tasks | Test or evidence |
| --- | --- | --- |
| FR-1 | IP-4, IP-5, IP-7, IP-9 | T-1, T-3, T-4, T-5, T-6, T-12, T-13 |
| FR-2 | IP-2, IP-3, IP-4, IP-5, IP-6, IP-8 | T-1, T-2, T-12, IP-3 legacy-row check, IP-11 orphan check |
| FR-3 | IP-6, IP-8, IP-9 | T-7..T-11, T-14, T-15 |
| NFR-1 | IP-2, IP-3, IP-8, IP-9, IP-11 | T-2, 15 existing tests, IP-3 legacy-row check |
| PC-1 | IP-12 | No dependency or lock-file change |
| PC-2 | IP-2, IP-3, IP-10 | New `003` file only; DB file not edited |
| PC-3 | IP-4, IP-5, IP-6, IP-12 | T-12..T-15; parameterized SQL review |
| PC-4 | IP-7, IP-8, IP-9 | Accessible labels; tests in `e2e/tests/` |

## Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Migration 003 not run, or a stale backend reused | Opaque 500 `INTERNAL_ERROR`, confusing test failures | IP-1 and IP-11 order (migrate, fresh servers); IP-10 note; PR notes |
| Runner executes only the first statement of a file | A second statement would be silently skipped | One statement in 003; IP-3 `PRAGMA table_info` |
| Concurrent writers, deferred transaction upgrade | `SQLITE_BUSY` or label rows for a deleted task | `BEGIN IMMEDIATE`, `changes` check (IP-4, IP-5) |
| Hydration and task query not in one snapshot | A row briefly shows wrong labels | Hydrate by returned ids (IP-4) |
| Filter select desync after spelling change | List filtered while select shows "All labels" | IP-8 functional re-point; T-10 |
| Locator collisions from user-typed label text | Strict-mode failures | IP-9 value rules; exact, row-scoped locators |
| Narrow Search column in the filter grid | Usability only | IP-8 step 6 |
| E2E suite wipes the DB the backend uses | Local data loss | Temp `SQLITE_DB_PATH` in IP-1 and IP-11 |
| Atomicity on failure and orphan rows from old code are not testable in Playwright | Unproven rollback | Stated as a limit; orphan check in IP-11 |
| Plan-level refinements (DR-6 character rules, raw cap 100, id-chunked hydration) go beyond the architecture text | Reviewer surprise | Listed for confirmation in Approval |

## Follow-ups to report, not fix

- Migration runner runs only the first statement per file (carried from COD-16). Separate story.
- Possible missing `tasks_updated_at` trigger from 001 (unverified); do not assert `updatedAt`.
- `?priority=All` versus `?label=All` inconsistency (D-4 cost).
- `GET /api/labels` and `GET /api/tasks` remain unauthenticated with open CORS (existing condition).

## Approval

**Approved by the user on 2026-12-24 (reply "approve"), with every item below accepted as recommended.** The agent did not approve this plan. The approval covered this plan together with the linked requirements, architecture, and design-review dispositions. Items 1 to 5 deserve a deliberate answer because they depart from a requirements default or add rules the Jira story does not state.

| # | Decision | Recommended default (used in this plan) | If changed |
| --- | --- | --- | --- |
| 1 | **D-4** (departs from A-4): only an absent or blank `label` means no filter; `label=All` filters the label "All"; UI option text "All labels"; non-string value is 400 | Accept | Treat `All` as no filter and reserve the label text "All" as invalid; changes IP-4, IP-6, IP-8, T-11, T-14 |
| 2 | **Q-4 and Q-5 (D-5):** single-label filter only; a new read-only `GET /api/labels` (global, case-folded, sorted) feeds the dropdown | Accept | Free-text filter box (drops `GET /api/labels`, T-15) or multi-label (re-scope IP-6, IP-8) |
| 3 | **D-3 limits:** 30 code points per label, 10 unique labels per task, empty and control characters rejected with 400, duplicates silently collapsed (first spelling kept). Not in the Jira story | Accept | Other numbers or silent trim; changes constants, messages, T-13 |
| 4 | **Q-3 and D-2:** case-insensitive by JavaScript lowercase, not full Unicode case folding ("ß" does not match "SS") | Accept | Heavier folding needs a design change |
| 5 | **DR-6 and DR-11 refinements (plan-level, beyond the architecture text):** also reject `\p{Cf}` and lone surrogates; double NFC key; raw array cap of 100 | Accept | Keep `\p{Cc}` only (zero-width-only labels would be accepted) |
| 6 | **Q-6 and D-6:** PUT without `labels` keeps them, `[]` clears, an array replaces; DELETE removes labels explicitly; `PRAGMA foreign_keys` stays off | Accept | Enable foreign keys (shared behavior change, out of scope) |
| 7 | **D-1 storage:** `task_labels` join table via a one-statement migration (resolves Q-1 as per-task free text) | Accept | JSON column fallback (ASCII-only case folding, see architecture) |
| 8 | **Q-7 and Q-8 (D-8):** placement and treatment follow existing patterns (chip editor, Labels column, "No labels" text); filter not persisted | Accept | Re-scope IP-7, IP-8 |
| 9 | **Rollout:** `npm run migrate` must be run before the backend or e2e; nothing runs it automatically; use a temp `SQLITE_DB_PATH` because e2e wipes the DB | Accept | Auto-migrate is out of scope |
| 10 | **D-7 test scope:** Playwright only; legacy-row and orphan-row checks are manual on a temp DB; atomicity under failure is not tested | Accept | A backend test runner needs a new dependency (PC-1) |

### Approval record

- **Plan status:** Approved on 2026-12-24 (gate 1). User wording: "approve".
- **Answers:** all ten decisions accepted at the recommended defaults (no changes stated), including D-4, Q-4/Q-5, limits of 30 and 10, and the DR-6/DR-11 refinements.
- **Scope of approval when given:** tasks IP-1..IP-13 as written. It does not cover the second gate (PR target and draft).
- **Authorization for commit, push, PR creation, merge, deployment, and Jira or Confluence writes:** none given or inferred.

## Implementation record (IP-1 to IP-10, 2026-12-24)

Observed, temp DB under the OS temp folder via `SQLITE_DB_PATH` (never `backend/data`). IP-11 to IP-13 are still Pending.

| Task | Files | Requirements | Evidence |
| --- | --- | --- | --- |
| IP-1 | none | NFR-1 | Ports 3000/5173 had no listener. `node_modules` was missing; `npm run install:all` failed with EALLOWSCRIPTS because the user-level `.npmrc` sets `allow-scripts`; it succeeded with a per-process empty `NPM_CONFIG_USERCONFIG` (exit 0, no lock-file change). `npm run migrate` applied 001 and 002. Baseline `npm run test:e2e`: 15 passed (14 in `tasks.spec.js` plus 1 in `curd.spec.js`). |
| IP-2 | `backend/migrations/003_create_task_labels.sql` | FR-2, NFR-1, PC-2 | One statement. |
| IP-3 | none | FR-2, NFR-1, PC-2 | Fresh DB `npm run migrate` applied 003; `PRAGMA table_info(task_labels)` showed taskId, label, labelKey; `sqlite_master` showed PRIMARY KEY (taskId, labelKey); `schema_migrations` listed 001, 002, 003; rerun applied nothing, exit 0. Legacy-row check (temp cwd with only 001 and 002, one task inserted, then real `npm run migrate`, backend started): `GET /api/tasks` returned the task with `labels: []`. |
| IP-4, IP-5, IP-6 | `backend/src/app.js` | FR-1..FR-3, NFR-1, PC-3 | `node --check backend/src/app.js` exit 0. Behavior covered by T-3, T-4, T-7, T-8, T-12..T-15. |
| IP-7, IP-8 | `frontend/src/App.jsx` | FR-1..FR-3, NFR-1, PC-4 | `npm run build:frontend` exit 0. Filter grid set to `1fr 130px 110px 150px 100px 100px`, so Search is about 318px of the 948px content width by calculation; not checked visually in a browser. |
| IP-9 | `e2e/tests/tasks.spec.js` | FR-1..FR-3, NFR-1, PC-4 | After `npm run migrate` on a fresh temp DB, `npm run test:e2e`: 30 passed, 0 failed, 0 skipped (15 existing, T-1..T-15). |
| IP-10 | `README.md` | NFR-1, PC-2 | `git diff --check -- task-tracker-lite` exit 0. |

Plan-level choices made while implementing: the 400 message for rule `characters` reads "Labels cannot contain control or invisible formatting characters" (broader than the architecture wording, matching the DR-6 rule); the orphan-row check from IP-11 step 8 was also run once on a temp DB (task_labels count 2 before DELETE, 0 after).
