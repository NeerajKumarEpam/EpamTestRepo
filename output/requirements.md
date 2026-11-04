# Requirements: Repository-local Copilot SDLC workflow

## Status and source evidence

- **Phase:** Requirements, revised architecture, and implementation plan approved; implementation, review, verification, and local release-document preparation complete.
- **Approval:** User approved requirements, revised architecture, and implementation plan on 2026-11-03.
- **Primary source:** [Jira COD-15](https://neerajkumarepam.atlassian.net/browse/COD-15).
- **Parent:** [Jira COD-1](https://neerajkumarepam.atlassian.net/browse/COD-1).
- **Related Confluence context:** [Technical-App-Manifest-v1](https://neerajkumarepam.atlassian.net/wiki/spaces/Epam/pages/2064385/Technical-App-Manifest-v1),
  read-only retrieved. It is a manifest template with placeholder fields and
  contributes no additional acceptance criteria.
- **Source verification (2026-11-04):** COD-15 and the Confluence page were
  retrieved read-only through Atlassian MCP. Requirements below trace to the
  Jira story and acceptance criteria; no criteria were inferred from the
  Confluence template. The Jira story remains To Do; this workflow did not
  update its status.

## Goal

Establish a repository-local GitHub Copilot SDLC workflow for the selected
story, with traceable lifecycle artifacts and explicit human approval gates.

## Functional requirements

| ID | Requirement | Traceability / evidence |
| --- | --- | --- |
| FR-1 | Consume an explicitly identified Jira, Confluence, or local Word user-story source. | COD-15 scope. |
| FR-2 | Provide repository-local Copilot agents for each SDLC stage and a coordinating orchestrator. | COD-15 acceptance criterion 1. |
| FR-3 | Store `requirements.md`, `architecture.md`, `design-review.md`, `impl-plan.md`, `code-review.md`, `verification.md`, `changelog.md`, and `pr-description.md` under `output/`. | COD-15 acceptance criterion 2. |
| FR-4 | Requirements must include functional and non-functional criteria, source links, assumptions, and open questions. | COD-15 acceptance criterion 3. |
| FR-5 | Enforce human approval gates before architecture/design decisions, implementation, and PR creation or merge. | COD-15 acceptance criterion 3; PR creation/merge also criterion 6. |
| FR-6 | Include shared Copilot instructions, an `agentic-sdlc` skill, and a safe lifecycle hook. | COD-15 acceptance criterion 4. The source does not specify behavior; the user selected a reminder-only hook in architecture on 2026-11-03. |
| FR-7 | Follow the approved plan and existing application patterns. | COD-15 acceptance criterion 5. |
| FR-8 | Report real test evidence and never fabricate success. | COD-15 acceptance criterion 5. |
| FR-9 | Include Summary, Changes Made, Test Evidence, Known Limitations, and Reviewer Checklist in PR preparation. | COD-15 acceptance criterion 6. |
| FR-10 | Require explicit human instruction before PR creation or merge. | COD-15 acceptance criterion 6. |

## Non-functional requirements and constraints

| ID | Requirement | Traceability / evidence |
| --- | --- | --- |
| NFR-1 | Do not change Task Tracker Lite runtime behavior. | COD-15 out-of-scope statement. |
| NFR-2 | Do not automatically publish to Jira or Confluence. | COD-15 out-of-scope statement. |
| NFR-3 | Preserve human approval boundaries; no PR creation or merge without explicit instruction. | COD-15 acceptance criteria 3 and 6. |
| NFR-4 | Report only real test evidence; do not fabricate success. | COD-15 acceptance criterion 5. |

## Assumptions (not approvals)

- The project-local Copilot workflow configuration is the intended scope;
  Task Tracker Lite runtime behavior is explicitly excluded by COD-15.
- The Confluence page is a manifest template and contributes no additional
  criteria; its retrieved content contains placeholders rather than project
  values.

## Out of scope

- Changes to Task Tracker Lite runtime behavior.
- Automatic Jira or Confluence publishing.
- Any merge without explicit human approval.
- Treating the unfilled Confluence template as a source of additional criteria.

## Open questions / blockers

- The safe-hook behavior question is resolved as an architecture decision:
  the user selected a static SessionStart reminder only, with no checks,
  file/network access, mutation, or blocking (2026-11-03).
- The implementation plan is approved; implementation is limited to its listed
  scope.

## Approval

**Requirements, revised architecture, and implementation plan approved by the
user on 2026-11-03.** The source is verified. Implementation remains limited
to the approved plan.
