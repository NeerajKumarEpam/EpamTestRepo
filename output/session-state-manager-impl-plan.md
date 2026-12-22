# Implementation Plan: Parallel-story Session/State Manager

## Status, approvals, and scope

**Plan status: Approved by the user on 2026-12-21; implementation is authorized
within this scope.** SSM-IP-0 is complete. Task statuses below are updated only
after implementation and evidence; automatic dispatch remains blocked.

- Requirements: user-approved 2026-12-21 in
  [`session-state-manager-requirements.md`](session-state-manager-requirements.md).
- Architecture: user-approved 2026-12-21 in
  [`session-state-manager-architecture.md`](session-state-manager-architecture.md).
- Design review: `PSM-DR-1`–`PSM-DR-6` were resolved by user dispositions
  recorded in [`session-state-manager-design-review.md`](session-state-manager-design-review.md)
  and incorporated into the architecture. Review outcome permits planning,
  not implementation.
- Existing COD-15 `output/impl-plan.md` and the COD-15 workflow/artifacts are
  outside this plan and must remain unchanged.

**Scope:** additive repository-local developer/SDLC workflow tooling only.
Do not change Task Tracker Lite runtime, implement sample stories COD-17–19,
modify COD-15, or write to Jira/Confluence. No external writes, push, PR
creation, or merge are authorized here. Local PR-document preparation is
included only after implementation/review evidence exists.

## Approved boundaries and unresolved capability

- Accept strict Jira issue keys only. Validate every derived filesystem path
  and Git argument; do not interpolate shell commands. Enforce canonical
  containment, reject symlink/reparse-point escapes and normalization/case
  collisions, and validate generated branch names with Git.
- Protect registration and worktree allocation with an atomic cross-process
  reservation covering the state record, branch, and target path. Revalidate
  after reservation. Never clear a stale reservation automatically; require
  human recovery. State JSON is versioned, clone-local under the Git
  common-dir, atomically written and locked. Corrupt/unsupported state is
  reported and left untouched pending human action.
- Use a sibling worktree at `../<repo>-worktrees/<issue-key>` and branch
  `work/<issue-key>`. Never force-clean, reset, discard, or autonomously
  delete worktrees/branches.
- Track sanitized Markdown lifecycle artifacts under
  `output/stories/<issue-key>/` on each story branch. Operational JSON stays
  local and untracked. Preserve all COD-15 artifacts.
- Windows is the initial supported platform. Detect Git capabilities at
  runtime. If conflict preflight is unsupported or inconclusive, report
  conflict status as **unknown**, never clean.
- Only human-declared independence and dependency issue keys establish
  eligibility. Reject dependency cycles; prerequisites must be complete and
  required human approval gates satisfied. Do not impose a fixed
  app-level concurrency cap or treat missing resource data as unlimited.
- Apply least privilege, treat issue/source material as untrusted data, and
  require just-in-time explicit human confirmation before any external
  write-capable action. The manager itself performs no Jira/Confluence writes.
- **Unresolved blocker:** the current assistant session exposes session
  creation and listing tools, but they are not wired into the standalone
  manager CLI or the repository's `agentic-sdlc` tool grant. Their interface
  exposes no capacity/quota signal or per-run permission settings, and host
  enforcement is unverified. Automatic dispatch remains blocked until a
  supported bridge, resource signal, and enforceable permission boundary are
  confirmed. Never claim concurrent execution in fallback mode.

## Dependency-ordered tasks

Task status is updated only after implementation and stated evidence are
reviewed. “Files/components” identifies the expected impact; the selected
source layout and CLI contract are recorded below.

## Implementation contract and source map (SSM-IP-1, SSM-IP-2)

### Host capability investigation

Repository evidence checked for this implementation: `.github/agents/`,
`.github/skills/`, `.github/copilot-instructions.md`, `.vscode/mcp.json` (if
present), `README.md`, and this manager's requirements, architecture, and
design-review artifacts. The repository defines agents/skills and remote MCP
connections, but does not wire a host session API into the standalone CLI or
the `agentic-sdlc` agent's tool grant.

The current assistant session exposes `create_session` and
`list_sessions`: the former can create a session for a workspace with an
optional worktree, and the latter reports session status and workspace
metadata. This establishes host-level session creation and observation for
the assistant, not a callable adapter for the manager. The available
interfaces expose no capacity/quota signal or per-run permission settings;
host enforcement is unverified. A worktree option alone is not evidence of a
security sandbox. Automatic dispatch is therefore still **blocked**. The
manager implements eligibility/queue reporting only and must not represent
the queue as parallel execution or attempt to launch agents.

