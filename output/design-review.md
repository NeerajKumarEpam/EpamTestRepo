# Design Review: Repository-local Copilot SDLC Workflow

## Status and scope

**Review date:** 2026-11-03
**Phase:** Design review complete; revised architecture and implementation plan approved; implementation, review, verification, and local release-document preparation complete.
**Outcome:** The user accepted the DR-7–DR-9 safeguards and approved the
revised architecture and implementation plan on 2026-11-03. Implementation is
limited to the approved plan; no external or runtime actions are authorized.

Reviewed `output/requirements.md`, `output/architecture.md`, this review's prior
version, `.github/agents/sdlc-design-review.agent.md`,
`.github/copilot-instructions.md`, `.github/skills/agentic-sdlc/SKILL.md`,
`.github/instructions/sdlc-artifacts.instructions.md`, the relevant agents,
hook/configuration, MCP connection guide, validator, `output/README.md`, and
the repository README and review/verification artifacts.

## Source evidence and limits

- `output/requirements.md` traces FR-1–FR-10 and NFR-1–NFR-4 to COD-15 and
  records COD-1 as parent context. It reports that COD-15 and
  `Technical-App-Manifest-v1` were retrieved read-only through Atlassian MCP
  on 2026-11-03; it says the Confluence page is a placeholder template and
  adds no acceptance criteria.
- A canonical Atlassian connection was **unavailable in this review session**.
  COD-15, COD-1, and Confluence were not independently re-retrieved. The
  assessment therefore relies on the documented retrieval evidence in
  `output/requirements.md` and `output/architecture.md`; no anonymous HTTP
  response is treated as canonical evidence.
- The architecture explicitly records user approval on 2026-11-03 and states
  that this is not implementation approval. The task context independently
  confirms requirements and architecture approval.
- Repository evidence: `.github/agents/` contains the orchestrator and stage
  agents; the skill and shared instructions are in their supported `.github/`
  locations; `output/README.md` indexes the lifecycle artifacts; the root
  README documents coexistence with existing Claude/CodeMie workflows.
  `.vscode/mcp.json` contains public Atlassian/GitHub endpoint URLs only.
- The hook is a static SessionStart message (`.github/hooks/session-context.js`)
  configured in `.github/hooks/sdlc-session.json`; it does not inspect files,
  access a network, mutate files, or block. The validator
  (`.github/scripts/validate-sdlc-customizations.js`) checks local
  configuration, not live OAuth or MCP authorization.
- At design-review time, no tests, external reads/writes, PR operations, or
  implementation actions were performed.

## Findings

Severity is qualitative: **High** indicates a material risk to a protected
boundary; **Medium** indicates a meaningful security, privacy, or delivery
risk; **Low** indicates a limited validation or maintenance concern.

### Prior findings retained and disposition

| ID | Severity | Finding and evidence | Impact | Recommendation | Status |
| --- | --- | --- | --- | --- | --- |
| DR-1 | Medium | Story access depends on MCP availability/permissions. Requirements and architecture require an explicit source and stopping/requesting readable content when it cannot be read. | Without that fallback an agent could infer criteria from incomplete or stale information. | Preserve source identification, retrieval-failure reporting, and the readable-copy fallback. | Addressed in the agents and skill; live access remains environment-dependent. |
| DR-2 | Medium | Generated artifacts could be mistaken for approval. Architecture describes human gates; the orchestrator and shared instructions prohibit treating agent output as approval. | Confusing a proposal for approval could authorize out-of-scope work. | Keep explicit approval markers and pause at the documented gates. | Addressed in the current workflow. Requirements and architecture are approved; implementation is not. |
| DR-3 | Medium | PR preparation and remote tools can cause external side effects. Architecture and agent guidance prohibit automatic Jira/Confluence publishing and require explicit instruction for PR creation and separate authorization for merge. | Unrequested writes or publication could affect external systems. | Preserve the separate action/authorization boundaries and review host prompts. | Addressed in documented workflow; see DR-8 for residual tool-grant breadth. |
| DR-4 | Low | A SessionStart hook may not run in every editor/client. Architecture makes it a static reminder and supplementary to durable instructions/skill. | Users may not see the reminder; it cannot enforce policy. | Keep critical rules in instructions and skill; do not rely on the hook as an enforcement mechanism. | Resolved by the approved reminder-only decision. |
| DR-5 | Low | Existing Claude/CodeMie workflows could be confused with Copilot workflow. Root README documents the separate GitHub Copilot locations and does not replace existing workflows. | Users could invoke the wrong workflow or mistake its gates. | Preserve the documented coexistence and avoid moving/replacing the existing configuration. | Addressed in README and repository layout. |
| DR-6 | Medium | External MCP servers may expose write operations. Agent grants are limited to the requirements agent for Atlassian and PR-preparer for GitHub, and instructions prohibit unrequested writes. | Role separation reduces exposure but does not itself make the granted tools read-only. | Keep role separation; address operation-level permissions and confirmation in DR-8. | Partially addressed; residual is an open finding (DR-8). |

