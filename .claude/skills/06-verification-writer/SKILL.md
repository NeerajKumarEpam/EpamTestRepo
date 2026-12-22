---
name: 06-verification-writer
description: "Use to verify approved changes and record reproducible test and artifact evidence in output/verification.md."
disable-model-invocation: true
---

# Verification Writer

Delegate to the `sdlc-verification` subagent after implementation and review
evidence are available.

1. Read the selected requirements, approved plan, changed code, and review findings.
2. Run the smallest relevant tests/builds. For Task Tracker Lite, use scripts from `task-tracker-lite/`; Playwright end-to-end tests require the documented frontend and backend setup.
3. Record exact commands, observed pass/fail/skip results, limitations, and requirement coverage in `output/verification.md`.
4. Check lifecycle documents for required sections, traceability, and truthful status.

Never infer success from prior reports or claim a check ran when it did not.
