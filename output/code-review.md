# Code Review: COD-17 Add labels to tasks

## Status and scope

**Status: Review complete (read-only, by code reading). No release blockers. F-1, F-2, F-6, F-9 and F-11 were fixed and re-checked (see Re-review). The rest are recorded as known limitations or optional.** Written by the orchestrator from the `sdlc-code-review` result. The reviewer ran no commands: `node --check`, the build, the migration and Playwright were blocked by its read-only guard. Every runtime claim is unverified until `output/verification.md`.

- **Diff reviewed:** `git diff -- task-tracker-lite` plus the untracked `backend/migrations/003_create_task_labels.sql`, read directly. Nothing is committed.
- **Files:** `backend/migrations/003_create_task_labels.sql`, `backend/src/app.js`, `frontend/src/App.jsx`, `e2e/tests/tasks.spec.js`, `README.md` (all under `task-tracker-lite/`). The manifests and lock files are unmodified.
- **Intent sources:** `output/impl-plan.md` (IP-2 to IP-10, T-1 to T-15), `output/requirements.md` (FR-1 to FR-3, NFR-1, PC-1 to PC-4), `output/architecture.md` (D-1 to D-8).
- **Not an approval.** The two human gates are unchanged.

## Release blockers

None. There are no blocker or major findings. Release readiness was then checked in `output/verification.md`, where the application checks passed.

## Checklist results

| Area | Result |
| --- | --- |
| Correctness against FR-1 to FR-3, NFR-1, PC-1 to PC-4 | Met by code reading |
| SQL injection and parameterization | Pass. Every value is bound with `?`. The only interpolated text is a fixed placeholder list. |
| Validation and 400 shapes | Pass. Minor gap F-5. |
| Transactions | Pass. `BEGIN IMMEDIATE`, guarded rollback, 404 on a concurrent delete. |
| Migration | Pass by reading. One statement. |
| Frontend state, filter reset, request ordering | Pass with minor items F-1 and F-2 |
| Accessibility names and collisions | Pass. Nits F-9 and F-10. |
| React rendering | Pass. Labels are text children only. |
| Tests | Good coverage. Minor gaps in F-8. |
| Dependencies | Pass. No manifest or lock-file change. |
| Scope | Pass. Only planned files changed. |
| Existing behavior preserved | Pass by reading. The 15 existing tests (14 in `tasks.spec.js`, 1 in `curd.spec.js`) are unchanged and no existing test indexes table cells. |

## Findings

| ID | Severity | Location | Evidence and impact | Suggested fix | Disposition |
| --- | --- | --- | --- | --- | --- |
| F-1 | minor | `App.jsx:96-123`, `:217`, `:233` | `fetchTasks` has the `fetchSeq` guard, but `fetchLabels` has none. A slow older `/api/labels` response can overwrite newer options and wrongly reset or re-point the filter. | Add a `labelsSeq` ref counter and apply only the latest response. | Fix |
| F-2 | minor | `App.jsx` `onLabelKeyDown`, `labelMsg` | The inline message lingers while the user edits the draft. | Call `setLabelMsg('')` in the draft input's `onChange`. | Fix |
| F-3 | minor | `app.js:201-204`, `:95` | The task rows and the label hydration are two reads, not one snapshot. The plan accepts this risk. | Accept and record in the PR Known Limitations. | Known limitation |
| F-4 | minor | `App.jsx` payload, `app.js` PUT | An edit save sends the full `labels` array (replace semantics, D-6), so it overwrites changes made by another client during the edit. | Design-accepted. Record in the PR Known Limitations. | Known limitation |
| F-5 | minor | `app.js:43` | Some blank-looking characters (U+3164, U+2800) pass validation and render as an empty-looking chip. Not a security issue. DR-6 documents the limit. | Optional stricter rule, otherwise record as a limitation. | Known limitation |
| F-6 | nit | `app.js:43` | The surrogate alternatives are redundant with `\p{Cs}`. | Use `/[\p{Cc}\p{Cf}\p{Cs}]/u`. | Fix |
| F-7 | nit | `app.js`, `App.jsx:5-6` | The max-labels message is duplicated, and the limits are repeated on the client. | Extract a helper and add a pointer comment. | Optional, not fixed |
| F-8 | minor | `e2e/tests/tasks.spec.js` | Untested paths: the hydration chunk loop (over 500 tasks), PUT with invalid labels on a missing id, a failed choices fetch, a server 400 through `role="alert"`. T-13 packs about 17 POST and 17 PUT cases into one test. | Optionally add a PUT 404 assertion and a `page.route` failure test. Splitting T-13 is optional. | Optional, noted as a limitation |
| F-9 | nit | `App.jsx` `onLabelKeyDown` | `preventDefault()` runs before the `isComposing` check, and Safari's confirming Enter can add a label. | Also skip on `keyCode === 229` and move `preventDefault()` after the check. | Fix |
| F-10 | nit | `App.jsx` labels group | The group name is announced twice. The `role="status"` message is a deliberate DR-10 choice. | Use `aria-labelledby`. | Optional, not fixed |
| F-11 | nit | `app.js:149` | `class TaskGoneError` is declared inside `createApp()`. | Move it to module scope. | Fix |

## Observations that are not findings

- **Case rule:** `labelKey` is NFC, lowercase, NFC. Full case folding ("ß" against "SS") is unsupported, as documented in DR-6 and approval item 4.
- **Layout:** The filter grid is `1fr 130px 110px 150px 100px 100px`. Search keeps about 318px of 948px by calculation. It was not checked in a browser.
- **Tests:** No fixed sleeps. Positive assertions come before negative ones. Tests are order-independent because `beforeEach` clears tasks through the API. NFC and NFD forms and zero-width inputs are covered.
- **Busy timeout:** The reviewer believes `node-sqlite3` defaults to a 1000 ms busy timeout. This is unverified.

## Verdict

No release blockers. The change matches FR-1 to FR-3, NFR-1 and PC-1 to PC-4 by code reading, and all SQL is parameterized. Fix F-1, F-2, F-6, F-9 and F-11, then run integrated verification (IP-11). F-3, F-4, F-5 and F-8 go into the PR Known Limitations. A failure in verification would change this verdict.

## Re-review

F-1, F-2, F-6, F-9 and F-11 are fixed. The orchestrator confirmed each change in `frontend/src/App.jsx` (`labelsSeq` guard, `setLabelMsg('')` on draft change, the `isComposing` and `keyCode === 229` check before `preventDefault`) and `backend/src/app.js` (`LABEL_FORBIDDEN_CHARS = /[\p{Cc}\p{Cf}\p{Cs}]/u`, `TaskGoneError` at module scope) by grep. The developer reported, from `task-tracker-lite/` on a temp DB: `node --check backend/src/app.js` OK, `npm run build:frontend` built, `npm run migrate` applied 001 to 003, and `npm run test:e2e` gave 30 passed, 0 failed, 0 skipped with fresh servers. These counts are agent-reported and are rerun independently in `output/verification.md`.

F-3, F-4, F-5 and F-8 stay as known limitations for the PR draft. F-7 and F-10 are optional nits and were not fixed. No new findings were raised, and no re-review by a second reviewer agent was run for these small changes.
