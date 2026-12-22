# Code and Security Review — Parallel-story Session/State Manager

## Outcome

Focused source and test review completed against PSM-FR-1–PSM-FR-5,
PSM-NFR-1–PSM-NFR-3, and design-review dispositions PSM-DR-1–PSM-DR-6.
No unresolved blocking finding remains for the implemented queue/operator
scope. Automatic dispatch is not implemented and remains blocked.

## Findings and disposition

| Area | Review evidence | Disposition |
| --- | --- | --- |
| Scope and external side effects | `cli.js` and `git.js`; `security.test.js` asserts no external-write client, agent launcher, merge, reset, clean, push, or worktree-removal command | No Jira/Confluence calls, agent launch, publication, autonomous merge, or cleanup is implemented |
| Input and Git argument safety | `core.js`, `git.js`; strict Jira keys, Git branch validation, argument arrays, `shell: false`, repo-with-spaces integration test | Passed focused tests; no shell-interpolated Git command |
| Path containment and reparse points | `core.js`, `git.js`, `cli.js`; symlink/reparse and tampered-state integration tests | Paths must match the canonical approved sibling layout; unsafe paths fail closed |
| State and locking | `store.js`; atomic replacement fault injection, corrupt-state preservation, separate-process lock contention, explicit human recovery | Prior valid state survives injected replace failure; locks are not silently cleared |
| Worktree allocation | `git.js`; disposable Git integration; hook override, checkout-filter detection, branch/path-collision checks | Worktree add is explicit local registration only; partial allocation remains for human recovery |
| Human gates and independence | `cli.js`, `core.js`; prompt-driven integration; independent declaration, approval, and completion artifacts/digests | Queue/phase/completion and dependency eligibility require separately verified evidence artifacts; persisted status alone is insufficient |
| Queue capability | `core.js`, `cli.js`; queue tests assert `automaticDispatch: false` | Operator queue only; no simulated or claimed parallel execution |
| Conflict reporting | `git.js`, `cli.js`; committed divergent branch integration and repository-object-count assertion | Overlap and pairwise/current-target conflict checks are read-only to the repository; unsupported/inconclusive results are unknown |
| Data minimization | `core.js`, `cli.js`; bounded checkpoint test and no-secrets confirmation | The manager fetches no source documents. Checkpoint sanitization is best-effort and does not guarantee credential detection; the operator must review and attest before writing |
| Existing user changes | `output/README.md` index addition only; `git diff --exit-code -- output/impl-plan.md` | COD-15 implementation plan unchanged; unrelated working-tree modifications preserved |

## Accepted limitations

- Approval and independence artifact hashes are integrity checks, not
  cryptographic identity proofs. Operators must review the referenced evidence.
- Completion state and dependency readiness require a separate confirmed
  completion artifact; a stored `complete` status by itself is insufficient.
- The filesystem path checks fail closed on detected links and escapes but do
  not claim protection against a hostile same-user process racing filesystem
  changes between validation and use.
- Host runner invocation, resource reporting, and host-enforced least
  privilege were not established; automatic dispatch remains blocked.

## Follow-up findings and dispositions

| ID / severity | Finding | Resolution and evidence |
| --- | --- | --- |
| CR-1 / Medium | A checkpoint or completion artifact could be written before the state update failed; a retry would then fail because the artifact already existed. | Artifact paths and content are deterministic for the same operation, independent of the current checkpoint count. Retries reuse an existing artifact only when its full content matches; a mismatch fails closed for human inspection. Integration tests exercise checkpoint adoption after an intervening checkpoint and completion adoption. |
| CR-2 / Medium | Pattern-based sanitization can miss credentials and must not be presented as a guarantee. | Checkpoint creation displays the exact rendered Markdown and requires the operator to type `SAVE <ISSUE-KEY> CHECKPOINT WITHOUT SECRETS` after reviewing it. Operator documentation and the security statement explicitly describe sanitization as best-effort. The attestation reduces risk but cannot prove that text is secret-free. |
| CR-3 / Medium | Deriving the checkpoint path from the current artifact count made an orphan unrecoverable if another checkpoint was recorded before retry. | The full SHA-256 of the human identifier and sanitized summary now determines the checkpoint ID, independent of state count. Exact-content retries reuse the artifact; already-recorded paths are not duplicated. Integration coverage records an intervening checkpoint before retry and repeats the same operation. |
| CR-4 / Medium | The no-secrets confirmation was not bound to the content the operator saw because the prompt did not display the rendered artifact. | The confirmation prompt now displays the exact Markdown that will be written, including its content-derived ID. The integration test verifies the preview appears before a denied confirmation and leaves state/artifacts unchanged. |

These dispositions address retry behavior and clarify the residual data
handling risk; they do not enable automatic dispatch or change the approved
workflow-only scope. The final focused re-review found CR-3 and CR-4 resolved
and no additional code findings. It identified a stale pending status in this
artifact and the implementation plan; those statuses are now reconciled.
Test evidence is recorded in
[`session-state-manager-verification.md`](./session-state-manager-verification.md).

## Verification reference

Exact changed-file inventory and executed command results are recorded in
[`session-state-manager-verification.md`](./session-state-manager-verification.md).
No PR, commit, push, merge, external write, or deployment was performed.
