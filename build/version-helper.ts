/** Label site builds with their release version, checked-out commit and build time. */
import { execFileSync } from 'node:child_process';
import fs from 'fs';
import path from 'path';

export function getGitVersion(root = path.resolve(__dirname, '..')): string {
  const pkg = JSON.parse(
    fs.readFileSync(path.join(root, 'package.json'), 'utf8')
  );
  const release = `v${pkg.version}`;

  try {
    const sha = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();

    return `${release}-${sha}`;
  } catch {
    // The packaged site also loads next.config without a Git checkout.
    return release;
  }
}

export function getBuildId(): string {
  return new Date()
    .toLocaleString('en-US', { timeZone: 'Europe/Moscow' })
    .replace(/\//g, '-');
}
