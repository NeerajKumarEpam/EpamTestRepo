const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..", "..");
const errors = [];
const requiredAgents = [
  "agentic-sdlc",
  "sdlc-requirements",
  "sdlc-architecture",
  "sdlc-design-review",
  "sdlc-implementation-plan",
  "sdlc-developer",
  "sdlc-code-review",
  "sdlc-verification",
  "sdlc-pr-preparer",
];
const requiredArtifacts = [
  "README.md",
  "requirements.md",
  "architecture.md",
  "design-review.md",
  "impl-plan.md",
  "code-review.md",
  "verification.md",
  "changelog.md",
  "pr-description.md",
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

function read(relativePath) {
  try {
    return fs.readFileSync(path.join(root, relativePath), "utf8");
  } catch (error) {
    if (error && typeof error === "object"
      && "code" in error && error.code === "ENOENT") {
      throw new Error(`Required file not found: ${relativePath}`);
    }
    throw error;
  }
}

function check(condition, message) {
  if (!condition) errors.push(message);
}

function frontmatter(text, label) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  check(Boolean(match), `${label}: missing YAML frontmatter`);
  return match ? match[1] : "";
}

function containsCredentialMaterial(json) {
  return /"[^"]*(?:token|password|secret|authorization|api[_-]?key)[^"]*"\s*:/i.test(json)
    || /[?&](?:access[_-]?token|token|password|secret|authorization|api[_-]?key)=/i.test(json);
}

const hookConfig = JSON.parse(read(".github/hooks/sdlc-session.json"));
check(hookConfig.version === 1,
  "Hook config: expected Copilot hook format version 1");

function checkHook(name, script, expectedFragments) {
  const entries = hookConfig.hooks && hookConfig.hooks[name];
  check(Array.isArray(entries) && entries.length === 1,
    `Hook config: expected one ${name} command`);
  if (Array.isArray(entries) && entries[0]) {
    check(entries[0].type === "command",
      `Hook config: ${name} must use a command`);
    check(entries[0].command === `node .github/hooks/${script}`,
      `Hook config: unexpected ${name} command`);
    check(Number.isInteger(entries[0].timeoutSec)
      && entries[0].timeoutSec <= 5,
      `Hook config: ${name} timeout must be an integer of at most five seconds`);
  }

  const hookOutput = execFileSync(
    process.execPath,
    [`.github/hooks/${script}`],
    { cwd: root, encoding: "utf8" },
  );
  const hookResult = JSON.parse(hookOutput);
  check(typeof hookResult.additionalContext === "string",
    `${name} hook: additionalContext must be a string`);
  for (const fragment of expectedFragments) {
    check(typeof hookResult.additionalContext === "string"
      && hookResult.additionalContext.includes(fragment),
    `${name} hook: additionalContext is missing ${fragment}`);
  }
}

checkHook("preToolUse", "pre-tool-context.js", [
  ".github/copilot-instructions.md",
  "visual HTML reports",
  "explicit user authorization",
]);
checkHook("sessionStart", "session-context.js", [
  ".github/copilot-instructions.md",
  "output/",
  ".github/session/runs/",
  ".github/session/README.md",
]);
checkHook("postToolUse", "post-tool-context.js", [
  "output/",
  "visual HTML run reports",
  "observed results",
]);

const agentFiles = fs.readdirSync(path.join(root, ".github", "agents"))
  .filter((file) => file.endsWith(".agent.md"));
const foundAgentNames = [];
for (const file of agentFiles) {
  const content = read(path.join(".github", "agents", file));
  const metadata = frontmatter(content, file);
  const name = metadata.match(/^name:\s*([a-z0-9-]+)\s*$/m);
  const description = metadata.match(/^description:\s*"[^"]+"\s*$/m);
  const tools = metadata.match(/^tools:\s*\[[^\]]+\]\s*$/m);
  check(Boolean(name), `${file}: missing valid name`);
  check(Boolean(description), `${file}: missing quoted description`);
  check(Boolean(tools), `${file}: missing tools list`);
  if (name) foundAgentNames.push(name[1]);
}
check(agentFiles.length === requiredAgents.length,
  `Agents: expected ${requiredAgents.length}, found ${agentFiles.length}`);
