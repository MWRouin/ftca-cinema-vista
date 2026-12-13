// The database tables. After changing them, run `npm run db:generate -w server`
// to write the migration; the service applies it on its next start.
import { integer, jsonb, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import type { ReplyContact } from '../../../src/lib/contact-message';

export const contactMessages = pgTable('contact_messages', {
  id: integer().primaryKey().generatedAlwaysAsIdentity(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  name: text(),
  subject: text().notNull(),
  message: text().notNull(),
  contacts: jsonb().$type<ReplyContact[]>().notNull(),
  locale: text(),
});
