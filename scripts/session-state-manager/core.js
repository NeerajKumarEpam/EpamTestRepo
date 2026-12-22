'use strict';

const fs = require('node:fs');
const path = require('node:path');

const SCHEMA_VERSION = 1;
const ISSUE_KEY = /^[A-Z][A-Z0-9]{1,9}-[1-9][0-9]{0,8}$/;
const PHASES = [
  'requirements',
  'architecture',
  'design-review',
  'implementation',
  'verification',
  'code-review',
  'complete',
];
const REQUIRED_QUEUE_APPROVALS = ['requirements', 'architecture', 'design-review'];

class ManagerError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ManagerError';
    this.code = code || 'MANAGER_ERROR';
  }
}

function validateIssueKey(value) {
  if (typeof value !== 'string' || !ISSUE_KEY.test(value)) {
    throw new ManagerError('Expected a strict Jira issue key such as COD-20.', 'INVALID_ISSUE_KEY');
  }
  return value;
}

function validateHuman(value) {
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 100 ||
      /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/i.test(value)) {
    throw new ManagerError('Human identifier must be 1–100 printable characters.', 'INVALID_HUMAN');
  }
  return value.trim();
}

function validateEvidence(value) {
  if (typeof value !== 'string' || value.trim().length < 1 || value.trim().length > 300 ||
      /[\u0000-\u001f\u007f]/.test(value)) {
    throw new ManagerError('Approval evidence reference must be 1–300 printable characters.', 'INVALID_EVIDENCE');
  }
  return value.trim();
}

function sanitizeMarkdown(value) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 1000) {
    throw new ManagerError('Checkpoint text must be 1–1000 characters.', 'INVALID_CHECKPOINT');
  }
  const cleaned = value.normalize('NFC')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/(?:sk|pk|api|access|secret)[-_ ]?(?:key|token)\s*[:=]\s*\S+/gi, '[redacted]')
    .replace(/(?:token|password|passwd|authorization|secret|api[_-]?key)\s*[:=]\s*\S+/gi, '[redacted]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\|/g, '\\|')
    .trim();
  if (!cleaned) throw new ManagerError('Checkpoint text is empty after sanitization.', 'INVALID_CHECKPOINT');
  return cleaned.slice(0, 500);
}

function isWithin(root, candidate) {
  const relative = path.relative(root, candidate);
  return relative === '' || (relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative));
}

function assertContained(root, candidate, label) {
  const canonicalRoot = path.resolve(root);
  const canonicalCandidate = path.resolve(candidate);
  if (!isWithin(canonicalRoot, canonicalCandidate)) {
    throw new ManagerError(`${label || 'Path'} is outside its approved root.`, 'PATH_ESCAPE');
  }
  return canonicalCandidate;
}

function assertNoReparsePoints(trustedRoot, candidate, options) {
  const root = fs.realpathSync(trustedRoot);
  const target = assertContained(root, candidate, 'Path');
  const relative = path.relative(root, target);
  if (relative === '') return target;
  let current = root;
  for (const component of relative.split(path.sep)) {
    if (!component || component === '.' || component === '..') {
      throw new ManagerError('Path contains an unsafe component.', 'UNSAFE_PATH');
    }
    current = path.join(current, component);
    let stat;
    try {
      stat = fs.lstatSync(current);
    } catch (error) {
      if (error.code === 'ENOENT' && options && options.allowMissing) continue;
      throw error;
    }
    if (stat.isSymbolicLink()) {
      throw new ManagerError('Path crosses a symbolic link or reparse point.', 'REPARSE_POINT');
    }
    if (current !== target && !stat.isDirectory()) {
      throw new ManagerError('Path ancestor is not a directory.', 'UNSAFE_PATH');
    }
  }
  return target;
}

function assertSafeDirectory(root, candidate, create) {
  const target = assertNoReparsePoints(root, candidate, { allowMissing: true });
  const relative = path.relative(path.resolve(root), target);
  let current = fs.realpathSync(root);
  for (const component of relative ? relative.split(path.sep) : []) {
    current = path.join(current, component);
    try {
      const stat = fs.lstatSync(current);
      if (stat.isSymbolicLink() || !stat.isDirectory()) {
        throw new ManagerError('Directory path contains a link or non-directory component.', 'UNSAFE_PATH');
      }
    } catch (error) {
      if (error.code !== 'ENOENT' || !create) throw error;
      fs.mkdirSync(current);
    }
  }
  return target;
}

