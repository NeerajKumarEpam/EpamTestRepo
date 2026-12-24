# Changelog

## Unreleased

Source: COD-17 "Add labels to tasks" (https://neerajkumarepam.atlassian.net/browse/COD-17, parent epic COD-1). This replaces the COD-16 entry, which remains in git history. Nothing is committed, pushed, or released.

### User-visible changes (Task Tracker Lite)

- A task can carry zero or more free-text labels. The task form has a label editor (a "New label" input, an "Add label" button, and a chip per label with a "Remove" button) for create and edit (FR-1). Enter also adds a label. Typed-but-not-added text is committed on Save. The form resets to no labels after a successful save.
- Labels are stored and shown in a new "Labels" column in the task list, as text (a task with none shows "No labels"). They persist after reload (FR-2). Existing tasks read as having no labels (NFR-1).
- The filter bar has a "Label filter" select ("All labels" plus the labels in use). It filters by one label, case-insensitively and on the whole label, and combines with Search, Status filter, and Priority filter using AND (FR-3).
- Label rules: each label is trimmed, at most 30 characters (counted as code points), and cannot be empty or contain control or invisible formatting characters. A task holds at most 10 unique labels. Labels that differ only by letter case count as one (the first spelling is kept). Case matching uses JavaScript lowercase, not full Unicode case folding (for example "ss" and the German sharp s do not match).
- API: `POST` and `PUT /api/tasks` accept an optional `labels` array of strings, and every task response carries `labels`. On `PUT`, an omitted `labels` keeps the stored labels, `[]` clears them, and an array replaces them. Invalid labels return 400 `VALIDATION_ERROR` and write nothing. `GET /api/tasks?label=` filters by one label. New read-only `GET /api/labels` returns `{ labels: string[] }` (labels in use, case-folded, sorted). `DELETE /api/tasks/:id` also removes the task's labels.
- API decision D-4 (confirmed in the plan approval): only an absent or blank `label` means no filter. `?label=All` filters for a label named "All", unlike `?priority=All` and `?status=All`, which mean no filter.
- Database: new migration `003_create_task_labels.sql` creates the `task_labels` table (one statement; primary key `taskId`, `labelKey`). The `tasks` table is unchanged.

### Upgrade note

- Run `npm run migrate` from `task-tracker-lite/` after pulling this change and before starting the backend or the e2e suite. It is a manual step: neither the backend start nor `npm run test:e2e` runs migrations. Without migration 003, list, create, update, delete, and `GET /api/labels` return 500 `INTERNAL_ERROR`. Restart any already running backend, because an old process serves old code.
- The e2e suite deletes all tasks in the database the backend uses. Use a temporary `SQLITE_DB_PATH` (absolute path) when local data matters.

### Tests and documentation

- Added 15 Playwright tests (T-1..T-15) for label create, edit, persistence, form behavior, filtering, case rules, the label "All", and API validation. The 15 existing tests are unchanged. Observed: 30 passed, 0 failed, 0 skipped (see `output/verification.md`).
- Added one line to `task-tracker-lite/README.md` for migration 003, the `labels` field, the `label` filter, and `GET /api/labels`.

### Workflow and repository notes

- The Claude Code SDLC files (`.claude/`), the `output/` lifecycle artifacts, the staged `.github/` deletions, and other working-tree changes are not part of the COD-17 code change and are excluded from the proposed PR.
- No dependency was added under `task-tracker-lite/` (PC-1). No manifest or lock file changed.

### Known follow-ups (not fixed here)

- The migration runner executes only the first statement of each file, so each migration holds one statement. A possible missing `tasks_updated_at` trigger from migration 001 is unverified; `updatedAt` was not asserted.
- `?priority=All` means no filter but `?label=All` is a label (D-4 cost).
- Code-review limitations F-3, F-4, F-5, and F-8 and the items not verified (see `output/pr-description.md`).
- If old code deletes tasks, `task_labels` rows can be left behind (foreign keys stay off). They are hidden by the `GET /api/labels` join and task ids are not reused.
