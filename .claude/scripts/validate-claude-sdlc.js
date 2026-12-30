const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { execFileSync, spawnSync } = require("node:child_process");

const root = path.resolve(__dirname, "..", "..");
const errors = [];

const read = (rel) => {
  try {
    return fs.readFileSync(path.join(root, rel), "utf8");
  } catch (error) {
    if (error && error.code === "ENOENT") {
      errors.push(`Required file not found: ${rel}`);
      return "";
    }
    throw error;
  }
};
const check = (condition, message) => {
  if (!condition) errors.push(message);
};
const frontmatter = (text, label) => {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  check(Boolean(match), `${label}: missing YAML frontmatter`);
  return match ? match[1] : "";
};
const json = (rel) => {
  try {
    return JSON.parse(read(rel));
  } catch (error) {
    errors.push(`${rel}: invalid JSON (${error.message})`);
    return {};
  }
};

// Exact, least-privilege tool grants per agent.
const SPECIALIST_TOOLS = {
  "sdlc-requirements": [
    "Read", "Edit", "Write",
    "mcp__atlassian__getJiraIssue",
    "mcp__atlassian__getConfluencePage",
    "mcp__atlassian__searchConfluenceUsingCql",
  ],
  "sdlc-architecture": ["Read", "Grep", "Glob", "Edit", "Write"],
  "sdlc-design-review": ["Read", "Grep", "Edit", "Write"],
  "sdlc-implementation-plan": ["Read", "Grep", "Edit", "Write"],
  "sdlc-developer": ["Read", "Grep", "Edit", "Write", "Bash"],
  "sdlc-code-review": ["Read", "Grep", "Bash"],
  "sdlc-verification": ["Read", "Grep", "Edit", "Write", "Bash"],
  "sdlc-pr-preparer": [
    "Read", "Grep", "Edit", "Write", "Bash",
    "mcp__github__search_pull_requests",
    "mcp__github__pull_request_read",
  ],
};
const specialists = Object.keys(SPECIALIST_TOOLS);
const ORCHESTRATOR_TOOLS = [
  "Read", "Grep", "Edit", "Write", "Bash", "mcp__github__create_pull_request",
];
const phaseSkills = [
  ["01-requirements-clarifier", "sdlc-requirements"],
  ["02-architecture-designer", "sdlc-architecture"],
  ["03-design-reviewer", "sdlc-design-review"],
  ["04-impl-planner", "sdlc-implementation-plan"],
  ["05-implementation-driver", "sdlc-developer"],
  ["06-verification-writer", "sdlc-verification"],
  ["07-code-review-agent", "sdlc-code-review"],
  ["08-pr-writer", "sdlc-pr-preparer"],
];
const ciGateAgents = ["sdlc-build-deploy", "sdlc-development", "sdlc-testing"];

function splitTools(value) {
  const tools = [];
  let depth = 0;
  let current = "";
  for (const char of value) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "," && depth === 0) {
      tools.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  if (current.trim()) tools.push(current.trim());
  return tools;
}