function assertNoKeyCollision(keys, requested) {
  const normalized = requested.normalize('NFC').toLocaleLowerCase('en-US');
  for (const key of keys) {
    if (key !== requested && key.normalize('NFC').toLocaleLowerCase('en-US') === normalized) {
      throw new ManagerError(`Issue key collides with existing key ${key}.`, 'KEY_COLLISION');
    }
  }
}

function validateRecord(record, expectedKey) {
  if (!record || typeof record !== 'object' || Array.isArray(record) ||
      record.schemaVersion !== SCHEMA_VERSION) {
    throw new ManagerError('Story state is corrupt or uses an unsupported schema version; it was not changed.', 'INVALID_STATE');
  }
  validateIssueKey(record.storyKey);
  if (expectedKey && record.storyKey !== expectedKey) {
    throw new ManagerError('Story state identity does not match its filename.', 'INVALID_STATE');
  }
  if (!PHASES.includes(record.phase) ||
      !['active', 'blocked', 'complete'].includes(record.status) ||
      typeof record.independent !== 'boolean' ||
      typeof record.declaredBy !== 'string' || !record.declaredBy.trim() ||
      !record.independenceEvidence || typeof record.independenceEvidence.artifact !== 'string' ||
      !/^[a-f0-9]{64}$/.test(record.independenceEvidence.hash || '') ||
      record.independenceEvidence.artifact !== `output/stories/${record.storyKey}/independence.md` ||
      path.isAbsolute(record.independenceEvidence.artifact) ||
      record.independenceEvidence.artifact.split(/[\\/]/).includes('..') ||
      !Array.isArray(record.dependsOn) ||
      !Array.isArray(record.approvals) ||
      !Array.isArray(record.artifacts)) {
    throw new ManagerError('Story state fields are invalid; it was not changed.', 'INVALID_STATE');
  }
  if (!record.source || record.source.kind !== 'jira' || record.source.id !== record.storyKey ||
      record.source.canonicalRef !== `https://neerajkumarepam.atlassian.net/browse/${record.storyKey}` ||
      !record.git || record.git.branch !== `work/${record.storyKey}` ||
      typeof record.git.worktreePath !== 'string' || path.isAbsolute(record.git.worktreePath) ||
      /[\u0000-\u001f\u007f]/.test(record.git.worktreePath) ||
      !/^[a-f0-9]{40,64}$/i.test(record.git.baseCommit || '') ||
      !/^[a-f0-9]{40,64}$/i.test(record.git.lastObservedHead || '') ||
      typeof record.updatedAt !== 'string' || Number.isNaN(Date.parse(record.updatedAt)) ||
      !record.handoff || typeof record.handoff.summary !== 'string' ||
      !Array.isArray(record.blockers) || record.blockers.some((item) => typeof item !== 'string') ||
      !record.agentRun || record.agentRun.status !== 'not-started') {
    throw new ManagerError('Story state identity or fields are invalid; it was not changed.', 'INVALID_STATE');
  }
  for (const key of record.dependsOn) validateIssueKey(key);
  if (new Set(record.dependsOn).size !== record.dependsOn.length || record.dependsOn.includes(record.storyKey)) {
    throw new ManagerError('Story dependency list is invalid.', 'INVALID_STATE');
  }
  const approvalGates = new Set();
  for (const approval of record.approvals) {
    if (!approval || !PHASES.slice(0, -1).includes(approval.gate) ||
        typeof approval.evidenceRef !== 'string' || !approval.evidenceRef.trim() ||
        typeof approval.human !== 'string' || !approval.human.trim() ||
        typeof approval.confirmedAt !== 'string' || Number.isNaN(Date.parse(approval.confirmedAt)) ||
        typeof approval.evidenceArtifact !== 'string' || !approval.evidenceArtifact ||
        typeof approval.evidenceHash !== 'string' || !/^[a-f0-9]{64}$/.test(approval.evidenceHash)) {
      throw new ManagerError('Approval evidence in state is invalid.', 'INVALID_STATE');
    }
    if (approvalGates.has(approval.gate)) throw new ManagerError('Duplicate gate approval in state.', 'INVALID_STATE');
    if (!record.artifacts.includes(approval.evidenceArtifact)) {
      throw new ManagerError('Approval evidence artifact is not listed in state.', 'INVALID_STATE');
    }
    approvalGates.add(approval.gate);
  }
  for (const artifact of record.artifacts) {
    if (typeof artifact !== 'string' || !artifact || path.isAbsolute(artifact) ||
        artifact.split(/[\\/]/).includes('..')) {
      throw new ManagerError('Artifact path in state is invalid.', 'INVALID_STATE');
    }
    if (!record.artifacts.includes(record.independenceEvidence.artifact)) {
      throw new ManagerError('Independence evidence artifact is not listed in state.', 'INVALID_STATE');
    }
    if (record.status === 'complete') {
      if (!record.completionEvidence ||
          record.completionEvidence.artifact !== `output/stories/${record.storyKey}/completion.md` ||
          !/^[a-f0-9]{64}$/.test(record.completionEvidence.hash || '') ||
          !record.artifacts.includes(record.completionEvidence.artifact)) {
        throw new ManagerError('Completed state lacks valid completion evidence.', 'INVALID_STATE');
      }
    } else if (record.completionEvidence !== null) {
      throw new ManagerError('Non-complete state contains completion evidence.', 'INVALID_STATE');
    }
  }
  if ((record.status === 'complete') !== (record.phase === 'complete')) {
    throw new ManagerError('Completion status and phase do not agree.', 'INVALID_STATE');
  }
  return record;
}

