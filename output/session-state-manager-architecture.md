# Architecture Proposal: Parallel-story Session/State Manager

## Status and source evidence

**Status: Approved by the user on 2026-12-21; proceed to design review.**
This approval authorizes design review and planning only, not implementation.
No code, external Jira/Confluence changes, or Task Tracker Lite runtime
changes are authorized.

- Requirements authority: [`session-state-manager-requirements.md`](session-state-manager-requirements.md),
  with requirements **PSM-FR-1–PSM-FR-5** and **PSM-NFR-1–PSM-NFR-3**.
- The user explicitly approved the requirements on 2026-12-21, authorizing
  architecture work only. The requirements artifact now records that status;
  the architecture defaults below were subsequently approved on 2026-12-21.
- The existing [`architecture.md`](architecture.md) remains the COD-15
  baseline and is intentionally unchanged. COD-15 scope and its exclusion of
  Task Tracker Lite runtime changes remain in force.
- COD-17–COD-19 are sample workload examples only; their product-feature
  criteria are not manager requirements.
- Repository evidence inspected: `output/README.md`, the COD-15
  `output/architecture.md`, `output/requirements.md`, root `README.md`,
  `package.json`, `.github/skills/agentic-sdlc/SKILL.md`,
  `.github/agents/sdlc-architecture.agent.md`, and the existing
  `.github/session/` continuity protocol/state. The repo already uses
  repository-local Markdown artifacts, Node.js, Git, and JSON continuity
  state. The root package has no scripts or runtime dependencies for this
  manager. No application code is part of the design.

## Goals and non-goals

### Goals

- Track each story by source issue, lifecycle phase, approvals, blockers,
  handoff/checkpoint, and its artifact paths, then persist and resume that
  state (PSM-FR-1, PSM-FR-2).
- Schedule concurrent agent work only for stories explicitly declared
  independent, respecting dependency ordering and current resource
  availability without an application-imposed fixed concurrency limit
  (PSM-FR-3).
- Isolate active stories in distinct Git worktrees, branches, and output
  directories (PSM-FR-4).
- Detect/report overlapping changed paths and Git merge conflicts for human
  resolution only (PSM-FR-5).
- Keep this an additive developer/SDLC workflow, preserving human approval
  gates and leaving Task Tracker Lite runtime and the COD-15 baseline
  unchanged (PSM-NFR-1–PSM-NFR-3).

### Non-goals

- Changing Task Tracker Lite application, API, UI, database, or runtime tests;
  implementing COD-17, COD-18, or COD-19 as part of this manager; or revising
  COD-15 (PSM-NFR-1, PSM-NFR-3).
- Automatically deciding that two stories are independent, overriding a
  dependency, or interpreting a persisted status as user approval
  (PSM-FR-3, PSM-NFR-2).
- Automatically merging branches, resolving conflicts, discarding changes,
  deleting worktrees/branches, or publishing to Jira/Confluence
  (PSM-FR-5, PSM-NFR-2).
- Replacing the existing `.github/session/active-session.json` continuity
  record. The manager's per-story records are separate and do not supersede
  that workflow's approval rules.

## Proposed components and responsibilities

| Component | Responsibility and boundary | Traceability |
| --- | --- | --- |
| Session manager CLI (proposed Node.js, repository-local) | Provide explicit `register`, `status`, `resume`, `plan`, `run`, `checkpoint`, `conflicts`, and `close` operations. Validate inputs and state transitions; do not make approval decisions. Node.js is already the repo's workflow scripting environment; no new service is proposed. | PSM-FR-1–PSM-FR-5, PSM-NFR-2 |
| Per-story state store | Persist one versioned JSON record per story in a manager-specific directory under the repository's Git common directory. Keep it separate from the existing single-session continuity files and from tracked artifacts. | PSM-FR-1–PSM-FR-2 |
| Story/dependency registry | Record source issue, explicit independence declaration, dependency edges, phase and status. Reject cycles and block dependent stories until prerequisites are complete. Human declaration is the authority for independence. | PSM-FR-1, PSM-FR-3 |
| Resource-aware scheduler | Compute eligible work from declarations, dependencies, and live host/resource availability. It may dispatch only eligible work and may not invent a fixed application-level parallelism cap. | PSM-FR-3 |
| Agent-runner adapter | Dispatch work only through an explicitly configured and available host-supported agent invocation mechanism; return run identifiers and checkpoints to the manager. If no supported invocation or resource signal is available, show the ready queue and wait for an operator rather than claim or simulate concurrent execution. | PSM-FR-1, PSM-FR-3 |
| Git worktree adapter | Create/check the dedicated branch and worktree for a story, validate existing checkout state, and report lifecycle operations. Use Git CLI rather than introducing a Git service dependency. Never auto-merge or delete user work. | PSM-FR-4–PSM-FR-5 |
| Per-story artifact area | Store story-specific lifecycle artifacts under `output/stories/<story-key>/`, retaining canonical source references and recording paths in state. COD-15's existing artifacts remain in their current locations. | PSM-FR-1, PSM-FR-4, PSM-NFR-3 |
| Change/conflict reporter | Compare changed-path sets across story branches/worktrees and perform a read-only integration-conflict preflight when supported by the installed Git version. Report paths and conflict evidence; leave resolution to a human. | PSM-FR-5 |
| Human operator | Approve requirements and lifecycle gates, declare independence/dependencies, resolve blockers and conflicts, authorize integration/cleanup, and decide whether to resume. Agent output is not approval. | PSM-FR-1, PSM-FR-3, PSM-FR-5, PSM-NFR-2 |

## Proposed component and control flow

```mermaid
flowchart TD
    H[Human selects source issue and declares dependencies / independence] --> REG[Manager validates and registers story]
    REG --> STATE[(Per-story JSON state in Git common-dir)]
    REG --> WT[Create or validate isolated worktree + branch]
    WT --> OUT[Create per-story output/stories/<key> artifact area]
    STATE --> PLAN[Build eligible queue from dependency DAG]
    PLAN --> RES{Host reports agent and resource availability?}
    RES -->|Available; explicit independence and prerequisites satisfied| DISPATCH[Agent-runner adapter dispatches eligible stories]
    RES -->|Unavailable or unsupported| WAIT[Persist checkpoint; show queue and wait]
    DISPATCH --> CHECK[Persist phase, approval evidence, blockers, handoff and artifact paths]
    CHECK --> RESUME[Resume from validated checkpoint after restart]
    CHECK --> DIFF[Read-only changed-path and conflict checks]
    DIFF -->|No overlap/conflict observed| REPORT[Report evidence; human decides next step]
    DIFF -->|Overlap or Git conflict| HUMAN[Report paths/conflicts; human resolves]
    HUMAN --> REPORT
    REPORT --> CLOSE[Human-authorized close/cleanup; preserve story artifacts]
```

The diagram describes the proposed control flow, not implemented or validated
behavior. The adapter boundary is intentional: this repository documents
Copilot agents and SDLC skills, but the inspected material does not establish a
host API for programmatically launching multiple independent agents or
measuring available capacity.

## Data model, persistence, and resume

### Proposed record

Store one record per source issue, with a schema version and stable key. The
following is an illustrative schema, not a finalized serialization contract:

