# Design Review: Parallel-story Session/State Manager

## Status, scope, and outcome

**Review date:** 2026-12-21  
**Phase:** Design review; material findings received user disposition.  
**Outcome:** The approved proposal maps to all stated requirements. The user
resolved the material security and operational findings on 2026-12-21; the
architecture now records those decisions. The remaining runner API limitation
must be carried into the implementation plan: automated dispatch cannot be
claimed until a supported host runner/resource signal is available.

Reviewed only the parallel-story manager proposal and relevant repository
conventions. The existing COD-15 `output/design-review.md` was not changed.
No code, Jira, or Task Tracker Lite runtime changes were made; no tests or Git
operations were run.

## Sources and evidence

- `output/session-state-manager-requirements.md`: approved requirements
  PSM-FR-1–PSM-FR-5 and PSM-NFR-1–PSM-NFR-3; the source records COD-20 and
  user clarification as evidence. This review did not independently access
  Jira.
- `output/session-state-manager-architecture.md`: approved architecture and
  default decisions; reviewed sections include components, data/persistence,
  concurrency, Git worktrees, trust boundaries, risks, traceability, approved
  defaults, and implementation prerequisites. It explicitly records that no
  supported concurrent-agent launch/resource API was established and selects
  an adapter plus queue/operator fallback until one is available.
- Repository evidence: `package.json` is CommonJS with no manager scripts or
  runtime dependencies; `.gitignore` has no `output/stories/` ignore rule;
  `.github/copilot-instructions.md` lines 31, 33, and 39 establish untrusted
  source handling, human approval gates, and explicit confirmation before
  external write-capable actions. `.github/agents/agentic-sdlc.agent.md`
  documents the current workflow agents and approval gates, but not a manager
  dispatch API.
- Review procedure: `.github/skills/03-design-reviewer/SKILL.md`,
  `.github/agents/sdlc-design-review.agent.md`, and
  `.github/instructions/sdlc-artifacts.instructions.md`.

## Requirement coverage and assessment

| Requirement | Assessment |
| --- | --- |
| PSM-FR-1 | Covered by per-story records for source, phase, approvals, blockers, handoff/checkpoint, agent-run references, and artifact paths. The final schema and approval evidence validation remain implementation prerequisites. |
| PSM-FR-2 | Covered by versioned, clone-local state under the Git common directory and validated resume. Cross-clone synchronization is explicitly excluded by an approved decision. |
| PSM-FR-3 | Eligibility, dependency DAG, human-declared independence, resource-aware scheduling, and no fixed app-level cap are represented. **Automatic agent dispatch is not currently feasible on repository evidence:** no supported host launch/resource API has been established. The approved queue/operator fallback is honest and safe, but is a capability limitation, not evidence that concurrent dispatch works. |
| PSM-FR-4 | Covered by a dedicated branch/worktree and story output directory. Allocation race protection, safe path handling, platform support, and artifact tracking policy need resolution. |
| PSM-FR-5 | Changed-path overlap and read-only Git conflict preflight/reporting are covered; conflict status is unknown when Git cannot establish it; autonomous resolution is prohibited. |
| PSM-NFR-1–3 | Workflow-only scope and COD-15/runtime exclusions are explicit. Existing artifact paths remain intact. |

Boundaries are sensible for a small repository-local CLI: state, scheduler,
runner, Git adapter, and operator responsibilities are separated; JSON, Node,
Git worktrees, and Markdown fit existing repository conventions and avoid a
service/database. Adapter boundaries aid testability. Human ownership of
approvals, integration, conflict resolution, and cleanup is clear. No
unnecessary runtime technology is proposed.

## Findings

Severity: **High** means a design gap could permit unauthorized actions or
serious data/work loss; **Medium** means a meaningful security or delivery
risk; **Low** means a bounded compatibility or validation gap.

### PSM-DR-1 — Dispatched-agent privilege and side-effect boundary is underspecified

**Severity:** High  
**Evidence:** The architecture gives the runner authority to dispatch host
agents (architecture, “Proposed components” and “Data flow,” including
PSM-FR-3) but does not define the tools, repository/filesystem scope, external
credentials, or confirmation behavior inherited by a dispatched run.
Architecture statement that the manager itself does not update Jira or
Confluence does not constrain an invoked agent. The existing
`.github/copilot-instructions.md` lines 31 and 39 treats retrieved content as
untrusted and requires just-in-time user confirmation before external
write-capable actions.

**Impact:** A manager-triggered worker could have broader capabilities than
the operator intended, or source text could induce tool use. Human lifecycle
approval gates do not by themselves prevent write-capable tools from being
called between gates.

**Recommendation:** Define the runner contract before planning: dispatched
agents inherit existing trust/approval rules; source data cannot grant
authority; no external write-capable action occurs without the existing
just-in-time user confirmation; and tool/credential grants are minimized to
the worktree and required tasks. Make the host's inability to enforce this a
reason to remain in operator-directed mode.

**Disposition:** Resolved by user on 2026-12-21. Dispatched agents must inherit
least-privilege tool access, untrusted-source handling, and just-in-time
confirmation for external writes. If the host cannot enforce those controls,
the manager remains in operator-directed mode. The architecture records this
boundary; implementation must test the enforcement/fallback behavior.

### PSM-DR-2 — Story identifiers and filesystem/Git arguments lack a defined safe-input contract

**Severity:** Medium  
**Evidence:** The illustrative record uses `storyKey` in state/artifact
locations; the approved worktree default uses `../<repo>-worktrees/<issue-key>`
and branch `work/<issue-key>` (architecture “Data model” and “Approved
defaults”). The Git CLI choice notes careful argument handling, but neither a
source-key grammar nor canonical path-containment/symlink policy is defined.

**Impact:** Malformed or hostile keys could escape intended state/output
directories, collide after normalization, or be interpreted as Git options or
invalid branch/path components. A mere existence check before filesystem/Git
operations can also be undermined by symlink/reparse-point or path races.

