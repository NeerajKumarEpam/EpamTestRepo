# Design Review: COD-16 Set and filter tasks by priority

## Status and scope

- **Review date:** 2026-12-22
- **Phase:** Design review of the proposed architecture. This is agent analysis only. It is not human approval.
- **Reviewed:** `output/requirements.md` (FR-1..FR-6, NFR-1/2, PC-1..4, A-1..A-7, Q-1..Q-6), `output/architecture.md` (D-1..D-4, risks), `.claude/rules/task-tracker-lite.md`, and the real code in `task-tracker-lite/`: `backend/migrations/001_create_tasks.sql` (the only migration), `backend/src/db/migrate.js`, `backend/src/db/sqlite.js`, `backend/src/app.js`, `frontend/src/App.jsx`, `e2e/tests/tasks.spec.js`, `e2e/playwright.config.js`, `package.json`, `backend/package.json`, `README.md`, and `RUNBOOK_LOCAL_DEPLOY.md`.
- **Supersedes:** the COD-15 design review. It remains in git history.
- **Limits of this review:** I had read/search tools only. I did not run Node, SQLite, the migration, or Playwright, so every runtime claim below is code-reading evidence, not an observed result. No local SQLite file exists in the workspace (`task-tracker-lite/backend/data/` is absent), so the trigger observation could not be checked against a database.
- **External writes:** None. Nothing was edited except this file.

## Outcome

- **Architecture changes required:** No structural change. The component split, the data model (`priority TEXT NOT NULL DEFAULT 'Medium'`), the API contract, and the UI design are sound and match the code. Five clarifications should be written into the implementation plan, and two statements in `output/architecture.md` should be corrected (DR-2, DR-5). These can be absorbed in the plan or as a small architecture edit by the architecture phase. I did not edit the architecture.
- **Human decision needed at the plan gate:** One. D-1 (400 versus silent fallback) deviates from the requirements default A-6 and answers an open question (Q-1/Q-2) that the requirements asked a human to confirm (DR-1). All other findings are plan-level and need no human decision.
- **Material blockers:** None. No finding stops implementation planning.
- **Recommended path:** Hand off to implementation planning, with the dispositions below carried into the plan. The human approves the plan once at the combined gate, including D-1.

## Coverage check (requirements to architecture)

| Requirement | Architecture coverage | Verdict |
| --- | --- | --- |
| FR-1 create and edit priority | Form select, payload on POST and PUT, validation | Covered. `save()` already sends one payload for both methods (`App.jsx` lines 85-100). |
| FR-2 default Medium, legacy rows | `NOT NULL DEFAULT 'Medium'`, default on create, `task.priority \|\| 'Medium'` on edit | Covered by design. Legacy evidence is manual only (DR-4). |
| FR-3 readable text | `<td>{t.priority}</td>` column | Covered. |
| FR-4 filter and clear | `priority` query param, `All` option | Covered. |
| FR-5 persisted, returned by API, existing behavior kept | `SELECT *` returns the column (app.js lines 44, 67, 101). AND with `q`/`status`. Existing four tests as regression. | Covered. |
| FR-6 automated tests | Five-row test table plus `page.request` API tests | Covered, with test-robustness gaps (DR-5, DR-6). |
| NFR-1 text not color | Text cell, no color dependency | Covered. |
| NFR-2 backward compatibility | Additive column and field, old `INSERT` and `UPDATE` statements still work, `status` untouched | Covered (see "Backward compatibility" below). |
| PC-1..PC-4 | New `002` file, no dependency, parameterized SQL, labels and tests in `e2e/tests/` | Covered. |

Traceability in the architecture (FR/NFR/PC to design section) is complete and accurate. No orphan design elements and no uncovered requirement were found.

## Verified strengths (no action)

