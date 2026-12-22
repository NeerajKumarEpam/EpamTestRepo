# Verification — Parallel-story Session/State Manager

## Scope and host-capability evidence

Implementation was limited to the approved separate session/state manager
plan. The requirements, architecture, design review, and implementation plan
were explicitly approved on 2026-12-21. The manager does not change Task
Tracker Lite runtime or existing COD-15 artifacts.

The repository investigation searched `.github/agents/`, `.github/skills/`,
`.github/copilot-instructions.md`, `.vscode/mcp.json`, `README.md`, and the
manager requirements/architecture/review artifacts for agent launch,
invocation/dispatch APIs, resource/capacity signals, and permission controls.
It found named agents/skills and MCP connection definitions, but no dispatch
bridge in the standalone manager CLI or the repository `agentic-sdlc` agent's
tool grant.

The current assistant session exposes `create_session` and `list_sessions`.
The available tool descriptions support creating a workspace session with an
optional worktree and listing session status/workspace metadata. They expose
no capacity/quota signal or per-run permission settings; host enforcement is
unverified, and the manager cannot call them directly. A worktree option
alone does not establish a security sandbox. Therefore host session creation
and observation are partially available at the assistant layer, but the
requirements for automatic dispatch are not met. No session was launched as
part of this verification. Automatic dispatch remains **blocked**; the
implemented queue is operator-directed and never claims or simulates
parallel execution.

The final repository search covered `.github/agents/`,
`.github/skills/`, `.github/copilot-instructions.md`, `.vscode/`, and
`README.md` using the patterns
`agent.*(launch|dispatch|invoke|run)|resource|capacity|parallel|concurrent|runner|host API`.
The `.vscode/mcp.json` entries are remote Atlassian/GitHub MCP servers, not an
agent invocation or resource-capacity provider.

## Manager-scope files created or updated

- `scripts/session-state-manager/cli.js`
- `scripts/session-state-manager/core.js`
- `scripts/session-state-manager/git.js`
- `scripts/session-state-manager/store.js`
- `tests/session-state-manager/core.test.js`
- `tests/session-state-manager/integration.test.js`
- `tests/session-state-manager/security.test.js`
- `tests/session-state-manager/store.test.js`
- `output/README.md` — added links for the separate manager operator,
  verification, code review, changelog, and local PR-description artifacts;
  existing unrelated user edits were preserved.
- `output/session-state-manager-impl-plan.md`
- `output/session-state-manager-operator.md`
- `output/session-state-manager-code-review.md`
- `output/session-state-manager-changelog.md`
- `output/session-state-manager-pr-description.md`
- `output/session-state-manager-verification.md`

No dependency or root package script was added. The separately approved
requirements, architecture, and design-review files were not edited.
`output/impl-plan.md` (COD-15) was verified unchanged.

## Commands run and observed results

1. `node --test tests/session-state-manager/*.test.js`
   - **Passed:** 25 tests; 25 passed, 0 failed, 0 skipped.
   - Covered strict keys/paths, symlink/reparse checks, schema and transitions,
     human independence/approval/completion evidence, dependencies/cycles,
     queue-only behavior, atomic-write and cross-process lock failures, stale-lock
     recovery, disposable Windows Git worktrees, resume, overlap reporting,
     committed branch-pair conflict detection, unsupported/inconclusive
     preflight, external-filter/attribute rejection, interrupted allocation,
     and path-tampering failure.
   - Follow-up cases verify that denied checkpoint confirmation writes nothing,
     the exact Markdown preview is shown before attestation, orphan checkpoint
     artifacts are reused after an intervening checkpoint, repeating an
     identical checkpoint does not duplicate its artifact reference, and an
     orphan completion artifact can be adopted on retry.
   - The preflight integration assertion verified the repository object count
     did not change during manager conflict checks.
   - Incorrect interactive confirmations were verified not to create
     independence or approval evidence. A fault injected after Git worktree
     creation left a blocked record and reservation for human recovery.
2. PowerShell syntax-check loop:

   ```powershell
   $files = Get-ChildItem scripts/session-state-manager, tests/session-state-manager -Filter *.js -Recurse; foreach ($file in $files) { node --check $file.FullName; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }; Write-Output "Syntax checked $($files.Count) JavaScript files."
   ```

   - **Passed:** syntax checked 8 JavaScript files.