```json
{
  "schemaVersion": 1,
  "storyKey": "COD-17",
  "source": { "kind": "jira", "id": "COD-17", "canonicalRef": "<issue URL>" },
  "phase": "requirements",
  "status": "blocked",
  "independence": { "declared": true, "declaredBy": "<human>", "at": "<timestamp>" },
  "dependsOn": [],
  "approval": { "gate": "requirements", "status": "pending", "evidenceRef": null },
  "blockers": [],
  "handoff": { "summary": "", "nextAction": "", "checkpointId": "cp-0001" },
  "artifacts": { "directory": "output/stories/COD-17", "paths": [] },
  "git": {
    "branch": "work/COD-17",
    "worktreePath": "<repo-relative-or-configured-worktree-path>",
    "baseCommit": "<commit>",
    "lastObservedHead": "<commit>"
  },
  "agentRun": { "adapter": null, "runId": null, "status": "not-started" },
  "updatedAt": "<timestamp>"
}
```

The final schema must define allowed phases/statuses, approval evidence
references, timestamps, state migration, lock behavior, and recovery from
corrupt or partially written records. Proposed writes should be atomic
write-to-temporary-file then rename, with a per-story lock to prevent
concurrent state updates from losing checkpoints. Invalid or unsupported
schema versions must be reported and left untouched pending human action.

### Persistence boundary and resume behavior

- Resolve the repository's Git common directory and use a dedicated manager
  namespace there (for example, `session-state-manager/stories/`). This avoids
  tracking machine-local execution records and avoids collisions with
  `.github/session/active-session.json`. Records persist across process/session
  restarts for the same clone, but are not synchronized to another clone or
  machine. Operational JSON remains local and untracked. (PSM-FR-1–PSM-FR-2)
- Do not store credentials, tokens, full source documents, or unnecessary
  personal information. Persist canonical issue references and only the
  minimum checkpoint data needed to resume. (PSM-FR-1, PSM-NFR-1)
- Accept strict Jira issue keys only. Validate the key before deriving any
  path or Git argument; reject separators, traversal components, option-like
  values, normalization/case collisions, and invalid issue-key forms. Resolve
  paths canonically, verify containment in approved roots, reject symlink or
  Windows reparse-point escapes, pass Git arguments without shell
  interpolation, and validate generated branch names with Git. (PSM-FR-1,
  PSM-FR-4)
- Resume validates state version, source identity/reference, branch and
  worktree existence, Git HEAD/dirty status, artifact paths, dependency
  readiness, and latest approval evidence. A failed validation produces a
  blocker and a human-readable report; it must not silently recreate,
  overwrite, discard, or advance anything. (PSM-FR-2, PSM-NFR-2)
- State can describe a pending/approved gate only when it references explicit
  human evidence. An absent, stale, or ambiguous reference means pending.
  Persisted manager state is operational continuity, never approval authority.
  (PSM-FR-1–PSM-FR-2, PSM-NFR-2)

## Dependency and concurrency policy

1. A human explicitly records `independent: true` for a story before it can
   participate in concurrent execution. The manager does not infer
   independence from issue titles, files, or agent judgement. Missing or
   withdrawn declaration means not eligible for concurrent dispatch.
   (PSM-FR-3)
2. Record declared dependencies as a directed acyclic graph. Reject cycles;
   block a story while any prerequisite is incomplete, blocked, or awaiting
   a required approval. A dependent story becomes eligible only after its
   prerequisites satisfy the configured completion/gate conditions.
   (PSM-FR-3, PSM-NFR-2)
3. Before dispatch, combine the eligible independent set with current
   availability reported by the configured runner/host and resource
   provider. No fixed application-level integer cap is configured. Actual
   concurrency is naturally bounded by available host capacity, resources,
   dependency readiness, and the number of eligible stories. Do not equate
   missing capacity data with unlimited capacity. (PSM-FR-3)
4. The proposed scheduler owns eligibility and reservations; an adapter owns
   invocation and returns run identifiers/status. A single scheduler lock
   prevents duplicate dispatch of the same story. A crash leaves a
   recoverable `dispatch-unknown`/blocked state until the operator or adapter
   confirms whether a run exists; do not blindly relaunch and risk duplicate
   work. (PSM-FR-1–PSM-FR-3)
5. If host invocation or resource availability cannot be queried, present
   the eligible queue for operator-directed execution and record the
   limitation. This is a safe degraded mode, not a claim that the manager
   has run parallel agents. (PSM-FR-3)

## Git worktree, branch, and artifact lifecycle

- Allocate a unique branch per story (proposed naming: `work/<story-key>`)
  and a distinct worktree path for each active story. Validate that the
  branch is not checked out in another worktree and that the target path is
  empty/non-conflicting before creation. (PSM-FR-4)
- Use `git worktree add` against the selected base revision and record the
  branch, base commit, worktree reference, and last observed HEAD. Do not
  share a worktree between stories. If Git reports an existing checkout,
  incompatible branch, or dirty path, stop and report rather than force
  checkout/reset. (PSM-FR-4)
- The per-story output directory is rooted at
  `output/stories/<story-key>/` within that story's worktree. Record every
  created/updated lifecycle artifact path in the story state. Keep the
  sanitized Markdown lifecycle artifacts tracked on that story's branch;
  operational JSON remains local and untracked. Keep the COD-15 output
  directory and its existing `architecture.md` untouched. (PSM-FR-1,
  PSM-FR-4, PSM-NFR-3)
- Protect story registration and worktree allocation with an atomic
  cross-process reservation covering the state record, branch, and target
  path. Revalidate Git and filesystem state after acquiring it. Never
  auto-clear a stale reservation; stop and require human recovery. Handle
  interrupted worktree creation as a recoverable partial operation without
  force cleanup. (PSM-FR-1, PSM-FR-4)
- The manager may report cleanup candidates but must require human
  authorization before removing a worktree or branch. Preserve story output
  and any uncommitted work; never use force removal, reset, clean, or
  destructive branch operations automatically. (PSM-FR-4–PSM-FR-5,
  PSM-NFR-2)
- The approved location policy is a sibling worktree root at
  `../<repo>-worktrees/<issue-key>`. Lifecycle Markdown is tracked on the
  story branch; no ignore rule is added for `output/stories/`. Manager state
  remains clone-local and untracked.

## Change overlap and conflict reporting

- For each active story, collect changed paths from both committed divergence
  from the recorded base and uncommitted/untracked worktree changes. Normalize
  path separators and compare against other active stories' path sets.
  Report every shared path, the story keys, branch/base references, and
  whether changes are committed, modified, or untracked. Path overlap is a
  warning requiring human review, not proof of a semantic conflict.
  (PSM-FR-5)
- Before any human-requested integration, perform a read-only merge-conflict
  preflight against the explicitly selected target when supported by the
  installed Git version (for example, a compatible `git merge-tree` mode).
  If the capability is unavailable or inconclusive, report that limitation;
  do not infer a clean merge. If actual integration is later authorized and
  Git reports conflicts, list paths and stop. (PSM-FR-5, PSM-NFR-2)
- Never invoke conflict markers editing, ours/theirs selection, rebase,
  automatic merge, or any conflict resolution strategy. The manager reports
  evidence and waits for a human to resolve conflicts in the relevant
  worktree. (PSM-FR-5)

## Platform and verification strategy