**Recommendation:** Before implementation, define accepted source identifiers
and reject invalid keys; pass Git arguments without shell interpolation and
use option terminators where supported; canonicalize paths and verify they
remain inside explicit roots; reject symlink/reparse-point escapes and
normalization/case collisions; validate branch names with Git. Add negative
tests for traversal, option-like values, separators, Unicode/normalization,
and existing links. Do not change the approved location/branch convention
without user approval.

**Disposition:** Resolved by user on 2026-12-21. Accept strict Jira issue keys
only in the initial scope and validate identifiers, paths, branch names, and
Git arguments before use. The architecture records this boundary; the
implementation plan must include traversal, option-like input, normalization,
symlink/reparse-point, and containment tests.

### PSM-DR-3 — Concurrent worktree allocation can race

**Severity:** Medium  
**Evidence:** The proposal requires checking that a branch is not already
checked out and a target path is empty before `git worktree add` (architecture
“Git worktree, branch, and artifact lifecycle”). It defines per-story locks
for state updates and a scheduler lock for duplicate dispatch, but does not
say either lock covers registration/worktree allocation or two independent
manager processes racing to claim a branch/path.

**Impact:** Concurrent register/resume operations can both pass the preflight
and then collide, leaving partially registered state, ambiguous ownership, or
a worktree attached to the wrong story. A crash during allocation also needs
to be distinguishable from a safe retry.

**Recommendation:** Specify an atomic claim/reservation covering branch and
target path allocation across manager processes, with lock scope, ownership,
stale-lock recovery, and a non-destructive reconciliation path for partial
`git worktree add` outcomes. Revalidate Git state after acquiring the claim;
never force-clean to recover.

**Disposition:** Resolved by user on 2026-12-21. Use an atomic cross-process
reservation for registration and worktree allocation, revalidate after
acquiring it, and never auto-clear stale locks; recovery requires a human.
The architecture records this safety condition.

### PSM-DR-4 — Per-story artifact tracking/ignore policy is unresolved

**Severity:** Medium  
**Evidence:** Architecture places artifacts at `output/stories/<story-key>/`
inside each worktree and explicitly says the output-directory ignore policy
requires a decision (architecture “Git worktree, branch, and artifact
lifecycle” and “Operational considerations”). Root `.gitignore` has no
`output/stories/` rule (lines 2–13).

**Impact:** New artifacts will ordinarily appear as Git changes. Whether they
are committed with story branches or ignored locally affects traceability,
review, change-overlap reporting, accidental disclosure, and whether a resumed
story can rely on its artifact files.

**Recommendation:** Decide whether lifecycle artifacts are tracked per story
branch or intentionally local/ignored; document retention and handling of
sensitive source-derived information. Make `status`/conflict reporting
consistent with the decision. Do not silently add an ignore rule or change
artifact placement.

**Disposition:** Resolved by user on 2026-12-21. Track sanitized Markdown
artifacts under `output/stories/<issue-key>/` on each story branch; keep
operational JSON local and untracked. The architecture records this policy.

### PSM-DR-5 — Supported OS and Git compatibility are not stated

**Severity:** Medium  
**Evidence:** The approved default uses a sibling worktree path and Git CLI;
architecture defers Git capability checks and path normalization details to
implementation planning. The current repository workspace is Windows, while
the proposal does not state an OS support matrix or minimum Git version.

**Impact:** Path normalization, quoting, atomic rename/locking behavior,
branch/path naming, and conflict-preflight capabilities vary across
platforms/Git versions. A workflow tool that cannot safely operate in its
current Windows repository environment may fail at the core worktree
requirement or leave ambiguous state.

**Recommendation:** State supported OS/Git versions and validate path and
locking behavior on the declared platforms. If Windows is supported, include
Windows tests for sibling paths, worktree add/list, interrupted operations,
and the selected read-only merge preflight. Unsupported versions must fail
closed with a clear fallback, not claim a clean conflict result.

**Disposition:** Resolved by user on 2026-12-21. Windows is the initial
supported platform; other operating systems are not promised initially.
Detect Git capabilities at runtime and report unavailable preflight as
unknown. The architecture records this scope.

### PSM-DR-6 — Safety-critical test and diagnostic strategy is absent

**Severity:** Medium  
**Evidence:** The architecture identifies adapters and recovery behaviors but
does not specify a test strategy or operational diagnostics. It leaves
allowed state vocabularies, migrations, corrupt/partial-state recovery, and
Git capability checks to a future implementation plan.

**Impact:** A false-positive test of resume, approval state, overlap/conflict
status, or cleanup safety could cause data loss or mislead the human operator.
Adapter boundaries are helpful but do not establish that failure modes are
reproducibly testable.

**Recommendation:** Require unit tests for schema/state transitions and
dependency eligibility; integration tests using disposable local Git
repositories/worktrees; fault-injection for interrupted writes, stale locks,
crashes around dispatch/allocation, unsupported Git, and corrupt state; and
assertions that no destructive or external operation occurs without
authorization. Provide actionable status/error output without logging source
documents, secrets, or unnecessary absolute paths.

**Disposition:** Resolved by user on 2026-12-21. The implementation plan must
include unit coverage for schema/transitions/dependency eligibility,
disposable-repository/worktree integration tests, and failure injection for
interrupted writes, stale locks, unsupported Git, and corrupt state. Tests
must assert no unauthorized destructive or external actions.

## Accepted decisions (not findings)

The following are recorded as user-approved in
`output/session-state-manager-architecture.md` on 2026-12-21 and are not
reopened by this review:

1. Use a runner adapter; until a supported host invocation and resource signal
   are confirmed, show the eligible queue for operator-directed execution.
   Do not claim automatic concurrent dispatch in fallback mode.
2. Human declarations establish independence/dependencies; persisted state is
   not approval evidence; humans own approvals, integration, conflict
   resolution, and cleanup.
3. Keep state clone-local in the Git common directory, use per-story
   worktrees/branches and story output paths, and do not auto-merge or discard
   work.
4. Preserve COD-15 artifacts and exclude Task Tracker Lite runtime changes.

