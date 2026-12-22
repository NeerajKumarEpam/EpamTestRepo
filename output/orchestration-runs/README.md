# Orchestration Run Reports

The `agentic-sdlc` orchestrator creates one self-contained HTML report here for
each orchestration run, using `<source-key>-<YYYYMMDD-HHMMSS>.html` for Jira
tasks. If a path already exists, the orchestrator adds a numeric suffix rather
than overwriting it.

Each report is a management-demo artifact. It should be visual and concise, not
a plain text transcript. Include:

- hero summary with source, run ID, status, current phase, and approval state;
- pictorial pipeline, preferably an inline SVG timeline or flow;
- invoked-agent cards showing role, performed work, short output, artifact, and
  handoff input to the next agent;
- supporting parties such as hooks, session storage, state management, MCP
  endpoints/tool grants, validators, and human approval gates;
- artifact map linking to `output/` deliverables;
- decisions, blockers, limitations, and validation evidence.

Keep details short and crisp. Link to lifecycle artifacts for depth. Do not copy
raw Jira/Confluence bodies, raw local story text, credentials, authorization
headers, full transcripts, private environment values, or unnecessary
personal/customer/confidential information.