Adapter contract, if a future separately approved capability enables one:
invocation and resource-capacity providers must both be explicit and host
supported; the adapter must enforce worktree-scoped least privilege,
untrusted-source handling, just-in-time external-write confirmation, and
idempotent run identity. Missing, unsupported, or inconclusive signals mean
queue-only. No adapter implementing automatic dispatch is included now.

### Selected layout and CLI/state contract

- CommonJS source: `scripts/session-state-manager/{cli,core,git,store}.js`.
  Built-in `node:test` suites live in `tests/session-state-manager/`.
  Operator instructions, verification, review, changelog, and local PR draft
  are separate `output/session-state-manager-*.md` artifacts. No dependency
  is added.
- CLI is invoked as `node scripts/session-state-manager/cli.js <command>`.
  Commands: `register`, `list`, `status`, `resume`, `approve`, `checkpoint`,
  `phase`, `complete`, `plan`, `conflicts`, and explicit `recover-lock`.
  No `run`, dispatch, merge, or cleanup command is provided.
- `register` requires a strict Jira key, an explicit human independence
  declaration, optional already-registered dependency keys, and a human
  identifier; an exact interactive confirmation includes the independence
  choice and dependency keys. A separate story-branch declaration artifact
  and digest are checked before queue eligibility. `approve` records only an
  explicitly invoked human decision, gate, evidence reference, and actor
  after a confirmation prompt. Stored state cannot create approval evidence
  by itself: each approval also needs a separate story-branch Markdown
  artifact whose digest/content is checked by every gate/queue use. Digests
  detect mismatch, not human identity or truth of the cited source.
  Resume/status are validation/reporting operations and never silently repair
  or advance state.
- Schema version 1 only; unknown versions and corrupt records are rejected
  without replacement. No automatic migration. Phases are
  `requirements`, `architecture`, `design-review`, `implementation`,
  `verification`, `code-review`, and `complete`; transitions are forward-only
  and require explicit approval of the current gate. A story is queue-eligible
  only after requirements, architecture, and design-review approvals, a
  separate verified independence declaration, and completed dependencies.
  Completion also requires a typed human confirmation and separate
  completion-evidence artifact; dependency status alone is not sufficient.
  Missing runner/resource capability keeps the result `operator-queue`, not
  dispatched.
- State is stored under `<git-common-dir>/session-state-manager/`; updates
  use same-directory atomic replacement and exclusive cross-process locks.
  Stale locks are never removed automatically. `recover-lock` requires
  explicit human confirmation after inspection. Allocation uses a distinct
  exclusive reservation and refuses incomplete prior allocations.
- Git calls use argument arrays with shell disabled. Conflict preflight is
  read-only: it isolates temporary merge objects outside the repository,
  checks the current committed target and active committed branch pairs, and
  reports `unknown` unless Git can establish a result. It refuses to run when
  external merge drivers are configured. Worktree allocation disables hooks
  and stops before checkout if any indexed path uses a filter, avoiding
  external checkout-filter execution. Diagnostics omit source text and
  secrets; checkpoint text is bounded and best-effort sanitized before writing
  tracked story Markdown, and requires a separate no-secrets attestation.
- Requirements, architecture, design dispositions, and this plan are the
  approved authorities. This contract selects implementation details without
  changing them; unsupported host dispatch remains a blocker.

