'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createStore, makeRecord } = require('../../scripts/session-state-manager/store');
const { ManagerError } = require('../../scripts/session-state-manager/core');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ssm-store-test-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const common = path.join(root, '.git');
  fs.mkdirSync(common);
  const store = createStore(common);
  store.initialize();
  return { root, store };
}

function sampleRecord(key) {
  const record = makeRecord({
    key,
    independent: false,
    dependsOn: [],
    baseCommit: 'a'.repeat(40),
    worktreePath: '../sample-worktrees/' + key,
    now: new Date().toISOString(),
  });
  record.declaredBy = 'test operator';
  record.independenceEvidence = { artifact: `output/stories/${key}/independence.md`, hash: 'b'.repeat(64) };
  record.artifacts = [`output/stories/${key}/independence.md`];
  return record;
}

test('atomic replacement preserves the previous valid record if rename fails', (t) => {
  const { store } = fixture(t);
  const record = sampleRecord('COD-31');
  store.write(record);
  const original = fs.readFileSync(path.join(store.recordsDir, 'COD-31.json'), 'utf8');
  const rename = fs.renameSync;
  fs.renameSync = () => { const error = new Error('injected rename failure'); error.code = 'EIO'; throw error; };
  try {
    record.phase = 'architecture';
    assert.throws(() => store.write(record), /injected rename failure/);
  } finally {
    fs.renameSync = rename;
  }
  assert.equal(fs.readFileSync(path.join(store.recordsDir, 'COD-31.json'), 'utf8'), original);
  assert.equal(store.read('COD-31').phase, 'requirements');
});

test('corrupt and unsupported state is rejected without modifying bytes', (t) => {
  const { store } = fixture(t);
  const file = path.join(store.recordsDir, 'COD-32.json');
  fs.writeFileSync(file, '{broken\n');
  const original = fs.readFileSync(file, 'utf8');
  assert.throws(() => store.read('COD-32'), ManagerError);
  assert.equal(fs.readFileSync(file, 'utf8'), original);
  fs.writeFileSync(file, JSON.stringify({ ...sampleRecord('COD-32'), schemaVersion: 99 }));
  const unsupported = fs.readFileSync(file, 'utf8');
  assert.throws(() => store.read('COD-32'), /unsupported schema/);
  assert.equal(fs.readFileSync(file, 'utf8'), unsupported);
});

test('failed operation leaves lock for explicit human recovery; stale lock is not auto-cleared', async (t) => {
  const { store } = fixture(t);
  await assert.rejects(store.withLock('state', async () => { throw new Error('interrupted'); }, { retainOnFailure: true }), /interrupted/);
  const info = store.lockInfo('state');
  assert.ok(info);
  await assert.rejects(store.withLock('state', async () => {}), (error) => error.code === 'LOCK_EXISTS');
  store.recoverLock('state', info.data.token);
  assert.equal(store.lockInfo('state'), null);
});

test('distinct allocation lock and state lock serialize independently', async (t) => {
  const { store } = fixture(t);
  await store.withLock('allocation', async () => {
    await store.withLock('state', async () => {});
  });
  assert.equal(store.lockInfo('allocation'), null);
  assert.equal(store.lockInfo('state'), null);
});
