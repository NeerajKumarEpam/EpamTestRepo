'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { makeRecord } = require('../../scripts/session-state-manager/store');
const {
  ManagerError,
  validateIssueKey,
  validateHuman,
  validateEvidence,
  sanitizeMarkdown,
  assertContained,
  assertNoReparsePoints,
  assertNoKeyCollision,
  validateRecord,
  detectDependencyCycle,
  evaluateQueue,
} = require('../../scripts/session-state-manager/core');

test('strict Jira key parser rejects path, option, normalization, and case variants', () => {
  for (const value of ['../COD-1', '-COD-1', 'COD/1', 'cod-1', 'COD-01', 'ＣＯＤ-1', 'COD-1.']) {
    assert.throws(() => validateIssueKey(value), ManagerError, value);
  }
  assert.equal(validateIssueKey('COD-20'), 'COD-20');
});

test('human and approval evidence values reject control characters and oversized input', () => {
  assert.throws(() => validateHuman('user\nname'));
  assert.throws(() => validateEvidence('x'.repeat(301)));
});

test('checkpoint sanitization bounds and redacts untrusted text', () => {
  const text = sanitizeMarkdown('  <img>API_KEY=should-not-leak | Bearer should-not-leak token=secret safe\r\n note ');
  assert.match(text, /^\[redacted\] \\| Bearer \[redacted\] \[redacted\] safe note$/);
  assert.ok(!text.includes('<img>'));
  assert.throws(() => sanitizeMarkdown(''));
  assert.throws(() => sanitizeMarkdown('x'.repeat(1001)));
});

test('canonical containment rejects traversal and symlink/reparse paths', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ssm-path-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'ssm-path-outside-'));
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }));
  assert.throws(() => assertContained(root, path.join(root, '..', 'escape')));
  const link = path.join(root, 'link');
  try {
    fs.symlinkSync(outside, link, process.platform === 'win32' ? 'junction' : 'dir');
  } catch (error) {
    t.skip(`Symlink/reparse-point creation unavailable: ${error.code || error.message}`);
    return;
  }
  assert.throws(() => assertNoReparsePoints(root, path.join(link, 'file'), { allowMissing: true }), /symbolic link|reparse point/i);
});

test('normalization/case collisions are rejected', () => {
  assert.throws(() => assertNoKeyCollision(['COD-1'], 'cod-1'), /collides/);
  assert.throws(() => assertNoKeyCollision(['É-1'], 'E\u0301-1'), /collides/);
});

test('schema validator rejects approval data without explicit evidence fields', () => {
  const record = makeRecord({
    key: 'COD-20',
    independent: true,
    dependsOn: [],
    baseCommit: 'a'.repeat(40),
    worktreePath: '../sample-worktrees/COD-20',
    now: new Date().toISOString(),
  });
  record.status = 'active';
  record.declaredBy = 'test operator';
  record.blockers = [];
  record.independenceEvidence = { artifact: 'output/stories/COD-20/independence.md', hash: 'b'.repeat(64) };
  record.artifacts = ['output/stories/COD-20/independence.md'];
  record.approvals = [{ gate: 'requirements', evidenceRef: '', human: '', confirmedAt: '' }];
  assert.throws(() => validateRecord(record), /Approval evidence/);
});

test('completed state cannot be declared without separate completion evidence', () => {
  const record = makeRecord({
    key: 'COD-24',
    independent: false,
    dependsOn: [],
    baseCommit: 'a'.repeat(40),
    worktreePath: '../sample-worktrees/COD-24',
    now: new Date().toISOString(),
  });
  record.declaredBy = 'test operator';
  record.independenceEvidence = { artifact: 'output/stories/COD-24/independence.md', hash: 'b'.repeat(64) };
  record.artifacts = ['output/stories/COD-24/independence.md'];
  record.phase = 'complete';
  record.status = 'complete';
  assert.throws(() => validateRecord(record), /completion evidence/);
});

test('dependency cycle detection catches cycles and queue requires declared gates and dependencies', () => {
  const cyclic = new Map([
    ['COD-1', { dependsOn: ['COD-2'] }],
    ['COD-2', { dependsOn: ['COD-1'] }],
  ]);
  assert.equal(detectDependencyCycle(cyclic), true);
  const dependency = { storyKey: 'COD-21', status: 'active', phase: 'implementation', independent: true, dependsOn: [], approvals: [
    { gate: 'requirements', evidenceArtifact: 'proof.md', evidenceHash: 'a'.repeat(64) },
    { gate: 'architecture', evidenceArtifact: 'proof.md', evidenceHash: 'a'.repeat(64) },
    { gate: 'design-review', evidenceArtifact: 'proof.md', evidenceHash: 'a'.repeat(64) },
  ] };
  const blocked = { storyKey: 'COD-22', status: 'active', phase: 'implementation', independent: true, dependsOn: ['COD-21'], approvals: [
    { gate: 'requirements', evidenceArtifact: 'proof.md', evidenceHash: 'a'.repeat(64) },
    { gate: 'architecture', evidenceArtifact: 'proof.md', evidenceHash: 'a'.repeat(64) },
    { gate: 'design-review', evidenceArtifact: 'proof.md', evidenceHash: 'a'.repeat(64) },
  ] };
  const graph = new Map([[dependency.storyKey, dependency], [blocked.storyKey, blocked]]);
  assert.deepEqual(evaluateQueue(graph).eligible, [], 'persisted approval-shaped state is not approval evidence');
  assert.deepEqual(evaluateQueue(graph, () => true).eligible, [], 'independence state is not a human declaration artifact');
  assert.deepEqual(evaluateQueue(graph, () => true, () => true).eligible, [
    { storyKey: 'COD-21', mode: 'operator-queue' },
  ]);
  dependency.status = 'complete';
  assert.equal(evaluateQueue(graph, () => true, () => true).eligible.length, 0,
    'completed status alone is not dependency completion evidence');
  assert.equal(evaluateQueue(graph, () => true, () => true, () => true).eligible.length, 1);
  const missingApproval = { ...blocked, storyKey: 'COD-23', dependsOn: [], approvals: [] };
  assert.equal(evaluateQueue(new Map([[missingApproval.storyKey, missingApproval]]), () => true, () => true).eligible.length, 0);
  assert.equal(evaluateQueue(new Map()).automaticDispatch, false);
});