3. PowerShell whitespace/scope check:

   ```powershell
   git diff --check; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; git diff --exit-code -- output/impl-plan.md; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }; Write-Output 'Whitespace check passed; COD-15 implementation plan unchanged.'
   ```

   - **Passed:** no whitespace errors; no COD-15 implementation-plan diff.
4. `git diff --exit-code -- package.json package-lock.json`
   - **Passed:** root package manifests unchanged; no dependency was added.
5. `node .github/scripts/validate-sdlc-customizations.js`
   - **Passed:** hook configuration/output, agent definitions and handoffs,
     MCP endpoints/tool grants, skill/instruction metadata, output artifacts,
     traceability, PR sections, and whitespace checks passed.
6. Local Markdown-link check: PowerShell here-string piped to `node -`; the
   script checked local links in `output/README.md` and the six separate
   manager plan/operator/verification/review/changelog/PR artifacts.
   - **Passed:** checked local links in 7 artifacts; none missing.

   Executed script:

   ```powershell
   @'
   const fs = require('node:fs');
   const path = require('node:path');
   const files = ['output/README.md','output/session-state-manager-impl-plan.md','output/session-state-manager-operator.md','output/session-state-manager-verification.md','output/session-state-manager-code-review.md','output/session-state-manager-changelog.md','output/session-state-manager-pr-description.md'];
   const missing = [];
   for (const file of files) {
     const text = fs.readFileSync(file, 'utf8');
     for (const match of text.matchAll(/\]\(([^)]+)\)/g)) {
       const link = match[1];
       if (/^(https?:|#)/i.test(link)) continue;
       if (!fs.existsSync(path.resolve(path.dirname(file), link.split('#')[0]))) missing.push(`${file}: ${link}`);
     }
   }
   if (missing.length) { console.error(missing.join('\n')); process.exit(1); }
   console.log(`Checked local Markdown links in ${files.length} manager/index artifacts.`);
   '@ | node -
   ```

Earlier implementation iterations exposed test failures while adjusting
approval artifacts, merge-preflight status interpretation, lock behavior, and
the new checkpoint confirmation prompt; those issues were corrected before
the final test run above.

The final focused read-only code review verified the CR-3 and CR-4 fixes and
reported no additional code findings. Its remaining low-severity note was
that review statuses in this plan and report were stale; both were updated.

## Security and scope evidence

- Git is invoked through argument arrays with `shell: false`; generated
  branches are checked by Git and state-derived worktree paths must equal the
  approved sibling path.
- Reparse points, containment escapes, normalization/case collisions, and
  invalid issue keys are rejected. Worktree allocation disables hooks and
  stops before checkout when a tracked path uses a filter or Git attributes
  differ from committed `HEAD`. Conflict preflight is unknown when external
  merge drivers or unsupported/inconclusive Git behavior prevents a safe
  result.
- Conflict merge objects use a per-invocation temporary object directory;
  no branch merge, reset, clean, push, external service client, or agent
  launcher exists in the manager.
- Independence and approval evidence requires separate tracked Markdown
  artifacts and matching digests in addition to the CLI's explicit human
  confirmation. Completion also requires its own separate, human-confirmed
  artifact before dependency eligibility. Digests detect accidental mismatch;
  they do not prove human identity or validate the truth of a referenced
  external source.
- Checkpoint sanitization is best-effort, not a credential detector. The CLI
  displays the exact rendered checkpoint content and requires a separate
  no-secrets attestation; neither mechanism guarantees the content is
  secret-free.
- Stale locks and interrupted allocations require human inspection and
  explicit recovery. No worktree/branch cleanup or autonomous conflict
  resolution is provided.

## Remaining blockers and limits

- Automatic dispatch remains blocked pending a supported host runner,
  resource/capacity signal, and enforceable permission boundary.
- Windows is the initial supported platform. Git conflict status is `unknown`
  when the installed capability or configured driver prevents a conclusive
  read-only check.
- This tool does not read or write Jira/Confluence, commit, push, merge, create
  a PR, or publish external updates. This verification is not authorization
  for those actions.
