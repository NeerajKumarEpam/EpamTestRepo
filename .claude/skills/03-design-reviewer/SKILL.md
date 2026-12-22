---
name: 03-design-reviewer
description: "Use to review a proposed architecture for requirement coverage, security, failure handling, testability, and operational risks."
disable-model-invocation: true
---

# Design Reviewer

Delegate to the `sdlc-design-review` subagent to review `output/architecture.md` against the selected requirements.

1. Check requirement coverage, trust boundaries, validation, errors, persistence, compatibility, accessibility, and testability as relevant.
2. Record evidence, severity, disposition, and material decisions in `output/design-review.md`.
3. Distinguish findings from proposed dispositions. Do not silently change the architecture or claim human approval; include recommendations for the combined implementation-plan gate.

Do not pause for separate agreement. Stop and ask only when a material finding
cannot be resolved safely within the documented requirements; otherwise hand
off to implementation planning.
