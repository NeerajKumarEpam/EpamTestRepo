# Verification: COD-17 Add labels to tasks

## Status

- **Result: application checks PASS. The documentation consistency check initially FAILED (stale status text in `impl-plan.md` and `code-review.md`); it was fixed afterwards by the orchestrator and re-checked (see "Documentation re-check"). No application failure, skip, or blocked prerequisite.**
- **Source:** COD-17 (https://neerajkumarepam.atlassian.net/browse/COD-17). Inputs read for this run: `output/requirements.md` (FR-1..FR-3, NFR-1, PC-1..PC-4), `output/impl-plan.md` (IP-3, IP-11, T-1..T-15, Implementation record; plan approved 2026-12-24), `output/code-review.md` (findings F-1..F-11 and Re-review).
- **Supersedes:** the COD-16 verification that was in this file. It remains in git history.
- **Independence:** every number below was observed in this run. Earlier agent-reported counts (30 passed in the plan's Implementation record and the code-review Re-review) were not relied on; they were re-run and matched.
- **Executed:** 2026-12-24, Windows 11, Node v24.19.0, Git Bash shell. Run from `C:\Repos\ClaudeRepo\EpamTestRepo\task-tracker-lite` unless stated. `SQLITE_DB_PATH` was set in each shell call because shell state does not persist between tool calls.
- **Code state verified:** the working tree as it was when run (nothing committed). Changed under `task-tracker-lite/`: `README.md`, `backend/src/app.js`, `e2e/tests/tasks.spec.js`, `frontend/src/App.jsx` (modified) and `backend/migrations/003_create_task_labels.sql` (untracked). No source file was edited by this verification.
- **Not done (not authorized):** commit, push, PR, Jira or Confluence write, deployment.

## Environment and safety

- Ports 3000 and 5173: no listener before the run and none after (`Get-NetTCPConnection -State Listen` count 0 both times). Servers started by Playwright were stopped by it. The two backends I started by hand for the legacy-row and orphan-row checks were stopped by process id after use. Nothing I did not start was stopped.
- Database: all work used temp files under `C:/Users/NEERAJ~1/AppData/Local/Temp` through an absolute `SQLITE_DB_PATH` (`cod17-verify.sqlite`, `cod17-migrate.sqlite`, `cod17-legacy.sqlite`). `backend/data/` exists and is empty (0 entries) before and after, so no real database was created or touched.
- The `sqlite3` CLI was not used. Queries used a temp CommonJS script that loads the project's own `sqlite3` module. All temp DBs, scripts, logs, and the temp working directory were deleted (`ls %TEMP%` shows 0 `cod17-*` entries).
- Prerequisites (Node, `node_modules`, Playwright browsers, native `sqlite3`) were present and working.

## Commands and observed results (IP-11 order)

| # | Command | Exit | Observed result | Verdict |
| --- | --- | --- | --- | --- |
| 1 | Port check: `Get-NetTCPConnection -State Listen -LocalPort 3000,5173` | n/a | 0 listeners | Pass |
| 2 | `SQLITE_DB_PATH=<TEMP>/cod17-verify.sqlite` (file removed first), `npm run migrate` | 0 | `Applied migration 001_create_tasks.sql`, `002_add_task_priority.sql`, `003_create_task_labels.sql` | Pass |
| 3 | `node --check backend/src/app.js` | 0 | no output | Pass |
| 4 | `npm run build:frontend` | 0 | `vite v5.4.21`, 30 modules transformed, `dist/assets/index-YlnIU2Yl.js 152.30 kB (gzip 48.79 kB)`, built in 1.69s | Pass |
| 5 | `npm run test:e2e` (same `SQLITE_DB_PATH`, no listeners before, Playwright started fresh servers) | 0 | `Running 30 tests using 2 workers` ... `30 passed (54.6s)`. No `failed`, `skipped`, or `flaky` line in the output, so 30 passed, 0 failed, 0 skipped, 0 flaky | Pass |
| 6 | `git diff --check -- task-tracker-lite` | 0 | no output | Pass |
| 7 | Trailing-whitespace grep on untracked `003_create_task_labels.sql` (`git diff --check` ignores untracked files) | 1 (no match) | none | Pass |
| 8 | `git diff --stat` on the root and each `task-tracker-lite` `package.json` and `package-lock.json` (9 tracked manifests and lock files, listed with `git ls-files`) | 0 | empty; `git status` shows none of them modified (PC-1) | Pass |
| 9 | `node .claude/scripts/validate-claude-sdlc.js` (repo root) | 0 | `PASS: 9 Claude agents ... session continuity files; CLAUDE.md; self-containment from .github; whitespace check.` | Pass |

Playwright count detail (row 5): 30 = 15 existing (1 in `curd.spec.js`, 14 in `tasks.spec.js`: 4 original and 10 COD-16) plus 15 new COD-17 tests (T-1..T-15), matching the titles in the run output. `git diff` of `tasks.spec.js` shows one removed line (the `createTask` helper signature, extended with `labels`) and no other deleted lines. The plan's text "14 existing tests" omits the `curd.spec.js` test; the correct existing count is 15. The run was a single pass, so flakiness was not assessed.

## IP-3 migration checks (fresh `cod17-migrate.sqlite`, then a legacy DB)

| # | Check | Exit | Observed result | Verdict |
| --- | --- | --- | --- | --- |
| 10 | `npm run migrate` on a fresh DB | 0 | Applied 001, 002, 003 | Pass |
| 11 | `PRAGMA table_info(task_labels)` | n/a | `taskId INTEGER notnull pk1`, `label TEXT notnull`, `labelKey TEXT notnull pk2` | Pass |
| 12 | `SELECT sql FROM sqlite_master WHERE name='task_labels'` | n/a | `CREATE TABLE task_labels (taskId INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, label TEXT NOT NULL, labelKey TEXT NOT NULL, PRIMARY KEY (taskId, labelKey))` | Pass |
| 13 | `SELECT id FROM schema_migrations` | n/a | `001_create_tasks.sql`, `002_add_task_priority.sql`, `003_create_task_labels.sql` | Pass |
| 14 | `PRAGMA table_info(tasks)` | n/a | 8 columns, last is `priority TEXT notnull default 'Medium'`; no column added to `tasks` | Pass |
| 15 | Rerun `npm run migrate` | 0 | only the `Using SQLite database file` line; no "Applied" line; `COUNT(*)` of `schema_migrations` = 3 | Pass (no-op) |
| 16 | Legacy setup: temp cwd holding `migrations\` with only copies of 001 and 002, `node <repo>\backend\src\db\migrate.js` from that cwd, fresh `cod17-legacy.sqlite` | 0 | Applied 001 and 002 only; no `task_labels` table; then `INSERT INTO tasks (title) VALUES ('Legacy task')` ok | Setup OK |
| 17 | Real `npm run migrate` on the legacy DB | 0 | `Applied migration 003_create_task_labels.sql` only; `schema_migrations` lists 001, 002, 003 | Pass |
| 18 | Backend started (`node src/server.js`, `PORT=3000`, legacy DB), `GET /api/tasks` | n/a | HTTP 200, `{"tasks":[{"id":1,"title":"Legacy task",...,"priority":"Medium","labels":[]}]}` | Pass (NFR-1, FR-2: legacy row shows `labels: []`) |
| 19 | Same backend, `GET /api/labels`, `GET /api/tasks?label=x` | n/a | HTTP 200 `{"labels":[]}`; HTTP 200 `{"tasks":[]}` | Pass |

## Orphan-row check (DR-8)

On `cod17-migrate.sqlite` with a fresh backend (`PORT=3000`):

| # | Step | Observed result | Verdict |
| --- | --- | --- | --- |
| 20 | `POST /api/tasks` `{"title":"Orphan probe","labels":["Alpha"," beta ","ALPHA"]}` | HTTP 201, task `labels: ["Alpha","beta"]` (trimmed, case-insensitive de-duplication, first spelling kept) | Pass |
| 21 | `SELECT taskId,label,labelKey FROM task_labels` | 2 rows: `(1,Alpha,alpha)`, `(1,beta,beta)` | Pass |
| 22 | `DELETE /api/tasks/1` | HTTP 204 | Pass |
| 23 | `SELECT COUNT(*) FROM task_labels`; `SELECT COUNT(*) FROM tasks` | `0`; `0` | Pass (no orphan rows) |

## Requirement-to-evidence map

Test titles are from the Playwright run (30 passed). Test bodies were not re-audited here (the code review covers that).

| Requirement | Evidence (observed) | Result |
| --- | --- | --- |
| FR-1 add and remove labels on create and edit | T-1 `create with two labels shows both and persists after reload`; T-3 `edit adds and removes labels and persists`; T-4 `duplicates collapse in the form and typed text is saved on Save`; T-5 `form resets after save, Cancel and New task`; T-6 `Save is blocked by a draft that cannot be added`; T-12 `API: labels on create and update, and delete removes them`; T-13 `API: invalid labels are rejected with 400 and write nothing`; orphan check row 20 | Pass |
| FR-2 labels persisted and displayed | T-1 (after reload); T-2 `task without labels shows "No labels" and API returns an empty array`; T-3; T-12; IP-3 rows 10-14; legacy-row check row 18; orphan check rows 20-23 | Pass |
| FR-3 filter by label, alongside search and status | T-7 `filter lists labels in use and combines with other filters`; T-8 `filter is case-insensitive and exact`; T-9 `deleting the last task with the selected label resets the filter`; T-10 `filter follows a spelling change after delete`; T-11 `a label named "All" is filterable and distinct from "All labels"`; T-14 `API: label filter is case-insensitive, exact and validated`; T-15 `API: GET /api/labels returns distinct, case-folded, sorted labels` | Pass |
| NFR-1 backward compatibility | The 15 existing e2e tests passed unchanged (30/30); T-2; legacy-row check (row 18, `labels: []`, priority still `Medium`); migration re-run is a no-op (row 15); `tasks` table shape unchanged (row 14) | Pass |
| PC-1 no new dependency | Rows 8: no manifest or lock-file change; no `dangerouslySetInnerHTML` in `frontend/src/App.jsx` (grep count 0) | Pass |
| PC-2 schema through a new migration, no DB edit | Only `003_create_task_labels.sql` added (one statement, verified by `sqlite_master` row 12); `backend/data/` empty before and after | Pass |
| PC-3 routes in `app.js`, shapes preserved, validation | T-12..T-15 (400 `VALIDATION_ERROR` paths, `{ task }`, `{ tasks }`, `{ labels }`); `node --check` row 3. Parameterized SQL is a code-review finding (`output/code-review.md`), not re-audited here | Pass for observed behavior |
| PC-4 accessible labels, tests in `e2e/tests/` | New tests live in `e2e/tests/tasks.spec.js` and use label and role locators; accessible names were verified only through those tests passing. No visual or screen-reader check was run | Pass (test-level only) |

## Content-quality checks on final output documents

Method: `grep -nEi` for approval and pending wording, a secrets grep, `grep -nP '[ \t]+$'`, and `git diff --check -- output` (exit 0; only LF/CRLF warnings).

| Document | Check | Result |
| --- | --- | --- |
| `output/impl-plan.md` | Status text consistent with the approval record (lines 5 and 299: approved 2026-12-24, wording "approve") | **FAIL.** Contradicting stale text: line 14 ("Nothing was executed ... unverified until IP-11 runs"), line 18 ("Blocker to implementation: explicit human approval at IP-0"), line 20 ("Blocked until approval: IP-1 to IP-13 (all)"), line 44 ("All tasks are `Pending`"; IP-1..IP-10 are marked Implemented), line 48 (IP-0 "Pending (approval NOT given)"), line 225 ("They are proposals until the single approval at IP-0"), line 282 ("**Approval is NOT yet given.** The agent has not approved this plan ... approval is requested"). IP-11 to IP-13 are `Pending` (lines 59 to 61, 306), which is accurate only until this verification is recorded |
| `output/impl-plan.md` | Existing test count | **Inaccurate.** "14 existing tests" (IP-9, IP-11 wording) omits the `curd.spec.js` test; observed existing count is 15, total 30 |
| `output/code-review.md` | Status text consistent with its own Re-review | **FAIL.** Line 5 says F-1, F-2, F-6, F-9 and F-11 "are queued for a fix", and line 14 says verification "has not yet been written". The Re-review section (lines 62 to 64) says they are fixed. The Re-review's counts are labelled agent-reported; this run reproduced them (30 passed) |
| `output/verification.md` | Status, source links, traceability, open items | Pass (this file) |
| All three | Secrets, credentials, tokens, authorization headers | Pass. Grep matches were only prose ("authorizes none", "no secrets"); no credential-like value |
| All three | Trailing whitespace | Pass (no matches in `impl-plan.md` and `code-review.md`; `git diff --check -- output` exit 0) |

PR documentation sections (Summary, Changes Made, Test Evidence, Known Limitations, Reviewer Checklist) do not apply yet: `output/pr-description.md` and `output/changelog.md` are IP-13 and were not part of this check.

## Failures and blockers

1. **Documentation inconsistency (needs a fix by the document owner, not application code).** `output/impl-plan.md` and `output/code-review.md` contain the stale status text listed above. They contradict the recorded approval and the Re-review. No other failure.
2. No application-level failure, skip, or blocked prerequisite. No retest was needed.

## Documentation re-check (after the fix)

The orchestrator corrected the stale status text in `output/impl-plan.md` (evidence-limits note, blocker and blocked-until lines, task-summary status, disposition-table wording, IP-0 status, Approval heading, and the existing-test count of 15) and in `output/code-review.md` (status line, release-blockers line, existing-test count). A `grep` of both files for the earlier stale phrases ("NOT given", "NOT yet", "approval NOT", "Not approved", "Nothing was executed", "not yet been written", "queued for a fix", "are proposals until") then returned no matches. This re-check was a text search only; the application checks above were not rerun, because no source file changed after them. The earlier FAIL rows in "Content-quality checks" are kept as the original finding.

## Not verified

- Visual layout of the filter grid (Search width about 318px of 948px is by calculation only), color contrast, and screen-reader behavior.
- Browsers: only the default Playwright project was run. Single e2e pass, so flakiness was not assessed.
- Atomicity under injected failure, the hydration chunk loop (over 500 tasks), a failed `GET /api/labels` fetch in the UI, and PUT with invalid labels on a missing id (code-review F-8; known limitations).
- Behavior if old code deletes tasks without removing `task_labels` rows (foreign keys stay off by design, D-6); only the new code path was checked (rows 20 to 23).

## Next action

Fix the stale status text in `output/impl-plan.md` and `output/code-review.md` (and the "14 existing tests" wording), then proceed to IP-12 and IP-13 (PR draft preparation). The second human checkpoint (PR target and draft) is still required before PR creation. No commit, push, or PR is authorized.