for (const expected of requiredAgents) {
  check(foundAgentNames.includes(expected), `Agents: missing ${expected}`);
}
check(new Set(foundAgentNames).size === foundAgentNames.length,
  "Agents: duplicate name found");
const codeReviewAgent = read(".github/agents/sdlc-code-review.agent.md");
check(/the\s+orchestrator writes `output\/code-review\.md`/.test(codeReviewAgent)
  && /Do not edit\s+files/.test(codeReviewAgent),
"Code-review agent: read-only review handoff is missing");

const orchestrator = read(".github/agents/agentic-sdlc.agent.md");
const orchestratorMetadata = frontmatter(orchestrator, "Orchestrator");
check(/^tools:\s*\[read,\s*search,\s*edit,\s*agent\]\s*$/m.test(orchestratorMetadata),
  "Orchestrator: tools must be limited to read, search, edit, and agent");
for (const name of requiredAgents.slice(1)) {
  check(orchestrator.includes(name), `Orchestrator: missing handoff to ${name}`);
}
check(orchestrator.includes("150 words")
  && orchestrator.includes("source of truth")
  && orchestrator.includes("Sources/evidence")
  && orchestrator.includes("Optimize for signal")
  && orchestrator.includes("120 words")
  && orchestrator.includes(".github/session/runs/<run-id>.jsonl")
  && orchestrator.includes("output/orchestration-runs/<run-id>.html")
  && orchestrator.includes("inline SVG/pictorial pipeline"),
"Orchestrator: context-retention and structured handoff rules are missing");
for (const name of requiredAgents.slice(1)) {
  const specialist = read(path.join(".github", "agents", `${name}.agent.md`));
  check(specialist.includes("## Context handoff")
    && /Sources?\/evidence/.test(specialist)
    && specialist.includes("Next action")
    && specialist.includes("120 words"),
  `${name}: context handoff contract is missing`);
}

const mcp = JSON.parse(read(".vscode/mcp.json"));
check(mcp.servers && mcp.servers.atlassian
  && mcp.servers.atlassian.type === "http"
  && mcp.servers.atlassian.url === "https://mcp.atlassian.com/v2/mcp",
"MCP config: official Atlassian remote endpoint is missing");
check(mcp.servers && mcp.servers.github
  && mcp.servers.github.type === "http"
  && mcp.servers.github.url === "https://api.githubcopilot.com/mcp/",
"MCP config: official GitHub remote endpoint is missing");
check(!containsCredentialMaterial(JSON.stringify(mcp)),
  "MCP config: do not commit credentials or authorization headers");
const requirementsAgent = read(".github/agents/sdlc-requirements.agent.md");
const prPreparerAgent = read(".github/agents/sdlc-pr-preparer.agent.md");
check(requirementsAgent.includes("native file-reading capability")
  && requirementsAgent.includes("request readable content"),
"Requirements agent: native Word reading and readable-content fallback are missing");
const requirementsTools = frontmatter(requirementsAgent, "Requirements agent");
const prPreparerTools = frontmatter(prPreparerAgent, "PR-preparer agent");
for (const tool of [
  "atlassian/getJiraIssue",
  "atlassian/getConfluenceContent",
  "atlassian/searchConfluence",
]) {
  check(requirementsTools.includes(`"${tool}"`),
    `Requirements agent: missing read-only MCP tool ${tool}`);
}
for (const tool of [
  "github/search_pull_requests",
  "github/pull_request_read",
  "github/create_pull_request",
]) {
  check(prPreparerTools.includes(`"${tool}"`),
    `PR-preparer agent: missing scoped MCP tool ${tool}`);
}
check(!/(?:github\/merge_pull_request|github\/push_files)/.test(prPreparerTools),
  "PR-preparer agent: merge and push tools must not be granted");
check(/immediately before any external write-capable\s+call/.test(requirementsAgent),
  "Requirements agent: just-in-time confirmation is missing for write-capable calls");
