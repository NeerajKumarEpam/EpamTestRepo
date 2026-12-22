'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {
  ManagerError,
  sanitizeMarkdown,
  assertNoReparsePoints,
  assertSafeDirectory,
  validateIssueKey,
} = require('./core');
const { makeRecord } = require('./store');

function runGit(cwd, args, options) {
  if (!Array.isArray(args) || args.some((arg) => typeof arg !== 'string' || arg.includes('\0'))) {
    throw new ManagerError('Invalid Git argument vector.', 'INVALID_GIT_ARGUMENT');
  }
  const result = spawnSync('git', ['-c', 'core.fsmonitor=false', ...args], {
    cwd,
    encoding: 'utf8',
    shell: false,
    windowsHide: true,
    maxBuffer: 4 * 1024 * 1024,
    input: options && options.input,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', ...(options && options.env) },
  });
  if (result.error) {
    throw new ManagerError(`Git could not be executed: ${result.error.message}`, 'GIT_UNAVAILABLE');
  }
  const output = (result.stdout || '').trim();
  if (result.status !== 0 && !(options && options.allowFailure)) {
    throw new ManagerError(`Git command failed (${result.status}): ${(result.stderr || output).trim().slice(0, 500)}`, 'GIT_FAILED');
  }
  return { status: result.status, stdout: result.stdout || '', stderr: result.stderr || '', output };
}

function hasGitConfigMatch(cwd, pattern) {
  return runGit(cwd, ['config', '--show-origin', '--get-regexp', pattern], { allowFailure: true }).status === 0;
}

function assertNoExternalCheckoutFilters(repo) {
  const changedPaths = runGit(repo.root, ['diff', '--name-only', '-z', 'HEAD']).stdout.split('\0').filter(Boolean);
  if (changedPaths.some((file) => path.basename(file).toLocaleLowerCase('en-US') === '.gitattributes')) {
    throw new ManagerError('Git attribute files differ from committed HEAD; safe checkout-filter detection is inconclusive.', 'UNSUPPORTED_GIT_FILTER');
  }
  const paths = runGit(repo.root, ['ls-files', '-z']).stdout;
  const attributes = runGit(repo.root, ['check-attr', '--cached', '--stdin', '-z', 'filter'], {
    input: paths,
  }).stdout.split('\0');
  for (let index = 0; index + 2 < attributes.length; index += 3) {
    const attribute = attributes[index + 1];
    const value = attributes[index + 2];
    if (attribute === 'filter' && value !== 'unspecified' && value !== 'unset') {
      throw new ManagerError('A tracked path uses a Git checkout filter; worktree allocation stopped before checkout.', 'UNSUPPORTED_GIT_FILTER');
    }
  }
}

function discoverRepo(cwd) {
  const root = fs.realpathSync(runGit(cwd, ['rev-parse', '--show-toplevel']).output);
  const rawCommon = runGit(root, ['rev-parse', '--git-common-dir']).output;
  const commonDir = fs.realpathSync(path.resolve(root, rawCommon));
  const objectDirRaw = runGit(root, ['rev-parse', '--git-path', 'objects']).output;
  const objectDir = fs.realpathSync(path.resolve(root, objectDirRaw));
  return { root, commonDir, objectDir };
}

function validateBranch(cwd, branch) {
  const result = runGit(cwd, ['check-ref-format', '--branch', branch], { allowFailure: true });
  if (result.status !== 0) throw new ManagerError('Generated branch name is not accepted by Git.', 'INVALID_BRANCH');
  return result.output;
}

function branchExists(cwd, branch) {
  return runGit(cwd, ['show-ref', '--verify', '--quiet', `refs/heads/${branch}`], { allowFailure: true }).status === 0;
}

function listWorktrees(cwd) {
  const output = runGit(cwd, ['worktree', 'list', '--porcelain']).stdout;
  return output.split(/\r?\n/).filter((line) => line.startsWith('worktree ')).map((line) => line.slice(9));
}