| ID / priority | Task and completion evidence | Prerequisites / blocked status | Requirement and decision links | Expected files / components | Status |
| --- | --- | --- | --- | --- | --- |
| SSM-IP-0 / P0 | **Human checkpoint — approve this implementation plan.** The user explicitly approved the plan on 2026-12-21. | None. Approval recorded. | PSM-FR-1–5; PSM-NFR-1–3; all approved architecture decisions | `output/session-state-manager-impl-plan.md` | Done |
| SSM-IP-1 / P1 | Investigate supported host agent invocation and resource/capacity signals, including whether the host can enforce least privilege, untrusted-input handling, and just-in-time external-write confirmation. Record evidence and capability limits. Specify an adapter contract and queue/operator fallback. **Do not implement automatic dispatch or claim concurrency unless a supported runner and resource signal are both evidenced.** | SSM-IP-0. Automatic dispatch is **blocked** pending positive evidence and separate verification of host controls; queue/operator mode is not blocked. | PSM-FR-3; PSM-NFR-2; PSM-DR-1; approved runner/fallback decision | Host capability investigation; runner adapter boundary; implementation notes/docs selected in SSM-IP-2 | Done; session create/list tools are available to this assistant, but no CLI/custom-agent bridge, capacity signal, or per-run permission settings were found; host enforcement remains unverified and automatic dispatch remains blocked |
| SSM-IP-2 / P1 | Fix the implementation layout and CLI/API contract; define allowed phases/statuses, transitions, approval-evidence rules, schema version/migration policy, Git capability detection/fallback behavior, and corruption/partial-operation diagnostics. Keep these details within approved architecture. Evidence: reviewed contract and source-file map traceable to this plan. | SSM-IP-0. May proceed alongside SSM-IP-1; no implementation until both planning decisions are recorded. | PSM-FR-1–5; PSM-NFR-1–3; architecture implementation prerequisites; PSM-DR-6 | New manager source/test/docs locations (selected here); root `package.json` only if a CLI script is approved and needed | Done; contract and layout recorded above |
| SSM-IP-3 / P1 | Implement strict issue-key and input validation, safe Git argument construction, canonical path containment, branch validation, and symlink/reparse-point and normalization/case-collision rejection. Evidence: focused positive/negative tests for traversal, option-like values, separators, invalid keys, normalization/case collisions, links/reparse points, and out-of-root paths; no shell interpolation. | SSM-IP-2. Required before filesystem or Git mutations in later tasks. | PSM-FR-1, PSM-FR-4; PSM-DR-2 | Validated input/path/Git adapter and focused tests | Done; `core.js`, `git.js`, and `core.test.js`/integration tests cover the inputs and containment checks |
| SSM-IP-4 / P1 | Implement versioned story records in a manager namespace under the clone's Git common-dir; schema validation, permitted transitions, explicit human approval evidence, and safe resume validation. Reject unsupported/corrupt state without overwriting or silently repairing it. | SSM-IP-2. Can proceed independently of SSM-IP-3's implementation, but all paths must use SSM-IP-3 validation before use. | PSM-FR-1–2; PSM-NFR-2; PSM-DR-6 | State/schema/store and unit tests | Done; version-1 schema, validation, gates and evidence checks in `store.js`/`core.js`; corrupt/unsupported state preserved in tests |
| SSM-IP-5 / P1 | Implement atomic JSON replacement and cross-process state locking. Specify safe interruption behavior and recovery; stale locks require human inspection/recovery and are never auto-cleared. Evidence: multi-process and interrupted-write tests; prior valid state survives failed writes. | SSM-IP-4. Allocation reservation in SSM-IP-7 must use compatible cross-process safety without weakening this behavior. | PSM-FR-1–2; PSM-DR-3, PSM-DR-6 | State persistence/lock component and fault-injection tests | Done; atomic-write fault injection, separate-process contention and explicit token-checked human recovery tested |
| SSM-IP-6 / P1 | Implement story registration/dependency records and eligibility evaluation. Require human-declared independence and dependency issue keys; reject cycles and block dispatch until every prerequisite is complete and required approval gates are satisfied. Do not infer independence. | SSM-IP-3, SSM-IP-4. | PSM-FR-1, PSM-FR-3; PSM-NFR-2 | Registry, eligibility logic, unit tests | Done; confirmation-bound declaration artifact, dependency cycle detection, evidence-verified queue eligibility and completed-dependency checks |
| SSM-IP-7 / P1 | Implement Git capability detection and safe worktree/branch allocation at `../<repo>-worktrees/<issue-key>` / `work/<issue-key>`. Use the atomic cross-process reservation across state, branch, and target path; revalidate after reservation. Handle partial/interrupted allocation as a human-recoverable condition, with no force cleanup. | SSM-IP-3–6. Windows Git capability checks are required. | PSM-FR-4; PSM-NFR-2; PSM-DR-2, PSM-DR-3, PSM-DR-5 | Git/worktree adapter, reservation, registration lifecycle and disposable-repository tests | Done; safe sibling worktrees/branches, exclusive allocation lock, injected post-add interruption, and hook/filter/attribute boundaries verified in disposable Git tests |
| SSM-IP-8 / P1 | Implement per-story artifact handling and record artifact paths in state. Create/use `output/stories/<issue-key>/`; keep lifecycle Markdown tracked on that story branch and operational JSON local/untracked. Preserve COD-15 paths and avoid a blanket ignore rule for story artifacts. | SSM-IP-3, SSM-IP-4, SSM-IP-7. | PSM-FR-1, PSM-FR-4; PSM-NFR-3; PSM-DR-4 | Per-story artifact component; selected user/operator docs | Done; declaration, approval, checkpoint and completion Markdown recorded on each story branch; no ignore rule or COD-15 edit |
| SSM-IP-9 / P1 | Implement resume/checkpoint and human gate behavior: validate schema/source identity, worktree/branch/HEAD and dirty state, artifacts, dependencies, and latest approval evidence; report blockers without recreating, overwriting, or advancing state. Persist an uncertain dispatch as blocked/unknown rather than blindly relaunching. | SSM-IP-4–8. | PSM-FR-1–2; PSM-NFR-2; PSM-DR-1, PSM-DR-6 | CLI lifecycle/state transitions and focused tests | Done; checkpoint and completion retries reuse only exact-content artifacts; checkpoint paths are stable per human/summary request, exact content is previewed before no-secrets attestation, and mismatches fail closed |
| SSM-IP-10 / P1 | Implement ready-queue scheduling through the runner adapter. Default to queue/operator-directed execution. Automatic dispatch may be enabled only after SSM-IP-1 confirms supported invocation, resource signal, and enforceable permission controls; otherwise show the limitation and do not simulate parallel runs. No fixed app-level cap. | SSM-IP-1, SSM-IP-6, SSM-IP-7, SSM-IP-9. **Automatic dispatch blocked** as described above; queue fallback can be implemented and verified. | PSM-FR-3; PSM-NFR-2; PSM-DR-1; approved runner and eligibility decisions | Scheduler, adapter boundary, queue output and tests | Done; queue/operator fallback implemented and tested; automatic dispatch remains blocked and `automaticDispatch` is always false |
| SSM-IP-11 / P1 | Implement changed-path overlap reporting and read-only Git conflict preflight. Distinguish overlap, Git-reported conflict, and unavailable/inconclusive status; unsupported Git preflight must be **unknown**. Never merge or resolve conflicts. | SSM-IP-3, SSM-IP-7, SSM-IP-8. | PSM-FR-5; PSM-NFR-2; PSM-DR-5, PSM-DR-6 | Change/conflict reporter and Git capability tests | Done; committed/uncommitted path overlap, current-target/pairwise preflight and `unknown` fallback tested; repository object count unchanged |
| SSM-IP-12 / P1 | Complete focused automated tests: schema and transition validation; independence/dependency eligibility, cycles, gates; approval evidence; path/Git input rejection; atomic writes and locks. Include assertions that state cannot manufacture approvals or authorize dispatch. | Relevant implementation tasks SSM-IP-3–11. Unit tests may be added with their implementation; this task verifies the full focused suite. | PSM-FR-1–5; PSM-NFR-2; PSM-DR-2, PSM-DR-6 | Manager unit tests and test scripts established in SSM-IP-2 | Done; final `node --test tests/session-state-manager/*.test.js`: 25 passed, 0 failed |
| SSM-IP-13 / P1 | Run disposable local Git repository/worktree integration tests on Windows for registration, branch/path isolation, resume, changed paths, and conflict preflight. Inject interrupted writes/allocation, stale locks, unsupported Git, and corrupt state. Confirm interrupted/partial operations stop safely and require human recovery. | SSM-IP-5, SSM-IP-7–9, SSM-IP-11, SSM-IP-12. | PSM-FR-1–5; PSM-DR-3, PSM-DR-5, PSM-DR-6 | Disposable-repository integration and fault-injection tests | Done; Windows disposable-Git suite passed, including injected post-add partial allocation, stale locks, corrupt state and merge-conflict preflight |
| SSM-IP-14 / P1 | Perform security validation and tests for least privilege, untrusted issue/source input, minimized persisted/logged data, and just-in-time explicit confirmation before any external write-capable action. Assert no Jira/Confluence write, unauthorized destructive Git operation, force cleanup/reset/discard, autonomous merge, or unauthorized dispatch occurs. If host enforcement is unavailable, verify operator-directed fallback. | SSM-IP-1 and implementation/tests SSM-IP-3–13. Blocking security findings must be fixed before release preparation. | PSM-FR-3–5; PSM-NFR-1–3; PSM-DR-1–3, PSM-DR-6 | Security tests, permission/runner boundary, reviewed source and diagnostics | Done for queue/operator scope; explicit confirmations, no external client/dispatch/destructive command, hook/filter boundaries and fallback asserted; host dispatch remains blocked |
| SSM-IP-15 / P2 | Update only the separate manager documentation and output index as needed; document Windows/Git prerequisites, commands, state location, queue-only limitation, human recovery, gates, and no external writes. Check links, scope, and that COD-15 `output/impl-plan.md` is unchanged. Record actual verification commands/results only after running them. | SSM-IP-2–14. | PSM-FR-1–5; PSM-NFR-1–3; all approved decisions | Manager docs selected in SSM-IP-2; `output/README.md`; verify unchanged `output/impl-plan.md` | Done; separate operator guide/index added; local links checked; COD-15 plan unchanged |
| SSM-IP-16 / P2 | Conduct focused code review and security review of the final diff; resolve blocking findings. Check requirements traceability, path/Git safety, locking/recovery, fail-closed unsupported behavior, external/destructive-action assertions, no secrets, and workflow-only scope. | SSM-IP-12–15. | PSM-FR-1–5; PSM-NFR-1–3; PSM-DR-1–6 | Final changed files; separate review evidence artifact if required by the approved workflow | Done; CR-1–CR-4 dispositions recorded; final review found no additional code findings; review-artifact status finding corrected |
| SSM-IP-17 / P2 | Prepare local changelog and PR description from reviewed changes and observed test evidence. State known limitations, especially queue/operator fallback or blocked automatic dispatch. Do not create/publish a PR, push, merge, or make external writes. | SSM-IP-16. | PSM-FR-1–5; PSM-NFR-1–3 | Separate manager changelog/PR-description artifacts, with paths selected in SSM-IP-2 | Done; local changelog and PR description reflect final test/review evidence; no PR action taken |

