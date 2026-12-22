# Jira, Confluence, and GitHub Tool Connections (Claude Code)

## Project configuration

The repository's `.mcp.json` registers two official remote MCP servers:

| Server ID | Service | Endpoint | Used by |
| --- | --- | --- | --- |
| `atlassian` | Jira and Confluence | `https://mcp.atlassian.com/v2/mcp` | `sdlc-requirements` |
| `github` | GitHub repositories and pull requests | `https://api.githubcopilot.com/mcp/` | `sdlc-pr-preparer`, `agentic-sdlc` |

The file holds public URLs and an environment-variable reference only. It must
not contain API tokens, passwords, or literal authorization headers.

## First-time setup

1. Start Claude Code in this repository and approve the project MCP servers
   when prompted.
2. Atlassian: run `/mcp`, choose `atlassian`, and complete the OAuth sign-in.
   Access follows the signed-in user's existing Jira/Confluence permissions.
3. GitHub: the server reads `GH_TOKEN` from your environment (see
   `.env.example`; in PowerShell dot-source `scripts/load-local-env.ps1`).
   Use a token limited to the repositories the workflow needs. If it is unset,
   the server cannot authenticate; read-only `gh`/`git` lookups are the
   fallback.
4. Run `/agentic-sdlc <Jira key | Confluence page | story path>`.

## Agent tool grants

Grants are individually qualified `mcp__<server>__<tool>` names with no
wildcards:

- `sdlc-requirements`: `mcp__atlassian__getJiraIssue`,
  `mcp__atlassian__getConfluencePage`,
  `mcp__atlassian__searchConfluenceUsingCql` (source reading only).
- `sdlc-pr-preparer`: `mcp__github__search_pull_requests`,
  `mcp__github__pull_request_read` (lookup only).
- `agentic-sdlc` (orchestrator): `mcp__github__create_pull_request`, used only
  after the user approves the exact PR target and draft.
- No other agent receives an MCP grant. Merge and push tools are never granted.

Confirm the Atlassian tool names with `/mcp` after connecting; if the server
exposes different names, update the grants and rerun the validator.

## Authorization

MCP tool availability is not authorization. `.claude/settings.json` adds `ask`
rules so Claude Code prompts before commit, push, PR creation, merge, and
Jira/Confluence write tools; this supplements the workflow rule to obtain
explicit user confirmation immediately before each external write-capable call.
PR creation, merge, and push each require separate explicit authorization; do
not infer it from a prior request or access result.

## Troubleshooting

- If a server is missing, check that `.mcp.json` is valid and that the project
  servers were approved; restart Claude Code.
- If authentication fails or a source is inaccessible, reauthenticate or ask
  the user for the story text. Do not infer missing acceptance criteria.
- If an operation returns permission denied, report the exact service and
  action that failed; never ask the user to paste a token into chat.

## References

- [Claude Code: MCP](https://code.claude.com/docs/en/mcp.md)
- [Claude Code: subagents](https://code.claude.com/docs/en/sub-agents.md)
- [Atlassian remote MCP server](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/)
- [GitHub MCP Server](https://github.com/github/github-mcp-server)
