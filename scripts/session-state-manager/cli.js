#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const readline = require('node:readline/promises');
const { stdin, stdout } = require('node:process');
const {
  ManagerError,
  PHASES,
  REQUIRED_QUEUE_APPROVALS,
  validateIssueKey,
  validateHuman,
  validateEvidence,
  sanitizeMarkdown,
  assertNoKeyCollision,
  assertNoReparsePoints,
  assertSafeDirectory,
  hasApproval,
  detectDependencyCycle,
  evaluateQueue,
} = require('./core');
const { createStore } = require('./store');
const {
  runGit,
  discoverRepo,
  branchExists,
  listWorktrees,
  allocateWorktree,
  changedPaths,
  conflictPreflight,
  assertExpectedWorktree,
} = require('./git');

function parseArgs(argv) {
  const command = argv[0];
  if (!command) throw new ManagerError('A command is required. Use --help for usage.', 'USAGE');
  const positional = [];
  const flags = {};
  for (let i = 1; i < argv.length; i += 1) {
    const item = argv[i];
    if (!item.startsWith('--')) {
      positional.push(item);
      continue;
    }
    const name = item.slice(2);
    if (!name || Object.prototype.hasOwnProperty.call(flags, name)) {
      throw new ManagerError(`Invalid or repeated option: ${item}`, 'USAGE');
    }
    const value = argv[i + 1];
    if (!value || value.startsWith('--')) throw new ManagerError(`Option ${item} requires a value.`, 'USAGE');
    flags[name] = value;
    i += 1;
  }
  return { command, positional, flags };
}

function requireFlag(flags, name) {
  if (!Object.prototype.hasOwnProperty.call(flags, name)) {
    throw new ManagerError(`Required option --${name} is missing.`, 'USAGE');
  }
  return flags[name];
}

function assertOnlyFlags(flags, allowed) {
  for (const flag of Object.keys(flags)) {
    if (!allowed.includes(flag)) throw new ManagerError(`Unknown option --${flag}.`, 'USAGE');
  }
}

function ensureCount(positional, min, max) {
  if (positional.length < min || positional.length > max) {
    throw new ManagerError('Unexpected number of positional arguments.', 'USAGE');
  }
}

async function confirmHuman(prompt, expected) {
  const rl = readline.createInterface({ input: stdin, output: process.stderr });
  try {
    const answer = await rl.question(`${prompt}\nType ${expected} to confirm: `);
    if (answer !== expected) throw new ManagerError('Human confirmation did not match; no approval or recovery was recorded.', 'CONFIRMATION_REQUIRED');
  } finally {
    rl.close();
  }
}