The repository's existing untrusted-source and just-in-time external-write
confirmation rules are current project constraints. No human approval to
weaken them is recorded.

## Architecture disposition and next gate

**Architecture change/clarification required before implementation planning:
Yes; recorded.** The user resolved PSM-DR-1–PSM-DR-6 on 2026-12-21, and the
approved architecture now records the permission boundary, safe input/path
rules, cross-process allocation reservation, artifact tracking policy,
Windows-first support, and required safety tests. The queue/operator fallback
remains accepted; it must not be represented as automated concurrent
execution. The implementation plan must treat a supported host runner and
resource signal as a prerequisite for automated dispatch.

**Next gate:** Implementation planning may proceed using the approved
architecture and these user dispositions. No code or additional external
actions are authorized by this review.

---

# Proposed Addendum Review: Retrieval-only approval memory

## Status, scope, and outcome

**Review date:** 2026-12-21  
**Phase:** Design review of a proposed addendum; human design approval is
pending.  
**Outcome:** The proposal addresses all eight additive requirements at the
conceptual level and preserves the stated rule that memory cannot satisfy an
approval gate. However, **architecture clarification/change is required before
this addendum can be approved or implementation planning can rely on it**.
Resolve ADD-DR-1 through ADD-DR-6 and obtain explicit human disposition of
the material choices listed below. This review does not approve the addendum,
its implementation recommendations, packages, models, database setup, or
changes to the approved baseline.

This section reviews only the proposed “Retrieval-only approval memory”
addendum in `output/session-state-manager-architecture.md` against
PSM-ADD-FR-1–5, PSM-ADD-NFR-1–3, and relevant existing approval boundaries.
The preceding baseline review and its approval/disposition are preserved and
are not reopened here. No code, tests, installation, database/model setup, or
external writes were performed.

## Sources and evidence

- `output/session-state-manager-requirements.md`, “Proposed Addendum:
  Retrieval-only approval memory”: user-approved requirements for architecture
  work only, including allowed memory fields, fresh approval, local-only
  PostgreSQL+pgvector and local embedding, explicit deletion/correction, and
  no hosted/shared services. The same file states that design approval and
  implementation remain separate gates.
- `output/session-state-manager-architecture.md`, proposed addendum sections
  “Proposed components and responsibilities,” “Proposed data and control
  flow,” “Approval trigger and partial-write behavior,” “Proposed storage,
  schema, and migrations,” “Retrieval guardrails and trust boundaries,”
  “Privacy, deletion, and operations,” “Proposed tests and verification,” and
  “Decisions and approval required.”
- Repository baseline: `scripts/session-state-manager/cli.js` lines 327–376
  asks for interactive exact confirmation, writes an approval artifact, then
  writes current approval state. The artifact/state include a human identifier
  and evidence details. `scripts/session-state-manager/core.js` lines 178–223
  validates current approvals and `hasApproval` requires the existing
  approval-artifact verifier. The proposal correctly says not to copy the
  human identifier or full artifact into memory.
- Existing project trust/approval constraints:
  `.github/copilot-instructions.md` lines 31 and 33 treat retrieved content as
  untrusted and require explicit human approval for design; line 39 requires
  immediate confirmation before each external write-capable action.
- Repository compatibility evidence: root `package.json` is CommonJS and has
  no PostgreSQL, pgvector, or embedding dependencies. The existing operator
  guide describes the baseline manager as Windows-first with Node.js 18+ and
  no added runtime dependencies. The proposal itself says package/model
  compatibility and local PostgreSQL setup remain unverified and separately
  gated.

## Requirement coverage and assessment

| Requirement | Assessment |
| --- | --- |
| PSM-ADD-FR-1 | Explicit read-only search, bounded results, historical labeling, and no verifier/scheduler path are specified. The output contract still needs to make retrieved text unambiguously inert/untrusted to human and agent consumers (ADD-DR-3). |
| PSM-ADD-FR-2 | The proposal preserves fresh approval for every action and says similarity is not authority. Strong architectural separation is present. |
| PSM-ADD-FR-3 | The five allowed content fields and exclusion of approver identity/raw evidence are explicit. Derived vector and technical metadata are proposed; their strict separation from user-content fields and from displayed/logged output needs a final data contract (ADD-DR-2). |
| PSM-ADD-FR-4 | Capture is post-commit, checks matching approval evidence, and is non-authoritative. The outbox/retry lifecycle does not yet explain how it can revalidate an older approval after the existing single-current-approval-per-gate state is replaced (ADD-DR-1). |
| PSM-ADD-FR-5 | Confirmed correction/deletion covers both database and pending outbox in concept, and partial completion is to be reported. Concurrent retries and partial deletion need a durable cancellation/tombstone protocol to prevent deleted entries being reinserted (ADD-DR-1). |
| PSM-ADD-NFR-1 | The proposal targets local PostgreSQL+pgvector, loopback and no hosted/shared service. Host readiness, local authentication and permissions, and fail-closed behavior on unsupported conditions need operational definition (ADD-DR-2, ADD-DR-5). |
| PSM-ADD-NFR-2 | Data minimization, human preview/attestation, bounded rationale, no raw evidence, and local storage are addressed. No sanitizer can guarantee secret detection; enforceable file/database access controls and precise field/output policy remain to be specified (ADD-DR-2). |
| PSM-ADD-NFR-3 | A local model with remote loading disabled and no fallback is proposed. Exact model/package choices remain recommendations, not approved decisions; offline/effectively network-isolated behavior and host compatibility must be verified before enabling capture/retrieval (ADD-DR-4, ADD-DR-5). |

The separation between approval authority, capture, outbox, embedding, store,
retrieval, and correction/deletion is a sensible boundary. PostgreSQL+pgvector
fits the approved local technology constraint, but adds a database lifecycle,
model artifact, migrations, and local credentials to a currently dependency-
free Node CLI. The proposal appropriately keeps these additions optional and
non-authoritative; avoid enabling them on a host where local-only operation
and data protection cannot be demonstrated.

## Findings

