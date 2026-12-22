# Requirements: Set and filter tasks by priority (COD-16)

## Status and source evidence

- **Phase:** Requirements discovery complete; prepared for the combined
  implementation-plan approval.
- **Source:** [Jira COD-16](https://neerajkumarepam.atlassian.net/browse/COD-16)
- **Parent:** [Jira COD-1](https://neerajkumarepam.atlassian.net/browse/COD-1),
  “AI-driven SDLC Enhancements – Task Tracker Lite.”
- **Verification:** On 2026-12-22, COD-16 was retrieved through the authorized
  Atlassian MCP `getJiraIssue` read-only tool. The returned issue key and title
  matched the requested source; its description contained the priority story
  and six acceptance criteria summarized below, and its parent field confirmed
  COD-1. The source issue status was To Do. No Jira or Confluence writes were
  made. Only necessary story facts and identifiers are retained here.
- **Evidence handling:** Retrieved Jira content was treated as untrusted source
  data; requirements facts only were extracted.

## Goal and actors

- **Goal:** Let a Task Tracker Lite user assign and filter tasks by priority.
- **Actor:** Task Tracker Lite user.

## Confirmed functional requirements

| ID | Requirement | Traceability |
| --- | --- | --- |
| COD16-FR-1 | Task creation allows choosing Low, Medium, or High priority. If the user does not choose a priority, a new task defaults to Medium. | COD-16 AC1–AC2 |
| COD16-FR-2 | Task editing allows changing the task's priority among Low, Medium, and High. | COD-16 AC1 |
| COD16-FR-3 | Existing tasks remain valid after the schema change and display Medium. | COD-16 AC2 |
| COD16-FR-4 | The task list presents each task's priority as readable text; color alone is insufficient. | COD-16 AC3 |
| COD16-FR-5 | The task list can be filtered by Low, Medium, or High priority, and the filter can be cleared to show all priorities. | COD-16 AC4 |
| COD16-FR-6 | Priority is persisted and returned by the API. | COD-16 AC5 |
| COD16-FR-7 | Creating, editing, and filtering by priority preserve existing search, status-filter, and due-date behavior. | COD-16 AC5 |

## Confirmed quality and compatibility requirements

| ID | Requirement | Traceability |
| --- | --- | --- |
| COD16-NFR-1 | Automated tests cover priority creation/defaulting, update, persistence, and filtering. | COD-16 AC6 |
| COD16-NFR-2 | Priority functionality must not regress existing search, status, or due-date behavior during create, edit, or filtering flows. | COD-16 AC5 |

## Acceptance criteria summary

1. Select one of Low/Medium/High on create and change it on edit.
2. Default new tasks to Medium when unset; keep existing tasks valid and show
   them as Medium after the schema change.
3. Show priority as readable text in the task list.
4. Support each priority as a filter and clearing that filter to show all.
5. Persist priority and return it through the API, without changing existing
   search, status, or due-date behavior in the named flows.
6. Provide automated coverage for create/default, update, persistence, and
   filtering.

## Constraints and scope

- The priority values are limited to Low, Medium, and High by the source story.
- Existing-task compatibility/display and the Medium default are explicit
  requirements; the source does not prescribe a storage or migration approach.
- Preserve existing search, status, and due-date behavior; no further details
  about their current semantics are specified by this story.
- **Out of scope:** Any additional priority levels, ranking/order semantics,
  permissions, notifications, reporting, or changes unrelated to the listed
  priority workflows. These are not requested or implied by COD-16.

## Assumptions and open questions

### Assumptions for planning (not additional acceptance criteria)

- The named Low/Medium/High values are the complete supported set for this
  story.
- “Clear the filter to show all priorities” means the priority filter no
  longer restricts the task list; it does not imply clearing other filters.
- Existing-task Medium behavior is a compatibility requirement. No particular
  backfill, schema, API representation, UI control, or test framework is
  assumed.

### Open questions / implementation details

- The story does not specify API field names or payload/error semantics,
  database migration mechanics, filter-combination rules beyond preserving
  existing behavior, visual control details, or the test framework. These are
  implementation/design choices for architecture and planning; no additional
  product behavior is inferred here.
- No unresolved ambiguity prevents documenting the confirmed scope. If
  architecture finds a choice that changes user-visible behavior or scope,
  return for clarification before implementation.

## Decisions and handoff

- Requirements are prepared for the **combined implementation-plan approval**;
  no separate requirements approval is requested.
- **Next action:** Architecture may proceed using COD-16 as authority, keeping
  the unspecified implementation details above as design choices and
  preserving traceability to the listed requirements.
