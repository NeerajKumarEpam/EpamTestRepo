# Requirements: Parallel-story session/state manager

## Status and source evidence

- **Phase:** Requirements discovery.
- **Approval:** User approved these requirements on 2026-12-21; approval authorizes architecture work only.
- **Primary source:** [Jira COD-20](https://neerajkumarepam.atlassian.net/browse/COD-20), created under epic COD-1 on 2026-12-21 from the user's approved story draft.
- **Clarifications:** User's scope and behavior decisions in this conversation (2026-12-21).
- **Existing SDLC baseline:** [COD-15](https://neerajkumarepam.atlassian.net/browse/COD-15), retrieved read-only. Its scope is repository-local Copilot SDLC workflow tooling; its out-of-scope exclusion of Task Tracker Lite runtime changes remains unchanged.
- **Sample workload context only:** [COD-17](https://neerajkumarepam.atlassian.net/browse/COD-17) Add labels to tasks; [COD-18](https://neerajkumarepam.atlassian.net/browse/COD-18) Add comments to tasks; [COD-19](https://neerajkumarepam.atlassian.net/browse/COD-19) Bulk update task status. These user-authorized Jira stories are examples of work that may be processed, not requirements to implement as part of this manager.
- **Unrelated context:** COD-16 concerns task priority and is not relevant to this scope.

## Goal and actors

Add workflow tooling that supports working on multiple stories in parallel, without changing Task Tracker Lite runtime behavior.

**Actors:** Developers/SDLC workflow users and independent agents working on separate stories.

## Confirmed functional requirements

| ID | Requirement | Traceability |
| --- | --- | --- |
| PSM-FR-1 | Track each story by its source issue and maintain its phase, approvals, blockers, agent handoff/checkpoint, and per-story artifact paths. | COD-20; clarified by user, 2026-12-21. |
| PSM-FR-2 | Persist each story's state across session restarts and allow a user to resume that story. | COD-20; clarified by user, 2026-12-21. |
| PSM-FR-3 | Run agents concurrently only for stories explicitly identified as independent, honoring declared dependencies and available resources; impose no fixed app-level concurrency cap. | COD-20; clarified by user, 2026-12-21. |
| PSM-FR-4 | Use an isolated Git worktree/branch and per-story output directory for each active story. | COD-20; clarified by user, 2026-12-21. |
| PSM-FR-5 | Flag overlapping changed-file paths or Git merge conflicts for human resolution; do not resolve conflicts autonomously. | COD-20; clarified by user, 2026-12-21. |

## Confirmed non-functional requirements and constraints

| ID | Requirement | Traceability |
| --- | --- | --- |
| PSM-NFR-1 | Scope is developer/SDLC workflow tooling only; do not add a Task Tracker Lite runtime feature. | COD-20; COD-15 remains unchanged. |
| PSM-NFR-2 | Preserve existing human approval gates. | COD-20; COD-15 approval boundaries. |
| PSM-NFR-3 | Keep this work additive and leave COD-15 unchanged; its runtime-change exclusion remains in force. | User clarification, 2026-12-21; COD-15 out-of-scope statement. |

## Assumptions

- The user-approved COD-20 story is the authoritative source for the manager scope; direct user answers clarify its behavior.
- COD-17–COD-19 may be used as representative workload examples only. Their product-feature acceptance criteria do not apply to the manager.
- COD-15 is context and a scope constraint, not a superseding source for this additive request.

## Dependencies

- The existing repository-local SDLC workflow documented by COD-15 is the relevant baseline.
- COD-20 is the manager-specific source story under COD-1.

## Explicitly out of scope

- Any Task Tracker Lite runtime behavior, application/API/UI/database change, or runtime feature.
- Implementing the sample workload stories COD-17, COD-18, or COD-19 as part of the manager.
- Replacing or modifying COD-15 or relaxing its runtime-change exclusion.
- Architecture, design, or implementation decisions in this requirements phase.
- Automatic resolution of shared-file conflicts.

## Open questions / blockers

No material requirements questions remain after the user clarified the required state, concurrency policy, output isolation, and conflict handling. The technical mechanisms for declaring story independence and detecting/reporting file conflicts are deferred to architecture and design.

## Approval

**Approved by the user on 2026-12-21.** This approval authorizes architecture work only; design approval and implementation remain separately gated.

---

# Proposed Addendum: Retrieval-only approval memory

## Status and source evidence

- **Phase:** Requirements approved; architecture may proceed.
- **Approval:** User approved this addendum on 2026-12-21 for architecture work only. The original baseline approval above remains unchanged.
- **Primary source:** [Jira COD-20](https://neerajkumarepam.atlassian.net/browse/COD-20), read-only retrieval. Its approved baseline scope and existing human approval gates remain in force.
- **Clarifications:** User request in this conversation (2026-12-21): add memory files backed by PostgreSQL with pgvector for possible use by future work when referring to approvals; memory is retrieval-only; a fresh explicit human approval remains mandatory every time; prior approvals cannot be automatically reused; scope is local development, with no hosted/shared database or external provisioning/deployment authorized. The local setup method remains a design decision.
- **Additional clarifications:** On 2026-12-21, the user confirmed memory may contain only approval metadata, a short sanitized rationale, and an evidence reference; scope is one developer on the local machine/repository; entries remain until explicitly deleted or corrected; trace fields are issue key, gate, timestamp, and evidence reference, with no approver identity or raw evidence; entries are indexed only after a gate receives fresh human approval; embeddings must be generated locally with no memory text sent to external services.

## Proposed goal and actors

Provide retrieval-only memory that future workflow work may consult as context about approvals, without changing the existing approval gate. Actors remain SDLC workflow users and agents working on stories.

## Proposed additive functional requirements

| ID | Requirement | Traceability |
| --- | --- | --- |
| PSM-ADD-FR-1 | Future work may retrieve relevant memory as reference context about approvals. Memory retrieval must not approve work, satisfy an approval gate, or permit an agent to proceed in place of a fresh explicit human approval for that occasion. | User clarification, 2026-12-21; COD-20 existing approval-gate criterion. |
| PSM-ADD-FR-2 | A prior approval recorded in memory must never be automatically reused as approval for a later or different action; the required fresh explicit human approval remains mandatory each time. | User clarification, 2026-12-21. |
| PSM-ADD-FR-3 | Each historical entry is limited to the source issue key, gate, timestamp, evidence reference, and a short sanitized rationale; it must be clearly distinguishable from a current approval. Do not retain approver identity or raw evidence. | User clarification, 2026-12-21. |
| PSM-ADD-FR-4 | Add an entry to memory only after that gate has received a fresh explicit human approval. Retrieved memory cannot create, amend, or satisfy an approval. | User clarification, 2026-12-21. |
| PSM-ADD-FR-5 | The single developer may explicitly delete or correct a stored memory entry. | User clarification, 2026-12-21. |

## Proposed additive non-functional requirements and constraints

| ID | Requirement | Traceability |
| --- | --- | --- |
| PSM-ADD-NFR-1 | The memory capability is limited to one developer's local machine/repository using local-development PostgreSQL with pgvector. No hosted/shared service or external provisioning/deployment is authorized. | User clarification, 2026-12-21. |
| PSM-ADD-NFR-2 | Memory entries must exclude secrets, approver identity, raw source/evidence documents, and unnecessary personal, customer, or confidential content. Store only the fields and short sanitized rationale allowed by PSM-ADD-FR-3. | User clarification, 2026-12-21; applicable requirements-discovery data-minimization constraint. |
| PSM-ADD-NFR-3 | Generate embeddings locally; do not send memory contents to external services for embedding or retrieval. | User clarification, 2026-12-21. |

## Assumptions

- The approved COD-20 baseline remains authoritative and unchanged; this addendum is additive only.

## Dependencies

- The existing Parallel-story Session/State Manager requirements and human approval gates in the approved baseline.
- A local-development PostgreSQL+pgvector environment for any future implementation; its local startup/setup method remains for architecture to propose.

## Explicitly out of scope

- Automatically carrying forward, reusing, or inferring approval from a prior decision or retrieved memory.
- Provisioning or deploying a hosted/shared PostgreSQL service or authorizing external infrastructure.
- Selecting a specific local embedding model, schema, database startup method, or retrieval implementation in this requirements phase.
- Changing any requirement or approval recorded in the approved baseline.

## Open questions / blockers

No material requirements questions remain after the user clarified the eligible content, single-developer local scope, retention and deletion behavior, trace fields, indexing trigger, and local-only embedding requirement. The specific embedding model, database startup method, schema, and retrieval behavior are architecture decisions. No architecture or implementation is approved by these clarifications.

## Addendum approval

**Approved by the user on 2026-12-21 for architecture work only.** Design review and implementation remain separately gated. The original baseline approval remains unchanged.