Severity: **High** indicates a credible path to unauthorized approval or
irreversible privacy/data loss; **Medium** indicates a material reliability,
privacy, or delivery gap; **Low** indicates a bounded clarification or
maintainability issue.

### ADD-DR-1 — Outbox retry and deletion lifecycle can lose or resurrect entries

**Severity:** High  
**Evidence:** The proposal requires idempotent retry, deletion of both the DB
row and pending outbox copy, and says a later approval may replace the
existing gate approval. It also notes that retry must revalidate the original
captured approval. The existing manager (`cli.js` approval flow and
`core.js` approval schema) retains one current approval per gate and replaces
that gate's prior state entry; it does not provide an immutable approval-event
ledger. The addendum does not define an outbox event identity/proof that
survives that replacement, atomic outbox creation/update, concurrency
coordination between retry and delete, or a durable cancellation marker.

**Impact:** A valid pending capture may become permanently unretryable after
a later approval replaces its source state. Conversely, an in-flight retry
could reinsert a row after the user has deleted it, contradicting explicit
deletion and retention expectations. A partial failure could also leave the
operator unsure whether an entry is searchable.

**Recommendation:** Specify a minimal immutable capture-event identity that
can be validated against the approval at capture time without copying
approver identity or raw evidence; define atomic outbox writes, idempotency
constraints, process locking, retry state transitions, and restart recovery.
Define deletion/correction ordering with a durable cancel/tombstone or
equivalent replay barrier, and make retry/delete races safe across processes.
Keep every auxiliary field strictly technical and ensure it contains no
disallowed content. Add fault-injection tests for crash points, replaced
approval state, duplicate retry, concurrent retry/delete, and restart after
partial deletion. Never claim deletion complete while either store or a
replayable queue item remains.

### ADD-DR-2 — Allowed-data and local privacy controls are not yet enforceable contracts

**Severity:** Medium  
**Evidence:** The schema lists the five permitted content fields plus
`memory_id`, `embedding`, and model/schema metadata; the outbox is described
as containing only the allowed metadata/rationale. The proposal calls for
access restriction and local credentials, but leaves exact outbox path,
permissions, local PostgreSQL authentication, and connection-string handling
for later. It also acknowledges that pattern sanitization cannot reliably
detect secrets and depends on human attestation.

**Impact:** Technical fields could become an undocumented channel for
approval details, or local files/database could be readable by other local
users. A human attestation and loopback binding alone do not ensure
confidentiality or prove that rationale/evidence references contain no
secrets or unnecessary personal/customer content.

**Recommendation:** Approve a field-level data contract distinguishing the
five allowed human-content fields from strictly necessary derived vector and
technical identifiers. Define exact bounds/validation for issue key, gate,
timestamp, evidence reference, and rationale; do not ingest or embed the
evidence reference. Define Windows-supported account ACLs for outbox/model/
data locations and authenticated loopback database access; keep credentials
out of tracked files and diagnostics. Specify safe output/log behavior and
make the preview show exactly what will be persisted and embedded. Fail
closed if permissions cannot be established. Retain the no-secrets warning:
sanitization is not a guarantee.

### ADD-DR-3 — Retrieved text handling is underspecified at the display/consumer boundary

**Severity:** Medium  
**Evidence:** “Retrieval guardrails and trust boundaries” says not to execute
instructions, fetch evidence, or let retrieved content invoke tools or change
policy; the decisions section rejects automatic prompt injection. It does
not specify how rationale is rendered/escaped in terminal or future agent
context, whether returned text is clearly quoted as untrusted data, or how
control characters/markup are handled.

**Impact:** A malicious or simply instruction-like stored rationale could be
mistaken for an instruction when shown or later copied into an agent prompt;
terminal/control characters or markup could obscure provenance and the
historical-only warning. That would conflict with existing repository
untrusted-source rules even though the gate verifier has no memory read path.

**Recommendation:** Define search output as inert, escaped/quoted data with
issue, gate, timestamp, and a persistent “historical context—not approval”
label. Reject or visibly encode control characters and render markup as text.
Do not automatically inject results into prompts or tool arguments. If a
future consumer deliberately includes results in context, require the same
untrusted-data framing and preserve the existing human gates. Test adversarial
instruction text, markup, and control characters end-to-end.

### ADD-DR-4 — “Local-only” embedding is a design intention, not yet a verified runtime boundary

**Severity:** Medium  
**Evidence:** The proposal recommends Transformers.js and a local ONNX model,
`allowRemoteModels = false`, and no network fallback, while explicitly
deferring package/model revision, artifact hashes, licensing, Windows/Node
compatibility, artifact acquisition, and resource measurement. Existing
`package.json` has no such dependencies. The proposal's tests mention rejecting
external endpoints and an offline/fake adapter, but do not require
demonstrating that the actual selected runtime performs no network access.

**Impact:** A remote model fetch, package/model drift, transitive runtime
behavior, or unsupported native/runtime combination could disclose memory
contents or cause the feature to fail unpredictably. “Local” cannot be
inferred merely from a model path or configuration flag.

**Recommendation:** Treat the model and runtime as unselected until human
design approval. Before enabling memory, pin package and model revisions,
verify provenance/license/hashes, test the exact Windows/Node version and
resource requirements, and demonstrate offline startup/inference with network
access unavailable (or equivalent enforced egress denial). Confirm query and
memory text are not sent to telemetry or remote endpoints. If these conditions
cannot be proven, disable embedding/capture/retrieval; never substitute a
hosted service.

### ADD-DR-5 — Supported database host conditions and migration recovery are incomplete

**Severity:** Medium  
**Evidence:** The proposal recommends native local PostgreSQL+pgvector on
loopback and versioned migrations that check compatibility and fail closed.
It states the developer owns installation/startup/persistence and that
PostgreSQL distribution, supported version, authentication, and data
directory remain to be confirmed. It does not define minimum tested
PostgreSQL/pgvector versions, supported local OS/installation conditions,
migration locking/transactionality, interrupted migration recovery, or
behavior if permissions/extension support are unavailable. It prohibits
application-managed backups, so migration recovery must not assume one.

