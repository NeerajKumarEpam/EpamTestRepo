---
name: 07-code-review-agent
description: "Use for a read-only review of changes against requirements, the approved plan, security, and repository conventions."
user-invocable: true
---

# Code Review

Use the `sdlc-code-review` agent after implementation. This review is read-only.

1. Compare the diff with the selected requirements and approved plan.
2. Report only actionable findings with evidence, severity, and file/line references in `output/code-review.md`.
3. Check correctness, regressions, validation, error handling, security, maintainability, and test coverage.
4. Do not edit files or claim tests passed without recorded evidence.

The orchestrator owns fixes, verification, and the next handoff.
