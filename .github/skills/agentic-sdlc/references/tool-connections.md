# Jira, Confluence, and GitHub Tool Connections

## Workspace configuration

The repository's [.vscode/mcp.json](../../../../.vscode/mcp.json) registers two
official remote MCP servers:

| Server ID | Service | Endpoint | Used by |
| --- | --- | --- | --- |
| `atlassian` | Jira and Confluence (also other Atlassian products) | `https://mcp.atlassian.com/v2/mcp` | `sdlc-requirements` |
| `github` | GitHub repositories, issues, pull requests, and related tools | `https://api.githubcopilot.com/mcp/` | `sdlc-pr-preparer` |

This file contains public service URLs only. It does not contain API tokens,
passwords, or authorization headers.

## First-time setup in VS Code

1. Open this repository in VS Code and start a Copilot Agent session.
2. When prompted, trust/start the configured MCP servers and complete each
   service's OAuth sign-in in the browser.
3. Confirm the servers are running from the Chat **Configure Tools** control or
   the MCP server controls in VS Code.
4. Invoke the `agentic-sdlc` workflow and provide the Jira issue key,
   Confluence page URL/title, or local story path.
5. Review every proposed external action and its approval prompt. The
   requirements agent retrieves story context; the PR-preparer agent can use
   GitHub for PR lookup/creation when the user explicitly requests it.

Atlassian OAuth authorizes access to Jira and Confluence with the signed-in
user's existing permissions. GitHub MCP uses GitHub's remote endpoint and the
VS Code host's supported authorization flow. Authentication is performed by
the MCP client, not by committing credentials to this repository.

## Agent tool grants

- `.github/agents/sdlc-requirements.agent.md` grants only
  `atlassian/getJiraIssue`, `atlassian/getConfluenceContent`, and
  `atlassian/searchConfluence` for source retrieval.
- `.github/agents/sdlc-pr-preparer.agent.md` grants only
  `github/search_pull_requests`, `github/pull_request_read`, and
  `github/create_pull_request` for PR lookup and explicitly requested creation.
  Merge and push tools are not granted.
- Other stage agents do not receive these external service tool grants unless
  their role needs them.

VS Code's [custom agent file reference](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference)
supports canonical qualified tool references and `<server name>/*` for all
tools from a server. This workspace uses individually qualified tools rather
than wildcards. If another host cannot honor these tool references, stop and
request approval before broadening a grant.

MCP server tool availability is not authorization to invoke every tool. Obtain
explicit user confirmation immediately before each external write-capable
call. Requirements discovery must not create or modify Jira/Confluence
issues/pages unless the user requests that specific action. PR creation,
merge, and push each require explicit authorization; do not infer it from a
prior request or access result. Follow VS Code's tool approval prompts and the
service account's least-privilege access.

## Troubleshooting

- If a server is missing, check that `.vscode/mcp.json` is present and valid,
  then restart/start the server from VS Code's MCP controls.
- If authentication fails or a source is inaccessible, reauthenticate or ask
  the user to provide the story text. Do not infer missing acceptance criteria.
- If an operation returns permission denied, report the exact service and
  action that failed; do not ask the user to paste a token into chat.
- If your client does not support the workspace MCP configuration, add the
  same official server URLs through that client's MCP settings and authenticate
  there.

## Official setup references

- [VS Code: Add and manage MCP servers](https://code.visualstudio.com/docs/agent-customization/mcp-servers)
- [Atlassian: Get started with the remote MCP server](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/)
- [GitHub: GitHub MCP Server](https://github.com/github/github-mcp-server)## Official setup references

- [VS Code: Add and manage MCP servers](https://code.visualstudio.com/docs/agent-customization/mcp-servers)
- [Atlassian: Get started with the remote MCP server](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/)
- [GitHub: GitHub MCP Server](https://github.com/github/github-mcp-server)