- **SQL injection and binding.** The existing `GET` clause builder uses `?` placeholders (app.js lines 31-38) and an allow-listed `ORDER BY` (lines 40-44). The proposed `priority = ?` clause and the `INSERT`/`UPDATE` bindings follow the same pattern. Validating against a three-value allow-list before binding adds a second layer. No interpolation of `priority` into SQL is proposed.
- **Migration safety for existing rows.** `ALTER TABLE tasks ADD COLUMN priority TEXT NOT NULL DEFAULT 'Medium'` is legal in SQLite because the default is a constant. Existing rows read the default with no data rewrite.
- **Re-runs and atomicity.** `migrate.js` skips ids already in `schema_migrations` (lines 12-15, 55) and wraps each file in `BEGIN`/`COMMIT` with `ROLLBACK` on error (lines 17-28). SQLite DDL is transactional, so a failure leaves neither the column nor the `schema_migrations` row.
- **Rollback and old code.** Old code never names `priority`. Its `INSERT` omits the column and gets the default, and its `UPDATE` does not touch it. A code revert with the migrated DB is safe, as the architecture says.
- **Secrets, privacy, permissions.** No new credentials, services, network paths, or personal data. No source text from COD-16 is executed or echoed. The pre-existing open `cors()` and unauthenticated local API (app.js lines 10-11) are unchanged and out of scope.
- **Approval and side effects.** The architecture claims no approval, performs no external write, and keeps commit, push, PR, and deployment out of scope. This matches the project rules.
- **Tech fit.** Plain string column, one helper, native selects, Playwright only. No unnecessary complexity. The rejected alternatives (integer priority, lookup table, table rebuild, client-side filtering) are correctly rejected.

## Findings

Severity scale: High (blocks safe implementation), Medium (should be resolved in the plan or by a human decision), Low (hygiene or hardening), Info (observation). No High findings.

### DR-1 (Medium): D-1 overrides the requirements default and needs a human decision

- **Evidence:** `output/requirements.md` A-6 (line 83) proposes silent fallback and Q-1 (line 108) asks the human to "confirm, or choose 400". `output/architecture.md` D-1 and Design 2 choose 400 for POST, PUT, and GET filter. Current code falls back silently for `status` on both POST (app.js line 61) and PUT (lines 89-91). The GET `status` filter with an unknown value returns an empty list (lines 35-38).
- **Assessment of the 400 decision:** I agree with it on the merits.
  - `priority` is new, so no existing client sends it and nothing regresses. An old frontend bundle or API client that omits the field gets the default on POST and keeps the stored value on PUT.
  - Silent fallback on PUT would discard a user's change without telling them. 400 matches the existing `VALIDATION_ERROR` convention and PC-3. It also makes the contract testable through `page.request`.
  - The cost is deliberate inconsistency with `status`. Its blast radius is small because the UI uses fixed `<select>` options.
- **Impact:** If the human prefers the `status`-style behavior, the API tests and the validation helper change. The decision is inexpensive now and expensive after merge because clients may depend on it.
- **Recommendation:** Keep D-1, but present it at the plan gate as two explicit sub-decisions so the human can accept one and reject the other: (a) invalid priority on POST/PUT returns 400, and (b) invalid priority on the GET filter returns 400 (the alternative is an empty result, as `status` does today).
- **Proposed disposition:** Accept D-1 as proposed. **Needs human confirmation at the plan gate** (the requirements already flagged Q-1 as a human confirmation). Record the final choice in the plan.

### DR-2 (Medium): The "Playwright run begins with `npm run migrate`" mitigation does not exist, and a missing migration fails opaquely

