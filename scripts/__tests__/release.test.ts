/** Rehearse releases against a bare Git origin. Only GitHub and the Linux
 * resource limiter are simulated, so tags, merges and retries use real Git. */
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  copyFileSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';

const script = resolve('scripts/release.sh');
const { scripts } = JSON.parse(readFileSync(resolve('package.json'), 'utf8'));
const manifest = {
  version: '1.9.8',
  scripts: {
    'release:beta': scripts['release:beta'],
    'release:prod': scripts['release:prod'],
  },
};
let root: string;
let repo: string;
let origin: string;
let env: NodeJS.ProcessEnv;

function run(cmd: string, ...args: string[]) {
  return spawnSync(cmd, args, {
    cwd: repo,
    env,
    encoding: 'utf8',
    timeout: 10000,
  });
}

function git(...args: string[]) {
  const result = run('git', ...args);
  expect(result.status, result.stderr).toBe(0);

  return result.stdout.trim();
}

function release(stage: string, version = '1.9.9') {
  return run('bash', script, stage, version);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'release-promotion-'));
  repo = join(root, 'work');
  origin = join(root, 'origin.git');
  mkdirSync(repo);
  env = {
    NODE_ENV: 'test',
    PATH: root + ':' + process.env.PATH,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Release test',
    GIT_COMMITTER_NAME: 'Release test',
    GIT_AUTHOR_EMAIL: 'test@example.org',
    GIT_COMMITTER_EMAIL: 'test@example.org',
    RELEASE_FIXTURE: root,
  };
  git('init', '--bare', origin);
  git('init', '-b', 'dev');
  git('config', 'core.hooksPath', '/dev/null');
  git(
    'config',
    `url.${origin}.insteadOf`,
    'https://github.com/example/test.git'
  );
  git('remote', 'add', 'origin', 'https://github.com/example/test.git');
  writeFileSync(join(repo, 'package.json'), JSON.stringify(manifest));
  mkdirSync(join(repo, 'scripts'));
  copyFileSync(script, join(repo, 'scripts/release.sh'));
  git('add', 'package.json', 'scripts/release.sh');
  git('commit', '-qm', 'previous release');
  git('push', 'origin', 'HEAD:master', 'HEAD:beta', 'HEAD:dev');
  writeFileSync(join(repo, 'feature'), 'ready for beta');
  git('add', 'feature');
  git('commit', '-qm', 'new feature');
  copyFileSync(
    resolve('scripts/__tests__/fixtures/release-gh.sh'),
    join(root, 'gh')
  );
  chmodSync(join(root, 'gh'), 0o755);
  writeFileSync(
    join(root, 'systemd-run'),
    '#!/bin/bash\nwhile [[ $1 != -- ]]; do shift; done\nshift\nexec "$@"\n',
    { mode: 0o755 }
  );
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

it('publishes just the release tag and dev, merges to beta and watches its deployment', () => {
  git('tag', '-a', 'private-test-tag', '-m', 'local');
  git('config', 'push.followTags', 'true');
  const result = release('beta');
  expect(result.status, result.stderr).toBe(0);
  const remote = (...args: string[]) => git('--git-dir', origin, ...args);
  expect(JSON.parse(remote('show', 'v1.9.9:package.json')).version).toBe(
    '1.9.9'
  );
  expect(remote('tag', '--list')).toBe('v1.9.9');
  expect(remote('rev-parse', 'dev')).toBe(
    remote('rev-parse', 'v1.9.9^{commit}')
  );
  expect(remote('rev-parse', 'beta^{tree}')).toBe(
    remote('rev-parse', 'dev^{tree}')
  );
  expect(remote('rev-parse', 'master^{tree}')).not.toBe(
    remote('rev-parse', 'dev^{tree}')
  );
  expect(readFileSync(join(root, 'watched'), 'utf8').trim()).toBe(
    remote('rev-parse', 'beta')
  );
});

