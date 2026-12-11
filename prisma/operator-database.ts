/** Connect interactive maintenance commands with the operator credential.
 * Keep configuration failures and connection cleanup at the CLI boundary. */
import 'dotenv/config';
import pg from 'pg';

export async function runOperatorCommand(
  command: (pool: pg.Pool) => Promise<void>
): Promise<void> {
  const connectionString = process.env.MIGRATION_DATABASE_URL?.trim();

  if (!connectionString) {
    console.error('MIGRATION_DATABASE_URL is required');
    process.exitCode = 1;

    return;
  }

  const pool = new pg.Pool({ connectionString });

  try {
    await command(pool);
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}
