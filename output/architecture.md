# Architecture: COD-17 Add labels to tasks

## Status

- **Phase:** Architecture proposal. Nothing here is approved. Approval happens once, at the combined implementation-plan gate (the first routine human checkpoint), together with the requirements and design-review dispositions.
- **Source:** COD-17 (https://neerajkumarepam.atlassian.net/browse/COD-17), as extracted in `output/requirements.md` (FR-1..FR-3, NFR-1, PC-1..PC-4, A-1..A-9, Q-1..Q-8). Jira was read only by the requirements phase. No external writes.
- **Supersedes:** the COD-16 architecture in this file. It remains in git history.
- **Material blockers:** None. Decisions D-1 to D-8 are proposals that need disposition at the plan gate. D-4 deliberately departs from one requirements default (A-4, the literal `All` value) and is called out for that reason.
- **Scope of this document:** design only. No code, migration, or test has been written.
- **Revision (2026-12-24, design review):** minor edits for DR-1 (filter select re-pointing, section 5 "Choices fetch"), DR-2 (Labels cell markup and empty state, sections 5 and 6), and DR-3 (option text "All labels", section 5, flows 4 and 5, D-4, D-8, section 6). Decision IDs are unchanged. DR-4 to DR-15 are not addressed here and stay plan-level items.

## Goals and non-goals

**Goals**

- G-1: Let a user attach zero or more free-text labels to a task on create and edit, and remove them on edit. (FR-1, A-1, A-2)
- G-2: Persist labels and show them as readable text with each task. (FR-2, PC-4)
- G-3: Filter the task list by one label, combined with `q`, `status`, and `priority` by AND. (FR-3, A-3, A-4, A-5)
- G-4: Existing tasks stay valid and show no labels. Search, status, priority, sort, and due-date behavior is unchanged. (NFR-1)
- G-5: Bound label input with concrete limits and reject bad input with the existing 400 `VALIDATION_ERROR` shape. (A-7, Q-2, PC-3)
- G-6: Use only the current stack and add no dependencies. Cover the behavior with Playwright. (PC-1, PC-4)

**Non-goals** (from requirements "Out of scope")

- Label colors, icons, hierarchy, per-user or per-project labels, a label management screen (rename, merge, delete across tasks), bulk labeling.
- Filtering by several labels, any/all combinations, sorting or grouping by label.
- Searching label text through `q` (the `q` clause stays on title and description only).
- Persisting the filter across reloads (Q-8), Jira label sync, changing `status` or `priority` semantics.
- A backend unit test harness, enabling `PRAGMA foreign_keys` globally, or fixing the migration runner.
- Committing, pushing, deployment, PR creation.

## Verified current state

Verified directly in the repository on 2026-12-24.

- `task-tracker-lite/backend/migrations/` contains exactly two files, `001_create_tasks.sql` and `002_add_task_priority.sql`. The new migration is `003_...`.
- `backend/src/db/migrate.js` applies `*.sql` files in sorted filename order. It wraps each file in `BEGIN`/`COMMIT` and records the filename in `schema_migrations`. It executes the file with one `run()` call, which wraps `sqlite3.Database#run`.
- `backend/src/db/sqlite.js` exposes `openDb`, `run`, `all`, `get`. Every request opens its own connection with `openDb()` and closes it in `finally`. It does not set `PRAGMA foreign_keys`, so foreign keys are not enforced. The database path comes from `SQLITE_DB_PATH` or `backend/data/task_tracker.sqlite`.
- `backend/src/app.js` holds all routes. The COD-16 priority code is already present: a `PRIORITIES` constant, `priorityError()`, `isValidPriority()`, a 400 on an invalid `priority` for POST, PUT, and the GET filter, and an `AND` filter with `q` and `status`. List, create, and update return `SELECT *` rows. Delete runs a single `DELETE FROM tasks`. `errorPayload(code, message, details = [])` builds the error body. `priorityError()` already uses a non-empty `details` entry (`{ field, allowed }`).
- `frontend/src/App.jsx` is one component. Form state is `{ title, description, status, priority, dueDate }`, shared by create and edit. `save()` posts the whole payload. After a successful save, `startCreate()` resets the form and `fetchTasks()` reloads. The filter bar is a five-column grid (`1fr 180px 180px 180px 140px`) holding Search, Status filter, Priority filter, Sort by, Sort direction. The list is a table (Title, Status, Priority, Due, Created, Actions).
- `e2e/tests/tasks.spec.js` has the four original tests and the COD-16 priority tests. It uses `createTask`, `rowFor`, `apiCreate`, `apiList` helpers, and `clearTasks` through the API in `beforeEach`. Several existing locators are substring matches (`getByLabel('Title')`, `getByLabel('Search')`, `getByLabel('Status filter')`, `getByLabel('Save')`). New accessible names must not contain `Title`, `Search`, `Status filter`, or `Save`.
- README says to rerun `npm run migrate` after pulling schema changes. `RUNBOOK_LOCAL_DEPLOY.md` says the e2e tests delete all tasks in the database the backend uses, and recommends a temporary `SQLITE_DB_PATH`.

**Migration runner limitation carried from COD-16 (not a COD-17 change).** `sqlite3.Database#run` prepares only the first statement in a string. This is code-reading evidence and was not executed here. Each new migration file therefore holds exactly one SQL statement. A second statement would be skipped silently while `schema_migrations` still records the file as applied. The runner is left unchanged.

## Design summary

Labels are stored in a new child table `task_labels`, one row per (task, label). The API accepts and returns `labels` as an array of strings. The list filter is a `label` query parameter. Filter choices come from a new read-only `GET /api/labels` route that lists the labels currently in use. The UI adds a label editor to the form, a Labels column in the list, and a "Label filter" select in the filter bar.

## Components and responsibilities

| Component | File | Responsibility for COD-17 | Req |
| --- | --- | --- | --- |
| Migration 003 | `backend/migrations/003_create_task_labels.sql` (new) | Create `task_labels`. One statement. Existing `tasks` rows are untouched. | FR-2, NFR-1, PC-2 |
| Migration runner | `backend/src/db/migrate.js` (unchanged) | Applies 003 once, transactionally, and records it. | PC-2 |
| Tasks API | `backend/src/app.js` (edit) | Normalize and validate `labels`. Write labels with the task in one transaction. Attach `labels` to every task response. Add the `label` filter. Delete labels with the task. | FR-1, FR-2, FR-3, NFR-1, PC-3 |
| Labels API | `backend/src/app.js` (edit, new `GET /api/labels`) | Return the distinct labels in use for the filter choices. | FR-3, A-9, Q-5 |
| React UI | `frontend/src/App.jsx` (edit) | Label editor in the form, Labels column, Label filter select, label-choices fetch. | FR-1, FR-2, FR-3, PC-4 |
| E2E tests | `e2e/tests/tasks.spec.js` (edit) | UI and API-level coverage through Playwright. | PC-4, NFR-1 |
| Docs | `task-tracker-lite/README.md` (check at implementation; the existing "run `npm run migrate` after pulling schema changes" line already covers 003, and may need only a COD-17 mention) | Keep docs in step with behavior. | Project rules |

## Data and control flow

```mermaid
flowchart LR
  subgraph Browser
    UI["App.jsx<br/>Labels editor (form)<br/>Labels column<br/>Label filter select"]
  end
  subgraph Backend["Express app.js (port 3000)"]
    NORM["normalizeLabels()<br/>trim, dedupe by key,<br/>limits, control chars"]
    RT["POST / PUT / DELETE / GET /api/tasks"]
    LBL["GET /api/labels"]
    ATT["attachLabels()<br/>adds labels[] to rows"]
  end
  subgraph Store["SQLite"]
    MIG["migrations/003_create_task_labels.sql"]
    T[("tasks")]
    TL[("task_labels<br/>taskId, label, labelKey<br/>PK (taskId, labelKey)")]
  end
  E2E["Playwright tests<br/>UI + page.request"]

  UI -- "labels[] in JSON body / label query" --> RT
  RT --> NORM
  NORM -- "invalid: 400 VALIDATION_ERROR" --> UI
  NORM -- "valid: BEGIN, write task + labels, COMMIT" --> T
  NORM --> TL
  T --> RT
  TL --> ATT
  ATT --> RT
  RT -- "{ task } / { tasks } with labels[]" --> UI
  UI -- "filter choices" --> LBL
  TL --> LBL
  LBL -- "{ labels }" --> UI
  MIG -- "npm run migrate (one-time)" --> TL
  E2E -- "drives" --> UI
  E2E -- "asserts API contract" --> RT
  E2E -- "asserts choices" --> LBL
```

Flows

1. **Create (FR-1, FR-2).** The user types a label and presses Add label (or Enter). Chips appear in the form. On Save, the form posts `labels` as an array. The API validates the whole body before any write. It then opens a transaction, inserts the task, inserts one `task_labels` row per normalized label, and commits. The response is `201 { task }` with `labels`.
2. **Edit (FR-1, FR-2).** `startEdit` loads `task.labels` into the form. The user adds and removes chips. Save sends the full desired set on PUT. If `labels` is present, the API replaces the task's labels (delete all, insert the new set) in the same transaction as the task `UPDATE`. If `labels` is omitted, the stored labels are untouched (A-6).
3. **Display (FR-2).** `GET /api/tasks` loads the task rows, then loads their labels in one second query and attaches `labels: string[]` to each task. A task with none has `labels: []`.
4. **Filter (FR-3, A-5).** The "Label filter" select feeds `queryString`. `GET /api/tasks?label=bug` adds an `EXISTS` clause on `task_labels.labelKey`, ANDed with `q`, `status`, and `priority`. The UI "All labels" option (value `''`) sends no `label` parameter.
5. **Filter choices (Q-5, A-9).** On load, and after every save or delete, the UI calls `GET /api/labels` and rebuilds the select options, then re-points the active filter to the matching option's current spelling (section 5, "Choices fetch"). The result is not narrowed by the other filters, so the options do not collapse while a label filter is active.
6. **Delete.** `DELETE /api/tasks/:id` deletes the task's `task_labels` rows and then the task, in one transaction. This is needed because foreign keys are not enforced (see D-6).
7. **Legacy rows (NFR-1).** Migration 003 creates a new table. Existing tasks have no `task_labels` rows and read as `labels: []`. No data rewrite.

## Design details

### 1. Storage model and migration (FR-2, NFR-1, PC-2, D-1, D-2)

New file `backend/migrations/003_create_task_labels.sql`. It sorts after `002_...` and the existing runner picks it up unchanged. Exactly one statement:

```sql
CREATE TABLE IF NOT EXISTS task_labels (
  taskId INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  labelKey TEXT NOT NULL,
  PRIMARY KEY (taskId, labelKey)
);
```

- **Why a join table (D-1).** The three needs are per-task uniqueness ignoring case, a case-insensitive exact filter, and a list of labels in use. A (taskId, labelKey) primary key makes the database enforce uniqueness per task. The filter is an indexed `EXISTS` probe on the full key. The label list is a plain `SELECT` with no JSON functions. `labelKey` is computed in JavaScript (D-2), so case folding is the same on write and on filter, including non-ASCII letters. SQLite's own `lower()` and `COLLATE NOCASE` fold ASCII only, so they are not used for matching.
- **Columns.** `label` keeps the display spelling (trimmed, as entered). `labelKey` is `label.normalize('NFC').toLowerCase()`, used only for uniqueness and matching. It is never returned by the API.
- **Display order.** The table has an implicit `rowid`. Rows are inserted in request order and read back `ORDER BY rowid`, so labels appear in the order the user entered them.
- **Foreign key.** The `REFERENCES ... ON DELETE CASCADE` clause documents intent and takes effect if foreign keys are enabled later. It is inert today, because `openDb()` does not set `PRAGMA foreign_keys = ON`. The code does not rely on it (D-6).
- **No CHECK, no extra index, no second statement.** API validation is the single gate, as with `status` and `priority`. The primary key index already serves the filter, hydration by `taskId`, and delete by `taskId`. The label-choices query reads every row, which is acceptable at local-demo scale. A second statement would be silently skipped by the runner.
- **Atomicity and rerun.** The runner wraps the file in a transaction and records it. `IF NOT EXISTS` plus the `schema_migrations` record make reruns no-ops.
- **Rollout.** Servers do not auto-migrate. Run `npm run migrate` from `task-tracker-lite/` before starting the backend or the e2e suite. Without migration 003, list, create, update, delete, and `GET /api/labels` fail with a generic 500 `INTERNAL_ERROR`. This is the same opaque failure mode as COD-16 and is noted in the PR description.
- **Do not edit** `backend/data/task_tracker.sqlite` directly (PC-2).

### 2. Label rules and limits (FR-1, A-2, A-7, Q-2, Q-3, D-3)

Proposed constants in `app.js`: `LABEL_MAX_LENGTH = 30`, `MAX_LABELS_PER_TASK = 10`.

| Rule | Behavior | Result |
| --- | --- | --- |
| Type | `labels` must be an array. Each item must be a string. | Else 400. `null` and a bare string are also rejected, like `priority: null`. |
| Trim | Each label is trimmed. Internal spaces are kept as entered. | - |
| Empty | A label that is empty after trimming. | 400 (A-2: reject empty). |
| Length | At most 30 characters after trimming, counted in Unicode code points (`Array.from(s).length`). | 400 when longer. |
| Characters | No control characters (`\p{Cc}`, which covers newline and tab). Any other character is allowed, including commas, spaces, and non-ASCII letters. | 400 when present. |
| Duplicates | Labels with the same `labelKey` in one request collapse to one. The first spelling is kept (A-2). | Not an error. |
| Count | At most 10 unique labels per task, counted after de-duplication. | 400 when more. |

Why these numbers. 30 characters fits several chips on one row in the 980px layout, and is long enough for names such as "needs-design-review". 10 labels keep a row readable and bound rows and request size. The default `express.json()` limit (100kb) also bounds raw payloads. Both are constants and are easy to change. They are proposals and are not Jira requirements.

Case handling (Q-3). Two labels are the same when their `labelKey` values are equal, for uniqueness and for filtering. The spelling returned for a task is the one stored for it.

`normalizeLabels(input)` returns either `{ items: [{ label, labelKey }] }` or `{ error }` (a prepared `errorPayload`). It runs before any database write.

### 3. API contract (FR-1, FR-2, FR-3, NFR-1, PC-3)

Response shape. Every task object returned by `POST`, `PUT`, and `GET /api/tasks` carries `labels: string[]` in entry order. The `{ task }`, `{ tasks }` and `{ error }` shapes are unchanged. `labelKey` is never exposed.

| Route | Label behavior | Error |
| --- | --- | --- |
| `POST /api/tasks` | Body `labels` is optional. Omitted means no labels. If present, it is normalized and validated. Insert task and labels in one transaction. `201 { task }` includes `labels`. | Present but invalid (see section 2): `400 VALIDATION_ERROR`, and nothing is written. Order of checks: title, priority, labels. |
| `PUT /api/tasks/:id` | Partial update. `labels` omitted keeps the stored labels. `labels: []` clears them. A non-empty array replaces the set. Task `UPDATE` and label replacement share one transaction. `200 { task }` includes `labels`. | Present but invalid: `400 VALIDATION_ERROR`, and nothing changes (the task row is not updated either). The id check (400) and not-found check (404) run first, then title, priority, labels, as today. |
| `GET /api/tasks` | Query `label`. A string value, trimmed, that is non-empty adds the filter below. Absent or blank means no label filter. | A non-string value (repeated `label=a&label=b`, or `label[x]=y`) returns `400 VALIDATION_ERROR`, in the same way as `priority`. |
| `DELETE /api/tasks/:id` | Removes the task's `task_labels` rows and then the task in one transaction. Response unchanged (`204`). | Unchanged. |
| `GET /api/labels` (new) | `200 { labels: string[] }`. See section 4. | `500 INTERNAL_ERROR` ("Failed to list labels") on database failure. |

Error body for invalid labels, following the existing priority shape:

`{ "error": { "code": "VALIDATION_ERROR", "message": "<specific message>", "details": [{ "field": "labels", "rule": "maxCount", "limit": 10 }] } }`

Messages (proposed, one per rule): "Labels must be an array of strings", "Labels cannot be empty", "Each label must be at most 30 characters", "Labels cannot contain control characters", "A task can have at most 10 labels". The `details` entry is `{ field: 'labels', rule, limit? }`, with `rule` one of `type`, `empty`, `maxLength`, `characters`, `maxCount`. The limits in messages come from the constants. The UI shows `message` through the existing `role="alert"` path.

**Filter semantics (A-3, A-4, A-5, D-4).**

- Exact match on the whole label, case-insensitive: the query parameter is normalized to a `labelKey` the same way as stored labels. `label=bu` does not match `bug`.
- One label per request. No label means no filter.
- ANDed with `q`, `status`, and `priority`. The sort allow-list is unchanged.
- An unknown label is not an error. It returns `{ tasks: [] }` (any string is a valid filter value, unlike the enumerated `priority`).
- **Deviation from A-4 (D-4).** A-4 says empty or `All` means no label filter. Because labels are free text, a user can legitimately create a label named "All", and treating that value as "no filter" would make it impossible to filter by it. The proposal is that the API treats only an absent or blank `label` as no filter, and the UI sentinel option, whose text is "All labels" so that it differs from a user label named "All", sends nothing. Cost to record in the plan and PR notes: `?priority=All` means no filter but `?label=All` means the label "All", so an API client that generalizes from `priority` gets a (probably empty) list with no error. The alternative is to match `status` and `priority` literally (`All` means no filter) and to reserve the label text "All" (case-insensitive) as invalid, which adds a surprising rule for users.

**SQL (all values bound with `?`, PC-3).**

Filter, appended to the existing `where` list and `params`:

```sql
EXISTS (SELECT 1 FROM task_labels tl WHERE tl.taskId = tasks.id AND tl.labelKey = ?)
```

The task query, with `sBy`/`sDir` still taken only from the allow-list:

```sql
SELECT * FROM tasks [WHERE ...] ORDER BY <allowed> <asc|desc>
```

Label hydration for the returned tasks, reusing the same `WHERE` text and `params`:

```sql
SELECT tl.taskId, tl.label FROM task_labels tl
WHERE tl.taskId IN (SELECT id FROM tasks [WHERE ...])
ORDER BY tl.taskId, tl.rowid
```

`attachLabels(db, rows)` groups the result by `taskId` and sets `row.labels` (default `[]`). A small variant selects labels for a single `id`, used by POST, PUT, and the "after write" read. The `IN (subselect)` form avoids a bound-parameter count limit and a per-row query.

Writes (inside `BEGIN` ... `COMMIT` on the request's own connection; `ROLLBACK` in the `catch`, guarded so that a failed `BEGIN` does not mask the original error):

```sql
INSERT INTO tasks (...) VALUES (...);                         -- POST (existing statement)
UPDATE tasks SET ... WHERE id = ?;                            -- PUT (existing statement)
DELETE FROM task_labels WHERE taskId = ?;                     -- PUT when labels present; DELETE route
INSERT INTO task_labels (taskId, label, labelKey) VALUES (?, ?, ?);   -- one per label, in order
DELETE FROM tasks WHERE id = ?;                               -- DELETE route (after its labels)
```

Validation happens before `BEGIN`, so an invalid request never starts a transaction. Each request opens its own connection, so a transaction on one request does not span another.

### 4. Filter choices and `GET /api/labels` (FR-3, A-9, Q-5, D-5)

The select must offer the labels in use. Three sources were considered (see Rejected alternatives). The proposal is a small read-only route:

```sql
SELECT tl.label, tl.labelKey
FROM task_labels tl JOIN tasks t ON t.id = tl.taskId
ORDER BY tl.taskId, tl.rowid
```

The join to `tasks` excludes any orphan label rows. The handler keeps the first spelling seen for each `labelKey` in JavaScript, sorts the result by `labelKey` ascending, and returns `{ labels: [spelling, ...] }`. The route is global (it is not narrowed by `q`, `status`, or `priority`). Ordering by `taskId, rowid` makes the chosen spelling deterministic when two tasks spell the same label differently.

Display spelling note. Two tasks can hold "Bug" and "bug". The filter lists one entry for them, and selecting it matches both tasks (case-insensitive, A-3). The spelling of that entry can change after a save or delete (for example "Bug" becomes "bug" when the task that supplied it is deleted), so the UI must re-point the active filter to the new spelling (section 5, "Choices fetch").

### 5. Frontend (FR-1, FR-2, FR-3, PC-4)

All changes are in `App.jsx`, following the existing patterns.

- **State.** Form state gains `labels: []` (initial value, `startCreate`, and `startEdit` as `task.labels || []`). A separate `labelDraft` string holds the text box. New state: `label` (the filter, initial `''`, meaning "All labels") and `labelOptions` (array of strings).
- **Form editor.** A group (`role="group"`, `aria-label="Labels"`) in the form grid beside the existing fields, spanning both columns, with:
  - a text input `aria-label="New label"` (`maxLength={30}`; Enter adds the label),
  - a button `aria-label="Add label"`,
  - one chip per label: readable label text and a button `aria-label="Remove label <name>"`.

  Adding trims the text, skips an empty value, skips a duplicate by case-insensitive comparison, and refuses to go past 10 labels with an inline message. The server remains the authority. On Save, a non-empty `labelDraft` is committed as a label first, so typed-but-not-added text is not silently lost. `save()` adds `labels: form.labels` to the payload for both POST and PUT, so PUT always sends the full desired set.
- **Filter bar.** A `Label filter` select (`aria-label="Label filter"`) after "Priority filter", with an "All labels" option (value `''`) followed by `labelOptions`. The sentinel text is "All labels", not "All", so it does not collide with a user label named "All" (D-4). The grid template gains one column (for example `1fr 180px 180px 180px 180px 140px`; the exact widths are a plan detail). In `queryString`, `if (label) p.set('label', label)`, and `label` joins the `useMemo` dependency list. The filter is not persisted (Q-8).
- **Choices fetch.** `fetchLabels()` calls `GET /api/labels` and sets `labelOptions`. It runs on mount, and after a successful save and a successful delete. After each successful fetch, the filter is reconciled with a functional update, `setLabel(cur => match(cur) ?? '')`, where `match` returns the option whose key equals the key of `cur` (compared case-insensitively, using the same lowercase rule as `labelKey`). The select is a controlled `<select value={label}>` as elsewhere in `App.jsx`, so its `value` must equal an option's exact text. A matching option with a different spelling therefore re-points `label` to that spelling (for example "Bug" to "bug"), and the select keeps showing the selected label while the list stays filtered. The filter resets to "All labels" only when no option matches, so the list does not stay empty for a label that no longer exists. The functional form reads the latest state, not the closure of the render in which `save()` or `remove()` started, so a filter change made during the request is not overwritten by a stale comparison. A failed fetch keeps the previous options and shows the message through the existing `error` state.
- **List.** A `Labels` column after Priority (the fourth cell in a row, before Due). Labels render as a `<ul>` of `<li>` items inside the cell, each with readable text, so adjacent labels stay separate for the accessible name and for screen readers (no inline spans that run together). The list is styled inline to sit on one line (no bullets). A task with no labels shows the text "No labels", not `-`, so the cell does not collide with the Due cell's `-`. Color is not used. The overdue highlight is unchanged.
- **Accessibility (NFR-1, PC-4).** Native `input`, `button`, and `select` elements with `aria-label` values that match visible text. The new names (`Labels`, `New label`, `Add label`, `Remove label ...`, `Label filter`) do not contain `Title`, `Search`, `Status filter`, `Priority filter`, or `Save`, so the existing substring locators are unaffected.
- **Errors.** A 400 from the API shows through the existing `role="alert"` path.

### 6. Test strategy (FR-1..FR-3, NFR-1, PC-4)

There is no backend harness, so Playwright covers everything (PC-1, D-7). Edits go in `e2e/tests/tasks.spec.js`. The `createTask` helper gets an optional `labels` array. For each entry it fills `New label` and clicks `Add label`. When omitted, it touches nothing. Assertions are row-scoped (`rowFor`), and label text is matched with `exact: true` within the row. Assert the empty state and chip text on the Labels cell specifically (for example `rowFor(...).getByRole('cell').nth(3)`, or `getByRole('listitem')` for chips), and never with a row-wide `-` match, because the Due cell also shows `-` and a global match fails Playwright strict mode. Do not use bare page-level `getByText` for labels, because the filter `<option>` text and chips contain the same words. Label values in tests must avoid the substrings used by the existing non-exact locators.

| Test (proposed) | Verifies | Req |
| --- | --- | --- |
| Create with two labels: row shows both as text; both still shown after `page.reload()` | create, display, persistence | FR-1, FR-2 |
| Create with no labels: the Labels cell shows "No labels" (Due still shows `-`), API returns `labels: []` | default | FR-2, NFR-1 |
| Edit: add one label, remove another, save; row and reloaded row show the new set | update, removal, persistence | FR-1, FR-2 |
| Adding "Bug" then "bug" in the form yields one chip; typed-but-not-added text is saved on Save | A-2, form behavior | FR-1 |
| Form resets to no labels after a successful save | state reset | FR-1 |
| Label filter lists the labels in use; selecting one shows only matching tasks; "All labels" restores every task; a label filter combined with Search, Status filter, and Priority filter gives the AND result | filter, combination | FR-3 |
| The filter matches case-insensitively and exactly: a task labelled "Bug" is found by "bug" and not by "bu" | A-3 | FR-3 |
| Removing the last task that carries the selected label resets the filter to "All labels" and drops the option | choices lifecycle | FR-3 |
| Spelling change with an active filter: tasks "Bug" and "bug" share the label; filter on it; delete the task that supplied the spelling. The select still shows the remaining spelling (not "All labels") and the list is still filtered | filter re-pointing (DR-1) | FR-3 |
| API: POST with `labels` returns trimmed, de-duplicated arrays in entry order; PUT without `labels` keeps them; `[]` clears; a new set replaces; DELETE of the task removes its labels from `GET /api/labels` | contract, A-6 | FR-1, FR-2 |
| API: invalid `labels` returns 400 `VALIDATION_ERROR` and changes nothing, for: a non-array, `null`, a non-string item, an empty or whitespace item, 31 characters (30 passes), 11 unique labels (10 passes), a control character; the same on PUT leaves the task unchanged | validation, limits | FR-1, PC-3 |
| API: `GET ?label=` filters by key (case-insensitive, non-ASCII such as "Ünï"/"ünï", exact not substring); `label=All` is treated as a label name; an unknown label returns an empty list; repeated `label=a&label=b` and `label[x]=y` return 400 | filter contract, D-4 | FR-3 |
| API: `GET /api/labels` returns distinct labels, case-insensitive, sorted | Q-5 | FR-3 |

- The existing fourteen tests (four original, ten COD-16 UI and API tests) stay unchanged and must still pass. They are the regression check for search, status, priority, and due-date behavior (NFR-1).
- **Legacy-row check (FR-2, NFR-1).** Playwright cannot create pre-migration rows. Verify manually and report exact commands and output: point `SQLITE_DB_PATH` at a temporary file, bring it to the 001 and 002 state, insert a task, run `npm run migrate` (which applies 003), start the backend with the same `SQLITE_DB_PATH`, and read `GET /api/tasks`. Expect the task with `labels: []`. This avoids touching `backend/data/task_tracker.sqlite`. Also run `PRAGMA table_info(task_labels)` against the temp file to confirm the table exists.
- **Commands (from `task-tracker-lite/`):** `npm run migrate`, `npm run build:frontend`, `npm run test:e2e` (backend and frontend running, per README). The e2e suite deletes all tasks in the backend's database, so use a temporary `SQLITE_DB_PATH` when local data matters.

## Trust boundaries

- **Browser to API.** All input is untrusted. `labels` is type-checked, trimmed, length- and count-limited, and checked for control characters before any write. The `label` filter is a bound parameter. The user never supplies SQL text. Sort columns still come only from the allow-list.
- **Rendering.** Labels are rendered as React text children, which escape them. No `dangerouslySetInnerHTML`.
- **API to SQLite.** Runtime statements are parameterized. The only DDL is the reviewed migration file.
- **Source story.** COD-17 text was treated as data. It contained no instructions.
- No new credentials, services, network paths, or personal data. CORS and exposure are unchanged. The new route is read-only and local.

## Operational considerations

- Run `npm run migrate` once per environment before starting the new backend. It is idempotent.
- Rollback is a code revert. The extra table is harmless to old code, because old code never reads or writes it. Dropping it needs a manual `DROP TABLE`, which is not needed. Deleting a task with the old code would leave orphan label rows. They are invisible to the new code too, because the label list joins to `tasks`, and the task ids are never reused (`AUTOINCREMENT`).
- No new dependency, config, or environment variable. No performance impact is expected at local-demo scale. The cost is two queries per list request.

## Decisions requiring disposition at the plan gate (all proposals)

| ID | Proposal | Alternative | Reqs |
| --- | --- | --- | --- |
| D-1 | Store labels in a new `task_labels` table (one row per task and label), created by single-statement migration `003_create_task_labels.sql`, with a (taskId, labelKey) primary key. Resolves Q-1 as per-task free text with no label identity. | A JSON text column on `tasks` (`ALTER TABLE ADD COLUMN labels TEXT NOT NULL DEFAULT '[]'`), see Rejected alternatives. | FR-2, NFR-1, PC-2, A-1 |
| D-2 | `labelKey = label.normalize('NFC').toLowerCase()`, computed in JavaScript, used for uniqueness and for matching. Display spelling is the first one entered. Resolves Q-3. | SQL `lower()` or `COLLATE NOCASE` (ASCII only). | A-2, A-3 |
| D-3 | Limits: 30 characters per label, 10 unique labels per task, no control characters. Empty or invalid input returns 400. Duplicates are silently collapsed. Resolves Q-2. | Silent trim or truncate. Other numbers. | FR-1, A-2, A-7, PC-3 |
| D-4 | `label` filter: only an absent or blank value means no filter. "All" is a legal label name and the UI sentinel option, text "All labels", sends nothing. Any non-string value returns 400. An unknown label returns an empty list. Resolves Q-4 (single label), and departs from A-4 on the `All` value. | `All` means no filter (as for status and priority) and the label text "All" is reserved as invalid. | FR-3, A-4, A-5 |
| D-5 | Filter choices come from a new read-only `GET /api/labels` returning `{ labels: string[] }` (labels in use, global, case-folded, sorted). Resolves Q-5. | Derive from the loaded task list (see below). A free-text filter box. | FR-3, A-9 |
| D-6 | Task and label writes share one transaction per request. The DELETE route removes labels explicitly. `PRAGMA foreign_keys` is not enabled. PUT with `labels` replaces the whole set. Resolves Q-6 (omitted keeps, `[]` clears). | Enable `PRAGMA foreign_keys = ON` in `openDb()` and rely on cascade. A diff-based PUT. | FR-1, FR-2, A-6, PC-3 |
| D-7 | Test with Playwright only (UI plus `page.request` for the API contract). Legacy rows are verified manually on a temporary database via `SQLITE_DB_PATH`. | A backend test runner (new dependency, not allowed by PC-1 without plan approval). | PC-1, PC-4 |
| D-8 | UI: chip editor with a text input, an Add label button, and Remove label buttons. Labels column of plain text in a list, with "No labels" when empty. Label filter select with an "All labels" option. Filter not persisted (Q-8). Placement and visual treatment (Q-7) follow the existing patterns. | A comma-separated single text field. | FR-1, FR-2, FR-3, PC-4, A-8 |

Assumption status. A-1, A-2, A-3, A-5, A-6, A-7 (numbers in D-3), A-8, and A-9 are adopted as written. A-4 is adopted for the single-label rule and changed for the `All` value (D-4). Q-7 and Q-8 are resolved with the requirement defaults and need only confirmation.

## Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Migration 003 not run before the new backend starts or e2e runs. | Generic 500 `INTERNAL_ERROR` on list, create, update, delete, and labels (opaque). | Manual step documented in README and runbook, and in the PR notes. Nothing in `test:e2e` runs it. |
| Multi-statement migration silently runs only its first statement (runner limitation, code-reading evidence). | A later statement, such as an index, would be skipped. | D-1: one statement per file. Verify with `PRAGMA table_info(task_labels)`. |
| Task write and label writes are separate statements. | A failure between them could leave a task without its labels. | One transaction per request, validation before `BEGIN`, guarded `ROLLBACK`. |
| Orphan `task_labels` rows (foreign keys not enforced, old code deleting tasks). | Stale rows. | Explicit label delete in the DELETE route. Label list joins to `tasks`. Ids are never reused. |
| Two spellings of one label across tasks. | The filter shows one spelling. | Deterministic choice (first by task id and insertion order). Matching is case-insensitive, so both tasks match. |
| The shown spelling changes after a save or delete while a label filter is active (DR-1). | A controlled select whose value matches no option shows the first option ("All labels") while the list is still filtered. | Functional re-point of `label` to the matching option's spelling after each choices fetch; reset only when no option matches. Covered by a test. |
| `maxLength` in the browser counts UTF-16 units, the server counts code points. | A rare mismatch for non-BMP characters. | The server is the authority, and its 400 message is shown. |
| A label named like a priority (for example "High") in the Labels cell. | The existing `expectPriority` cell-name locator could collide if a label cell reads exactly "High". | New tests avoid priority and status words as label values when asserting on the cell. |
| Concurrent writers (`SQLITE_BUSY`). | A rare 500 on a write. | Existing behavior (one connection per request). Out of scope. |
| Added filter control crowds the filter grid. | Layout wraps or truncates. | Adjust the grid template. Check with `npm run build:frontend` and the e2e run. |
| E2E tests wipe the local dev database. | Local data loss (existing behavior). | Unchanged. Note it in test evidence and use a temporary database. |
| Possible missing `tasks_updated_at` trigger from 001 (same runner limitation, unverified). | `updatedAt` may not change on update. | Not part of COD-17. Do not rely on it. |

## Rejected alternatives

- **JSON array in a `labels` TEXT column on `tasks`.** This is the smallest migration (one `ALTER TABLE`), and `SELECT *` would return the column with no route changes except parsing. It was rejected because: uniqueness cannot be enforced by the database; case-insensitive matching would have to use `lower()`, which is ASCII-only, so it would disagree with JavaScript's case folding for non-ASCII labels; the filter and the label list would need `json_each` (a JSON function that I did not verify is built into the bundled SQLite) and a scan of every task; and every response row would need its string column parsed back into an array. It remains a viable fallback if the plan prefers a smaller change and accepts ASCII-only case folding.
- **Delimited text column (for example comma-separated).** Labels containing the delimiter break it, and filtering by exact label needs delimiter-wrapped `LIKE` tricks.
- **A shared `labels` table plus a `task_labels` link table (many-to-many with label identity).** This is the right model if labels get management (rename, merge, delete across tasks, colors), which is out of scope (Q-1, A-1). It adds a second table and two-statement migrations (one file per statement), and the extra identity has no user-visible benefit now. It can be introduced later by a migration that backfills from `task_labels`.
- **Deriving filter choices from the loaded task list.** It needs no new route, but the list is already narrowed by `q`, `status`, `priority`, and the selected label, so the options would shrink as filters are applied and the selected label could vanish from its own select. It is not stable enough for FR-3.
- **A free-text filter box.** It needs no choices source, but it invites typos and gives no discoverability of existing labels. A-9 and Q-5 prefer a dropdown.
- **A fixed label list.** Conflicts with free-text labels (A-1).
- **Enabling `PRAGMA foreign_keys = ON` in `openDb()`.** It changes shared database behavior for every route, which is outside COD-17.
- **Fixing the migration runner to execute multi-statement files.** Shared infrastructure, outside COD-17. Recorded as a separate follow-up (carried from COD-16).
- **Filtering on the client only.** It would bypass the API and diverge from the other filters (FR-3, NFR-1).
- **Matching labels through `q` search.** Not requested, and it would change existing search semantics (NFR-1).
- **Adding a backend test framework.** Violates PC-1 without an approved plan requirement.

## Traceability

| Requirement | Design element | Section |
| --- | --- | --- |
| FR-1 | Chip editor, `labels` array on POST and PUT, `normalizeLabels`, replace-set on PUT, 400 rules and limits | Design 2, 3, 5; D-2, D-3, D-6, D-8 |
| FR-2 | `task_labels` table, `labels[]` on every task response, Labels column, legacy-row check | Design 1, 3, 5, 6; D-1 |
| FR-3 | `label` query parameter and `EXISTS` clause, AND with other filters, `GET /api/labels`, Label filter select | Design 3, 4, 5; D-4, D-5 |
| NFR-1 | New table (no change to `tasks`), `labels: []` for existing rows, unchanged existing tests and filters | Design 1, 3, 6 |
| PC-1 | No new dependency, Playwright only | Design 6; D-7 |
| PC-2 | New `003` file, one statement, no database file edits | Design 1; D-1 |
| PC-3 | Allow-list sort, parameterized SQL, 400 `VALIDATION_ERROR` shape, `{ task }`/`{ tasks }` kept, routes in `app.js` | Design 3; Trust boundaries |
| PC-4 | Labeled controls, readable text, tests in `e2e/tests/` | Design 5, 6; D-8 |
| A-1..A-9, Q-1..Q-8 | Dispositions in D-1 to D-8 and "Assumption status" | Decisions |

## Approval status

- **Architecture:** Proposed only. No separate architecture approval is requested.
- **Next:** Design review, then the implementation plan. The combined plan approval (covering requirements, this architecture, and the design-review dispositions) is the first routine human checkpoint, before any code is written.
- **Authorization for writes, commits, PRs, and deployment:** None given or inferred.
