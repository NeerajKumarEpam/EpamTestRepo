// PostToolUse hook: evidence reminder after shell and MCP calls. CI gate runs are skipped.
if (process.env.GITHUB_ACTIONS === "true") process.exit(0);

process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "PostToolUse",
    additionalContext: [
      "Post-hook reminder: after tool use, record only verified facts and observed results.",
      "Keep lifecycle deliverables in output/ and report failures or skipped checks plainly.",
      "Update orchestrator runtime logs and visual HTML run reports with concise evidence when applicable.",
      "Never claim approval, validation, publication, deployment, PR creation, or merge without evidence.",
    ].join(" "),
  },
}));
