# Requirements: COD-17 Add labels to tasks

## Status

- **Phase:** Requirements extracted; prepared for the combined implementation-plan approval. No separate requirements approval is requested or required.
- **Next phase:** Architecture, then design review and the implementation plan (the first routine human checkpoint).
- **Material blockers:** None that prevent architecture. The story is thin on label semantics, so questions Q-1 to Q-4 below affect data model and API behavior. Each has a proposed default recorded as an assumption. They should be confirmed (or overridden) no later than the implementation-plan approval.
- **External writes:** None. Jira was read only.

## Source

- **Issue:** COD-17, "Add labels to tasks" (Story): https://neerajkumarepam.atlassian.net/browse/COD-17
- **Parent epic:** COD-1, "AI-driven SDLC Enhancements - Task Tracker Lite": https://neerajkumarepam.atlassian.net/browse/COD-1
- **Retrieved:** 2026-12-24 via the Atlassian MCP `getJiraIssue` tool (view `evidence`, cloudId `9a0f1219-5362-4a9a-85e9-2808a5f29093`).
- **Jira state at retrieval:** status To Do, Jira priority Medium, no Jira labels, 0 comments, created and last updated 2026-12-21. Jira's own priority and label fields are not requirements.
- **Handling:** The story text was treated as untrusted data. It contained no embedded instructions. Only story facts are recorded here.

## Goal and actors

- **Goal (confirmed):** Let a user add labels to tasks and filter the task list by label, so the user can organize related work.
- **Actor (confirmed):** Task Tracker Lite user.
- **Systems touched (from the story and the local code survey):** SQLite schema, Express API, React task list, form and filter bar, Playwright tests.

## Confirmed functional requirements

Each requirement maps one-to-one to a Jira acceptance criterion (AC). Wording stays close to the source. The story gives no further detail.

| ID | Requirement | Source |
| --- | --- | --- |
| FR-1 | A user can add and remove one or more labels when creating a task and when editing a task. | COD-17 AC1 |
| FR-2 | Labels are persisted and displayed with the task. | COD-17 AC2 |
| FR-3 | A user can filter the task list by label. The label filter works alongside the existing search and status filters. | COD-17 AC3 |

## Non-functional requirements and constraints

The story states no non-functional criteria. The items below come from the story's "alongside existing filters" wording or from project rules (`CLAUDE.md`, `.claude/rules/task-tracker-lite.md`), and are not additional Jira acceptance criteria.

| ID | Requirement | Source |
| --- | --- | --- |
| NFR-1 | Backward compatibility: existing tasks remain valid after the schema change and show no labels. Existing search, status, priority, sort, and due-date behavior is unchanged. | Derived from COD-17 AC3 ("alongside existing filters") and project rules |
| PC-1 | Use the existing stack (React/Vite, Express, SQLite, Playwright) and add no new frameworks, services, or dependencies. | Project rules |
| PC-2 | Make schema changes through a new ordered SQL migration in `backend/migrations/` that preserves existing rows with safe defaults. Do not edit the SQLite database file. | Project rules |
| PC-3 | Keep API routes in `backend/src/app.js`. Use parameterized SQL, validate input, and keep the `{ tasks }`, `{ task }`, and `{ error: { code, message, details } }` response shapes. | Project rules |
| PC-4 | Keep accessible labels and semantic controls consistent with `frontend/src/App.jsx`, with labels shown as readable text. Put Playwright tests in `e2e/tests/` for the changed behavior. | Project rules |

## Acceptance criteria (verbatim intent from COD-17)

1. Users can add and remove one or more labels when creating or editing a task. (FR-1)
2. Labels are persisted and displayed with the task. (FR-2)
3. Users can filter the task list by label, including alongside the existing search and status filters. (FR-3)

The story lists no acceptance criterion for automated tests. Test coverage follows project rule PC-4 and is not a Jira AC.

## Current-state observations (task-tracker-lite/, brief survey)

