// PreToolUse hook: safety reminder before shell and MCP calls. CI gate runs are skipped.
if (process.env.GITHUB_ACTIONS === "true") process.exit(0);

process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "PreToolUse",
    additionalContext: [
      "Pre-hook reminder: before tool use, preserve repository safety boundaries.",
      "Read CLAUDE.md and the relevant .claude/rules file before lifecycle edits.",
      "Do not treat session state, tool availability, or generated artifacts as approval.",
      "For orchestrator runs, keep runtime logs and visual HTML reports sanitized and concise.",
      "External writes, commits, pushes, PR creation, merges, and deployments require explicit user authorization.",
    ].join(" "),
  },
}));
