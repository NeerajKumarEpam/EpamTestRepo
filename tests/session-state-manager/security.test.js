'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const sourceRoot = path.resolve(__dirname, '../../scripts/session-state-manager');
const cli = fs.readFileSync(path.join(sourceRoot, 'cli.js'), 'utf8');
const git = fs.readFileSync(path.join(sourceRoot, 'git.js'), 'utf8');
const core = fs.readFileSync(path.join(sourceRoot, 'core.js'), 'utf8');

test('manager uses shell-disabled Git argument arrays and has no external-write or agent-launch client', () => {
  assert.match(git, /spawnSync\('git', \['-c', 'core\.fsmonitor=false', \.\.\.args\]/);
  assert.match(git, /shell:\s*false/);
  assert.doesNotMatch(`${cli}\n${git}`, /require\(['"](?:https?|child_process)['"]\)\.(?:request|get)|fetch\s*\(/i);
  assert.doesNotMatch(cli, /function\s+dispatch|runner\.launch/i);
  assert.match(core, /automaticDispatch:\s*false/);
});

test('no autonomous destructive Git, merge, or cleanup commands are exposed', () => {
  for (const forbidden of [
    "['reset'",
    "['clean'",
    "['push'",
    "['merge'",
    "['worktree', 'remove'",
    "['branch', '-D'",
  ]) {
    assert.ok(!git.includes(forbidden), `unexpected destructive Git command: ${forbidden}`);
  }
  assert.match(git, /\['merge-tree', '--write-tree'/);
  assert.match(git, /GIT_OBJECT_DIRECTORY:\s*isolatedObjects/);
  assert.match(cli, /'recover-lock'/);
  assert.match(cli, /confirmHuman/);
});

test('checkout hooks and external filters are bounded before worktree creation', () => {
  assert.match(git, /core\.hooksPath=\$\{emptyHooks\}/);
  assert.match(git, /assertNoExternalCheckoutFilters\(repo\)/);
  assert.match(git, /check-attr', '--cached', '--stdin', '-z', 'filter'/);
  assert.match(git, /core\.fsmonitor=false/);
});
