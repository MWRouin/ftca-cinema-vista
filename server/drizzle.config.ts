// `npm run db:generate -w server` compares src/db/schema.ts with the last
// migration and writes the next one into drizzle/. No database connection needed.
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
