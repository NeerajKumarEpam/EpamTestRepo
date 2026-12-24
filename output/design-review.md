# Design Review: COD-17 Add labels to tasks

## Status and scope

- **Review date:** 2026-12-24
- **Phase:** Design review of the proposed architecture. This is agent analysis only. It is not human approval.
- **Source:** COD-17 (https://neerajkumarepam.atlassian.net/browse/COD-17), as extracted in `output/requirements.md`.
- **Reviewed:**
  - `output/requirements.md` (FR-1..FR-3, NFR-1, PC-1..PC-4, A-1..A-9, Q-1..Q-8).
  - `output/architecture.md` (D-1..D-8, risks, rejected alternatives).
  - `.claude/rules/task-tracker-lite.md` and `.claude/rules/sdlc-artifacts.md`.
  - Code in `task-tracker-lite/`: `backend/src/app.js`, `backend/src/db/migrate.js`, `backend/src/db/sqlite.js`, `backend/migrations/001_create_tasks.sql` and `002_add_task_priority.sql` (the only two files), `backend/package.json`, `frontend/src/App.jsx`, `e2e/tests/tasks.spec.js`, `e2e/playwright.config.js`, `README.md`, `RUNBOOK_LOCAL_DEPLOY.md`.
- **Supersedes:** the COD-16 design review. It remains in git history.
- **Re-review (2026-12-24, after architecture revision):** I re-read the revised `output/architecture.md` in full (not the architecture agent's report) and re-checked it against `task-tracker-lite/e2e/tests/tasks.spec.js` and `task-tracker-lite/frontend/src/App.jsx`. DR-1, DR-2 and DR-3 are resolved (see each finding and "Re-review result"). One new plan-level note was added (DR-16). No further architecture revision is required.
- **Limits of this review:** I had read and search tools only. I did not run Node, SQLite, the migration, or Playwright, so every runtime claim is code-reading evidence, not an observed result. `node_modules` and `backend/data/` are absent from the workspace, so I could not read the `sqlite3` library source or inspect a database file.
- **External writes:** None. Only this file was written. The architecture and all code are unchanged.

## Outcome

- **Architecture changes required: No (after re-review).** The first pass required three minor edits (DR-1, DR-2, DR-3). The revised `output/architecture.md` now contains all three, and I found no new gap, contradiction or locator collision that needs an architecture change. The structure (join table, `labels[]` array contract, `GET /api/labels`, single-statement migration, Playwright-only tests) is sound and matches the code.
- **DR-1, DR-2, DR-3: resolved.** All other findings are plan-level (DR-4 to DR-10, DR-12, DR-13, DR-16) or informational (DR-11, DR-14, DR-15).
- **Human decisions needed at the plan gate** (the architecture surfaces them, and I agree they need a person): see "Items for the human to confirm at the implementation-plan gate" below.
- **Material blockers:** None. No finding is release-blocking.

## Findings summary

| ID | Severity | Topic | Disposition | Architecture revision before planning? |
| --- | --- | --- | --- | --- |
| DR-1 | Medium | Filter select value can silently desync from the active filter (spelling changes, stale closure) | **Resolved** in revised architecture (section 5 "Choices fetch", flow 5, risks, test row) | No (done) |
| DR-2 | Medium | Labels cell `-` collides with the Due cell; chips run together | **Resolved** in revised architecture (section 5 "List", section 6) | No (done) |
| DR-3 | Low | D-4 (`All` is a legal label) assessed; option text ambiguity | **Resolved**: D-4 accepted for human confirmation; option text is now "All labels" | No (done) |
| DR-4 | Medium | Transaction handling: deferred `BEGIN`, existence check outside the transaction | Defer to plan | No |
| DR-5 | Low | Single-statement migration claim and migrate.js transaction | Accept | No |
| DR-6 | Low | Case folding and Unicode edge cases | Defer to plan | No |
| DR-7 | Low | UI response ordering and the filter-reset effect | Defer to plan | No |
| DR-8 | Low | DELETE path with foreign keys off; the planned test cannot detect a missing label delete | Accept design; defer test fix to plan | No |
| DR-9 | Low | Locator collisions and test adequacy | Defer to plan | No |
| DR-10 | Low | Accessibility details | Defer to plan | No |
| DR-11 | Info | Security, injection, input validation, privacy | Accept | No |
| DR-12 | Low | Hydration query is not in the same snapshot as the task query | Defer to plan | No |
| DR-13 | Low | Rollout and migration risk | Defer to plan | No |
| DR-14 | Info | Scope, complexity, technology fit | Accept | No |
| DR-15 | Info | Requirements coverage and traceability | Accept | No |
| DR-16 | Low | New (re-review): the example filter-grid template would leave the Search input very narrow | Defer to plan | No |

## Findings

Findings DR-1 to DR-3 keep their original text for traceability. Each ends with a "Re-review result".

### DR-1 (Medium) Filter select can show "All" while a label filter is still active

- **Evidence:**
  - `architecture.md` section 4 returns the first spelling per `labelKey`, ordered by `taskId, rowid`. Section 5 says the select's options are rebuilt after every save and delete, and that the selected `label` is reset only if no option matches "case-insensitively".
  - `App.jsx:140-145` shows the existing pattern: a controlled `<select value={state}>` whose option values equal the state values.
  - Spelling is not stable. Tasks 1 ("Bug") and 2 ("bug") both carry the label, so the option is "Bug". After task 1 is deleted or edited, the option becomes "bug". The state is still "Bug".
- **Impact:**
  - A controlled select whose `value` matches no option renders its first option ("All"), while `label` state still holds "Bug" and `queryString` still sends `label=Bug`. The list stays filtered while the control reads "All". This is a visible FR-3 defect. The architecture's own rule ("compare case-insensitively and keep") causes it.
  - `fetchLabels()` runs after an `await`. It reads `label` from the closure of the render in which `save()` or `remove()` started. If the user changed the filter during the request, the comparison uses stale state.
- **Recommendation (revise architecture, section 5 "Choices fetch"):**
  - State the rule as: after each fetch, use a functional update, `setLabel(cur => match(cur) ?? '')`, where `match` returns the option with an equal key (case-insensitive). The filter state is re-pointed to that option's current spelling. It is reset to All only when no option matches.
  - Add a test: two tasks, "Bug" and "bug", filter active, delete the task that supplied the spelling, and the select still shows the selected option and the list is still filtered.
- **Disposition:** Revise architecture (minor).
- **Re-review result: RESOLVED.** Evidence in the revised `architecture.md`:
  - Section 5 "Choices fetch" now specifies `setLabel(cur => match(cur) ?? '')` after each successful fetch. `match` compares keys case-insensitively and returns the option's current spelling, so the controlled select value (cf. `App.jsx:140-145`) always equals an option's exact text. Reset to `''` happens only when no option matches. The functional form removes the stale-closure problem.
  - Flow 5 and the risk table (DR-1 row) state the same rule. The test table has the new row "Spelling change with an active filter" and the row "Removing the last task that carries the selected label resets the filter".
  - Checked for new gaps: a re-point or reset changes `queryString` and causes one extra `fetchTasks`, which is harmless and falls under the existing request-ordering item (DR-7). A failed choices fetch keeps the old options. No contradiction with sections 3 and 4.

### DR-2 (Medium) Labels cell empty state collides with the Due cell, and inline chips lose separators

- **Evidence:**
  - `architecture.md` section 5 shows `-` for a task with no labels "as the Due column does". `App.jsx:231` renders `-` for an empty due date. Section 6 proposes a test "row shows `-`".
  - The existing priority tests assert with `getByRole('cell', { name, exact: true })` inside a row (`tasks.spec.js:74-76`). The same pattern for `-` finds two cells (Due and Labels) in a task that has no due date and no labels. That is a Playwright strict-mode violation.
  - Chips are specified as `<span>` elements inside one `<td>`. Adjacent inline spans without whitespace give the cell the accessible name "bugui" and read as one word to a screen reader.
- **Impact:** The planned "no labels" test would fail or need positional locators. The display is harder to read than PC-4 intends.
- **Recommendation (revise architecture, section 5 "List" and section 6):**
  - Render labels as a `<ul>` with `<li>` items, or add separators. Give the empty state a distinct readable text (for example "No labels") rather than `-`.
  - Assert in tests with the cell's column position or a row-scoped locator for the Labels cell, not a global `-` match.
- **Disposition:** Revise architecture (minor).
- **Re-review result: RESOLVED.** Evidence in the revised `architecture.md`:
  - Section 5 "List": labels render as a `<ul>` of `<li>` items, and an empty cell shows "No labels", not `-`. Section 6 and the test table assert the Labels cell by position (`getByRole('cell').nth(3)`) or by `listitem`, and say never to match `-` row-wide.
  - Position check against `App.jsx:215-221, 228-232`: with the Labels column inserted after Priority the cells are Title (0), Status (1), Priority (2), Labels (3), Due (4), so `nth(3)` is correct. `App.jsx:231` still renders `-` only for Due. The existing `expectPriority` locator (`tasks.spec.js:74-76`) is unaffected unless a label cell reads exactly a priority word, which the risk table already covers.
  - "No labels" is cell text, not an `aria-label`, so no `getByLabel` locator in `tasks.spec.js` can match it.
  - Plan-level hint (not a defect): style the `<ul>` with `display: flex; flex-wrap: wrap` and leave the `<li>` as flex items. Making the `<li>` plain `inline` could bring back the run-together cell accessible name.

### DR-3 (Low) D-4 departs from A-4: assessment

- **Evidence:** `requirements.md` A-4: "Empty or 'All' means no label filter". `architecture.md` D-4 and section 3: only an absent or blank `label` means no filter, and `label=All` filters for a label named "All". `app.js:44` and `app.js:56` show that `priority` and `status` treat `All` as no filter.
- **Assessment: the departure is justified.**
  - A-4 is an assumption, not a Jira acceptance criterion, and Q-4 explicitly asked a human to confirm it. The domain differs from `status` and `priority`: those are closed enumerations where `All` cannot be a value. Labels are free text (A-1), so a sentinel would collide with a legal value and make the label "All" unfilterable. The alternative (reserving the text "All") adds a surprising user-facing rule and a new 400 case. The chosen option is the smaller change.
  - The architecture calls out the departure, and the chosen behavior is testable (`label=All` is in the section 6 API test).
- **Costs to record:**
  - API inconsistency. `GET /api/tasks?priority=All` means "no filter", but `?label=All` means "the label All". An API client that generalizes from `priority` silently gets a (probably empty) list, with no error. Document this in the plan and the PR description.
  - UI ambiguity. If the user creates a label "All", the select shows two entries named "All", and `selectOption({ label: 'All' })` becomes ambiguous.
- **Recommendation:** Accept D-4. Revise the architecture so the UI sentinel option reads "All labels" (value `''`). Record the A-4 departure in the plan's decision list so the approver confirms it. Do not edit `requirements.md` silently.
- **Disposition:** Accept D-4; revise option text (one line).
- **Re-review result: RESOLVED (D-4 still needs human confirmation at the plan gate).** The sentinel option text is "All labels" (value `''`) in section 5 "Filter bar", flows 4 and 5, D-4, D-8, section 3 "Deviation from A-4", and the test table. I found no leftover "All" option text for the label filter. The A-4 departure and its API-inconsistency cost are recorded in section 3 and D-4. Residual edge, plan-level only: a user label literally named "All labels" would duplicate the sentinel text, and a UI test that creates a label "All" through the UI is still not in the section 6 table (DR-9 lists it as a plan test).

### DR-4 (Medium) Transaction handling

- **Evidence:**
  - `architecture.md` section 3: writes run inside `BEGIN ... COMMIT`, with a guarded `ROLLBACK`; validation happens before `BEGIN`. `sqlite.js:13` opens one connection per request, with no `busy_timeout` configured by the app. `app.js:112` and `app.js:150` read the existing row before any write.
  - Plain `BEGIN` is DEFERRED in SQLite. A transaction that starts with reads and then writes can fail immediately with `SQLITE_BUSY` when another connection holds a write lock. The busy handler does not help in that upgrade case. I believe node-sqlite3 sets a default busy timeout, but I could not verify it here.
- **Impact:**
  - In PUT, the existence check and the "keep the existing value" computation happen outside the transaction. A concurrent DELETE between the check and the `UPDATE` makes the `UPDATE` change zero rows. The following `INSERT INTO task_labels` would then add rows for a task that no longer exists (foreign keys are off). Whether that returns 500 or 200 depends on how `attachLabels` handles the missing task, and the architecture does not say.
  - Concurrent PUTs on one task can lose an update (last writer wins, with a stale base). This exists today for scalar fields, so it is not a regression.
  - The normal paths are sound: validation precedes `BEGIN`, early `return` paths never leave a transaction open, and `db.close()` in `finally` rolls back any uncommitted work as a safety net. Id reuse is not a risk because `001` uses `AUTOINCREMENT` (`001_create_tasks.sql:3`).
- **Recommendation (plan):**
  - Use `BEGIN IMMEDIATE` for the label-writing routes.
  - Move the existence read (and, in PUT, the `existing` read) inside the transaction, or check `changes` after `UPDATE` and return 404 and roll back when zero.
  - Specify that `attachLabels` and the post-write read return 404 or 500 rather than a task-less `{ task: undefined }`.
  - Keep a guarded `ROLLBACK` that preserves the original error, as already proposed. Also guard a failed `COMMIT`.
- **Disposition:** Defer to plan.

### DR-5 (Low) Single-statement migration claim and the runner's transaction

- **Evidence:**
  - `migrate.js:17-28` runs `BEGIN`, then `run(db, sql)` with the whole file, then the `schema_migrations` insert, then `COMMIT`. `sqlite.js:18` implements `run` with `db.run(sql, params, cb)`.
  - `001_create_tasks.sql` has two statements: `CREATE TABLE` (line 2) and `CREATE TRIGGER` (line 12). The architecture treats the second as probably skipped (risk table, last row).
- **Assessment:**
  - The claim is consistent with how node-sqlite3 works. `Database#run` prepares a single statement and ignores the remainder of the string. `Database#exec` is the multi-statement call. I could not read the library source or a database file in this workspace, so this stays unverified here, as the architecture itself says.
  - The design conclusion is correct either way. A one-statement `CREATE TABLE IF NOT EXISTS` file works whether or not the runner ignores trailing statements.
  - The transaction wrapper is sound for a single DDL statement. SQLite DDL is transactional. A failure rolls back, and the file is not recorded. The inert `REFERENCES` clause is harmless, and a table-level `PRIMARY KEY (taskId, labelKey)` on a rowid table keeps `rowid` available for the ordering the design uses.
- **Recommendation (plan):** Put a first-line SQL comment in `003` stating the one-statement rule. Include in verification: `PRAGMA table_info(task_labels)` and `SELECT sql FROM sqlite_master WHERE name='task_labels'` on a temporary database, and a second `npm run migrate` run to show idempotence. Do not fix the runner (out of scope, correctly).
- **Disposition:** Accept.

### DR-6 (Low) Case folding and Unicode edge cases

- **Evidence:** `architecture.md` D-2 `labelKey = label.normalize('NFC').toLowerCase()`; section 2 rejects only `\p{Cc}` and counts code points after trimming.
- **Impact:**
  - `toLowerCase()` is not full Unicode case folding. "STRASSE" and "straße" do not match. "İ" lowercases to two code points (i + U+0307). Greek capital sigma at a word end lowercases to the final form "ς", so "ΟΔΟΣ" does not match a typed "οδοσ". The architecture's test cases ("Ünï"/"ünï") will pass, but the stated claim ("including non-ASCII letters") is stronger than what the code delivers.
  - Lowercasing can produce a non-NFC string, so two inputs that look identical can have different keys.
  - JS `trim()` does not remove zero-width space (U+200B) or other `\p{Cf}` format characters. A label made only of U+200B passes the "empty" rule and renders as an invisible chip. Bidi controls (U+202A-202E, U+2066-2069) can reorder neighboring text. These are format characters, not `\p{Cc}`. Lone surrogates in JSON are another oddity.
- **Recommendation (plan):**
  - Compute the key as `s.normalize('NFC').toLowerCase().normalize('NFC')`.
  - State that full case folding (ß versus SS, final sigma) is not supported, so A-3 reads "case-insensitive for simple lowercase mapping".
  - Reject `\p{Cc}`, `\p{Cf}` and lone surrogates (or strip them and then apply the empty check). Add one API test for a zero-width-only label.
  - Apply the same normalization to the `label` query value (the architecture already does) and measure the 30-code-point limit on the normalized, trimmed string.
- **Disposition:** Defer to plan.

### DR-7 (Low) UI request ordering and filter-reset effect

- **Evidence:**
  - `App.jsx:46-64`: `fetchTasks` has no response-ordering guard, and it is triggered by `queryString` changes. The architecture adds a second automatic trigger (the reset to All) and `fetchLabels` after save and delete.
  - `fetchTasks` calls `setError('')` at the start (line 48), which clears an error set by a concurrent `fetchLabels` or save.
- **Impact:** If responses return out of order (for example the user changes the label filter while the post-save reload is in flight, or the reset triggers a second fetch), a stale list can overwrite a newer one. The existing filters already have this exposure, and the new reset path adds one more way to hit it. The Playwright `expect` retries make flakes unlikely but possible.
- **Recommendation (plan):**
  - Add a request counter (or `AbortController`) so only the latest `fetchTasks` result is applied. It is a few lines in the existing component and needs no dependency.
  - Use functional state updates for the reset (see DR-1).
  - Specify what `save()` does when its follow-up `fetchLabels()` fails after a successful save (the save should still count as successful, with a non-blocking message).
- **Disposition:** Defer to plan.

### DR-8 (Low) DELETE with foreign keys off; the planned test cannot catch a missing label delete

- **Evidence:** `app.js:153` today runs a single `DELETE FROM tasks`. `sqlite.js:13` does not set `PRAGMA foreign_keys`. The architecture's D-6 deletes `task_labels` rows explicitly, then the task, in one transaction. Section 4 builds `GET /api/labels` with `JOIN tasks`. Section 6's test says "DELETE of the task removes its labels from `GET /api/labels`".
- **Assessment of the design:** Correct. With foreign keys off, `ON DELETE CASCADE` is inert, so the explicit delete is needed. The `JOIN tasks` on the choices query and the `AUTOINCREMENT` ids make any orphan rows invisible to users. The rollback claim also holds: old code never touches `task_labels`.
- **Gap:** Because the choices query joins to `tasks`, that e2e assertion passes even if the explicit `DELETE FROM task_labels` is missing. The test cannot fail for the behavior it names. `clearTasks` (`tasks.spec.js:4-10`) removes tasks only through this same route, so the suite never observes orphans either.
- **Recommendation (plan):** Add a DB-level check to the verification evidence on a temporary database: create a task with labels, delete it through the API, then run `SELECT COUNT(*) FROM task_labels` (via a short Node script or `sqlite3` CLI, whichever is available) and expect 0. Reword the e2e row so it claims only what it can prove. The explicit delete stays in the design.
- **Disposition:** Accept the design; defer the test fix to the plan.

### DR-9 (Low) Locator collisions and test adequacy

- **Evidence:**
  - Non-exact Playwright `getByLabel` is a case-insensitive substring match. Existing non-exact locators: `getByLabel('Title')` (`tasks.spec.js:28`), `'Save'` (29), `'Search'` (40, 152), `'Status filter'` (49), `'Priority filter'` (129). Exact ones: `Title`, `Description`, `Status`, `Priority`, `Due date`, `Save` (lines 13-18).
  - The new names `Labels`, `New label`, `Add label`, `Remove label <name>`, `Label filter` contain none of those substrings, so I found no collision from the fixed names.
- **Residual collision paths:**
  - `Remove label <name>` embeds user text. A label whose text contains "title", "search", "save", "status filter" or "priority filter" (any case) makes the non-exact locators match a second element and fail in strict mode. The architecture's rule "avoid substrings used by non-exact locators" must therefore be case-insensitive and list `title`, `search`, `save`, `status filter`, `priority filter`.
  - A label equal to a priority word breaks `expectPriority` (the architecture already notes this). A label cell text equal to a status word is not asserted today.
  - See DR-2 for the `-` collision.
  - `reuseExistingServer: true` with `npm run dev` (`node src/server.js`, no watch) means a backend started before the change is reused, so a stale backend without `GET /api/labels` fails the new tests confusingly. Note it in the verification steps (restart the backend, and run `npm run migrate` first).
- **Test adequacy.** The proposed table covers FR-1..FR-3 and NFR-1 well, and the 14 existing tests are counted correctly (4 original, 10 COD-16). Gaps to add in the plan:
  - Spelling change with an active filter (DR-1); a label literally named "All" created through the UI and filtered (DR-3).
  - Cancel and Edit-to-Create clear the label draft and chips; `startEdit` after a failed save does not leak the previous draft.
  - Save with a draft that cannot be added (duplicate, or an eleventh label): the architecture says a non-empty draft is committed first but not what happens on failure. Specify that Save is blocked with a message.
  - NFC versus NFD input of the same label gives one chip; a zero-width-only label returns 400 (DR-6).
  - Atomicity (a failed write rolls back both tasks and labels) cannot be tested without fault injection. Treat the "invalid PUT leaves the task unchanged" test as validation coverage only, and state that limit.
  - Label limit tests at exactly 30 and 10 (already planned), counted in code points: add one non-BMP case (an emoji) to pin the code-point rule.
- **Disposition:** Defer to plan.

### DR-10 (Low) Accessibility details

- **Evidence:** `architecture.md` section 5 (chip editor, Labels column, "inline message") and PC-4. `App.jsx:200-204` has the single `role="alert"` used by `tasks.spec.js:30`.
- **Observations:**
  - Native `input`, `button` and `select` with `aria-label`, plain text and no color: good, and consistent with the file.
  - The inline "too many labels" message is unspecified. If it uses `role="alert"`, two alerts can be visible and `getByRole('alert')` (test 1) becomes ambiguous. Use the existing `error` state, or `role="status"` for non-blocking messages.
  - Chips added or removed are not announced. A polite live region or a focus move to the input after Add is needed. After removing a chip, move focus somewhere sensible (the new-label input) so keyboard users do not lose position.
  - The remove button's visible text (for example "x") is not part of its accessible name "Remove label bug". Use visible text that matches (WCAG 2.5.3), or keep the name and a visually clear "Remove" text.
  - Enter adds a label. For IME input (relevant to the non-ASCII goal) `keydown` Enter fires during composition. Ignore the event when `isComposing` is true.
  - The form is a `div`, not a `<form>` (`App.jsx:158`), so Enter has no submit behavior to suppress, but call `preventDefault` anyway.
- **Disposition:** Defer to plan.

### DR-11 (Info) Security, validation, privacy

- **Evidence:** `architecture.md` Trust boundaries; `app.js:52-69` (the existing parameterized filters and sort allow-list).
- **Assessment: acceptable.**
  - All new values are bound (`?`). The `EXISTS` clause and the hydration `IN (subselect)` reuse static WHERE text built from fixed fragments, with user values only in `params`. `sBy` and `sDir` stay allow-listed. Label equality (`labelKey = ?`) avoids the `%` and `_` wildcard behavior that `q` has today (existing, unchanged).
  - React text children escape labels. There is no `dangerouslySetInnerHTML`.
  - Array and object `label` query values are rejected (Express 4 uses the `qs` parser, `backend/package.json:14`, so `label=a&label=b` and `label[x]=y` do arrive as non-strings, the same way the existing `priority[a]=b` test relies on). If Express were ever upgraded to 5 (simple query parser), the `label[x]` test would stop returning 400, so keep the test tied to the installed version.
  - Payload size is bounded by `express.json()` at 100kb. Apply the cheap `Array.isArray` and a hard cap on array length before per-item processing, so a 100kb array of one-character duplicates is rejected early rather than walked entirely.
  - No new credentials, services, personal data, or network paths. `GET /api/labels` is unauthenticated like every other route, and `cors()` is open (`app.js:10`), both existing conditions.
- **Disposition:** Accept (with the early length cap noted for the plan).

### DR-12 (Low) Hydration query runs in a separate snapshot

- **Evidence:** `architecture.md` section 3: tasks are read with one query, then labels with a second query using `IN (SELECT id FROM tasks <same WHERE>)`.
- **Impact:** Between the two reads, a concurrent write can change which tasks match. The result can then include a task without its labels or labels for tasks not in the first result. `attachLabels` defaults to `[]` and groups by id, so nothing crashes, but a row can briefly show wrong labels. This is a demo-scale, low-likelihood case.
- **Recommendation (plan):** Hydrate by the ids actually returned (chunked, with a statement-variable limit in mind), or run both reads inside one deferred read transaction. Either avoids the divergence.
- **Disposition:** Defer to plan.

### DR-13 (Low) Rollout and migration risk

- **Evidence:** `README.md:33` ("run `npm run migrate` again" after schema changes); `RUNBOOK_LOCAL_DEPLOY.md:59-61`; `e2e/playwright.config.js:12-25` starts servers but does not migrate; `002_add_task_priority.sql` precedent. The `.github` workflows are staged for deletion in git status, so no CI step applies migrations.
- **Assessment:** The risk analysis is accurate: without migration 003, list, create, update, delete and `GET /api/labels` return the opaque 500 `INTERNAL_ERROR`. This is the same behavior as COD-16. The rollback claim is correct (code revert; old code ignores the extra table; ids are not reused).
- **Recommendation (plan):**
  - Name the verification order explicitly: temporary `SQLITE_DB_PATH`, `npm run migrate`, restart the backend, then `npm run test:e2e`.
  - For the legacy-row check, `migrate.js:6` resolves `migrations/` from `process.cwd()`. To get a database at the 001 and 002 state without touching the repository, run `npm run migrate` from a temporary working directory that contains only copies of `001` and `002`, then insert a task, then run the real migrate. The architecture says "bring it to the 001 and 002 state" without a method.
  - Mention the required `npm run migrate` in the README line for COD-17 and in the PR notes.
  - Do not add auto-migration (shared behavior, out of scope).
- **Disposition:** Defer to plan.

### DR-14 (Info) Scope, complexity, technology fit

- **Evidence:** `architecture.md` Non-goals, Components, Rejected alternatives.
- **Assessment:**
  - **Fit:** The join table fits the SQLite and Express stack and needs no dependency (PC-1). The decision to avoid a JSON column is reasonable. Its stated reason ("did not verify JSON functions are available") is weaker than the other reasons, and the other reasons (DB-enforced uniqueness, consistent case folding, no per-row parsing) are enough.
  - **Scope:** Nothing beyond COD-17 is changed. Non-goals are respected (no runner fix, no `PRAGMA foreign_keys`, no label management, no search change).
  - **Added surface to confirm at the gate:**
    - `GET /api/labels` is the one new route, justified by A-9 and Q-5. A free-text filter box would avoid it but gives worse discoverability. I judge the route proportionate and agree with D-5.
    - The 30 and 10 limits, the Unicode and control-character rules, and the `labelKey` column go slightly beyond what the story asks. A-7 asks for bounded input, so these are accepted as the cost of a safe free-text field.
  - **Complexity:** Moderate for a "labels" story: new table, normalization function, two-query hydration, label-choices lifecycle. The chip editor and the choices lifecycle are the largest UI parts. None of it is gratuitous.
- **Disposition:** Accept.

### DR-15 (Info) Requirements coverage and traceability

- **Evidence:** `architecture.md` Traceability table against `requirements.md` FR-1..FR-3, NFR-1, PC-1..PC-4.
- **Assessment:**
  - FR-1 (add and remove on create and edit): chip editor, `labels` on POST and PUT, replace-set semantics. Covered, including removal on create (before Save).
  - FR-2 (persisted and displayed): `task_labels`, `labels[]` on every task response, Labels column. Covered. An old client that omits `labels` on PUT does not wipe stored labels (A-6).
  - FR-3 (filter alongside search and status): `EXISTS` ANDed with the other filters; tested with the combination. Covered.
  - NFR-1: new table, `labels: []` for old rows, 14 existing tests unchanged. Covered. Manual legacy-row verification is planned (see DR-13 for the method).
  - PC-1..PC-4: addressed (no dependency, one-statement `003`, `{ task }`/`{ tasks }`/`{ error }` shapes, accessible controls, Playwright tests).
  - Assumptions A-1..A-9 and Q-1..Q-8 each have a disposition. A-4 changes for the `All` value only (DR-3).
- **Gaps:**
  - The test table maps to FR IDs but not row by row to acceptance criteria. The plan should add test-to-requirement IDs.
  - `requirements.md` still states A-4 as written. The plan should record the D-4 override in its decision list rather than editing the requirements in place.
- **Disposition:** Accept.

### DR-16 (Low, new in re-review) Example grid template leaves Search very narrow

- **Evidence:** `App.jsx:138` uses `1fr 180px 180px 180px 140px` inside a `maxWidth: 980` container. The architecture's example for six columns is `1fr 180px 180px 180px 180px 140px`. The fixed columns sum to 860px, plus five 8px gaps (40px), so the `1fr` Search column gets roughly 50-80px of the 948-980px content width (I did not render it). The architecture calls the widths "a plan detail" and lists crowding in the risk table.
- **Impact:** Usability only. Playwright can still fill the input. Not a requirements gap.
- **Recommendation (plan):** Choose real widths (for example 140px for the label select and smaller selects) or allow the grid to wrap, and check visually. Do not copy the example value.
- **Disposition:** Defer to plan. No architecture change.

## Verified claims in the architecture

Checked against the code and found accurate: migrations 001 and 002 only; runner order, `BEGIN`/`COMMIT` wrapper and single `run()` call; one connection per request and no `PRAGMA foreign_keys`; `priorityError()` already uses non-empty `details`; list, create and update use `SELECT *`; the five-column filter grid; the form state keys; `startCreate()` and `fetchTasks()` after save; the substring locators named in the architecture; 14 existing tests; `AUTOINCREMENT` on `tasks.id`; README and runbook rerun-migrate guidance; the Vite `/api` proxy (`frontend/vite.config.js:12`) covers `/api/labels`.

## Proposed disposition for the combined implementation-plan gate

- **Architecture revision still needed before planning: None.** DR-1, DR-2 and DR-3 are resolved in the revised architecture (re-review 2026-12-24). The plan can proceed from the current `output/architecture.md`.
- **Carry into the plan as explicit tasks or acceptance checks:** DR-4 (transactions), DR-5 (verification of the table and a rerun), DR-6 (normalization and character rules), DR-7 (request ordering), DR-8 (DB-level delete check and test wording), DR-9 (extra tests and locator rules), DR-10 (a11y), DR-12 (hydration), DR-13 (rollout order and legacy-row method), DR-16 (filter grid widths).
- **Accept as written:** D-1, D-2, D-5, D-7, DR-11, DR-14, DR-15. Accept D-4 (with "All labels") as a proposal for human confirmation. Accept D-3, D-6 and D-8 with the plan-level items above.

### Items for the human to confirm at the implementation-plan gate

1. **D-4 (departure from requirements A-4).** Only an absent or blank `label` means "no filter". `label=All` filters for a label named "All". The UI option is "All labels". Cost: `?priority=All` means no filter, but `?label=All` does not. Alternative: treat `All` as no filter and reserve that label text. `requirements.md` still states A-4 as written, so the plan should record the override.
2. **Q-4 and Q-5.** Single-label filter only, and a new read-only `GET /api/labels` route for the filter choices (global, case-folded, sorted).
3. **D-3 limits.** 30 characters (code points) per label, 10 unique labels per task, control characters rejected, duplicates silently collapsed (first spelling kept). These numbers are not in the Jira story. DR-6 suggests also rejecting `\p{Cf}` and lone surrogates.
4. **Q-3 and case rule (D-2).** Case-insensitive matching by JavaScript lowercase, not full Unicode case folding (for example "ß" versus "SS" will not match).
5. **Q-6 and PUT semantics (D-6).** `labels` omitted on PUT keeps labels, `[]` clears, an array replaces. Delete removes labels explicitly (foreign keys stay off).
6. **Q-7 and Q-8 defaults.** Placement and visual treatment follow existing patterns, and the filter is not persisted across reloads.
7. **Rollout.** Migration `003` must be run (`npm run migrate`) before starting the backend or e2e. Nothing runs it automatically, and the e2e suite wipes the database the backend uses, so a temporary `SQLITE_DB_PATH` is advised.
8. **Test scope.** Playwright only (D-7). Legacy-row and orphan-row checks are manual on a temporary database. Atomicity on failure cannot be tested without fault injection.

## Approval status

- **Design review:** Complete as agent analysis. No separate approval is requested or implied.
- **Combined implementation-plan approval:** Not given. It is the first routine human checkpoint and comes after the plan is written.
- **Authorization for writes, commits, PRs, and deployment:** None given or inferred.
