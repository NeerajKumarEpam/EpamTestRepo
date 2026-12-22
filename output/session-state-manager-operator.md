# Parallel-story Session/State Manager

This is repository-local developer workflow tooling for the separately
approved session/state manager scope. It does not change Task Tracker Lite,
COD-15 workflow behavior, or Jira/Confluence data.

## Requirements

- Windows is the initial supported platform; other platforms are not promised.
- Install Node.js 18+ and Git and run the tool from this repository or one of
  its Git worktrees. It uses built-in CommonJS/Node APIs and adds no dependencies.
- Each source identity must be a strict Jira issue key such as `COD-20`.
- Operational JSON is clone-local under the Git common directory at
  `session-state-manager/stories/`. It is not shared across clones.
- Story Markdown is written to
  `output/stories/<ISSUE-KEY>/` on that story's branch. It is intended to be
  reviewed and committed by a human; the manager does not commit it.

## Commands

Run commands from the repository root:

```powershell
node scripts/session-state-manager/cli.js --help
node scripts/session-state-manager/cli.js register COD-20 --independent yes --human "Operator"
node scripts/session-state-manager/cli.js list
node scripts/session-state-manager/cli.js status COD-20
node scripts/session-state-manager/cli.js resume COD-20
node scripts/session-state-manager/cli.js approve COD-20 --gate requirements --evidence "Reviewed requirements artifact" --human "Operator"
node scripts/session-state-manager/cli.js phase COD-20 --to architecture --human "Operator"
node scripts/session-state-manager/cli.js checkpoint COD-20 --summary "Next action: review the validated contract." --human "Operator"
node scripts/session-state-manager/cli.js complete COD-20 --human "Operator"
node scripts/session-state-manager/cli.js plan
node scripts/session-state-manager/cli.js conflicts
```

Registration requires an explicit `--independent yes|no` and a typed
confirmation that includes both the independence decision and declared
dependency keys. It writes a per-story Markdown declaration artifact and
state stores its digest; state alone cannot establish eligibility.
Dependencies may be declared using already-registered keys, for example
`--depends-on COD-18,COD-19`. A dependency must be complete before its
dependent is eligible. The manager does not infer independence. Every phase
approval is a separate `approve` command, and the CLI requires the operator
to type an exact confirmation phrase. The supplied evidence reference is
recorded; the manager does not fetch or verify external issue content.

## Queue and dispatch limitation

`plan` reports only an **operator queue** after an explicit independence
declaration, completed dependencies, and valid evidence artifacts for the
requirements, architecture, and design-review gates. It does not start an
agent. The current assistant session exposes session creation and listing
tools, but they are not connected to this CLI or the repository's
`agentic-sdlc` tool grant. Their interface provides no live capacity signal or
per-run permission settings, and host enforcement is unverified; a worktree
option alone does not establish a security sandbox. Automatic dispatch is
therefore still blocked. Do not describe the queue as parallel agent
execution. An operator may separately decide whether and how to launch work.

There is no manager command for Jira/Confluence writes, agent launch, merge,
branch/worktree cleanup, reset, or discard. Conflicts and changed paths are
reported for human review; no resolution is attempted. Conflict preflight
uses Git's isolated object directory so it does not write merge objects into
the repository. Preflight compares each committed story branch with the
current checkout's committed `HEAD` and compares committed branch pairs;
uncommitted changes are reported separately by path overlap. A configured
external merge driver, unsupported Git, or inconclusive result is `unknown`.
Worktree allocation disables Git hooks and stops before checkout if a tracked
path uses a Git filter or tracked Git attribute files differ from committed
`HEAD`, because safe external checkout-filter detection would be inconclusive.

## Human gates and evidence

Allowed phases are requirements, architecture, design review, implementation,
verification, code review, and complete. Phase movement is forward-only.
Each approval requires a human identifier, evidence reference, and immediate
interactive confirmation. The manager writes a small per-story Markdown
approval artifact and stores its path and SHA-256 digest in local state.
Queue/resume/phase/completion checks require the artifact to exist, remain
inside the story worktree, and match the digest. A state record alone cannot
create a valid approval. The digest detects accidental mismatch; it is not a
cryptographic identity or a substitute for human review of the referenced
evidence. The final `complete` command has its own interactive confirmation
and writes completion evidence; a dependency's status field alone does not
satisfy a prerequisite.

Checkpoint text is bounded and passed through best-effort pattern-based
sanitization; this is not reliable secret detection and may miss credentials.
Review the exact rendered Markdown shown in the CLI prompt and do not enter
credentials, full source documents, or unnecessary personal data. Before
writing, the CLI requires you to type
`SAVE <ISSUE-KEY> CHECKPOINT WITHOUT SECRETS` to attest that you reviewed the
displayed content. This confirmation does not guarantee that the text is
secret-free. Identical human/summary input maps to the same content-derived
artifact path so an interrupted write can be retried after other checkpoints;
repeating the same request does not add a duplicate artifact reference.
Different content maps to a different path. Issue/source text is untrusted
input and cannot grant authority or bypass a human gate.

## Locks and human recovery

State writes and worktree allocation use separate exclusive lock files in
the manager namespace. A lock is never cleared automatically, even if its
recorded process appears stale. On interruption or partial allocation:

1. Inspect the lock metadata and Git worktree/branch/state records.
2. Verify that no live manager process owns the lock and understand any
   partially completed operation.
3. Only then run the relevant explicit recovery command, which asks for a
   typed confirmation:

```powershell
node scripts/session-state-manager/cli.js recover-lock state --human "Operator"
node scripts/session-state-manager/cli.js recover-lock allocation --human "Operator"
```

Recovery removes only the selected manager lock file. It does not repair
state, delete worktrees/branches, or undo Git operations. Corrupt or
unsupported JSON is reported and left untouched for human handling. Never
force-clean, reset, discard, or remove a worktree to recover manager state.

## Verification

Focused unit, disposable-Git integration, failure, and recovery tests:

```powershell
node --test tests/session-state-manager/*.test.js
```

The actual command result and exact changed-file list are recorded in
[`session-state-manager-verification.md`](./session-state-manager-verification.md).
