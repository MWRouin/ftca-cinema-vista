/**
 * The contact form's message: its fields, limits and contact formats. Shared by
 * the form (src/views/Contact.tsx, which enforces them with native validation)
 * and the contact API (server/, which builds its schema from them). Kept free
 * of dependencies and path aliases so both can import it.
 */
import type { Locale } from '../i18n/config';

export const CONTACT_METHODS = ['email', 'phone', 'whatsapp'] as const;
export type ContactMethod = (typeof CONTACT_METHODS)[number];

/** A message carries one to MAX_CONTACTS reply contacts; a method may repeat. */
export const MAX_CONTACTS = 5;

/** Longest accepted text, in characters. */
export const MAX_LENGTH = {
  name: 100,
  subject: 200,
  message: 5000,
  contact: 254,
  summary: 500,
} as const;

/**
 * A phone or WhatsApp number: digits with an optional leading +, spaces,
 * dashes or brackets. Written for an <input pattern>, which browsers compile
 * with the `v` flag (hence the escaped brackets).
 */
export const PHONE_PATTERN = String.raw`\+?[0-9\s\-\(\)]{8,20}`;
export const PHONE_REGEX = new RegExp(`^(?:${PHONE_PATTERN})$`);

/** The HTML spec's rule for <input type="email">, so the server accepts exactly
 *  what the browser does. */
export const EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/;

export type ReplyContact = { method: ContactMethod; value: string };

/** The body of POST /messages. */
export type ContactMessage = {
  name?: string;
  subject: string;
  message: string;
  contacts: ReplyContact[];
  locale?: Locale;
  /** Honeypot: hidden from people, so only bots fill it. */
  summary?: string;
};