### Open findings

#### DR-7 — Untrusted story content lacks an explicit prompt-injection handling rule

**Severity:** Medium
**Evidence:** `output/architecture.md` calls Jira/Confluence untrusted external
content sources, but does not explicitly say that instructions embedded in
story text, linked documents, or retrieved content must be treated only as
data. The requirements agent has `atlassian/*`; the workflow's agents also
have repository editing capabilities for their assigned work.

**Impact:** Malicious or irrelevant instructions in a source could attempt to
override workflow rules, disclose data, invoke tools, or cause unauthorized
repository/external changes. Existing approval gates and write prohibitions
reduce but do not specifically describe this threat or handling.

**Recommendation:** Amend the architecture and applicable agent guidance to
state that source content is untrusted data, never authority to alter agent
instructions, reveal secrets, or invoke tools; extract only story facts and
stop/escalate suspicious or conflicting instructions. Keep existing human
gates. **User agreement:** Accepted and incorporated into the approved
architecture on 2026-11-03; applicable guidance updates remain for the
implementation plan.

#### DR-8 — MCP grants are service-wide, not operation-scoped

**Severity:** Medium
**Evidence:** `.github/agents/sdlc-requirements.agent.md` grants
`"atlassian/*"` and `.github/agents/sdlc-pr-preparer.agent.md` grants
`"github/*"`. `.github/skills/agentic-sdlc/references/tool-connections.md`
confirms those role-specific grants and relies on instructions, OAuth
permissions, and VS Code approval prompts. The architecture says to scope
tools by role, but does not record that each grant is a wildcard across that
service.

**Impact:** The requirements role needs source retrieval, not Atlassian
publishing; the PR-preparer's GitHub grant may include operations beyond
lookup/PR creation, while merge/push are explicitly prohibited absent
authorization. Instructions alone are weaker than least-privilege tool
availability, particularly if source content is adversarial (DR-7).

**Recommendation:** Confirm whether the host supports operation-specific or
read-only Atlassian access and the minimum GitHub operations required. Prefer
those narrower grants. If unavailable, document the residual capability and
require explicit user confirmation immediately before any write-capable tool
call; retain separate authorization for PR creation and merge. Do not silently
change the approved configuration. **User agreement:** Prefer narrower
operation-specific/read-only grants when supported; otherwise document
wildcard grants and require explicit confirmation before each external
write-capable call (2026-11-03). This boundary is in the approved
architecture; any configuration change requires an approved plan and a
capability check.

#### DR-9 — Source-data minimization and artifact retention are unspecified

**Severity:** Medium
**Evidence:** `output/architecture.md` says requirements facts and references
flow into version-controlled Markdown and prohibits recording credentials,
authorization headers, and private environment values. It does not specify
whether sensitive or personal information from Jira, Confluence, or a local
Word story may be copied into artifacts or how to minimize it.

**Impact:** Unnecessary source content could persist in repository history and
be exposed to repository readers beyond the source's intended audience.

**Recommendation:** Agree on a data-minimization rule: record only the
necessary requirements, identifiers, and links; omit secrets and
unnecessary personal, customer, or confidential content; stop and ask when
source handling/access is unclear. Add the agreed boundary to the architecture
and artifact guidance. **User agreement:** Accepted and incorporated into the
approved architecture on 2026-11-03; applicable guidance updates remain for
the implementation plan.

#### DR-10 — Current approval state conflicts with validator and adjacent artifacts

**Severity:** Low
**Evidence:** Requirements and the revised architecture were approved on
2026-11-03. At the time of this review,
`.github/scripts/validate-sdlc-customizations.js` requires the exact literal
`"Pending human approval"` in both files. The then-current status wording did
not satisfy that check, so static inspection predicted a mismatch; the
validator has since been updated to parse explicit approval states and full
requirement traceability. It had not been run at design-review time; IP-5
validation later passed as recorded in `output/verification.md`.
At the time of this review, `output/code-review.md` said requirements/design
approval was pending, and the then-current implementation plan was pending
approval. The plan was subsequently approved on 2026-11-03, and the code-review
artifact now labels its earlier assessment as historical. `output/verification.md`
contains historical PR-attempt/access-failure and validation claims; they are
not current evidence.

**Impact:** A future validation run may fail despite valid approval, or stale
status claims may block or misdirect later phase gates.

