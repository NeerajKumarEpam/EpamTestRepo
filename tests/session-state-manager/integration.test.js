'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { once } = require('node:events');
const { discoverRepo, conflictPreflight, allocateWorktree } = require('../../scripts/session-state-manager/git');
const { createStore } = require('../../scripts/session-state-manager/store');

const cli = path.resolve(__dirname, '../../scripts/session-state-manager/cli.js');

function git(cwd, args) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
  if (result.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${result.stderr}`);
  return (result.stdout || '').trim();
}

function makeRepo(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'ssm-integration-'));
  const root = path.join(base, 'repo with spaces');
  fs.mkdirSync(root);
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  git(root, ['init', '-b', 'main']);
  git(root, ['config', 'user.name', 'Session Manager Test']);
  git(root, ['config', 'user.email', 'session-manager-test@example.invalid']);
  fs.writeFileSync(path.join(root, 'shared.txt'), 'original\n');
  git(root, ['add', '--', 'shared.txt']);
  git(root, ['commit', '-m', 'initial']);
  return root;
}

function runCli(root, args, input) {
  return spawnSync(process.execPath, [cli, ...args], {
    cwd: root,
    encoding: 'utf8',
    input,
    shell: false,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  });
}

function call(root, args, input) {
  if (args[0] === 'register' && input === undefined) {
    const key = args[1];
    const independence = args[args.indexOf('--independent') + 1];
    const dependencyFlag = args.indexOf('--depends-on');
    const dependencies = dependencyFlag < 0 ? 'none' : args[dependencyFlag + 1];
    input = `DECLARE ${key} INDEPENDENT ${independence} DEPENDS ${dependencies}\n`;
  }
  if (args[0] === 'checkpoint' && input === undefined) {
    input = `SAVE ${args[1]} CHECKPOINT WITHOUT SECRETS\n`;
  }
  if (args[0] === 'complete' && input === undefined) input = `COMPLETE ${args[1]}\n`;
  const result = runCli(root, args, input);
  assert.equal(result.status, 0, `${args.join(' ')}\n${result.stderr}\n${result.stdout}`);
  return result.stdout.trim() ? JSON.parse(result.stdout) : {};
}

function approve(root, key, gate) {
  return call(root, [
    'approve', key, '--gate', gate,
    '--evidence', `human confirmed ${gate} gate`,
    '--human', 'integration tester',
  ], `APPROVE ${key} ${gate}\n`);
}

test('disposable Git lifecycle registers isolated sibling worktrees and resumes without repair', (t) => {
  const root = makeRepo(t);
  const registered = call(root, ['register', 'COD-40', '--independent', 'yes', '--human', 'tester']);
  assert.equal(registered.branch, 'work/COD-40');
  assert.equal(registered.status, 'active');
  assert.ok(registered.worktree.startsWith('../'));
  const worktree = path.resolve(root, registered.worktree);
  assert.equal(git(worktree, ['branch', '--show-current']), 'work/COD-40');
  assert.ok(fs.existsSync(path.join(worktree, 'output', 'stories', 'COD-40', 'story.md')));

  const resumedResult = runCli(root, ['resume', 'COD-40']);
  assert.equal(resumedResult.status, 2);
  const resumed = JSON.parse(resumedResult.stdout);
  assert.equal(resumed.valid, false);
  assert.ok(resumed.blockers.some((item) => item.includes('approval evidence')));
  const checkpoint = call(root, ['checkpoint', 'COD-40', '--summary', 'API_KEY=private token; checkpoint ready', '--human', 'tester']);
  const checkpointPath = path.join(worktree, checkpoint.artifacts[checkpoint.artifacts.length - 1]);
  const checkpointText = fs.readFileSync(checkpointPath, 'utf8');
  assert.ok(checkpointText.includes('[redacted]'));
  assert.ok(!checkpointText.includes('private token'));

  for (const gate of ['requirements', 'architecture', 'design-review']) {
    approve(root, 'COD-40', gate);
    const next = { requirements: 'architecture', architecture: 'design-review', 'design-review': 'implementation' }[gate];
    call(root, ['phase', 'COD-40', '--to', next, '--human', 'tester']);
  }
  const queue = call(root, ['plan']);
  assert.deepEqual(queue.eligible, [{ storyKey: 'COD-40', mode: 'operator-queue' }]);
  assert.equal(queue.automaticDispatch, false);
  assert.match(queue.limitation, /No supported host agent-launch API/);

  approve(root, 'COD-40', 'implementation');
  call(root, ['phase', 'COD-40', '--to', 'verification', '--human', 'tester']);
  approve(root, 'COD-40', 'verification');
  call(root, ['phase', 'COD-40', '--to', 'code-review', '--human', 'tester']);
  approve(root, 'COD-40', 'code-review');
  const completionPath = path.join(worktree, 'output', 'stories', 'COD-40', 'completion.md');
  const completionContent = `# Completion: COD-40\n\n- Marked complete after explicit interactive confirmation.\n- Human: tester\n- Verified gates: requirements, architecture, design-review, implementation, verification, code-review\n`;
  fs.writeFileSync(completionPath, completionContent, { flag: 'wx' });
  const complete = call(root, ['complete', 'COD-40', '--human', 'tester']);
  assert.equal(complete.status, 'complete');
  assert.equal(fs.readFileSync(completionPath, 'utf8'), completionContent);
  const finalResume = runCli(root, ['resume', 'COD-40']);
  assert.equal(finalResume.status, 2);
  assert.equal(JSON.parse(finalResume.stdout).valid, false);
  assert.equal(call(root, ['list']).stories[0].status, 'complete');
});

