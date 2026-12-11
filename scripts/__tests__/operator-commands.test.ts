/** Exercise credential selection at each operator CLI entry point.
 * Socket paths under /dev/null keep every invocation off real databases. */
import { spawnSync } from 'node:child_process';
import { buildSync } from 'esbuild';
import { describe, expect, it } from 'vitest';

const commands = [
  'superadmin-add',
  'superadmin-remove',
  'user-confirm',
  'org-add-join-requests',
];

function run(command: string, migrationUrl?: string) {
  const build = buildSync({
    entryPoints: [`prisma/${command}.ts`],
    platform: 'node',
    bundle: true,
    packages: 'external',
    write: false,
  });

  return spawnSync(process.execPath, ['-e', build.outputFiles[0].text], {
    encoding: 'utf8',
    timeout: 5000,
    env: {
      NODE_ENV: 'test',
      DOTENV_CONFIG_PATH: '/dev/null',
      DATABASE_URL:
        'postgresql://runtime@localhost/test?host=/dev/null/runtime',
      MIGRATION_DATABASE_URL: migrationUrl,
    },
  });
}

describe.each(commands)('%s', (command) => {
  it('requires the operator credential even when DATABASE_URL is set', () => {
    const result = run(command);
    expect(result.stderr.trim()).toBe('MIGRATION_DATABASE_URL is required');
    expect(result.status).toBe(1);
  });

  it('attempts the operator connection when both URLs are set', () => {
    const result = run(
      command,
      'postgresql://operator@localhost/test?host=/dev/null/operator'
    );
    expect(result.stderr).toContain('/dev/null/operator/.s.PGSQL');
    expect(result.status).toBe(1);
  });
});
