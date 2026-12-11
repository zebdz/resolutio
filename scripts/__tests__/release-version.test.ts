/** Verify the public build label with a tagged checkout and a packaged copy. */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { getGitVersion } from '../../build/version-helper';

it('labels a build with the package version and the checked-out commit', () => {
  const root = mkdtempSync(join(tmpdir(), 'release-version-'));
  const git = (...args: string[]) =>
    execFileSync('git', args, {
      cwd: root,
      encoding: 'utf8',
      env: {
        PATH: process.env.PATH,
        GIT_CONFIG_GLOBAL: '/dev/null',
        GIT_CONFIG_NOSYSTEM: '1',
      },
    }).trim();

  try {
    writeFileSync(join(root, 'package.json'), '{"version":"1.9.9"}');
    expect(getGitVersion(root)).toBe('v1.9.9');
    git('init', '--quiet');
    git('add', 'package.json');
    git(
      '-c',
      'user.name=Test',
      '-c',
      'user.email=test@example.org',
      'commit',
      '-qm',
      'release'
    );
    git('tag', 'unrelated-tag');
    expect(getGitVersion(root)).toBe(
      `v1.9.9-${git('rev-parse', '--short=7', 'HEAD')}`
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
