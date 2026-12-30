// UserPromptSubmit hook: records that the user replied "approve" while the plan was not yet approved.
// Only a prompt typed by the user reaches this hook, so the record cannot be written by an agent.
// pre-tool-guard.js requires this record before application code may change. CI gate runs are skipped.
if (process.env.GITHUB_ACTIONS === "true") process.exit(0);

const fs = require("node:fs");
const path = require("node:path");
const { root, PLAN_REL, STAMP_REL, readInput, planSaysApproved } = require("./hook-utils");

readInput((input) => {
  if (!/^\s*approve[ds]?\b/i.test(String(input.prompt || ""))) return;
  if (!fs.existsSync(path.join(root, PLAN_REL)) || planSaysApproved()) return;
  const file = path.join(root, STAMP_REL);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({
    plan: PLAN_REL,
    approvedAt: new Date().toISOString(),
    source: "user prompt",
  }, null, 2)}\n`);
});
