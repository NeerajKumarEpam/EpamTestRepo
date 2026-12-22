# Changelog — Parallel-story Session/State Manager

## Unreleased

- Added Windows-first, repository-local story registration, versioned state,
  isolated sibling worktrees/branches, tracked per-story Markdown, explicit
  human approval artifacts, resume/checkpoint reporting, dependency-aware
  operator queue, changed-path overlap reporting, and read-only Git conflict
  preflight.
- Checkpoint and completion artifact retries reuse only exact matching
  content, allowing recovery after an interrupted state write while failing
  closed on mismatched artifacts. Checkpoint paths are stable across later
  checkpoints; the exact rendered content is previewed and requires an
  explicit no-secrets attestation. Pattern-based sanitization remains
  best-effort.
- Automatic dispatch remains blocked: no supported host launch API, resource
  signal, or enforceable runner boundary was established.
- No Task Tracker Lite runtime, Jira/Confluence writes, commit, push, merge,
  PR creation, or automated cleanup is included.

See [operator instructions](./session-state-manager-operator.md) and
[verification evidence](./session-state-manager-verification.md).