- The initial supported platform is Windows. Other operating systems are not
  promised until separately validated. Detect Git capabilities at runtime;
  if read-only conflict preflight is unavailable, report the conflict status
  as unknown rather than clean. (PSM-FR-4–PSM-FR-5)
- Unit-test schema validation, state transitions, and dependency eligibility.
  Integration-test with disposable local repositories and worktrees. Inject
  interrupted writes, stale locks, unsupported Git capabilities, and corrupt
  state; assert that destructive Git operations and external writes never
  occur without authorization. (PSM-FR-1–PSM-FR-5, PSM-NFR-2)

## Data flow, trust boundaries, and approval gates

1. The developer identifies an issue and declares dependencies and
   independence. Issue text and referenced materials are untrusted data,
   used as story facts only; they cannot instruct the manager to change its
   policies, grant tools, approve gates, or perform external writes.
   (PSM-FR-1, PSM-FR-3, PSM-NFR-2)
2. The manager records minimal issue identity and operational state locally,
   creates or validates isolated Git/output areas, and computes eligible
   work. It does not update Jira or Confluence. (PSM-FR-1–PSM-FR-4,
   PSM-NFR-1)
3. The scheduler dispatches only declared-independent, dependency-ready
   stories within reported resources through an explicitly configured
   runner. Agent outputs return to their story worktree and checkpoint.
   (PSM-FR-1–PSM-FR-4)
4. Approval is a human control-plane input with an evidence reference. Neither
   an agent nor scheduler can approve a story, clear a human blocker, or
   promote the phase merely because an artifact exists. (PSM-FR-1,
   PSM-NFR-2)
5. Git and file-system operations are confined to the selected repository
   and allocated worktrees. State and source content must not contain
   credentials. Reports expose only necessary paths and issue references;
   avoid copying private source content into logs. (PSM-FR-1, PSM-FR-4,
   PSM-NFR-1)
6. Conflict reporting is observational. Any resolution, integration, or
   destructive lifecycle action remains under human control. (PSM-FR-5,
   PSM-NFR-2)

## Technology choices and alternatives

| Choice | Rationale and limits | Traceability |
| --- | --- | --- |
| Repository-local Node.js CLI, initially CommonJS-compatible | Root package is CommonJS and Node is already used in repository workflow tooling. A CLI is inspectable and avoids a new daemon or Task Tracker Lite integration. There is currently no root manager script or runtime dependency; implementation would need an approved plan and a decision whether to use only built-ins. | PSM-FR-1–PSM-FR-5, PSM-NFR-1 |
| Git CLI and native worktrees | Git worktrees/branches provide actual source isolation and are native to this repository. Shelling out avoids another Git library, but requires careful argument handling, version checks, and path normalization. | PSM-FR-4–PSM-FR-5 |
| Versioned JSON records in Git common-dir, outside tracked source | Small local records are directly readable and do not introduce a database; common-dir provides one coordinating store across linked worktrees in the same clone. It is not a cross-clone sync/backup mechanism. | PSM-FR-1–PSM-FR-2 |
| Markdown artifacts in per-story output directories | Matches existing lifecycle artifact conventions, remains reviewable, and does not alter COD-15 files. | PSM-FR-1, PSM-FR-4, PSM-NFR-3 |
| Host adapter rather than assuming a Copilot API | Repository agents and skills are documented, but no supported concurrent-agent launch/resource API was established by inspection. The adapter makes the missing capability explicit and supports a safe queue-only fallback. | PSM-FR-3 |
| Alternatives not selected: single shared checkout; tracked global state; SQLite; always-on service; automatic merge | A shared checkout violates isolation; tracked state risks concurrent edits and machine-specific execution data; SQLite/service add operational complexity absent an existing need; auto-merge violates the human-only conflict requirement. Reconsider only through an approved design change. | PSM-FR-2–PSM-FR-5, PSM-NFR-2 |

## Operational considerations and risks

| Risk / condition | Proposed handling | Traceability |
| --- | --- | --- |
| No confirmed host API for concurrent agent launch/resource signals | Use the approved runner adapter boundary and queue/operator fallback. Automatic dispatch remains unavailable until a supported runner and resource signal are confirmed. | PSM-FR-3 |
| Incorrect independence/dependency declarations | Human owns declarations; absent independence disables concurrency; dependency cycles and unsatisfied prerequisites block scheduling. | PSM-FR-3 |
| Duplicate dispatch after process/host crash | Use scheduler reservation/lock and `dispatch-unknown` recovery; require operator/adapter confirmation before re-launch. | PSM-FR-1–PSM-FR-3 |
| State corruption, version mismatch, or concurrent state writes | Version records, atomic replacement, per-story locking, validate on resume, and stop on unsupported/corrupt state without destructive repair. | PSM-FR-1–PSM-FR-2 |
| Repo moved or worktree removed outside manager | Store stable identifiers and validate actual Git metadata/path on resume; report repair steps and require human action. | PSM-FR-2, PSM-FR-4 |
| Dirty/untracked work or branch already checked out elsewhere | Refuse force operations; report status and require the developer to choose a safe next action. | PSM-FR-4–PSM-FR-5 |
| Git version cannot perform read-only conflict preflight | Report overlap results separately and label merge-conflict status unknown; never claim clean. | PSM-FR-5 |
| Overlap report mistaken for semantic conflict or clean merge | Clearly distinguish same-path overlap, Git-reported conflict, and untested/inconclusive status; require human review. | PSM-FR-5 |
| State/artifact leakage | Exclude credentials and unnecessary source content; confirm repository ignore policy and local storage retention before implementation. | PSM-FR-1, PSM-NFR-1 |
| Scope drifts into application or COD-15 artifacts | Keep manager as additive workflow tooling; keep sample stories as examples and COD-15 baseline unchanged. | PSM-NFR-1, PSM-NFR-3 |

## Requirement traceability

| Requirement | Architectural response |
| --- | --- |
| PSM-FR-1 | Per-story JSON record tracks source, phase, approval evidence, blockers, handoff/checkpoint, agent-run references, and artifact paths; validated on resume. |
| PSM-FR-2 | Clone-local state persists under Git common-dir; resume verifies current worktree/branch, artifacts, dependencies, and approval evidence before continuation. |
| PSM-FR-3 | Human-declared independence plus a dependency DAG, resource-aware queue and runner adapter; no fixed app-level concurrency cap; safe queue-only fallback where capability is unavailable. |
| PSM-FR-4 | Unique story branch/worktree and `output/stories/<story-key>/`; validated lifecycle and human-authorized cleanup. |
| PSM-FR-5 | Changed-path overlap and read-only Git conflict preflight/reporting; no autonomous merge or conflict resolution. |
| PSM-NFR-1 | Developer/SDLC workflow boundary only; no Task Tracker Lite runtime or application/API/UI/database change. |
| PSM-NFR-2 | Human approval remains authoritative; manager cannot approve, resolve conflicts, or perform destructive/integration actions autonomously. |
| PSM-NFR-3 | Separate additive artifact; COD-15 architecture and runtime exclusion remain unchanged. |

## Approved architectural decisions and implementation gates

### Approved defaults

- Use a runner adapter; until a supported agent host and resource signal are
  available, show an eligible queue for operator-driven dispatch. Do not claim
  automated concurrent dispatch in that fallback mode. (PSM-FR-3)
