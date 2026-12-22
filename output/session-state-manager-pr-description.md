# PR Description — Parallel-story Session/State Manager

## Summary

Implements the separately approved repository-local session/state manager
workflow tooling. The scope excludes Task Tracker Lite runtime and existing
COD-15 behavior.

## Changes made

- Added strict issue-key and path/Git validation, clone-local versioned JSON
  state, atomic replacement, cross-process locks, and explicit human lock
  recovery.
- Added isolated sibling worktree/branch registration, sanitized per-story
  Markdown artifacts, approval evidence artifacts, resume/checkpoint
  validation, dependency eligibility, and an operator-only ready queue.
- Added exact-content artifact reuse for safe checkpoint/completion retries
  and stable checkpoint paths across intervening operations. The exact
  checkpoint content is previewed before a required no-secrets attestation.
  Sanitization is best-effort, not a guarantee that secrets are detected.
- Added changed-path overlap reporting and read-only conflict preflight with
  `unknown` as the unsupported/inconclusive fallback.
- Added unit, disposable-Git integration, security-boundary, and recovery
  tests plus separate operator documentation.

## Test evidence

See [`session-state-manager-verification.md`](./session-state-manager-verification.md)
for exact executed commands and observed results. No result should be treated
as evidence beyond that artifact.

## Known limitations

- Automatic agent dispatch is blocked: the repository/environment did not
  establish a supported host launch API, resource/capacity signal, or
  enforceable permission boundary. `plan` is operator queueing only and does
  not simulate parallel runs.
- Windows is the initial supported platform. Unsupported or inconclusive Git
  conflict preflight is `unknown`.
- Corrupt/unsupported state and stale locks require human inspection and
  recovery. There is no autonomous merge or cleanup.

## Reviewer checklist

- [ ] Confirm workflow-only scope and no changes to Task Tracker Lite runtime
      or COD-15 artifacts.
- [ ] Review path containment, reparse-point handling, Git argument safety,
      atomic state writes, locking, and partial-allocation handling.
- [ ] Confirm human approvals cannot be inferred from queue/state alone and
      automatic dispatch remains blocked.
- [ ] Confirm conflict reporting is read-only and no merge, cleanup, external
      write, commit, push, or PR action occurred.
- [ ] Review the recorded test results before authorizing any separate
      publication or integration action.

This is a local draft only. It does not create, publish, or request a PR.
