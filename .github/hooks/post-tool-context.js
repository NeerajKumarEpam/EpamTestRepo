process.stdout.write(JSON.stringify({
  additionalContext: [
    'Post-hook reminder: after tool use, record only verified facts and observed results.',
    'Keep lifecycle deliverables in output/ and report failures or skipped checks plainly.',
    'Update orchestrator runtime logs and visual HTML run reports with concise evidence when applicable.',
    'Never claim approval, validation, publication, deployment, PR creation, or merge without evidence.'
  ].join(' ')
}));