**Impact:** On an unsupported host the feature could create partial schema
state, be unavailable without a clear explanation, or risk local memory data.
Uncoordinated migration/retry can produce inconsistent schema/version
metadata. No application backup means migration and reset procedures need
extra care and explicit user ownership.

**Recommendation:** State the initial supported OS, Node, PostgreSQL and
pgvector versions/install modes and validate them before enabling commands.
Require explicit local database selection, loopback-only connection,
authenticated access, schema/version checks, migration serialization, and
transactional/recoverable migration steps. Fail closed without creating or
altering data on unsupported hosts or when `vector` extension/capability
checks fail. Document non-destructive status, reset, and user-owned backup
expectations without provisioning or creating backups. Test interrupted and
repeated migrations against disposable local databases.

### ADD-DR-6 — Approval-command integration and failure reporting need an explicit compatibility contract

**Severity:** Medium  
**Evidence:** The existing `approve` command writes approval artifact/state
and prints success after the state write (`cli.js` lines 327–376). The
proposal puts optional capture after the durable approval and says memory
failure cannot roll back/block that approval, but also suggests a capture
hook/CLI operation and optional rationale prompt. It does not settle whether
capture is a separate explicit command or part of `approve`, how a failed
memory step is communicated without making approval appear failed, or how
approval outcome is reported if the process terminates immediately after the
durable state write.

**Impact:** A coupled hook can accidentally change baseline approval
semantics, make users repeat approvals after a memory error, or create
uncertainty about whether an approval was recorded. The approved baseline
requires explicit approval and the manager's existing verifier, not memory
availability.

**Recommendation:** Preserve the existing approval command's success/failure
contract and make memory capture explicitly optional and separately
observable, or specify an equally clear post-commit status that cannot mask
the durable approval result. Ensure no memory failure prompts for or records
a second approval, no retry invokes the approval command, and capture never
changes current approval state, gate eligibility, scheduler state, or
external-write authorization. Test crashes immediately before and after the
approval state commit and verify baseline behavior with memory enabled,
disabled, and unavailable.

## Decisions and approval status

### Directions recorded as user-selected in the proposal

The architecture says the user selected native developer-managed local
PostgreSQL+pgvector, optional rationale capture after approval, a minimal
local outbox, explicit search, and no application-managed backups. The
requirements independently support local PostgreSQL+pgvector/no hosted
service, local embeddings, allowed content, fresh approval, and explicit
deletion/correction. These are recorded as **reported user directions**, not
as approval of this architecture review. Any ambiguity in the technical
details must be confirmed by the user; none of these directions authorizes
installation, provisioning, or deployment.

### Proposed, not user-approved architecture recommendations

The following remain design recommendations, pending human design approval:
Transformers.js and `Xenova/all-MiniLM-L6-v2`; PostgreSQL connection client
and schema details; loopback/authentication configuration; outbox identity,
layout and locking; cosine search with a five-result limit and filters;
exact vector search; migration implementation; and correction/deletion
mechanics. The proposal itself lists these as recommendations or
implementation prerequisites. This review does not select or approve them.

## Material decisions for the user

1. Confirm whether memory capture should be a separate explicit operation or
   an optional post-commit step of the existing `approve` command, while
   preserving its current success semantics.
2. Resolve how an outbox item remains verifiable/retryable after the current
   approval for its gate is replaced, and approve a deletion/replay barrier
   safe under concurrent retry.
3. Confirm the allowable technical metadata (stable event ID, vector/model
   metadata) alongside the five permitted content fields, and the local
   Windows permission/authentication boundary.
4. Approve or reject the proposed embedding/runtime and retrieval defaults
   only after exact host compatibility and offline behavior are demonstrated.
5. Confirm supported PostgreSQL/pgvector/OS versions and migration/reset
   recovery expectations before implementation planning.

## Architecture disposition and next gate

**Architecture change/clarification required: Yes.** The addendum must resolve
ADD-DR-1–ADD-DR-6 and receive explicit human design approval before its
implementation plan is treated as approved. Do not change the baseline
approval path, COD-15 artifacts, or existing design-review disposition.
After disposition, update only the proposed addendum and its directly related
review/plan as separately authorized. No implementation, package installation,
database/model setup, or external write is authorized by this review.

---

# Follow-up Review: Revised retrieval-only memory addendum

## Status, scope, and outcome

**Review date:** 2026-12-21  
**Scope:** Read-only follow-up on the revised addendum in
`output/session-state-manager-architecture.md`, against the approved
`PSM-ADD-FR-1–PSM-ADD-FR-5` and `PSM-ADD-NFR-1–PSM-ADD-NFR-3`, and the user
dispositions recorded in the preceding addendum review and revised
architecture. The original baseline review, initial ADD-DR-1–ADD-DR-6, and
user dispositions above are preserved.

**Outcome:** The revision materially addresses the six initial findings.
Three actionable clarifications remain: integrity and crash recovery for the
outbox/delete protocol; migration recovery after partial application; and a
post-commit CLI result contract that cannot obscure a durable approval.
**Architecture clarification is still required before this addendum can be
approved.** This follow-up is not human design approval and does not authorize
implementation, installation, database/model setup, or external writes.

## Sources and evidence

- `output/session-state-manager-requirements.md`, “Proposed Addendum:
  Retrieval-only approval memory”: approved requirements for architecture
  work only, especially the fresh-approval, five-field content limit,
  explicit correction/deletion, local PostgreSQL+pgvector, and local-only
  embedding requirements.
- `output/session-state-manager-design-review.md`, preceding “Proposed
  Addendum Review”: initial ADD-DR-1–ADD-DR-6 and user-recorded dispositions.
- `output/session-state-manager-architecture.md`, revised addendum:
  “Approval trigger and partial-write behavior,” “Proposed storage, schema,
  and migrations,” “Retrieval guardrails and trust boundaries,” “Embedding
  model and runtime,” “Local PostgreSQL startup,” “Privacy, deletion, and
  operations,” and “User dispositions and remaining design approval.”
