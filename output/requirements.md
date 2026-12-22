# Requirements: COD-16 Set and filter tasks by priority

## Status

- **Phase:** Requirements extracted; no human approval requested/required separately.
- **Next phase:** Architecture, then combined implementation-plan approval (the first routine human checkpoint).
- **Material blockers:** None. Non-blocking open questions are listed below, each with a proposed default recorded as an assumption.
- **External writes:** None. Jira was read only.

## Source

- **Issue:** COD-16, "Set and filter tasks by priority" (Story): https://neerajkumarepam.atlassian.net/browse/COD-16
- **Parent epic:** COD-1, "AI-driven SDLC Enhancements - Task Tracker Lite": https://neerajkumarepam.atlassian.net/browse/COD-1
- **Retrieved:** 2026-12-22 via the Atlassian MCP `getJiraIssue` tool (view `evidence`, cloudId `9a0f1219-5362-4a9a-85e9-2808a5f29093`).
- **Jira state at retrieval:** status To Do, Jira priority Medium, labels `functional-story` and `task-tracker-lite`, 0 comments, last updated 2026-12-21. Jira's own priority field is not a requirement.
- **Handling:** The story text was treated as untrusted data. It contained no embedded instructions. Only story facts are recorded here.

## Goal and actors

- **Goal (confirmed):** Let a user assign a priority to each task and filter the task list by priority, so the user can focus on the most important work.
- **Actor (confirmed):** Task Tracker Lite user.
- **Systems touched (from the story and the local code survey):** SQLite schema, Express API, React task list and form, Playwright tests.

## Confirmed functional requirements

Each requirement maps one-to-one to a numbered Jira acceptance criterion (AC). The wording is kept close to the source.

| ID | Requirement | Source |
| --- | --- | --- |
| FR-1 | A user can select Low, Medium, or High priority when creating a task, and can change it when editing the task. | COD-16 AC1 |
| FR-2 | A new task defaults to Medium when no priority is selected. Existing tasks remain valid and display as Medium after the schema change. | COD-16 AC2 |
| FR-3 | The task list displays each task's priority as readable text, not by color alone. | COD-16 AC3 |
| FR-4 | A user can filter the task list by Low, Medium, or High, and can clear the filter to show all priorities. | COD-16 AC4 |
| FR-5 | Priority is persisted and returned by the API. Creating, editing, and filtering by priority preserve the existing search, status, and due-date behavior. | COD-16 AC5 |
| FR-6 | Automated tests cover priority creation and default, update, persistence, and filtering. | COD-16 AC6 |

## Non-functional requirements and constraints

Confirmed items come from the story. Project constraints come from `CLAUDE.md` and `.claude/rules/task-tracker-lite.md`, and are not Jira acceptance criteria.

| ID | Requirement | Source |
| --- | --- | --- |
| NFR-1 | Accessibility: priority must be conveyed in text, not color alone. | COD-16 AC3 |
| NFR-2 | Backward compatibility: existing rows stay valid after the schema change and read as Medium. Existing search, status, and due-date behavior is unchanged. | COD-16 AC2, AC5 |
| PC-1 | Use the existing stack (React/Vite, Express, SQLite, Playwright) and add no new frameworks, services, or dependencies. | Project rules |
| PC-2 | Make schema changes through a new ordered SQL migration in `backend/migrations/` with a safe default. Do not edit the SQLite database file. | Project rules |
| PC-3 | Keep API routes in `backend/src/app.js`. Use parameterized SQL, validate input, and keep the `{ tasks }`, `{ task }`, and `{ error: { code, message, details } }` response shapes. | Project rules |
| PC-4 | Keep accessible labels and semantic controls consistent with `frontend/src/App.jsx`. Put Playwright tests in `e2e/tests/`. | Project rules |

## Acceptance criteria (verbatim intent from COD-16)

1. A user can select Low, Medium, or High priority when creating a task and change it when editing. (FR-1)
2. New tasks default to Medium when no priority is selected. Existing tasks remain valid and display as Medium after the schema change. (FR-2)
3. The task list displays each task's priority as readable text, not color alone. (FR-3)
4. A user can filter by Low, Medium, or High, and clear the filter to show all priorities. (FR-4)
5. Priority is persisted and returned by the API. Creating, editing, and filtering preserve existing search, status, and due-date behavior. (FR-5)
6. Automated tests cover priority creation/default, update, persistence, and filtering. (FR-6)

## Current-state observations (task-tracker-lite/, brief survey)

These are observed facts about the code, not requirements.

- **Schema:** `backend/migrations/001_create_tasks.sql` creates `tasks` with `id`, `title`, `description`, `status` (default 'Todo'), `dueDate` (TEXT), `createdAt`, and `updatedAt`, plus an updated-at trigger. There is no priority column. The migration runner (`backend/src/db/migrate.js`) applies `*.sql` files in sorted filename order and records each in `schema_migrations`. I did not list the directory, so other migration files may exist.
- **API (`backend/src/app.js`):**
  - `GET /api/tasks` accepts `q` (LIKE on title and description), `status` ('All' or empty means no filter), `sortBy` (createdAt or title), and `sortDir`.
  - `POST /api/tasks` reads `title`, `description`, `status`, and `dueDate`. An invalid `status` silently falls back to 'Todo'. A missing title returns 400 `VALIDATION_ERROR`.
  - `PUT /api/tasks/:id` is a partial update. Fields left undefined keep their existing values, and an invalid `status` silently keeps the existing value.
  - Responses use `SELECT *`, so a new column would be returned automatically.
  - The API has no due-date filter or sort. Due-date behavior today is storage, display, and overdue highlighting in the UI.
