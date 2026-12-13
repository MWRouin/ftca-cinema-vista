// Entry point: create the database if missing, apply pending migrations, then serve.
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { createApp } from './app';
import { loadConfig } from './config';
import { applyMigrations, connect, createDatabaseIfMissing } from './db';

// `drizzle/` sits beside `src/` in the repo and beside `dist/` in the image, so
// this path holds both from source (src/index.ts) and from the bundle.
const MIGRATIONS_FOLDER = fileURLToPath(new URL('../drizzle', import.meta.url));

const config = loadConfig();
const database = connect(config.databaseUrl);

try {
  if (await createDatabaseIfMissing(database, config.databaseUrl)) {
    console.info(`database ${database.sql.options.database} created`);
  }
  await applyMigrations(database, MIGRATIONS_FOLDER);
  console.info('database schema up to date');
} catch (error) {
  // Don't serve against a schema we couldn't bring up to date. Docker restarts
  // the container, which retries.
  console.error('database setup failed:', error);
  await database.sql.end();
  process.exit(1);
}

const server = serve({ fetch: createApp(config, database).fetch, port: config.port, hostname: '0.0.0.0' }, (info) =>
  console.info(`listening on port ${info.port}`),
);

// Docker stops the container with SIGTERM: finish open requests, close the pool.
const shutdown = () => {
  server.close(() => void database.sql.end({ timeout: 5 }).then(() => process.exit(0)));
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
