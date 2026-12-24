
# Task Tracker Lite

Minimal Task Tracker application used to demonstrate an AI-driven SDLC workflow (analysis -> plan -> design -> dev -> test -> deploy -> docs) with human-in-the-loop gates.

## Prerequisites
- Node.js 18+ (recommended)

## Run locally

### 1) Backend
```bash
cd task-tracker-lite/backend
npm install
npm run migrate
npm run dev
```

Backend runs at: http://localhost:3000

### 2) Frontend
```bash
cd task-tracker-lite/frontend
npm install
npm run dev
```

Frontend runs at: http://localhost:5173

## Notes
- SQLite database file created at: `task-tracker-lite/backend/data/task_tracker.sqlite`
- API endpoints are under `/api/*`
- After pulling schema changes (for example task priority, COD-16), run `npm run migrate` again; see `RUNBOOK_LOCAL_DEPLOY.md` (Troubleshooting).
- Task labels (COD-17) add migration `003_create_task_labels.sql`. Run `npm run migrate` before starting the backend or running the e2e tests; nothing runs it automatically, and without it list, create, update, delete, and `GET /api/labels` fail with a generic 500 `INTERNAL_ERROR`. Tasks carry a `labels` array, `GET /api/tasks` accepts a single `label` filter (case-insensitive, exact match), and `GET /api/labels` lists the labels in use.
