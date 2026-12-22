---
name: 05-implementation-driver
description: "Use to implement only user-approved tasks in output/impl-plan.md with focused tests and repository conventions."
disable-model-invocation: true
---

# Implementation Driver

Delegate to the `sdlc-developer` subagent only after verifying explicit
approval of the implementation plan. That single approval covers the linked
requirements, architecture, design-review dispositions, and implementation
scope.

1. Inspect relevant source and tests; preserve unrelated user changes and existing behavior.
2. Implement only approved plan items and add or update targeted tests.
3. For Task Tracker Lite, use additive SQL migrations for schema changes and preserve existing API and UI conventions.
4. Run relevant checks and record exact commands and observed results; report failures and blockers.

Stop if implementation would expand scope or requires a material unapproved
decision. Do not publish, deploy, commit, push, or create a PR without separate
authorization.
