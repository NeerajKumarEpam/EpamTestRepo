// PreToolUse guard for the read-only code-review agent: allow only simple read-only git commands.
let input = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { input += chunk; });
process.stdin.on("end", () => {
  let command = "";
  try {
    command = String(JSON.parse(input).tool_input.command || "");
  } catch {
    command = "";
  }
  const readOnlyGit = /^git (?:status|diff|log|show)(?: [^;&|<>`$()\r\n]*)?$/;
  if (readOnlyGit.test(command.trim()) && !/--output|--ext-diff|--textconv/.test(command)) {
    process.exit(0);
  }
  process.stderr.write("Blocked: sdlc-code-review may run only read-only git status, diff, log, or show commands.\n");
  process.exit(2);
});