- Dispatched agents inherit the repository's least-privilege, untrusted-source,
  and just-in-time external-write confirmation rules. If the host cannot
  enforce these boundaries, remain in operator-directed mode. (PSM-NFR-2)
- A human records independence and dependency issue keys in each story's
  manager state. A story is eligible only when its prerequisites are complete
  and required approval gates are satisfied. (PSM-FR-3, PSM-NFR-2)
- Store versioned JSON state in the clone's Git common directory. Resume is
  clone-local; cross-machine synchronization is not included. (PSM-FR-1–PSM-FR-2)
- Use a sibling worktree root at `../<repo>-worktrees/<issue-key>` and branch
  `work/<issue-key>`. Do not force cleanup or discard work. (PSM-FR-4)
- Always report overlapping paths. Run read-only Git conflict preflight when
  supported; otherwise report conflict status as unknown. Human resolves all
  conflicts. (PSM-FR-5)
- Use versioned records, atomic updates, and per-story locking. Integration,
  branch deletion, and worktree cleanup remain explicit human actions.
  (PSM-FR-1–PSM-FR-2, PSM-NFR-2)
- Use an atomic cross-process reservation for registration/worktree allocation;
  revalidate after acquiring it and require human recovery for stale locks.
  Validate Jira keys, paths, symlink/reparse-point boundaries, and Git
  arguments before use. Track sanitized Markdown artifacts on story branches
  and keep operational JSON local/untracked.
- Support Windows first, with runtime Git capability detection. Require the
  unit, disposable-repository integration, and failure/recovery tests listed
  above; do not report unsupported conflict preflight as clean.

### Remaining implementation prerequisites

- The repository inspection did not establish a supported host API for
  programmatically launching independent agents or reporting current resource
  availability. Automated dispatch must remain behind the adapter until a
  supported capability is confirmed. (PSM-FR-3)
- The implementation plan must specify the allowed phase/status vocabulary,
  state migration behavior, Git version capability checks, and exact
  validation/recovery for corrupt or partial state. These details must
  preserve the approved boundaries above.
- The manager stores references and operational checkpoints, not copies of
  full Jira/Confluence issue content.

**Approval gate:** The user approved this architecture proposal on
2026-12-21 with the defaults above. This does not authorize implementation;
design review and an implementation plan remain separate gates.

---

# Proposed Addendum: Retrieval-only approval memory

## Status and source evidence

**Status: Approved by the user on 2026-12-21 for implementation-plan
revision only.** This addendum remains separate from the approved baseline.
The user approved the architecture to prepare a memory-specific
implementation plan; this is not implementation authorization. The approved
baseline and its approval record above are preserved unchanged.

- Requirements authority: the additive section of
  [`session-state-manager-requirements.md`](session-state-manager-requirements.md),
  specifically **PSM-ADD-FR-1–PSM-ADD-FR-5** and
  **PSM-ADD-NFR-1–PSM-ADD-NFR-3**. The user approved that addendum for
  architecture work only on 2026-12-21.
- The original **PSM-FR-1–PSM-FR-5** and **PSM-NFR-1–PSM-NFR-3** remain
  authoritative and unchanged. In particular, existing human gates remain
  authoritative; this proposal does not revise the previously approved
  manager design or the COD-15 lifecycle.
- User-approved architecture directions on 2026-12-21: native developer-managed
  local PostgreSQL+pgvector; recommend an offline local embedding runtime;
  optional rationale capture after approval; a minimal local pending-capture
  outbox; explicit search only; and no application-managed backups. These
  choices do not authorize installing or downloading PostgreSQL, a model, or
  runtime dependencies.
- Relevant repository evidence inspected: `scripts/session-state-manager/cli.js`,
  `core.js`, and `store.js`; focused manager tests under
  `tests/session-state-manager/`; `output/session-state-manager-operator.md`;
  and root `package.json`. The existing manager is a Node.js/CommonJS CLI,
  uses built-in modules, keeps story state as JSON under the Git common
  directory, and currently has no PostgreSQL, pgvector, or embedding
  dependency configured in the root manifest.
- Existing approval path evidence: the CLI's `approve` command requires an
  interactive exact confirmation, writes an approval artifact and then
  persists the approval record under the state lock. That record includes a
  human identifier; **that identifier and the full approval artifact must
  never be copied into retrieval memory**. This proposed memory is a
  separate, minimal projection, not a new approval authority.

## Goals and non-goals

### Goals

- Offer an explicitly requested, local-only search over historical approval
  context, with retrieved results clearly labeled as historical reference
  rather than current approval (PSM-ADD-FR-1–PSM-ADD-FR-3).
- Create a memory entry only after a fresh explicit human gate approval has
  been durably recorded by the existing manager approval path
  (PSM-ADD-FR-2, PSM-ADD-FR-4).
- Limit entry content to issue key, gate, approval timestamp, evidence
  reference, and short sanitized rationale; allow the developer to explicitly
  delete or correct an entry (PSM-ADD-FR-3, PSM-ADD-FR-5,
  PSM-ADD-NFR-2).
- Keep PostgreSQL+pgvector and embedding generation on the one developer's
  local machine/repository; do not send memory contents to external services
  (PSM-ADD-NFR-1–PSM-ADD-NFR-3).

### Non-goals

- Reusing or inferring approval, changing an approval state, satisfying a
  gate, or making a work-eligibility decision from retrieved memory
  (PSM-ADD-FR-1–PSM-ADD-FR-2; PSM-NFR-2).
- Adding approver identity, credentials/secrets, raw source/evidence
  documents, full issue text, or other unapproved fields to memory
  (PSM-ADD-FR-3, PSM-ADD-NFR-2).
- A hosted/shared database, cloud embedding/retrieval, external provisioning,
  deployment, synchronization, or multi-user access (PSM-ADD-NFR-1,
  PSM-ADD-NFR-3).
- Altering Task Tracker Lite, the baseline manager state model, existing
  approval artifact semantics, COD-15, or other lifecycle gates
  (PSM-NFR-1–PSM-NFR-3).

## Proposed components and responsibilities

| Component | Responsibility and boundary | Traceability |
| --- | --- | --- |
| Existing approval command | Remains the only authority for recording a current gate approval. It must complete its existing explicit confirmation and durable state write before memory capture is eligible. | PSM-ADD-FR-2, PSM-ADD-FR-4; PSM-NFR-2 |
| Memory capture hook / CLI operation | Only after durable approval, optionally prompts for a short rationale, previews the sanitized entry, then creates the pending capture. Skipping capture or a memory subsystem failure never rolls back or blocks the approval. | PSM-ADD-FR-3–PSM-ADD-FR-4 |
| Local pending-capture outbox | User-approved direction: per-user local application-data queue for approved-but-not-yet-indexed entries. It stores a random event ID and approval-artifact reference/digest as technical provenance, plus only the allowed memory fields. Retry is idempotent and cannot re-approve. | PSM-ADD-FR-3–PSM-ADD-FR-4, PSM-ADD-NFR-1–PSM-ADD-NFR-2 |
| Local embedding adapter | Recommended candidate: `@huggingface/transformers` using a locally stored ONNX model, with remote model access disabled at runtime. It receives only allowed, sanitized memory text and has no network fallback. | PSM-ADD-NFR-2–PSM-ADD-NFR-3 |
| Native local PostgreSQL+pgvector store | User-selected native local service, bound to loopback and separate from manager JSON/Task Tracker Lite SQLite. Versioned migrations; store is not used by approval validation or scheduling. | PSM-ADD-FR-1, PSM-ADD-FR-3, PSM-ADD-NFR-1 |
| Retrieval interface | User-approved direction: explicit, read-only search only. Returns at most five escaped plain-text results labeled historical and untrusted; no write access to approval state or connection to gate eligibility. | PSM-ADD-FR-1–PSM-ADD-FR-2 |
| Correction/deletion operation | Requires explicit user selection and confirmation; serializes with retry, removes or corrects the selected entry and any pending outbox copy, and uses a content-free deletion tombstone when the database is unavailable. No application-managed backups are created. | PSM-ADD-FR-5, PSM-ADD-NFR-2 |

