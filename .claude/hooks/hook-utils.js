// Shared helpers for the guard hooks.
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(process.env.CLAUDE_PROJECT_DIR || path.join(__dirname, "..", ".."));
const PLAN_REL = "output/impl-plan.md";
const STAMP_REL = ".claude/session/plan-approval.json";

// Parse the hook payload from stdin; an unreadable payload becomes an empty object.
function readInput(callback) {
  let raw = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => { raw += chunk; });
  process.stdin.on("end", () => {
    let input = {};
    try {
      input = JSON.parse(raw);
    } catch {
      input = {};
    }
    callback(input);
  });
}

// Absolute path of a tool's target file, resolved against the session cwd.
function absolutePath(file, cwd) {
  return path.resolve(cwd || root, String(file || ""));
}

// Repository-relative path with forward slashes, or "" when outside the repository.
function repoRelative(file, cwd) {
  const rel = path.relative(root, absolutePath(file, cwd)).split(path.sep).join("/");
  return rel === "" || rel.startsWith("..") || path.isAbsolute(rel) ? "" : rel;
}

// Exit code 2 blocks a PreToolUse call, or feeds the message back after a PostToolUse call.
function block(message) {
  process.stderr.write(`${message}\n`);
  process.exit(2);
}

// True when output/impl-plan.md says the plan is approved. The text alone is not proof.
function planSaysApproved() {
  try {
    return /Plan status:\s*\**\s*(?:APPROVED|Approved)\b/.test(fs.readFileSync(path.join(root, PLAN_REL), "utf8"));
  } catch {
    return false;
  }
}

const stampExists = () => fs.existsSync(path.join(root, STAMP_REL));

module.exports = { root, PLAN_REL, STAMP_REL, readInput, absolutePath, repoRelative, block, planSaysApproved, stampExists };
