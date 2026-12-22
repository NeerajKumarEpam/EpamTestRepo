# Orchestrator Runtime Logs

The `agentic-sdlc` orchestrator creates one JSONL file here for each run, using
`<source-key>-<YYYYMMDD-HHMMSS>.jsonl` for Jira tasks. If a path already
exists, the orchestrator adds a numeric suffix rather than overwriting it.

Each line is a compact, sanitized JSON object with these fields:

- `timestamp`
- `runId`
- `source`
- `phase`
- `event`
- `actor`
- `summary`
- `inputs`
- `outputs`
- `next`
- `evidence`

Log run start, source retrieval, specialist invocation/result, handoff, human
gate, validation result, blocker, external-action decision, and completion.

Do not store credentials, authorization headers, raw source documents, full
transcripts, private environment values, machine-specific absolute paths, or
unnecessary personal/customer/confidential information.