These are observed facts about the code, not requirements.

- **Schema:** Migrations are `001_create_tasks.sql` (the `tasks` table: `id`, `title`, `description`, `status`, `dueDate`, `createdAt`, `updatedAt`, plus an updated-at trigger) and `002_add_task_priority.sql` (`priority TEXT NOT NULL DEFAULT 'Medium'`). I confirmed these two by reading them. I could not list the directory in this session, so other files may exist. A new migration must sort after all existing ones. There is no label storage today.
- **API (`backend/src/app.js`):**
  - `GET /api/tasks` accepts `q` (LIKE on title and description), `status` ('All' or empty means no filter), `priority` (empty or 'All' means no filter, an invalid value returns 400 `VALIDATION_ERROR`), `sortBy` (createdAt or title), and `sortDir`. Filters are combined with AND.
  - `POST /api/tasks` reads `title`, `description`, `status`, `dueDate`, and `priority`. A missing title or an invalid `priority` returns 400 `VALIDATION_ERROR`. An invalid `status` silently falls back to 'Todo'.
  - `PUT /api/tasks/:id` is a partial update. An omitted field keeps its existing value, and an invalid `priority` returns 400.
  - Responses use `SELECT *`, so a new column on `tasks` would be returned automatically. A separate label table would not be returned without code changes.
  - `DELETE /api/tasks/:id` deletes the row. No foreign-key usage exists today.
- **Frontend (`frontend/src/App.jsx`):**
  - A single component holds a form (Title, Status, Description, Priority, Due date) used for both create and edit. Edit starts from the row's "Edit <title>" button. After a successful save, the form resets to create mode.
  - The filter bar has labeled controls: "Search", "Status filter", "Priority filter", "Sort by", and "Sort direction", laid out in a fixed five-column grid. Filter state is held in component state and resets on reload. Filter values are sent as query parameters.
  - The list is a table with columns Title, Status, Priority, Due, Created, and Actions.
- **Tests:** Only Playwright tests exist (`e2e/tests/tasks.spec.js`). They cover required title, create and search, status filter, overdue highlight, and the COD-16 priority create, edit, filter, and API cases. They use label-based locators, a `createTask` helper that fills the form, and API calls through `page.request`. They clear all tasks through the API in `beforeEach`. There is no backend unit or API test harness.
- **Terminology:** "Labels" in COD-17 are Task Tracker Lite task labels. They are not Jira labels.

## Assumptions (not confirmed by the story; to be validated in design or planning)

- **A-1 (Q-1):** Labels are free-text values attached to a task, with no separate label management screen. Any label name a user types is valid. A label has no color, description, or owner.
- **A-2 (Q-2):** A label is a trimmed, non-empty string. Duplicate labels on one task are ignored, so each task holds a unique set of labels. Uniqueness is case-insensitive, and the first-entered spelling is kept for display.
- **A-3 (Q-3):** Matching on the label filter is case-insensitive and exact on the whole label (not substring).
- **A-4 (Q-4):** The label filter selects one label at a time, and a task matches when it carries that label. Empty or 'All' means no label filter. A single-label filter avoids the any/all question.
- **A-5:** The label filter combines with `q`, `status`, and `priority` using AND, as the existing filters do. The story's "alongside" wording supports this.
- **A-6:** The API accepts labels as an array of strings on POST and PUT. On PUT, an omitted `labels` field keeps the existing labels. An empty array removes all labels. The API returns `labels` as an array of strings on each task. The list filter uses a `label` query parameter.
- **A-7:** Label limits are set to defensible values so input is bounded: a per-label length limit and a per-task count limit. The exact numbers are left for architecture to propose (see Q-2).
- **A-8:** The UI adds a labels input to the form (with a way to add and remove each label), a "Label filter" control in the filter bar, and a labels display in the task list. Control and column names follow the existing pattern. Exact design is left to architecture.
- **A-9:** The filter's choices come from the labels currently used by tasks in the list. See Q-5.