function writeOrReuseArtifact(file, content, label) {
  let existing;
  try {
    existing = fs.readFileSync(file, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (existing !== undefined) {
    if (existing !== content) {
      throw new ManagerError(`${label} already exists with different content; human inspection is required.`, 'ARTIFACT_CONFLICT');
    }
    return;
  }
  const fd = fs.openSync(file, 'wx', 0o600);
  try {
    fs.writeFileSync(fd, content, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
}

function print(value) {
  process.stdout.write(`${JSON.stringify(value, null, 2)}\n`);
}

function normalizePaths(items) {
  return items.map((item) => item.replace(/\\/g, '/').normalize('NFC').toLocaleLowerCase('en-US'));
}

function verifyApprovalArtifact(repo, record, approval) {
  const relative = approval.evidenceArtifact;
  if (typeof relative !== 'string' || path.isAbsolute(relative) ||
      relative.split(/[\\/]/).includes('..') ||
      !relative.startsWith(`output/stories/${record.storyKey}/approvals/approval-${approval.gate}-`) ||
      !record.artifacts.includes(relative)) return false;
  try {
    const worktree = assertExpectedWorktree(repo, record);
    const file = path.resolve(worktree, relative);
    assertNoReparsePoints(worktree, file, { allowMissing: false });
    const bytes = fs.readFileSync(file);
    const content = bytes.toString('utf8');
    return crypto.createHash('sha256').update(bytes).digest('hex') === approval.evidenceHash &&
      content.includes(`# Human approval: ${record.storyKey} / ${approval.gate}`) &&
      content.includes(`- Evidence reference: ${approval.evidenceRef}`) &&
      content.includes(`- Human: ${sanitizeMarkdown(approval.human)}`) &&
      content.includes(`- Confirmed at: ${approval.confirmedAt}`);
  } catch {
    return false;
  }
}

function approvalVerifier(repo) {
  return (record, approval) => verifyApprovalArtifact(repo, record, approval);
}

function verifyIndependenceArtifact(repo, record) {
  const evidence = record.independenceEvidence;
  if (!evidence || typeof evidence.artifact !== 'string' || path.isAbsolute(evidence.artifact) ||
      evidence.artifact.split(/[\\/]/).includes('..')) return false;
  try {
    const worktree = assertExpectedWorktree(repo, record);
    const file = path.resolve(worktree, evidence.artifact);
    assertNoReparsePoints(worktree, file, { allowMissing: false });
    const bytes = fs.readFileSync(file);
    const content = bytes.toString('utf8');
    const declared = record.independent ? 'yes' : 'no';
    const dependencies = record.dependsOn.join(', ') || 'none';
    return crypto.createHash('sha256').update(bytes).digest('hex') === evidence.hash &&
      content.includes(`- Independence declared: ${declared}`) &&
      content.includes(`- Dependencies: ${dependencies}`);
  } catch {
    return false;
  }
}

function independenceVerifier(repo) {
  return (record) => verifyIndependenceArtifact(repo, record);
}

function verifyCompletionArtifact(repo, record) {
  const evidence = record.completionEvidence;
  if (!evidence || evidence.artifact !== `output/stories/${record.storyKey}/completion.md` ||
      !record.artifacts.includes(evidence.artifact)) return false;
  try {
    const worktree = assertExpectedWorktree(repo, record);
    const file = path.resolve(worktree, evidence.artifact);
    assertNoReparsePoints(worktree, file, { allowMissing: false });
    const bytes = fs.readFileSync(file);
    const content = bytes.toString('utf8');
    return crypto.createHash('sha256').update(bytes).digest('hex') === evidence.hash &&
      content.includes(`# Completion: ${record.storyKey}`) &&
      content.includes('- Marked complete after explicit interactive confirmation.');
  } catch {
    return false;
  }
}

function completionVerifier(repo) {
  return (record) => verifyCompletionArtifact(repo, record);
}

function evaluateStoryResume(repo, record, records) {
  const blockers = [];
  if (record.status !== 'active' || record.phase === 'complete') {
    blockers.push(record.status === 'complete' ? 'story is complete and cannot be resumed' : 'story is not active');
  }
  if (record.status === 'blocked') blockers.push(...record.blockers);
  if (record.status === 'complete' && !verifyCompletionArtifact(repo, record)) {
    blockers.push('completion evidence is missing or invalid');
  }
  if (!verifyIndependenceArtifact(repo, record)) blockers.push('human independence declaration evidence is missing or invalid');
  let worktree;
  let safeWorktree = true;
  try {
    worktree = assertExpectedWorktree(repo, record);
  } catch {
    blockers.push('worktree path differs from the approved sibling location or is unsafe');
    safeWorktree = false;
    worktree = path.resolve(repo.root, record.git.worktreePath);
  }
  if (safeWorktree) {
    try {
      assertNoReparsePoints(fs.realpathSync(path.dirname(worktree)), worktree, { allowMissing: false });
    } catch {
      blockers.push('worktree path is missing or unsafe');
      safeWorktree = false;
    }
  }
  const registered = safeWorktree && listWorktrees(repo.root).some((entry) => path.resolve(entry).toLocaleLowerCase('en-US') === worktree.toLocaleLowerCase('en-US'));
  if (!registered) blockers.push('Git does not list the expected worktree');
  let head = null;
  let dirty = null;
  if (registered) {
    if (runGit(worktree, ['branch', '--show-current']).output !== record.git.branch) blockers.push('worktree branch does not match state');
    head = runGit(worktree, ['rev-parse', '--verify', 'HEAD']).output;
    if (head !== record.git.lastObservedHead) blockers.push('HEAD changed since the last manager checkpoint');
    dirty = runGit(worktree, ['status', '--porcelain', '--untracked-files=all']).output.length > 0;
  }
  if (!branchExists(repo.root, record.git.branch)) blockers.push('story branch is missing');
  if (record.source.id !== record.storyKey || record.source.kind !== 'jira') blockers.push('source identity does not match the issue key');
  for (const artifact of safeWorktree ? record.artifacts : []) {
    if (typeof artifact !== 'string' || path.isAbsolute(artifact) || artifact.split(/[\\/]/).includes('..')) {
      blockers.push('artifact path is invalid');
      continue;
    }
    const artifactPath = path.resolve(worktree, artifact);
    try {
      assertNoReparsePoints(worktree, artifactPath, { allowMissing: false });
      if (!fs.statSync(artifactPath).isFile()) blockers.push('artifact is not a regular file');
    } catch {
      blockers.push('artifact is missing or unsafe');
    }
  }
  for (const gate of REQUIRED_QUEUE_APPROVALS) {
    if (!hasApproval(record, gate, approvalVerifier(repo))) blockers.push(`approval evidence missing or invalid: ${gate}`);
  }
  for (const dependencyKey of record.dependsOn) {
    const dependency = records.find((item) => item.storyKey === dependencyKey);
    if (!dependency || dependency.status !== 'complete' || !verifyCompletionArtifact(repo, dependency)) {
      blockers.push(`dependency incomplete: ${dependencyKey}`);
    }
  }
  return { storyKey: record.storyKey, valid: blockers.length === 0, blockers, head, dirty };
}

async function main(argv) {
  if (argv[0] === '--help' || argv[0] === '-h') {
    process.stdout.write([
      'Usage: node scripts/session-state-manager/cli.js <command>',
      'Commands: register, list, status, resume, approve, checkpoint, phase, complete, plan, conflicts, recover-lock',
      'Queue mode only: no agent dispatch, merge, or worktree cleanup is provided.',
      '',
    ].join('\n'));
    return;
  }
  const { command, positional, flags } = parseArgs(argv);
  const repo = discoverRepo(process.cwd());
  const store = createStore(repo.commonDir);
  store.initialize();

  if (command === 'register') {
    ensureCount(positional, 1, 1);
    assertOnlyFlags(flags, ['independent', 'depends-on', 'human']);
    const key = validateIssueKey(positional[0]);
    const independence = requireFlag(flags, 'independent');
    if (independence !== 'yes' && independence !== 'no') {
      throw new ManagerError('--independent must be exactly yes or no, declared by a human.', 'USAGE');
    }
    const human = validateHuman(requireFlag(flags, 'human'));
    const dependsOn = flags['depends-on'] ? flags['depends-on'].split(',').map(validateIssueKey) : [];
    if (new Set(dependsOn).size !== dependsOn.length || dependsOn.includes(key)) {
      throw new ManagerError('Dependencies must be unique and cannot include the story itself.', 'INVALID_DEPENDENCY');
    }
    await confirmHuman(
      `Register ${key} with independence declared ${independence}. Dependencies: ${dependsOn.join(', ') || 'none'}. Human: ${human}`,
      `DECLARE ${key} INDEPENDENT ${independence} DEPENDS ${dependsOn.join(',') || 'none'}`,
    );
    const base = path.dirname(repo.root);
    const worktreeBase = path.resolve(base, `${path.basename(repo.root)}-worktrees`);
    const record = await store.withLock('allocation', async () => store.withLock('state', async () => {
      const current = store.list();
      assertNoKeyCollision(current.map((item) => item.storyKey), key);
      if (store.read(key)) throw new ManagerError(`Story ${key} is already registered.`, 'STORY_EXISTS');
      const map = new Map(current.map((item) => [item.storyKey, item]));
      for (const dependency of dependsOn) {
        if (!map.has(dependency)) throw new ManagerError(`Dependency ${dependency} must be registered first.`, 'INVALID_DEPENDENCY');
      }
      map.set(key, { storyKey: key, dependsOn });
      if (detectDependencyCycle(map)) throw new ManagerError('Dependency graph contains a cycle.', 'DEPENDENCY_CYCLE');
      return allocateWorktree(repo, key, worktreeBase, store, {
        independent: independence === 'yes',
        dependsOn,
        name: human,
      });
    }), { retainOnFailure: true });
    print({ registered: key, status: record.status, branch: record.git.branch, worktree: record.git.worktreePath, artifacts: record.artifacts });
    return;
  }

  if (command === 'list') {
    ensureCount(positional, 0, 0);
    assertOnlyFlags(flags, []);
    print({ stories: store.list().map((record) => ({ storyKey: record.storyKey, phase: record.phase, status: record.status })) });
    return;
  }

  if (command === 'status' || command === 'resume') {
    ensureCount(positional, 1, 1);
    assertOnlyFlags(flags, []);
    const key = validateIssueKey(positional[0]);
    const record = store.read(key);
    if (!record) throw new ManagerError(`Story ${key} is not registered.`, 'NOT_FOUND');
    const result = evaluateStoryResume(repo, record, store.list());
    print({ ...result, phase: record.phase, status: record.status, independenceDeclared: record.independent && verifyIndependenceArtifact(repo, record), approvals: record.approvals.filter((a) => verifyApprovalArtifact(repo, record, a)).map((a) => a.gate), artifacts: record.artifacts });
    if (command === 'resume' && !result.valid) process.exitCode = 2;
    return;
  }

  if (command === 'approve') {
    ensureCount(positional, 1, 1);
    assertOnlyFlags(flags, ['gate', 'evidence', 'human']);
    const key = validateIssueKey(positional[0]);
    const gate = requireFlag(flags, 'gate');
    const evidenceRef = validateEvidence(requireFlag(flags, 'evidence'));
    const human = validateHuman(requireFlag(flags, 'human'));
    if (!PHASES.slice(0, -1).includes(gate)) throw new ManagerError('Unknown approval gate.', 'INVALID_GATE');
    const sanitizedEvidence = sanitizeMarkdown(evidenceRef);
    await confirmHuman(`Approval requested for ${key} at ${gate}. Evidence reference: ${sanitizedEvidence}`, `APPROVE ${key} ${gate}`);
    const result = await store.withLock('state', async () => {
      const record = store.read(key);
      if (!record) throw new ManagerError(`Story ${key} is not registered.`, 'NOT_FOUND');
      if (record.phase !== gate || record.status !== 'active') throw new ManagerError('Only the active phase can receive a human approval.', 'INVALID_TRANSITION');
      const worktree = assertExpectedWorktree(repo, record);
      const artifactDirectory = path.join(worktree, 'output', 'stories', key, 'approvals');
      assertSafeDirectory(worktree, artifactDirectory, true);
      const artifact = `output/stories/${key}/approvals/approval-${gate}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.md`;
      const artifactPath = path.resolve(worktree, artifact);
      assertNoReparsePoints(worktree, artifactPath, { allowMissing: true });
      const confirmedAt = new Date().toISOString();
      const artifactContent = [
        `# Human approval: ${key} / ${gate}`,
        '',
        '- Recorded after explicit interactive confirmation.',
        `- Human: ${sanitizeMarkdown(human)}`,
        `- Evidence reference: ${sanitizedEvidence}`,
        `- Confirmed at: ${confirmedAt}`,
        '',
      ].join('\n');
      const fd = fs.openSync(artifactPath, 'wx', 0o600);
      fs.writeFileSync(fd, artifactContent, 'utf8');
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      const evidenceHash = crypto.createHash('sha256').update(artifactContent).digest('hex');
      record.approvals = record.approvals.filter((item) => item.gate !== gate);
      record.approvals.push({
        gate,
        evidenceRef: sanitizedEvidence,
        evidenceArtifact: artifact,
        evidenceHash,
        human,
        confirmedAt,
      });
      record.artifacts.push(artifact);
      record.updatedAt = new Date().toISOString();
      store.write(record);
      return record;
    });
    print({ storyKey: key, approval: result.approvals[result.approvals.length - 1] });
    return;
  }

  if (command === 'checkpoint') {
    ensureCount(positional, 1, 1);
    assertOnlyFlags(flags, ['summary', 'human']);
    const key = validateIssueKey(positional[0]);
    const summary = sanitizeMarkdown(requireFlag(flags, 'summary'));
    const human = validateHuman(requireFlag(flags, 'human'));
    const requestHash = crypto.createHash('sha256').update(`${human}\0${summary}`).digest('hex');
    const checkpointId = requestHash;
    const artifact = `output/stories/${key}/checkpoint-${checkpointId}.md`;
    const content = `# Checkpoint ${checkpointId}\n\n- Human: ${sanitizeMarkdown(human)}\n\n${summary}\n`;
    await confirmHuman(
      `Checkpoint for ${key} will write this exact tracked Markdown content:\n\n${content}\nConfirm you reviewed it and it contains no credentials or secrets.`,
      `SAVE ${key} CHECKPOINT WITHOUT SECRETS`,
    );
    const record = await store.withLock('state', async () => {
      const current = store.read(key);
      if (!current || current.status !== 'active') throw new ManagerError('An active registered story is required.', 'NOT_FOUND');
      const worktree = assertExpectedWorktree(repo, current);
      const artifactRoot = path.join(worktree, 'output', 'stories', key);
      assertNoReparsePoints(worktree, artifactRoot, { allowMissing: false });
      const target = path.resolve(worktree, artifact);
      assertNoReparsePoints(worktree, target, { allowMissing: true });
      writeOrReuseArtifact(target, content, 'Checkpoint artifact');
      if (!current.artifacts.includes(artifact)) current.artifacts.push(artifact);
      current.handoff = { summary, checkpointId };
      current.git.lastObservedHead = runGit(worktree, ['rev-parse', '--verify', 'HEAD']).output;
      current.updatedAt = new Date().toISOString();
      store.write(current);
      return current;
    });
    print({ storyKey: key, checkpointId: record.handoff.checkpointId, artifacts: record.artifacts });
    return;
  }

  if (command === 'phase') {
    ensureCount(positional, 1, 1);
    assertOnlyFlags(flags, ['to', 'human']);
    const key = validateIssueKey(positional[0]);
    const to = requireFlag(flags, 'to');
    const human = validateHuman(requireFlag(flags, 'human'));
    if (!PHASES.includes(to) || to === 'complete') throw new ManagerError('Use complete to close a story; phase accepts a forward lifecycle phase.', 'INVALID_PHASE');
    const record = await store.withLock('state', async () => {
      const current = store.read(key);
      if (!current || current.status !== 'active') throw new ManagerError('An active registered story is required.', 'NOT_FOUND');
      const index = PHASES.indexOf(current.phase);
      if (PHASES[index + 1] !== to || !hasApproval(current, current.phase, approvalVerifier(repo))) {
        throw new ManagerError('Phase transitions are forward-only and require approval of the current phase.', 'INVALID_TRANSITION');
      }
      current.phase = to;
      current.declaredBy = current.declaredBy || human;
      current.updatedAt = new Date().toISOString();
      store.write(current);
      return current;
    });
    print({ storyKey: key, phase: record.phase });
    return;
  }

  if (command === 'complete') {
    ensureCount(positional, 1, 1);
    assertOnlyFlags(flags, ['human']);
    const key = validateIssueKey(positional[0]);
    const human = validateHuman(requireFlag(flags, 'human'));
    await confirmHuman(`Mark ${key} complete after reviewing its gate evidence. Human: ${human}`, `COMPLETE ${key}`);
    const record = await store.withLock('state', async () => {
      const current = store.read(key);
      if (!current || current.phase !== 'code-review' || current.status !== 'active' ||
          !hasApproval(current, 'code-review', approvalVerifier(repo)) ||
          PHASES.slice(0, -1).some((gate) => !hasApproval(current, gate, approvalVerifier(repo)))) {
        throw new ManagerError('Completion requires all six human gate approvals and the code-review phase.', 'INVALID_TRANSITION');
      }
      for (const dependencyKey of current.dependsOn) {
        const dependency = store.read(dependencyKey);
        if (!dependency || dependency.status !== 'complete' || !verifyCompletionArtifact(repo, dependency)) {
          throw new ManagerError(`Dependency ${dependencyKey} is incomplete.`, 'INVALID_DEPENDENCY');
        }
      }
      const worktree = assertExpectedWorktree(repo, current);
      const artifact = `output/stories/${key}/completion.md`;
      const completionPath = path.resolve(worktree, artifact);
      assertNoReparsePoints(worktree, completionPath, { allowMissing: true });
      const content = `# Completion: ${key}\n\n- Marked complete after explicit interactive confirmation.\n- Human: ${sanitizeMarkdown(human)}\n- Verified gates: ${PHASES.slice(0, -1).join(', ')}\n`;
      writeOrReuseArtifact(completionPath, content, 'Completion artifact');
      current.phase = 'complete';
      current.status = 'complete';
      current.blockers = [];
      current.artifacts.push(artifact);
      current.completionEvidence = {
        artifact,
        hash: crypto.createHash('sha256').update(content).digest('hex'),
      };
      current.updatedAt = new Date().toISOString();
      store.write(current);
      return current;
    });
    print({ storyKey: key, phase: record.phase, status: record.status });
    return;
  }

  if (command === 'plan') {
    ensureCount(positional, 0, 0);
    assertOnlyFlags(flags, []);
    const records = store.list();
    if (detectDependencyCycle(new Map(records.map((record) => [record.storyKey, record])))) {
      throw new ManagerError('Persisted dependency graph contains a cycle.', 'DEPENDENCY_CYCLE');
    }
    print(evaluateQueue(
      new Map(records.map((record) => [record.storyKey, record])),
      approvalVerifier(repo),
      independenceVerifier(repo),
      completionVerifier(repo),
    ));
    return;
  }

  if (command === 'conflicts') {
    ensureCount(positional, 0, 0);
    assertOnlyFlags(flags, []);
    const records = store.list().filter((record) => record.status !== 'complete');
    const pathSets = records.map((record) => {
      try {
        return { record, changes: changedPaths(repo, record), status: 'available' };
      } catch {
        return {
          record,
          changes: { committed: [], modified: [], untracked: [] },
          status: 'unknown',
          detail: 'Changed paths could not be collected safely.',
        };
      }
    });
    const overlaps = [];
    for (let i = 0; i < pathSets.length; i += 1) {
      for (let j = i + 1; j < pathSets.length; j += 1) {
        const left = pathSets[i];
        const right = pathSets[j];
        if (left.status !== 'available' || right.status !== 'available') continue;
        const leftPaths = new Set(normalizePaths([...left.changes.committed, ...left.changes.modified, ...left.changes.untracked]));
        const rightPaths = new Set(normalizePaths([...right.changes.committed, ...right.changes.modified, ...right.changes.untracked]));
        const shared = [...leftPaths].filter((item) => rightPaths.has(item));
        if (shared.length) overlaps.push({ stories: [left.record.storyKey, right.record.storyKey], paths: shared });
      }
    }
    const target = runGit(repo.root, ['rev-parse', '--verify', 'HEAD^{commit}']).output;
    const preflights = records.map((record) => ({
      storyKey: record.storyKey,
      target,
      ...conflictPreflight(repo, target, record.git.branch),
    }));
    const pairPreflights = [];
    for (let i = 0; i < records.length; i += 1) {
      for (let j = i + 1; j < records.length; j += 1) {
        pairPreflights.push({
          stories: [records[i].storyKey, records[j].storyKey],
          target: records[i].git.branch,
          source: records[j].git.branch,
          ...conflictPreflight(repo, records[i].git.branch, records[j].git.branch),
        });
      }
    }
    print({
      overlaps,
      changes: pathSets.map(({ record, changes, status, detail }) => ({ storyKey: record.storyKey, status, detail, ...changes })),
      preflights,
      pairPreflights,
    });
    return;
  }

  if (command === 'recover-lock') {
    ensureCount(positional, 1, 1);
    assertOnlyFlags(flags, ['human']);
    const kind = positional[0];
    if (kind !== 'state' && kind !== 'allocation') throw new ManagerError('Lock must be state or allocation.', 'INVALID_LOCK');
    const human = validateHuman(requireFlag(flags, 'human'));
    const info = store.lockInfo(kind);
    if (!info) throw new ManagerError(`No ${kind} lock exists.`, 'NO_LOCK');
    await confirmHuman(`Inspect lock ${path.basename(info.file)} and verify no manager process owns it. Human reviewer: ${human}`, `RECOVER ${path.basename(info.file)}`);
    const recovered = store.recoverLock(kind, info.data.token);
    print({ recovered: kind, previousOwnerPid: Number.isInteger(recovered.pid) ? recovered.pid : null, human });
    return;
  }

  throw new ManagerError(`Unknown command: ${command}`, 'USAGE');
}

main(process.argv.slice(2)).catch((error) => {
  process.stderr.write(`session-state-manager: ${error.message}\n`);
  process.exitCode = error instanceof ManagerError && error.code === 'USAGE' ? 2 : 1;
});
