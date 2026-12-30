# SDLC Session Continuity

Use these files to resume an interrupted workflow without treating chat history
as authoritative. They are a concise handoff aid, not a substitute for the
selected source story, approved lifecycle artifacts in `output/`, or explicit
human approval.

## Files

- `active-session.json` records the latest verified phase, source, blockers,
  approvals, and validation evidence. Keep it factual and update it when the
  active phase changes.
- `checkpoint.md` is an append-only chronological handoff log. Add a new entry
  to correct or supersede earlier information; do not erase prior evidence.
- `plan-approval.json` is written only by the `UserPromptSubmit` hook when the user replies `approve` while the plan is not yet approved. Agents cannot write it, and it is not a substitute for the approval record in `output/impl-plan.md`.
- `runs/*.jsonl` stores one sanitized runtime log per orchestrator run. Each
  line is a compact JSON object for a run event, agent invocation/result,
  handoff, approval gate, validation result, blocker, or completion.

## Resume protocol

1. Read the selected Jira issue, Confluence page, or local story source and
   the relevant `output/` artifacts. Confirm they match the requested work.
2. Verify phase status and approvals from canonical artifacts or explicit user
   confirmation. Session state alone never authorizes implementation,
   external writes, deployment, PR creation, or merge.
3. If the source, approval, or phase is unclear, stop and ask the user rather
   than infer it from an old checkpoint.
4. After a phase or handoff, update the run log and visual HTML report, then
   record only verified outcomes, exact validation evidence, blockers, and the
   next action.

Do not store secrets, credentials, authorization headers, full transcripts,
raw source documents, unnecessary personal data, or machine-specific absolute
paths. Never claim a test, external update, approval, or deployment succeeded
without evidence.
