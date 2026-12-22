'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {
  ManagerError,
  SCHEMA_VERSION,
  assertSafeDirectory,
  assertNoReparsePoints,
  validateIssueKey,
  validateRecord,
} = require('./core');

function createStore(commonDir) {
  const namespace = path.join(commonDir, 'session-state-manager');
  const recordsDir = path.join(namespace, 'stories');
  const stateLock = path.join(namespace, 'state.lock');
  const allocationLock = path.join(namespace, 'allocation.lock');

  function initialize() {
    assertSafeDirectory(commonDir, namespace, true);
    assertSafeDirectory(namespace, recordsDir, true);
  }

  function recordPath(key) {
    validateIssueKey(key);
    return assertNoReparsePoints(recordsDir, path.join(recordsDir, `${key}.json`), { allowMissing: true });
  }

  function read(key) {
    const file = recordPath(key);
    let data;
    try {
      data = fs.readFileSync(file, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
    let record;
    try {
      record = JSON.parse(data);
    } catch {
      throw new ManagerError(`State for ${key} is corrupt; it was left untouched.`, 'INVALID_STATE');
    }
    return validateRecord(record, key);
  }

  function list() {
    initialize();
    const records = [];
    for (const entry of fs.readdirSync(recordsDir, { withFileTypes: true })) {
      if (!entry.name.endsWith('.json')) continue;
      if (entry.isSymbolicLink() || !entry.isFile()) {
        throw new ManagerError(`State entry ${entry.name} is not a regular file; it was not followed.`, 'INVALID_STATE');
      }
      const key = entry.name.slice(0, -5);
      validateIssueKey(key);
      const record = read(key);
      if (record) records.push(record);
    }
    return records.sort((a, b) => a.storyKey.localeCompare(b.storyKey));
  }

  function atomicWrite(file, object) {
    const parent = path.dirname(file);
    assertSafeDirectory(namespace, parent, true);
    assertNoReparsePoints(namespace, file, { allowMissing: true });
    const temp = path.join(parent, `.${path.basename(file)}.${process.pid}.${crypto.randomBytes(8).toString('hex')}.tmp`);
    const payload = `${JSON.stringify(object, null, 2)}\n`;
    let fd;
    try {
      fd = fs.openSync(temp, 'wx', 0o600);
      fs.writeFileSync(fd, payload, 'utf8');
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fd = undefined;
      fs.renameSync(temp, file);
    } catch (error) {
      if (fd !== undefined) fs.closeSync(fd);
      try {
        fs.unlinkSync(temp);
      } catch {
        // A leftover uniquely named temp file is inert; never replace the target.
      }
      throw error;
    }
  }

  function write(record) {
    validateRecord(record, record.storyKey);
    atomicWrite(recordPath(record.storyKey), record);
  }

  function lockFile(kind) {
    if (kind === 'state') return stateLock;
    if (kind === 'allocation') return allocationLock;
    throw new ManagerError('Unknown lock type.', 'INVALID_LOCK');
  }

  async function withLock(kind, operation, options) {
    initialize();
    const file = lockFile(kind);
    assertNoReparsePoints(namespace, file, { allowMissing: true });
    const token = crypto.randomBytes(24).toString('hex');
    const lockData = {
      manager: 'session-state-manager',
      kind,
      pid: process.pid,
      host: require('node:os').hostname(),
      acquiredAt: new Date().toISOString(),
      token,
    };
    let fd;
    try {
      fd = fs.openSync(file, 'wx', 0o600);
    } catch (error) {
      if (error.code === 'EEXIST') {
        throw new ManagerError(`A ${kind} lock exists. It may be active or stale; inspect it and use explicit human recovery. It was not removed.`, 'LOCK_EXISTS');
      }
      throw error;
    }
    fs.writeFileSync(fd, `${JSON.stringify(lockData)}\n`, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    let succeeded = false;
    let failed = false;
    try {
      const result = await operation();
      succeeded = true;
      return result;
    } catch (error) {
      failed = true;
      throw error;
    } finally {
      if (succeeded || (failed && !(options && options.retainOnFailure))) {
        let current;
        try {
          current = JSON.parse(fs.readFileSync(file, 'utf8'));
        } catch {
          throw new ManagerError(`The ${kind} lock changed or became unreadable; human recovery is required.`, 'LOCK_OWNERSHIP');
        }
        if (current.token !== token) {
          throw new ManagerError(`The ${kind} lock ownership changed; human recovery is required.`, 'LOCK_OWNERSHIP');
        }
        fs.unlinkSync(file);
      }
    }
  }

  function lockInfo(kind) {
    const file = lockFile(kind);
    try {
      const stat = fs.lstatSync(file);
      if (stat.isSymbolicLink() || !stat.isFile()) {
        throw new ManagerError('Lock path is not a regular file; human inspection is required.', 'INVALID_LOCK');
      }
      return { file, data: JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      if (error instanceof ManagerError) throw error;
      throw new ManagerError('Lock file is unreadable or corrupt; it was not removed.', 'INVALID_LOCK');
    }
  }

  function recoverLock(kind, expectedToken) {
    const info = lockInfo(kind);
    if (!info) throw new ManagerError(`No ${kind} lock exists.`, 'NO_LOCK');
    if (!expectedToken || info.data.token !== expectedToken) {
      throw new ManagerError('Lock changed after human inspection; inspect again before recovery.', 'LOCK_OWNERSHIP');
    }
    fs.unlinkSync(info.file);
    return info.data;
  }

  return {
    namespace,
    recordsDir,
    stateLock,
    allocationLock,
    initialize,
    read,
    list,
    write,
    withLock,
    lockInfo,
    recoverLock,
  };
}

function makeRecord({ key, independent, dependsOn, baseCommit, worktreePath, now }) {
  return {
    schemaVersion: SCHEMA_VERSION,
    storyKey: key,
    source: { kind: 'jira', id: key, canonicalRef: `https://neerajkumarepam.atlassian.net/browse/${key}` },
    phase: 'requirements',
    status: 'blocked',
    independent,
    declaredBy: null,
    dependsOn,
    approvals: [],
    blockers: ['Worktree allocation is incomplete; human inspection is required.'],
    handoff: { summary: '', checkpointId: null },
    artifacts: [],
    git: { branch: `work/${key}`, worktreePath, baseCommit, lastObservedHead: baseCommit },
    agentRun: { adapter: null, runId: null, status: 'not-started' },
    completionEvidence: null,
    updatedAt: now,
  };
}

module.exports = { createStore, makeRecord };