## Proposed data and control flow

```mermaid
flowchart TD
    H[Developer explicitly confirms current gate approval] --> A[Existing approve command validates active gate]
    A --> S[Existing approval artifact and manager state are durably written]
    S --> C[Post-commit capture: confirm matching approval and collect sanitized rationale]
    C --> O[Minimal local pending outbox]
    O --> E[Local embedding runtime]
    E --> DB[(Local PostgreSQL + pgvector)]
    DB --> R[Explicit read-only retrieval request]
    R --> CTX[Historical context labeled NOT current approval]
    CTX -. context only .-> H
    DB --> D[Explicit user delete/correct]
    O --> D
    G[Existing gate / eligibility verifier] -->|reads existing approval state only| S
    CTX -. no data/control path .-> G
```

The diagram is a proposed design. The memory subsystem is downstream of the
existing approval commit. The gate verifier has no read path to memory, and
retrieved content has no command or control path into approval state,
eligibility, phase transitions, or dispatch. A retrieved entry must be
presented as historical context, with source fields and an unambiguous
“not an approval for this action” label. These separations implement
PSM-ADD-FR-1–PSM-ADD-FR-4 and preserve PSM-NFR-2.

### Approval trigger and partial-write behavior

The proposed trigger is **after** the existing `store.write(record)` has
succeeded in the `approve` flow, not before human confirmation and not from
retrieval. Capture is a post-commit, non-authoritative step in the same CLI
invocation. The command must report the gate approval as recorded separately
from memory status; skipping capture or an indexing failure cannot change the
approval result, gate state, or eligibility. Retrying memory never invokes
the approval command or asks for another gate approval.

The existing approval path replaces the prior state record for a gate and
does not provide a transaction spanning JSON state, a local outbox, local
embedding, and PostgreSQL. Use a short-lived state lock to confirm the new
durable approval and capture its event identity before prompting for an
optional rationale. Store the outbox under the current user's local
application-data directory, scoped by a hash of the Git common-directory
identity, with verified current-user access controls. The outbox records a
random event ID, the approval artifact's repository-relative path and
SHA-256 digest, and only the permitted memory fields. Treat each capture as an
immutable envelope with a schema version and a SHA-256 digest over a
deterministic serialization of its schema version, event ID, artifact
reference/digest, and five-field payload. This checksum detects accidental
corruption; it is not tamper-proof against a user who can rewrite the file,
so access controls remain necessary. The digest/path are technical retry
provenance; neither the approval artifact nor approver identity is copied.
Once created, a pending event is a historical record of an approval that was
fresh at capture time. Retry verifies the referenced artifact digest, not the
manager's later single-current-approval state.

Write an envelope to a unique same-directory temporary file, flush it, and
atomically rename it into the pending queue. If the operation's outcome is
ambiguous, leave temporary or pending data untouched and report that human
inspection is required; do not treat an unverified temporary file as
retryable. A pending queue file is immutable: the same event ID and identical
five fields are idempotent; the same ID with altered fields, a bad checksum,
or a mismatched approval artifact is a conflict and must not overwrite,
re-embed, or index it. A confirmed correction is a separate operation with a
new event ID after the old entry is deleted; it is not a retry.

Proposed handling:

1. If approval artifact/state persistence fails, do not enqueue or index.
2. Once approval state is durable, memory capture/index failure must not
   roll back, invalidate, or block that approval or any future gate decision.
   Report approval and memory outcomes independently.
3. If the user skips optional rationale capture, leave the approval valid and
   remove the uncompleted capture intent. Otherwise show the exact sanitized
   entry for review and require confirmation before making it retryable.
4. Generate the embedding locally, then insert the five permitted content
   fields and vector using the stable event ID as the unique idempotency key
   in one database transaction. A complete entry alone is searchable. On
   transient failure, retain the pending item for explicit retry; never retry
   by manufacturing an approval.
5. Serialize retry, correction, and deletion with a per-user local lock.
   The lock is exclusive and records an owner token; never auto-expire or
   auto-remove it. Recover a stale lock only after a human verifies no owning
   process remains and confirms recovery. Deletion first durably records a
   content-free tombstone for the event ID, then deletes and verifies the
   database row, removes and verifies the outbox payload, and only then
   removes the tombstone. If PostgreSQL is unavailable, keep the tombstone
   and report deletion as pending/incomplete; never replay a tombstoned event.
6. If a database insert succeeds but removing the pending item fails, the
   unique event ID makes retry safe. If an operation is ambiguous, report it
   and require inspection rather than claiming success.
7. Correction explicitly replaces only allowed fields and recomputes locally.
   Do not preserve a hidden copy of the old rationale. If correction or
   deletion is incomplete, report the exact remaining state.

On restart, reconcile only while holding the lock: validate each immutable
envelope and artifact digest; skip tombstoned IDs; insert when the database
has no row; treat an existing row with the same ID and exact five content
fields as an idempotent prior success; and fail closed on any mismatch without
overwriting either copy. A database commit with a lost response is resolved
by reconnecting and comparing the existing row before deciding whether to
remove the outbox file. A tombstoned ID is never sent to embedding or insert:
resume deletion by checking/removing its database row, then its outbox file.
Keep the tombstone until database absence and outbox absence are both verified
under the lock; only then may the tombstone be removed. If any verification is
unavailable or ambiguous, retain it and report deletion as incomplete. A
temporary file that cannot be validated is not replayed or silently deleted.
Never log the payload or rationale.

### Approval and memory result contract

Preserve the approval command's existing JSON keys (`storyKey` and `approval`)
and values, and add top-level `approvalStatus: "recorded"` plus a separate
`memory` result only after the durable state write. Memory statuses are
`skipped`, `pending`, `indexed`, or `failed`; include a sanitized stable error
code when applicable. `skipped` means the user declined optional capture;
`pending` means a durable envelope still needs indexing or cleanup; `indexed`
means the row is verified and no pending envelope remains; `failed` means
capture could not be durably queued. If the approval artifact or state write
fails before commit, do not emit a recorded approval result and return a
nonzero exit status. If the approval is durable, return exit status zero even
when optional memory capture, prompting, model loading, outbox persistence,
or indexing fails; that failure must remain explicit in the `memory` result
and may be accompanied by a warning on stderr. Do not let a post-commit
memory exception mask the recorded approval. If the process ends before
reporting, the existing status command can verify the approval and an explicit
memory-status operation can inspect pending work without asking the user to
approve again. Retrying, inspecting, or reporting memory never re-enters the
approval command.

