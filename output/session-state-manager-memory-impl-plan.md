# Implementation Plan: Retrieval-only Approval Memory

## Status, approvals, and scope

**Status: The original plan was approved by the user on 2026-12-21 for
implementation within its scope, subject to the required pre-implementation
gates and separate environment-action authorizations. The user approved the
preflight-driven revision on 2026-12-21. No implementation may begin until
the mandatory technical gates pass and any remaining environment-action
authorizations are obtained.

The user approved the architecture on 2026-12-21 for revision of this plan
only. The original plan was separately approved on 2026-12-21. The user
subsequently selected preparation of a PostgreSQL boundary amendment that
permits `NT AUTHORITY\NetworkService` on the database directory only and
retains loopback-only access, then approved the architecture and plan
amendments on 2026-12-21. The user separately authorized the listener/ACL
configuration check and service restart; those changes have been applied and
verified. The user has since separately authorized local PostgreSQL
authentication testing, pgvector v1.0.0 installation/verification, and
migration-recovery tests on a disposable local database. These are preflight
actions only; application database creation, application migrations, and
implementation remain unauthorized.

- Requirements: approved retrieval-only addendum, **PSM-ADD-FR-1–5** and
  **PSM-ADD-NFR-1–3**, in
  [`session-state-manager-requirements.md`](./session-state-manager-requirements.md).
- Architecture: approved retrieval-only addendum and approved preflight-driven
  PostgreSQL boundary amendment in
  [`session-state-manager-architecture.md`](./session-state-manager-architecture.md).
- Design review: initial findings and follow-up reviews, including FUP-ADD-4,
  which was resolved at architecture/preflight level with a documented
  residual shared-service-identity risk in
  [`session-state-manager-design-review.md`](./session-state-manager-design-review.md).
- This is a separate additive plan. Preserve the approved
  [`session-state-manager-impl-plan.md`](./session-state-manager-impl-plan.md),
  its implementation authorization, the baseline requirements/architecture/
  review, COD-15, and all baseline manager behavior and approval semantics.
  Do not implement COD-15 or change Task Tracker Lite runtime.

**Scope:** one developer on Windows with Node.js 18+, using a developer-managed
native local PostgreSQL+pgvector service and verified local embeddings. Memory
is explicit, read-only retrieval context, never approval authority. Fresh human
approval remains required for every gate/action. No automatic memory injection,
hosted/shared service, deployment, external provisioning, application-managed
backups, or Jira/Confluence writes.

**Hard boundary:** plan approval and the PostgreSQL boundary amendment alone
do not authorize environment mutations. The user separately authorized the
local authentication check, pgvector v1.0.0 installation/verification, and
disposable-database migration-recovery tests. Keep these strictly within
preflight scope. No application database creation, application migration, or
memory implementation is authorized. Any additional local environment
mutation continues to require separate explicit authorization.

**Scope clarification:** the approved memory architecture explicitly requires
post-commit capture in the same `approve` CLI invocation and separate
approval/memory results. Accordingly, a narrowly scoped additive change to
`scripts/session-state-manager/cli.js`, with focused tests, is authorized by
that architecture and is included in MEM-IP-10. This is not an unrelated
baseline change. Preserve the existing approval authority, gate eligibility
and state model, existing JSON keys and values, and baseline behavior; memory
must run only after durable approval and must never affect its validity.
Implementation remains blocked on the technical preflight gates above. No
unresolved scope blocker remains for the CLI integration.

## Architecture constraints to preserve

- Memory content is strictly limited to **five fields**: source issue key,
  gate, approval timestamp, evidence reference, and short sanitized rationale.
  Exclude approver identity, secrets, raw evidence/documents, issue bodies,
  unnecessary personal/customer/confidential content, and hidden old rationale.
  Evidence reference is never fetched or embedded.
- Capture is optional and post-commit, only after the existing approval command
  durably records a fresh explicit human approval. Capture/index failures never
  undo, invalidate, or block that approval. Retry, status, and search never
  re-enter approval.
- Outbox envelopes are immutable, checksummed, atomically written and bound to
  event ID plus approval-artifact reference/digest and permitted payload.
  Retry/delete/correction serialize; conflicting payloads fail closed.
  Content-free tombstones prevent replay and remain until database and outbox
  absence are verified. Ambiguous/corrupt state requires human recovery.
- Search is explicit/read-only, returns no more than five results, escapes
  control characters/markup as plain-text JSON, labels each result
  `HISTORICAL CONTEXT - NOT AN APPROVAL`, and is never automatically injected
  into prompts/tool arguments or connected to approval/eligibility logic.