- **Evidence:** `output/architecture.md` risk table row 1 says "The Playwright run begins with `npm run migrate`". In the repo, `test:e2e` is `npm --prefix e2e test` (`package.json` line 10). `playwright.config.js` `webServer` starts `npm --prefix ../backend run dev`, which is `node src/server.js` (`backend/package.json` line 7). Nothing runs `migrate.js`, and the architecture's own "Verified current state" says servers do not auto-migrate. On an unmigrated DB, the first `SELECT`/`INSERT` that names `priority` fails and `app.js` catches it as a generic 500 `INTERNAL_ERROR` "Failed to list tasks" or "Failed to create task" (lines 47-49, 69-71). The UI shows only the message text.
- **Impact:** A contributor with an existing DB who pulls the change and runs the tests sees every test fail with an unhelpful message. The stated mitigation is overstated.
- **Recommendation:**
  1. Correct the risk row: migration is a manual step that precedes starting the backend or running the e2e suite.
  2. Make `npm run migrate` the explicit first command in the plan's test-evidence steps.
  3. Add a one-line upgrade note to `RUNBOOK_LOCAL_DEPLOY.md` (its troubleshooting line 59 already says to rerun `npm run migrate`) and mention it in the PR description. Do not add a startup schema check or auto-migrate: that is new behavior beyond COD-16.
- **Proposed disposition:** Revise (architecture text correction plus plan step and doc note). No human decision.

### DR-3 (Medium): E2E safety. Stale backend reuse and data wipe of the local database

- **Evidence:** `playwright.config.js` sets `reuseExistingServer: true` for both servers (lines 17, 23). The backend runs plain `node src/server.js` with no watch mode, so a backend started before the code change keeps serving old code. `tasks.spec.js` `clearTasks` deletes every task through the API in `beforeEach` (lines 4-10), which empties whichever database the backend uses (`backend/src/db/sqlite.js` line 6, default `backend/data/task_tracker.sqlite`, override `SQLITE_DB_PATH`).
- **Impact:** (a) A stale backend ignores `priority` on POST and the filter on GET, producing confusing failures that look like implementation bugs. (b) The e2e run destroys the developer's local tasks. The architecture notes (b) as existing behavior but only mitigates it for the migration check.
- **Recommendation:** In the plan's verification steps: stop any running backend and frontend first, point `SQLITE_DB_PATH` at a temporary file for both `npm run migrate` and `npm run test:e2e` (Playwright starts the backend with the inherited environment when it does not reuse a server), then run the suite. This also tests migration on a fresh database. Record the exact commands and results.
- **Proposed disposition:** Accept the architecture. Revise the plan's verification procedure. No human decision.

### DR-4 (Medium): FR-2 and NFR-2 legacy-row verification is manual and its procedure is underspecified

- **Evidence:** Architecture Design 4 proposes "create the `tasks` table from 001, insert a row, run `npm run migrate`, and select the row". `migrate.js` reads `process.cwd()/migrations` (line 6) and applies every unapplied file, so `npm run migrate` against an empty temp DB applies 001 and 002 together and cannot produce a pre-002 state. The runner has no "migrate to version N" option. The `sqlite3` CLI may not be installed on this Windows host.
- **Impact:** Without a precise recipe, the one piece of evidence for "existing tasks display as Medium" may be skipped or done against the real DB. Playwright cannot cover it (PC-1), so this is the only legacy-row evidence.
- **Recommendation:** Specify a reproducible recipe in the plan, using only the project's existing `sqlite3` dependency and a temp path: (1) with `SQLITE_DB_PATH` set to a temp file, create the pre-002 state with a short Node ESM script run from `task-tracker-lite/backend` that opens the DB through `src/db/sqlite.js`, executes the 001 SQL, inserts one `tasks` row, and records `001_create_tasks.sql` in `schema_migrations`; (2) run `npm run migrate` from `task-tracker-lite/` and confirm "Applied migration 002_add_task_priority.sql"; (3) `SELECT id, title, priority FROM tasks` returns `Medium`; (4) re-run `npm run migrate` and confirm no second application. Also run `PRAGMA table_info(tasks)` to confirm the column and default. Keep the script out of the repository (or delete it) unless the plan wants it. Report the exact commands and output.
- **Proposed disposition:** Revise the plan (add the recipe). No architecture change. No human decision.

### DR-5 (Medium): Filter tests can pass vacuously during the loading state