### File-to-requirement traceability

| Implementation files | Requirement / decision trace |
| --- | --- |
| `scripts/session-state-manager/core.js` | PSM-FR-1, PSM-FR-3, PSM-FR-4; PSM-NFR-2; PSM-DR-2, PSM-DR-6 |
| `scripts/session-state-manager/store.js` | PSM-FR-1–2; PSM-NFR-2; PSM-DR-3, PSM-DR-6 |
| `scripts/session-state-manager/git.js` | PSM-FR-4–5; PSM-NFR-2; PSM-DR-2, PSM-DR-3, PSM-DR-5 |
| `scripts/session-state-manager/cli.js` | PSM-FR-1–5; PSM-NFR-1–3; PSM-DR-1, PSM-DR-2, PSM-DR-6 |
| `tests/session-state-manager/*.test.js` | PSM-FR-1–5; PSM-NFR-2; PSM-DR-1–6 |
| `output/session-state-manager-operator.md` | PSM-FR-1–5; PSM-NFR-1–3; PSM-DR-1–6 |
| `output/session-state-manager-verification.md` | Evidence for SSM-IP-1, SSM-IP-3–16 and actual check results |
| `output/session-state-manager-code-review.md` | SSM-IP-16; PSM-FR-1–5; PSM-NFR-1–3; PSM-DR-1–6 |

### Dependency and checkpoint notes

- SSM-IP-0 is the mandatory human approval gate before development.
- SSM-IP-1 and SSM-IP-2 can be investigated/planned in parallel after
  approval. SSM-IP-1's unresolved host capability blocks only automatic
  dispatch, not safe queue/operator mode or other manager capabilities.
- SSM-IP-3–5 establish safe identity, persistence, and locking foundations;
  SSM-IP-6 establishes eligibility; SSM-IP-7–11 build on these foundations.
- SSM-IP-12 and SSM-IP-13 verify focused and end-to-end/failure behavior;
  SSM-IP-14 is the security gate; documentation, review, and local release
  preparation follow.
- Human approval of requirements/phases, dependency and independence
  declarations, conflict resolution, integration, and cleanup remain human
  actions. Agent analysis or persisted state is not approval.
- Any later external write, integration, cleanup, push, PR creation, or merge
  requires its own applicable explicit human authorization; none is granted
  by approval of this plan.

## Approval request

The user approved this plan on 2026-12-21. Development may proceed within the
approved scope. Approval does not unblock automatic dispatch without the
supported runner/resource evidence described in SSM-IP-1 and does not
authorize external or destructive actions.
