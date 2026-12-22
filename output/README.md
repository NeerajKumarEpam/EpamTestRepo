# Agentic SDLC Artifacts

These files are the completed lifecycle record for the Automated Documentation Sync
capstone. The seed story is
[COD-15](https://neerajkumarepam.atlassian.net/browse/COD-15), linked to
[epic COD-1](https://neerajkumarepam.atlassian.net/browse/COD-1).
External tool setup for fetching the story and preparing a PR is described in
the [GitHub Copilot MCP connection guide](../.github/skills/agentic-sdlc/references/tool-connections.md).

The separate, additive parallel-story session/state manager scope is documented
in [session-state-manager-requirements.md](./session-state-manager-requirements.md)
and its separate proposed architecture is
[session-state-manager-architecture.md](./session-state-manager-architecture.md),
with its review in
[session-state-manager-design-review.md](./session-state-manager-design-review.md).
It is a workflow-tooling scope, not an update to COD-15 or a Task Tracker Lite
runtime scope. The user approved the separate requirements on 2026-12-21;
the separate architecture proposal was approved on 2026-12-21. Its design
review findings were dispositioned by the user on 2026-12-21; planning may
proceed with the concurrent-runner capability prerequisite recorded. The
separate implementation plan was approved on 2026-12-21, and implementation is
authorized within its documented boundaries.

The retrieval-only approval-memory addendum is separately specified in the
approved addendum sections of the same requirements and architecture artifacts,
and reviewed in the follow-up reviews in the design-review artifact. Its
separate implementation plan is
[session-state-manager-memory-impl-plan.md](./session-state-manager-memory-impl-plan.md).
The user authorized plan revision only on 2026-12-21; this memory plan is
separately approved on 2026-12-21 for implementation within its scope, subject
to its mandatory preflight gates and separate environment-action authorizations.
The local preflight later found that the installed PostgreSQL service runs as
`NT AUTHORITY\NetworkService` and initially listened on all interfaces. The
user approved an amendment allowing that identity only on the database
directory while retaining localhost-only binding and strict outbox/model
ACLs, then separately authorized the listener/ACL check and service restart.
Verification found only loopback listeners and the approved ACL principals
across the database directory. The pinned Transformers.js/model setup passed
offline inference checks on Node 24.19.0 and Node 18.20.8; the Node 18 runtime
was temporary and has been removed. PostgreSQL 18.7 is loopback-only, loaded
host rules use SCRAM-SHA-256, and the database-specific passfile row and
current-user-only ACL were verified without exposing the password. Authenticated
access and pgvector 1.0.0 extension/vector operations passed in the authorized
disposable database. Transactional DDL, advisory-lock serialization, and
read-only empty/partial/checksum-mismatch recovery-state checks passed; the
disposable database was dropped and verified absent. MEM-IP-2 and MEM-IP-3
preflight gates are complete. These SQL capability simulations do not test an
application migration runner, which remains planned implementation work. No
application database, application migration, or memory implementation has been
created or run. Implementation is paused at the user's request; MEM-IP-4
requires explicit approval before code changes. The user
separately authorized the specific package/model and local PostgreSQL/Visual
C++ setup, which is recorded in the plan; that authorization does not include
application database creation or migrations. The user-approved PostgreSQL
boundary amendment separately authorized the localhost/listener and ACL
changes and service restart. The Visual C++ toolset is detected, but the
paused Visual Studio Professional update has not been resumed.
The approved architecture includes additive post-commit capture in the same
`approve` CLI invocation with separate approval and memory results; this
narrowly scoped integration and its focused tests are planned memory-feature
work, not a baseline-change blocker. Preserve existing approval authority,
eligibility/state model, JSON keys, and baseline behavior.
That pending status does not change the already-approved baseline manager plan
or its implementation authorization.

| Phase | Artifact | Purpose |
| --- | --- | --- |
| Requirements | [requirements.md](./requirements.md) | Confirmed story, functional/non-functional requirements, assumptions, and questions |
| Separate requirements scope | [session-state-manager-requirements.md](./session-state-manager-requirements.md) | Parallel-story workflow tooling; approved 2026-12-21 |
| Separate architecture proposal | [session-state-manager-architecture.md](./session-state-manager-architecture.md) | Parallel-story manager components, state, concurrency, Git isolation, risks, and approved defaults |
| Separate design review | [session-state-manager-design-review.md](./session-state-manager-design-review.md) | Parallel-story manager review findings and user-approved dispositions; implementation plan may proceed |
| Separate implementation plan | [session-state-manager-impl-plan.md](./session-state-manager-impl-plan.md) | Parallel-story manager task plan; approved 2026-12-21; automatic dispatch blocked pending supported runner/resource evidence |
| Separate memory addendum | [session-state-manager-requirements.md](./session-state-manager-requirements.md) | Retrieval-only approval-memory requirements PSM-ADD-FR-1–5 and PSM-ADD-NFR-1–3; approved for architecture work |
| Separate memory architecture | [session-state-manager-architecture.md](./session-state-manager-architecture.md) | Retrieval-only addendum and PostgreSQL service-boundary amendment approved; technical preflight verified |
| Separate memory design review | [session-state-manager-design-review.md](./session-state-manager-design-review.md) | Initial memory review and follow-ups; FUP-ADD-4 resolved with an accepted shared-service-identity risk |
| Separate memory implementation plan | [session-state-manager-memory-impl-plan.md](./session-state-manager-memory-impl-plan.md) | Approved plan; MEM-IP-1–3 preflight passed; implementation paused at user request pending explicit MEM-IP-4 approval |
| Separate operator guide | [session-state-manager-operator.md](./session-state-manager-operator.md) | Commands, approval gates, queue-only limitation, and human recovery |
| Separate verification | [session-state-manager-verification.md](./session-state-manager-verification.md) | Exact implementation files, validation commands/results, and remaining blockers |
| Separate code/security review | [session-state-manager-code-review.md](./session-state-manager-code-review.md) | Focused review findings, evidence, and accepted limitations |
| Separate changelog | [session-state-manager-changelog.md](./session-state-manager-changelog.md) | Local manager change summary; no publication |
| Separate PR description | [session-state-manager-pr-description.md](./session-state-manager-pr-description.md) | Local review draft only; not created/published |
| Architecture | [architecture.md](./architecture.md) | Proposed components, flow, technology choices, and boundaries |
| Design review | [design-review.md](./design-review.md) | Risks, findings, and decisions requiring human agreement |
| Implementation planning | [impl-plan.md](./impl-plan.md) | Prioritized dependency-ordered tasks and blockers |
| Code review | [code-review.md](./code-review.md) | Structured peer-review checklist and findings |
| Verification | [verification.md](./verification.md) | Actual commands, results, and document-content checks |
| Changelog | [changelog.md](./changelog.md) | User-facing change summary |
| Pull request | [pr-description.md](./pr-description.md) | Review-ready PR description and checklist |
| Orchestration run reports | [orchestration-runs/](./orchestration-runs/) | Self-contained visual HTML reports generated per orchestrator run for demo and management review |

Agent analysis is not approval. Each artifact records approval status, and
the workflow pauses at the gates described in the requirements and skill.
Implementation, review, verification, and local PR-document preparation for
the COD-15 capstone are complete. Session/state manager implementation is
authorized by its separate plan. Verification documents actual checks and
limitations; no PR was created, pushed, or merged.

The memory addendum is a separate scope and does not amend the baseline manager
plan, its authorization, or COD-15.