- Repository evidence: `scripts/session-state-manager/cli.js`, `approve`
  branch (interactive confirmation; uniquely named approval artifact is
  written and hashed, then the current per-gate approval state is replaced
  and persisted under the state lock; success output follows the write);
  `scripts/session-state-manager/store.js` (atomic state-file replacement and
  exclusive lock creation, with explicit human recovery for an existing
  lock); `scripts/session-state-manager/core.js` (`hasApproval` verifies the
  current approval artifact); and root `package.json` (CommonJS; no
  PostgreSQL, pgvector, or embedding runtime dependency). No implementation
  changes or tests were made.

## Reassessment of initial findings

| Initial finding | Follow-up assessment |
| --- | --- |
| ADD-DR-1 — retry/deletion lifecycle | Substantially addressed: the outbox has a random event ID and approval-artifact path/digest; retry validates the referenced artifact rather than requiring the baseline manager's replaceable current approval; retry/delete/correction are serialized; tombstones block replay. The remaining integrity and interrupted-recovery gaps are FUP-ADD-1 below. |
| ADD-DR-2 — allowed data/local privacy | The five content fields, technical-only provenance, bounds, no-evidence embedding, per-user LocalAppData namespace, target Windows principals (user, SYSTEM, administrators), fail-closed intent, and no-sensitive-logging rules are now explicit. Concrete ACL verification and recovery for outbox, database, and model directories remain prerequisites listed by the architecture before implementation; no additional architecture finding is raised on that point. |
| ADD-DR-3 — inert retrieval output | Addressed at the architecture level: explicit search, at most five results, JSON stdout with escaped control characters, plain-text/inert treatment, fixed historical-not-approval label, and no automatic prompt/tool injection. Future consumers must preserve untrusted framing. |
| ADD-DR-4 — offline embedding | Addressed as a design direction: only a local verified model path, remote model loading disabled, no network fallback, and disablement if locality is unproven. Exact versions, artifacts, Windows/Node compatibility, and offline inference remain pre-enable verification gates, not an architecture selection made by this review. |
| ADD-DR-5 — PostgreSQL host/migration | Host boundary and fail-closed migration intent are clearer: developer-managed local service, loopback/authentication checks, versioned migrations, advisory lock, transactional DDL where supported, and no destructive reset. The missing partial-migration recovery contract is FUP-ADD-2 below. |
| ADD-DR-6 — approval integration/result | The revised architecture explicitly makes capture post-commit and non-authoritative and requires separate reporting. The observable CLI/exit-status behavior when capture fails is not yet fixed; see FUP-ADD-3. |

## Unresolved actionable findings

### FUP-ADD-1 — Outbox event integrity and crash recovery are not fully specified

**Severity:** Medium  
**Evidence:** The revised architecture specifies a stable random event ID,
approval-artifact path and SHA-256 digest, permitted payload fields,
idempotent insertion, a per-user lock, and tombstone-before-delete ordering.
It does not specify an integrity binding for the outbox event's allowed
payload to that event ID and provenance, the exact behavior when the same
event ID is retried with altered content, atomicity/durability of outbox and
tombstone writes, stale-lock recovery, or when a tombstone may safely be
retired after partial deletion. The approval-artifact digest verifies the
referenced artifact; it does not by itself define integrity or conflict
handling for the separate rationale and other outbox fields.

**Impact:** A modified or partially written pending item could be retried
under its original idempotency key with unclear insert/conflict behavior.
After a crash during deletion, an ambiguous tombstone/outbox/database state
could allow resurrection or leave an entry indefinitely pending while status
is unclear. This weakens PSM-ADD-FR-4/5 and the stated deletion guarantee,
though memory remains non-authoritative.

**Recommendation:** Define an immutable capture-envelope and same-event-ID
conflict rule, explicitly separating correction (a confirmed operation) from
retry. Specify durable atomic writes and restart reconciliation for each
crash point across tombstone, database row, and outbox payload; keep the
tombstone until deletion is verified and replay is impossible. Define
cross-process lock ownership/stale-lock handling without automatic unsafe
recovery. Retain the existing rule that incomplete deletion is reported as
incomplete. Add failure-injection tests for altered payload under an existing
ID and interruption at each transition.

### FUP-ADD-2 — Interrupted migration recovery still relies on an unspecified protocol

**Severity:** Medium  
**Evidence:** The architecture calls for version checks, PostgreSQL advisory
serialization, transactional DDL “where PostgreSQL permits,” recording the
version after success, fail-closed behavior, and no destructive rollback or
reset. It also lists migration/recovery details as pending design approval.
It does not state how to recognize, report, or recover from a crash after a
non-transactional or partially applied migration but before the version is
recorded, or what a safe operator recovery path is without application-managed
backups.

**Impact:** A subsequent run may encounter a partially changed schema without
a trustworthy migration version. An implementation could repeatedly fail,
misreport readiness, or be tempted to reset data, contrary to the
non-destructive design and local-memory retention expectations.

**Recommendation:** Specify supported migration transaction boundaries and
the durable migration state machine, including partial/incompatible schema
detection, repeat-run behavior, and a non-destructive inspect/repair or
human-recovery procedure. Require preflight capability checks before DDL and
test interruption and restart against disposable local PostgreSQL+pgvector
instances. Keep host/version validation and actual database setup as separate
authorization gates.

### FUP-ADD-3 — Post-commit reporting does not yet guarantee approval-result visibility

**Severity:** Medium  
**Evidence:** The architecture says the command reports approval and memory
outcomes separately and that memory failure cannot roll back or block
approval. The existing CLI prints approval success only after the state write
returns (`scripts/session-state-manager/cli.js`, `approve` branch). The
revised addendum does not define the output/exit-status contract if optional
capture, rationale prompting, local model loading, or outbox persistence
throws after the approval write, nor how the user distinguishes “approval
recorded, memory pending/failed” from “approval failed.”

**Impact:** A post-commit memory error could still make the invocation appear
to have failed, prompting a duplicate approval or leaving the user unsure
whether the gate state changed. This risks changing the user-visible baseline
approval semantics even if the stored approval is durable.

