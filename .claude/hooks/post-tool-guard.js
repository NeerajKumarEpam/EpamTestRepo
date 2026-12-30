// PostToolUse guard: checks what a tool call just wrote. Silent when everything is fine.
// CI gate runs are skipped.
if (process.env.GITHUB_ACTIONS === "true") process.exit(0);

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { root, STAMP_REL, readInput, absolutePath, repoRelative, block, planSaysApproved, stampExists } = require("./hook-utils");

const RUN_LOG_KEYS = [
  "timestamp", "runId", "source", "phase", "event", "actor",
  "summary", "inputs", "outputs", "next", "evidence",
];
const SECRET_PATTERNS = [
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{20,}/],
  ["GitHub fine-grained token", /\bgithub_pat_[A-Za-z0-9_]{20,}/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["bearer token", /\bBearer\s+[A-Za-z0-9._~+\/-]{24,}/],
  ["private key", /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ["quoted credential", /\b(?:api[_-]?key|secret|token|password)\s*[:=]\s*["'][^"'\s]{12,}["']/i],
];

const findSecret = (text) => {
  const hit = SECRET_PATTERNS.find(([, pattern]) => pattern.test(text));
  return hit ? hit[0] : "";
};

function checkRunLog() {
  const dir = path.join(root, ".claude", "session", "runs");
  let newest = "";
  let newestTime = 0;
  for (const file of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
    if (!file.endsWith(".jsonl")) continue;
    const time = fs.statSync(path.join(dir, file)).mtimeMs;
    if (time > newestTime) {
      newest = file;
      newestTime = time;
    }
  }
  if (!newest) return;
  const lines = fs.readFileSync(path.join(dir, newest), "utf8").split(/\r?\n/).filter(Boolean);
  const last = lines[lines.length - 1];
  let entry;
  try {
    entry = JSON.parse(last);
  } catch {
    block(`Run log ${newest}: line ${lines.length} is not valid JSON. Rewrite it as one compact JSON object per line.`);
  }
  const missing = RUN_LOG_KEYS.filter((key) => !Object.hasOwn(entry, key));
  if (missing.length > 0) {
    block(`Run log ${newest}: line ${lines.length} is missing ${missing.join(", ")}. Every event needs all of: ${RUN_LOG_KEYS.join(", ")}.`);
  }
  const secret = findSecret(last);
  if (secret) block(`Run log ${newest}: line ${lines.length} contains a ${secret}. Remove it; run logs must stay sanitized.`);
}

function checkWrittenFile(rel, file) {
  if (rel.includes("node_modules/") || path.posix.basename(rel) === ".env.example" || !fs.existsSync(file)) return;
  if (fs.statSync(file).size > 1024 * 1024) return;
  const secret = findSecret(fs.readFileSync(file, "utf8"));
  if (secret) block(`${rel} now contains a ${secret}. Remove it and use an environment variable reference instead.`);

  if (/^task-tracker-lite\/(?:backend|e2e)\/(?!.*node_modules\/).*\.js$/.test(rel)) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (result.status !== 0) {
      block(`Syntax error in ${rel} (node --check):\n${String(result.stderr).trim().split(/\r?\n/).slice(0, 6).join("\n")}`);
    }
  }
}

// A plan that stops saying "Approved" invalidates the recorded approval; the user must approve again.
function dropStaleApproval() {
  if (stampExists() && !planSaysApproved()) fs.rmSync(path.join(root, STAMP_REL), { force: true });
}

readInput((input) => {
  dropStaleApproval();
  const args = input.tool_input || {};
  if (input.tool_name === "Bash") {
    if (/\.claude\/session\/runs\//.test(String(args.command || ""))) checkRunLog();
  } else if (input.tool_name === "Edit" || input.tool_name === "Write") {
    const rel = repoRelative(args.file_path, input.cwd);
    if (rel) checkWrittenFile(rel, absolutePath(args.file_path, input.cwd));
  }
});