test('checkpoint requires a no-secret attestation and safely reuses an orphan artifact on retry', (t) => {
  const root = makeRepo(t);
  call(root, ['register', 'COD-41', '--independent', 'no', '--human', 'tester']);
  const worktree = path.join(path.dirname(root), `${path.basename(root)}-worktrees`, 'COD-41');
  const stateFile = path.join(root, '.git', 'session-state-manager', 'stories', 'COD-41.json');
  const record = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  const summary = 'Review the dependency graph before resuming.';
  const human = 'tester';
  const requestHash = require('node:crypto').createHash('sha256').update(`${human}\0${summary}`).digest('hex');
  const checkpointId = requestHash;
  const artifact = `output/stories/COD-41/checkpoint-${checkpointId}.md`;
  const content = `# Checkpoint ${checkpointId}\n\n- Human: ${human}\n\n${summary}\n`;
  const target = path.join(worktree, artifact);
  const filesBefore = fs.readdirSync(path.dirname(target)).sort();

  const denied = runCli(root, [
    'checkpoint', 'COD-41', '--summary', summary, '--human', human,
  ], 'wrong confirmation\n');
  assert.notEqual(denied.status, 0);
  assert.ok(denied.stderr.includes(content), 'the exact Markdown preview is shown before confirmation');
  assert.deepEqual(JSON.parse(fs.readFileSync(stateFile, 'utf8')), record);
  assert.deepEqual(fs.readdirSync(path.dirname(target)).sort(), filesBefore);

  fs.writeFileSync(target, content, { flag: 'wx' });
  call(root, ['checkpoint', 'COD-41', '--summary', 'A different checkpoint intervened.', '--human', human]);
  const retry = call(root, ['checkpoint', 'COD-41', '--summary', summary, '--human', human]);
  const updated = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  assert.ok(updated.artifacts.includes(artifact));
  assert.equal(updated.handoff.checkpointId, checkpointId);
  assert.equal(fs.readFileSync(target, 'utf8'), content);
  assert.deepEqual(retry.artifacts, updated.artifacts);
  call(root, ['checkpoint', 'COD-41', '--summary', summary, '--human', human]);
  const repeated = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  assert.equal(repeated.artifacts.filter((item) => item === artifact).length, 1);
});