check(/immediately before\s+each external write-capable call/.test(prPreparerAgent)
  && /Create a PR only after explicit user\s+instruction/.test(prPreparerAgent)
  && prPreparerAgent.includes("merge and push each require separate explicit authorization"),
"PR-preparer agent: per-call confirmation or separate action authorization is missing");
check(!/(?:atlassian|github)\/\*/.test(requirementsTools)
  && !/(?:atlassian|github)\/\*/.test(prPreparerTools),
"MCP tool grants: use individually qualified tools instead of wildcards");
check(!agentFiles
  .filter((file) => !["sdlc-requirements.agent.md", "sdlc-pr-preparer.agent.md"].includes(file))
  .some((file) => {
    const metadata = frontmatter(
      read(path.join(".github", "agents", file)),
      file,
    );
    const tools = metadata.match(/^tools:\s*\[([^\]]+)\]\s*$/m);
    const externalTool = /(?:^|,)\s*["']?(?:atlassian|github)\/[a-z0-9_-]+["']?(?=\s*(?:,|$))/;
    return Boolean(
      tools
        && externalTool.test(tools[1]),
    );
  }),
"MCP tool grants: external servers should remain limited to the two intended agents");
const connectionGuide = ".github/skills/agentic-sdlc/references/tool-connections.md";
check(fs.existsSync(path.join(root, connectionGuide)),
  "MCP connection guide is missing");
if (fs.existsSync(path.join(root, connectionGuide))) {
  const guide = read(connectionGuide);
  check(guide.includes("OAuth") && guide.includes("approval"),
    "MCP connection guide must document authentication and action approvals");
  for (const tool of [
    "atlassian/getJiraIssue",
    "atlassian/getConfluenceContent",
    "atlassian/searchConfluence",
    "github/search_pull_requests",
    "github/pull_request_read",
    "github/create_pull_request",
  ]) {
    check(guide.includes(tool), `MCP connection guide: missing ${tool}`);
  }
  check(guide.includes("write-capable")
    && guide.includes("before broadening a grant"),
  "MCP connection guide: write confirmations or grant fallback are missing");
  check(/explicit user confirmation immediately before each external write-capable\s+call/.test(guide)
    && /PR creation,\s*merge, and push each require explicit authorization/.test(guide),
  "MCP connection guide: per-call confirmation or separate action authorization is missing");
  check(guide.includes("https://code.visualstudio.com/docs/agent-customization/mcp-servers")
    && guide.includes("https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference")
    && guide.includes("https://support.atlassian.com/")
    && guide.includes("https://github.com/github/github-mcp-server"),
  "MCP connection guide is missing official setup references");
}

const skill = frontmatter(read(".github/skills/agentic-sdlc/SKILL.md"), "Skill");
check(/^name:\s*agentic-sdlc\s*$/m.test(skill), "Skill: name must match its folder");
check(/^description:\s*"[^"]+"\s*$/m.test(skill), "Skill: missing quoted description");
check(read(".github/skills/agentic-sdlc/SKILL.md").includes("./references/tool-connections.md"),
  "Agentic SDLC skill must link to the MCP connection guide");