it('promotes the verified beta contents and resumes both commands without creating more merges', () => {
  for (const stage of ['beta', 'beta', 'prod', 'prod']) {
    const result = run('yarn', '--silent', 'release:' + stage, '1.9.9');
    expect(result.status, result.stderr).toBe(0);
  }

  const remote = (...args: string[]) => git('--git-dir', origin, ...args);
  const beta = remote('rev-parse', 'beta');
  const prod = remote('rev-parse', 'master');
  expect(beta).not.toBe(prod);
  expect(remote('rev-list', '--merges', '--count', 'master')).toBe('2');
  expect(remote('rev-parse', 'master^{tree}')).toBe(
    remote('rev-parse', 'v1.9.9^{tree}')
  );
  expect(
    readFileSync(join(root, 'watched'), 'utf8').trim().split('\n')
  ).toEqual([beta, beta, beta, prod, beta, prod]);
});

it('checks the actual release merge against its tag before the deployment build', () => {
  const beta = release('beta');
  expect(beta.status, beta.stderr).toBe(0);
  const checkout = join(root, 'checkout');
  git(
    'clone',
    '--quiet',
    '--branch',
    'beta',
    '--no-tags',
    '--depth=1',
    'file://' + origin,
    checkout
  );
  repo = checkout;
  expect(git('tag', '--list')).toBe('');
  const verify = () => run('bash', script, 'verify-build');
  expect(verify().status).toBe(0);
  writeFileSync(join(repo, 'extra'), 'concurrent base change');
  git('add', 'extra');
  git('commit', '--amend', '--no-edit');
  const mismatch = verify();
  expect(mismatch.status).toBe(1);
  expect(mismatch.stderr).toContain('differs from v1.9.9');
});

it('keeps master in place when the beta deployment did not conclude successfully', () => {
  const beta = release('beta');
  expect(beta.status, beta.stderr).toBe(0);
  const master = git('ls-remote', 'origin', 'refs/heads/master');
  writeFileSync(join(root, 'conclusion'), 'skipped');
  expect(release('prod').status).toBe(1);
  expect(git('ls-remote', 'origin', 'refs/heads/master')).toBe(master);
});

it('rejects a beta tip or a proposed master merge with different contents from the tag', () => {
  expect(release('beta').status).toBe(0);
  git('switch', '--detach', 'origin/master');
  writeFileSync(join(repo, 'production-only'), 'production hotfix');
  git('add', 'production-only');
  git('commit', '-qm', 'production hotfix');
  git('push', 'origin', 'HEAD:master');
  const master = git('ls-remote', 'origin', 'refs/heads/master');
  expect(release('prod').stderr).toContain(
    'proposed master merge changes the contents'
  );
  git('switch', '--detach', 'origin/beta');
  writeFileSync(join(repo, 'beta-only'), 'unreleased change');
  git('add', 'beta-only');
  git('commit', '-qm', 'new beta change');
  git('push', 'origin', 'HEAD:beta');
  expect(release('prod').stderr).toContain(
    'beta does not contain the tagged release contents'
  );
  expect(git('ls-remote', 'origin', 'refs/heads/master')).toBe(master);
});

it('leaves unrelated pending work and existing release tags untouched', () => {
  writeFileSync(join(repo, 'notes'), 'unfinished work');
  expect(release('beta').stderr).toContain('Commit pending work');
  expect(git('tag', '--list')).toBe('');
  git('add', 'notes');
  git('commit', '-qm', 'notes');
  git('tag', 'v1.9.9', 'HEAD~1');
  git('push', 'origin', 'refs/tags/v1.9.9');
  const original = git('ls-remote', 'origin', 'refs/tags/v1.9.9');
  expect(release('beta').stderr).toContain(
    'already identifies another release'
  );
  expect(git('ls-remote', 'origin', 'refs/tags/v1.9.9')).toBe(original);
  expect(git('status', '--porcelain')).toBe('');
});

it('reuses an open promotion PR and resumes a version bump left staged by a failed hook', () => {
  writeFileSync(join(root, 'pr'), 'beta\ndev\n');
  writeFileSync(join(root, 'open-beta'), '');
  writeFileSync(
    join(repo, 'package.json'),
    JSON.stringify({ ...manifest, version: '1.9.9' })
  );
  git('add', 'package.json');
  const result = release('beta');
  expect(result.status, result.stderr).toBe(0);
  expect(git('rev-parse', 'v1.9.9^{commit}')).toBe(git('rev-parse', 'HEAD'));
});