test('dependency eligibility, overlap reporting, and conflict preflight are fail-closed', (t) => {
  const root = makeRepo(t);
  call(root, ['register', 'COD-50', '--independent', 'yes', '--human', 'tester']);
  call(root, ['register', 'COD-51', '--independent', 'yes', '--depends-on', 'COD-50', '--human', 'tester']);
  const blockedQueue = call(root, ['plan']);
  assert.deepEqual(blockedQueue.eligible, []);

  const repo = discoverRepo(root);
  const first = conflictPreflight(repo, git(root, ['rev-parse', 'HEAD']), 'not-a-real-branch');
  assert.equal(first.status, 'unknown');

  for (const key of ['COD-50', 'COD-51']) {
    const worktree = path.join(path.dirname(root), `${path.basename(root)}-worktrees`, key);
    fs.writeFileSync(path.join(worktree, 'shared.txt'), `${key}\n`);
    git(worktree, ['add', '--', 'shared.txt']);
    git(worktree, ['commit', '-m', `change shared file for ${key}`]);
    assert.equal(git(worktree, ['branch', '--show-current']), `work/${key}`);
    assert.equal(git(worktree, ['show', 'HEAD:shared.txt']), key);
  }
  assert.equal(git(root, ['show', 'HEAD:shared.txt']), 'original');
  const directMerge = spawnSync('git', ['merge-tree', '--write-tree', 'work/COD-50', 'work/COD-51'], {
    cwd: root, encoding: 'utf8', shell: false, windowsHide: true,
  });
  assert.equal(directMerge.status, 1, directMerge.stdout + directMerge.stderr);
  const objectCounts = git(root, ['count-objects', '-v']);
  const report = call(root, ['conflicts']);
  assert.ok(report.overlaps.some((item) => item.stories.includes('COD-50') && item.stories.includes('COD-51') && item.paths.includes('shared.txt')));
  assert.equal(report.preflights.length, 2);
  assert.ok(report.preflights.every((item) => item.status === 'clean'), JSON.stringify(report.preflights));
  assert.equal(report.pairPreflights.length, 1);
  assert.equal(report.pairPreflights[0].status, 'conflict');
  assert.equal(git(root, ['count-objects', '-v']), objectCounts, 'preflight wrote no objects into the repository');
  git(root, ['config', 'merge.ssm-test.driver', 'cmd.exe /c echo SHOULD_NOT_RUN']);
  assert.equal(conflictPreflight(repo, 'work/COD-50', 'work/COD-51').status, 'unknown');
  git(root, ['config', '--unset', 'merge.ssm-test.driver']);
  assert.equal(git(root, ['branch', '--show-current']), 'main');
  assert.ok(fs.existsSync(path.join(root, '.git', 'objects')));
});

test('invalid keys and partial allocation fail without destructive Git operations', (t) => {
  const root = makeRepo(t);
  const invalid = runCli(root, ['register', '../escape', '--independent', 'yes', '--human', 'tester']);
  assert.notEqual(invalid.status, 0);
  assert.match(invalid.stderr, /strict Jira issue key/);
  assert.equal(git(root, ['branch', '--show-current']), 'main');

  // An existing branch is a preflight conflict; no force operation or retry.
  git(root, ['branch', 'work/COD-60']);
  const failed = runCli(root, ['register', 'COD-60', '--independent', 'yes', '--human', 'tester'], 'DECLARE COD-60 INDEPENDENT yes DEPENDS none\n');
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /branch already exists/);
  const status = git(root, ['status', '--porcelain']);
  assert.equal(status, '');
  const lock = path.join(root, '.git', 'session-state-manager', 'allocation.lock');
  assert.ok(fs.existsSync(lock), 'failed reservation is intentionally retained for human recovery');
  const recovered = runCli(root, ['recover-lock', 'allocation', '--human', 'reviewer'], `RECOVER allocation.lock\n`);
  assert.equal(recovered.status, 0, recovered.stderr);
  assert.ok(!fs.existsSync(lock));
  const stateLock = path.join(root, '.git', 'session-state-manager', 'state.lock');
  assert.ok(!fs.existsSync(stateLock), 'known-safe state lock released after atomic preflight failure');
});

