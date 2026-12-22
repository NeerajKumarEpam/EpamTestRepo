---
name: 04-impl-planner
description: "Use after requirements, architecture, and design review to create a dependency-ordered implementation plan in output/impl-plan.md."
disable-model-invocation: true
---

# Implementation Planner

Delegate to the `sdlc-implementation-plan` subagent after verifying the
requirements, architecture, and design-review artifacts; no separate approvals
are required for those proposals.

1. Break the documented scope into small, dependency-ordered tasks with requirement links, affected files, and validation commands.
2. Identify prerequisites, blocked tasks, risks, and user checkpoints in `output/impl-plan.md`.
3. Keep Task Tracker Lite changes within its existing frontend, backend, migration, and Playwright test conventions.
4. Do not code while planning. Request one explicit approval of the complete requirements/architecture/design-review baseline and implementation plan; this is the pre-implementation gate.
