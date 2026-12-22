// SessionStart hook: injects Agentic SDLC guidance. CI gate runs are skipped.
if (process.env.GITHUB_ACTIONS === "true") process.exit(0);

process.stdout.write(JSON.stringify({
  hookSpecificOutput: {
    hookEventName: "SessionStart",
    additionalContext: [
      "Repository SDLC guidance: read CLAUDE.md.",
      "For lifecycle work, run /agentic-sdlc (skill .claude/skills/agentic-sdlc/SKILL.md) or the agentic-sdlc agent.",
      "Keep deliverables in output/; the Agentic SDLC has two routine human gates: after the implementation plan and before PR creation.",
      "For each orchestration run, create a sanitized runtime log in .claude/session/runs/ and a visual HTML report in output/orchestration-runs/.",
      "For session continuity, read .claude/session/README.md and active-session.json; never infer approvals from session state.",
    ].join(" "),
  },
}));