test('cross-process state lock refuses competing process and is not auto-cleared', async (t) => {
  const root = makeRepo(t);
  call(root, ['register', 'COD-70', '--independent', 'no', '--human', 'tester']);
  const code = [
    "const fs=require('node:fs');",
    "fs.writeFileSync(process.env.SSM_LOCK_PATH,JSON.stringify({manager:'session-state-manager',kind:'state',pid:process.pid,token:'cross-process-test'}),{flag:'wx'});",
    "fs.writeFileSync(process.env.SSM_READY_PATH,'ready');",
    "setTimeout(()=>process.exit(0),3000);",
  ].join('');
  const holder = spawn(process.execPath, ['-e', code], {
    cwd: root,
    shell: false,
    windowsHide: true,
    stdio: 'ignore',
    env: {
      ...process.env,
      SSM_LOCK_PATH: path.join(root, '.git', 'session-state-manager', 'state.lock'),
      SSM_READY_PATH: path.join(root, '.git', 'session-state-manager', 'holder-ready'),
    },
  });
  const exited = once(holder, 'exit');
  t.after(() => { if (holder.exitCode === null) holder.kill(); });
  const ready = path.join(root, '.git', 'session-state-manager', 'holder-ready');
  const deadline = Date.now() + 5000;
  while (!fs.existsSync(ready) && Date.now() < deadline && holder.exitCode === null) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  assert.ok(fs.existsSync(ready), 'separate process created the exclusive reservation');
  const locked = runCli(
    root,
    ['checkpoint', 'COD-70', '--summary', 'blocked by lock', '--human', 'tester'],
    'SAVE COD-70 CHECKPOINT WITHOUT SECRETS\n',
  );
  assert.notEqual(locked.status, 0);
  assert.match(locked.stderr, /lock exists/i);
  const [exitCode] = await exited;
  assert.equal(exitCode, 0);
  const recovered = runCli(root, ['recover-lock', 'state', '--human', 'reviewer'], 'RECOVER state.lock\n');
  assert.equal(recovered.status, 0, recovered.stderr);
});

test('tampered state worktree path is rejected before touching an out-of-root location', (t) => {
  const root = makeRepo(t);
  call(root, ['register', 'COD-80', '--independent', 'no', '--human', 'tester']);
  const stateFile = path.join(root, '.git', 'session-state-manager', 'stories', 'COD-80.json');
  const record = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
  record.git.worktreePath = '../outside-user-data';
  fs.writeFileSync(stateFile, JSON.stringify(record, null, 2));
  const result = runCli(root, ['resume', 'COD-80']);
  assert.equal(result.status, 2);
  assert.match(result.stdout, /approved sibling location/);
  assert.doesNotMatch(result.stdout, /outside-user-data/);
});

test('incorrect human confirmation cannot create independence or approval evidence', (t) => {
  const root = makeRepo(t);
  const denied = runCli(root, ['register', 'COD-81', '--independent', 'yes', '--human', 'tester'], 'wrong confirmation\n');
  assert.notEqual(denied.status, 0);
  assert.equal(git(root, ['branch', '--list', 'work/COD-81']), '');

  call(root, ['register', 'COD-82', '--independent', 'yes', '--human', 'tester']);
  const worktree = path.join(path.dirname(root), `${path.basename(root)}-worktrees`, 'COD-82');
  const deniedApproval = runCli(root, [
    'approve', 'COD-82', '--gate', 'requirements',
    '--evidence', 'reviewed requirements', '--human', 'tester',
  ], 'wrong confirmation\n');
  assert.notEqual(deniedApproval.status, 0);
  const state = JSON.parse(fs.readFileSync(path.join(root, '.git', 'session-state-manager', 'stories', 'COD-82.json'), 'utf8'));
  assert.deepEqual(state.approvals, []);
  assert.ok(!fs.existsSync(path.join(worktree, 'output', 'stories', 'COD-82', 'approvals')));
});