- **Evidence:** `App.jsx` renders the table only when `!loading && tasks.length > 0` (lines 193-195), and `fetchTasks` sets `loading` to true on every filter change (line 44). During the fetch the table is unmounted. A negative assertion such as `await expect(page.getByText('Beta Task')).not.toBeVisible()` therefore passes immediately while the new list is still loading. Existing tests avoid the problem only by asserting a positive first (`tasks.spec.js` lines 39-41, 48-50).
- **Impact:** A priority filter that does not filter could pass if the test asserts only the negative first. The architecture's test table does not specify assertion order.
- **Recommendation:** In the plan, require that after each filter or clear action, the first assertion is the positive one (the expected row is visible), followed by the negative assertions. For `All`, assert that every created row is visible again.
- **Proposed disposition:** Revise the plan (test-writing rule). No human decision.

### DR-6 (Low): Locator collisions in the new tests

- **Evidence:** Playwright `getByLabel` is a substring match unless `exact: true`. `getByLabel('Priority')` would match both the form select (`aria-label="Priority"`) and the filter select (`aria-label="Priority filter"`) and fail in strict mode. The architecture mentions only that `Status` uses `{ exact: true }`. Existing non-exact locators (`Title`, `Save`, `Search`, `Status filter`) do not collide with the new labels. Row text also collides: `hasText: 'High'` would match a row whose title contains "High", and `hasText: title` is a substring match (`Task 1` matches `Task 10`).
- **Recommendation:** Use `getByLabel('Priority', { exact: true })` for the form and `getByLabel('Priority filter')` for the filter. Assert the priority through the row's cell, for example `row.getByRole('cell', { name: 'High', exact: true })`. Use titles that contain neither Low, Medium, nor High and are not substrings of one another. Add the optional `priority` parameter to the `createTask` helper only when given.
- **Proposed disposition:** Revise the plan. No human decision.

### DR-7 (Low): D-2 is correct. Verify the runner limitation instead of assuming it, and track the runner defect separately

- **Evidence:** `sqlite.js` `run()` wraps `db.run`, and `migrate.js` calls it once per file (line 20). By node-sqlite3's documented behavior, `Database#run` prepares and executes only the first statement and ignores the remainder. This is consistent with the architecture's reading, but I did not execute it. `001_create_tasks.sql` has a `CREATE TABLE` and then a `CREATE TRIGGER`.
- **Assessment:** A single-statement `002` is the right constraint. A second statement would be dropped silently while `schema_migrations` still records the file as applied, which is the worst failure mode. For the single `ALTER`, the limitation is harmless. Leave the runner alone for COD-16: changing `migrate.js` (for example to `db.exec`) is a behavior change to shared infrastructure outside the story.
- **Recommendation:** Keep D-2. Add to the plan: a header comment in `002` is acceptable (leading comments are part of the single prepared statement), but no second statement. After migration, verify with `PRAGMA table_info(tasks)` and `SELECT id FROM schema_migrations` (also part of DR-4). Record the runner defect as a separate follow-up.
- **Proposed disposition:** Accept D-2. Defer the runner fix as a separate follow-up. No human decision.

### DR-8 (Low): D-3 (no CHECK constraint). Accept, with a corrected rationale

- **Evidence:** 001 has no CHECK on `status`. SQLite allows `CHECK` in `ADD COLUMN` and validates it against existing rows (all `'Medium'`, so it would pass). Widening a CHECK later needs a table rebuild: create, copy, drop, rename, which is multiple statements.
- **Assessment:** The architecture says a rebuild is "risky". The stronger reason is that, given the runner limitation in DR-7, a rebuild cannot be expressed in this runner today, so a CHECK would make a future extra level (the story explicitly scopes out "Critical") a runner-fix project. The cost of no CHECK is that a direct DB edit or a future code path could store an invalid value. Such a row would show under `All` but never under a specific filter. That risk is low in a local single-writer app and is contained by routing all writes through one validated helper.
- **Recommendation:** Accept D-3. State in the plan that all writes of `priority` go through the single `PRIORITIES` constant and helper.
- **Proposed disposition:** Accept. No human decision beyond approving D-3 at the gate.

### DR-9 (Low): Implementation details to pin in the plan (robustness)

