# Architecture: COD-16 Set and filter tasks by priority

## Status

- **Phase:** Architecture proposal. Nothing here is approved. Approval happens once, at the combined implementation-plan gate (the first routine human checkpoint), together with the requirements and design-review dispositions.
- **Source:** COD-16 (https://neerajkumarepam.atlassian.net/browse/COD-16), as extracted in `output/requirements.md` (FR-1..FR-6, NFR-1/2, PC-1..4, A-1..A-7, Q-1..Q-6). Jira was read only. No external writes.
- **Supersedes:** the earlier COD-15 workflow architecture in this file. It remains in git history.
- **Material blockers:** None. Decisions D-1 to D-4 are proposals that need disposition at the plan gate (see Decisions).
- **Scope of this document:** design only. No code, migration, or test has been written.
- **Revision note (2026-12-22, after design review):** Minimal revision to absorb `output/design-review.md` DR-2, DR-7, and DR-8. Changes: (1) DR-2: the claim that the Playwright run "begins with `npm run migrate`" is removed. Migration is a manual step to run before starting the backend or the e2e suite, and a missing migration fails opaquely (generic 500). Edited in the Rollout bullet, the Test strategy commands, and risk row 1. (2) DR-7: the D-2 runner-limitation wording now states it is code-reading evidence that was not executed, and that the runner defect is tracked separately. (3) DR-8: the D-3 rationale now rests on the runner limitation. Decisions D-1..D-4, scope, and requirements are unchanged. Other review findings (DR-1, DR-3..DR-6, DR-9..DR-12) are plan-level and are carried by the implementation plan. This revision is still a proposal and is not human-approved.

## Goals and non-goals

**Goals**

- G-1: Store a Low, Medium, or High priority per task, defaulting to Medium, with existing rows valid and reading as Medium. (FR-1, FR-2, FR-5, NFR-2)
- G-2: Let users set priority on create and edit, see it as readable text in the list, and filter by it with a clear option. (FR-1, FR-3, FR-4, NFR-1)
- G-3: Preserve search, status, sort, and due-date behavior. (FR-5, NFR-2, A-7)
- G-4: Cover creation, default, update, persistence, and filtering with Playwright tests. (FR-6)
- G-5: Use only the current stack and add no dependencies. (PC-1)

**Non-goals** (from requirements "Out of scope")

- Sorting by priority, extra levels (for example Critical), per-user priorities, color-only indicators, bulk edits, notifications, reporting.
- Any change to `status` validation or the `sortBy` allow-list.
- Due-date filtering or sorting.
- Backend unit/API test harness, DB index on `priority`, filter persistence across reloads (Q-6), committing, pushing, deployment, PR creation.

## Verified current state

Verified directly in the repository on 2026-12-22 (the requirements survey did not list the migrations directory).

- `task-tracker-lite/backend/migrations/` contains exactly one file, `001_create_tasks.sql`. The new migration is `002_...`.
- `backend/src/db/migrate.js` applies `*.sql` files in sorted filename order, wraps each in `BEGIN`/`COMMIT`, and records the filename in `schema_migrations`. It executes each file with one `run()` call, which wraps `sqlite3.Database#run`.
- `backend/src/app.js` holds all routes. `GET /api/tasks` builds a `WHERE` from `q` and `status` with parameters. POST and PUT use `SELECT *` for responses, so a new column is returned with no extra work.
- `frontend/src/App.jsx` is a single component. The form is shared by create and edit. The filter bar is a 4-column CSS grid. The list is a table.
- `e2e/tests/tasks.spec.js` uses exact label locators, row-scoped locators (`tr` with `hasText`), and API clearing in `beforeEach`. `e2e/playwright.config.js` starts backend (3000) and frontend (5173) with `reuseExistingServer`.
- The servers do not run migrations on start. The e2e tests use whichever SQLite file `backend/data/task_tracker.sqlite` holds (override: `SQLITE_DB_PATH`).

**Observation to carry into the plan (not a COD-16 change):** `sqlite3.Database#run` compiles only the first statement in a string. `001_create_tasks.sql` has a `CREATE TABLE` followed by a `CREATE TRIGGER`, so the `tasks_updated_at` trigger is probably never created through this runner. I did not confirm this against the database. COD-16 must not depend on that trigger, and the new migration must contain exactly one SQL statement (see D-2).

## Components and responsibilities

| Component | File | Responsibility for COD-16 | Req |
| --- | --- | --- | --- |
| Migration 002 | `backend/migrations/002_add_task_priority.sql` (new) | Add the `priority` column with a safe default. One statement only. | FR-2, NFR-2, PC-2 |
| Migration runner | `backend/src/db/migrate.js` (unchanged) | Applies 002 once, transactionally, and records it. | PC-2 |
| Tasks API | `backend/src/app.js` (edit) | Validate, persist, and filter by priority. Keep response shapes. | FR-1, FR-2, FR-4, FR-5, PC-3 |
| React UI | `frontend/src/App.jsx` (edit) | Priority form select, filter select, list column. All as text. | FR-1, FR-3, FR-4, NFR-1, PC-4 |
| E2E tests | `e2e/tests/tasks.spec.js` (edit) | UI and API-level coverage through Playwright. | FR-6, PC-4 |
| Docs | `task-tracker-lite/README.md` (only if it documents API fields or filters; check at implementation) | Keep docs in step with behavior. | Project rules |

## Data and control flow

```mermaid
flowchart LR
  subgraph Browser
    UI["App.jsx<br/>form Priority select<br/>Priority filter select<br/>Priority column"]
  end
  subgraph Backend["Express app.js (port 3000)"]
    VAL["validatePriority()<br/>Low / Medium / High"]
    RT["POST / PUT / GET /api/tasks"]
  end
  subgraph Store["SQLite"]
    MIG["migrations/002_add_task_priority.sql"]
    TBL[("tasks.priority<br/>TEXT NOT NULL DEFAULT 'Medium'")]
  end
  E2E["Playwright tests<br/>UI + page.request"]

  UI -- "JSON body priority / query priority" --> RT
  RT --> VAL
  VAL -- "invalid: 400 VALIDATION_ERROR" --> UI
  VAL -- "valid: parameterized SQL" --> TBL
  TBL -- "SELECT * rows incl. priority" --> RT
  RT -- "{ task } / { tasks }" --> UI
  MIG -- "npm run migrate (one-time)" --> TBL
  E2E -- "drives" --> UI
  E2E -- "asserts API contract" --> RT
```

Flows

1. **Create (FR-1, FR-2).** The form holds `priority` (initial `Medium`). `save()` sends it in the POST body. The API validates it if present, inserts it, and returns `{ task }` with `priority`. If a client omits the field, the column default gives Medium (the INSERT omits the column or binds `'Medium'`).
2. **Edit (FR-1, FR-5).** `startEdit` loads `task.priority || 'Medium'` into the form. PUT validates the field if present. If the field is omitted, the stored value is kept.
3. **Filter (FR-4, FR-5).** The `Priority filter` select feeds `queryString`. `GET /api/tasks?priority=High` adds `AND priority = ?` next to the existing `q` and `status` clauses. Selecting `All` clears the filter.
4. **Legacy rows (FR-2, NFR-2).** Migration 002 gives every pre-existing row `'Medium'` through the column default. No data rewrite is needed.

## Design details

### 1. Migration (FR-2, NFR-2, PC-2)

New file `backend/migrations/002_add_task_priority.sql`. It sorts after `001_...` and is picked up by the existing runner with no runner change.

```sql
ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium';
```

- **SQLite `ALTER TABLE ADD COLUMN` limits.** The new column must have a constant default if it is `NOT NULL`, which `'Medium'` is. SQLite fills existing rows from the default without rewriting data. The statement cannot rename or change the column later (changing a constraint needs a table rebuild), and it cannot add a non-constant default.
- **One statement only (D-2).** The runner runs each file with a single `sqlite3 run()` call. By node-sqlite3's documented behavior, `Database#run` prepares and executes only the first statement and ignores the rest. This is code-reading evidence, not an executed result. A second statement (for example an index) would be dropped silently while `schema_migrations` still records the file as applied, which is the worst failure mode. A header comment in the file is acceptable, but no second statement. After migration, verify with `PRAGMA table_info(tasks)`. The runner is left unchanged, because changing shared infrastructure is outside COD-16. The runner defect is recorded as a separate follow-up. No index is proposed: the table is small and local, and an index is not needed for FR-4.
- **Atomicity.** The runner wraps the file in a transaction and records it in `schema_migrations`, so a failure leaves nothing half applied, and reruns are no-ops.
- **CHECK constraint (D-3).** Proposed: omit it. `status` has no CHECK in 001, and the API is the single enforcement point. SQLite allows `CHECK` in `ADD COLUMN` and would validate it against existing rows (all `'Medium'`, so it would pass). The stronger reason to omit it: widening a CHECK later needs a table rebuild (create, copy, drop, rename), which is multiple statements. Given the runner limitation in D-2, that rebuild cannot be expressed in this runner today, so a CHECK would turn a future extra level (Critical is explicitly out of scope) into a runner-fix project. The cost of no CHECK is that a direct DB edit or a future code path could store an invalid value, which would show under `All` but never under a specific filter. That risk is low in a local single-writer app. All writes of `priority` go through the single `PRIORITIES` constant and helper. Alternative: add `CHECK (priority IN ('Low','Medium','High'))` to the same statement. Either choice satisfies FR-2.
- **Rollout.** Servers do not auto-migrate. Anyone with an existing DB must run `npm run migrate` from `task-tracker-lite/` before starting the backend or running e2e tests. Neither `npm run test:e2e` nor the Playwright `webServer` runs the migration. Without it, the first query that names `priority` fails, and `app.js` returns a generic 500 `INTERNAL_ERROR` ("Failed to list tasks" or "Failed to create task"), which is an opaque failure. I propose noting this in the PR description and, if the README lists migration steps, leaving them as they are, since `npm run migrate` is already documented.
- **Do not edit** `backend/data/task_tracker.sqlite` directly (PC-2).

### 2. API contract (FR-1, FR-2, FR-4, FR-5, PC-3)

Allowed values (A-1): the exact strings `Low`, `Medium`, `High` (case-sensitive). Define one constant `PRIORITIES = ['Low', 'Medium', 'High']` in `app.js`, next to the existing inline status list, and one small helper used by all three routes.

| Route | Priority behavior | Error |
| --- | --- | --- |
| `POST /api/tasks` | Body field `priority`. Omitted (`undefined`) becomes `Medium`. If present, it must be in `PRIORITIES`. Response `201 { task }` includes `priority`. | Present but invalid (including `null`, empty string, wrong case, non-string): `400 VALIDATION_ERROR`. |
| `PUT /api/tasks/:id` | Partial update. Omitted keeps the stored value. If present, it must be in `PRIORITIES`. `UPDATE` adds `priority = ?`. Response `{ task }`. | Present but invalid: `400 VALIDATION_ERROR`. The existing id check (400) and not-found check (404) run first. |
| `GET /api/tasks` | Query `priority`. Absent, empty, or `All` means no filter. A valid value adds `priority = ?` (parameterized) ANDed with `q` and `status` (A-4). Sort allow-list unchanged. | Any other value: `400 VALIDATION_ERROR`. |

Error body: `{ "error": { "code": "VALIDATION_ERROR", "message": "Priority must be one of Low, Medium, High", "details": [{ "field": "priority", "allowed": ["Low", "Medium", "High"] }] } }`. The existing code always sends `details: []`, so a `details` entry is a small, additive proposal. If the plan prefers `[]`, the message alone is enough.

**Recommendation for Q-1 (D-1): return 400 `VALIDATION_ERROR` for an invalid priority on POST and PUT. Do not fall back silently.** Rationale:

- `priority` is a new field with no legacy clients, so there is no compatibility reason to be lenient.
- Silent fallback on POST would turn a bad value into Medium and hide client bugs. On PUT it would drop the user's change without saying so.
- PC-3 requires input validation, and the project already has a 400 `VALIDATION_ERROR` convention (title, id).
- A 400 makes FR-6 testable at the API level (`page.request`).
- The UI uses a `<select>` with fixed options, so users never hit the 400 in normal use. The only difference from A-6 is invalid input. Omitted-field behavior in A-6 (default on create, keep on update) is unchanged.
- The existing silent fallback for `status` is left as is (non-goal). The inconsistency is deliberate and recorded as a risk.

For Q-2, Q-3, and Q-4, I propose the requirement defaults: `priority=Low|Medium|High`, empty or `All` means no filter, AND combination, and omitted-on-PUT keeps the stored value. An invalid filter value returns 400 for the same reason as above (D-1 applies to both). The alternative, which matches `status` today, is an empty result.

### 3. Frontend (FR-1, FR-3, FR-4, NFR-1, PC-4)

All changes are in `App.jsx`, with labels that follow the existing pattern.

- **Constants.** `const priorities = ['Low', 'Medium', 'High']`. The filter options are `['All', ...priorities]`.
- **State.** Add `priority` (filter, initial `'All'`) and extend the form state with `priority: 'Medium'` in the `useState` initial value, `startCreate`, and `startEdit` (`task.priority || 'Medium'`). The filter is not persisted (Q-6).
- **Query.** In `queryString`, `if (priority) p.set('priority', priority)`, as `status` does, and add `priority` to the `useMemo` dependency list. The backend treats `All` as no filter.
- **Payload.** `save()` adds `priority: form.priority` to the payload for both POST and PUT.
- **Form.** A `Priority` select (`aria-label="Priority"`, visible label text "Priority") with options Low, Medium, High. It sits beside "Due date" in the empty right cell of the existing 2-column form grid.
- **Filter bar.** A `Priority filter` select (`aria-label="Priority filter"`) with options All, Low, Medium, High, placed after "Status filter". The grid template changes from 4 to 5 columns (for example `1fr 180px 180px 180px 140px`, with the exact widths a plan detail).
- **List.** A `Priority` column header after Status, with `<td>{t.priority}</td>`. The text itself is the indicator (NFR-1). Any color is optional and out of the minimum design, and it must never be the only cue. The overdue row highlight is unchanged.
- **Accessibility (NFR-1, PC-4).** Native `<select>` elements with `aria-label` values matching the visible labels, as existing controls do. `Priority` and `Priority filter` do not collide with the existing exact-match locators `Status` and `Status filter`, because the tests use `{ exact: true }` for `Status`.
- **Errors.** A 400 from the API shows through the existing `role="alert"` path (`body.error.message`).

### 4. Test strategy (FR-6, NFR-2, PC-4)

There is no backend harness, so Playwright covers everything (PC-1, rules file). Edits go in `e2e/tests/tasks.spec.js`, and the `createTask` helper gets an optional `priority` argument. When it is omitted, the helper does not touch the select, so the default is exercised.

| Test (proposed) | Verifies | Req |
| --- | --- | --- |
| Create with High, Low: row shows the text "High" or "Low"; still shown after `page.reload()` | create, text display, persistence | FR-1, FR-3, FR-5, FR-6, NFR-1 |
| Create with no priority: the Priority select starts at Medium, and the row shows "Medium" | default | FR-2, FR-6 |
| Edit a task (click `Edit <title>`), change priority, save; row and reloaded row show the new value | update, persistence | FR-1, FR-5, FR-6 |
| Filter by `Priority filter` = High shows only High tasks; `All` restores every task; combined with Search and with Status filter gives the AND result | filter, clear, existing behavior preserved | FR-4, FR-5, FR-6 |
| API via `page.request`: POST without priority returns `priority: 'Medium'`; POST/PUT with `Urgent` returns 400 `VALIDATION_ERROR`; PUT without priority keeps the value; `GET ?priority=High` returns only High; `GET ?priority=Urgent` returns 400 | contract, Q-1 decision | FR-2, FR-5, FR-6 |

- Existing four tests stay unchanged and must still pass. They are the regression check for search, status, and due-date behavior (NFR-2, A-7).
- Use row-scoped locators (`page.locator('tr', { hasText: title })`) for priority assertions. Do not use bare `getByText('Medium')`, because `<option>` text also contains these words.
- **Legacy-row check (FR-2, NFR-2).** Playwright cannot create pre-migration rows. Verify manually and report the exact commands and output. Point `SQLITE_DB_PATH` at a temporary file, create the `tasks` table from 001, insert a row, run `npm run migrate`, and select the row. Expect `priority = 'Medium'`. This avoids touching `backend/data/task_tracker.sqlite`. Migrations must be applied explicitly before the e2e run (a README/runbook step): run `npm run migrate` first, against whichever DB the e2e backend will use.
- **Commands (from `task-tracker-lite/`):** `npm run migrate`, `npm run build:frontend`, `npm run test:e2e`. The e2e suite clears all tasks through the API in `beforeEach`, as it does today, so it empties the local dev database.

## Trust boundaries

- **Browser to API.** All input is untrusted. The API validates `priority` against an allow-list on writes and filters, and binds values with `?` placeholders (PC-3). No string interpolation of priority into SQL.
- **API to SQLite.** The runtime uses only parameterized statements. The only DDL is the reviewed migration file.
- **Source story.** COD-16 text was treated as data. It contained no instructions.
- No new credentials, services, network paths, or personal data. Nothing is exposed beyond the existing local API (CORS stays as is).

## Operational considerations

- Run `npm run migrate` once per environment before starting the new backend. It is idempotent.
- Rollback is a code revert. The extra column is harmless to old code because every query uses `SELECT *` and named columns for writes. A real column drop would need SQLite 3.35+ or a table rebuild, and is not needed.
- No new dependency, config, or env var. No performance impact is expected at local-demo scale.

## Decisions requiring disposition at the plan gate (all proposals)

| ID | Proposal | Alternative | Reqs |
| --- | --- | --- | --- |
| D-1 | Invalid priority on POST, PUT, or GET filter returns 400 `VALIDATION_ERROR` (resolves Q-1, Q-2). Omitted keeps A-6 semantics. | Silent fallback to Medium / keep existing (as `status` does); invalid filter gives an empty result. | FR-5, FR-6, PC-3 |
| D-2 | Migration 002 is exactly one statement: `ALTER TABLE ... ADD COLUMN`. No index, no second statement. | Add an index in a separate 003 migration. | FR-2, NFR-2, PC-2 |
| D-3 | No CHECK constraint on `priority`. API validation is the gate, matching `status`. | Add `CHECK (priority IN ('Low','Medium','High'))` in the same ADD COLUMN. | FR-2, PC-2 |
| D-4 | Test with Playwright only (UI plus `page.request` for API contract). Legacy rows are verified manually on a temp DB via `SQLITE_DB_PATH`. | Add a backend test runner (new dependency, not allowed by PC-1 unless the plan requires it). | FR-6, PC-1 |

Assumption status: A-1 to A-5 and A-7 are adopted as written. A-6 is adopted for omitted fields and changed for invalid values (D-1). Q-3 (AND), Q-4 (omit keeps), Q-5 (placement above), and Q-6 (no persistence) are resolved with the requirement defaults and need only confirmation.

## Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Migration not run before the new backend starts or e2e runs. | Generic 500 `INTERNAL_ERROR` on list/create/update (opaque, not a clear "no such column" message). | Migration is a manual step that must precede starting the backend or running the e2e suite. Nothing in `test:e2e` or the Playwright config runs it. It is documented in the README/runbook and the PR notes. |
| Multi-statement migration silently runs only its first statement (runner limitation). | A later statement such as an index would be skipped. | D-2: one statement per file. |
| Possible missing `tasks_updated_at` trigger from 001 (same limitation, unverified). | `updatedAt` may not change on update. Not part of COD-16. | Do not rely on it. Report it as a separate follow-up, not fixed here. |
| 400 for invalid priority differs from `status` fallback. | Inconsistent API leniency. | Deliberate (D-1) and recorded. `status` is untouched. |
| Added filter control crowds the 4-column grid. | Layout wraps or truncates. | Adjust the grid template. Check with `npm run build:frontend` and the e2e run. |
| E2E tests wipe the local dev database. | Local data loss (existing behavior). | Unchanged. Note it in test evidence. Use a temp DB for the migration check. |
| `getByText` collisions with option text in new tests. | Flaky or false-pass tests. | Row-scoped locators and exact labels. |

## Rejected alternatives

- **Integer priority (1/2/3) with label mapping.** It adds a mapping layer for no gain and diverges from the string `status` convention (A-1).
- **Separate `priorities` lookup table with a foreign key.** Over-engineered for three fixed values, and out of scope for extra levels. SQLite `ADD COLUMN` with a foreign key also needs a default of NULL.
- **Rebuild the table (create new, copy, drop, rename) to add a CHECK.** Risky for existing rows and multi-statement, which the runner cannot execute. Unneeded.
- **Nullable column with `COALESCE(priority, 'Medium')` at read time.** Spreads the default into every query and weakens the integrity that `NOT NULL DEFAULT` gives for free.
- **Client-side filtering of the loaded list.** It would bypass the API (FR-5 requires API-level filtering) and break consistency with the other filters.
- **Color-coded priority only.** Violates NFR-1. Color may supplement the text later.
- **Priority sort option.** Explicitly out of scope.
- **Adding a backend test framework.** Violates PC-1 without an approved plan requirement.

## Traceability

| Requirement | Design element | Section |
| --- | --- | --- |
| FR-1 | Form Priority select, payload, POST/PUT validation | Design 2, 3 |
| FR-2 | `NOT NULL DEFAULT 'Medium'`, default on create, legacy-row check | Design 1, 2, 4 |
| FR-3 | Priority column showing text | Design 3 |
| FR-4 | `priority` query param, Priority filter with All | Design 2, 3 |
| FR-5 | `SELECT *` returns the field, AND with `q`/`status`, regression tests | Design 2, 4 |
| FR-6 | Test table, API-level tests through `page.request` | Design 4 |
| NFR-1 | Text in list, labeled native selects | Design 3 |
| NFR-2 | Default-based migration, unchanged existing tests | Design 1, 4 |
| PC-1 | No new dependency, Playwright only | Design 4, D-4 |
| PC-2 | New `002` file, no DB file edits, single statement | Design 1, D-2, D-3 |
| PC-3 | Allow-list validation, parameterized SQL, existing response shapes | Design 2, Trust boundaries |
| PC-4 | Accessible labels, tests in `e2e/tests/` | Design 3, 4 |

## Approval status

- **Architecture:** Proposed only. No separate architecture approval is requested.
- **Next:** Design review, then the implementation plan. The combined plan approval (covering requirements, this architecture, and the design-review dispositions) is the first routine human checkpoint, before any code is written.
- **Authorization for writes, commits, PRs, and deployment:** None given or inferred.
