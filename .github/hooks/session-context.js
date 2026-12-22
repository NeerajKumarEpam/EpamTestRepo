process.stdout.write(JSON.stringify({
  additionalContext: [
    'Repository SDLC guidance: read .github/copilot-instructions.md.',
    'For lifecycle work, use .github/skills/agentic-sdlc/SKILL.md and the agentic-sdlc agent.',
    'Keep deliverables in output/; the Agentic SDLC has two routine human gates: after the implementation plan and before PR creation.',
    'For each orchestration run, create a sanitized runtime log in .github/session/runs/ and a visual HTML report in output/orchestration-runs/.',
    'For session continuity, read .github/session/README.md and active-session.json; never infer approvals from session state.'
  ].join(' ')
}));