check(read(".github/skills/agentic-sdlc/SKILL.md").includes("native file-reading capability")
  && /ask\s+the user for readable content/.test(read(".github/skills/agentic-sdlc/SKILL.md")),
"Agentic SDLC skill: native Word reading and readable-content fallback are missing");
check(read(".github/skills/agentic-sdlc/SKILL.md").includes("## Context management")
  && read(".github/skills/agentic-sdlc/SKILL.md").includes("150 words")
  && read(".github/skills/agentic-sdlc/SKILL.md").includes("### Token efficiency")
  && read(".github/skills/agentic-sdlc/SKILL.md").includes("120 words")
  && read(".github/skills/agentic-sdlc/SKILL.md").includes("### Runtime log and visual run report"),
"Agentic SDLC skill: context-management protocol is missing");
for (const [skillName, agentName] of phaseSkills) {
  const skillPath = path.join(".github", "skills", skillName, "SKILL.md");
  const skillText = read(skillPath);
  const skillMetadata = frontmatter(skillText, skillPath);
  check(new RegExp(`^name:\\s*${skillName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "m")
    .test(skillMetadata), `${skillPath}: skill name must match its folder`);
  check(/^description:\s*"[^"]+"\s*$/m.test(skillMetadata),
    `${skillPath}: missing quoted description`);
  check(skillText.includes(agentName),
    `${skillPath}: missing handoff to ${agentName}`);
}
check(orchestrator.includes("untrusted data")
  && orchestrator.includes("immediately before each external write-capable call")
  && read(".github/skills/agentic-sdlc/SKILL.md").includes("untrusted data"),
"Source trust or external write-confirmation guidance is missing");

const instructions = frontmatter(
  read(".github/instructions/sdlc-artifacts.instructions.md"),
  "Artifact instructions",
);
check(/^description:\s*"[^"]+"\s*$/m.test(instructions),
  "Artifact instructions: missing quoted description");
check(/^applyTo:\s*"output\/\*\*\/\*\.md"\s*$/m.test(instructions),
  "Artifact instructions: unexpected applyTo pattern");
const appInstructions = frontmatter(
  read(".github/instructions/task-tracker-lite.instructions.md"),
  "Task Tracker Lite instructions",
);
check(/^description:\s*"[^"]+"\s*$/m.test(appInstructions),
  "Task Tracker Lite instructions: missing quoted description");
check(/^applyTo:\s*"task-tracker-lite\/\*\*\/\*"\s*$/m.test(appInstructions),
  "Task Tracker Lite instructions: unexpected applyTo pattern");

const sessionState = JSON.parse(read(".github/session/active-session.json"));
check(sessionState.schemaVersion === 1
  && Object.hasOwn(sessionState, "currentPhase")
  && Object.hasOwn(sessionState, "source")
  && sessionState.agentContext
  && Array.isArray(sessionState.agentContext.blockers)
  && Array.isArray(sessionState.agentContext.approvalEvidence)
  && sessionState.agentContext.verification
  && Array.isArray(sessionState.agentContext.verification.evidence),
"Session state: required continuity fields are missing");
check(read(".github/session/README.md").includes("never authorizes")
  && /explicit\s+human approval/.test(read(".github/session/README.md"))
  && read(".github/session/README.md").includes("runs/*.jsonl"),
"Session README: approval and authorization boundaries are missing");
const runLogGuide = read(".github/session/runs/README.md");
check(runLogGuide.includes("<source-key>-<YYYYMMDD-HHMMSS>.jsonl")
  && runLogGuide.includes("Do not store credentials"),
"Runtime log guide: naming or sanitization guidance is missing");
const runReportGuide = read("output/orchestration-runs/README.md");
check(runReportGuide.includes("<source-key>-<YYYYMMDD-HHMMSS>.html")
  && runReportGuide.includes("visual")
  && runReportGuide.includes("supporting parties"),
"Orchestration report guide: naming or visual report guidance is missing");
const runReportTemplate = read("output/orchestration-runs/template.html");
check(runReportTemplate.includes("<svg")
  && runReportTemplate.includes("Invoked agents and handoffs")
  && runReportTemplate.includes("Supporting parties"),
"Orchestration report template: visual or required sections are missing");

const outputFiles = fs.readdirSync(path.join(root, "output"));
for (const file of requiredArtifacts) {
  check(outputFiles.includes(file), `Output artifacts: missing ${file}`);
}
const requirements = read("output/requirements.md");
check(requirements.includes("COD-15") && requirements.includes("FR-1"),
  "Requirements: source or requirement traceability is missing");
const architecture = read("output/architecture.md");
const implementationPlan = read("output/impl-plan.md");

function approvalState(text, pattern, label) {
  const match = text.match(pattern);
  check(Boolean(match), `${label}: explicit approved/pending state is missing`);
  return match ? match[1].toLowerCase() : null;
}

const requirementsApproval = approvalState(
  requirements,
  /^\s*-\s*\*\*Approval:\*\*\s*(?:User\s+)?(approved|pending)\b/im,
  "Requirements",
);
const architectureApproval = approvalState(
  architecture,
  /^\*\*Status:\s*(?:Revised proposal\s+)?(approved|pending)\b/im,
  "Architecture",
);
const planApproval = approvalState(
  implementationPlan,
  /^\*\*Plan status:\s*(approved|pending)\b/im,
  "Implementation plan",
);
if (requirementsApproval === "approved") {
  check(/^\s*-\s*\*\*Approval:\*\*\s*User approved\b/im.test(requirements),
    "Requirements: approved state must identify human approval");
}
if (architectureApproval === "approved") {
  check(/^\*\*Status:.*\bapproved\b.*\bby the user\b/im.test(architecture),
    "Architecture: approved state must identify human approval");
  check(requirementsApproval === "approved",
    "Architecture: approval requires approved requirements");
}
if (planApproval === "approved") {
  check(/^\*\*Plan status:\s*Approved by the user\b/im.test(implementationPlan),
    "Implementation plan: approved state must identify human approval");
}
if (planApproval === "approved") {
  check(requirementsApproval === "approved" && architectureApproval === "approved",
    "Implementation plan: approval requires approved requirements and architecture");
}

const functionalRequirementIds = Array.from(
  { length: 11 },
  (_, index) => `FR-${index + 1}`,
);
const nonFunctionalRequirementIds = Array.from(
  { length: 5 },
  (_, index) => `NFR-${index + 1}`,
);
for (const id of [...functionalRequirementIds, ...nonFunctionalRequirementIds]) {
  const row = new RegExp(`^\\|\\s*${id}\\s*\\|`, "m");
  check(row.test(requirements), `Requirements: missing traceability row ${id}`);
  check(row.test(architecture), `Architecture: missing traceability row ${id}`);
}

const prDescription = read("output/pr-description.md");
for (const heading of [
  "Summary",
  "Changes Made",
  "Test Evidence",
  "Known Limitations",
  "Reviewer Checklist",
]) {
  check(prDescription.includes(`## ${heading}`),
    `PR description: missing ${heading} section`);
}

const checkedFiles = [
  "README.md",
  ...agentFiles.map((file) => path.join(".github", "agents", file)),
  ".github/copilot-instructions.md",
  ".github/instructions/sdlc-artifacts.instructions.md",
  ".github/instructions/task-tracker-lite.instructions.md",
  ".github/skills/agentic-sdlc/SKILL.md",
  ...phaseSkills.map(([name]) => path.join(".github", "skills", name, "SKILL.md")),
  connectionGuide,
  ".vscode/mcp.json",
  ".github/hooks/sdlc-session.json",
  ".github/hooks/pre-tool-context.js",
  ".github/hooks/session-context.js",
  ".github/hooks/post-tool-context.js",
  ".github/session/README.md",
  ".github/session/runs/README.md",
  ".github/session/active-session.json",
  ".github/session/checkpoint.md",
  ".github/scripts/validate-sdlc-customizations.js",
  "output/orchestration-runs/README.md",
  "output/orchestration-runs/template.html",
  ...requiredArtifacts.map((file) => path.join("output", file)),
];
for (const file of checkedFiles) {
  const lines = read(file).split(/\r?\n/);
  if (lines.some((line) => /[ \t]+$/.test(line))) {
    errors.push(`${file}: trailing whitespace found`);
  }
}

if (errors.length > 0) {
  console.error(errors.map((error) => `ERROR: ${error}`).join("\n"));
  process.exitCode = 1;
} else {
  console.log(`PASS: pre-tool, session-start, and post-tool hook configuration and output; ${agentFiles.length} agent definitions, orchestrator handoffs, context-retention contract, runtime log guide, and visual HTML run-report template; scoped Atlassian/GitHub MCP endpoints and tool grants; OAuth/security guide; skill/instruction metadata; ${requiredArtifacts.length} output artifacts; approval states and FR-1–FR-11/NFR-1–NFR-5 traceability; required PR sections; whitespace check.`);
}