- **Evidence and recommendations:**
  1. **Non-string query values.** Express parses `?priority=High&priority=Low` as an array and `priority[a]=b` as an object. The helper must test `typeof value === 'string'` (or rely on `Array.prototype.includes` on the string allow-list, which rejects non-strings) and return 400, not a 500 from a thrown error. The same applies to non-string JSON values on POST and PUT. Add one API test for an array query.
  2. **Case and whitespace.** The design is case-sensitive (A-1), so `high` and ` High` return 400. State this in the test list with one case.
  3. **Validation before write.** On PUT, validate `priority` before running `UPDATE`, so an invalid value never partially updates the task. Add an API test that a rejected PUT leaves the stored task unchanged.
  4. **Explicit INSERT binding.** The architecture says the `INSERT` "omits the column or binds 'Medium'". Choose one: bind the validated value (default `'Medium'` in code) so POST behavior does not depend on the column default and both layers agree.
  5. **Error `details`.** The existing code always returns `details: []`. The additive `[{ field, allowed }]` proposal is harmless and matches the declared `{ error: { code, message, details } }` shape, but tests should assert `code` only. Do not echo the submitted value in the message.
- **Proposed disposition:** Revise the plan. No human decision.

### DR-10 (Low): Accessibility and UI details

- **Evidence:** The list cell carries the priority as text (NFR-1 met). The form select has a visible label and a matching `aria-label` (same pattern as `Status`, lines 158-163). The existing filter selects have `aria-label` only and no visible label (lines 134-145). The architecture follows that pattern for `Priority filter`. The filter grid is a fixed template (line 133) of 4 columns. The proposed 5-column template (about 680px of fixed columns plus a `1fr` column inside a 980px container) fits at the default Playwright viewport, and the existing page has no responsive behavior at small widths.
- **Assessment:** The design meets FR-3 and NFR-1. Visible labels for the filter selects, any responsive layout, and announcing result counts are pre-existing gaps and not required by COD-16. If color is later added to supplement the text, contrast and the unchanged overdue row background (`#fff3f3`, asserted by the existing test) need checking.
- **Recommendation:** Keep the consistent `aria-label` pattern. Reset `form.priority` to `'Medium'` in `startCreate` (also called after a successful save) so the form does not carry the previous priority into the next create. Add a test that the form's Priority select shows Medium after a save, which also guards that reset.
- **Proposed disposition:** Accept. Defer visible filter labels as a possible separate improvement. No human decision.

### DR-11 (Info): Trigger observation (`tasks_updated_at`)

- **Evidence:** Same single-statement limitation as DR-7. The architecture hedges ("probably", "I did not confirm"). I also could not confirm it: no database file exists in the workspace and I cannot execute Node.
- **Assessment:** The reasoning is plausible, and the decision (COD-16 does not depend on the trigger, and `002` has exactly one statement) is correct whether or not the trigger exists. If the trigger is absent, `updatedAt` never changes after an update, which is a pre-existing defect unrelated to priority. If the trigger exists, it does not interfere with `ADD COLUMN`.
- **Recommendation:** Add a one-command check to the DR-4 recipe, `SELECT name FROM sqlite_master WHERE type = 'trigger'`, on a DB created by the runner alone (not by the DR-4 script, which executes 001 in a way that may differ), and report the result as a separate follow-up. Do not fix it in COD-16. The plan should not assert `updatedAt` behavior in any test.
- **Proposed disposition:** Accept as stated. Defer the fix as a follow-up. No human decision.

### DR-12 (Low): Re-run and partial-state recovery

- **Evidence:** SQLite `ADD COLUMN` has no `IF NOT EXISTS`. If a database already has a `priority` column (for example from a hand-edit or an experimental branch) but no `schema_migrations` row for `002`, `npm run migrate` fails with a duplicate-column error, rolls back, and exits non-zero. The failure is loud and safe.
- **Recommendation:** No design change. Add a line to the runbook note (DR-2): if migration 002 fails with a duplicate column, the DB was altered outside the runner. Use a fresh DB or contact the owner. Do not hand-edit the DB file (PC-2).
- **Proposed disposition:** Accept. No human decision.

