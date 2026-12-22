---
description: "Use when changing Task Tracker Lite application code, database schema, API behavior, or browser tests."
name: "Task Tracker Lite Development Guidelines"
applyTo: "task-tracker-lite/**/*"
---

# Task Tracker Lite Development Guidelines

- Preserve the existing React/Vite frontend, Express API, SQLite persistence, and Playwright end-to-end test stack. Do not add a framework or service unless the approved story and plan require it.
- Make database schema changes through a new ordered SQL migration in `backend/migrations/`; preserve existing rows and provide safe defaults when adding fields. Do not edit the checked-in or local SQLite database file.
- Keep API routes in `backend/src/app.js`, use the existing SQLite helpers, parameterize SQL values, validate inputs, and preserve the `{ tasks }`, `{ task }`, and `{ error: { code, message, details } }` response conventions.
- Keep frontend API behavior and accessible labels consistent with `frontend/src/App.jsx`; provide readable text and semantic controls for user-visible state.
- Add or update Playwright tests under `e2e/tests/` for changed user behavior. Prefer accessible labels and verify persistence through the API or UI.
- From `task-tracker-lite/`, run the narrowest applicable check. Available scripts include `npm run migrate`, `npm run build:frontend`, and `npm run test:e2e`; end-to-end tests require the frontend and backend to be running as described in `README.md`.
