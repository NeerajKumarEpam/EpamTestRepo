# Pull Request Description

**Status:** Prepared locally; no PR was created, pushed, or merged.

## Summary

Adds a repository-local GitHub Copilot SDLC workflow for the Automated
Documentation Sync capstone. The workflow carries an identified story through
approved lifecycle stages, preserves traceability, and keeps external actions
behind explicit human authorization.

## Changes Made

- Added source-trust, data-minimization, context-retention, and approval guidance
  to the Copilot instructions, SDLC agents, and `agentic-sdlc` skill.
- Registered the official Atlassian and GitHub remote MCP endpoints in
  `.vscode/mcp.json`; restricted agent grants to required service tools and
  documented per-user OAuth and write confirmation in the connection guide.
- Kept the SessionStart hook reminder-only, with no checks, network access, or
  mutation.
- Expanded the dependency-free validator for hook behavior, agent handoffs,
  scoped grants, credential configuration, approval states, requirement
  traceability, output artifacts, PR sections, and whitespace.
- Updated the approved COD-15 lifecycle artifacts and this release handoff.
- No Task Tracker Lite runtime files or dependency manifests changed.

## Test Evidence

- `node .github/scripts/validate-sdlc-customizations.js` — PASS. See
  [verification.md](./verification.md) for the exact output and prior failed
  validation iterations.
- `git diff --check` — PASS; exit status 0 with no output.
- Application tests were not run because no runtime code changed.

## Known Limitations

- Static checks do not prove MCP server startup, live OAuth authorization, or
  hook activation in a user's VS Code/Copilot environment.
- Jira and Confluence source retrieval depends on each user's configured
  integrations and permissions.
- Requirements, revised architecture, and implementation plan were approved
  on 2026-11-03. No external Jira/Confluence writes or PR actions were
  authorized by this request.

## Reviewer Checklist

- [ ] Confirm the customizations use supported project-level Copilot locations.
- [ ] Review role boundaries, scoped tool permissions, and human approval gates.
- [ ] Confirm the hook only emits the static workflow reminder.
- [ ] Verify artifacts trace to COD-15 and do not treat assumptions as criteria.
- [ ] Review the current validator output in `output/verification.md`.
- [ ] Confirm no unintended Task Tracker Lite runtime or dependency changes.
