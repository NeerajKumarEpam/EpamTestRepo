// PreToolUse guard: blocks actions that break this repository's rules. CI gate runs are skipped.
// Rules that need judgement stay in CLAUDE.md. Commit, push, PR and Jira/Confluence writes
// are also gated by the "ask" permissions in settings.json.
if (process.env.GITHUB_ACTIONS === "true") process.exit(0);

const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { root, STAMP_REL, readInput, repoRelative, block, planSaysApproved, stampExists } = require("./hook-utils");

const MIGRATIONS = "task-tracker-lite/backend/migrations/";
const APP = "task-tracker-lite/";
const RUN_LOGS = ".claude/session/runs/";
const GENERATED = /(?:^|\/)(?:node_modules|test-results|playwright-report)\//;
const MCP_WRITE = /^(?:create|update|edit|add|delete|remove|push|merge|transition|write|fork|close|reopen|assign|publish|upload|comment|submit|approve)/i;

const isEnvFile = (name) => /^\.env(\..+)?$/.test(name) && name !== ".env.example";
const isTracked = (rel) =>
  spawnSync("git", ["ls-files", "--error-unmatch", "--", rel], { cwd: root, stdio: "ignore" }).status === 0;

// mode: "read", "edit" (rewrite or delete), "redirect" (shell >), "append" (shell >>).
// Returns a reason string when the user should be asked, otherwise nothing.
function guardPath(rel, mode) {
  const name = path.posix.basename(rel);
  if (isEnvFile(name)) {
    block(`Blocked: ${name} holds local credentials; never read or write it. Use .env.example for variable names.`);
  }
  if (mode === "read") return;

  if (rel === STAMP_REL) {
    block("Blocked: plan-approval.json is written only by the approval hook when the user replies 'approve'.");
  }
  if (/\.(?:sqlite3?|db)$/i.test(name)) {
    block("Blocked: do not edit SQLite database files. Change the schema with a new ordered migration instead.");
  }
  if (rel.startsWith(RUN_LOGS) && name.endsWith(".jsonl")) {
    const exists = fs.existsSync(path.join(root, rel));
    if (!(mode === "append" || (mode === "redirect" && !exists))) {
      block("Blocked: run logs are append-only. Append one JSON line with Bash '>>'; do not edit, overwrite or delete the log.");
    }
  }
  if (rel.startsWith(MIGRATIONS)) {
    const match = name.match(/^(\d{3})_[a-z0-9_]+\.sql$/);
    if (!match) {
      block(`Blocked: migration names must look like 004_add_something.sql (three digits, lowercase snake_case); got ${name}.`);
    }
    if (fs.existsSync(path.join(root, rel))) {
      if (isTracked(rel)) {
        block(`Blocked: ${name} is already committed. Existing migrations are immutable; add a new ordered migration.`);
      }
    } else {
      const numbers = fs.readdirSync(path.join(root, MIGRATIONS))
        .map((file) => Number((file.match(/^(\d{3})_/) || [])[1]))
        .filter(Number.isInteger);
      const next = Math.max(0, ...numbers) + 1;
      if (Number(match[1]) !== next) {
        block(`Blocked: the next migration must be numbered ${String(next).padStart(3, "0")}, not ${match[1]}.`);
      }
    }
  }
  if (rel.startsWith(APP) && !GENERATED.test(rel) && !process.env.SDLC_ALLOW_UNAPPROVED_EDITS) {
    if (!planSaysApproved()) {
      block("Blocked: application code under task-tracker-lite/ may change only after output/impl-plan.md records 'Plan status: Approved' (gate 1). Stop and request plan approval.");
    }
    if (!stampExists()) {
      block("Blocked: output/impl-plan.md says Approved, but no user approval was recorded. The user must reply 'approve' to the plan in this session.");
    }
  }
  if (/^package(?:-lock)?\.json$/.test(name) && !rel.includes("node_modules/")) {
    return "Package manifest change. CLAUDE.md allows new dependencies only when the approved plan requires them.";
  }
}

// Split a shell command into segments, tracking `cd`, and list the files each segment writes.
function shellWrites(command, cwd) {
  const writes = [];
  let dir = cwd || root;
  for (const segment of command.split(/\|\|?|&&|;|\r?\n/)) {
    const redirect = /(?<![>\d&])(>>?)\s*(["']?)([^\s"'|;&<>]+)\2/g;
    for (const match of segment.matchAll(redirect)) {
      if (!match[3].startsWith("&") && !match[3].startsWith("/dev/")) {
        writes.push({ file: match[3], dir, mode: match[1] === ">>" ? "append" : "redirect" });
      }
    }
    const tokens = [...segment.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    while (tokens.length > 0 && /^\w+=/.test(tokens[0])) tokens.shift();
    const cmd = path.posix.basename(String(tokens.shift() || ""));
    const operands = tokens.filter((token) => !token.startsWith("-"));
    if (cmd === "cd" && operands[0]) {
      dir = path.resolve(dir, operands[0]);
    } else if (/^(?:sed|perl)$/.test(cmd) && tokens.some((t) => /^-[A-Za-z]*i/.test(t) || t === "--in-place")) {
      operands.filter((file) => fs.existsSync(path.resolve(dir, file)))
        .forEach((file) => writes.push({ file, dir, mode: "edit" }));
    } else if (cmd === "tee") {
      const mode = tokens.some((t) => t === "-a" || t === "--append") ? "append" : "redirect";
      operands.forEach((file) => writes.push({ file, dir, mode }));
    } else if (/^(?:cp|install|ln)$/.test(cmd) && operands.length > 1) {
      writes.push({ file: operands[operands.length - 1], dir, mode: "edit" });
    } else if (/^(?:mv|rm|rmdir|unlink|touch|truncate|shred)$/.test(cmd)) {
      operands.forEach((file) => writes.push({ file, dir, mode: "edit" }));
    } else if (cmd === "dd") {
      tokens.filter((t) => t.startsWith("of=")).forEach((t) => writes.push({ file: t.slice(3), dir, mode: "edit" }));
    }
  }
  return writes;
}

function guardBash(command, cwd) {
  if (/(?:^|[\s"'=\/\\])\.env(?:\.(?!example\b)[\w.-]+)?(?=$|[\s"'|;&<>)])/.test(command)) {
    block("Blocked: shell commands must not touch .env files; they hold local credentials.");
  }
  let ask;
  for (const { file, dir, mode } of shellWrites(command, cwd)) {
    const rel = repoRelative(file, dir);
    if (rel) ask = guardPath(rel, mode) || ask;
  }
  if (/\b(?:npm|pnpm|yarn)\s+(?:install|i|add)\s+(?:-{1,2}[\w-]+\s+)*[@\w][^\s]*/.test(command)) {
    ask = "Dependency install. CLAUDE.md allows new dependencies only when the approved plan requires them.";
  }
  return ask;
}

readInput((input) => {
  const tool = String(input.tool_name || "");
  const args = input.tool_input || {};
  let ask;

  if (tool === "Bash") {
    ask = guardBash(String(args.command || ""), input.cwd);
  } else if (tool === "Read" || tool === "Edit" || tool === "Write") {
    const rel = repoRelative(args.file_path, input.cwd);
    if (rel) ask = guardPath(rel, tool === "Read" ? "read" : "edit");
  } else if (tool.startsWith("mcp__") && MCP_WRITE.test(tool.split("__").slice(2).join("_"))) {
    ask = "External write-capable MCP tool. Tool availability is not authorization; confirm this action.";
  }

  if (ask) {
    process.stdout.write(JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "ask",
        permissionDecisionReason: ask,
      },
    }));
  }
});