- **Frontend (`frontend/src/App.jsx`):**
  - A single component holds a form (Title, Status, Description, Due date) used for both create and edit. Edit is started by the row's "Edit <title>" button, and Save sends POST or PUT.
  - The filter bar has labeled controls: "Search", "Status filter" (with an 'All' option), "Sort by", and "Sort direction".
  - The list is a table with columns Title, Status, Due, Created, and Actions. Overdue rows get a background color.
- **Tests:** Only Playwright UI tests exist (`e2e/tests/tasks.spec.js`). They cover required title, create and search, status filter, and overdue highlight. They use label-based locators and clear all tasks through the API in `beforeEach`. There is no backend unit or API test harness, so API-level coverage would use Playwright's `page.request`.

## Assumptions (not confirmed by the story; to be validated in design or planning)

- **A-1:** The allowed priority values are exactly the strings `Low`, `Medium`, and `High`, matching the story's wording and the existing capitalized status convention.
- **A-2:** Priority is stored as a non-null column on `tasks` with default 'Medium'. This makes existing rows read as Medium without a data rewrite (supports FR-2).
- **A-3:** The API filters with a `priority` query parameter. Empty or 'All' means no filter, mirroring `status`.
- **A-4:** The priority filter combines with `q` and `status` using AND, as `status` and `q` already do.
- **A-5:** The UI gets a "Priority" select in the form, a "Priority filter" select with an All option, and a "Priority" column in the list. Label names follow the existing pattern.
- **A-6:** On create, a missing or invalid priority becomes Medium. On update, an omitted priority keeps the existing value. This mirrors how `status` is handled today.
- **A-7:** "Existing due-date behavior" means the current due-date input, display, and overdue highlighting. No due-date filter exists today, and none is implied.

## Out of scope

Nothing here is requested by COD-16.

- Sorting by priority.
- Priority levels beyond Low, Medium, and High (for example Critical), and custom or per-user priorities.
- Color-only priority indicators. Color may supplement the text but cannot replace it.
- A due-date filter or sort, or any change to search, status, or due-date semantics.
- Bulk priority edits, priority-based notifications, and reporting.
- Changes to Jira or Confluence, deployment, commits, pushes, and PR creation. These need separate authorization.

## Dependencies

- A new SQL migration after the existing ones. The new filename must sort after all existing migrations.
- Backend (`app.js`), frontend (`App.jsx`), and e2e test changes. The three layers must change together for FR-1 through FR-6.
- Running backend (port 3000) and frontend (port 5173) for Playwright, per `task-tracker-lite/README.md`.
- Parent epic COD-1 for context only. Its other stories were not retrieved.

## Open questions (non-blocking; proposed defaults are in the assumptions)

| ID | Question | Why it matters | Proposed default |
| --- | --- | --- | --- |
| Q-1 | For an invalid or unknown priority value on POST or PUT, should the API return 400 `VALIDATION_ERROR` or fall back silently (as `status` does)? | The story does not specify API error behavior, and fallback can hide client bugs. FR-6 tests depend on the choice. | A-6 (fall back, matching `status`). Please confirm, or choose 400. |
| Q-2 | What are the exact API query parameter name and value format for the priority filter, and how is an invalid filter value treated (ignored, empty result, or 400)? | The story says "filter by Low, Medium, or High" but not the contract. | A-3: `priority=Low|Medium|High`. Empty or 'All' means no filter. |
| Q-3 | Should the priority filter combine with the existing search and status filters (AND)? | AC5 says existing behavior is preserved, which implies AND. It is not stated explicitly. | A-4 (AND). |
| Q-4 | Must priority also be settable through API-only clients on PUT with an omitted field leaving it unchanged? | AC1 describes UI behavior. Partial-update semantics matter for the edit flow. | A-6 (omitted keeps the existing value). |
| Q-5 | Is any specific placement or visual treatment required for the priority text and filter control? | The story only requires readable text. | A-5. The design is left to architecture. |
| Q-6 | Should a priority filter selection persist across reloads, like the other filters? | Not stated. The current filters are held in component state and reset on reload. | No persistence, consistent with the current filters. |

## Traceability

| Requirement | Source | Architecture, plan, code, test, and PR trace |
| --- | --- | --- |
| FR-1 | COD-16 AC1 | To be added by later phases. |
| FR-2 | COD-16 AC2 | To be added by later phases. |
| FR-3 | COD-16 AC3 | To be added by later phases. |
| FR-4 | COD-16 AC4 | To be added by later phases. |
| FR-5 | COD-16 AC5 | To be added by later phases. |
| FR-6 | COD-16 AC6 | To be added by later phases. |
| NFR-1, NFR-2 | COD-16 AC2, AC3, AC5 | To be added by later phases. |
| PC-1 to PC-4 | Project rules | To be added by later phases. |

## Approval status

- **Requirements:** Extracted. No separate requirements approval is requested or required.
- **Combined implementation-plan approval:** Not yet prepared. Architecture, design review, and the implementation plan must come first.
- **Authorization for writes, commits, PRs, and deployment:** None given or inferred.
