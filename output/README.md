# Agentic SDLC Artifacts

These files are the completed lifecycle record for the Automated Documentation Sync
capstone. The seed story is
[COD-15](https://neerajkumarepam.atlassian.net/browse/COD-15), linked to
[epic COD-1](https://neerajkumarepam.atlassian.net/browse/COD-1).
External tool setup for fetching the story and preparing a PR is described in
the [GitHub Copilot MCP connection guide](../.github/skills/agentic-sdlc/references/tool-connections.md).

| Phase | Artifact | Purpose |
| --- | --- | --- |
| Requirements | [requirements.md](./requirements.md) | Confirmed story, functional/non-functional requirements, assumptions, and questions |
| Architecture | [architecture.md](./architecture.md) | Proposed components, flow, technology choices, and boundaries |
| Design review | [design-review.md](./design-review.md) | Risks, findings, and decisions requiring human agreement |
| Implementation planning | [impl-plan.md](./impl-plan.md) | Prioritized dependency-ordered tasks and blockers |
| Code review | [code-review.md](./code-review.md) | Structured peer-review checklist and findings |
| Verification | [verification.md](./verification.md) | Actual commands, results, and document-content checks |
| Changelog | [changelog.md](./changelog.md) | User-facing change summary |
| Pull request | [pr-description.md](./pr-description.md) | Review-ready PR description and checklist |

Agent analysis is not approval. Each artifact records approval status, and
the workflow pauses at the gates described in the requirements and skill.
Implementation, review, verification, and local PR-document preparation are
complete. Verification documents actual checks and limitations; no PR was
created, pushed, or merged.