// Agents
for (const name of ["agentic-sdlc", ...specialists]) {
  const rel = `.claude/agents/${name}.md`;
  const text = read(rel);
  const meta = frontmatter(text, rel);
  check(new RegExp(`^name:\\s*${name}\\s*$`, "m").test(meta),
    `${rel}: name must match its file`);
  check(/^description:\s*"[^"]+"\s*$/m.test(meta),
    `${rel}: missing quoted description`);
  const toolsLine = meta.match(/^tools:\s*(.+)$/m);
  check(Boolean(toolsLine), `${rel}: missing tools line`);
  const tools = toolsLine ? splitTools(toolsLine[1]) : [];
  check(!tools.some((tool) => /\*/.test(tool.replace(/Agent\(.*\)/, ""))),
    `${rel}: wildcard tool grants are not allowed`);
  if (name === "agentic-sdlc") {
    const agentTool = tools.find((tool) => tool.startsWith("Agent("));
    const rest = tools.filter((tool) => !tool.startsWith("Agent("));
    check(JSON.stringify(rest) === JSON.stringify(ORCHESTRATOR_TOOLS),
      `${rel}: tools must be exactly ${ORCHESTRATOR_TOOLS.join(", ")} plus Agent(...)`);
    check(Boolean(agentTool)
      && specialists.every((s) => agentTool.includes(s))
      && agentTool.split(",").length === specialists.length,
    `${rel}: Agent() allowlist must be exactly the eight specialists`);
    for (const phrase of [
      "150 words", "120 words", "source of truth", "Sources/evidence",
      "Optimize for signal", ".claude/session/runs/<run-id>.jsonl",
      "output/orchestration-runs/<run-id>.html", "untrusted data",
      "immediately before each external write-capable call",
      "first routine human gate", "second routine human gate",
    ]) {
      check(text.replace(/\s+/g, " ").includes(phrase), `${rel}: missing "${phrase}"`);
    }
    for (const specialist of specialists) {
      check(text.includes(specialist), `${rel}: missing handoff to ${specialist}`);
    }
  } else {
    check(JSON.stringify(tools) === JSON.stringify(SPECIALIST_TOOLS[name]),
      `${rel}: tools must be exactly ${SPECIALIST_TOOLS[name].join(", ")}`);
    check(text.includes("## Context handoff")
      && /Sources?\/evidence/.test(text)
      && text.includes("Next action")
      && text.includes("120 words"),
    `${rel}: context handoff contract is missing`);
  }
}
const agentFiles = fs.readdirSync(path.join(root, ".claude", "agents"));
for (const file of agentFiles) {
  const base = file.replace(/\.md$/, "");
  check(["agentic-sdlc", ...specialists, ...ciGateAgents].includes(base),
    `.claude/agents: unexpected file ${file}`);
}

// Code-review agent is read-only and guarded.
const reviewAgent = read(".claude/agents/sdlc-code-review.md");
check(reviewAgent.includes("readonly-git-guard.js")
  && /matcher:\s*"Bash"/.test(reviewAgent),
"sdlc-code-review: Bash guard hook is missing");
function runGuard(command) {
  return spawnSync(process.execPath, [".claude/hooks/readonly-git-guard.js"], {
    cwd: root,
    input: JSON.stringify({ tool_input: { command } }),
    encoding: "utf8",
  }).status;
}
for (const allowed of ["git diff", "git status --short", "git log --oneline -5", "git show HEAD~1"]) {
  check(runGuard(allowed) === 0, `Git guard: should allow "${allowed}"`);
}
for (const blocked of [
  "git commit -m x", "git push", "git diff; rm -rf .", "git diff | sh",
  "git status && git push", "rm -rf output", "git log > out.txt",
  "git diff --output=x", "git show $(whoami)", "node -e 1",
]) {
  check(runGuard(blocked) === 2, `Git guard: should block "${blocked}"`);
}

// Skills
const workflowSkill = read(".claude/skills/agentic-sdlc/SKILL.md");
const workflowMeta = frontmatter(workflowSkill, "agentic-sdlc skill");
check(/^name:\s*agentic-sdlc\s*$/m.test(workflowMeta)
  && /^description:\s*"[^"]+"\s*$/m.test(workflowMeta)
  && /^argument-hint:/m.test(workflowMeta)
  && /^disable-model-invocation:\s*true\s*$/m.test(workflowMeta),
"agentic-sdlc skill: name, description, argument-hint, or manual-only flag is missing");
const flatSkill = workflowSkill.replace(/\s+/g, " ");
check(workflowSkill.includes("$ARGUMENTS")
  && workflowSkill.includes(".claude/agents/agentic-sdlc.md")
  && workflowSkill.includes("./references/tool-connections.md")
  && workflowSkill.includes("references/run-report-template.html")
  && workflowSkill.includes("untrusted data")
  && flatSkill.includes("first routine human gate")
  && flatSkill.includes("second routine human gate"),
"agentic-sdlc skill: arguments, orchestrator link, references, or gates are missing");
for (const specialist of specialists) {
  check(workflowSkill.includes(specialist),
    `agentic-sdlc skill: missing ${specialist}`);
}
for (const rel of [
  ".claude/skills/agentic-sdlc/references/tool-connections.md",
  ".claude/skills/agentic-sdlc/references/run-report-template.html",
]) {
  check(fs.existsSync(path.join(root, rel)), `Missing ${rel}`);
}
const template = read(".claude/skills/agentic-sdlc/references/run-report-template.html");
check(template.includes("<svg")
  && template.includes("Invoked agents and handoffs")
  && template.includes("Supporting parties"),
"Run report template: visual or required sections are missing");
for (const [skillName, agentName] of phaseSkills) {
  const rel = `.claude/skills/${skillName}/SKILL.md`;
  const text = read(rel);
  const meta = frontmatter(text, rel);
  check(new RegExp(`^name:\\s*${skillName}\\s*$`, "m").test(meta),
    `${rel}: skill name must match its folder`);
  check(/^description:\s*"[^"]+"\s*$/m.test(meta),
    `${rel}: missing quoted description`);
  check(text.includes(`\`${agentName}\``), `${rel}: missing handoff to ${agentName}`);
}