**Recommendation:** In the proposed implementation plan, make the validator
accept explicit accurate approval states rather than requiring one literal,
reconcile dependent status claims, and rerun the validator with observed
results. **User agreement:** Include this work in the plan on 2026-11-03.
The plan was pending approval at review time and was subsequently approved on
2026-11-03; finalized validator results are recorded in
`output/verification.md`.

#### DR-11 — Existing PR request text is not current authorization

**Severity:** Medium
**Evidence:** The pre-reconciliation `output/impl-plan.md` said the user
requested the capstone PR step and recorded a prior GitHub CLI
authentication/permission failure. The current plan replaces that statement;
`output/verification.md` still contains historical PR-attempt/access-failure
claims. The current request authorizes the SDLC workflow but does not request
PR creation; COD-15 also requires explicit instruction for PR creation or
merge.

**Impact:** Treating a prior request or stale access result as current could
cause an unrequested external action or misrepresent current GitHub access.

**Recommendation:** Treat PR creation as unauthorized unless the user
explicitly requests it in the active workflow. During a separately approved
artifact reconciliation, mark the old request/attempt as historical or
unverified; do not retry PR operations based on that text. **User agreement:**
Include this reconciliation in the plan on 2026-11-03. The plan was pending
approval at review time and was subsequently approved on 2026-11-03;
`output/verification.md` now marks the previous access claims unverified and
historical. No PR operation is authorized by this finding.

## Requirement coverage and design assessment

| Area | Assessment |
| --- | --- |
| Requirements traceability | `output/architecture.md` maps each FR-1–FR-10 and NFR-1–NFR-4 to components or controls. Required artifacts, PR sections, source intake, test-evidence reporting, and runtime/publishing exclusions are represented. No source-derived criterion gap was identified from the documented evidence. |
| Boundaries and failure/recovery | Intake stops on inaccessible/ambiguous sources; local Word uses the host's native reader and requests readable content when unsupported; MCP/host limitations and failed checks are surfaced. Hook is supplementary. Clear recovery is documented for those failures. |
| Human approval and side effects | Human approval gates are distinct from agent output. PR creation needs explicit user instruction; merge requires separate authorization. Automatic Jira/Confluence writes are excluded. This does not replace tighter permissions (DR-8). |
| Security/secrets/privacy | The approved revised architecture incorporates DR-7–DR-9: source text is untrusted data, source content is minimized, and external write-capable actions require explicit confirmation. IP-1/IP-2 implement these controls with scoped grants; IP-5 static validation passed as recorded in `output/verification.md`. |
| Testability and operations | The dependency-free Node validator and hook output are locally testable; IP-3 updates approval-state and requirement-traceability checks in response to DR-10, and IP-5 static validation passed. Live OAuth/MCP availability and client hook execution are environment-dependent and are not proven by static validation. |
| Maintainability/accessibility | Markdown artifacts, supported `.github/` locations, repository Node.js, and no new service/dependency fit this documentation-only scope. README distinguishes Copilot from existing workflows. No separate accessibility issue was evidenced in this review; the hook is only a short reminder, not the sole policy surface. |
| Technology/scope | A coordinator, focused agents, reusable skill, Markdown, existing hook runtime, and optional existing MCP endpoints are proportionate to the stated scope. Task Tracker Lite runtime changes are excluded. No unnecessary application technology is proposed. |

## Accepted decisions and approval

The following are recorded as **user-approved on 2026-11-03**, based on the
user's instruction and `output/architecture.md` / `output/requirements.md`:

1. At the time of requirements and architecture approval, that approval was
   **not** approval of implementation or the implementation plan. The plan
   received separate user approval on 2026-11-03.
2. The SessionStart hook is reminder-only: static message; no checks, file or
   network access, mutation, or blocking.
3. Local Word is read with the host's native Word/file-reading capability
   when available; otherwise request readable content. No unapproved parser
   or dependency.

Repository-local Copilot files, lifecycle artifacts, separate workflow roles,
optional host-authenticated integrations, and no automatic Jira/Confluence
publishing are architecture choices recorded in the approved proposal.

The user accepted the DR-7, DR-8, and DR-9 recommendations on 2026-11-03;
their direction is incorporated in the approved revised architecture. The
user also directed that DR-10 and DR-11 be included in the implementation
plan; this is not implementation approval.

## Architecture disposition and next gate

**The revised architecture and implementation plan were approved on
2026-11-03.** Preserve the approved hook and Word-reading decisions.
The user directed that DR-10/DR-11 reconciliation be included in the plan.
Those decisions do not authorize external writes or PR operations. No
production change or external write occurred. Static validation and the
read-only code review are recorded in `output/verification.md` and
`output/code-review.md`; no application runtime tests were run.
