import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

export function connect(databaseUrl: string) {
  const sql = postgres(databaseUrl, {
    max: 5,
    connect_timeout: 5,
    // The migrator's "already exists, skipping" notices on every start.
    onnotice: () => {},
  });
  return { sql, db: drizzle(sql) };
}

export type Database = ReturnType<typeof connect>;

const errorCode = (error: unknown) => (error instanceof postgres.PostgresError ? error.code : undefined);

/** Creates the app's database when it doesn't exist yet (EF's Database.Migrate()
 *  does the same), through the `postgres` maintenance database. Only that first
 *  start needs the user's CREATEDB right. Returns whether it created it. */
export async function createDatabaseIfMissing({ sql }: Database, databaseUrl: string) {
  try {
    await sql`select 1`;
    return false;
  } catch (error) {
    if (errorCode(error) !== '3D000') throw error; // anything but "database does not exist"
  }

  const maintenance = postgres(databaseUrl, { database: 'postgres', max: 1, connect_timeout: 5 });
  try {
    await maintenance`create database ${maintenance(sql.options.database)}`;
  } catch (error) {
    if (errorCode(error) !== '42P04') throw error; // "already exists": created in the meantime
  } finally {
    await maintenance.end();
  }
  return true;
}

/** Applies the migrations not yet recorded in the database, in order (like EF's
 *  Database.Migrate()). Drizzle records them in drizzle.__drizzle_migrations. */
export async function applyMigrations({ db }: Database, migrationsFolder: string) {
  await migrate(db, { migrationsFolder });
}