// Rules
for (const [rule, glob] of [
  [".claude/rules/sdlc-artifacts.md", "output/**/*.md"],
  [".claude/rules/task-tracker-lite.md", "task-tracker-lite/**/*"],
]) {
  const meta = frontmatter(read(rule), rule);
  check(meta.includes(`- "${glob}"`) && /^paths:/m.test(meta),
    `${rule}: must scope paths to ${glob}`);
}
check(read(".claude/rules/sdlc-artifacts.md").includes("Reviewer Checklist")
  && read(".claude/rules/sdlc-artifacts.md").includes("untrusted data"),
"sdlc-artifacts rule: required guidance is missing");

// Hooks and settings
const settings = json(".claude/settings.json");
const hookWiring = {
  SessionStart: ["session-context.js", null],
  UserPromptSubmit: ["plan-approval-recorder.js", null],
  PreToolUse: ["pre-tool-guard.js", "^(Bash|Read|Edit|Write|mcp__.*)$"],
  PostToolUse: ["post-tool-guard.js", "Bash|Edit|Write"],
};
for (const [event, [script, matcher]] of Object.entries(hookWiring)) {
  const groups = settings.hooks && settings.hooks[event];
  const hook = Array.isArray(groups) && groups[0] && groups[0].hooks && groups[0].hooks[0];
  check(Array.isArray(groups) && groups.length === 1 && hook
    && hook.type === "command"
    && hook.command.includes(`.claude/hooks/${script}`)
    && Number.isInteger(hook.timeout) && hook.timeout <= 5
    && (matcher === null || groups[0].matcher === matcher),
  `settings.json: ${event} must run ${script}${matcher ? ` for ${matcher}` : ""} with a timeout of at most five seconds`);
}

// SessionStart still injects context; it is the only hook that does.
const sessionOutput = execFileSync(process.execPath, [".claude/hooks/session-context.js"], {
  cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "" },
});
let sessionParsed = {};
try {
  sessionParsed = JSON.parse(sessionOutput);
} catch {
  errors.push("session-context.js: output is not JSON");
}
const sessionSpecific = sessionParsed.hookSpecificOutput || {};
check(sessionSpecific.hookEventName === "SessionStart"
  && typeof sessionSpecific.additionalContext === "string",
"session-context.js: must emit hookSpecificOutput for SessionStart");
for (const fragment of ["CLAUDE.md", ".claude/session/runs/", ".claude/session/README.md", "output/"]) {
  check((sessionSpecific.additionalContext || "").includes(fragment),
    `session-context.js: additionalContext is missing ${fragment}`);
}
check(execFileSync(process.execPath, [".claude/hooks/session-context.js"], {
  cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "true" },
}) === "", "session-context.js: must stay silent in GitHub Actions");