## Backward compatibility of D-1 versus the existing status fallback

- No existing client sends `priority`, so the 400 cannot break any current caller.
- A stale frontend bundle or a script that omits `priority` keeps working: POST defaults to Medium, PUT keeps the stored value.
- The inconsistency is limited to invalid input on a new field. The architecture records it as a risk and leaves `status` untouched, which is the right scope boundary. Making `status` strict would be a behavior change outside COD-16.
- Responses gain one field, `priority`. This is additive for the `{ task }` and `{ tasks }` shapes.

## Failure modes and recovery summary

| Failure | Behavior | Recovery |
| --- | --- | --- |
| Migration not run before new backend | Generic 500 on list, create, update (DR-2) | Run `npm run migrate`, restart the backend |
| Migration fails mid-run | Rolled back, no `schema_migrations` row, non-zero exit | Fix the cause, re-run |
| Migration re-run | No-op for applied ids | None needed |
| Duplicate column from an out-of-band edit | Loud failure and rollback (DR-12) | Fresh DB |
| Stale backend process during e2e | Old behavior served (DR-3) | Restart servers before running tests |
| Invalid priority on write or filter | 400 `VALIDATION_ERROR`, shown through the existing `role="alert"` | User corrects input |
| Code revert after migrate | Safe, column is ignored by old code | None needed |

## Proposed dispositions for the combined implementation-plan gate

All dispositions are proposals for the human gate. None is approved.

| ID | Severity | Disposition | Human decision? |
| --- | --- | --- | --- |
| DR-1 (D-1, 400 for invalid priority; two sub-decisions) | Medium | Accept D-1, confirm Q-1/Q-2 | Yes, confirm at the plan gate |
| DR-2 (migration prerequisite, claim correction, runbook note) | Medium | Revise architecture text and plan | No |
| DR-3 (temp DB and fresh servers for e2e) | Medium | Revise plan verification steps | No |
| DR-4 (legacy-row recipe) | Medium | Revise plan | No |
| DR-5 (assert positive first) | Medium | Revise plan | No |
| DR-6 (exact locators, row-scoped cell assertions) | Low | Revise plan | No |
| DR-7 (D-2, keep one statement; runner defect separate) | Low | Accept D-2, defer runner fix | No |
| DR-8 (D-3, no CHECK) | Low | Accept D-3 | Approve with the plan |
| DR-9 (validation details) | Low | Revise plan | No |
| DR-10 (accessibility, form reset) | Low | Accept, defer visible filter labels | No |
| DR-11 (trigger observation) | Info | Accept, defer follow-up | No |
| DR-12 (re-run and partial state) | Low | Accept | No |
| D-4 (Playwright only, manual legacy check) | n/a | Accept, with the DR-4 recipe | Approve with the plan |

## Open questions for the human gate

- **Q-1/Q-2 (DR-1):** Confirm 400 for an invalid priority on POST and PUT, and separately on the GET filter. If not confirmed, the fallback is the requirements default A-6 (fall back on write, empty result or ignore on filter).
- No other question blocks planning. Q-3 (AND), Q-4 (omit keeps), Q-5 (placement), and Q-6 (no persistence) use the requirement defaults and need only the normal confirmation through plan approval.

## Approval status

- **Design review:** Complete. No separate design-review approval is requested.
- **Combined implementation-plan approval:** Not yet prepared or given. It is the first routine human checkpoint and must cover the requirements, the architecture, and these dispositions, with D-1 called out explicitly.
- **Authorization for writes, commits, PRs, and deployment:** None given or inferred.

## Next action

Hand off to implementation planning. The plan should (1) carry the dispositions above, (2) list `npm run migrate`, `npm run build:frontend`, and `npm run test:e2e` with the temp-DB and fresh-server setup from DR-3, (3) include the DR-4 legacy-row recipe, and (4) present D-1 for explicit human confirmation at the plan gate.