- `approve` preserves current JSON keys/values and adds `approvalStatus:
  "recorded"` plus separate memory status (`skipped`, `pending`, `indexed`, or
  `failed`) only after durable approval. Exit 0 after durable approval even if
  memory fails; exit 2 for usage errors and 1 for other pre-commit failures.
  Read-only `memory-status` emits the approved version-1 JSON contract and
  stable sorted error codes; exit 0 if a report is emitted (including unhealthy
  states), 2 for invalid usage, 1 if a valid report cannot be produced. It
  performs no retry, migration, repair, or deletion and discloses no event IDs,
  artifact paths/digests, memory content, or connection details.
- Initial migrations preflight capabilities and use one transaction-scoped
  advisory lock and transactional DDL plus migration ledger. On restart,
  matching ledger/schema is complete; no ledger and no application objects is
  retryable; partial/unexpected/incompatible state is read-only recovery
  required. Never drop/reset data. No application-managed backups.
- Windows ACLs must be verified. The approved amendment permits
  `NT AUTHORITY\NetworkService` only on the PostgreSQL data directory, with
  least effective access needed for the service; the outbox and model files
  remain restricted to the current user, SYSTEM, and administrators. The
  database must be authenticated and loopback-only. This amendment is
  approved; listener/ACL and password-based local authentication are verified.
  pgvector v1.0.0 creation and vector operations passed in the authorized
  disposable database. No payload/query/rationale logging or telemetry.
- Do not change baseline manager scope, gate eligibility or state model,
  approval authority/artifact semantics, COD-15, or existing plan
  authorization. The architecture-authorized post-commit `approve` integration
  is an isolated additive memory feature in the existing CLI; preserve its
  current approval behavior and JSON keys/values, adding only the specified
  separate approval/memory results after durable commit.

## Pre-implementation gates and unresolved blockers

These are mandatory evidence gates before implementation. The user has
separately authorized local runtime setup and the approved PostgreSQL
listener/ACL configuration; application database creation and migrations are
not authorized. Any further environment mutation requires separate explicit
authorization. If a candidate cannot be verified, keep memory disabled; do
not substitute a remote service or relax the architecture.

1. **Embedding package/model gate (MEM-IP-1):** select and pin exact package
   version and model revision; verify supported license, artifact hashes,
   provenance, Node 18+/Windows compatibility, resource requirements, and
   offline inference with remote model access disabled and no fallback. The
   user authorized `@huggingface/transformers@4.3.2` and the standard model
   file for local verification; do not acquire a different version or model
   variant without authorization.
2. **Native PostgreSQL/pgvector gate (MEM-IP-2):** verify a supported Windows
   native distribution and exact PostgreSQL/pgvector versions, extension
   compatibility, loopback-only binding, authenticated local access, and data
   directory handling. The user authorized EDB PostgreSQL 18.7 local service
   setup and Visual C++ build-tools installation to build/install pgvector
   v1.0.0. Application database creation and migrations are not authorized.
3. **ACL and recovery gate (MEM-IP-3):** establish and test Windows ACL
   verification for outbox, model directory, and database files; the approved
   policy permits the PostgreSQL service identity only on database files,
   while outbox/model access remains limited to the current user, SYSTEM, and
   administrators. Confirm effective permissions and fail-closed behavior.
   Verify advisory-lock/transactional migration support and read-only interrupted
   migration recovery on a disposable local database only after separate
   setup authorization. Never reset/drop data.
4. **Implementation readiness checkpoint:** review MEM-IP-1–3 evidence and
   record any incompatibility. If the plan is approved and the gates pass,
   proceed within its approved scope; if a technical choice or scope must
   change, stop and obtain approval of a revised plan before coding. The
   additive `approve` CLI integration is already within the approved
   architecture and is not a scope blocker. No gate or prior approval is
   satisfied by memory or by approval of another task.

## Current preflight observations

The observations below include completed checks and unresolved blockers; task
statuses are summarized in the implementation table.

- Local host check: Node.js `v24.19.0` is present; Docker was not found.
  Under separate user authorization, the official Node.js `v18.20.8` Windows
  x64 ZIP was downloaded to a per-user temporary directory and matched its
  published SHA-256
  `1a1e40260a6facba83636e4cd0ba01eb5bd1386896824b36645afba44857384a`.
  The binary ran directly without changing PATH or replacing Node 24. Node 18
  is EOL; this runtime was used only for compatibility testing, not as a
  production recommendation, and the temporary runtime directory was removed
  after the test.