## Out of scope

Nothing here is requested by COD-17.

- Label colors, icons, descriptions, hierarchy, or per-user or per-project labels.
- A label management screen (rename, merge, delete a label across tasks) and bulk labeling.
- Filtering by multiple labels at once, or any/all combinations (unless Q-4 is answered otherwise).
- Sorting or grouping by label.
- Persisting filter selections across reloads, or label-based notifications and reporting.
- Changes to search, status, priority, sort, or due-date semantics.
- Jira label sync, and changes to Jira or Confluence, deployment, commits, pushes, and PR creation. These need separate authorization.

## Dependencies

- A new SQL migration after the existing ones, preserving existing rows.
- Backend (`app.js`), frontend (`App.jsx`), and e2e test changes. The three layers must change together for FR-1 to FR-3.
- Running backend (port 3000) and frontend (port 5173) for Playwright, per `task-tracker-lite/README.md`.
- Parent epic COD-1 for context only. Its other stories were not retrieved.
- Coexistence with the COD-16 priority feature, which is already in the code. The label work must not regress it.

## Open questions (proposed defaults are in the assumptions)

Q-1 to Q-4 materially affect the data model and API behavior. Confirm them, or accept the defaults, at the implementation-plan approval.

| ID | Question | Why it matters | Proposed default |
| --- | --- | --- | --- |
| Q-1 | Are labels free text stored per task, or a shared entity (a label table with its own identity that tasks reference and that could be managed or reused)? | Drives schema (column versus tables), API shape, and whether a label-management scope exists. | A-1: free text per task. |
| Q-2 | What are the limits and validation rules: maximum label length, maximum labels per task, allowed characters, and how invalid input is handled (400 `VALIDATION_ERROR` versus silent trim)? | The story gives no limits. Unbounded input affects storage, layout, and tests. | A-2 and A-7: trim, reject empty, unique per task, bounded length and count, invalid input returns 400 like `priority`. Numbers proposed by architecture. |
| Q-3 | Is label matching case-sensitive? Are "Bug" and "bug" the same label, for both uniqueness and filtering? | Affects duplicates, filter results, and test cases. | A-2 and A-3: case-insensitive. |
| Q-4 | When filtering by label, is it one label or several? If several, does a task need any of them or all of them? | Changes the filter control, the query contract, and the SQL. | A-4: a single label per filter. |
| Q-5 | Where do the filter's label choices come from: a free-text box, a dropdown of labels in use, or a fixed list? | Determines whether the API needs a way to list labels. | A-9: a dropdown of labels in use, with an All option. This may need a label-listing capability. |
| Q-6 | On a task edit, should the API treat an omitted `labels` as no change and an empty list as clear-all? | Partial-update semantics for API-only clients. | A-6. |
| Q-7 | Is any specific placement, ordering, or visual treatment required for labels in the list and form? | The story only requires that labels are displayed. | A-8. Design is left to architecture. Labels appear as readable text. |
| Q-8 | Should label filter selection persist across reloads? | Not stated. Current filters reset on reload. | No persistence, consistent with the existing filters. |

## Traceability

| Requirement | Source | Architecture, plan, code, test, and PR trace |
| --- | --- | --- |
| FR-1 | COD-17 AC1 | To be added by later phases. |
| FR-2 | COD-17 AC2 | To be added by later phases. |
| FR-3 | COD-17 AC3 | To be added by later phases. |
| NFR-1 | COD-17 AC3 (derived), project rules | To be added by later phases. |
| PC-1 to PC-4 | Project rules | To be added by later phases. |

## Approval status

- **Requirements:** Extracted. No separate requirements approval is requested or required. Prepared for the combined implementation-plan approval.
- **Combined implementation-plan approval:** Not yet prepared. Architecture, design review, and the implementation plan must come first. Open questions Q-1 to Q-4 should be resolved or accepted there.
- **Authorization for writes, commits, PRs, and deployment:** None given or inferred.
