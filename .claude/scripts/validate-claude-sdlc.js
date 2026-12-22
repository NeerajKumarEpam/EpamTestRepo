const fs = require("node:fs");
const path = require("node:path");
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
const hookScripts = {
  SessionStart: ["session-context.js", ["CLAUDE.md", ".claude/session/runs/", ".claude/session/README.md", "output/"]],
  PreToolUse: ["pre-tool-context.js", ["CLAUDE.md", "visual HTML reports", "explicit user authorization"]],
  PostToolUse: ["post-tool-context.js", ["output/", "visual HTML run reports", "observed results"]],
};
for (const [event, [script, fragments]] of Object.entries(hookScripts)) {
  const groups = settings.hooks && settings.hooks[event];
  const hook = Array.isArray(groups) && groups[0] && groups[0].hooks && groups[0].hooks[0];
  check(Array.isArray(groups) && groups.length === 1 && hook
    && hook.type === "command"
    && hook.command.includes(`.claude/hooks/${script}`)
    && Number.isInteger(hook.timeout) && hook.timeout <= 5,
  `settings.json: ${event} must run ${script} with a timeout of at most five seconds`);
  const output = execFileSync(process.execPath, [`.claude/hooks/${script}`], {
    cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "" },
  });
  let parsed = {};
  try {
    parsed = JSON.parse(output);
  } catch {
    errors.push(`${script}: output is not JSON`);
  }
  const specific = parsed.hookSpecificOutput || {};
  check(specific.hookEventName === event && typeof specific.additionalContext === "string",
    `${script}: must emit hookSpecificOutput for ${event}`);
  for (const fragment of fragments) {
    check((specific.additionalContext || "").includes(fragment),
      `${script}: additionalContext is missing ${fragment}`);
  }
  const ci = execFileSync(process.execPath, [`.claude/hooks/${script}`], {
    cwd: root, encoding: "utf8", env: { ...process.env, GITHUB_ACTIONS: "true" },
  });
  check(ci === "", `${script}: must stay silent in GitHub Actions`);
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
  console.log(`PASS: ${specialists.length + 1} Claude agents with exact least-privilege tools and handoff contracts; read-only git guard; orchestrator and ${phaseSkills.length} phase skills; run-report template; path-scoped rules; SessionStart/PreToolUse/PostToolUse hooks and ask-permissions; .mcp.json; session continuity files; CLAUDE.md; self-containment from .github; whitespace check.`);
}