test('configured external checkout filters block allocation before checkout', (t) => {
  const root = makeRepo(t);
  const marker = path.join(path.dirname(root), 'filter-was-executed.txt');
  fs.writeFileSync(path.join(root, '.gitattributes'), 'shared.txt filter=ssm-test\n');
  git(root, ['add', '--', '.gitattributes']);
  git(root, ['commit', '-m', 'configure tracked filter attribute']);
  git(root, ['config', 'filter.ssm-test.smudge', `cmd.exe /c echo SHOULD_NOT_RUN > "${marker}"`]);
  const result = runCli(root, ['register', 'COD-90', '--independent', 'yes', '--human', 'tester'], 'DECLARE COD-90 INDEPENDENT yes DEPENDS none\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /uses a Git checkout filter/);
  assert.ok(!fs.existsSync(marker));
  assert.equal(git(root, ['branch', '--list', 'work/COD-90']), '');
  const stateFile = path.join(root, '.git', 'session-state-manager', 'stories', 'COD-90.json');
  assert.ok(!fs.existsSync(stateFile));
  assert.ok(!fs.existsSync(path.join(root, '.git', 'session-state-manager', 'state.lock')));
  assert.equal(runCli(root, ['recover-lock', 'allocation', '--human', 'reviewer'], 'RECOVER allocation.lock\n').status, 0);
});

test('staged Git attribute changes make checkout-filter detection inconclusive', (t) => {
  const root = makeRepo(t);
  const marker = path.join(path.dirname(root), 'staged-filter-was-executed.txt');
  fs.writeFileSync(path.join(root, '.gitattributes'), 'shared.txt filter=ssm-test\n');
  git(root, ['add', '--', '.gitattributes']);
  git(root, ['commit', '-m', 'commit filter attribute']);
  fs.writeFileSync(path.join(root, '.gitattributes'), '# staged removal\n');
  git(root, ['add', '--', '.gitattributes']);
  git(root, ['config', 'filter.ssm-test.smudge', `cmd.exe /c echo SHOULD_NOT_RUN > "${marker}"`]);
  const result = runCli(root, ['register', 'COD-92', '--independent', 'yes', '--human', 'tester'], 'DECLARE COD-92 INDEPENDENT yes DEPENDS none\n');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /attribute files differ from committed HEAD/);
  assert.ok(!fs.existsSync(marker));
  assert.equal(git(root, ['branch', '--list', 'work/COD-92']), '');
  assert.equal(runCli(root, ['recover-lock', 'allocation', '--human', 'reviewer'], 'RECOVER allocation.lock\n').status, 0);
});

test('interrupted worktree allocation remains blocked and requires human recovery', async (t) => {
  const root = makeRepo(t);
  const repo = discoverRepo(root);
  const store = createStore(repo.commonDir);
  store.initialize();
  const worktreeBase = path.resolve(path.dirname(repo.root), `${path.basename(repo.root)}-worktrees`);
  const allocation = store.withLock('allocation', async () => store.withLock('state', async () => allocateWorktree(
    repo,
    'COD-91',
    worktreeBase,
    store,
    { independent: true, dependsOn: [], name: 'fault-injection tester' },
    { afterWorktreeAdd() { throw new Error('injected interruption after worktree add'); } },
  )), { retainOnFailure: true });
  await assert.rejects(allocation, /injected interruption/);

  const partial = store.read('COD-91');
  assert.equal(partial.status, 'blocked');
  assert.ok(partial.blockers.some((item) => item.includes('allocation is incomplete')));
  const target = path.resolve(root, partial.git.worktreePath);
  assert.ok(fs.existsSync(target));
  assert.equal(git(target, ['branch', '--show-current']), 'work/COD-91');
  assert.ok(!fs.existsSync(path.join(target, 'output', 'stories', 'COD-91', 'story.md')));
  const lock = store.lockInfo('allocation');
  assert.ok(lock);
  store.recoverLock('allocation', lock.data.token);
  assert.equal(store.lockInfo('state'), null);
});
