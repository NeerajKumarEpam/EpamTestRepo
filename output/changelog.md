# Changelog

## Unreleased

Source: COD-16 "Set and filter tasks by priority" (https://neerajkumarepam.atlassian.net/browse/COD-16). This replaces the COD-15 entry, which remains in git history. Nothing is committed, pushed, or released.

### User-visible changes (Task Tracker Lite)

- Each task now has a priority of Low, Medium, or High. The task form has a "Priority" select for create and edit (FR-1). The form resets to Medium after a successful save.
- New tasks default to Medium. Existing tasks read as Medium after the schema change (FR-2, NFR-2).
- The task list has a "Priority" column showing the priority as text, not color alone (FR-3, NFR-1).
- The filter bar has a "Priority filter" select (All, Low, Medium, High). It combines with Search and Status filter using AND, and All clears it (FR-4, FR-5).
- API: `priority` is stored and returned on tasks. `POST` and `PUT /api/tasks` accept `priority`, and `GET /api/tasks?priority=` filters by it. An invalid priority returns 400 `VALIDATION_ERROR` (approved decisions D-1a and D-1b). An omitted priority defaults to Medium on create and keeps the stored value on update (FR-5, PC-3).
- Database: new migration `002_add_task_priority.sql` adds `priority TEXT NOT NULL DEFAULT 'Medium'`. No CHECK constraint (decision D-3).

### Upgrade note

- Run `npm run migrate` from `task-tracker-lite/` after pulling this change and before starting the backend or the e2e suite. It is a manual step: neither the backend start nor `npm run test:e2e` runs migrations. On a pre-002 database, create, update, and `?priority=High` return 500 `INTERNAL_ERROR` until migrated.

### Tests and documentation

- Added 10 Playwright tests for priority create/default, edit, persistence after reload, form reset, filtering, combined filters, and API validation (FR-6). The existing tests are unchanged.
- Added the migration upgrade note to `task-tracker-lite/README.md` and `task-tracker-lite/RUNBOOK_LOCAL_DEPLOY.md`.

### Workflow and repository notes

- The Claude Code SDLC workflow files (`.claude/`), the Copilot files (`.github/`), the other `output/` artifacts, and the root `package.json` and `package-lock.json` changes are not part of the COD-16 change. They are excluded from this entry and must be committed or reviewed separately.
- No dependency was added under `task-tracker-lite/` (PC-1).

### Known follow-ups (not fixed here)

- The migration runner executes only the first statement of each file (observed: a runner-created database has no `tasks_updated_at` trigger, so `updatedAt` does not auto-update).
- Migration is a manual prerequisite (see the upgrade note).
- `status` falls back silently on invalid input, while `priority` returns 400.
- The filter selects have no visible labels (pre-existing).