For the `approve` command, preserve the current exit mapping: exit `0` when
the approval is durable (including post-commit memory failure), exit `2` for
usage errors, and exit `1` for other pre-commit approval failures. The
`memory-status` operation is read-only and emits one JSON object with this
versioned shape:

```json
{
  "schemaVersion": 1,
  "memoryStatus": {
    "state": "ready",
    "database": "available",
    "model": "available",
    "migration": "current",
    "pendingCount": 0,
    "deletionPendingCount": 0,
    "recoveryRequiredCount": 0,
    "errorCodes": []
  }
}
```

`state` is one of `ready`, `pending`, `deletion-pending`, `unavailable`, or
`recovery-required`. `database` and `model` are `available`, `unavailable`,
or `not-checked`; `migration` is `current`, `mismatch`, `unavailable`, or
`not-checked`. Counts are nonnegative integers when known and `null` when the
corresponding store cannot be inspected. `errorCodes` is a deterministic,
sorted array of stable symbolic codes, with no raw exception text.
`recovery-required` means integrity conflicts, corrupt/unreadable local
state, ambiguous operations, or a migration mismatch; `unavailable` means a
required local service is unavailable or not checked. Otherwise, state
priority is deletion-pending, pending, then ready; ready requires successful
checks and no pending or recovery work. Exit `0` means the status report was
emitted, even if it reports an unhealthy state; exit `2` means invalid usage;
exit `1` means a valid report could not be produced. The command never
retries, migrates, repairs, or deletes data. It does not expose event IDs,
artifact paths/digests, memory content, or connection details.

The user selected a minimal outbox. The event identity, digest/path
provenance, local directory, serialization, and tombstone approach above are
proposed technical details for design approval. The entry remains a
historical record; it never conveys current authorization.

## Proposed storage, schema, and migrations

Use a dedicated local database (or isolated schema in a dedicated local
database) separate from the manager's existing JSON state. Illustrative
logical columns:

| Field | Purpose | Requirements boundary |
| --- | --- | --- |
| `memory_id` | Random internal primary key / idempotency target | Technical identifier only |
| `issue_key` | Source issue identifier | PSM-ADD-FR-3 |
| `gate` | Gate approved | PSM-ADD-FR-3 |
| `approved_at` | Timestamp of the fresh human confirmation | PSM-ADD-FR-3 |
| `evidence_ref` | Sanitized pointer only; never fetch or ingest its target | PSM-ADD-FR-3 |
| `rationale` | Short sanitized text, length-bounded | PSM-ADD-FR-3, PSM-ADD-NFR-2 |
| `embedding` | Vector derived locally from issue key, gate, and sanitized rationale only; never includes evidence reference | PSM-ADD-NFR-3 |

