---
name: 02-architecture-designer
description: "Use after requirements are documented to propose Task Tracker Lite or workflow architecture in output/architecture.md."
disable-model-invocation: true
---

# Architecture Designer

Delegate to the `sdlc-architecture` subagent after confirming the requirements
and source are documented in `output/requirements.md`.

1. Inspect the repository and describe only components relevant to the selected requirements.
2. For Task Tracker Lite, preserve the React/Vite frontend, Express API, SQLite persistence, and Playwright test stack unless an approved decision changes them.
3. Record component responsibilities, data and control flow, API/schema changes, alternatives, risks, and requirement traceability in `output/architecture.md`.
4. Mark the proposal for review at the combined implementation-plan approval; do not request a separate architecture approval or begin implementation.

Stop and ask only if requirements or a material design decision remain
unresolved; otherwise continue to design review.