function expectedWorktreePath(repo, key) {
  validateIssueKey(key);
  const target = path.resolve(path.dirname(repo.root), `${path.basename(repo.root)}-worktrees`, key);
  return path.relative(repo.root, target).replace(/\\/g, '/');
}

function assertExpectedWorktree(repo, record) {
  const expected = expectedWorktreePath(repo, record.storyKey);
  if (record.git.worktreePath.replace(/\\/g, '/').toLocaleLowerCase('en-US') !== expected.toLocaleLowerCase('en-US')) {
    throw new ManagerError('State worktree path differs from the approved sibling location.', 'INVALID_STATE');
  }
  const target = path.resolve(repo.root, expected);
  const rootParent = fs.realpathSync(path.dirname(repo.root));
  assertNoReparsePoints(rootParent, path.dirname(target), { allowMissing: false });
  assertNoReparsePoints(path.dirname(target), target, { allowMissing: false });
  return target;
}

function allocateWorktree(repo, key, worktreeBase, store, human, testHooks) {
  validateIssueKey(key);
  const branch = `work/${key}`;
  validateBranch(repo.root, branch);
  const rootParent = fs.realpathSync(path.dirname(repo.root));
  const safeBase = path.resolve(rootParent, `${path.basename(repo.root)}-worktrees`);
  assertNoReparsePoints(rootParent, safeBase, { allowMissing: true });
  if (worktreeBase && path.resolve(worktreeBase) !== safeBase) {
    throw new ManagerError('Worktree base differs from the approved sibling location.', 'INVALID_WORKTREE_PATH');
  }
  assertSafeDirectory(rootParent, safeBase, true);
  const target = path.join(safeBase, key);
  assertNoReparsePoints(safeBase, target, { allowMissing: true });
  if (fs.existsSync(target)) throw new ManagerError('Worktree target already exists; no files were changed.', 'WORKTREE_EXISTS');
  if (branchExists(repo.root, branch)) throw new ManagerError('Story branch already exists; no files were changed.', 'BRANCH_EXISTS');
  if (listWorktrees(repo.root).some((item) => path.resolve(item).toLocaleLowerCase('en-US') === target.toLocaleLowerCase('en-US'))) {
    throw new ManagerError('Worktree target is already registered with Git.', 'WORKTREE_EXISTS');
  }
  const baseCommit = runGit(repo.root, ['rev-parse', '--verify', 'HEAD^{commit}']).output;
  const now = new Date().toISOString();
  const worktreePath = expectedWorktreePath(repo, key);
  assertNoExternalCheckoutFilters(repo);
  const initial = makeRecord({ key, independent: human.independent, dependsOn: human.dependsOn, baseCommit, worktreePath, now });
  initial.declaredBy = human.name;
  const declarationArtifact = `output/stories/${key}/independence.md`;
  const declarationContent = `# Independence declaration: ${key}\n\n- Independence declared: ${human.independent ? 'yes' : 'no'}\n- Dependencies: ${human.dependsOn.join(', ') || 'none'}\n- Human: ${sanitizeMarkdown(human.name)}\n- Recorded: ${now}\n`;
  initial.independenceEvidence = {
    artifact: declarationArtifact,
    hash: require('node:crypto').createHash('sha256').update(declarationContent).digest('hex'),
  };
  initial.artifacts = [`output/stories/${key}/story.md`, declarationArtifact];
  store.write(initial);

  // Failure is intentionally left as a blocked partial allocation under the
  // reservation. No force cleanup or implicit retry is attempted.
  const emptyHooks = fs.mkdtempSync(path.join(os.tmpdir(), 'ssm-empty-hooks-'));
  try {
    runGit(repo.root, ['-c', `core.hooksPath=${emptyHooks}`, 'worktree', 'add', '-b', branch, target, baseCommit]);
  } finally {
    fs.rmSync(emptyHooks, { recursive: true, force: true });
  }
  if (testHooks && typeof testHooks.afterWorktreeAdd === 'function') {
    testHooks.afterWorktreeAdd({ target, branch });
  }
  assertNoReparsePoints(safeBase, target, { allowMissing: false });
  const artifactDir = path.join(target, 'output', 'stories', key);
  assertSafeDirectory(target, path.join(target, 'output'), true);
  assertSafeDirectory(target, path.join(target, 'output', 'stories'), true);
  assertSafeDirectory(target, artifactDir, true);
  const artifact = path.join(artifactDir, 'story.md');
  const content = `# ${key}\n\n- Source: Jira ${key}\n- Phase: requirements\n- Status: active\n\n`;
  const declarationPath = path.join(target, declarationArtifact);
  const files = [[artifact, content], [declarationPath, declarationContent]];
  for (const [file, contents] of files) {
    const fd = fs.openSync(file, 'wx', 0o600);
    fs.writeFileSync(fd, contents, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
  }
  initial.status = 'active';
  initial.blockers = [];
  initial.updatedAt = new Date().toISOString();
  store.write(initial);
  return initial;
}

function changedPaths(repo, record) {
  const worktree = assertExpectedWorktree(repo, record);
  const committed = runGit(worktree, ['diff', '--name-only', '-z', record.git.baseCommit, 'HEAD']).stdout
    .split('\0').filter(Boolean);
  const modified = runGit(worktree, ['diff', '--name-only', '-z']).stdout.split('\0').filter(Boolean);
  const staged = runGit(worktree, ['diff', '--cached', '--name-only', '-z']).stdout.split('\0').filter(Boolean);
  const untracked = runGit(worktree, ['ls-files', '--others', '--exclude-standard', '-z']).stdout.split('\0').filter(Boolean);
  return {
    committed: [...new Set(committed)],
    modified: [...new Set([...modified, ...staged])],
    untracked: [...new Set(untracked)],
  };
}

function conflictPreflight(repo, target, branch) {
  if (hasGitConfigMatch(repo.root, '^merge\\..*\\.driver$')) {
    return { status: 'unknown', detail: 'Configured external Git merge drivers make conflict preflight unsupported.' };
  }
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'ssm-merge-preflight-'));
  const isolatedObjects = path.join(tempRoot, 'objects');
  fs.mkdirSync(isolatedObjects);
  try {
    const result = runGit(repo.root, ['merge-tree', '--write-tree', target, branch], {
      allowFailure: true,
      env: {
        GIT_OBJECT_DIRECTORY: isolatedObjects,
        GIT_ALTERNATE_OBJECT_DIRECTORIES: repo.objectDir,
      },
    });
    if (result.status === 0) return { status: 'clean', detail: 'Git found no merge conflict between committed branch tips.' };
    if (result.status === 1) {
      const detail = (result.stdout || result.stderr).slice(0, 1000);
      if (/CONFLICT\b/i.test(detail)) return { status: 'conflict', detail };
      return { status: 'unknown', detail: 'Git returned an inconclusive non-zero result.' };
    }
    return { status: 'unknown', detail: 'Installed Git could not complete read-only conflict preflight.' };
  } catch {
    return { status: 'unknown', detail: 'Installed Git could not complete read-only conflict preflight.' };
  } finally {
    // This directory was created exclusively for this invocation; never point
    // cleanup at a repository path or worktree.
    try {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    } catch {
      // The result is conservative; a leftover is limited to this unique temp path.
    }
  }
}

module.exports = {
  runGit,
  hasGitConfigMatch,
  assertNoExternalCheckoutFilters,
  discoverRepo,
  validateBranch,
  branchExists,
  listWorktrees,
  expectedWorktreePath,
  assertExpectedWorktree,
  allocateWorktree,
  changedPaths,
  conflictPreflight,
};
