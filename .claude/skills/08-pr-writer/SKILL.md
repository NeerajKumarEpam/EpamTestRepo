---
name: 08-pr-writer
description: "Use after code review and verification to prepare output/changelog.md and output/pr-description.md."
disable-model-invocation: true
---

# PR Writer

Delegate to the `sdlc-pr-preparer` subagent after checking the final diff,
review, and `output/verification.md`.

1. Update `output/changelog.md` and prepare `output/pr-description.md` with Summary, Changes Made, Test Evidence, Known Limitations, and Reviewer Checklist.
2. Use only observed test results and verified repository facts. List unresolved blockers and limitations.
3. Before PR creation, present the exact target and draft, request explicit user approval, and wait. Do not create the PR until the user confirms; this is the final routine human gate.

Obtain explicit user confirmation immediately before each external
write-capable call. Push and merge each require separate authorization.