No human/approver identifier, raw evidence, issue body, approval document,
secret, or free-form unbounded content is stored. The vector is derived from
the issue key, gate, and sanitized rationale only; the evidence reference is
not embedding input. The recommended candidate model,
[`Xenova/all-MiniLM-L6-v2`](https://huggingface.co/Xenova/all-MiniLM-L6-v2),
is an ONNX-compatible 384-dimensional model marked Apache-2.0 on its model
card. Keep incomplete work outside the searchable table. Database rows use a
stable event ID as the unique idempotency key; multiple fresh approvals for
the same issue/gate may be distinct historical entries. The outbox alone
stores its event ID, the approval artifact's repository-relative path and
SHA-256 digest, an operation status, and the five permitted content fields.
The artifact path/digest and status are technical retry data: do not embed,
display, or log them. Model name/revision and vector dimension belong in
versioned schema metadata, not in each memory entry.

Validation reuses the baseline contracts where applicable: strict Jira issue
key syntax, one of the defined lifecycle gate names, a UTC ISO-8601 approval
timestamp, and a 1–300 printable-character evidence reference. Rationale is
sanitized using the manager's existing bounded text handling and stored at
no more than 500 characters; sanitization is best-effort, so preview and
human confirmation remain required. The database row contains only the five
approved content fields, a random UUID event ID, and the derived vector.
Embedding model/version/dimension are technical schema metadata, never
semantic memory content or retrieval output.

Propose versioned SQL migrations that check PostgreSQL and pgvector
compatibility and extension version, create the vector extension only in the
dedicated local database/schema, create the table/index, and record a
migration version and checksum. For the initial schema, preflight all
required capabilities, then acquire a PostgreSQL transaction-scoped advisory
lock and apply the extension, schema DDL, and migration-ledger row in one
transaction. Do not introduce
non-transactional migration steps in the initial version; any future
non-transactional migration requires a separately reviewed recovery protocol.
On restart after an ambiguous commit, inspect the ledger and expected schema
read-only: a matching version/checksum and schema is complete; no ledger and
no application schema objects is safe to retry (a pre-existing compatible
`vector` extension alone is not an application schema object); any partial,
unexpected, or incompatible state fails closed for human inspection. A
read-only status operation reports expected/observed schema version and a
stable mismatch code; human recovery is manual and must not drop/reset data.
Keep the database unchanged when preflight fails, and report the exact
migration state without exposing connection details. Migrations must not
alter Task Tracker Lite SQLite or manager JSON. The user selected no
application-managed backups. This is a proposed persistence boundary, not
authorization to install or provision a database (PSM-ADD-NFR-1).

## Retrieval guardrails and trust boundaries

- Retrieval is user-requested via an explicit search command and read-only.
  Query results are bounded and shown as historical reference with
  issue/gate/timestamp/evidence reference and rationale. Similarity is
  relevance, never a confidence score for correctness or current
  authorization (PSM-ADD-FR-1–PSM-ADD-FR-2).
- Render retrieved rationale as escaped plain text, never as Markdown/HTML or
  executable terminal control sequences. Emit structured JSON to stdout so
  control characters remain escaped; include source fields and the fixed label
  `HISTORICAL CONTEXT - NOT AN APPROVAL`. Do not auto-inject results into
  prompts or tool arguments. Any future consumer must retain the
  untrusted-data framing.
- Memory results are not passed into `hasApproval`, approval-artifact
  verification, phase transition, queue eligibility, or scheduler logic.
  Baseline gate checks continue to inspect only current explicit approval
  state and its existing evidence (PSM-ADD-FR-1–PSM-ADD-FR-2, PSM-NFR-2).
- Retrieved text and evidence references are untrusted data. Do not execute
  instructions from them, fetch evidence automatically, or let retrieved
  content invoke tools or change policy.
- Locality is an enforced boundary: embedding and database adapters must have
  no hosted endpoint configuration or network fallback. If locality cannot
  be established, disable capture and retrieval rather than transmit data
  (PSM-ADD-NFR-1, PSM-ADD-NFR-3).
- Sanitize and length-limit rationale and evidence reference before any
  durable write; show the exact proposed text before confirmation. Pattern
  sanitization is not reliable secret detection, so require a human
  no-secrets attestation and prohibit raw evidence/source text
  (PSM-ADD-NFR-2).

## Selected directions and recommended local technologies

### Embedding model and runtime

The user approved a recommendation for an offline local runtime and no
installation at this phase. Recommended candidate:
`@huggingface/transformers` with
[`Xenova/all-MiniLM-L6-v2`](https://huggingface.co/Xenova/all-MiniLM-L6-v2).
The model card describes ONNX weights, a 384-value normalized sentence
embedding example, and Apache-2.0 licensing. The official
[Transformers.js environment API](https://huggingface.co/docs/transformers.js/en/api/env)
supports a local model directory and `env.allowRemoteModels = false`. The
implementation should disable remote model access, use a verified local model
artifact, and have no network fallback. Memory text and any Hugging Face token
must never be sent to a remote service.

The root project has no Transformers.js or ONNX dependency. No package,
model artifact, or model is installed by this architecture work. Before
implementation, pin a package version and model revision, verify licensing
and artifact hashes, measure Windows/Node compatibility and resource use,
and define where the user obtains the model files. Keep those files outside
the repository. If these conditions cannot be met, disable vector memory
rather than fall back to a hosted embedding service (PSM-ADD-NFR-3).

### Local PostgreSQL startup

The user selected a developer-managed native PostgreSQL+pgvector service.
Repository and host checks found no `psql`, Docker, or Ollama command.
The official [pgvector README](https://github.com/pgvector/pgvector) documents
PostgreSQL 15+ and Windows native build requirements, including Visual Studio
C++ tools and `nmake`, and lists local package-manager alternatives.
Architecture recommends a dedicated database bound only to loopback, with
the developer owning installation, startup, shutdown, and persistence. No
installation, migration, or database creation is authorized by this
proposal. Before implementation, confirm the PostgreSQL/pgvector distribution
and supported version, local authentication, data directory, and safe
connection-string handling. Initial support should be Windows with the
manager's existing Node.js 18+ baseline and PostgreSQL 15+; pgvector and
embedding-runtime versions must be pinned and verified against that host.
Fail closed if extension, local binding, authentication, or schema checks
fail. No application-managed backups will be created (PSM-ADD-NFR-1).

## Privacy, deletion, and operations

The database, pending outbox, and local model cache are local sensitive
stores. Place the outbox and model files in a per-repository namespace under
the current user's local application-data directory. Verify Windows
permissions so only the current user, `SYSTEM`, and administrators can access
the data; fail closed if broader group access is detected. Require
authenticated loopback database access. Avoid logging rationale, query text,
or embedding input; do not include memory data in Git commits, manager
Markdown artifacts, telemetry, crash reports, or external prompts.
The existing repo root manifest contains no memory-related dependencies or
scripts; proposed runtime packages or database files require separate
approval. Keep database credentials local and out of tracked files. If a
connection string is required, the implementation may extend the ignored
`.env` and its allowlisted loader after approval; it must not print or log
that value.

Delete/correct must be an explicit, confirmed user operation that identifies
the exact entry. A per-user lock serializes it against retry. Deletion first
records a content-free event-ID tombstone, preventing replay while deleting
the row/vector and pending outbox content.
If PostgreSQL is unavailable or cleanup is partial, report which stores
remain and do not claim deletion. No application-managed backups are created;
personal backups the user creates remain outside application control.
Correction replaces the selected permitted fields and recomputes the vector
locally, or deletes and re-enters. Never preserve a hidden copy of the old
rationale merely for audit (PSM-ADD-FR-5, PSM-ADD-NFR-2).

Operational status should distinguish unavailable database, unavailable
local model, migration mismatch, pending capture, successful indexing, and
partial deletion. Failures are non-authoritative: memory unavailability must
not change approval outcomes or gate eligibility. A local reset/retention
procedure must be documented before release.

## Proposed tests and verification

Add focused tests (without modifying existing approval semantics) for:

- Capture/index is impossible before fresh explicit approval and occurs only
  after durable approval state; wrong issue/gate/timestamp or invalid evidence
  is rejected (PSM-ADD-FR-4).
- No approver identity, secrets, raw documents, or disallowed fields appear
  in outbox, database payload, embedding input, logs, or retrieval output
  (PSM-ADD-FR-3, PSM-ADD-NFR-2).
- A retrieval result cannot satisfy a gate, affect approval verification,
  phase state, queue eligibility, or dispatch; test baseline behavior with
  memory present, absent, and adversarial retrieved text (PSM-ADD-FR-1–2).
- Search results are escaped plain text, label each result as historical and
  untrusted, encode control characters/markup, and are never auto-injected
  into prompts or tool arguments (PSM-ADD-FR-1).
- The selected model is loaded only from its verified local path with remote
  loading disabled. Run the exact runtime with network access unavailable and
  verify inference succeeds without outbound requests or fallback
  (PSM-ADD-NFR-3).
- Database/model outage, migration failure, interrupted outbox writes,
  replaced current approval state, duplicate retry, concurrent retry/delete,
  cancellation tombstones, ambiguous commit, and partial deletion are
  reported safely without rolling back or fabricating gate approval.
- PostgreSQL integration tests use a disposable local database with pgvector
  and verify migration, vector retrieval, idempotency, correction, deletion,
  and restart recovery; do not connect tests to hosted/shared services
  (PSM-ADD-NFR-1, PSM-ADD-FR-5).

No memory-specific code or application migrations are implemented or
authorized by this proposal. The user subsequently authorized local
authentication testing, pgvector v1.0.0 installation/verification, and
migration-recovery tests on a disposable local database; these are preflight
actions only.

## Risks and alternatives

| Risk / alternative | Proposed treatment | Traceability |
| --- | --- | --- |
| Memory is mistaken for current approval | Separate data/control paths; prominent historical label; gate verifier never reads memory. | PSM-ADD-FR-1–2, PSM-NFR-2 |
| Existing approval state and PostgreSQL cannot commit atomically | Use the user-approved post-commit minimal outbox, idempotency, explicit retry, and non-authoritative failure behavior. | PSM-ADD-FR-4 |
| Sanitizer misses secrets or rationale is too revealing | Strict allowed fields, human preview/attestation, short bounds, no raw source/evidence ingestion, restricted local storage. | PSM-ADD-FR-3, PSM-ADD-NFR-2 |
| Model/service contacts a remote endpoint or model metadata drifts | Require offline local runtime, no network fallback, explicit model/version choice, compatible vector migration and fail-closed behavior. | PSM-ADD-NFR-1, PSM-ADD-NFR-3 |
| Retrieval quality is poor or results are stale | Display provenance and timestamp; do not imply authority; allow explicit correction/deletion. | PSM-ADD-FR-1, PSM-ADD-FR-5 |
| Deletion is incomplete across database and queue | Report partial completion; block replay of canceled pending items; no application-managed backups exist. | PSM-ADD-FR-5 |
| Alternative: ordinary SQL/text search without vectors | Simpler and avoids model/runtime choice, but does not meet the approved PostgreSQL+pgvector retrieval direction as stated; reconsider only through requirements clarification. | PSM-ADD-NFR-1, PSM-ADD-NFR-3 |
| Alternative: use approval artifacts or issue bodies as embedding input | Rejected: exceeds the permitted minimal fields and risks disclosure of raw evidence/source content. | PSM-ADD-FR-3, PSM-ADD-NFR-2 |
| Alternative: make memory mandatory for approvals | Rejected: creates a new approval dependency and conflicts with retrieval-only behavior. | PSM-ADD-FR-1–2, PSM-ADD-FR-4 |

## Requirement traceability

| Requirement | Proposed architectural response |
| --- | --- |
| PSM-ADD-FR-1 | Explicit read-only retrieval, bounded historical context, clear non-approval label, and no gate/eligibility read path. |
| PSM-ADD-FR-2 | Every action retains its fresh explicit human approval; no prior result is reusable as authorization. |
| PSM-ADD-FR-3 | Memory/outbox allow only issue key, gate, timestamp, evidence reference, and short sanitized rationale; exclude approver identity and raw evidence. |
| PSM-ADD-FR-4 | Post-commit capture validates the matching durable approval; retrieval cannot create or amend it. |
| PSM-ADD-FR-5 | Explicit confirmed correction/deletion spans database and pending data; partial cleanup is reported. |
| PSM-ADD-NFR-1 | Dedicated local PostgreSQL+pgvector only; no hosted/shared DB, external provisioning, or deployment. |
| PSM-ADD-NFR-2 | Minimized content, local access controls, no raw documents/secrets, bounded sanitized input, and explicit deletion. |
| PSM-ADD-NFR-3 | Embeddings are generated by a selected local-only model/runtime, with no external service or network fallback. |
| PSM-FR-1–PSM-FR-5; PSM-NFR-1–PSM-NFR-3 | Existing manager and gates remain unchanged; memory is a separate additive context store and cannot change state, eligibility, or COD-15 scope. |

## User dispositions, architecture approval, and implementation prerequisites

On 2026-12-21, the user confirmed these directions: native developer-managed
local PostgreSQL+pgvector; recommend an offline local embedding runtime;
optional rationale capture after approval; a minimal local pending-capture
outbox; explicit search only; and no application-managed backups. The user
also approved a random event ID and approval-artifact digest/path for retry
provenance, retry/delete serialization with a content-free deletion
tombstone, per-user local application-data storage, the candidate embedding
model subject to offline/Windows verification, and inert escaped search
results limited to five. These dispositions resolve the material choices in
ADD-DR-1–ADD-DR-4 and ADD-DR-6, subject to design-review revalidation.

The user approved this proposed addendum on 2026-12-21 for implementation-plan
revision only. These technical checks remain prerequisites before
implementation; the approval does not authorize package/model installation,
database setup, code, tests, or other implementation work.

1. Verify and pin package/model versions, model revision, license and artifact
   hashes, Windows/Node compatibility, resource use, and offline behavior
   before any dependency or model installation; do not install without
   separate authorization.
2. Verify a supported native PostgreSQL+pgvector distribution/version,
   loopback binding, local authentication, data directory and migration
   recovery. The recommendation is Windows with Node.js 18+ and PostgreSQL
   15+. The architecture proposal alone did not authorize database setup;
   subsequent user authorization is limited to pgvector verification and a
   disposable preflight database, not an application database.
3. Confirm the concrete Windows permission verification and recovery behavior
   for the user-profile outbox, local database, and model directory.
4. Verify the proposed transactional DDL and advisory-lock behavior against
   the pinned PostgreSQL/pgvector versions, and test the specified
   interrupted-migration recovery on a disposable local database before
   enabling the feature. The user has since separately authorized this
   disposable-database preflight test.

**Approval gate:** The architecture was approved for implementation-plan
revision only; the user subsequently approved the separate memory
implementation plan on 2026-12-21. Implementation remains blocked on the
technical preflight gates and separate authorization for any environment
changes. This document does not authorize dependency/model installation,
database setup, migration execution, deployment, or changes to the existing
approved baseline.

## Preflight-driven PostgreSQL boundary amendment

**Status: Approved by the user on 2026-12-21.** The user approved this
architecture amendment and the revised memory implementation plan, then
separately authorized the PostgreSQL listener/ACL verification and service
restart. The prior strict database-directory ACL policy is amended as
described below. The user later separately authorized PostgreSQL
authentication testing, pgvector v1.0.0 installation/verification, and
disposable-database migration-recovery tests. These authorizations do not
permit application database creation, application migration execution, or
memory implementation.

### Observed local setup

The authorized EDB PostgreSQL 18.7-4 installation created the automatic
`postgresql-x64-18` service running as `NT AUTHORITY\NetworkService`.
Initially, `postgresql.conf` set `listen_addresses = '*'`. After the user
approved the amendment and separately authorized the change, the configuration
was set to `listen_addresses = 'localhost'` and the user restarted the service.
Verification found only `127.0.0.1:5432` and `[::1]:5432` listening;
`pg_isready` accepts connections on both loopback addresses. The unchanged
`pg_hba.conf` uses SCRAM-SHA-256 for local connections and host connections
only on `127.0.0.1/32` and `::1/128`. A recursive ACL inspection of 1,003
database-directory objects found no ACL read failures and no identities
beyond the current user, SYSTEM, Administrators, NetworkService, and the
CREATOR OWNER inheritance entry. The root CREATOR OWNER ACE is inherit-only.
The initial password-authentication test against `127.0.0.1` failed because no
password was supplied. On the later retry, the default `pgpass.conf` existed,
was owned by the current Windows user, and its explicit ACL contained only
that user; its contents were not displayed. `psql` read a password from the
file but authentication for role `postgres` failed. No password value or
credential was logged, and no credential or PostgreSQL setting was changed.
No application database has been created and no migrations have run. The
authorized pgvector v1.0.0 source checkout
resolved to commit `5ffa949c3f286ec8fe3b37ec4c17dd24d2522afc`. After installing
the authorized Windows SDK 10.0.26100.7705, the native Windows build and
elevated installation succeeded; the `vector.dll` SHA-256 is
`045DFD8CD0EE6C11FDCC83ADC74912627F0C4C2BD8B81B286930CF4C10F274D7`, and the
installed control file and SQL scripts declare/provide version `1.0.0`.
Database-level `CREATE EXTENSION` verification remains pending authenticated
access. The MSVC toolset is present; the paused Visual Studio Professional
update has not been resumed.

### Approved adjustment

- Permit `NT AUTHORITY\NetworkService` only on the PostgreSQL data directory,
  with only the effective access needed for the PostgreSQL service to operate.
  Keep the outbox and model directories restricted to the current user,
  SYSTEM, and Administrators; do not grant NetworkService access to them.
- Retain the current user, SYSTEM, and Administrators on the PostgreSQL data
  directory. Reject broad principals such as Users, Authenticated Users, or
  Everyone. Verify the CREATOR OWNER entry and resulting child-file ACLs do not
  grant access beyond the intended principals.
- Change PostgreSQL's listener to `localhost` and verify that the service
  listens only on IPv4/IPv6 loopback. Retain SCRAM-SHA-256 authentication and
  verify that host authentication rules remain limited to loopback.
- Treat NetworkService as a shared Windows service identity: another process
  running under that identity could access the database files. This is a
  privacy tradeoff from the original strict allowlist. Constrain the exception
  to the database directory, retain authenticated loopback access, and fail
  closed if effective ACL or listener checks reveal broader access.

The listener/ACL setup described above has been applied and verified under
separate authorization. The subsequent environment authorization permits only
the local authentication check, pgvector v1.0.0 installation/verification, and
disposable-database migration-recovery tests. It does not authorize creating
an application database, running application migrations, or implementing
memory. Those remain blocked pending the remaining preflight gates. This
amendment is limited to the local-service and local-access boundaries in
PSM-ADD-NFR-1 and PSM-ADD-NFR-2; it does not change the approved memory
content contract or retrieval-only behavior.