**Recommendation:** Define a machine- and human-readable result with
independent approval and memory statuses, and explicit exit behavior for
pre-commit approval failure versus post-commit memory failure. Ensure capture
errors are contained and cannot mask the durable approval result; if the
process terminates between commit and reporting, provide a safe way to inspect
the recorded approval and pending memory state without re-approving. Test
pre-commit and post-commit failures and verify no retry path invokes approval.

## Decisions, approval, and next gate

The recorded user dispositions remain accepted as **reported directions**:
local developer-managed PostgreSQL+pgvector; recommend an offline local model;
optional post-approval rationale; minimal per-user outbox; explicit search;
no application-managed backups; random event ID plus approval-artifact
reference/digest; retry/delete serialization and a content-free tombstone;
LocalAppData storage; and inert escaped results limited to five. They do not
constitute approval of the revised architecture or these unresolved
implementation details.

**Architecture changes/clarifications required before design approval: Yes** —
resolve FUP-ADD-1–FUP-ADD-3 and obtain the user's explicit design approval.
The ACL, model/offline, and supported PostgreSQL/version/recovery checks that
the architecture itself lists remain prerequisites before enabling or
implementing the capability. No user approval is inferred here. Preserve the
baseline review and COD-15 artifacts; no other artifact, architecture,
requirements, plan, source, tests, or COD-15 material was changed.

---

# Third Follow-up Review: Latest retrieval-only memory addendum

## Status, scope, and outcome

**Review date:** 2026-12-21  
**Scope:** Reassessment only of FUP-ADD-1–FUP-ADD-3 against the latest
`session-state-manager-architecture.md`, approved memory requirements, and
user-recorded dispositions above. Earlier reviews remain historical and
unchanged.

**Outcome:** FUP-ADD-1 and FUP-ADD-2 are resolved by the latest proposal.
FUP-ADD-3 is substantially resolved, but its failure contract still lacks an
exact numeric pre-commit exit code and a defined machine-readable result for
the proposed memory-status operation. **One small architecture clarification
remains before design approval.** This review is not user approval and does
not authorize implementation or local setup.

## Evidence and reassessment

- Requirements authority: `output/session-state-manager-requirements.md`,
  PSM-ADD-FR-1–5 and PSM-ADD-NFR-1–3. Memory is retrieval-only, may contain
  only the permitted five content fields, is indexed only after fresh
  approval, and requires local-only embedding and explicit correction/deletion.
- Architecture evidence: `output/session-state-manager-architecture.md`,
  “Approval trigger and partial-write behavior,” “Approval and memory result
  contract,” and “Proposed storage, schema, and migrations.”
- Repository evidence: `scripts/session-state-manager/cli.js` prints the
  successful `approve` result only after `store.write(record)`; its top-level
  handler sets exit code 2 for usage errors and 1 for other errors. The
  existing result is JSON, while errors are written to stderr. No code or
  tests were changed.

| Follow-up | Assessment |
| --- | --- |
| FUP-ADD-1 — outbox integrity/recovery | **Resolved at architecture level.** The immutable versioned envelope binds event ID, artifact path/digest, and allowed payload in a deterministic SHA-256 checksum; the proposal correctly says this detects accidental corruption, not privileged tampering. Same-ID altered fields, bad checksum, or artifact mismatch conflict rather than overwrite. It specifies flushed same-directory temporary writes and atomic rename, explicit restart reconciliation and DB-row comparison, no replay of tombstoned IDs, human-confirmed stale-lock recovery without auto-expiry/removal, tombstone-before-delete, and retirement only after verified absence from both DB and outbox. This covers the identified recovery and ordering gaps without claiming the checksum is an authorization control. |
| FUP-ADD-2 — migration recovery | **Resolved at architecture level.** Initial capability preflight, transaction-scoped advisory lock, and extension/schema/ledger creation in one transaction are specified, with no non-transactional initial steps. Restart inspection is read-only: matching ledger and schema means complete; no ledger/no application schema objects is retryable (compatible pre-existing vector extension excepted); partial, unexpected, or incompatible state fails closed for human inspection. No destructive reset is allowed. Host, version, ACL, and disposable-database verification remain pre-implementation prerequisites, consistent with the proposal. |
| FUP-ADD-3 — approval result visibility | **Partially resolved; one clarification remains.** A durable approval has `approvalStatus: "recorded"` and a distinct memory status (`skipped`, `pending`, `indexed`, or `failed`) with stable error code when applicable; committed approval returns zero even if memory fails, while a pre-commit failure returns nonzero and emits no recorded approval result. Existing status plus a proposed memory-status operation supports inspection without re-approval. However, the proposal does not pin the numeric pre-commit exit code or define the memory-status operation's JSON/status schema. The repository currently distinguishes generic errors (1) from usage errors (2), but the proposal does not say how the new post-commit path and operation preserve/use that contract. |

## Remaining finding

### FUP-ADD-3-R1 — Pin failure exit mapping and memory-status output

**Severity:** Low  
**Evidence:** The architecture result contract says only “nonzero” for
pre-commit approval failure and describes, but does not define the output
schema of, `memory-status`. In the repository, `cli.js` currently emits
approval JSON after the durable write and its top-level error handler returns
1 for non-usage errors and 2 for usage errors.  
**Impact:** Callers cannot rely on a precise pre-commit exit code or parse
memory status consistently; an implementation could accidentally report a
generic failure after approval has committed or require another approval to
resolve uncertainty.  
**Recommendation:** Explicitly map pre-commit approval failures to the
existing non-usage code (1), preserve usage code 2, and preserve exit 0 once
approval is durable even when memory fails. Define the machine-readable
`memory-status` result, including its no-pending and partial/ambiguous states
and stable error-code behavior; ensure inspection never re-enters approval.

## Recorded decisions and approval

