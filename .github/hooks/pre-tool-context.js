process.stdout.write(JSON.stringify({
  additionalContext: [
    'Pre-hook reminder: before tool use, preserve repository safety boundaries.',
    'Read .github/copilot-instructions.md and relevant instructions before lifecycle edits.',
    'Do not treat session state, tool availability, or generated artifacts as approval.',
    'For orchestrator runs, keep runtime logs and visual HTML reports sanitized and concise.',
    'External writes, commits, pushes, PR creation, merges, and deployments require explicit user authorization.'
  ].join(' ')
}));
