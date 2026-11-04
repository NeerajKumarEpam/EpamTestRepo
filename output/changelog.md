# Changelog

## Unreleased

- Added GitHub Copilot SDLC orchestrator and specialist agents for requirements,
  architecture, design review, planning, development, code review, verification,
  and PR preparation.
- Added project instructions, an `agentic-sdlc` skill, and an informational
  session-start hook.
- Expanded the dependency-free validator to check hook output, scoped MCP
  grants, credential configuration, approval states, requirement traceability,
  artifact completeness, PR sections, and whitespace.
- Registered OAuth-based Atlassian and GitHub remote MCP endpoints in the
  workspace and scoped their tool grants to requirements and PR-preparation
  agents.
- Documented per-user authorization and safe external-action handling.
- Kept the code-review agent read-only and assigned review-artifact writing to
  the orchestrator.
- Added traceable lifecycle artifacts and PR-ready documentation under
  `output/`.
- No Task Tracker Lite runtime behavior changed.
