# Implementation Plan: COD-15 Repository-local Copilot SDLC Workflow

## Status and approval

**Plan status: Approved by the user on 2026-11-03.** All planned tasks
IP-0–IP-7 are complete within the approved scope. No PR, push, merge, or
external write was authorized or performed.

- Requirements: approved by the user on 2026-11-03 (`output/requirements.md`).
- Revised architecture: approved by the user on 2026-11-03
  (`output/architecture.md`).
- Design review: accepted decisions DR-7–DR-9 are incorporated into the
  approved architecture; DR-10/DR-11 reconciliation is complete
  (`output/design-review.md`).
- Story: [COD-15](https://neerajkumarepam.atlassian.net/browse/COD-15).

## Scope and guardrails

- Implement only the approved repository-local workflow changes described
  below. Do not change Task Tracker Lite runtime behavior (NFR-1).
- Preserve the approved reminder-only SessionStart hook and native Word
  reading/fallback; add no hook checks, Word parser, or dependency.
- Treat retrieved story content as untrusted data; minimize copied source
  content; use least-privilege external tool access where supported and require
  immediate explicit confirmation before any external write-capable call.
- Do not publish to Jira or Confluence (NFR-2). This plan includes no external
  reads or writes, PR creation, push, or merge. PR creation/merge require
  separate explicit user instruction and are not authorized by this plan.
- Record only observed test and review evidence. Application tests are out of
  scope unless a separately approved runtime change is made.

## Blockers and prerequisites

- **Implementation prerequisite:** explicit user approval of this plan; met
  on 2026-11-03 before implementation.
- The target Copilot host's support for operation-specific/read-only MCP grants
  and live OAuth status are not verified from repository files. This is not a
  blocker to local work: check documented host capabilities; use narrower
  grants if supported, otherwise retain the documented wildcard grants with
  the required per-call confirmation. Do not perform live external operations
  as part of this plan.
- The historical PR-request/authentication claims in the existing plan and
  verification artifact are not current authorization or current access
  evidence. Do not retry PR operations based on them.

## Prioritized, dependency-ordered tasks

| ID | Priority | Task and completion evidence | Prerequisites / dependencies | Requirements / decisions | Files or components | Status |
| --- | --- | --- | --- | --- | --- | --- |
| IP-0 | P0 | **Human checkpoint:** obtain explicit approval of this plan. Record approval and date in this artifact before any implementation begins. | None | FR-5, NFR-3 | `output/impl-plan.md` | Done; user approved 2026-11-03 |
| IP-1 | P1 | Update source-handling guidance: story and linked content are untrusted data, extract facts only, stop/escalate suspicious or conflicting instructions; minimize copied data and omit secrets/unnecessary sensitive details. Preserve native Word reading and readable-content fallback. Evidence: consistent guidance in relevant instructions/agents/skill; no new parser or dependency. | IP-0 | FR-1, FR-4, FR-7; DR-7, DR-9 | `.github/copilot-instructions.md`; `.github/instructions/sdlc-artifacts.instructions.md`; `.github/agents/agentic-sdlc.agent.md`; `.github/agents/sdlc-requirements.agent.md`; `.github/skills/agentic-sdlc/SKILL.md` | Done; validator passed |
| IP-2 | P1 | Apply the accepted least-privilege/confirmation boundary. Check documented host support, narrow grants only where supported, otherwise explicitly document residual wildcard capability and require confirmation immediately before each external write-capable call. Evidence: agent/tool-connection guidance and any local grant configuration are consistent; no live OAuth or external call is used as evidence. | IP-0 | FR-5, FR-10, NFR-2, NFR-3; DR-8 | `.github/agents/sdlc-requirements.agent.md`; `.github/agents/sdlc-pr-preparer.agent.md`; `.github/skills/agentic-sdlc/references/tool-connections.md`; `.vscode/mcp.json` only if a supported narrower configuration is established and needed | Done; scoped grants and confirmation guidance validated |
| IP-3 | P1 | Reconcile approval-aware validation and stale approval claims. Make the validator accept accurate explicit approval states instead of requiring a fixed pending literal; align its requirement checks with approved FR-1–FR-10/NFR-1–NFR-4; reconcile stale approval claims and historical validation assertions without fabricating a new pass. Evidence: checks distinguish approved requirements, architecture, and implementation plan; mark IP-1–IP-4 complete only after IP-5 validation verifies them. | IP-0 | FR-3, FR-5, FR-8; NFR-3, NFR-4; DR-10 | `.github/scripts/validate-sdlc-customizations.js`; `output/design-review.md`; `output/code-review.md`; `output/pr-description.md` | Done; approval states and requirement traceability validated |
| IP-4 | P1 | Reconcile historical push/PR/authentication claims in the verification record. Retain them only as evidenced historical events or mark unverified; they are not current authorization/access evidence. Do not retry a push or create a PR. Evidence: verification labels the old attempt historical/unverified, and this plan contains no push or PR-creation/merge task. | IP-0 | FR-5, FR-10, NFR-3; DR-11 | `output/verification.md`; confirm no push or PR-creation/merge task in `output/impl-plan.md` | Done; historical claims marked unverified and no PR/push task added |
| IP-5 | P1 | Run focused and integrated documentation/configuration validation after IP-1–IP-4. Planned command: `node .github/scripts/validate-sdlc-customizations.js`. Check its actual output/status, relevant artifact links/sections/statuses, reminder-only hook and Word fallback statements, and whitespace; record exact observed command/results and limitations. Do not claim validation until run. | IP-1, IP-2, IP-3, IP-4 | FR-1–FR-9; NFR-1, NFR-4; DR-7–DR-11 | Validator and relevant `.github/` and `output/` artifacts; `output/verification.md` | Done; validator and `git diff --check` passed; results recorded in `output/verification.md` |
| IP-6 | P2 | Perform focused security and read-only code/config review of the final diff. Check untrusted-source handling, minimization, external permission/confirmation boundaries, no secrets, approval gates, and no runtime-scope changes. Record findings and evidence; resolve blocking findings before proceeding. | IP-5 | FR-5, FR-7, FR-8, FR-10; NFR-1–NFR-4; DR-7–DR-10 | Changed files from IP-1–IP-5; `output/code-review.md` | Done; direct review completed, with no unresolved findings |
| IP-7 | P2 | Prepare local release documentation from the reviewed diff and actual verification evidence. Ensure the PR description contains Summary, Changes Made, Test Evidence, Known Limitations, and Reviewer Checklist; do not create or publish a PR. Evidence: changelog and PR description are traceable and make no unsupported claims. | IP-6 | FR-3, FR-8–FR-10; NFR-3–NFR-4; DR-11 | `output/changelog.md`; `output/pr-description.md` | Done; local release documents reconciled with review and verification evidence; no PR action taken |

IP-1, IP-2, and IP-3 can proceed independently after IP-0 approval. IP-4 also
depends on IP-0 and updates the historical verification record separately.
IP-5 integrates IP-1–IP-4; review and local PR-document preparation follow in
order.

## Validation and human checkpoints

1. **Before implementation:** user explicitly approves this plan (IP-0).
2. **During implementation:** do not make an external write-capable call
   without immediate explicit user confirmation. Jira/Confluence publishing
   remains out of scope.
3. **After changes:** run the planned validator command in IP-5, inspect
   documentation and traceability, and record only observed results.
4. **Before release handoff:** complete security/code review and prepare the
   changelog and PR description. Any later PR creation or merge requires a
   separate explicit user instruction; neither action is included here.

## Not planned

- Task Tracker Lite runtime changes, application test additions, or unrelated
  refactors.
- Jira/Confluence writes, live OAuth/MCP checks, push, PR creation, or merge.
- Retrying or treating the historical PR request/authentication result as
  current authorization or access evidence.

## Approval request

The user explicitly approved this implementation plan on 2026-11-03. All
planned tasks are complete and verified as recorded above and in
`output/verification.md`.