// Guard hooks: behavioural tests against a throwaway fixture repository.
const fixture = fs.mkdtempSync(path.join(os.tmpdir(), "sdlc-hooks-"));
try {
  const put = (rel, text) => {
    const file = path.join(fixture, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return file;
  };
  const runHook = (script, payload, env = {}) => spawnSync(process.execPath,
    [path.join(root, ".claude", "hooks", script)], {
      cwd: fixture,
      input: JSON.stringify({ cwd: fixture, ...payload }),
      encoding: "utf8",
      env: { ...process.env, CLAUDE_PROJECT_DIR: fixture, GITHUB_ACTIONS: "", SDLC_ALLOW_UNAPPROVED_EDITS: "", ...env },
    });
  const at = (rel) => path.join(fixture, rel);
  const pre = (tool_name, tool_input, env) => runHook("pre-tool-guard.js", { tool_name, tool_input }, env);
  const post = (tool_name, tool_input, env) => runHook("post-tool-guard.js", { tool_name, tool_input }, env);
  const sh = (command, env) => pre("Bash", { command }, env);
  const reply = (prompt, env) => runHook("plan-approval-recorder.js", { prompt }, env);
  const stamp = at(".claude/session/plan-approval.json");
  const pending = "- **Plan status:** Pending. Not approved.\n";
  const approved = "- **Plan status:** Approved on 2026-12-24 (gate 1).\n";
  const expectBlock = (label, result) => check(result.status === 2, `${label}: should be blocked`);
  const expectAllow = (label, result) => check(result.status === 0 && result.stdout === "", `${label}: should be allowed silently`);
  const expectAsk = (label, result) => check(result.status === 0 && result.stdout.includes('"permissionDecision":"ask"'), `${label}: should ask for confirmation`);

  const migrations = "task-tracker-lite/backend/migrations/";
  const app = "task-tracker-lite/backend/src/app.js";
  put("output/impl-plan.md", pending);
  put(`${migrations}001_create_tasks.sql`, "-- one\n");
  put(`${migrations}002_add_priority.sql`, "-- two\n");
  put(app, "export const app = 1;\n");
  put("task-tracker-lite/package.json", "{}\n");
  put(".claude/session/runs/a.jsonl", "{}\n");
  spawnSync("git", ["init", "-q"], { cwd: fixture });
  spawnSync("git", ["add", "."], { cwd: fixture });

  // Plan gate: the plan text alone is not enough; the user's own "approve" reply must be recorded.
  expectBlock("Pre: edit app code while the plan is pending", pre("Edit", { file_path: at(app) }));
  expectAllow("Pre: SDLC_ALLOW_UNAPPROVED_EDITS override", pre("Edit", { file_path: at(app) }, { SDLC_ALLOW_UNAPPROVED_EDITS: "1" }));
  expectAllow("Pre: edit an output artifact", pre("Write", { file_path: at("output/requirements.md") }));
  put("output/impl-plan.md", approved);
  expectBlock("Pre: plan text says Approved but no approval was recorded", pre("Edit", { file_path: at(app) }));
  put("output/impl-plan.md", pending);
  reply("looks good to me");
  check(!fs.existsSync(stamp), "Recorder: a prompt that is not 'approve' must not record approval");
  reply("approve");
  check(fs.existsSync(stamp), "Recorder: 'approve' while the plan is pending must record approval");
  put("output/impl-plan.md", "- **Plan status: APPROVED (gate 1) on 2026-12-24.** ok\n");
  expectAllow("Pre: edit app code after recorded approval (header form)", pre("Edit", { file_path: at(app) }));
  put("output/impl-plan.md", approved);
  expectAllow("Pre: edit app code after recorded approval (record form)", pre("Edit", { file_path: at(app) }));
  expectAllow("Pre: edit generated test results", pre("Write", { file_path: at("task-tracker-lite/e2e/test-results/x.txt") }));
  fs.rmSync(stamp);
  reply("approve");
  check(!fs.existsSync(stamp), "Recorder: 'approve' after the plan is already Approved must not record approval");
  put("output/impl-plan.md", pending);
  reply("approve");
  put("output/impl-plan.md", approved);
  expectBlock("Pre: edit the approval record with a file tool", pre("Write", { file_path: stamp }));
  expectBlock("Pre: write the approval record from the shell", sh("echo {} > .claude/session/plan-approval.json"));
  put("output/impl-plan.md", pending);
  post("Edit", { file_path: at("output/impl-plan.md") });
  check(!fs.existsSync(stamp), "Post: a plan that is no longer Approved must drop the recorded approval");
  put("output/impl-plan.md", approved);
  expectBlock("Pre: flipping the plan back to Approved without a new reply", pre("Edit", { file_path: at(app) }));
  put("output/impl-plan.md", pending);
  reply("approve");
  put("output/impl-plan.md", approved);

  // Credentials, database, run logs (file tools)
  expectBlock("Pre: read .env", pre("Read", { file_path: at(".env") }));
  expectBlock("Pre: write .env.local", pre("Write", { file_path: at(".env.local") }));
  expectAllow("Pre: read .env.example", pre("Read", { file_path: at(".env.example") }));
  expectBlock("Pre: cat .env", sh("cat .env"));
  expectBlock("Pre: type .env.local", sh("type task-tracker-lite/.env.local"));
  expectAllow("Pre: cat .env.example", sh("cat .env.example"));
  expectAllow("Pre: process.env in node -e", sh("node -e \"console.log(process.env.HOME)\""));
  expectBlock("Pre: edit SQLite file", pre("Write", { file_path: at("task-tracker-lite/backend/data/task_tracker.sqlite") }));
  expectBlock("Pre: edit run log", pre("Edit", { file_path: at(".claude/session/runs/a.jsonl") }));

  // Shell writes get the same file checks
  expectBlock("Pre: truncate existing run log", sh("echo {} > .claude/session/runs/a.jsonl"));
  expectAllow("Pre: append to run log", sh("echo {} >> .claude/session/runs/a.jsonl"));
  expectAllow("Pre: create new run log", sh("echo {} > .claude/session/runs/new.jsonl"));
  expectAllow("Pre: tee -a to run log", sh("echo {} | tee -a .claude/session/runs/a.jsonl"));
  expectBlock("Pre: tee without -a to existing run log", sh("echo {} | tee .claude/session/runs/a.jsonl"));
  expectBlock("Pre: sed -i on run log", sh("sed -i 's/a/b/' .claude/session/runs/a.jsonl"));
  expectBlock("Pre: mv run log", sh("mv .claude/session/runs/a.jsonl /tmp/a.jsonl"));
  expectBlock("Pre: sed -i on committed migration", sh(`sed -i 's/one/two/' ${migrations}001_create_tasks.sql`));
  expectBlock("Pre: redirect into SQLite file", sh("echo x > task-tracker-lite/backend/data/a.sqlite"));
  expectBlock("Pre: rm SQLite file", sh("rm task-tracker-lite/backend/data/a.sqlite"));
  expectBlock("Pre: skip a migration number via redirect", sh(`echo x > ${migrations}007_late.sql`));
  expectAllow("Pre: next migration via redirect", sh(`echo x > ${migrations}003_labels.sql`));
  expectAllow("Pre: sed -i on app code after recorded approval", sh(`sed -i 's/1/2/' ${app}`));
  expectAllow("Pre: read-only sed on app code", sh(`sed -n 1,5p ${app}`));
  expectAllow("Pre: copy app code out of the repo", sh(`cp ${app} /tmp/app.js`));
  expectAllow("Pre: redirect into a generated test-results folder", sh("npm run test:e2e > task-tracker-lite/e2e/test-results/out.txt"));
  expectAllow("Pre: write an output note from the shell", sh("echo hi > output/notes.md"));
  put("output/impl-plan.md", pending);
  fs.rmSync(stamp, { force: true });
  expectBlock("Pre: sed -i on app code while the plan is pending", sh(`sed -i 's/1/2/' ${app}`));
  expectBlock("Pre: redirect into app code while the plan is pending", sh("echo x > task-tracker-lite/backend/src/new.js"));
  expectBlock("Pre: cd then sed -i while the plan is pending", sh("cd task-tracker-lite/backend && sed -i 's/1/2/' src/app.js"));
  put("output/impl-plan.md", approved);
  reply("approve");

  // Migrations (file tools)
  expectBlock("Pre: edit committed migration", pre("Edit", { file_path: at(`${migrations}001_create_tasks.sql`) }));
  put("output/impl-plan.md", pending);
  reply("approve");
  put("output/impl-plan.md", approved);
  expectAllow("Pre: add next migration", pre("Write", { file_path: at(`${migrations}003_create_labels.sql`) }));
  expectBlock("Pre: skip a migration number", pre("Write", { file_path: at(`${migrations}005_create_labels.sql`) }));
  expectBlock("Pre: reuse a migration number", pre("Write", { file_path: at(`${migrations}002_other.sql`) }));
  expectBlock("Pre: badly named migration", pre("Write", { file_path: at(`${migrations}003_Create-Labels.sql`) }));

  // Dependencies and MCP writes ask rather than block
  expectAsk("Pre: edit package.json", pre("Edit", { file_path: at("task-tracker-lite/package.json") }));
  expectAsk("Pre: npm install <package>", sh("cd task-tracker-lite && npm install lodash"));
  expectAsk("Pre: npm i -D <package>", sh("npm i -D vitest"));
  expectAllow("Pre: npm install without a package", sh("npm install"));
  expectAllow("Pre: npm run install:all", sh("npm run install:all"));
  expectAsk("Pre: MCP GitHub create", pre("mcp__github__create_issue", {}));
  expectAsk("Pre: MCP Jira edit", pre("mcp__atlassian__editJiraIssue", {}));
  expectAsk("Pre: MCP GitHub merge", pre("mcp__github__merge_pull_request", {}));
  expectAllow("Pre: MCP Jira read", pre("mcp__atlassian__getJiraIssue", {}));
  expectAllow("Pre: MCP pull request read", pre("mcp__github__pull_request_read", {}));
  expectBlock("Pre: guard stays active when GITHUB_ACTIONS is empty", pre("Read", { file_path: at(".env") }));
  check(pre("Read", { file_path: at(".env") }, { GITHUB_ACTIONS: "true" }).status === 0,
    "pre-tool-guard.js: must stay silent in GitHub Actions");
  put("output/impl-plan.md", pending);
  fs.rmSync(stamp, { force: true });
  check(reply("approve", { GITHUB_ACTIONS: "true" }).status === 0 && !fs.existsSync(stamp),
    "plan-approval-recorder.js: must stay silent in GitHub Actions");

  // PostToolUse: secrets, syntax, run log entries
  const fakeToken = `ghp_${"a1B2".repeat(8)}`;
  put("output/leak.md", `token = "${fakeToken}"\n`);
  expectBlock("Post: written file with a token", post("Write", { file_path: at("output/leak.md") }));
  put("output/clean.md", "No secrets here.\n");
  expectAllow("Post: clean written file", post("Write", { file_path: at("output/clean.md") }));
  put("task-tracker-lite/backend/src/bad.js", "const = ;\n");
  expectBlock("Post: backend syntax error", post("Edit", { file_path: at("task-tracker-lite/backend/src/bad.js") }));
  put("task-tracker-lite/backend/src/good.js", "export const ok = 1;\n");
  expectAllow("Post: backend file that parses", post("Edit", { file_path: at("task-tracker-lite/backend/src/good.js") }));

  const entry = Object.fromEntries(["timestamp", "runId", "source", "phase", "event", "actor", "summary", "inputs", "outputs", "next", "evidence"].map((key) => [key, "x"]));
  const logCommand = { command: "echo '{}' >> .claude/session/runs/a.jsonl" };
  put(".claude/session/runs/a.jsonl", `${JSON.stringify(entry)}\n`);
  expectAllow("Post: complete run log entry", post("Bash", logCommand));
  put(".claude/session/runs/a.jsonl", `${JSON.stringify(entry)}\n{"timestamp":"x"}\n`);
  expectBlock("Post: incomplete run log entry", post("Bash", logCommand));
  put(".claude/session/runs/a.jsonl", `${JSON.stringify(entry)}\nnot json\n`);
  expectBlock("Post: run log entry that is not JSON", post("Bash", logCommand));
  expectAllow("Post: Bash command that does not touch run logs", post("Bash", { command: "git status --short" }));
  check(post("Write", { file_path: at("output/leak.md") }, { GITHUB_ACTIONS: "true" }).status === 0,
    "post-tool-guard.js: must stay silent in GitHub Actions");
} finally {
  fs.rmSync(fixture, { recursive: true, force: true });
}
const ask = (settings.permissions && settings.permissions.ask) || [];
for (const rule of [
  "Bash(git commit *)", "Bash(git push *)", "Bash(gh pr create *)",
  "Bash(gh pr merge *)", "mcp__github__create_pull_request",
  "mcp__github__merge_pull_request", "mcp__github__push_files",
]) {
  check(ask.includes(rule), `settings.json: ${rule} must require confirmation`);
}
check(!(settings.permissions && settings.permissions.allow),
  "settings.json: shared settings must not pre-authorize actions");

// MCP
const mcp = json(".mcp.json");
const servers = mcp.mcpServers || {};
check(servers.atlassian && servers.atlassian.type === "http"
  && servers.atlassian.url === "https://mcp.atlassian.com/v2/mcp"
  && servers.github && servers.github.type === "http"
  && servers.github.url === "https://api.githubcopilot.com/mcp/",
".mcp.json: official Atlassian and GitHub endpoints are missing");
const mcpText = JSON.stringify(mcp);
check(!/bearer\s+(?!\$\{)[A-Za-z0-9_-]{8,}/i.test(mcpText)
  && !/gh[pousr]_[A-Za-z0-9]{10,}|github_pat_/.test(mcpText),
".mcp.json: credentials must come from ${ENV} expansion, never literals");

// Session state
const session = json(".claude/session/active-session.json");
check(session.schemaVersion === 1
  && Object.hasOwn(session, "currentPhase")
  && Object.hasOwn(session, "source")
  && session.agentContext
  && Array.isArray(session.agentContext.blockers)
  && Array.isArray(session.agentContext.approvalEvidence)
  && session.agentContext.verification
  && Array.isArray(session.agentContext.verification.evidence),
"Session state: required continuity fields are missing");
const sessionReadme = read(".claude/session/README.md");
check(sessionReadme.includes("never authorizes")
  && /explicit\s+human approval/.test(sessionReadme)
  && sessionReadme.includes("runs/*.jsonl"),
"Session README: approval and authorization boundaries are missing");
const runsReadme = read(".claude/session/runs/README.md");
check(runsReadme.includes("<source-key>-<YYYYMMDD-HHMMSS>.jsonl")
  && runsReadme.includes("Do not store credentials"),
"Runtime log guide: naming or sanitization guidance is missing");
check(read(".claude/session/checkpoint.md").includes("# Session Checkpoints"),
  "Session checkpoint log is missing");

// Project guide
const claudeMd = read("CLAUDE.md");
check(claudeMd.includes("/agentic-sdlc")
  && claudeMd.includes("claude --agent agentic-sdlc")
  && claudeMd.includes("exactly two routine human approval checkpoints")
  && claudeMd.includes("Tool availability is not authorization"),
"CLAUDE.md: entry points, human gates, or safety rules are missing");

// Self-containment: Claude workflow files must not depend on the Copilot setup.
const selfContained = [
  "CLAUDE.md", ".mcp.json", ".claude/settings.json",
  ...agentFiles.filter((f) => !ciGateAgents.includes(f.replace(/\.md$/, "")))
    .map((f) => `.claude/agents/${f}`),
  ...["agentic-sdlc", ...phaseSkills.map(([n]) => n)]
    .map((n) => `.claude/skills/${n}/SKILL.md`),
  ".claude/skills/agentic-sdlc/references/tool-connections.md",
  ".claude/skills/agentic-sdlc/references/run-report-template.html",
  ".claude/rules/sdlc-artifacts.md", ".claude/rules/task-tracker-lite.md",
  ...fs.readdirSync(path.join(root, ".claude", "hooks")).map((f) => `.claude/hooks/${f}`),
  ".claude/session/README.md", ".claude/session/checkpoint.md",
  ".claude/session/runs/README.md", ".claude/session/active-session.json",
];
for (const rel of selfContained) {
  check(!/\.github\/|\bcopilot\b/i.test(read(rel)),
    `${rel}: must not reference the GitHub/Copilot setup`);
}

// Whitespace
for (const rel of [...selfContained, ".claude/scripts/validate-claude-sdlc.js"]) {
  check(!read(rel).split(/\r?\n/).some((line) => /[ \t]+$/.test(line)),
    `${rel}: trailing whitespace found`);
}

if (errors.length > 0) {
  console.error(errors.map((error) => `ERROR: ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`PASS: ${specialists.length + 1} Claude agents with exact least-privilege tools and handoff contracts; read-only git guard; orchestrator and ${phaseSkills.length} phase skills; run-report template; path-scoped rules; SessionStart context hook; UserPromptSubmit approval recorder, PreToolUse and PostToolUse guard hooks (behavioural tests); ask-permissions; .mcp.json; session continuity files; CLAUDE.md; self-containment from .github; whitespace check.`);
}