- The [npm registry metadata for
  `@huggingface/transformers@4.3.2`](https://registry.npmjs.org/@huggingface%2ftransformers/4.3.2)
  reports Apache-2.0 and SHA-512 integrity
  `V3+dqf3iWlRYJ9I9GreM3zGQd0lAXnnoPeddmkOQYWAEE4l/+Fi6p7tx/qVUJlKQgLXGim2W76rTOzz+eC0i7g==`;
  it does not declare a Node engine range. Its metadata lists
  `onnxruntime-node@1.30.0`. The [ONNX Runtime Node package metadata](https://registry.npmjs.org/onnxruntime-node/1.30.0)
  lists `win32` and N-API 6 support. The package was
  installed under the previously authorized exact-version approval. The
  standard model at the pinned revision was downloaded outside the repository;
  its 90,387,606-byte ONNX file matched the published SHA-256, and supporting
  tokenizer/config files matched their Git blob hashes. ACLs were checked for
  the model directory. An isolated Node 24.19.0 inference smoke test returned
  `[1,384]` with remote loading disabled, `hfToken = null`, and HTTP(S)/fetch
  blocked; it recorded zero network attempts. A Node 18.20.8 offline smoke test
  using the same pinned local model and package returned `[1,384]` in 954 ms,
  with HTTP(S)/fetch blocked, an empty process `HF_TOKEN`, `env.hfToken = null`,
  zero network attempts, and 206,434,304 bytes RSS after inference. This
  verifies the tested feature-extraction path on Node 18.20.8; it is not a
  full manager integration test. The
  [Transformers.js environment docs](https://huggingface.co/docs/transformers.js/en/api/env)
  support `allowRemoteModels: false` and a local model path, and note that
  `HF_TOKEN` may be inherited and sent to Hugging Face requests; implementation
  must explicitly set `hfToken: null`.
- The [model card](https://huggingface.co/Xenova/all-MiniLM-L6-v2) and
  [model API metadata](https://huggingface.co/api/models/Xenova/all-MiniLM-L6-v2?blobs=true)
  report Apache-2.0, 384-dimensional output, and revision
  `751bff37182d3f1213fa05d7196b954e230abad9`. The default ONNX file is
  90,387,606 bytes with reported SHA-256
  `759c3cd2b7fe7e93933ad23c4c9181b7396442a2ed746ec7c1d46192c469c46e`;
  the downloaded file matched that hash as noted above. An int8 variant is
  22,972,370 bytes with reported SHA-256
  `afdb6f1a0e45b715d0bb9b11772f032c399babd23bfc31fed1c170afc848bdb1`.
  The int8 variant was not acquired or tested.
- The [pgvector README](https://github.com/pgvector/pgvector) documents
  PostgreSQL 15+ and native Windows build instructions using Visual Studio C++
  support and `nmake`. The user authorized EDB PostgreSQL 18.7, Visual C++
  build tools, and pgvector v1.0.0 for local verification.
- Visual Studio Build Tools 2022 version 17.14.47 and MSVC toolset
  14.44.35207 are present; `vswhere` located the x64/x86 toolset and
  `vcvars64.bat`/`nmake` are available. After separate authorization, the
  Windows SDK package `Microsoft.WindowsSDK.10.0.26100` version
  `10.0.26100.7705` was installed successfully with:

  ```powershell
  winget install --id Microsoft.WindowsSDK.10.0.26100 --exact --version 10.0.26100.7705 --scope machine --accept-package-agreements --accept-source-agreements --silent
  ```

  `corecrt.h` is present under
  `C:\Program Files (x86)\Windows Kits\10\Include\10.0.26100.0\ucrt`.
  The official pgvector `v1.0.0` tag resolved to commit
  `5ffa949c3f286ec8fe3b37ec4c17dd24d2522afc`. With `PGROOT` set to PostgreSQL
  18, `nmake /F Makefile.win` succeeded and produced `vector.dll` with SHA-256
  `045DFD8CD0EE6C11FDCC83ADC74912627F0C4C2BD8B81B286930CF4C10F274D7`.
  Separately authorized elevated `nmake /F Makefile.win install` completed
  with exit code 0. The installed DLL hash matches the build; the extension
  control file declares default version `1.0.0`, the base SQL file is present,
  and 43 extension SQL files were installed. `CREATE EXTENSION` succeeded in
  the authorized disposable database, and vector dimension/distance operations
  returned the expected results. The separate Visual Studio Professional
  update remains paused; it was not resumed or changed.
- EDB PostgreSQL 18.7-4 is installed and the `postgresql-x64-18` service is
  running automatically as `NT AUTHORITY\NetworkService`. The installation
  initially used `listen_addresses = '*'`; after approval of the architecture
  and plan revision and separate authorization, it was changed to `localhost`
  and the user restarted the service. Verification found only IPv4/IPv6
  loopback listeners and `pg_isready` accepts connections on both.
  `pg_hba.conf` uses SCRAM-SHA-256 for local and loopback host connections.
  A recursive ACL inspection of 1,003 database-directory objects had no read
  failures and found only the current user, SYSTEM, Administrators,
  NetworkService, and CREATOR OWNER; the root CREATOR OWNER ACE is inherit-only.
  `pg_isready` accepts loopback connections. Initial authentication attempts
  failed while the passfile was absent or held a rejected credential. After
  the user reported readiness, the expected `pgpass.conf` was present, owned
  by the current user, and had no inherited or non-user ACL entries; its
  contents were not displayed. A connection to the `postgres` database as
  `postgres` succeeded. The metadata query verified PostgreSQL 18.7,
  `listen_addresses=localhost`, available pgvector version `1.0.0`,
  superuser access, and zero loaded host `trust` rules. The four loaded host
  authentication rules are limited to `127.0.0.1` and `::1` and use
  SCRAM-SHA-256. A uniquely named disposable database was created, but the
  next psql connection to it failed with `fe_sendauth: no password supplied`;
  this indicates the passfile did not match that database connection. The
  exact disposable database was then dropped. No password value was logged.
  The user selected the least-privilege follow-up: a database-specific
  passfile entry for `ssm_preflight_20261221_memip2`. The exact database was
  created for the authorized test and then dropped after the passfile match
  failed. A protected, in-memory parse of the passfile (never displaying the
  password field) found only the valid host/port/database/user match
  `127.0.0.1:5432:postgres:postgres`; no entry matches the exact disposable
  database. After the user reported adding the selected exact entry, a
  permissions-only check found the file owner had changed to
  `BUILTIN\Administrators` and all ACEs were inherited (`SYSTEM`,
  `Administrators`, and the current user). The file contents were not read,
  and no authentication or database creation was attempted after this ACL
  failure. The user then removed inheritance and granted Modify to the current
  user. A subsequent ACL check verified owner `AzureAD\NeerajKumar3` and the
  sole explicit ACE `Modify, Synchronize` for that user. A protected,
  in-memory parse (password field omitted) still found only the
  `127.0.0.1:5432:postgres:postgres` row; the exact disposable-database row is
  absent. No database connection was attempted after that check. The user
  authorized pgvector v1.0.0 installation/verification and disposable-database
  migration-recovery tests. No application database has been created and no
  application migrations have run.

  **Latest verified preflight (2026-12-21):** The user confirmed the exact
  database-specific passfile row was saved. A protected check found exactly one
  matching row, valid format, current-user ownership, and one non-inherited
  current-user Modify ACE; the password was never displayed. Authenticated
  metadata returned `postgres|postgres|18.7|localhost|1.0.0`. In the authorized
  disposable database, `CREATE EXTENSION vector` succeeded; vector dimension
  and distance returned `3` and `1`. Transactional DDL rollback left no
  application schema objects; a committed matching ledger/schema pair was
  observable together. Read-only inspection classified an empty state as
  retryable and partial/checksum-mismatch states as `recovery-required`,
  leaving their objects and ledger unchanged. A competing transaction could
  not acquire the held transaction-scoped advisory lock; it was available
  after commit. The exact disposable database was dropped and confirmed absent.
  MEM-IP-2 and MEM-IP-3 preflight checks pass. These were capability/state
  simulations, not tests of an application migration runner, which does not
  exist yet; implementation and full integration coverage remain pending.
  No application database, application migration, or memory implementation
  has been created or run.

On 2026-12-21, the user approved the preflight-driven architecture/plan
amendment allowing `NT AUTHORITY\NetworkService` only on the PostgreSQL data
directory, retaining strict outbox/model ACLs, and binding PostgreSQL to
localhost. The user separately authorized the listener/ACL check and service
restart, which have been completed. The user later authorized local
authentication testing, pgvector v1.0.0 installation/verification, and
disposable-database migration-recovery tests. This does not authorize creating
an application database, running application migrations, or implementing
memory.

On 2026-12-21, the user authorized installing `@huggingface/transformers@4.3.2`
and downloading the standard `onnx/model.onnx` at revision
`751bff37182d3f1213fa05d7196b954e230abad9` for local offline verification.
The user also authorized EDB PostgreSQL 18.7 local service setup plus Visual
C++ build-tools installation to compile/install pgvector v1.0.0. The package,
model, Build Tools, MSVC toolset, Windows SDK, installed pgvector files, and
PostgreSQL service are now present as described above. Node 18.20.8 offline
inference verification has passed. MEM-IP-2 and MEM-IP-3 preflight checks have
since passed as recorded above. The paused Visual Studio Professional update
has not been resumed.

## Dependency-ordered tasks

Implementation task statuses begin **Pending**; MEM-IP-0 is **Done** after
plan approval. Statuses are changed only after task activity and evidence are
reviewed. Requirements links refer only to the approved addendum unless
explicitly marked as a baseline boundary.

| ID / priority | Task, exact planned validation, and completion evidence | Prerequisites / blockers | Requirement traceability | Affected files/components (planned) | Status |
|---|---|---|---|---|---|
| MEM-IP-0 / P0 | **Plan approval checkpoint.** Obtain explicit approval of this separate plan before any implementation. Evidence: user approval recorded on 2026-12-21. | Complete. Technical preflight MEM-IP-1–3 passed; MEM-IP-4 still awaits fresh user approval before code changes. | All PSM-ADD; preserve baseline approval gates. | This plan; `output/README.md` index only. | Done |
| MEM-IP-1 / P0 | **Embedding preflight.** Before enabling memory, document exact package version, model revision, license, artifact hashes, provenance, Windows/Node 18+ compatibility, resource use, and local-only path/configuration. Validate inference with network unavailable, remote model loading disabled, and no fallback; verify no content/token outbound. Exact validation: inspect package/model metadata and hashes; run a pinned-model smoke/inference test under an offline network boundary and Windows Node 18+; capture outbound-network evidence and measured resource results. Do not acquire/install/download until separate authorization. | MEM-IP-0 approval to implement plus separate authorization for any acquisition/install/network-boundary test requiring environment changes. Candidate/version/license/hash and offline Windows behavior are blockers until evidenced. Failure means feature remains disabled. | PSM-ADD-NFR-2, PSM-ADD-NFR-3; PSM-ADD-FR-3. | Model/runtime adapter; pinned dependency metadata in `package.json`/lockfile only if separately authorized; model directory outside repository; verification artifact. | Done — pinned package/model verified; offline Node 24 and Node 18.20.8 inference passed with zero network attempts and measured RSS |
| MEM-IP-2 / P0 | **Database host preflight.** Establish the supported native Windows PostgreSQL distribution and exact server/pgvector versions, extension availability/version, loopback binding, authenticated local access, and safe credential handling. Exact validation: record authoritative version/support evidence; verify server/extension versions and binding/auth configuration on the developer-managed local instance. No hosted/shared endpoint. | MEM-IP-0 and separate explicit authorization before install/setup/start/database creation. PostgreSQL 18.7, loopback binding, loaded SCRAM-only host rules, pgvector v1.0.0 extension creation/vector operations, database-matched authentication, and current-user-only passfile ACL are verified. | PSM-ADD-NFR-1; PSM-ADD-NFR-2. | PostgreSQL/pgvector adapter configuration; local service only; verification artifact. | Done — authenticated local access and pgvector operations verified in authorized disposable database |
| MEM-IP-3 / P0 | **ACL and migration-recovery preflight.** Verify restricted Windows ACLs on the outbox and model directory (current user, SYSTEM, administrators); the approved policy permits NetworkService only on database files. Verify effective permissions, CREATOR OWNER inheritance, and fail-closed behavior. Verify transactional DDL/advisory-lock support, capability preflight, and read-only interrupted-migration recovery on a disposable local database. Exact validation: inspect effective ACLs; inject interruption at migration transaction boundaries, restart, and confirm matching ledger/schema is complete, empty/no-app-objects is retryable, and partial/mismatch reports recovery-required without writes, drop, or reset. | MEM-IP-0; revised architecture/plan approved and configuration check completed. Depends on MEM-IP-2. Database ACL identities were checked across 1,003 objects. The authorized disposable-database preflight verified transactional rollback/commit, empty retryable state, read-only partial/checksum mismatch classification, no-write behavior, and transaction-scoped advisory-lock serialization/release. | PSM-ADD-NFR-1–2; PSM-ADD-FR-5. | Outbox ACL adapter; database connection/migration code; disposable local PG+pgvector test fixture; verification artifact. | Done — preflight capabilities and recovery-state simulations passed; application migration-runner tests remain planned under MEM-IP-15 |
| MEM-IP-4 / P0 | **Implementation readiness checkpoint.** Review MEM-IP-1–3 evidence and record any incompatibility. If the plan is approved and the gates pass, proceed within its approved scope; if a technical choice or scope must change, stop and obtain approval of a revised plan before coding. Separately obtain any still-needed authorization for dependency/model installation or local DB setup before those actions. | MEM-IP-1–3 must pass. Any failed gate blocks implementation of the affected capability; no silent workaround. | All PSM-ADD; PSM-NFR-2 and unchanged baseline approval rules. | Readiness evidence and this plan; no source changes until fresh user approval to begin implementation. | Pending — preflight passed; user requested pause; do not start without explicit approval |
| MEM-IP-5 / P1 | Define and implement strict content/input contracts and the isolated memory module boundary: exactly five permitted fields; validate issue key, lifecycle gate, UTC timestamp, evidence reference 1–300 printable characters, rationale <=500 sanitized characters; require preview and no-secrets attestation. Evidence: unit tests reject extra fields, approver identity, raw source/evidence, invalid bounds/encoding, evidence fetch, and evidence-reference embedding; prove allowed payload only. | MEM-IP-4; MEM-IP-1/2 gates passed for enabled backend. Must not alter baseline state schema or gate semantics. | PSM-ADD-FR-3–4; PSM-ADD-NFR-2–3. | New `scripts/session-state-manager/memory/validation.js`, `content.js`; `tests/session-state-manager/memory-validation.test.js`. | Pending |
| MEM-IP-6 / P1 | Implement per-user outbox storage, ACL verification, immutable deterministic envelope/checksum, random event ID, artifact path/digest provenance, same-directory temp write/flush/atomic rename, and fail-closed ambiguous/corrupt handling. Evidence: focused tests for crash points, bad checksum, altered same-ID payload, artifact digest mismatch, unsafe ACL, and unvalidated temp files; assert no payload logging and no automatic cleanup/replay of ambiguity. | MEM-IP-5; MEM-IP-3 ACL method verified. | PSM-ADD-FR-3–4; PSM-ADD-NFR-1–2. | New `memory/outbox.js`, `memory/lock.js`, `memory/paths.js`; tests `memory-outbox.test.js`; per-user local application-data directory only. | Pending |
| MEM-IP-7 / P1 | Implement exclusive retry/delete/correction locking and content-free tombstone lifecycle. Retry validates referenced approval-artifact digest (not replaceable current-state approval); identical event is idempotent; altered content conflicts. Tombstones remain until DB and outbox absence verified; stale locks require human verification/confirmation, never expiry/auto-removal. Evidence: multi-process race/fault tests across each write/delete/restart point; prove no tombstoned event reaches embedding/insert and no deleted item resurrects. | MEM-IP-6 and MEM-IP-8 database transaction interface. | PSM-ADD-FR-4–5; PSM-ADD-NFR-2. | `memory/outbox.js`, `memory/lock.js`, `memory/tombstones.js`; `memory-lifecycle.test.js`. | Pending |
| MEM-IP-8 / P1 | Implement local PostgreSQL+pgvector adapter and versioned initial migration: compatibility/capability preflight before DDL; transaction-scoped advisory lock; extension, schema, table/index and migration ledger in one transaction; only five content fields plus technical event ID/vector; model metadata in schema metadata; no nontransactional initial steps. Add read-only recovery inspection and fail-closed mismatch behavior. Evidence: disposable local integration test of migration/idempotence/ledger/checksum, transaction rollback, interruption/restart branches and version mismatch; confirm no drop/reset or app-managed backups. | MEM-IP-2/3/4; separately authorized local DB setup required. Blocks indexing/search integration. | PSM-ADD-FR-3; PSM-ADD-NFR-1–2. | New `memory/postgres.js`, `memory/migrations/001_*.sql`, migration runner, `tests/session-state-manager/memory-postgres.integration.test.js`. | Pending |
| MEM-IP-9 / P1 | Implement verified local embedding adapter using only issue key, gate and sanitized rationale; exclude evidence reference, event/artifact metadata and other fields. Lock exact package/model versions from MEM-IP-1; remote loading disabled and no network fallback. Evidence: deterministic input-contract tests plus offline Windows integration showing verified local artifact/hash, inference success with network unavailable, no outbound requests/fallback, and explicit unavailable result if verification fails. | MEM-IP-1 and MEM-IP-5; separately authorized package/model acquisition/install. | PSM-ADD-NFR-2–3; PSM-ADD-FR-3. | New `memory/embedding.js`; `tests/session-state-manager/memory-embedding.test.js`; approved local model path outside repo. | Pending |
| MEM-IP-10 / P1 | Implement the architecture-required post-commit optional capture in the **same existing `approve` CLI invocation**, plus the exact separate approval/memory result contract. Run capture only after fresh human approval and the existing approval artifact/state write are durable; support optional rationale preview/attestation; contain capture failures; preserve existing JSON keys/values, approval authority, eligibility/state model, and baseline behavior; add `approvalStatus: "recorded"` and separate memory status only after commit; use the approved status enum/stable error codes and exit mapping (0 after durable approval, including memory failure; 2 usage; 1 other pre-commit failure). Add focused integration tests injecting failures before approval commit and at prompt/model/outbox/DB after commit. Assert the existing result contract is preserved and approval/memory outcomes remain independent; memory cannot duplicate/alter approval or affect eligibility/gate state; retry never invokes approval. | MEM-IP-5–9; memory capture dependencies available. **No CLI scope blocker:** this additive integration is explicitly required by the approved architecture. Still blocked from execution until MEM-IP-0 and MEM-IP-4 authorize implementation and applicable environment-action gates are separately authorized. | PSM-ADD-FR-2–4; PSM-ADD-NFR-2; baseline PSM-NFR-2. | Narrowly scoped additive `scripts/session-state-manager/cli.js` integration; new `scripts/session-state-manager/memory/capture.js`; focused `tests/session-state-manager/memory-approve-integration.test.js`. Do not change baseline gate authority/eligibility/state model, existing JSON keys/values, approved baseline plan, requirements, or COD-15. | Pending |
| MEM-IP-11 / P1 | Implement explicit read-only search: validate query, local embed, read-only DB query, max five results, escaped JSON plain text, fixed `HISTORICAL CONTEXT - NOT AN APPROVAL` label, displayed five fields only; no prompt/tool injection. Evidence: tests for zero/one/five/six matches, adversarial markup/control chars, output escaping, read-only DB role/query, unavailable local model/database, and proof results cannot reach `hasApproval`, approval verification, phase/queue/scheduler logic. | MEM-IP-8–9; MEM-IP-5. No automatic retrieval/injection consumer. | PSM-ADD-FR-1–3; PSM-ADD-NFR-2–3. | New `memory/search.js`; additive command registration in `cli.js`; `memory-search.test.js`. | Pending |
| MEM-IP-12 / P1 | Implement explicit selection and confirmation for correction/deletion. Correct only allowed fields and recompute locally, or delete; no hidden old rationale. Coordinate DB row/outbox/tombstone under lock; unavailable DB leaves tombstone and reports partial/pending; never claim deletion until both locations verified absent. Evidence: focused tests for corrected values, old rationale absent, DB/outbox partial failures, tombstone restart, concurrent retry/delete and ambiguous operation. | MEM-IP-7–9. | PSM-ADD-FR-5; PSM-ADD-FR-3; PSM-ADD-NFR-2. | New `memory/mutations.js`; additive CLI commands; `memory-mutations.test.js`. | Pending |
| MEM-IP-13 / P1 | Implement read-only `memory-status` exact v1 schema/state/exit contract. Includes state `ready`, `pending`, `deletion-pending`, `unavailable`, `recovery-required`; database/model/migration enums; known integer or unknown null counts; sorted stable symbolic error codes; no sensitive identifiers/content/connection details; never retry/migrate/repair/delete. Evidence: schema tests for every state, no-pending, partial/ambiguous, unknown counts, stable sorting/redaction and exit codes; instrument adapters to prove read-only behavior. | MEM-IP-6–9, MEM-IP-12. | PSM-ADD-FR-1–2, PSM-ADD-FR-4–5; PSM-ADD-NFR-1–3. | New `memory/status.js`; additive CLI command; `memory-status.test.js`. | Pending |
| MEM-IP-14 / P1 | Complete memory focused test suite, including no-memory baseline regressions. Run exact commands: `node --test tests/session-state-manager/memory-*.test.js` and `node --test tests/session-state-manager/*.test.js`. Evidence: captured results; baseline tests pass unchanged; memory cannot affect approval verification or eligibility with absent/present/adversarial records; no test uses hosted/shared service. | MEM-IP-5–13. PostgreSQL/model integration tests require their separately authorized local fixtures. | All PSM-ADD; baseline PSM-NFR-2. | `tests/session-state-manager/memory-*.test.js`; existing baseline tests unchanged. | Pending |
| MEM-IP-15 / P1 | Run PostgreSQL+pgvector integration and recovery suite on a disposable authorized local database: migrations, vector search, idempotency, correction/deletion, concurrent retry/delete, tombstones, crash/restart and ambiguous commit. Verify loopback/auth and no external connection; no database reset/drop. Evidence: exact command and logs with secrets/content redacted; all cases pass or blocker recorded. | MEM-IP-8, MEM-IP-14; separate explicit DB setup/use authorization. | PSM-ADD-FR-1, PSM-ADD-FR-3–5; PSM-ADD-NFR-1–2. | `tests/session-state-manager/memory-postgres.integration.test.js`; disposable local DB only. | Pending |
| MEM-IP-16 / P1 | Security/privacy review: strict five-field boundary across outbox/DB/vector/logs/output; ACLs; local-only model/network boundary; connection secrecy; SQL parameterization/read-only search; path/input safety; locking/tombstones; no gate authority/injection; fail-closed migration/recovery. Evidence: adversarial tests and reviewed diff/checklist; resolve all blocking findings before release. | MEM-IP-5–15. | All PSM-ADD; baseline PSM-NFR-2 and COD-15 boundary. | All memory changes; focused security tests/review record. | Pending |
| MEM-IP-17 / P2 | Update only memory-specific operator/verification documentation and `output/README.md` index as needed after approval. Document local prerequisites, authorization boundaries, status/search/correction/deletion commands, recovery, no backups, no auto-injection, and no hosted service. Check relative links and verify baseline plan/requirements/architecture/design review and COD-15 artifacts unchanged. Record only checks actually run. | MEM-IP-14–16; implementation approval. | All PSM-ADD; baseline unchanged. | `output/session-state-manager-memory-operator.md`, `output/session-state-manager-memory-verification.md`, `output/README.md`; no existing baseline plan edits. | Pending |
| MEM-IP-18 / P2 | Conduct independent focused code review and security review of final diff; review requirements traceability, approval-result compatibility, privacy, failure recovery, tests, dependencies/license/hash, Windows behavior and all explicit boundaries. Resolve blockers and obtain fresh human approval at the release gate; memory or review status is never approval. | MEM-IP-14–17. | All PSM-ADD; PSM-NFR-2. | Final memory diff and review evidence. | Pending |
| MEM-IP-19 / P2 | Prepare local memory-specific changelog and PR description from verified evidence. No PR creation/publication, push, merge, Jira/Confluence write, external service, or deployment. | MEM-IP-18 and fresh human release approval. | All PSM-ADD; preserve baseline plan authorization unchanged. | `output/session-state-manager-memory-changelog.md`, `output/session-state-manager-memory-pr-description.md`. | Pending |

## Approval checkpoints and task-state policy

1. **Plan approval:** the original plan and the preflight-driven
   architecture/plan amendment were approved by the user on 2026-12-21.
   Implementation is within the approved scope but remains blocked until
   MEM-IP-1–3 pass and any applicable environment actions are separately
   authorized. The user has separately authorized local PostgreSQL
   authentication testing, pgvector v1.0.0 installation/verification, and
   disposable-database migration-recovery tests. Those environment approvals
   do not waive the technical gates or authorize an application database or
   application migrations. The approved architecture includes MEM-IP-10's
   narrowly scoped additive CLI integration; it must preserve existing
   approval semantics.
2. **Environment-action approval:** acquiring/installing dependencies or model,
   configuring/installing/starting PostgreSQL+pgvector, creating a database,
   or executing migrations requires separate explicit authorization, even
   after plan approval. Current authorization covers local authentication,
   pgvector verification, and disposable preflight recovery tests only. It
   does not cover application database setup or application migrations.
3. **Fresh gate approval:** every lifecycle action continues to require the
   existing fresh explicit human approval. Retrieval, stored memory, successful
   tests, task completion, and prior approvals cannot satisfy it.
4. **Recovery/release approval:** ambiguous outbox, ACL, migration, or deletion
   state requires human inspection/recovery; release requires security/code
   review and fresh human approval. No automatic reset, backup, repair, or
   external write.

Task statuses are evidence-based and remain Pending until performed and
verified. The approved plan does not satisfy fresh gate approval, technical
preflight, or separate environment-action authorization requirements.