function hasApproval(record, gate, verifier) {
  return record.approvals.some((approval) => approval.gate === gate &&
    typeof approval.evidenceArtifact === 'string' &&
    /^[a-f0-9]{64}$/.test(approval.evidenceHash || '') &&
    typeof verifier === 'function' && verifier(record, approval));
}

function detectDependencyCycle(records) {
  const visiting = new Set();
  const visited = new Set();
  function visit(key) {
    if (visiting.has(key)) return true;
    if (visited.has(key)) return false;
    visiting.add(key);
    const record = records.get(key);
    if (record) {
      for (const dependency of record.dependsOn) {
        if (visit(dependency)) return true;
      }
    }
    visiting.delete(key);
    visited.add(key);
    return false;
  }
  for (const key of records.keys()) {
    if (visit(key)) return true;
  }
  return false;
}

function evaluateQueue(records, approvalVerifier, independenceVerifier, completionVerifier) {
  const queue = [];
  const blocked = [];
  for (const record of records.values()) {
    if (record.status === 'complete' || record.phase === 'complete') continue;
    const blockers = [];
    if (record.status !== 'active') blockers.push(`story status is ${record.status}`);
    if (PHASES.indexOf(record.phase) < PHASES.indexOf('implementation')) {
      blockers.push('story has not passed the implementation start gate');
    }
    if (!record.independent || typeof independenceVerifier !== 'function' || !independenceVerifier(record)) {
      blockers.push('human independence declaration is not affirmative or its evidence is invalid');
    }
    for (const gate of REQUIRED_QUEUE_APPROVALS) {
      if (!hasApproval(record, gate, approvalVerifier)) blockers.push(`approval required: ${gate}`);
    }
    for (const key of record.dependsOn) {
      const dependency = records.get(key);
      if (!dependency || dependency.status !== 'complete' ||
          typeof completionVerifier !== 'function' || !completionVerifier(dependency)) {
        blockers.push(`dependency incomplete: ${key}`);
      }
    }
    if (blockers.length === 0) queue.push({ storyKey: record.storyKey, mode: 'operator-queue' });
    else blocked.push({ storyKey: record.storyKey, blockers });
  }
  return {
    mode: 'operator-queue',
    automaticDispatch: false,
    limitation: 'No supported host agent-launch API, resource signal, or enforceable runner boundary is configured.',
    eligible: queue,
    blocked,
  };
}

module.exports = {
  ManagerError,
  SCHEMA_VERSION,
  PHASES,
  REQUIRED_QUEUE_APPROVALS,
  validateIssueKey,
  validateHuman,
  validateEvidence,
  sanitizeMarkdown,
  isWithin,
  assertContained,
  assertNoReparsePoints,
  assertSafeDirectory,
  assertNoKeyCollision,
  validateRecord,
  hasApproval,
  detectDependencyCycle,
  evaluateQueue,
};