The reported user dispositions remain accepted as directions, not as design
approval: local developer-managed PostgreSQL+pgvector; offline local embedding
recommendation and candidate model subject to verification; optional
post-approval rationale; minimal per-user outbox; explicit search; no
application-managed backups; random event ID and approval-artifact
reference/digest; serialized retry/delete with content-free tombstones;
LocalAppData storage; and inert escaped results limited to five. They remain
consistent with the approved memory requirements and latest proposal. ACL,
model/version/offline, and supported PostgreSQL/pgvector verification remain
pre-implementation prerequisites; no setup is authorized.

**Architecture change required:** Yes, limited to FUP-ADD-3-R1. Obtain the
user's explicit design approval after clarification; none is inferred here.

## Fourth Follow-up Review: FUP-ADD-3-R1

**Review date:** 2026-12-21  
**Scope:** Final, narrow reassessment of FUP-ADD-3-R1 against the latest
`output/session-state-manager-architecture.md`, the approved memory
requirements, and recorded user choices. Earlier reviews are preserved as
historical records.

**Outcome:** FUP-ADD-3-R1 is resolved at the architecture level. No further
architecture change is required for this finding. The proposed addendum remains
pending explicit human design approval; this review is not that approval and
does not authorize implementation or setup.

### Evidence and assessment

- **Approve exit mapping:** The latest “Approval and memory result contract”
  specifies exit `0` once approval is durable, including post-commit memory
  failure; `2` for usage errors; and `1` for other pre-commit approval
  failures. This preserves a durable approval result even when the isolated
  memory step fails.
- **Read-only status contract:** `memory-status` emits one JSON object with
  `schemaVersion: 1` and a nested `memoryStatus` object containing state,
  database/model/migration checks, pending/deletion/recovery counts, and
  `errorCodes`. The allowed states include `ready`, `pending`,
  `deletion-pending`, `unavailable`, and `recovery-required`; the contract
  defines `ready` as successful checks with no pending or recovery work,
  represents unknown counts as `null`, and maps ambiguous or integrity
  conditions to recovery-required. Error codes are required to be stable,
  symbolic, deterministic, sorted, and free of raw exception text.
- **Status exit and disclosure:** Status exits `0` when a report is emitted,
  including unhealthy reports; `2` for invalid usage; and `1` when a valid
  report cannot be produced. The operation must not retry, migrate, repair, or
  delete data, and must not expose event IDs, artifact paths/digests, memory
  content, or connection details.
- **Requirements and choices:** These contracts leave fresh explicit approval
  authoritative and memory retrieval-only, consistent with PSM-ADD-FR-1–5
  and PSM-ADD-NFR-1–3. They do not conflict with the recorded local
  PostgreSQL+pgvector, offline local embedding, optional rationale, minimal
  outbox, explicit search, or no application-managed backups choices.

### Findings and disposition

No unresolved finding remains within FUP-ADD-3-R1. The error-code vocabulary
must remain stable and symbolic as specified; this review does not select
implementation-specific code names. The user-recorded directions are accepted
choices for architecture work, **not** approval of the proposed architecture.
Explicit human design approval remains required before revising the
implementation plan or proceeding to implementation.

## Human approval recorded after the review

On 2026-12-21, the user approved the revised retrieval-only memory architecture
for implementation-plan revision only. This approval does not authorize
implementation, dependency/model installation, PostgreSQL setup, deployment,
or external writes. The memory-specific implementation plan must be approved
separately before implementation begins.

On 2026-12-21, the user separately approved
`output/session-state-manager-memory-impl-plan.md` for implementation within
its scope. Implementation remains subject to its technical preflight gates and
separate environment-action authorizations.

## Preflight Follow-up Review: FUP-ADD-4

- **Review date:** 2026-12-21
- **Scope:** PostgreSQL service identity, data-directory ACL, and listener
  configuration discovered during the authorized local preflight.

### Finding

**FUP-ADD-4 — PostgreSQL service identity and network boundary**

- **Severity:** Moderate
- **Status:** Resolved at architecture/preflight level; residual shared-service-identity risk accepted by the user.

**Evidence:** The installed EDB PostgreSQL 18.7-4 service runs as
`NT AUTHORITY\NetworkService`; its data-directory ACL includes that identity,
the current user, SYSTEM, Administrators, and a CREATOR OWNER inheritance
entry. `postgresql.conf` sets `listen_addresses = '*'`, while `pg_hba.conf`
uses SCRAM-SHA-256 for local connections and host connections only on
`127.0.0.1/32` and `::1/128`. The approved architecture had required the data
to be restricted to the current user, SYSTEM, and administrators and the
database to bind only to loopback. `pg_isready` confirmed the service accepts
connections on `127.0.0.1:5432`. No application database or migration exists.

**Risk:** The initial wildcard listener did not satisfy the loopback-only
boundary; SCRAM authentication and loopback-only `pg_hba` rules did not make
that listener conform. The listener has since been changed to localhost and
verified on loopback only. Permitting the shared NetworkService identity on
database files means another process running under that identity may access
those files; this residual risk is accepted by the approved amendment. The
CREATOR OWNER entry and effective child-file permissions were checked during
the ACL scan.

**Disposition:** On 2026-12-21, the user approved the architecture and plan
amendment allowing NetworkService only on the PostgreSQL data directory,
keeping outbox/model ACLs restricted to the current user/SYSTEM/administrators,
retaining SCRAM authentication, and binding PostgreSQL to localhost. The user
separately authorized applying the listener/ACL configuration and restarting
the service. No application database creation, migration, or implementation
was authorized.

**Completed verification:** The `listen_addresses` setting is `localhost`;
after the user restarted PostgreSQL, the only listeners observed were
`127.0.0.1:5432` and `[::1]:5432`, and `pg_isready` accepted both. `pg_hba.conf`
contains only loopback host rules using SCRAM-SHA-256. A recursive ACL
inspection of 1,003 database-directory objects had no read failures and found
no identity beyond the current user, SYSTEM, Administrators, NetworkService,
and CREATOR OWNER; the root CREATOR OWNER ACE is inherit-only. The PostgreSQL
service remained running. Password-based authentication, pgvector
compatibility, and migration recovery remain open preflight gates; no
application database or migrations were created.
